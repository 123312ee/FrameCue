# Windows 10 / 11 x64

## 在 2.0 旁边安装

1. 在旧版「我的方案」导出备份。回到启动窗口按 Ctrl+C，等服务关闭。
2. 将并行升级 ZIP 直接解压到含 `Full.cmd`、`runtime` 和 `service` 的 2.0 目录。确认 `Core-Start.cmd` 和 `Full.cmd` 在同一级。
3. 双击 `Core-Start.cmd`，或在已有完整模型的目录双击 `Core.cmd`。浏览器未自动打开时访问 [本机新版](http://127.0.0.1:17382/core.html)。
4. 在原浏览器的「我的方案」点「导入旧版记录」。请检查导入结果，然后再导出一份新版备份。

升级包仅增加文件，复用 2.0 的图卡、运行库、个人素材和模型。另有 `Core-Low-VRAM.cmd`、`Core-Writer.cmd`、`Core-External-Comfy.cmd`。如需返回旧版，结束新服务后用原来的 `Start.cmd` 或 `Full.cmd`。两个版本共用端口，不能同时打开服务。曾经自行修改过同名 Core 文件时，请先备份。

## 新安装

将便携包完整解压到本地短路径，例如 `D:\FrameCue`。启动脚本需要可写目录。带模型版本建议至少留 35 GB 空间，使用 NTFS。更新 NVIDIA 驱动并安装 [微软 VC++ x64 运行库](https://aka.ms/vs/17/release/vc_redist.x64.exe)。不要在压缩软件内部直接双击启动文件。

| 启动文件 | 用途 |
| --- | --- |
| `Start.cmd` | 选款、自由调姿、浏览器识图、编辑与导出。无需模型或密钥 |
| `Writer.cmd` | 使用本地 Qwen3-VL 2B 读图和润色，CPU 推理 |
| `Full.cmd` | 启动 Qwen 和 NVIDIA 版 ComfyUI，首次解压需要时间 |
| `Low-VRAM.cmd` | 加大预留显存，VAE 转到 CPU，适合内存紧张的任务 |
| `External-Comfy.cmd` | 接入自行启动的本机 8188 端口服务 |
| `Verify.cmd` | 只读校验模型、运行库和驱动信息 |
| `Download-Models.cmd` | 显式下载配套模型和 ComfyUI，按文件校验 |
| `Import-Models.cmd` | 从已有安装目录复制并校验兼容模型 |

新安装打开 [本机工作台](http://127.0.0.1:17382/)。轻装包已带工作台和运行库，首次使用生成前运行模型下载或导入脚本。只有写词需求时可单独运行 `Download-Writer.cmd`。完整包含 2B 和配套绘图模型，4B 是可选升级。

## 8 GB 显存与 32 GB 内存

先用 3∶4、480 × 640、单张测试。确认构图后再提高分辨率。显存不足时关闭其他显存占用较大的程序再用低显存入口。系统内存不能等量替代显存。

`Full.cmd` 保持运行时，`Test-GPU.cmd` 会生成一张图并写出报告，`Test-GPU-20.cmd` 会连续生成 20 张。两者都会使用显卡、电力与磁盘。用 `Device-Check.html` 在本地查看 JSON。实际峰值与显卡驱动、工作流和其他占用有关，不能由 CPU 测试推算。

程序只绑定本机。浏览器标签页关闭后服务可能仍在运行，回到启动窗口用 Ctrl+C 退出。ComfyUI 可能保留输入、输出和缓存，备份时请单独处理。更多内容见 [随包指南](../desktop/README-zh.txt) 和 [组件来源](../desktop/NOTICES.md)。
