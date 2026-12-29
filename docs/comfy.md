# 在 FrameCue 里用本机 ComfyUI 出图

在工作台选好人物、衣服、动作和场景后，打开「本地生图」。先看右边的构图，再核对左边的提示词。**文生图默认只发文字**。如果手臂位置、双腿朝向或坐姿很重要，请打开「动作与深度控制」选择匹配的 ControlNet，并点「引导图」检查实际输入。

**更贴近预览** 在 3D 中点「按此视角出图」，再打开「本地生图 → 跟随当前构图」。这会把渲染图用作底图，在配套模型上同时打开 OpenPose。手动画过的蒙版和自选原图会受到保护。想更像原来的背景或道具，可以适当降低重绘幅度。想减弱人台质感，可以提高重绘幅度。两种方向都可能丢失细节。先固定种子再一次改一个参数。

## 第一次使用

[Windows 便携版](windows.md)可通过 `Full.cmd` 一起启动工作台、写手和绘图服务。已有 8188 服务时用 `External-Comfy.cmd`。

1. 在同一台 Windows 电脑启动 ComfyUI 和 FrameCue。使用本机浏览器打开 FrameCue 的 `http://127.0.0.1` 或 `http://localhost` 地址。
2. 点击「重新检测」。左上角应显示 ComfyUI 版本。基础模型下方会显示当前设备。如果显示 CPU，说明引擎没有使用你的显卡。
3. 如果已安装匹配的 Realistic Vision、VAE 和 LCM LoRA，「轻快 · LCM 1.5」会自动配对。先试 1 张，再调整提示词或按同一构图切到「轻量 · SD 1.5」比较细节。如果自行使用 SDXL 基础模型，建议从「试拍 · SDXL」开始。
4. 点「生成 1 张」。队列一次只提交一张，后续任务可以暂停。生成期间可以关掉面板继续选款，请保持当前网页、启动窗口和 ComfyUI 运行。
5. 点击成图放大。点「复用」可重新载入本次生成的文字、种子、参考图和采样参数，点「配方」下载 ZIP。「回工作台」恢复选款，完整生图参数在「复用」或配方包中。

浏览器无法连接本机服务时仍可导出工作流。出于隐私考虑，云端预览和单文件 HTML 不会尝试连接你电脑上的端口。

## 本地安装与检查

已使用 Windows 启动包的用户请优先遵循包内说明。以下命令适用于已经安装好 ComfyUI Python 环境，并从源码启动 FrameCue 的情况。

在 **ComfyUI 目录** 用它自己的 Python 环境运行以下命令。Windows 便携版可将 `python main.py` 替换为从便携版目录运行的 `.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build`。

```powershell
python main.py --listen 127.0.0.1 --port 8188 --reserve-vram 1 --cache-none --offline --disable-all-custom-nodes
```

在另一个窗口中切到 **FrameCue 目录**。首次安装项目依赖并构建后运行以下命令。

```powershell
node tools/serve.mjs --host 127.0.0.1 --port 17382 --comfy-port 8188
```

访问 <http://127.0.0.1:17382/>。如已启动自己的 ComfyUI 实例，保留现有服务，只需把 `--comfy-port` 改成相应端口。FrameCue 固定连接本机 IPv4 回环地址，不接受远程主机。切换浏览器、主机名、端口或浏览器用户会切换存储空间。

