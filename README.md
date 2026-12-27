# FrameCue 镜语

**选一张图卡，搭出一张照片的拍法。** 选择人物、穿搭、动作和场景，预览构图，复制中文、英文或 SD 提示词。也可以从参考照提取物品和可见动作。整个过程都在浏览器里完成，无需账号和 API 密钥。

[下载离线版](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.1.0/FrameCue-offline.zip) · [静态网站](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.1.0/FrameCue-web.zip) · [126 组提示词](https://github.com/123312ee/FrameCue/blob/downloads-v1.1.0/FrameCue-prompts.md) · [版本记录](https://github.com/123312ee/FrameCue/releases) · [写提示词](docs/prompts.md) · [制作图卡](docs/packs.md) · [English](#english)

![在搭配板里核对人物、服装、场景、动作与鞋袜，右边是同步生成的中文提示词](docs/board.png)

## 第一次试用

1. 下载离线版，解压后用新版桌面浏览器打开 `FrameCue.html`。手机建议访问托管的静态网站。离线版内置图卡、模型和示例，首次开启可能需要几秒。
2. 打开「素材库」，搜索 `V12`，点浅藤黄交领短裙，选择「套用整组」。模特会站在白纱帘旁给束带打结。试试再搜「吊带 短裙」，点爱心收藏喜欢的款式。
3. 在「穿搭 → 面料与透度」选花纹蕾丝、局部拼接、侧腰。再去「鞋履与袜装」选黑色点点袜和玛丽珍鞋，应用后看全身构图。
4. 切换「搭配板」核对原卡和选项，点「加入对比」。用「灵感 → 只换穿搭」挑一套，再点「对比方案」。同一图库、起始方案、锁和组合编号可复现同一批候选。
5. 选择语言，复制提示词。需要手动调整时点「编辑」，正向词和负面词可以一起另存。请在自己的生图工具中设置对应的画幅、参考图和图像种子。

FrameCue 生成提示词和姿势参考，不会把照片发给生图服务。**样片**是预先生成的照片示例。**构图**用插画估计裁切、人物比例和关节位置。**搭配板**保留原图卡，并列出微调后的款式。精细手势、薄纱透度与实际光影仍取决于所用的生图模型与参数。

## 内置素材

316 张可搜索的图卡，配有 126 组穿搭、动作和场景组合。六套基础样式已计入总数。

| 类别 | 数量 | 可以怎样用 |
| --- | ---: | --- |
| 外形 | 18 | 分开选择脸型、发型，再调表情、体态或自定义人物描述 |
| 发型 | 18 | 保留脸型，切换短发、盘发、长直发或卷发 |
| 穿搭 | 102 | 包含吊带、交叠领、蕾丝、短裙、短裤、居家服、通勤与礼服 |
| 动作 | 120 | 24 个基础动作、60 个日常动作和 36 个室内动作。可以调头部、躯干、两侧手臂、腿部和道具 |
| 场景 | 58 | 6 个基础场景、12 个室内场景和 [40 张实景](licenses/Scenes.md)。换光线时保留环境和支撑物 |

![按分类、编号或关键词搜索服装图卡](docs/gallery.png)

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

打开「我的方案 → 搭配册」，直接按编号或关键词查找整组，查看提示词、套用或导出整册。搭配册独立于本机存稿。想在服装不变的情况下继续找动作，可从选定的一组进入「灵感 → 只换动作」。

![在搭配册里查找蕾丝服装，查看每套的动作和构图](docs/lookbook.png)

「灵感」每页最多显示六套，自动略过重复、与锁定项冲突或缺少必要支撑物的方案。可以导出一页 TXT 或 JSON。「我的方案」支持搜索标题、图卡编号和文字，一次可导入最多 300 套，JSON 上限 32 MiB。收藏与方案保存在当前浏览器。长稿很多时可能先遇到浏览器的存储配额，请按页面提示导出备份。

- [示例图卡包](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.1.0/FrameCue-examples.zip)可以直接拖入页面，或在「素材库 → 导入图卡」选择 ZIP。
- [完整图卡 ZIP](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.1.0/FrameCue-cards.zip) 供二次创作，内容与内置图卡相同。正常使用无需再次导入。
- [创建自己的素材包](docs/packs.md)介绍图卡、姿势支点、内衬字段与离线嵌入。想扩充取景思路，可看[穿搭练习与资料来源](docs/inspiration.md)。
- [八个 GitHub 项目的对比](docs/review.md)记录了组合、标签和姿势导出的取舍与验证方法。

## 从照片提取提示词

在「图像解析」里选择、拖入或粘贴图片。也可以点桌面静物示例，先试试不含人物的画面。

- 物品检测支持 COCO 的 80 个常见类别。可手动改成「白色搪瓷杯」等更具体的描述。低于 50% 的候选默认不勾选。
- 人体与手部关键点用于估计可见姿势。多人画面可选择主体。手靠近某件物品不能证明手已握住它，请结合图片核对。未识别到人体时，提示词不会自动添加默认模特。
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
| `npm run export:book -- FrameCue-prompts.md` | 按序导出公开搭配册的中文、英文、SD 标签和负面词 |
| `npm run build:offline` | 另生成包含代码、许可证、模型与样片的单文件 `FrameCue.html` |
| `npm start -- --host 127.0.0.1 --port 3100` | 在指定端口服务已构建的站点 |

缓存完整后，设置 `FRAMECUE_OFFLINE=1` 可以禁止构建脚本下载缺失模型。自动化浏览器测试、隐私边界与目录说明见 [贡献指南](CONTRIBUTING.md)。

## 数据和许可

- 标准网页按需向所在站点请求脚本、样片、WASM 和模型。导入图片和 ZIP 在当前页面处理。没有遥测、外部字体或第三方推理接口。
- 导出的方案 JSON 包含配置和文本，不含参考照片。备份时请另存图卡 ZIP。换设备、换站点、隐私模式和清理浏览器数据都可能影响本机保存。导出全部方案不包括收藏列表。
- 请只提交有权分享的内容。不要把个人素材包、未公开照片、带素材的离线副本或密钥放进公开站点。自带的静态服务器不提供登录保护。
- 本项目沿用仓库的 [Unlicense](LICENSE)。7 个原创 AI 示例文件、4 张原创插画图集和 40 张 CC0 实景的来源见 [NOTICE.md](NOTICE.md)。第三方模型、运行库和图标保留各自许可。

## English

FrameCue is a local-first prompt editor with a Simplified Chinese interface. Browse 316 cards and 126 coordinated looks. Adjust pose, clothing, fabric, lining, props and camera framing. Compare an illustrated composition with the original reference cards, edit weighted tags or extract candidate objects and joints from a photo. Export Chinese or English prompts, SD tags, JSON recipes, or a pose guide in PNG or COCO-18 JSON. Use your own image generator for the final photograph.

Unzip the [standalone edition](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.1.0/FrameCue-offline.zip) and open `FrameCue.html` in a current desktop browser. For development use Node.js 22.14+ with `npm ci` and `npm run dev`. The first build downloads checksum-pinned models. Inference runs locally with MediaPipe. See [contributing](CONTRIBUTING.md) and [notices](NOTICE.md).
