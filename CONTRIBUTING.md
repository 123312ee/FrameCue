# 参与 FrameCue

## 提交前

使用 Node.js 22.14 或更高版本。需要 Python 3.10+ 才能运行可选浏览器测试。请使用独立分支和小范围提交，避免包含参考照、个人方案或模型缓存。

```sh
npm ci
npm run format
npm run format:check
npm run check
npm run build:offline
```

`npm run check` 包含 TypeScript 类型检查、Node 测试和 Web 构建。浏览器测试需另行运行。安装与测试示例如下。

```sh
python3 -m venv .venv
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install chromium firefox webkit
npm start
```

要验证文件夹版，可在一次全新构建后运行以下命令。测试会在临时目录中解压公开包，模拟缺失一个数据文件，随后恢复它并重新打开第 7 组。若本地浏览器策略限制 `file://`，可使用仅绑定回环地址的 `--loopback` 选项。每次打包请使用新的输出文件名。

```sh
npm run pack:folder -- FrameCue-folder.zip
.venv/bin/python tests/folder-open.py FrameCue-folder.zip --browser firefox
.venv/bin/python tests/folder-open.py FrameCue-folder.zip --browser webkit
.venv/bin/python tests/folder-open.py FrameCue-folder.zip --browser chromium --loopback
```

保持服务运行，在项目根目录另开终端。

```sh
.venv/bin/python tests/browser.py
.venv/bin/python tests/browser.py --offline FrameCue.html
.venv/bin/python tests/studio.py
.venv/bin/python tests/studio.py --firefox
.venv/bin/python tests/studio.py --webkit
.venv/bin/python tests/studio.py --offline FrameCue.html
.venv/bin/python tests/saved_views.py
.venv/bin/python tests/saved_views.py --webkit
.venv/bin/python tests/camera-browser.py
.venv/bin/python tests/camera-browser.py --firefox
.venv/bin/python tests/camera-browser.py --webkit
.venv/bin/python tests/plan-browser.py --scan
.venv/bin/python tests/plan-browser.py --offline FrameCue.html
.venv/bin/python tests/plan-browser.py --firefox
.venv/bin/python tests/plan-browser.py --webkit
.venv/bin/python tests/styling-browser.py
.venv/bin/python tests/styling-browser.py --offline FrameCue.html --webkit
.venv/bin/python tests/pose3d-browser.py --root dist
.venv/bin/python tests/production-browser.py
.venv/bin/python tests/production-browser.py --offline FrameCue.html --firefox
```

已有本机 Chromium 时可加 `--chromium /path/to/chromium`。测试使用全新临时上下文，验证移动端、锁定、比较、复制、方案往返、骨架导出及静物和人体识别。`--screenshots .test/screens` 会保存界面截图。`--skip-models` 仅用于快速检查 UI。请不要对有私人图卡的站点运行公开截图流程。

`tests/studio.py` 检查检索、多部位穿搭、灵感批次、搭配册、手改稿及窄屏布局。`tests/saved_views.py` 检查多标签页保存与删除、停用标签后的去重、长稿备份和分页搜索。`--offline` 在随机回环端口只提供生成的单个 HTML，加载完成就关闭服务，检查后续操作没有发起第二个 HTTP 请求。这个测试不覆盖系统文件管理器或不同浏览器对 `file://` 的策略。

### 新用户和保存恢复

启动公共版 `npm start` 后，使用装有 Playwright 的 Python 在本机回环地址运行以下测试。它们使用独立的临时浏览器配置，不会提交生图请求。

```bash
python3 tests/first-visit.py
python3 tests/save-races.py
python3 tests/plan-save.py
python3 tests/scan-replace.py
```

- `first-visit.py` 使用界面文字走一遍查编号、换动作、手机复制、找回草稿、拒绝剪贴板权限、对比、刷新、窄屏键盘焦点、无 WebGL 手动标注和附加图包延迟加载。可选 `--firefox` 或 `--webkit`。
- `save-races.py` 用两个真实标签页排队写入，检查确认删除期间列表变化、存储配额以及导入文件中的模拟凭据。
- `plan-save.py` 检查千问参数的保存、备份、恢复和比较。`scan-replace.py` 用自带图片检查换图、取消、多人改稿和道具判断。

## 智能体交接测试

在项目根目录执行 `python3 -IS tests/agent_test.py`。它只使用模拟凭据与本地响应，检查技能对请求格式、变量冲突、结果地址、文件完整性和下载凭据隔离的处理。

网页端只读取当前方案的文字和画幅。`tests/plan-browser.py` 检查复制、下载、手机布局、对照成图与异步状态，支持服务版和单文件版。`--scan` 还会加载本地视觉模型。测试无需套餐密钥，不请求第三方推理服务。

