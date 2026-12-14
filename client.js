window.__ModuleLoader__.load({
  id: '@ustcxiaosheng/dsh-system-monitor',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const h = React.createElement;
    const { useEffect, useState } = React;

    // Host dropdown menu used by the settings rows. It ships with the host
    // client; when it is missing the rows fall back to a native select.
    let HostMenu = null;
    try {
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
      HostMenu = primitives !== null && typeof primitives === 'object' && typeof primitives.Menu === 'function'
        ? primitives.Menu
        : null;
    } catch {
      HostMenu = null;
    }

    const NS = 'dsh-system-monitor';
    const PANEL_ID = 'system-monitor';
    const API_PATH = 'api/dsh-system-monitor/sample';
    const POLL_MS = 1000;
    const CHIP_POLL_MS = 2000;
    const CHIP_GAP_PX = 6;
    const HISTORY_LIMIT = 60;
    const STYLE_ID = 'dsh-system-monitor-styles';
    // Host entry id and bundle package name for the settings plumbing: the
    // configForms scope is addressed by entry id; the 'plugins.bundle.config'
    // slot entry is keyed by bundle package name (the Plugins detail page
    // only renders the configuration section once such an entry exists).
    const ENTRY_ID = '@ustcxiaosheng/dsh-system-monitor:system-monitor';
    const BUNDLE_NAME = '@ustcxiaosheng/dsh-system-monitor';
    const SETTINGS_FIELDS = ['chipEnabled', 'showCpu', 'showGpu', 'showMem', 'showVram'];
    const SETTINGS_DEFAULTS = { chipEnabled: true, showCpu: true, showGpu: true, showMem: true, showVram: true };
    /** Settings scope handle; assigned in apply once configForms exists. */
    let settingsScope = null;

    const DICTS = {
      zh: {
        panelTitle: '系统监控',
        pageTitle: '系统监控',
        cpuLabel: 'CPU 使用率',
        memoryLabel: '内存使用率',
        gpuLabel: 'GPU 使用率',
        loading: '正在读取…',
        unavailable: '—',
        gpuUnavailable: 'GPU 不可用',
        fetchError: '无法连接本机采样接口',
        memDetail: '已用 {used} GiB / 共 {total} GiB',
        gpuMemDetail: '显存 {used} / {total} MiB',
        samplingNote: '面板打开时约每秒采样一次；面板隐藏后自动停止采样',
        chipAria: '系统监控悬浮条，点击展开详情',
        chipNote: '会话打开时约每 2 秒采样一次；超过 80% 变黄、超过 95% 变红',
        closeLabel: '关闭',
        settingsHeading: '监控设置',
        settingsNote: '以下选项同时作用于悬浮窗与「系统监控」页面：选择「显示」的项目会出现，选择「隐藏」的项目会隐藏；修改后立即保存并生效。',
        settingsChipEnabled: '显示悬浮窗',
        settingsShowVram: '显存占用',
        settingsShow: '显示',
        settingsHide: '隐藏',
        settingsLoading: '正在读取设置…',
        settingsUnavailable: '设置暂不可用：宿主尚未下发配置，请稍后重试或刷新界面。',
        settingsReadOnly: '当前宿主不允许修改这些设置。',
        settingsSaving: '保存中…',
        settingsWriteFailed: '保存失败',
        settingsCustom: '已自定义',
        settingsReset: '恢复默认',
        allMetricsOff: '所有指标均已关闭；请在插件详情页的「监控设置」中重新设为「显示」。',
      },
      en: {
        panelTitle: 'System monitor',
        pageTitle: 'System monitor',
        cpuLabel: 'CPU usage',
        memoryLabel: 'Memory usage',
        gpuLabel: 'GPU usage',
        loading: 'Reading…',
        unavailable: '—',
        gpuUnavailable: 'GPU unavailable',
        fetchError: 'Could not reach the local sampling endpoint',
        memDetail: '{used} GiB used of {total} GiB',
        gpuMemDetail: 'VRAM {used} / {total} MiB',
        samplingNote: 'Samples about once per second while the panel is open; sampling stops when it is hidden',
        chipAria: 'System monitor chip; click to expand details',
        chipNote: 'Samples about every 2 seconds while a conversation is open; yellow above 80%, red above 95%',
        closeLabel: 'Close',
        settingsHeading: 'Monitor settings',
        settingsNote: 'These options apply to both the floating chip and the System monitor page: items set to "Show" appear, items set to "Hide" stay hidden; changes save and apply immediately.',
        settingsChipEnabled: 'Show the floating chip',
        settingsShowVram: 'VRAM usage',
        settingsShow: 'Show',
        settingsHide: 'Hide',
        settingsLoading: 'Loading settings…',
        settingsUnavailable: 'Settings unavailable: the host has not pushed the settings document yet. Retry later or reload the UI.',
        settingsReadOnly: 'This host does not allow editing these settings.',
        settingsSaving: 'Saving…',
        settingsWriteFailed: 'Save failed',
        settingsCustom: 'Custom',
        settingsReset: 'Reset to defaults',
        allMetricsOff: 'All metrics are turned off; set them back to "Show" under "Monitor settings" on the plugin detail page.',
      },
    };

    const CSS = [
      '.sysmon-page { padding: 16px; max-width: 560px; color: inherit; }',
      '.sysmon-head { margin-bottom: 12px; }',
      '.sysmon-title { font-size: 16px; font-weight: 600; margin: 0; }',
      '.sysmon-note { font-size: 12px; opacity: 0.65; margin: 4px 0 0; }',
      '.sysmon-error { color: #ef4444; font-size: 12px; margin: 8px 0 0; }',
      '.sysmon-row { border: 1px solid rgba(127, 127, 127, 0.25); border-radius: 8px; padding: 10px 12px; margin-top: 10px; }',
      '.sysmon-row-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; }',
      '.sysmon-row-label { font-size: 13px; opacity: 0.8; }',
      '.sysmon-row-value { font-variant-numeric: tabular-nums; font-size: 14px; font-weight: 600; }',
      '.sysmon-level-warn .sysmon-row-value { color: #eab308; }',
      '.sysmon-level-high .sysmon-row-value { color: #ef4444; }',
      '.sysmon-row-detail { font-size: 11px; opacity: 0.6; margin-top: 6px; }',
      '.sysmon-spark { display: block; width: 100%; height: 36px; }',
      '.sysmon-page[data-host="sidebar"] { padding: 10px 12px 12px; max-width: none; }',
      '.sysmon-page[data-host="sidebar"] .sysmon-row { margin-top: 8px; padding: 8px 10px; }',
      '.sysmon-page[data-host="sidebar"] .sysmon-row-label { font-size: 12px; }',
      '.sysmon-page[data-host="sidebar"] .sysmon-row-value { font-size: 13px; }',
      '.sysmon-chip { position: absolute; right: 12px; bottom: calc(100% + ' + CHIP_GAP_PX + 'px); display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; border: 1px solid rgba(127, 127, 127, 0.3); background: rgba(127, 127, 127, 0.14); backdrop-filter: blur(8px); color: inherit; font-size: 11px; line-height: 1.6; cursor: pointer; z-index: 3; }',
      '.sysmon-chip:hover { background: rgba(127, 127, 127, 0.22); }',
      '.sysmon-chip-dot { width: 6px; height: 6px; border-radius: 50%; background: #22c55e; flex: none; }',
      '.sysmon-chip-dot-warn { background: #eab308; }',
      '.sysmon-chip-dot-high { background: #ef4444; }',
      '.sysmon-chip-key { opacity: 0.65; margin-right: 3px; }',
      '.sysmon-chip-val { font-variant-numeric: tabular-nums; font-weight: 600; }',
      '.sysmon-chip-val-warn { color: #eab308; }',
      '.sysmon-chip-val-high { color: #ef4444; }',
      '.sysmon-chip-sep { width: 1px; height: 10px; background: rgba(127, 127, 127, 0.35); flex: none; }',
      '.sysmon-pop { z-index: 60; width: 300px; max-width: calc(100vw - 24px); border-radius: var(--dsw-radius-lg, 10px); border: 1px solid var(--dsw-alias-border-l1, rgba(127, 127, 127, 0.3)); background: var(--dsw-specific-menu, #26262a); backdrop-filter: var(--dsw-menu-backdrop-filter, blur(12px)); box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, 0.35)); color: inherit; padding: 10px 12px 12px; }',
      '.sysmon-pop-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }',
      '.sysmon-pop-title { font-size: 13px; font-weight: 600; }',
      '.sysmon-pop-close { border: none; background: transparent; color: inherit; opacity: 0.6; font-size: 15px; cursor: pointer; padding: 0 4px; border-radius: 6px; }',
      '.sysmon-pop-close:hover { opacity: 1; background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.15)); }',
      '.sysmon-pop .sysmon-row { margin-top: 8px; padding: 8px 10px; }',
      '.sysmon-settings { display: flex; flex-direction: column; gap: 10px; }',
      '.sysmon-settings-title { font-size: 13px; font-weight: 600; margin: 0; }',
      '.sysmon-settings-note { font-size: 12px; opacity: 0.65; margin: 0; }',
      '.sysmon-settings-row { display: flex; align-items: center; gap: 8px; padding: 8px 0; }',
      '.sysmon-settings-label { flex: 1; min-width: 0; font-size: 14px; color: var(--dsw-alias-label-primary, inherit); }',
      '.sysmon-settings-select { display: inline-flex; align-items: center; gap: 12px; height: 36px; padding: 0 14px; border: none; border-radius: 18px; background: var(--dsw-alias-bg-module-platform, rgba(127, 127, 127, 0.16)); color: var(--dsw-alias-label-primary, inherit); font: inherit; font-size: 14px; line-height: 22px; cursor: pointer; transition: background-color 0.2s ease-in-out; }',
      '.sysmon-settings-select:hover:enabled { background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.24)); }',
      '.sysmon-settings-select:disabled { opacity: 0.5; cursor: default; }',
      '.sysmon-settings-select:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #3b82f6); outline-offset: 1px; }',
      '.sysmon-settings-native { appearance: none; -webkit-appearance: none; }',
      '.sysmon-settings-chevron { width: 16px; height: 16px; flex: none; }',
      '.sysmon-settings-custom { font-size: 11px; opacity: 0.6; border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 999px; padding: 0 6px; line-height: 16px; margin-left: 6px; }',
      '.sysmon-settings-foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-height: 24px; }',
      '.sysmon-settings-saving { font-size: 12px; opacity: 0.65; }',
      '.sysmon-settings-reset { border: 1px solid rgba(127, 127, 127, 0.3); background: transparent; color: inherit; font: inherit; font-size: 12px; border-radius: 6px; padding: 3px 10px; cursor: pointer; }',
      '.sysmon-settings-reset:hover { background: rgba(127, 127, 127, 0.15); }',
    ].join('\n');

    function installStyles() {
      if (typeof document === 'undefined') return () => {};
      let el = document.getElementById(STYLE_ID);
      if (el === null) {
        el = document.createElement('style');
        el.id = STYLE_ID;
        el.textContent = CSS;
        document.head.appendChild(el);
      }
      return () => {
        el.remove();
      };
    }

    /** Read the settings snapshot defensively; null when no scope exists. */
    function readSettingsSnapshot() {
      if (settingsScope === null) return null;
      try {
        const snap = settingsScope.getSnapshot();
        return snap !== null && typeof snap === 'object' ? snap : null;
      } catch {
        return null;
      }
    }

    /** Copy only the known boolean fields out of a settings value object. */
    function pickSettingsBooleans(src) {
      const out = {};
      for (const field of SETTINGS_FIELDS) {
        if (typeof src[field] === 'boolean') out[field] = src[field];
      }
      return out;
    }

    /**
     * Live plugin settings shared by the chip, the monitor page, and the
     * settings form. Without a settings scope (older host, missing service)
     * every switch falls back to its default so the plugin keeps its
     * original behavior.
     */
    function useSysmonSettings() {
      const [snap, setSnap] = useState(readSettingsSnapshot);
      const [saving, setSaving] = useState(0);
      const [writeError, setWriteError] = useState(null);
      useEffect(() => {
        if (settingsScope === null) return undefined;
        let alive = true;
        let unsubscribe;
        try {
          // The listener carries no payload (snapshot-store contract):
          // re-read the stable snapshot instead of trusting an argument.
          unsubscribe = settingsScope.subscribe(() => { if (alive) setSnap(readSettingsSnapshot()); });
        } catch {
          // host without subscription support: fall back to manual reads
        }
        // Re-read after subscribing so no change between mount and the first
        // notification is missed.
        if (alive) setSnap(readSettingsSnapshot());
        return () => {
          alive = false;
          if (typeof unsubscribe === 'function') unsubscribe();
        };
      }, []);
      const status = snap === null ? 'unavailable'
        : typeof snap.status === 'string' ? snap.status : 'loading';
      const value = status === 'ready' && snap.value !== null && typeof snap.value === 'object'
        ? Object.assign({}, SETTINGS_DEFAULTS, pickSettingsBooleans(snap.value))
        : Object.assign({}, SETTINGS_DEFAULTS);
      const writable = status === 'ready' && snap.writable !== false;
      const overridden = snap !== null && snap.user !== null && typeof snap.user === 'object'
        ? SETTINGS_FIELDS.filter((field) => Object.prototype.hasOwnProperty.call(snap.user, field))
        : [];
      const runWrite = async (task) => {
        if (settingsScope === null) return;
        setSaving((n) => n + 1);
        try {
          await task();
          setWriteError(null);
        } catch (err) {
          setWriteError(err instanceof Error ? err.message : String(err));
        } finally {
          setSaving((n) => Math.max(0, n - 1));
        }
      };
      return {
        status,
        value,
        writable,
        overridden,
        saving,
        writeError,
        set: (field, next) => { void runWrite(() => settingsScope.set(field, next)); },
        reset: () => { void runWrite(async () => {
          await Promise.allSettled(overridden.map((field) => settingsScope.unset(field)));
        }); },
      };
    }

    /** Sidebar glyph: a monitor with a heartbeat trace. */
    function PanelIcon() {
      return h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 2.5, y: 4, width: 19, height: 13.5, rx: 2.5, stroke: 'currentColor', strokeWidth: 1.8 }),
        h('path', { d: 'M5.5 11h3l1.8-3.4 2.7 6 1.8-2.6h3.7', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M9 21h6M12 17.5V21', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }));
    }

    function Sparkline(props) {
      const W = 240;
      const H = 36;
      const values = Array.isArray(props.values) ? props.values : [];
      const color = props.level === 'high' ? '#ef4444' : props.level === 'warn' ? '#eab308' : 'currentColor';
      let points = '';
      if (values.length > 0) {
        const n = values.length;
        points = values.map((v, i) => {
          const x = n === 1 ? W : (i / (n - 1)) * W;
          const y = H - 2 - (Math.min(Math.max(v, 0), 100) / 100) * (H - 4);
          return x.toFixed(1) + ',' + y.toFixed(1);
        }).join(' ');
      }
      return h('svg', { className: 'sysmon-spark', viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
        h('line', { x1: 0, y1: H - 1, x2: W, y2: H - 1, stroke: 'currentColor', strokeOpacity: '0.15', strokeWidth: '1' }),
        points === '' ? null : h('polyline', { points: points, fill: 'none', stroke: color, strokeWidth: '1.6', strokeLinejoin: 'round', strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke' }));
    }

    function MetricRow(props) {
      const value = typeof props.percent === 'number' && Number.isFinite(props.percent)
        ? Math.round(props.percent * 10) / 10
        : null;
      const level = value === null ? 'none' : value > 95 ? 'high' : value > 80 ? 'warn' : 'normal';
      return h('section', { className: 'sysmon-row sysmon-level-' + level },
        h('div', { className: 'sysmon-row-head' },
          h('span', { className: 'sysmon-row-label' }, props.label),
          h('span', { className: 'sysmon-row-value' }, value === null ? props.unavailableText : value.toFixed(1) + '%')),
        h(Sparkline, { values: props.history, level: level }),
        typeof props.detail === 'string' && props.detail !== ''
          ? h('div', { className: 'sysmon-row-detail' }, props.detail)
          : null);
    }

    function fill(template, vars) {
      return String(template).replace(/\{(\w+)\}/g, (match, key) => {
        const value = vars[key];
        return value !== undefined && value !== null ? String(value) : '—';
      });
    }

    /** Usage level for chip tinting: the same 80/95 thresholds as MetricRow. */
    function chipLevel(percent) {
      if (typeof percent !== 'number' || !Number.isFinite(percent)) return 'none';
      if (percent > 95) return 'high';
      if (percent > 80) return 'warn';
      return 'normal';
    }

    /**
     * The main-area page. Polling lives in this component: it starts when
     * the panel mounts and its cleanup stops the interval on unmount, so
     * sampling pauses whenever the panel is hidden.
     */
    function SystemMonitorPage(props) {
      const t = typeof props?.t === 'function' ? props.t : (key) => {
        const fallback = DICTS.en[key];
        return typeof fallback === 'string' ? fallback : key;
      };
      const settings = useSysmonSettings();
      const [snapshot, setSnapshot] = useState(null);
      const [error, setError] = useState(null);

      useEffect(() => {
        let disposed = false;
        const hist = { cpu: [], memory: [], gpu: [] };
        const push = (arr, v) => {
          if (typeof v === 'number' && Number.isFinite(v)) {
            arr.push(Math.min(Math.max(v, 0), 100));
            if (arr.length > HISTORY_LIMIT) arr.splice(0, arr.length - HISTORY_LIMIT);
          }
        };
        const poll = async () => {
          try {
            const res = await fetch(new URL(API_PATH, document.baseURI), { headers: { accept: 'application/json' } });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            if (disposed) return;
            const gpuUtil = data.gpu !== null && data.gpu !== undefined && typeof data.gpu.utilPercent === 'number'
              ? data.gpu.utilPercent
              : null;
            push(hist.cpu, data.cpuPercent);
            push(hist.memory, data.memoryPercent);
            push(hist.gpu, gpuUtil);
            setSnapshot({ data: data, cpu: hist.cpu.slice(), memory: hist.memory.slice(), gpu: hist.gpu.slice() });
            setError(null);
          } catch (err) {
            if (!disposed) setError(err instanceof Error ? err.message : String(err));
          }
        };
        void poll();
        const timer = setInterval(poll, POLL_MS);
        return () => {
          disposed = true;
          clearInterval(timer);
        };
      }, []);

      const d = snapshot !== null ? snapshot.data : null;
      const gpu = d !== null && d.gpu !== null && d.gpu !== undefined ? d.gpu : null;
      const memDetail = d !== null && typeof d.memoryUsedGiB === 'number' && typeof d.memoryTotalGiB === 'number'
        ? fill(t('memDetail'), { used: d.memoryUsedGiB, total: d.memoryTotalGiB })
        : null;
      const gpuDetail = gpu !== null && settings.value.showVram && typeof gpu.memUsedMiB === 'number' && typeof gpu.memTotalMiB === 'number'
        ? fill(t('gpuMemDetail'), { used: gpu.memUsedMiB, total: gpu.memTotalMiB })
          + (typeof gpu.name === 'string' && gpu.name !== '' ? ' · ' + gpu.name : '')
        : null;

      const host = props?.host === 'sidebar' ? 'sidebar' : 'page';
      return h('div', { className: 'sysmon-page', 'data-host': host },
        host === 'page'
          ? h('header', { className: 'sysmon-head' },
              h('h2', { className: 'sysmon-title' }, t('pageTitle')),
              h('p', { className: 'sysmon-note' }, t('samplingNote')))
          : null,
        error !== null ? h('p', { className: 'sysmon-error' }, t('fetchError') + ': ' + error) : null,
        snapshot === null && error === null ? h('p', { className: 'sysmon-note' }, t('loading')) : null,
        !settings.value.showCpu && !settings.value.showMem && !settings.value.showGpu && !settings.value.showVram
          ? h('p', { className: 'sysmon-note' }, t('allMetricsOff'))
          : null,
        settings.value.showCpu
          ? h(MetricRow, {
              label: t('cpuLabel'),
              percent: d !== null ? d.cpuPercent : null,
              history: snapshot !== null ? snapshot.cpu : [],
              unavailableText: t('unavailable'),
            })
          : null,
        settings.value.showMem
          ? h(MetricRow, {
              label: t('memoryLabel'),
              percent: d !== null ? d.memoryPercent : null,
              history: snapshot !== null ? snapshot.memory : [],
              detail: memDetail,
              unavailableText: t('unavailable'),
            })
          : null,
        settings.value.showGpu
          ? (gpu !== null
              ? h(MetricRow, {
                  label: t('gpuLabel'),
                  percent: gpu.utilPercent,
                  history: snapshot !== null ? snapshot.gpu : [],
                  detail: gpuDetail,
                  unavailableText: t('unavailable'),
                })
              : h('section', { className: 'sysmon-row sysmon-level-none' },
                  h('div', { className: 'sysmon-row-head' },
                    h('span', { className: 'sysmon-row-label' }, t('gpuLabel')),
                    h('span', { className: 'sysmon-row-value' }, t('gpuUnavailable'))),
                  d !== null && typeof d.gpuError === 'string' && d.gpuError !== ''
                    ? h('div', { className: 'sysmon-row-detail' }, d.gpuError)
                    : null))
          : null);
    }

    /** Compact always-visible chip floating above the composer card's top
     *  edge while a session is open. The detail card portals to document.body
     *  because the docked composer contains fixed overlays. */
    function SystemMonitorChip(props) {
      const translate = typeof props.translate === 'function' ? props.translate : (key) => key;
      const settings = useSysmonSettings();
      const [open, setOpen] = useState(false);
      const [pos, setPos] = useState(null);
      const [lift, setLift] = useState(0);
      const [snapshot, setSnapshot] = useState(null);
      const [error, setError] = useState(null);
      const chipRef = React.useRef(null);
      const popRef = React.useRef(null);
      // The chip renders while any of its segments is enabled; with the chip
      // switch off, or every segment unchecked, it stays hidden entirely.
      const chipVisible = settings.value.chipEnabled
        && (settings.value.showCpu || settings.value.showGpu || settings.value.showMem || settings.value.showVram);

      useEffect(() => {
        if (!chipVisible) return undefined;
        let disposed = false;
        const hist = { cpu: [], memory: [], gpu: [] };
        const push = (arr, v) => {
          if (typeof v === 'number' && Number.isFinite(v)) {
            arr.push(Math.min(Math.max(v, 0), 100));
            if (arr.length > HISTORY_LIMIT) arr.splice(0, arr.length - HISTORY_LIMIT);
          }
        };
        const poll = async () => {
          try {
            const res = await fetch(new URL(API_PATH, document.baseURI), { headers: { accept: 'application/json' } });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            if (disposed) return;
            const gpuUtil = data.gpu !== null && data.gpu !== undefined && typeof data.gpu.utilPercent === 'number'
              ? data.gpu.utilPercent
              : null;
            push(hist.cpu, data.cpuPercent);
            push(hist.memory, data.memoryPercent);
            push(hist.gpu, gpuUtil);
            setSnapshot({ data: data, cpu: hist.cpu.slice(), memory: hist.memory.slice(), gpu: hist.gpu.slice() });
            setError(null);
          } catch (err) {
            if (!disposed) setError(err instanceof Error ? err.message : String(err));
          }
        };
        void poll();
        const timer = setInterval(poll, CHIP_POLL_MS);
        return () => {
          disposed = true;
          clearInterval(timer);
        };
      }, [chipVisible]);

      // The composer seat stacks the queue/steer dock above the card, so a
      // chip anchored to the card top would sit on top of it and swallow its
      // clicks. Lift the chip above everything between the seat and the card.
      useEffect(() => {
        if (!chipVisible) return undefined;
        const el = chipRef.current;
        if (el === null || typeof ResizeObserver === 'undefined') return undefined;
        const card = el.closest('[data-composer-card]');
        const seat = el.closest('[data-composer-seat]');
        if (card === null || seat === null) return undefined;
        const update = () => {
          const gap = card.getBoundingClientRect().top - seat.getBoundingClientRect().top;
          setLift(gap > 0 ? Math.round(gap) : 0);
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(seat);
        observer.observe(card);
        window.addEventListener('resize', update);
        return () => {
          observer.disconnect();
          window.removeEventListener('resize', update);
        };
      }, [chipVisible]);

      useEffect(() => {
        if (!open) return undefined;
        const el = chipRef.current;
        if (el !== null) {
          const r = el.getBoundingClientRect();
          setPos({ right: Math.max(8, Math.round(window.innerWidth - r.right)), bottom: Math.round(window.innerHeight - r.top + 8) });
        }
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        const onDown = (e) => {
          const target = e.target;
          if (chipRef.current !== null && chipRef.current.contains(target)) return;
          if (popRef.current !== null && popRef.current.contains(target)) return;
          setOpen(false);
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onDown);
        return () => {
          document.removeEventListener('keydown', onKey);
          document.removeEventListener('pointerdown', onDown);
        };
      }, [open, lift]);

      const d = snapshot !== null ? snapshot.data : null;
      const gpu = d !== null && d.gpu !== null && d.gpu !== undefined ? d.gpu : null;
      const cpuText = d !== null && typeof d.cpuPercent === 'number' ? Math.round(d.cpuPercent) + '%' : translate('unavailable');
      const memText = d !== null && typeof d.memoryPercent === 'number' ? Math.round(d.memoryPercent) + '%' : translate('unavailable');
      const cpuLevel = chipLevel(d !== null ? d.cpuPercent : null);
      const memLevel = chipLevel(d !== null ? d.memoryPercent : null);
      const gpuLevel = chipLevel(gpu !== null ? gpu.utilPercent : null);
      const gpuText = gpu !== null && typeof gpu.utilPercent === 'number' ? Math.round(gpu.utilPercent) + '%' : translate('unavailable');
      const vramAvailable = gpu !== null && typeof gpu.memUsedMiB === 'number' && typeof gpu.memTotalMiB === 'number' && gpu.memTotalMiB > 0;
      const vramPercent = vramAvailable ? (gpu.memUsedMiB / gpu.memTotalMiB) * 100 : null;
      const vramLevel = chipLevel(vramPercent);
      const vramText = vramAvailable ? Math.round(vramPercent) + '%' : translate('unavailable');
      const visibleCpu = settings.value.showCpu;
      const visibleGpu = settings.value.showGpu;
      const visibleMem = settings.value.showMem;
      const visibleVram = settings.value.showVram && vramAvailable;
      const worst = (visibleCpu && cpuLevel === 'high') || (visibleGpu && gpuLevel === 'high') || (visibleMem && memLevel === 'high') || (visibleVram && vramLevel === 'high')
        ? 'high'
        : (visibleCpu && cpuLevel === 'warn') || (visibleGpu && gpuLevel === 'warn') || (visibleMem && memLevel === 'warn') || (visibleVram && vramLevel === 'warn') ? 'warn' : 'normal';
      const memDetail = d !== null && typeof d.memoryUsedGiB === 'number' && typeof d.memoryTotalGiB === 'number'
        ? fill(translate('memDetail'), { used: d.memoryUsedGiB, total: d.memoryTotalGiB })
        : null;
      const gpuDetail = gpu !== null && visibleVram && typeof gpu.memUsedMiB === 'number' && typeof gpu.memTotalMiB === 'number'
        ? fill(translate('gpuMemDetail'), { used: gpu.memUsedMiB, total: gpu.memTotalMiB })
          + (typeof gpu.name === 'string' && gpu.name !== '' ? ' · ' + gpu.name : '')
        : null;
      const chipSegments = [];
      if (visibleCpu) {
        chipSegments.push(h('span', { key: 'cpu' },
          h('span', { className: 'sysmon-chip-key' }, 'CPU'),
          h('span', { className: 'sysmon-chip-val sysmon-chip-val-' + cpuLevel }, cpuText)));
      }
      if (visibleGpu) {
        chipSegments.push(h('span', { key: 'gpu' },
          h('span', { className: 'sysmon-chip-key' }, 'GPU'),
          h('span', { className: 'sysmon-chip-val sysmon-chip-val-' + gpuLevel }, gpuText)));
      }
      if (visibleMem) {
        chipSegments.push(h('span', { key: 'mem' },
          h('span', { className: 'sysmon-chip-key' }, 'MEM'),
          h('span', { className: 'sysmon-chip-val sysmon-chip-val-' + memLevel }, memText)));
      }
      if (visibleVram) {
        chipSegments.push(h('span', { key: 'vram' },
          h('span', { className: 'sysmon-chip-key' }, 'VRAM'),
          h('span', { className: 'sysmon-chip-val sysmon-chip-val-' + vramLevel }, vramText)));
      }
      if (!chipVisible) return null;

      return h(React.Fragment, null,
        h('button', {
          ref: chipRef,
          type: 'button',
          className: 'sysmon-chip',
          style: lift > 0 ? { bottom: 'calc(100% + ' + (CHIP_GAP_PX + lift) + 'px)' } : undefined,
          'aria-label': translate('chipAria'),
          'aria-expanded': open,
          onClick: () => setOpen((o) => !o),
        },
          h('span', { className: 'sysmon-chip-dot' + (worst === 'normal' ? '' : ' sysmon-chip-dot-' + worst), 'aria-hidden': 'true' }),
          ...chipSegments.map((seg, index) => h(React.Fragment, { key: index },
            index > 0 ? h('span', { className: 'sysmon-chip-sep', 'aria-hidden': 'true' }) : null,
            seg))),
        open && pos !== null ? ReactDOM.createPortal(h('div', {
          ref: popRef,
          className: 'sysmon-pop',
          style: { position: 'fixed', right: pos.right + 'px', bottom: pos.bottom + 'px' },
          role: 'dialog',
          'aria-label': translate('panelTitle'),
        },
          h('div', { className: 'sysmon-pop-head' },
            h('span', { className: 'sysmon-pop-title' }, translate('panelTitle')),
            h('button', { type: 'button', className: 'sysmon-pop-close', 'aria-label': translate('closeLabel'), onClick: () => setOpen(false) }, '\u00d7')),
          error !== null
            ? h('p', { className: 'sysmon-error' }, translate('fetchError') + ': ' + error)
            : snapshot === null
              ? h('p', { className: 'sysmon-note' }, translate('loading'))
              : h(React.Fragment, null,
                  settings.value.showCpu
                    ? h(MetricRow, {
                        label: translate('cpuLabel'),
                        percent: d.cpuPercent,
                        history: snapshot.cpu,
                        unavailableText: translate('unavailable'),
                      })
                    : null,
                  settings.value.showMem
                    ? h(MetricRow, {
                        label: translate('memoryLabel'),
                        percent: d.memoryPercent,
                        history: snapshot.memory,
                        detail: memDetail,
                        unavailableText: translate('unavailable'),
                      })
                    : null,
                  settings.value.showGpu
                    ? (gpu !== null
                        ? h(MetricRow, {
                            label: translate('gpuLabel'),
                            percent: gpu.utilPercent,
                            history: snapshot.gpu,
                            detail: gpuDetail,
                            unavailableText: translate('unavailable'),
                          })
                        : h('section', { className: 'sysmon-row sysmon-level-none' },
                            h('div', { className: 'sysmon-row-head' },
                              h('span', { className: 'sysmon-row-label' }, translate('gpuLabel')),
                              h('span', { className: 'sysmon-row-value' }, translate('gpuUnavailable')))))
                    : null,
                  h('p', { className: 'sysmon-note', style: { marginTop: 8 } }, translate('chipNote')))),
          document.body) : null);
    }

    function ChevronDown() {
      return h('svg', { className: 'sysmon-settings-chevron', viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M4 6.5 8 10.5l4-4', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }));
    }

    /**
     * Pill dropdown for one settings row, styled like the host's own
     * settings rows: the current option's label plus a chevron. The menu
     * opens upward when the anchor sits too close to the bottom edge.
     */
    function SettingsSelect(props) {
      const [open, setOpen] = useState(false);
      const [side, setSide] = useState('bottom');
      const anchorRef = React.useRef(null);
      const options = props.options;
      const current = options.find((option) => option.id === props.value) ?? options[0];
      const toggle = () => {
        if (open) {
          setOpen(false);
          return;
        }
        const el = anchorRef.current;
        if (el !== null) {
          const rect = el.getBoundingClientRect();
          const below = window.innerHeight - rect.bottom;
          setSide(below < options.length * 34 + 12 && rect.top > below ? 'top' : 'bottom');
        }
        setOpen(true);
      };
      if (HostMenu === null) {
        return h('select', {
          className: 'sysmon-settings-select sysmon-settings-native',
          value: props.value,
          disabled: props.disabled,
          'aria-label': props.label,
          onChange: (event) => { props.onPick(event.target.value); },
        }, ...options.map((option) => h('option', { key: option.id, value: option.id }, option.label)));
      }
      return h(HostMenu, {
        open: open,
        onClose: () => { setOpen(false); },
        items: options,
        selectedId: props.value,
        onSelect: (id) => { setOpen(false); props.onPick(id); },
        align: 'end',
        side: side,
        anchor: h('button', {
          ref: anchorRef,
          type: 'button',
          className: 'sysmon-settings-select',
          disabled: props.disabled,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-label': props.label,
          onClick: toggle,
        }, current.label, h(ChevronDown)),
      });
    }

    /**
     * Hand-rolled settings form for the bundle's Plugins detail page
     * ('plugins.bundle.config' slot, page view). Five rows, each a label with
     * a show/hide dropdown: the floating chip plus one per metric, shared by
     * the chip, its popover, and the monitor page. Changes write straight
     * through to the host config (volatile fields, so nothing remounts) and
     * every view re-renders from the settings scope subscription.
     */
    function SysmonSettings(props) {
      const t = typeof props?.translate === 'function' ? props.translate : (key) => {
        const fallback = DICTS.en[key];
        return typeof fallback === 'string' ? fallback : key;
      };
      const settings = useSysmonSettings();
      const editing = settings.status === 'ready' && settings.writable;
      const rows = [
        { field: 'chipEnabled', label: t('settingsChipEnabled') },
        { field: 'showCpu', label: t('cpuLabel') },
        { field: 'showGpu', label: t('gpuLabel') },
        { field: 'showMem', label: t('memoryLabel') },
        { field: 'showVram', label: t('settingsShowVram') },
      ];
      const showHide = [
        { id: 'show', label: t('settingsShow') },
        { id: 'hide', label: t('settingsHide') },
      ];
      return h('div', { className: 'sysmon-settings' },
        h('p', { className: 'sysmon-settings-title' }, t('settingsHeading')),
        h('p', { className: 'sysmon-settings-note' }, t('settingsNote')),
        settings.status === 'loading' ? h('p', { className: 'sysmon-note' }, t('settingsLoading')) : null,
        settings.status === 'unavailable' ? h('p', { className: 'sysmon-note' }, t('settingsUnavailable')) : null,
        settings.status === 'ready' && !settings.writable ? h('p', { className: 'sysmon-note' }, t('settingsReadOnly')) : null,
        ...rows.map((row) => h('div', { className: 'sysmon-settings-row', key: row.field },
          h('span', { className: 'sysmon-settings-label' },
            row.label,
            settings.overridden.indexOf(row.field) >= 0
              ? h('span', { className: 'sysmon-settings-custom' }, t('settingsCustom'))
              : null),
          h(SettingsSelect, {
            label: row.label,
            value: settings.value[row.field] ? 'show' : 'hide',
            disabled: !editing,
            options: showHide,
            onPick: (id) => { settings.set(row.field, id === 'show'); },
          }))),
        h('div', { className: 'sysmon-settings-foot' },
          settings.saving > 0 ? h('span', { className: 'sysmon-settings-saving' }, t('settingsSaving')) : null,
          settings.writeError !== null
            ? h('span', { className: 'sysmon-error' }, t('settingsWriteFailed') + ': ' + settings.writeError)
            : null,
          editing && settings.overridden.length > 0
            ? h('button', { type: 'button', className: 'sysmon-settings-reset', onClick: () => { settings.reset(); } }, t('settingsReset'))
            : null));
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'sysmon: dictionaries');
        ctx.effect(installStyles, 'sysmon: styles');
        const translate = (key) => {
          try {
            const bound = ctx.locale.bind(NS);
            const value = typeof bound === 'function' ? bound(key) : undefined;
            if (typeof value === 'string' && value !== '') return value;
          } catch {
            // fall through to the bundled dictionary
          }
          const fallback = DICTS.en[key];
          return typeof fallback === 'string' ? fallback : key;
        };
        // Settings scope for the Plugins-page configuration entry. When the
        // host lacks the configForms service the scope stays null: every
        // switch keeps its default and the settings section is not shown.
        try {
          settingsScope = ctx.configForms.get(ENTRY_ID);
        } catch {
          settingsScope = null;
        }
        // Right-sidebar tab, registered the same way the context-insight
        // panel does: a tab type on the sidebarRightTabs service plus the
        // pane body/title slots. The service only exists on newer hosts, so
        // when it is missing the whole registration is skipped and the
        // standalone page keeps working.
        ctx.inject(['sidebarRightTabs'], (sctx) => {
          sctx.effect(() => {
            if (typeof sctx.sidebarRightTabs?.register !== 'function') return undefined;
            return sctx.sidebarRightTabs.register({
              id: PANEL_ID,
              kind: PANEL_ID,
              priority: 'extension',
              title: () => translate('panelTitle'),
              guide: [{
                id: PANEL_ID,
                order: 20,
                title: () => translate('panelTitle'),
                description: () => translate('samplingNote'),
                icon: PanelIcon,
              }],
            });
          }, 'sysmon: right tab type');
          sctx.slots.inject('sidebar.right.pane.tab', () => sctx.slots.register({
            name: 'sidebar.right.pane.tab',
            key: PANEL_ID,
            locale: NS,
          }, (slotProps) => h(SystemMonitorPage, Object.assign({}, slotProps, { host: 'sidebar' }))));
          sctx.slots.inject('sidebar.right.pane.tab.title', () => sctx.slots.register({
            name: 'sidebar.right.pane.tab.title',
            key: PANEL_ID,
          }, () => translate('panelTitle')));
        });
        // Floating chip on the conversation composer overlay ("会话面板 · 上下文卡片"
        // in the host plugin options). Registered the same way the
        // context-insight chip registers: a list slot on the session-scoped
        // conversation.input.overlay anchor; the chip positions itself above
        // the composer card's top-right corner and is visible whenever a
        // conversation is open.
        ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
          name: 'conversation.input.overlay',
          id: PANEL_ID + '-chip',
          order: 20,
          locale: NS,
        }, (slotProps) => h(SystemMonitorChip, Object.assign({}, slotProps, { translate }))));
        // The full-page view stays registered under the same id.
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, SystemMonitorPage));
        // Plugin settings on this bundle's Plugins detail page. The entry
        // key is the bundle package name; the Plugins page renders the
        // configuration section only once such an entry exists.
        if (settingsScope !== null) {
          ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
            name: 'plugins.bundle.config',
            key: BUNDLE_NAME,
            locale: NS,
          }, (slotProps) => h(SysmonSettings, Object.assign({}, slotProps, { translate }))));
        }
      },
    };
  },
});
