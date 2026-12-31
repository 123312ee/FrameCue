# FrameCue 镜语 · Windows 离线安装器

使用 Windows 10 或 11 x64。运行 `FrameCue-Setup-x64.exe`，选择默认位置，点「安装」，保留「启动工作台并打开浏览器」再点「完成」。安装包未使用代码签名证书。下载后可用 PowerShell 核对这一版的 SHA-256。

```powershell
Get-FileHash .\FrameCue-Setup-x64.exe -Algorithm SHA256
```

```text
63df5175b70a7111e8962c8e5e9eb44fc048e604789e1ee32ea6d8d082fea2bd
```

也可直接用 [同版 Windows 便携包](https://codeload.github.com/123312ee/FrameCue/zip/30055e0ad6a85d231cf682e8de5a6c48ef2aa09a)。全部解压后双击 `Start.cmd`。这两种方法安装相同的 448 个文件，任选一种即可。

- 默认安装到 `%LOCALAPPDATA%\FrameCue`。如果默认位置已有项目，自动使用带编号的新目录，桌面快捷方式也会避开重名。手动选位置时请指定尚未创建的目录。
- 本机工作台地址为 [127.0.0.1:17382](http://127.0.0.1:17382/)。保持启动窗口打开，退出时在窗口按 Ctrl+C。已有旧版运行时请先停止旧版。
- 只在本机使用，无需管理员权限。编辑和导出可直接使用。本机写词与绘图可按需运行安装目录内的 `FrameCue.cmd`。请看 [Windows 指南](../../docs/windows.md)。
- 卸载前请导出个人记录并备份模型和图片。关闭程序后可删除本次新建的目录和快捷方式。

## 从已发布的便携版构建

需要 Python 3.11 以上和带 amd64-unicode 支持的 NSIS 3.11。将上面的便携包解压，在本目录执行下面的命令，将路径改为包含 `Start.cmd` 的文件夹。

```powershell
python -B build.py "D:\FrameCue-portable"
python -B build.py "D:\FrameCue-portable" FrameCue-Setup-x64.exe
```

第一条只校验文件。第二条通过临时目录打包。只复制清单列出的发布文件，校验不通过时停止。安装器会在启动前逐一核对哈希。不同编译环境和时间戳会影响新生成的 EXE 摘要。

本次在 Linux 的 Wine 10 中运行了 Windows x64 安装器和随包 Node，检查了重复安装、旧目录保护、快捷方式、`Start.cmd` 启动、编辑、撤销、导出和刷新。真实 Windows 驱动、SmartScreen 和 GPU 绘图尚未验证。