修改 `src/token-plan.ts`、`src/plan*.ts`、`integrations/framecue-image/` 或 `tools/pack-agent.mjs` 时，请核对网页与 ZIP 导出的模型、地址、变量名、尺寸和单张参数一致。测试使用虚拟凭据和本地响应。勿提交实际配置、私人出图单、临时下载地址或模型返回内容。参见 [接入指南](docs/token-plan.md)。

## 可选试拍测试

使用 Python 3.12 运行 `python -BS tests/renderer_test.py`。它只依赖标准库，验证生成参数、景别取舍、服装朝向、固定词表、安装文件清单和训练图集。`tests/camera-browser.py` 在纯静态服务上模拟传输，验证取消、后台绘制、同种子复用、未通过检查时的界面、延迟加载的图卡顺序和本地备注保护。该测试使用项目插画作为传输样本，不评判出图质量。

安装好模型后，`.venv/bin/python tests/renderer-clips.py` 会使用真实 CLIP 分词器检查公开搭配册。460 组方案分别覆盖原配、近景、视线调整、全身曲线与换料 5 种输入，核对 2,300 条提示词的长度、衣物词位置、画外信息与人物保留情况。该命令不执行扩散推理。

真实试拍需先按 [生图指南](docs/renderer.md) 安装模型，另开终端执行以下命令。请用只含公开图卡的本机服务。单次请求会消耗推理资源，脚本不会在检查未通过时自动重试。示例目录需要尚不存在。

```sh
.venv/bin/python tests/camera-live.py --look 6 --seed 18527 --output .test/qipao
```

`--fine`、`--pose`、`--no-pose`、`--adapt`、`--no-adapt` 可用于逐项对比。该测试会真实执行生成、检查、下载、对照与缓存复用。不要将测试输出目录、模型权重或私人提示词提交到仓库。

## 代码导航

| 文件 | 负责内容 |
| --- | --- |
| `src/catalog.ts` 和 `src/tags.ts` | 稳定的选项编号、中英文描述与短标签 |
| `src/engine.ts`、`src/support.ts` | 编排提示词、锁、支点与取景检查、方案校验 |
| `src/camera.ts`、`src/shoot.ts`、`tools/render-server.mjs` | 试拍面板、选项传输、排队和临时结果 |
| `renderer/`、`art/camera.json` | 权重校验、训练、模型词表、推理和成图检查 |
| `src/library.ts`、`src/mix.ts`、`src/storage.ts` | 图卡与搭配册、确定性组合、标签解析、本地保存 |
| `src/controls.ts`、`src/board.ts`、`src/finishing.ts` | 穿搭面板、搭配板、鞋袜示意与批量候选 |
| `src/wardrobe.ts`、`src/garment.ts` | 按裁切和角度编排服装、生成织物色样与轮廓 |
| [art/](art/README.md) | 公开图卡、服装原稿、动作插图生成工具 |
| `src/drawing.ts` 和 `src/skeleton.ts` | 插画几何、关节顺序、导出坐标 |
| `src/pose3d-rig.ts`、`src/pose3d-scene.ts`、`src/pose3d-render.ts` | 关节、服装与道具建模、投影和深度 |
| `src/production.ts`、`src/production-assets.ts`、`src/shot-guide.ts` | 桌面出图面板、参考图、姿势与深度、整包导出 |
| `src/orbit-shot.ts`、`src/direction.ts`、`src/fabric-guide.ts` | 机位取景、动作及织物描述 |
| `src/stylist.ts`、`src/stylist-fit.ts` | 搭配筛选、兼容条件、偏好排序 |
| `src/vision.ts` | 加载本地模型，按需执行推理，空闲后释放 |
| `src/observations.ts` 和 `src/interpret.ts` | 可见性、方向、颜色、候选物品、姿势映射 |
| `src/app.ts`、`src/studio.ts`、`src/dialogs.ts`、`src/scan.ts` | 页面状态、交互与视图 |
| `src/packs.ts` | 受限的 ZIP 与 JSON 图卡格式 |
| `tools/` | 模型校验、打包与静态服务 |

## 修改要求

- 选项索引会进入用户保存的方案。新增项目请追加到末尾，并补齐图形、语言、标签和测试。调整现有顺序时必须设计版本迁移。
- 动作的左右按看图者确定，骨架的左右按人物身体确定。新姿势至少检查全身、近景、9∶16 和横幅。
- 保持图像推理在浏览器内完成。处理置信度和遮挡时保留人工核对入口。导入文本一律作为数据转义，禁止执行图卡里的代码。
- 新模型应写明作者、许可、版本、下载位置与校验值，同步更新 `NOTICE.md`。新增资产先确认有权公开分发。
- 图卡内容以 `art/studio.json` 为准。修改后检查中、英文，核对 `cutZh` 与 `cutEn` 不会在改面料时重复原衬里，`placeZh` 与 `placeEn` 不含旧光线。动作的 `requires` 在场景的 `provides` 中应有可用支点。
- 如果提交涉及布局，请附上桌面与窄屏的界面截图，并在说明中列出实际运行的测试范围。
