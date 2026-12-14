# 系统监控 · System Monitor

![预览图 / Preview](docs/preview.png)

一个 DeepSeek Harness（DSH）桌面端插件：在会话输入框上方常驻一条实时占用悬浮条，并提供带趋势曲线的详情卡片与右侧边栏面板，监控 CPU、内存、GPU 与显存。

A DeepSeek Harness (DSH) desktop plugin that keeps a live usage chip above the composer and adds a detail card plus a right-sidebar panel with trend curves for CPU, memory, GPU, and VRAM.

---

## 中文

### 功能

- **悬浮条**：会话打开时常驻于输入框卡片右上角，显示 CPU、GPU、内存、显存四项实时占用，约每 2 秒采样一次。点击展开详情卡片，含迷你趋势曲线。
- **自动避让**：输入框上方出现排队或插话消息、提示条等内容时，悬浮条会自动上移到其上方，不会遮挡这些内容及其按钮。
- **右侧边栏面板**：左侧栏「系统监控」入口，提供完整面板与最近 60 次采样的趋势曲线。面板打开时约每秒采样一次，隐藏后自动停止。
- **阈值着色**：占用超过 80% 显示为黄色，超过 95% 显示为红色；数值与趋势曲线使用同一套配色。
- **设置**：插件详情页（插件页 → 系统监控）提供「监控设置」，共五行——悬浮窗以及 CPU、GPU、内存、显存各一项，每行右侧为「显示 / 隐藏」下拉选择。修改后立即保存，并同时作用于悬浮条、详情卡片与侧边栏面板。

### 数据来源

| 指标 | 来源 | 说明 |
| --- | --- | --- |
| CPU | 宿主进程 `os.cpus()` | 自上次采样以来的全核平均占用；首次采样或间隔超过 15 秒时显示「—」 |
| 内存 | 宿主操作系统 | 显示占用百分比与「已用 / 总量」GiB |
| GPU / 显存 | `nvidia-smi` | 命令缺失或执行失败时该行显示「GPU 不可用」并附错误文本，CPU 与内存不受影响 |

### 隐私与限制

- 采样接口为本机只读端点（`/api/dsh-sysmon-<id>/sample`），仅接受回环地址的同源请求，任何数据都不会离开本机。
- GPU 监控依赖 Windows 上的 NVIDIA 驱动与 `C:\WINDOWS\system32\nvidia-smi.exe`。
- 趋势历史保存在面板组件内，关闭并重新打开面板后会重置。
- 悬浮条、详情卡片与面板共用同一份插件配置；全部指标设为「隐藏」时面板只显示提示，悬浮条整体隐藏。

更完整的行为说明见 [docs/DETAIL.md](docs/DETAIL.md)。

---

## English

### Features

- **Floating chip**: sits at the top-right of the composer card while a conversation is open, showing live CPU, GPU, memory, and VRAM usage sampled about every 2 seconds. Click it for a detail card with mini trend curves.
- **Automatic avoidance**: when queued or steering messages, notices, or anything else is stacked above the composer, the chip lifts above it so those rows and their buttons stay visible and clickable.
- **Right-sidebar panel**: a "System monitor" entry in the left sidebar opens the full panel with trend curves of the last 60 samples. It samples about once per second while open and stops when hidden.
- **Threshold colors**: values above 80% turn yellow and above 95% turn red; the numbers and the trend curves share the same palette.
- **Settings**: the plugin detail page (Plugins page → System monitor) offers **Monitor settings** with five rows — the floating chip plus CPU, GPU, memory, and VRAM — each with a **Show / Hide** dropdown. Changes save immediately and apply to the chip, the detail card, and the sidebar panel at once.

### Data sources

| Metric | Source | Notes |
| --- | --- | --- |
| CPU | Host process `os.cpus()` | Average across all cores since the previous sample; the first sample, or a gap longer than 15 seconds, shows an em dash |
| Memory | Host operating system | Shows the percentage plus used/total GiB |
| GPU / VRAM | `nvidia-smi` | When the command is missing or fails, that row reports **GPU unavailable** with the error text; CPU and memory keep working |

### Privacy and limitations

- The sampling endpoint is local and read-only (`/api/dsh-sysmon-<id>/sample`); it accepts same-origin loopback requests only, and no data leaves the machine.
- GPU monitoring requires an NVIDIA driver with `C:\WINDOWS\system32\nvidia-smi.exe` on Windows.
- Trend history lives in the panel component and resets when the panel is closed and reopened.
- The chip, the detail card, and the panel share one plugin configuration; with every metric set to **Hide** the panel shows only a hint and the chip hides entirely.

See [docs/DETAIL.md](docs/DETAIL.md) for the full behavior reference.