- [ComfyUI Windows 官方安装说明](https://docs.comfy.org/installation/comfyui_portable_windows) 提供便携版安装方法。
- [NVIDIA 的计算能力表](https://developer.nvidia.com/cuda/gpus) 将 GeForce RTX 5060 列为 12.0。请选择实际包含 `sm_120` 支持的 CUDA 构建，并更新对应显卡驱动。[PyTorch 2.7](https://pytorch.org/blog/pytorch-2-7/) 起提供支持 Blackwell 的 CUDA 12.8 二进制包。版本号较新但使用 CPU 或不支持该架构的构建，仍不能调用这块显卡。
- 在 ComfyUI 使用的 Python 环境里运行 `python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available(), torch.cuda.get_arch_list())"`。进一步运行 `python -c "import torch; print(torch.cuda.get_device_name(0), torch.ones(1, device='cuda').sum().item())"` 检验真实的 CUDA 运算。
- `--reserve-vram 1` 留出系统显示余量。`--cache-none` 用更多重算降低缓存占用。新版 ComfyUI 启用动态显存时，`--lowvram` 可能不起作用。`--offline` 限制前端联网并禁用合作方节点。不同版本的启动选项请以 `python main.py --help` 为准。
- 可选 `--disable-metadata` 防止 ComfyUI 在原始成图中写入提示词。请勿对外开放本机引擎端口。

## 模型目录

所有路径相对 `ComfyUI/models`。安装来源可信、许可适合其用途的模型，放好后点「重新检测」。

| 目录 | 用途 | 配置注意事项 |
| --- | --- | --- |
| `checkpoints` | SDXL 或 SD 1.5 单文件基础模型 | 需要包含 UNet 与文本编码器。带完整 VAE 时可选「跟随基础模型」 |
| `vae` | 独立 VAE | 无 VAE 版本必须单独指定 |
| `loras` | 一个风格、角色或 LCM 加速 LoRA | 与基础模型架构一致。模型和 CLIP 共用同一权重 |
| `controlnet` | 一个动作或深度控制模型 | OpenPose 与深度模型分别使用对应引导图，同时检查 SDXL 或 SD 1.5 版本 |
| `upscale_models` | 兼容的图片放大模型 | 先按原生倍率执行，再缩到两倍输出尺寸 |

预设以文件名识别 `Realistic_Vision_V6.0_NV_B1_fp16.safetensors`、`FrameCue-VAE.safetensors` 和 `FrameCue-LCM15.safetensors`。按上述顺序分放至 `checkpoints`、`vae`、`loras`。也能识别旧包中对应的 `diffusion_pytorch_model.safetensors`、`pytorch_lora_weights.safetensors`，后两个名称比较通用，请在专业模式核对确实是匹配的 VAE 和 SD 1.5 LCM LoRA。文件名识别不能验证权重内容。缺少这组权重时依然可以选择自己的模型。

## 为 8 GB 显存选择参数

下表是 3:4 画幅的**起始参数**。显存是否足够受模型、驱动、其他程序和参考图影响。帧率和出图耗时需在自己的电脑上测量。

| 预设 | 单张尺寸 | 步数 | CFG | 采样器和调度器 |
| --- | --- | ---: | ---: | --- |
| 轻快 · LCM 1.5 | 480 × 640 | 6 | 1.5 | lcm + sgm_uniform，LCM 权重 1 |
| 轻量 · SD 1.5 | 480 × 640 | 20 | 7 | dpmpp_2m + karras |
| 试拍 · SDXL | 576 × 768 | 12 | 6 | dpmpp_2m + karras |
| 标准 · SDXL | 768 × 1024 | 24 | 6 | dpmpp_2m + karras |
| 精细 · SDXL | 约 1 百万像素 | 32 | 6 | dpmpp_2m + karras |

- 预设改变尺寸和采样参数。除已知的 LCM 配对外，不会替你更换基础模型。请让模型与预设标签匹配。精细档按比例取整到 8 的倍数。
- 专业模式允许调整宽高、种子、采样器、调度器、步数、CFG、VAE、LoRA 和放大模型。固定种子可以比较不同参数。同一批次逐张加 1。不同硬件、软件版本、权重和计算方式仍可能造成差异。
- 除轻快档外默认使用分块 VAE 解码。图生图也可分块编码。局部重绘使用带噪声遮罩的编码器，只有解码可分块。所有模式的初始画幅在 1,048,576 像素内，逐张生成，不一次在显存中展开整批。
- 显存不足时先点「降低配置」，关闭 LoRA、控制与放大模型，切到轻量尺寸并保持独立 VAE。检查基础模型仍然适用。若依然失败，请关闭其他占用显存的程序，停止并发生成，检查 ComfyUI 日志。
- 在「本机存储与显存」可以关闭空闲卸载。默认在本批最后一张完成后，确认引擎队列没有其他任务才请求释放模型与缓存。请求作用于整个引擎。共享实例用户可关闭此项。
- 只有检测到当前任务的采样器步数时才显示进度条。其他情况显示引擎状态和已用时间。新版引擎可按任务 ID 请求取消。不支持单独停止的旧版仅允许移除本任务的排队项，不会发送全局中断。

## 按目标选择输入

| 想做的事 | 操作 |
| --- | --- |
| 只想试衣服、场景或描述 | 选择「文生图」，关闭控制模型 |
| 保持手臂位置或轮廓 | 打开「动作与深度控制」，选择同架构模型，再看「引导图」中的骨架或深度 |
| 已有照片，想换风格或材质 | 选择「图生图」，拖入或粘贴原图。重绘强度从 0.45 左右逐步增加 |
| 只改外套或照片局部 | 选择「局部重绘」，用笔刷涂抹区域。也可以选历史成图并点「局部改」 |
| 想比较两张照片的生成区别 | 固定同一模型、种子和构图，只改一个变量，再分别从历史打开或下载配方 |

原图与引导图按目标画幅居中裁切。更改画幅后请复核标注。重绘完成后将未标记区域与裁切原图合成。如随后启用放大模型，整张图的像素都可能变化。模型的角色一致性主要依靠匹配的人物 LoRA、参考图与提示词，无法保证每张照片拥有完全相同的人脸。

## 工作流与私人文件

「导出工作流」可在离线选款时使用。纯文生图导出 ComfyUI API JSON。涉及原图或引导图时会导出 ZIP。成图下方的「配方」始终导出 ZIP。

- `workflow-api.json` 是提交给 ComfyUI `/prompt` 的图结构。直接调用时将图放在请求体的 `prompt` 字段中。使用有图片的配方前，需将包里的 `input` 文件放进 ComfyUI 输入目录，避免覆盖已有的同名文件。
- `framecue.json` 包含 FrameCue 选款、正负提示词、参数、种子和模型文件名。要在 FrameCue 重用，请直接导入 ZIP。模型文件单独安装，不包含在配方里。原生节点画布 JSON 与 API JSON 格式不同。
- 导入外部 API JSON 只提取能识别的单模型、单采样阶段参数。不会执行外部图、安装插件、加载原图路径或自动提交任务。复杂工作流请用「工作流界面」在原生 ComfyUI 中打开。
- 提交前图片在浏览器内按尺寸重编码，发送到本机引擎时使用随机文件名。ComfyUI 仍会在 `input` 中保留参考图片，在 `output/FrameCue` 中保存成图，在引擎中保留历史。通过 FrameCue 下载的 PNG 已移除嵌入的提示词元数据，配方 ZIP 和引擎原始文件可能包含私人信息。
- 默认在本机浏览器保留最近 12 份成功的成图、配方与输入图。同一页面内重新打开完全相同的选款时，还会恢复上次编辑的原图和参数。可以在「本机存储与显存」关闭，浏览器移除记录不会删除 ComfyUI 的文件。仅在当前页面暂存的任务、未保存的修改和正在等待的批次在刷新后会丢失。请先下载重要配方。

## 在 RTX 5060 上验证本机安装

Windows GPU 版配套环境使用 ComfyUI 0.50.0 和 PyTorch 2.14.1+cu130。使用这套 CUDA 13.0 构建时，请确保驱动支持 CUDA 13.0。若引擎启动失败或误用 CPU，先在引擎自己的环境中做上面的 CUDA 运算检查。

启动工作台和引擎后，在 Windows 版目录打开 **命令提示符**。默认测试一张。第一条命令完成后可运行第二条进行连续测试。源码版将 `runtime\node.exe service\tools\comfy-check.mjs` 换成 `node tools/comfy-check.mjs`。`--port` 填 FrameCue 工作台的监听端口。

```bat
runtime\node.exe service\tools\comfy-check.mjs --port 17382 --count 1 > FrameCue-GPU-one.json
runtime\node.exe service\tools\comfy-check.mjs --port 17382 --count 20 > FrameCue-GPU.json
```

检测工具要求 CUDA 与前述三件套就绪。它用固定的果园风景描述和不同种子逐张生成，验证每张 PNG 并在 ComfyUI 的输出目录保留结果。不会读取工作台中的照片或手改稿。`--allow-cpu` 可用于 CPU 环境的单独诊断，不会将系统内存计为显存。

- `ok` 和 `summary.completed` 表示请求是否完整执行、通过 PNG 校验的数量。错误或中断时不会继续提交剩余任务。
- `firstMs` 是第一张耗时，可能包括模型加载。`repeatMedianMs` 是后续图的中位时间，包含提交、等待、取图和校验。
- `minSampledGpuFreeMiB` 为引擎报告的最低可用显存采样值，`repeatGpuFreeDeltaMiB` 为重复阶段首尾两张图完成后的可用显存差。采样间隔约一秒，可能错过短时峰值。该数据受其他应用及引擎缓存影响，不能单凭它证明存在或排除内存泄漏。
- `unloadRequestAccepted` 表示本机引擎已接收空闲卸载请求，`after` 为随后一次采样。引擎在工作线程中异步释放缓存。
- 这项检查覆盖 480 × 640 的 LCM 1.5 工作流。SDXL、ControlNet、重绘和放大需要分别验证。

## 回归验证

```powershell
node --test tests/comfy.test.mjs tests/comfy-check.test.mjs
python tests/comfy-browser.py
```

第二条命令需要 Playwright 和 Chromium。两项检查使用本机测试服务器和纯色 PNG，验证浏览器、任务队列、导出与回放链路，不用于判断模型画质或 RTX 5060 性能。另见[开源绘图引擎选型记录](comfy-research.md)。
