/**
 * Host half of the System monitor bundle.
 *
 * Registers one read-only local endpoint that samples CPU, memory, and GPU
 * usage on demand. There is no host-side polling timer: every GET computes
 * CPU as the delta since the previous GET, so when the browser panel is
 * hidden the client stops polling and sampling stops with it. nvidia-smi
 * calls are single-flight, and failures back off for ten seconds.
 */
import { execFile } from 'node:child_process';
import os from 'node:os';
import z from '@deepseek-ai/schemastery';

const SAMPLE_PATH = '/api/dsh-system-monitor/sample';
const NVIDIA_SMI = 'C:\\WINDOWS\\system32\\nvidia-smi.exe';
const NVIDIA_SMI_ARGS = [
  '--query-gpu=name,utilization.gpu,memory.used,memory.total',
  '--format=csv,noheader,nounits',
];
const GPU_TIMEOUT_MS = 4000;
const GPU_FAILURE_BACKOFF_MS = 10000;
const CPU_GAP_RESET_MS = 15000;

/**
 * Plugin settings schema. Every field is volatile: writing one updates the
 * live config document without restarting the plugin, which is what lets
 * the floating chip, the monitor page, and the settings form share one
 * source of truth.
 */
export const Config = z.object({
  chipEnabled: z.boolean().default(true).volatile(),
  showCpu: z.boolean().default(true).volatile(),
  showGpu: z.boolean().default(true).volatile(),
  showMem: z.boolean().default(true).volatile(),
  showVram: z.boolean().default(true).volatile(),
});

const round1 = (n) => Math.round(n * 10) / 10;

/** Cumulative CPU tick totals from the previous sample, or null. */
let prevCpu = null;

/**
 * Average CPU usage since the previous sample.
 * @returns percent rounded to one decimal, or null when no comparable
 *   previous sample exists (first poll, or a gap longer than 15 seconds).
 */
function cpuUsagePercent() {
  let busy = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    const t = cpu.times;
    busy += t.user + t.nice + t.sys + t.irq;
    total += t.user + t.nice + t.sys + t.idle + t.irq;
  }
  const now = Date.now();
  let percent = null;
  if (prevCpu !== null && now - prevCpu.at <= CPU_GAP_RESET_MS && total > prevCpu.total && busy >= prevCpu.busy) {
    percent = round1(((busy - prevCpu.busy) / (total - prevCpu.total)) * 100);
  }
  prevCpu = { busy, total, at: now };
  return percent;
}

/**
 * System memory usage.
 * @returns percent plus GiB figures for the detail line.
 */
function memoryUsage() {
  const total = os.totalmem();
  const free = os.freemem();
  if (total <= 0) return { percent: null, usedGiB: null, totalGiB: null };
  const used = total - free;
  return {
    percent: round1((used / total) * 100),
    usedGiB: round1(used / 1024 ** 3),
    totalGiB: round1(total / 1024 ** 3),
  };
}

/** Single-flight nvidia-smi state: shared in-flight promise, last result, failure timestamp. */
const gpu = { promise: null, result: null, failedAt: 0 };

/**
 * Query the GPU through nvidia-smi. Concurrent requests share one call; a
 * failed call is cached and retried only after the backoff window.
 * @returns Promise of `{ gpus, error }` where gpus aggregates every adapter
 *   into one { name, utilPercent, memUsedMiB, memTotalMiB } view, or null.
 */
function sampleGpu() {
  if (gpu.promise !== null) return gpu.promise;
  if (gpu.result !== null && gpu.result.gpus === null && Date.now() - gpu.failedAt < GPU_FAILURE_BACKOFF_MS) {
    return Promise.resolve(gpu.result);
  }
  gpu.promise = new Promise((resolve) => {
    /** Finish one sampling attempt and resolve the shared promise. */
    const settle = (result) => {
      gpu.promise = null;
      gpu.result = result;
      resolve(result);
    };
    let child;
    try {
      child = execFile(NVIDIA_SMI, NVIDIA_SMI_ARGS, { timeout: GPU_TIMEOUT_MS, windowsHide: true }, (error, stdout) => {
        if (error !== null && error !== undefined) {
          gpu.failedAt = Date.now();
          settle({ gpus: null, error: error.message ? String(error.message) : 'nvidia-smi failed' });
          return;
        }
        const gpus = [];
        for (const line of String(stdout ?? '').split(/\r?\n/)) {
          const parts = line.split(',').map((s) => s.trim());
          if (parts.length < 4) continue;
          const util = Number(parts[parts.length - 3]);
          const memUsed = Number(parts[parts.length - 2]);
          const memTotal = Number(parts[parts.length - 1]);
          if (!Number.isFinite(util) || !Number.isFinite(memUsed) || !Number.isFinite(memTotal)) continue;
          gpus.push({ name: parts.slice(0, -3).join(' ') || 'GPU', utilPercent: util, memUsedMiB: memUsed, memTotalMiB: memTotal });
        }
        if (gpus.length > 0) {
          gpu.failedAt = 0;
          settle({
            gpus: {
              name: gpus[0].name,
              utilPercent: round1(gpus.reduce((sum, g) => sum + g.utilPercent, 0) / gpus.length),
              memUsedMiB: gpus.reduce((sum, g) => sum + g.memUsedMiB, 0),
              memTotalMiB: gpus.reduce((sum, g) => sum + g.memTotalMiB, 0),
            },
            error: null,
          });
          return;
        }
        gpu.failedAt = Date.now();
        settle({ gpus: null, error: 'nvidia-smi returned no parsable rows' });
      });
    } catch (error) {
      // A synchronous spawn failure (for example EPERM when piped stdio is
      // unavailable) must degrade to a reported GPU error, not crash the
      // request handler.
      gpu.failedAt = Date.now();
      settle({ gpus: null, error: error && error.message ? String(error.message) : 'nvidia-smi failed to start' });
      return;
    }
    void child;
  });
  return gpu.promise;
}

