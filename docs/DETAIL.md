# System monitor

System monitor adds a **System monitor** entry to the left sidebar. Open it to
see live CPU, memory, and GPU usage, each with a mini trend curve of the last
60 samples.

## Behavior

- While the panel is open, the client polls a local endpoint about once per
  second. When the panel is hidden, polling stops and host-side sampling
  pauses with it; there is no background timer.
- The percent value turns yellow above 80% and red above 95%; the trend
  curve uses the same colors.
- CPU usage is the average across all cores since the previous sample. The
  first sample after opening the panel, or after a gap of more than 15
  seconds, shows an em dash because there is no comparable previous reading.
- Memory usage comes from the host operating system and shows used/total
  GiB below the curve.
- The floating chip sits just above the composer card. When the composer
  stacks something above the card (queued or steering messages, a notice),
  the chip lifts above it so it never covers those rows or their buttons.
- GPU usage, VRAM use, and the adapter name are read from `nvidia-smi`. If
  the command is missing or fails, the GPU row reports **GPU unavailable**
  with the error text; CPU and memory keep working.

## Settings

Open the plugin's detail page (Plugins page → System monitor) for a
**Monitor settings** form with five rows: the floating chip, and one per
metric (CPU, GPU, memory, VRAM). Each row has a dropdown set to **Show** or
**Hide**, and applies to the chip, its popover, and this page at once, saving
immediately. With every metric set to Hide the page shows only a hint; the
chip hides when its own row is set to Hide or no segment remains.

## Limitations

- The endpoint is local and read-only: loopback requests only, and nothing
  leaves the machine.
- GPU support requires an NVIDIA driver with `nvidia-smi` on Windows
  (`C:\WINDOWS\system32\nvidia-smi.exe`).
- The trend history lives in the page component and resets when the panel
  is closed and reopened.

## 中文说明

安装后左侧栏会出现「系统监控」入口，打开后可查看 CPU、内存、GPU 的实时占用，以及最近 60 次采样的迷你趋势曲线。

### 行为

- 面板打开时约每秒采样一次；面板隐藏后停止轮询，宿主端随之停止采样，没有后台定时器。
- 占用超过 80% 显示为黄色、超过 95% 显示为红色，趋势曲线使用同一套配色。
- CPU 为距上次采样的全核平均占用。打开面板后的首次采样，或间隔超过 15 秒后的采样，没有可比的前值，显示「—」。
- 内存来自宿主操作系统，曲线下方显示「已用 / 总量」GiB。
- 悬浮窗位于输入框卡片上方。输入框上方出现排队或插话消息、提示条等内容时，悬浮窗会自动上移到它们上方，不会遮挡这些行及其按钮。
- GPU 占用、显存与显卡名称来自 `nvidia-smi`。命令缺失或执行失败时，该行显示「GPU 不可用」并附错误文本，CPU 与内存不受影响。

### 设置

插件详情页（插件页 → 系统监控）提供「监控设置」，共五行：悬浮窗，以及 CPU、GPU、内存、显存各一项。每行右侧是一个「显示 / 隐藏」下拉选择，同时作用于悬浮窗、其弹出卡片和本页面，修改后立即保存。

全部指标设为「隐藏」时，页面只显示提示；悬浮窗设为「隐藏」或没有任何分段可见时，悬浮窗整体隐藏。

### 限制

- 采样接口为本机只读端点，仅接受回环地址的请求，任何数据都不会离开本机。
- GPU 监控依赖 Windows 上的 NVIDIA 驱动与 `C:\WINDOWS\system32\nvidia-smi.exe`。
- 趋势历史保存在页面组件内，关闭并重新打开面板后会重置。

