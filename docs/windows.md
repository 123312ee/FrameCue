# Windows 本地版

适用 Windows 10 / 11 x64。以 RTX 5060 8 GB、32 GB 系统内存为目标配置。工作台沿用浏览器界面。完整模式把写稿交给 CPU，显卡留给 ComfyUI。**开发机是 Linux CPU 环境。本文中的显存预留值是配置，实际峰值、速度、驱动和 Windows 启动行为要在目标机器测量。**

## 第一次打开

1. 把整个包解压到本地 NTFS 盘的短路径，如 `D:\FrameCue`，建议留 30 GB。检查包内 `runtime`、`service` 和启动脚本处在同一层。更新 NVIDIA 驱动，安装 [Visual C++ 2015–2022 x64 运行库](https://aka.ms/vs/17/release/vc_redist.x64.exe)。
2. 双击 `Start.cmd` 先看选款。它不下载模型，也不需要 API 密钥。工作台地址为 `http://127.0.0.1:17382/`。切换入口前，在旧窗口按 Ctrl + C 退出。
3. 按下表选择安装与启动入口。**公开轻量包不附模型权重。** 下载工具只处理缺少的组件，验证文件大小和 SHA-256。网络中断可再次运行。需连接 GitHub 和 Hugging Face，使用前阅读对应许可证。
4. 本机出图先看显卡和空间，再用 `Full.cmd`。第一次会解开 ComfyUI 便携包。它在 `127.0.0.1:18188` 运行，写手在首次使用时加载。请保留命令窗口。绘图服务失败时工作台仍可使用，按窗口提示检查问题。

| 想做什么 | 首次准备 | 启动 |
| --- | --- | --- |
| 搭配、看 3D、手改和导出 | 无 | `Start.cmd` |
| 参考图反推、扩写、按段落改写 | `Download-Writer.cmd` | `Writer.cmd` |
| 同时使用本机语言、视觉和绘图模型 | `Download-Models.cmd` 或使用已带模型的完整包 | `Full.cmd` |
| 显存紧张时换低占用模式 | 同上 | `Low-VRAM.cmd` |
| 已有本机 ComfyUI | 先自行启动 8188。写手模型可选 | `External-Comfy.cmd` |
| 另试 Qwen3-VL 4B | 标准完整组件及 `Download-4B.cmd` | `Full-4B.cmd` |
| 沿用旧包里能匹配的模型 | `Import-Models.cmd` 里拖入旧根目录，核验后只复制，缺少的用 `Download-Models.cmd` 补齐 | `Full.cmd` |

**离线使用** 安装后不必保持联网。绘图和写手均在本机运行。预览和本地保存需要浏览器。若用外接服务，检查它的网络、存储和隐私选项。通过本机绘图生成的图片在 `Pictures` 内，送入 ComfyUI 的原图与引导图可能留在引擎的输入和临时文件夹里。

## 8 GB 显存先试这套

- 标准模式预留 1 GiB，低显存模式预留 1.6 GiB 并使用 CPU 解码，减少显存压力。动态显存管理和驱动版本会影响实际占用。
- 选「轻快 · LCM 1.5」，单张 480 × 640，先看手脚和构图。默认使用配套的 Realistic Vision、VAE、LCM LoRA。场景或动作容易漂移时，使用「跟随当前构图」。先核对底图与骨架，再试不同的重绘幅度。
- 按原比例逐级提高尺寸。出现显存不足先回到单张小尺寸，关掉其他显存占用较高的程序，再试 `Low-VRAM.cmd`。不要同时开两套本机绘图服务。
- 选择了 SDXL、FLUX 等文字模板不代表已安装相应模型。需要自己的权重和兼容的工作流。默认关闭第三方节点。
- 启动时先看 `Verify.cmd` 检出的显卡、显存、驱动和组件。保持 `Full.cmd` 窗口打开，双击 `Test-GPU.cmd` 请求一次真实出图。首次成功后再试 `Test-GPU-20.cmd` 连续 20 张。脚本在根目录写出同名 `-result.json` 并占用 GPU 和磁盘。请勿在工作期间重复运行。

## 读懂本机报告

把 [报告阅读器](device-check.html) 通过 GitHub 的 Download raw file 按钮保存为 HTML。双击打开，选择运行结束后的 `Test-GPU-result.json` 或 `Test-GPU-20-result.json`。也可以把文件拖入页面。阅读器只在浏览器内解析，断网也可以使用。内置的 20 张示例来自开发环境的 Linux CPU 实测。

- **首张耗时**可能包含加载模型的时间。连续耗时取第二张开始的中位数。
- **最低可用显存**来自引擎的间隔采样，可能错过瞬时峰值。单击柱形切换记录，按左右方向键逐张检查。
- **检查未完成**时先看启动窗口。只运行 `Start.cmd` 时没有本地引擎。出现 `WinError 126`、`shm.dll` 或 `VCRUNTIME140_THREADS.dll` 加载错误时，可先安装或修复[微软官方 Visual C++ x64 运行库](https://aka.ms/vc14/vc_redist.x64.exe)，按提示重启系统，更新 NVIDIA 驱动，再试 `Full.cmd`。请勿从不明网站下载单个 DLL。

每次执行同一个测试会重写同名 JSON。若要比较两种显存模式，先将第一次的报告改名保留，再切换入口。

更多操作见[工坊](workshop.md)与[ComfyUI 使用说明](comfy.md)。[选型与运行成本](architecture.md)列出了本机模式的取舍。

## 从源码生成公开便携包

需要 Python 3.11+、Node.js 22.14+、npm，以及[运行源码](../README.md#从源码运行)所需的构建依赖。输入放在独立文件夹。下面的文件名区分大小写。

| 文件 | 来源 |
| --- | --- |
| `node-v22.24.0-win-x64.zip` | [Node.js 官方发行目录](https://nodejs.org/dist/v22.24.0/) |
| `llama-b13792-bin-win-cpu-x64.zip`、`llama-LICENSE.txt` | [llama.cpp b13792](https://github.com/ggml-org/llama.cpp/releases/tag/b13792) 和该标签的 LICENSE |
| `7za.exe`、`7zip-LICENSE.txt`、`7z2606-src.tar.xz` | [7-Zip 26.06](https://github.com/ip7z/7zip/releases/tag/26.06)。从 `7z2606-extra.7z` 提取 `x64/7za.exe` 与许可文本 |
| `ComfyUI-0.50.0-source.tar.gz`、`ComfyUI-LICENSE.txt` | [v0.50.0 源码归档](https://codeload.github.com/Comfy-Org/ComfyUI/tar.gz/refs/tags/v0.50.0) 及其中的 LICENSE |

`desktop/binaries.json` 和 `desktop/build-portable.py` 固定了二进制和源代码包的大小或校验值。若上游重新打包导致校验不符，请先核实具体版本与差异。构建目标必须是仓库外的全新路径。请使用干净检出，防止本机测试文件混入 `dist`。

```powershell
npm ci
npm run setup
npm run check
python desktop/build-portable.py D:\FrameCue-deps D:\release\FrameCue
```

打包程序只复制公开构建、服务脚本和必要运行组件。运行时权重按 [binaries.json](../desktop/binaries.json) 与 [models.lock.json](../renderer/models.lock.json) 下载。组件授权见 [NOTICES](../desktop/NOTICES.md)。

## 调试本机服务

从仓库运行 `npm run build` 后可单独连接本机兼容端点。下面的 `local-model` 要改为服务实际接受的模型名。外接模型需要支持 OpenAI 兼容的聊天补全接口，读图还需要图像输入支持。

```shell
node tools/serve.mjs --host 127.0.0.1 --port 17382 --writer-port 8080 --writer-id local-model --comfy-port 8188
```

如使用本地 GGUF 文件，可用 `--writer` 指定 llama-server 可执行文件，用 `--writer-model` 和 `--writer-vision` 指定主模型和匹配的 mmproj。程序只在本机回环地址启用这类接口。不需要把密钥写进页面或模型目录。
