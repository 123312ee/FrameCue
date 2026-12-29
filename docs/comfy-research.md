# 绘图引擎选型记录

**结论** 继续使用 FrameCue 的选款、姿势、机位、私人素材与保存格式。增加一层本机接口，将可编辑参数编译为 ComfyUI 的内置节点图。画布、复杂工作流和第三方插件留在独立引擎里。这样保留现有工作流，也不必在 FrameCue 中再维护一份采样器和显存管理实现。

## 比较方法

优先考虑五个问题。能否沿用现有人物与私人素材。能否在 Windows 上用 8 GB 显存逐张生图。是否支持按姿势、深度和局部遮罩控制。是否有清楚的本地调用边界。升级、许可证和后续维护会给用户增加多少负担。

下表的时间是本次调查读取到的默认分支提交时间，按 UTC 记。链接指向当时的提交与许可证。最近有提交不代表某台电脑上的速度或特定节点已经得到验证。成本是针对 FrameCue 的相对工程判断，未对所有候选逐个安装跑分。

| 项目、核查版本与许可 | 适合借鉴的设计 | 安装、硬件与维护取舍 | 本次采用方式 |
| --- | --- | --- | --- |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI/tree/cf82f2ac9899a04303c1b7cdbbfb17e5c74d0733) · 2026-12-28 · [GPL-3.0](https://github.com/Comfy-Org/ComfyUI/blob/cf82f2ac9899a04303c1b7cdbbfb17e5c74d0733/LICENSE) | 节点图、独立 HTTP 接口、任务状态、原生 ControlNet、LoRA、分块 VAE | Windows 便携版或独立 Python 环境。显存调度和缓存可调，效果取决于模型、画幅和附加节点。直接使用节点图的新手成本较高 | **接入**。保留原生工作流入口，为常见流程生成已知内置节点图。接入成本中等，后续用接口测试覆盖版本变化 |
| [ComfyUI-Manager](https://github.com/Comfy-Org/ComfyUI-Manager/tree/3997dcdeaa4ddf24addeb7f71f1c8ef7a8fee760) · 2026-12-28 · [GPL-3.0](https://github.com/Comfy-Org/ComfyUI-Manager/blob/3997dcdeaa4ddf24addeb7f71f1c8ef7a8fee760/LICENSE.txt) | 缺失节点检查、组件目录、扩展管理 | 依赖 ComfyUI 环境。扩展会引入额外 Python 包、版本冲突及信任边界，额外显存视节点而定 | **借鉴模型检查**。检测已有模型并提示缺项。无需默认安装管理器或自动下载第三方扩展 |
| [InvokeAI](https://github.com/invoke-ai/InvokeAI/tree/df7f1978bba15136de2276bec8bc31a6d60906fc) · 2026-12-27 · [Apache-2.0](https://github.com/invoke-ai/InvokeAI/blob/df7f1978bba15136de2276bec8bc31a6d60906fc/LICENSE) | 画布、项目、图层、把工作流变成表单 | 自有安装器、模型管理与节点体系。项目文档的 SDXL 最低显存为 8 GB，附加模型后仍需留余量。移植现有配方、动作和素材成本高 | **借鉴局部编辑和配方复用**。本次只实现笔刷重绘及成图复用，保留原工作台 |
| [SwarmUI](https://github.com/mcmonkeyprojects/SwarmUI/tree/c76632cb79f8e6452718262f3edcab9177122669) · 2026-12-29 · [MIT](https://github.com/mcmonkeyprojects/SwarmUI/blob/c76632cb79f8e6452718262f3edcab9177122669/LICENSE.txt) | 普通生成页与专业工作流分离，多后端调度 | Windows 安装涉及 .NET、Git 及配套后端。主要显存开销仍取决于后端和模型。整套接管会叠加服务与扩展管理成本 | **借鉴双模式**。简洁设置、专业参数和直达原生工作流并存。单卡只使用一个后端 |
| [Stable Diffusion WebUI Forge](https://github.com/lllyasviel/stable-diffusion-webui-forge/tree/dfdcbab685e57677014f05a3309b48cc87383167) · 2025-06-26 · [AGPL-3.0](https://github.com/lllyasviel/stable-diffusion-webui-forge/blob/dfdcbab685e57677014f05a3309b48cc87383167/LICENSE.txt) | 显存预算、模型卸载和低显存参数 | Python、Gradio 与 WebUI 扩展生态。有便携包，较旧构建对 RTX 5060 的兼容性需另验。接入后还需维护第二套 API 与参数映射 | **借鉴资源控制**。保留分块、降低配置和空闲卸载。没有复制 Forge 代码 |
| [Fooocus](https://github.com/lllyasviel/Fooocus/tree/ae05379cc97bc4361ec8b4ec90193dab21be763f) · 2025-09-02 · [GPL-3.0](https://github.com/lllyasviel/Fooocus/blob/ae05379cc97bc4361ec8b4ec90193dab21be763f/LICENSE) | 模式预设、减少调参、新手快速试图 | Windows 包与 Gradio。以 SDXL 为核心，项目自述进入有限 LTS，主要修复错误。低配示例依赖内存与虚拟内存，不能直接换算为本机速度 | **借鉴开箱体验**。按已识别的模型组合预填参数，专业模式仍可改种子、采样和控制图 |

## 为什么选择分开维护

- **扩展原有试拍引擎**。它的请求格式主要接收图卡、预设 ID 和数值，不能直接承接详细手改稿、单独的参考图和多种工作流。补齐每种模型、权重加载、缓存、排队和错误恢复需要长期维护。
- **迁移至另一套完整应用**。可以立即得到成熟画布或扩展生态，但现有素材、用户收藏、机位、3D 关节、历史方案和导入校验都要适配新状态模型。迁移与回归成本最高。
- **保留工作台，接入一个本机引擎**。FrameCue 只需要维护配方到节点图的映射、受限的本机调用、队列与结果复用。用户可以保留当前的 ComfyUI 安装。内置流程只接受 SD 1.5、SDXL 同类的单文件检查点，FLUX、Qwen Image、Z-Image 等不同架构需要单独定义加载流程，不能将换个文件名当成适配完成。

这些项目各有自己的源码分发义务。将引擎当作独立进程调用，便于管理和更新。若另行打包第三方程序或再分发权重，仍需保留相应许可、归属、所需源码与其他材料。项目许可证不能替代模型和素材的使用授权。

## 接口核对

- [官方 HTTP 路由](https://docs.comfy.org/development/comfyui-server/comms_routes)与[服务端源码](https://github.com/Comfy-Org/ComfyUI/blob/cf82f2ac9899a04303c1b7cdbbfb17e5c74d0733/server.py)用于核对模型、任务、上传、历史、取图、卸载和按 ID 取消。
- [原生图像节点](https://github.com/Comfy-Org/ComfyUI/blob/cf82f2ac9899a04303c1b7cdbbfb17e5c74d0733/nodes.py)和[遮罩合成](https://github.com/Comfy-Org/ComfyUI/blob/cf82f2ac9899a04303c1b7cdbbfb17e5c74d0733/comfy_extras/nodes_mask.py)用于核对采样、分块与局部重绘输入。
- [启动参数](https://github.com/Comfy-Org/ComfyUI/blob/cf82f2ac9899a04303c1b7cdbbfb17e5c74d0733/comfy/cli_args.py)用于核对动态显存、缓存、离线运行和元数据选项。

详见[本地生图与隐私说明](comfy.md)。
