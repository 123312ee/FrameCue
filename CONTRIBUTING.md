# 参与 FrameCue

请从独立分支开始。版本库包含公开、可分发的示例和原图授权记录。将个人图卡、照片、成图、API 密钥、模型、缓存和安装包保存在仓库外。

## 本地验证

Node.js 22.14+，首次安装需要访问 npm 和 MediaPipe 模型站点。在仓库根目录运行以下命令。

```sh
npm ci
npm run format:check
npm run check
python -B -m unittest discover -s tests -p '*_test.py'
npm start -- --host 127.0.0.1 --port 17431
```

Python 用例建议使用 3.12。绘图依赖与模型请按需安装，见 [旧渲染器记录](docs/renderer.md)。浏览器测试需 Python Playwright 和 Chromium。设置 `CHROME` 可指定 Chromium 可执行文件。以下命令适用于已准备好浏览器的 Linux 开发环境，在另一终端执行。

```sh
python -B tests/core-browser.py http://127.0.0.1:17431/
python -B tests/comfy-browser.py
python -B tests/device-report-browser.py --chromium /usr/bin/chromium
```

`core-browser.py` 可以在网址后追加 `flows`、`references`、`layout`、`handoff`、`writer` 单独复查。无额外参数时运行全部检查。将 `FRAMECUE_TEST_DIR` 指向仓库外临时目录存放测试截图。请勿提交私人素材截图。ComfyUI 测试默认使用本机模拟服务，明确指定真实端点才发起实际生图，运行前请核对硬件、模型和权限。

## 构建和离线包

```sh
npm run build
npm run pack:folder -- ../FrameCue-folder.zip
npm run build:offline
python -B tests/folder-open.py ../FrameCue-folder.zip --browser firefox
python -B tests/folder-open.py ../FrameCue-folder.zip --browser chromium --loopback
python -B tests/standalone.py FrameCue.html --firefox
python -B tests/standalone.py FrameCue.html --loopback
```

`build:offline` 会写入仓库根目录的 `FrameCue.html`。请先备份自己的旧文件。文件夹与单文件均可测试。企业浏览器策略禁用本地脚本时用 `--loopback` 验证独立包。构建不需要私人素材。

## Windows 便携包

在已完成 `npm run build` 的目录执行。输入二进制和上游许可放在仓库外，版本、来源及固定摘要见 [组件列表](desktop/binaries.json)、[构建脚本](desktop/build-portable.py) 和 [第三方说明](desktop/NOTICES.md)。输出应为全新路径。

```sh
python desktop/build-portable.py ../windows-inputs ../FrameCue
python desktop/build-portable.py --core-only ../FrameCue-Upgrade.zip
```

第一个命令只创建程序和公开素材，不打包私人资料或模型。升级包依赖未改名的 2.0 运行库。测试启动、退出、旧版回退和模型校验后再交付。

## 修改素材

按 [素材说明](art/README.md) 维护编号和顺序。追加衣物时检查中英文、画幅裁切、遮挡、颜色与材质覆盖。修改动作时检查关节限位、脚底接触、镜像及多部位移植。修改后更新原有用例中的基准数量并给新行为加回归测试。旧编号不能指向不同的衣物或姿势。
