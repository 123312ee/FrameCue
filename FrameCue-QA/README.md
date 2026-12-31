# 镜语 · 验收记录读法

本包供技术复验。工作台和离线预览另包。请从一份新的公开源码解压目录运行，所有输出放在自己的空测试目录中，无需个人图库。软件版本、实际截图和原始计时都在 screens 目录中。日志中显示的路径做了脱敏，字节校验和图像未改。

## 先看这些记录

- baseline/check 与 logs/release-check.log 分别为改前、改后整套类型检查、Node 测试和构建。其他 logs 是格式、Python、实拍工具、浏览器工作流与发行包的验证。
- regressions 中保留有意复现问题的失败日志。发生于各项修复之前，不计作完成测试。所有通过项看对应的最终记录。
- screens/old 和 screens/new 来自实际工作台，按相同文件名比对。旧版 #413 的同机位完整截图另见 screens/old-413。时间戳和浏览器下载标识会变化。
- screens/glb 和 screens/no-webgl 分别为软件 WebGL 与禁用 WebGL。仅验证工程人台。对照质量看参数映射、关节和输入导出，不能用这个人台验收写实美术。
- screens/actions 是底部切换、按住对照、返回位置、桌面与手机共用单品编辑器等操作。screens/bridge-demo 中的成图是接口测试样本，仅验证流程。15 张实际 ComfyUI 试拍全部在独立的 FrameCue-430 包。
- windows 保存便携包里的文件校验与 Linux 脚本验证截图。没有运行 Windows 可执行程序。offline 中 file 代表 Firefox 直接打开本地路径，http 代表 Chromium 只使用回环地址。Chromium 环境的策略禁止直接打开本地文件。
- timing 中保留基线、最终版和程序调整前的逐轮原始计时。对外采用相同浏览器的五轮中位数。每轮新建页面，静态本机服务器，无外网资源请求。浏览器预热、CPU 负载会造成波动。
- pose 比较九套回望和额外对照。text 从三个起点取原样、红色、近景、换面料、镜像和三个角度，共 24 个状态，附三种语言的实测文稿。fixture 提供程序生成的骨骼工程夹具、独立检验器和报告。

## 如何重跑

按源码 docs/fitting-room.md 配置 Node、Python、Playwright 及浏览器，然后在源码项目根目录执行。把 QA 换成此目录的绝对路径，OUT 换成空的输出目录。需要按开发说明安装浏览器依赖和 Node 模块。CLI 脚本不会修改用户方案。假如没有测试基线源码，可以使用随附的基线 JSON 对照。

~~~sh
npm ci
npm run check
npm run format:check
node --experimental-strip-types --test tools/portraits/*.test.mjs
python -m unittest discover -s tests -p "*_test.py"
node --experimental-strip-types "$QA/pose/compare.mjs" "$OUT/current.json" "$QA/pose/before.json"
node --experimental-strip-types --input-type=module < "$QA/text/capture.mjs" > "$OUT/prompts.json"
node tools/fitting-fixture.mjs "$OUT/test.glb"
python "$QA/fixture/check-fixture.py" "$OUT/test.glb"
python "$QA/scripts/qa.py" dist tests/fitting-browser.py "$OUT/screens" --current
python "$QA/scripts/qa.py" dist tests/fitting-controls.py "$OUT/controls"
python "$QA/scripts/qa.py" dist tests/fitting-glb.py "$OUT/glb"
python "$QA/scripts/qa.py" dist tests/fitting-glb.py "$OUT/no-gl" --smoke --no-webgl
python "$QA/scripts/qa.py" dist "$QA/scripts/bench.py" "$OUT/normal-time.json" 5
python "$QA/scripts/qa.py" dist "$QA/scripts/bench-glb.py" "$OUT/glb-time.json" 5
~~~

实拍工具的可选依赖通过 npm ci --prefix tools/portraits 单独安装。首次构建和安装可能要下载公开依赖与检测模型，使用已有缓存可离线复验。默认只使用程序化构图。要检查夹具，将 fixture/fc-rig-test.glb 手动载入日常 #001 试装对照。请在确认测试文件来自本项目后再同意本地使用。它的名字和权限字段只用于测试。
