# FrameCue 镜语

本分支提供可切换的[清透工作台试用版](docs/appearance.md)，包括浅色与深色外观、可收起的样片栏和 `Ctrl + K` 工具搜索。原有 2.0 下载包保持不变。

**写下画面，试穿、摆姿势，再把构图和提示词一起交给绘图模型。** 例如“咖啡厅，白色衬衫、浅蓝色牛仔裤，双手捧杯，手机半身照，窗边光，3:4”。你可以只换一只手的动作或一件衣服，也能锁住搭配，单独调整相机。

[获取 2.0](https://github.com/123312ee/FrameCue/releases/latest) · [Windows 安装](docs/windows.md) · [提示词工坊](docs/workshop.md) · [本机 ComfyUI](docs/comfy.md) · [从源码运行](#从源码运行) · [English](#english)

离线下载　[文件夹版](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-folder.zip) · [单文件版](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-offline.zip) · [网页部署包](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-web.zip) · [460 组提示词](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-prompts.md)

![2.0 电脑工作台，左侧选款，中央核对捧杯的双手，右侧按五段阅读提示词](docs/workbench.png)

### 2.0 先试这三步

1. **试搭**　在创作台顶部输入一句话，按回车。点「换装」「换动作」或「换场景」比较四个候选。用[单品混搭](docs/closet.md)调整 11 个部位，或在[摄影预设](docs/photo-recipes.md)里换光线与机位。
2. **核对构图**　打开 [3D 预览](docs/rig-editor.md)。选姿势、换手势，拖动关节。可切换场景、骨架或深度图。保存机位后换装，同一个视角还能继续使用。
3. **交付画面**　按 Ctrl + Enter 打开[提示词工坊](docs/workshop.md)。对照正文调整人物、服饰、动作、环境和镜头。想直接出图时用「按此视角出图 → 本地生图 → 跟随当前构图」。

纯网页支持搭配、规则写稿、分段编辑和导出。Windows 版可以在本机运行 Qwen3-VL 进行读图与改稿，ComfyUI 生成图片。公开包不含私人图卡和推理权重。[引擎选择与实际测试](docs/architecture.md)说明了本机性能与限制。

![3D 机位预览可同时看场景与服装，也可切换骨架和深度图](docs/workbench-orbit.png)

### 看看已有的对照样例

**先看一组实测。** 在「搭配册」搜索 `425`，点「查看搭配 → 成片对照」。放大后选「手部」，核对一只手搭膝、另一只手撑在座面的关系。再看裙摆两道棕边和格纹。下图左边是当前预览，右边是用导出指令和三张参考图在 ChatGPT 中实际生成的照片。

![公园逆光坐姿，预览与实测照片并排对照](docs/park-comparison.png)

**试试自己的成图。** 拖进「出图准备」后点「校对动作」。橙色是预览，青色是成图。可以[叠加关节、手动标点、复制修正词](docs/position.md)，也可以[保存 3D 机位，让两套搭配共用一个镜头](docs/reusable-camera.md)。自动检测在本机运行，无需密钥。

![在成图上叠加预览和检测到的关节](docs/position-overlay.png)

[公园坐姿原始输入](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-425.zip) · [鱼尾礼服原始输入](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-413.zip) · [出图方法和偏差](docs/production.md) · [五个同类项目和素材来源](docs/reference-sources.md)

**需要本地生成吗？** 在「上手指南」点「同一搭配，两种出图结果」，试试 `#430` 花店。下方「看本地试拍」可切换成片。两种方式都保留了交叉步，内置试拍漏画了花束。放大后看看珍珠领、纱袖和鞋型。[两种输入和成图](docs/production.md#flower-shop) · [花店实测原包](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-430.zip)

**想自己配一套？** 采用后切到「搭配板」，核对格纹裙、礼帽、长椅和晨雾。打开[智能搭配](docs/styling.md)，保留喜欢的部分再换一批。

![第 425 组的搭配板。穿搭、场景、动作、配饰和光线与当前提示词一起展示](docs/styled-look.png)

## 第一次试用

1. 电脑端可用 [Windows 版](docs/windows.md)，第一次先用 `Start.cmd` 直接进入。也可完整解压离线文件夹版，保留旁边的 `FrameCue-data`，双击 `FrameCue.html`。手机建议访问已部署的网站。右上角的「上手指南」提供按任务分组的入口。
2. 在顶部的「搭配册」搜 `007`，点「采用」。也可以在「素材库」输入 `#007`，单独挑出这组的服装、动作或场景。搭配编号和「灵感」里的批次是两回事。
3. 点「动作 → 全部 → 查看手机」，再切到「场景」换背景。手机上点击底部小图可以放大构图。打开「搭配板」核对原始图卡。
4. 选择中文、英文或 SD 标签。点「复制中文」等按钮带走正向词，或点「编辑」一起修改正向词与负面词。在「保存方案」中命名，刷新后点「我的方案」里的标题继续。

[第一次使用图解](docs/first-steps.md) 包含按编号选款、找回手改稿和出图方式。上述步骤可以离线完成，无需配置密钥。

| 想看什么 | 在哪里看 |
| --- | --- |
| 同款参考照片 | 有对应照片的组合会显示「样片」。修改搭配后没有对应照片时会显示「无样片」。 |
| 姿势、站位、取景范围 | 「构图」根据参数绘制示意。 |
| 转身后手臂有没有挡住脸 | 「3D」可旋转、缩放、平移，能导出人台和骨架。 |
| 人物、动作、衣物和场景的原始参考 | 「搭配板」汇总图卡与细节。 |
| 精确指定角度、手脚位置和织物 | 拖动「3D」后点「按此视角出图」。在「出图准备」检查动作、面料和镜头，下载选款板、骨架、深度图和完整指令。 |
| 核对模型返回的照片 | 在「出图准备」拖入成图，可同步放大局部。图片只在本页对照。 |
| 使用图卡参数在网页中生成图片 | 「内置试拍」需先启动可选的模型服务。试拍只读取支持的参数。 |
| 用编辑好的文字请求千问或万相 | 「千问生图」准备单张指令，在自己的智能体中执行，可能消耗额度。 |

## 用百炼 Token Plan 试一张

选好搭配后打开「千问生图」。选择千问 Image 3.0 Pro、万相 2.7 或万相 2.7 Pro，确认画幅、尺寸和要发送的文字。可以在这里单独改稿。从创作台进入时，点「存为方案」会连同语言、负面词开关、客户端、模型和尺寸一起保存。重新打开这份方案即可继续核对指令。

1. 第一次使用时，在「首次配置」里选择 Qwen Code 或 Codex。先看 [接入指南](docs/token-plan.md)，也可下载 [配置、技能与单张示例](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-TokenPlan.zip)。
2. 点「复制指令」，粘贴到自己的智能体对话，核对后执行一次。生成消耗套餐额度。个人版的输入和生成内容会用于模型优化，提交前请移除私人信息。
3. 把保存的成图拖到「对照成图」。最近四份指令和导入结果保留到本页关闭或刷新。支持 PNG、JPEG、WebP。

![创作台显示人像搭配、千问图像模型、尺寸和只发送文字的说明](docs/token-plan.png)

静态站点和单文件版都能准备指令、下载设置和对照结果。FrameCue 不读取套餐密钥，也不代发生成请求。根据[百炼使用规范](https://help.aliyun.com/zh/model-studio/token-plan-permissions-and-usage)，请在本人交互使用的智能体中执行。

## 在工作台试拍

[安装与训练指南](docs/renderer.md)说明如何从源码在 CPU 上运行，以及怎样启用显卡和可选的姿势引导。打开「内置试拍」即可选快速试拍或精细成图。固定种子后，先试浅色外套，再改成深色，看看颜色和光线如何影响画面。

创作台下方带光圈图标的三张样片来自内置试拍模型。点「松石双排扣西装 · 插袋」「石榴红 · 交叉步」或「日落橙 · 转身」可以载入对应的全身照搭配。小屏可横滑或点样片边缘的箭头翻看。启用生图时还会带入种子、画质和可用的控制项，点击「开始生成」才会绘制。

![直接在工作台试拍石榴红收腰裙，保留构图、种子和服装适配设置](docs/camera.png)

- 生图服务只接收选项编号和可选的构图关节。分析的照片、手写提示词、补充描述和自行添加的物品名留在浏览器。
- 试拍针对 22 岁亚洲成年女性的服装人像。对不在模型词表里的导入款会先提示，允许用相近基础款试拍。
- 「跟随构图」使用 ControlNet 引导姿势，手指、遮挡和多人互动仍有局限。结果可与示意图对照。用「存为方案」记住种子和出图设置。最近八张图片只保留在当前页面，刷新前请另存 PNG。
- 可用 144 张原创服装平铺图训练一个小型 LoRA。训练脚本单独运行，默认留出 24 张验证。个人相册和网上的商品照片不会用来训练。

## 内置素材

**1,230 张主图卡、166 组配饰与布景、460 套编号搭配**。六套基础样式已计入总数。搭配册里可筛出 286 套新增搭配，其中 60 套配好了布景细节。

| 类别 | 数量 | 可以怎样用 |
| --- | ---: | --- |
| 外形 | 114 | 原有 18 张图卡和 96 张新增面容卡。可另选妆容、身形和表情 |
| 发型 | 162 | 保留脸型，切换短发、盘发、长直发或卷发 |
| 穿搭 | 436 | 日常、通勤、短装、居家、运动、礼服、传统服饰与主题造型。按领口、面料或颜色搜索 |
| 动作 | 216 | 24 个基础动作、60 个日常动作、36 个室内动作、69 组全身与 27 组上半身线稿动作 |
| 场景 | 302 | 6 个基础场景、12 个室内场景、[40 张实景](licenses/Scenes.md)、64 组扩展场景和 [180 个原创场景](docs/places.md) |
| 配饰与布景 | 166 | 43 种配饰、32 件静物、41 件家具、50 种光线。每类可选一项 |

**另计的编辑素材** 有 [1,430 件原创单品、100 种材质](docs/closet.md)、[200 个可编辑姿势与 150 个单手手势](docs/rig-editor.md)和 510 张预设卡（80 种妆容、100 个表情、30 种身形以及灯光、机位、风格各 100 张）。从现有图卡拆出的部件及随机组合不重复计为新作。

在素材库选择「多视角」，可查看 387 张带多个角度的主图卡。其余图卡有单张照片、插画或示意。新增的 [Shisei 参考](licenses/Shisei.json)共 564 组、2,015 个视角，包括配饰与布景。同一物件切换机位只计一组。

![多视角图库，切换穿搭、动作或场景后可按编号和关键词查找](docs/multi-gallery.png)

在「素材库 → 穿搭」点**原创新作**，可查看 [N01 至 N48 的原创插画](art/wardrobe/editorial-notes.md)。搜 `新款` 能同时看到 [T 系列](art/wardrobe/atelier-notes.md)。用 `紧身`、`露背`、`半透明` 等词继续筛选，或按[选款指南](docs/atelier.md)对照不同领口、面料和姿势。

### 保留一件衣服试三种搭配

1. 找到 `WC003`，切换正面、斜侧、侧面和背面。PNG 按当前参考角度下载。切换参考图不改拍摄机位。
2. 点「用这张图卡智能搭配」。默认保留人物外形和这件衣服。选「动作」或「场景」能再固定一项。系统检查衣物、支点、动作、取景和锁定项，最多给出三套建议。点预览可查看提示词、搭配板与 3D 动作。返回后再决定是否采用。
3. 「喜欢」「少推荐」和图卡收藏影响下一批。偏好只存在本机浏览器。点「偏好」可以暂停个性化或清除搭配反馈，收藏另行保留。

![保留衣服，比较不同场景和动作以及各自的推荐理由](docs/stylist.png)

### 转动人台与导出骨架

在创作台、动作图卡、搭配详情里都能看 3D。拖动转身，双指或滚轮缩放，打开「骨架」核对关节。可下载人台 PNG、骨架 PNG 和 COCO-18 JSON。点「按此视角出图」可以把旋转、缩放、平移和取景带入当次[出图包](docs/production.md)。点「保存机位」后，可从「我的方案」恢复视角或套到新搭配上。回到创作台的应用按钮只带回机位高低。[完整操作与导出坐标](docs/poses.md)

![转动 3D 人台核对身体朝向与肢体，导出当前视角](docs/pose3d.png)

人台提供构图参考。旧素材中的 96 组线稿动作有独立关节配置，其他图卡从基础动作和分部参数推算。手势卡参考到上半身，预览补出的腿部仅为示意。头发、布料、姿势与手持物的细节仍需结合原图卡和文字核对。

### 单独控制面料和内衬

可选轻雾薄纱、半透雪纺、花纹蕾丝、高透欧根纱和全透网纱。保留原款时，沿用图卡的面料与衬里。指定透光材质后，分别设置内衬范围和透光位置。

- **完整内衬**让透光外层下方仍有整片实色底布。
- **局部拼接**把透光区域限定在肩袖、侧腰、后背、下摆或外罩。
- **最小遮挡**在胸部关键位置、裆部与臀部保留固定、不透的裁片，其余衣片可透光。提示词会说明转身和逆光时的覆盖要求。

![侧腰蕾丝拼接的色样、区域示意和实际文字预览](docs/material.png)

另有 12 种鞋履、10 种袜装与不穿袜选项。改鞋时默认放宽到全身，锁定景别或动作要求固定取景时会保留原裁切。搭配建议帮助核对道具、支撑物、镜面和镜头之间的冲突。

### 让动作和物品对得上

选「窗边咖啡」，调整捧杯姿势，检查两只手和杯子的位置。16 种手持物品可选，也能改为空手。画面有 5 种画幅、5 种景别、4 种机位、6 种光线和 6 种风格。复杂姿势映射到近似关节，具体动作以图卡文字为准。

![用身体分部调整手臂与下肢，旁边核对构图和提示词](docs/motion.png)

### 系列创作与备份

打开「搭配册」，直接按编号或关键词查找整组，查看提示词、套用或导出整册。搭配册独立于本机存稿。想在服装不变的情况下继续找动作，可从选定的一组进入「灵感 → 只换动作」。

![在搭配册里查找蕾丝服装，查看每套的动作和构图](docs/lookbook.png)

「灵感」可按批次重现同一图库、起始方案和锁定项下的候选。每页最多显示六套，自动略过重复、与锁定项冲突或缺少必要支撑物的方案。可以导出一页 TXT 或 JSON。「我的方案」支持搜索标题、来源编号、图卡编号和文字。可以用「与当前对比」检查两份提示词和生图设置的差异。一次可导入最多 500 套，JSON 上限 32 MiB。收藏与方案保存在当前浏览器。长稿很多时可能先遇到浏览器的存储配额，请按页面提示导出备份。

- [示例图卡包](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-examples.zip)可以直接拖入页面，或在「素材库 → 导入图卡」选择 ZIP。
- [基础图卡 ZIP](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-cards.zip) 包含原版基础图卡清单与封面图集。2.0 新增的程序化款式可在工作台中浏览，供二次创作。其他角度、布景和 3D 工具随工作台提供。正常使用无需再次导入。
- [创建自己的素材包](docs/packs.md)介绍图卡、姿势支点、内衬字段与离线嵌入。想扩充取景思路，可看[穿搭练习与资料来源](docs/inspiration.md)。
- [五个姿势与服装项目的来源核查](docs/reference-sources.md)区分了条目、视角、文件数量和授权范围。
- [八个 GitHub 项目的对比](docs/review.md)记录了组合、标签和姿势导出的取舍与验证方法。

## 从照片提取提示词

在「图像解析」里选择、拖入或粘贴图片。也可以点桌面静物示例，先试试不含人物的画面。

- 自动识别需要浏览器支持 WebGL。图片能打开但模型未启动时，点「手动标注这张图」，仍可对照原图填写物品与动作。能读取像素时也会提取色调。
- 物品检测支持 COCO 的 80 个常见类别。可手动改成「白色搪瓷杯」等更具体的描述。低于 50% 的候选默认不勾选。
- 人体与手部关键点用于估计可见姿势。多人画面可以切换主体，每位人物的动作改稿分别保留在本页。更换图片失败或取消时会保留上一张的编辑结果。手靠近某件物品不能证明手已握住它，请结合图片核对。未识别到人体时，提示词不会自动添加默认模特。
- 可以复制图片描述，或把可见姿势估计带到创作台。姿势转换会映射到最接近的预设选项。可编辑的图片描述与几何估计分开保存，修改文字不会重新定位关节。
- 导出的黑底骨架 PNG 和关键点 JSON 使用 [COCO-18 顺序](docs/poses.md)。可从创作台或参考图导出。目标工具需要支持相同格式。

![本地检测网球拍、人物和身体关键点](docs/analysis.png)

## 从源码运行

需要 Node.js 22.14 或更高版本，推荐 Node.js 24。首次安装与构建需要联网获取 npm 依赖和 Google 的三个公开模型文件。下载时按固定 SHA-256 校验。

```sh
git clone https://github.com/123312ee/FrameCue.git
cd FrameCue
npm ci
npm run dev
```

访问 [http://127.0.0.1:3000](http://127.0.0.1:3000)。开发命令先构建再启动静态服务。改代码后，在另一个终端运行 `npm run build` 并刷新。

| 命令 | 用途 |
| --- | --- |
| `npm run setup` | 仅准备模型缓存，位置在 `.cache/models/` |
| `npm run check` | 类型检查、单元测试和标准构建 |
| `npm run build` | 生成可独立托管的 `dist/`，支持部署在子目录 |
| `npm run pack:agent -- FrameCue-TokenPlan.zip` | 导出智能体配置、技能、说明和两份独立的出图单示例 |
| `npm run export:book -- FrameCue-prompts.md` | 按序导出公开搭配册的中文、英文、SD 标签和负面词 |
| `npm run build:offline` | 另生成包含代码、许可证、图像解析模型与样片的单文件 `FrameCue.html` |
| `npm run pack:folder -- FrameCue-folder.zip` | 在 `npm run build` 后运行，生成带读取进度的离线文件夹版，输出到新 ZIP |
| `npm start -- --host 127.0.0.1 --port 3100` | 在指定端口服务已构建的站点 |

缓存完整后，设置 `FRAMECUE_OFFLINE=1` 可以禁止构建脚本下载缺失模型。自动化浏览器测试、隐私边界与目录说明见 [贡献指南](CONTRIBUTING.md)。

## 数据和许可

- 标准网页按需向所在站点请求脚本、样片、WASM 和图像解析模型。导入图片和 ZIP 在当前页面处理。没有遥测、外部字体或第三方推理接口。
- 手动编辑的正文、负面词、名称和搭配参数可在当前标签页暂存最近 10 份。点「应用到当前」后仍可从「我的方案」找回，另存后进入正式列表。仅暂存的改稿不随「导出全部」导出。请在关闭标签页前另存或复制。
- 导出的方案 JSON 包含配置和文本，不含参考照片。备份时请另存图卡 ZIP。换设备、换站点、隐私模式和清理浏览器数据都可能影响本机保存。导出全部方案不包括收藏列表。
- 请只提交有权分享的内容。不要把个人素材包、未公开照片、带素材的离线副本或密钥放进公开站点。自带的静态服务器不提供登录保护。
- 本项目沿用仓库的 [Unlicense](LICENSE)。7 个原创 AI 示例文件、3 张外部模型实测样片、4 张工作台试拍、6 张原创插画图集、40 张 CC0 实景和 2,015 张 CC0 参考图的来源见 [NOTICE.md](NOTICE.md)。第三方模型、运行库和图标保留各自许可。

## English

**Version 2.0** adds a local five-section prompt editor with 12 output formats, a layered wardrobe with 1,430 original pieces, 200 editable pose presets and 150 single-hand presets. The optional [Windows launcher](docs/windows.md) runs Qwen3-VL on the CPU and ComfyUI on a local NVIDIA GPU. You can also connect to an existing loopback ComfyUI instance. Our integration tests ran on Linux CPU. The Windows package includes separate one-image and 20-image GPU checks.

Start with **搭配册** (Lookbook), enter `007` and use the whole look, or enter `#007` in **素材库** (Library) to choose one piece. **构图** is a composition sketch. **样片** is a pre-rendered reference. Your saved work includes the prompt language and locks. Manual edits stay in the current tab until saved or discarded. Only saved recipes are included in the backup.

FrameCue is a local-first visual prompt studio with a Simplified Chinese interface. Explore 1,230 main cards, 166 accessories and set details, 460 coordinated looks, custom body options and 5 aspect ratios. Inspect poses in 3D, compare up to three recommendations and opt out of browser-local personalization at any time. Extract objects and gestures in your browser. Export bilingual prompts, Stable Diffusion tags and COCO-18 poses.

For a full comparison, open **搭配册 → 425 → 查看搭配 → 成片对照**. The [park](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-425.zip), [gown](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-413.zip) and [flower shop](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-430.zip) archives preserve the instructions and controls used in three ChatGPT image generation trials. For `430` you can switch between the external result and a separate [local trial](docs/trial-430.json) using card parameters. See the [comparison and limitations](docs/production.md). For your own look, rotate the 3D view, select **按此视角出图** and choose English. Export the full prompt, reference sheet, pose and relative depth. Drop your result into the panel for a local side-by-side inspection.

Use the [Token Plan guide](docs/token-plan.md) to prepare a one-image instruction for your own interactive Qwen Code or Codex session. Review the text before submitting it. Personal plan content may be used for model improvement and calls consume credits. FrameCue handles the returned image locally and never needs your API key.

The optional [local renderer](docs/renderer.md) runs a latent diffusion model on your machine. It supports seeded trials, an optional pose guide and reproducible training on original garment flats. Model weights have separate licenses and are downloaded explicitly. No camera image, custom text or uploaded photo is sent to the renderer.

For offline use, extract the [offline folder](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-folder.zip) and keep `FrameCue-data` next to `FrameCue.html`. Open the HTML in a desktop browser. To carry just one file, unzip the [standalone edition](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v2.0.0/FrameCue-offline.zip) and open `FrameCue.html` in a current desktop browser. For development use Node.js 22.14+ with `npm ci` and `npm run dev`. The first build downloads checksum-pinned models. Inference runs locally with MediaPipe. See [contributing](CONTRIBUTING.md) and [notices](NOTICE.md).
