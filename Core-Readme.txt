FrameCue 2.1 · 公开版并行升级包

需要已完整解压的 FrameCue 2.0 Windows x64。先导出旧版方案备份，在旧窗口按 Ctrl+C 关闭服务。
若使用双包版，请先把 FrameCue-Windows-ui.zip 和 FrameCue-Windows-kit.zip 解压到同一位置，合并 FrameCue 目录。
把本包解压到有 Full.cmd、runtime 和 service 的目录，确认 Core-Start.cmd 和 Full.cmd 在同一层。
只增加文件。如果系统提示替换已有文件，请先取消，备份旧目录后用干净的 2.0 目录重试。

双击 Core-Start.cmd 直接搭配。浏览器未打开时访问 http://127.0.0.1:17382/core.html
需要本机模型时用 Core.cmd，显存紧张时用 Core-Low-VRAM.cmd。
需要检查配套模型和运行库时用 Core-Verify.cmd。只使用工作台无需安装绘图模型。
可选的显存检查适用于安装了 NVIDIA 驱动的本机。先运行 Core-Monitor-GPU.cmd，
再点「按当前编辑试拍」做测试，导出用时记录。停止采样后用 Core-Compare-GPU.cmd 对照两份文件。
采样覆盖整张显卡，会受到其他程序影响。用时含等待和取图，不包含编辑提示词的时间。
只启动写词服务用 Core-Writer.cmd，连接已有 ComfyUI 用 Core-External-Comfy.cmd。
在原浏览器的「我的方案」中选择「导入旧版记录」，核对后另存新版备份。
返回旧版时在新版启动窗口按 Ctrl+C，再运行原来的 Start.cmd 或 Full.cmd。两版共用端口。

模板详情可选「按此模板试拍」或导出姿态包。在试拍页载入原版模板姿态包，可直接使用模板英文标签。手动编辑后可另用本机写词服务。
打开 #001，锁住人物后单换一件上衣。「原参考」看选中时的样片，「3D」看当前构图。可选 GLB 仅在本机加载，写实样例待验。
本包不含个人图库、账户密钥和生成模型，沿用原目录已有的运行库、素材与本机模型。
在「真人动作参考」搜索时只读内置目录。点「打开本张」从 GitHub 下载所选公开照片和配套文件。
在精选搜 #029 看短发侧望。用「导出清单」保存当前照片编号，「退出清单」可返回首选。「已移出」和「已隐藏」均保留文件。
单个写真包可点「打开 ZIP」直接载入。多包先解压再选「本机目录」。
需要保留拍摄角度时点「用原片姿态」。想改关节时点「拟合到 3D」，并核对双脚支点和遮挡。
成人专区独立保存，离开前请主动保存。年龄确认与内容分区不提供密码保护。
24 套公开摄影及配套文件各按原许可分发，请保留逐图作者、来源、改动与许可说明。
详见 service\dist\core\portraits\ATTRIBUTION.md、index.jsonl 及 service\dist\Core-NOTICE.md。
新增的浏览器分割组件为 Google MediaPipe SelfieMulticlass 256×256，采用 Apache-2.0 许可。