/**
 * The plugin's exact route is longer than DSH's `/api` prefix, so it runs
 * before the host's admission check. Ask the connection service for the
 * same decision; if it is unavailable, fail closed instead of exposing the
 * endpoint.
 * @param request - the incoming HTTP request.
 * @param connection - the connection service, or undefined.
 * @returns the rejection status code, or undefined when admitted.
 */
export function bridgeAuthRejection(request, connection) {
  if (connection === undefined || connection === null) return 503;
  // Newer DSH exposes admit(); older DSH exposes requestRejection.
  const admit = connection.admit;
  if (typeof admit === 'function') {
    try {
      const admission = admit.call(connection, request);
      if (admission && typeof admission === 'object' && 'rejection' in admission) {
        return admission.rejection;
      }
      if (admission && typeof admission === 'object' && 'peer' in admission) {
        return undefined;
      }
      return 503;
    } catch {
      return 503;
    }
  }
  const reject = connection.requestRejection;
  if (typeof reject !== 'function') return 503;
  try {
    return reject.call(connection, request) ?? undefined;
  } catch {
    return 503;
  }
}

function isLoopbackHostname(host) {
  return host === 'localhost' || host === '::1' || host === '[::1]' || /^127(\.\d{1,3}){3}$/.test(host);
}

function isLoopbackAddress(address) {
  return typeof address === 'string' && (
    address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1' || /^127\./.test(address)
  );
}

/**
 * Same-origin, loopback-only gate for the sample endpoint.
 * @param request - the incoming HTTP request.
 * @returns true when the request may read samples.
 */
function isLocalRequest(request) {
  const host = request.headers?.host;
  if (typeof host !== 'string') return false;
  if (request.headers['sec-fetch-site'] === 'cross-site') return false;
  const hostname = host.replace(/:\d+$/, '');
  return isLoopbackHostname(hostname) && isLoopbackAddress(request.socket?.remoteAddress);
}

function writeJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'referrer-policy': 'no-referrer',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

export const inject = ['webServer'];

export function apply(ctx) {
  // Newer DSH calls connection.authentication inside admit(); prefer a
  // context that provides that service, and fall back to the plugin context.
  let authContext = ctx;
  if (typeof ctx.inject === 'function') {
    ctx.inject(['connection.authentication'], (actx) => {
      authContext = actx;
      actx.effect(() => () => {
        if (authContext === actx) authContext = ctx;
      }, 'sysmon: auth context');
    });
  }
  const connection = () => {
    try {
      return authContext.get('connection') ?? undefined;
    } catch {
      return undefined;
    }
  };
  ctx.effect(() => {
    let dispose;
    try {
      dispose = ctx.get('webServer').register({
      kind: 'exact',
      path: SAMPLE_PATH,
      handler: async (req, res) => {
        const rejection = bridgeAuthRejection(req, connection());
        if (rejection !== undefined) {
          writeJson(res, rejection, {
            error: rejection === 401 || rejection === 403 ? 'host authentication required' : 'bridge admission unavailable',
          });
          return;
        }
        if (!isLocalRequest(req)) {
          writeJson(res, 403, { error: 'requests must come from the local host' });
          return;
        }
        if (req.method !== 'GET') {
          writeJson(res, 405, { error: 'method not allowed: ' + (req.method ?? '') });
          return;
        }
        const memory = memoryUsage();
        const cpu = cpuUsagePercent();
        const gpuResult = await sampleGpu();
        writeJson(res, 200, {
          ok: true,
          at: Date.now(),
          cpuPercent: cpu,
          memoryPercent: memory.percent,
          memoryUsedGiB: memory.usedGiB,
          memoryTotalGiB: memory.totalGiB,
          gpu: gpuResult.gpus,
          gpuError: gpuResult.gpus !== null ? null : gpuResult.error,
        });
      },
      });
    } catch (err) {
      // The web server is shared: an earlier activation of this plugin (or
      // an older version without a disposer) may still own the same route.
      // That route already serves this endpoint, so only duplicate errors
      // are tolerated; anything else must surface.
      const message = err instanceof Error ? err.message : String(err);
      if (!/duplicate/i.test(message)) throw err;
      return undefined;
    }
    return typeof dispose === 'function' ? dispose : undefined;
  }, 'sysmon: sample route');
}
