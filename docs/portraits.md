# 真人动作参考

## 看照片和导入姿态

在本地工作台的地址后加上 `#portraits=FC00E79E4D0DA24686`，确认年龄后即可查看平台侧坐的实拍示例。也可从成人专区打开「真人动作参考」。

- 搜索框按全部条件匹配，支持空格、中文逗号、顿号和加号。试试 `泳装＋侧坐＋支撑＋全身` 或 `全身＋交叉滑行`。
- 原片按拍摄文件方向显示。抠图可以换底色。叠加视图将骨架和原片置于同一画布。检查透视时优先看腕、肘、髋、膝和脚踝。
- 照片旁可复制中文动作说明、下载各文件、查看作者和许可。双手交叠、脚踝挡住或裁出画面时，请结合文字与原片核对。
- 导入只拟合编辑器支持的可见关节。单目照片无法完整记录纵深、背面和遮挡处。关键点过少的近景保留原图与动作说明，界面会提示只能参考。
- 本机文件夹模式在当前窗口读取文件。若使用离线单文件或离线文件夹版，先解压素材包，再选择包含 `index.jsonl` 的整个目录。浏览器不会自动读取硬盘。原片和个人资料库不会由此功能上传。
- 网页版用 `npm ci`、`npm run build`、`npm start` 启动。默认只随站点分发索引中通过验收的五件套和署名。单文件版不嵌入高分辨率摄影原片，仍可用本机目录。

## 怎样借用一张照片

**优先保留原姿态**　打开「绘图提示词」。默认使用工作台人物设定和照片里的穿搭、场景、动作及机位。可以单独换成工作台穿搭或场景，工作台原有动作、表情和镜头不会写进新提示词。草稿会去掉与上一帧对比的句子，保留动作中接触的实物。换场景时尤其要核对椅面、桌沿、道具和遮挡。不同组合的编辑内容只在当前窗口保留。请在关窗或重新载入目录前复制或导出。

点击「导出姿态包」可得到 `prompt-zh.txt`、`openpose.png`、`openpose.json` 和 `ATTRIBUTION.txt`。平面控制图只使用这张照片测到的身体、手部坐标，长边不超过 1024 像素。给匹配的 OpenPose 控制模型使用时保留宽高比，关闭二次姿态检测。包内不包含照片、面部细点或本机路径。透明骨架、原尺寸测量和原文仍按原来的链接下载。

**希望再调动作**　筛选「可导入」或指定部位，例如 `泳装＋侧坐＋双臂可用`。完整手臂需要同侧肩、肘、腕，完整腿需要髋、膝、踝。每个关节须在原片内、置信度至少为 0.55，相邻骨点不能重合。左右跟随人物自身。「四肢齐全」说明四条链可用，手指、面部和被遮挡部分仍需核对。「仅供参考」表示无法拟合一条完整的三维肢体，有可用身体连线时仍能导出局部控制图。

照片有明确动作或支撑描述时，工作台会建议坐姿、俯卧等基础姿势。预设提供其余部位的初始位置。勾选或取消部位会切回「保持当前姿势」，需要换基础姿势时请在勾选后再选一次。锁住的动作或脚踝不会被导入覆盖。修改仅影响工作台，源文件与标注保持原样。

## 先找照片，再选分包

在「真人动作参考」点「查找分包」。可以带着当前的搜索词和机位筛选进入，也可以直接输入三位包号或照片编号。比如 `沙发＋交腿＋话筒` 能找到 050 包中的访谈照片。展开包名可逐张查看穿搭、场景、机位和编号。每张照片须同时符合所有条件。返回时保留之前的选择和图层。

目录随当前版本提供，只在本机查找。点击「直接查看」打开已经载入的照片。「查看文件」打开 GitHub 的对应照片目录，ZIP 按整包下载。分包数量随版本更新，最新清单以下载页为准。

终端也能查找，不传关键词会列出所有包。下面的命令只读目录，不会下载文件或修改索引。

```sh
npm run portraits:download -- --list
npm run portraits:download -- --list 沙发 交腿 话筒
npm run portraits:download -- --list 泳装 侧坐 双臂可用
```

维护者可运行 `node --experimental-strip-types tools/portraits/catalog-limbs.mjs 包目录1 包目录2`，用登记的分包索引和每张关键点文件的 SHA-256 校对检索标记。要更新目录标记，在脚本名后加入 `--write`。这一步不改动原片、标注和各包索引。

用 `中国＋私房写真＋俯卧` 查找台湾棚拍组中俯卧的照片。地区以作品来源记载的拍摄地为准，未从人物外貌推断国籍。`未分级` 只匹配已核过来源、未见成人分级的组照。`R18` 和 `18+` 要求原站分级证据，`19+` 要求原站标为 19 岁以上。普通标题、照片编号、服装和模特年龄都不会触发这些分级条件。当前文档示例这组作品没有可核的成人分级。

## 只取匹配的照片

使用源码时，先用 `--list` 核对结果，再用 `--only` 和相同关键词下载。也可以把关键词换成单张照片编号。

```sh
npm run portraits:download -- --list "中国＋私房写真＋俯卧"
npm run portraits:download -- --only "中国＋私房写真＋俯卧"
npm run portraits:download -- --only FC3B58ACB61557A9FF
```

筛选在本机完成，关键词不发给 GitHub。命中后从分包登记的提交读取索引并核验 SHA-256，只请求命中照片缺少的文件。已安装部分分包时，重跑可能读取小索引核对清单。空查询或零命中不发起请求。遇到与本地标注不一致的文件，导入会停止并保留原文件。安装后执行 `npm run build` 更新内置照片，或直接用「本机目录」选择 `assets/portraits`。

## 下载和补齐官方素材包

[打开分包下载页](https://github.com/123312ee/FrameCue/releases/tag/portrait-packs-v1)直接点表格里的 ZIP。每个压缩包都有一个顶层文件夹。把这些文件夹并排放在一个目录中，工作台的「本机目录」可以一次读取。浏览器将读取各包的索引，核对文件是否齐全，并在支持 Web Crypto 时按原片的 SHA-256 合并重复照片。关闭窗口后要重新选择。素材包 000 和内置示例相同。

用源码运行时，可以把整批照片装进项目。以下命令分别演示下载全部、按编号下载和从已经解压的本机目录安装。安装方式任选一种，不需要依次执行三种。

```sh
npm ci
npm run portraits:download -- all
npm run portraits:download -- 001 002
npm run portraits:install -- "D:\FrameCue\照片分包"
```

- `portraits:download` 只在运行该命令时访问 GitHub。先核对本机文件，完整分包直接跳过。每次只下载一个包，在临时目录中校验索引和每个文件的 SHA-256。失败后可重试。使用网络代理时，建议使用支持环境代理的 Node.js 24 或手动下载 ZIP。
- `portraits:install` 无需联网。选择单个解压的文件夹，或名称类似 `FrameCue-portrait-pack-001` 的多个文件夹所在的上一级目录。两种方式都只接受当前版本[清单](../tools/portraits/packs.json)记录的分包。新增包要先更新项目。遇到编号、文件或人工标注冲突时保留原内容，并报告问题。
- 实际写入位置为 `assets/portraits/`。已有照片只补缺少的文件，索引按新增条目追加。分包合并时保留逐图许可。确认剩余空间充足后，运行 `npm run build`、`npm start` 更新和查看站点。为原片和构建副本各预留一份空间，构建期间请保留个人项目中的旧文件。
- 网页提供的 JPEG 是来源发布版。拍摄者可能在发布前调整过构图或尺寸。照片说明和索引 `quality` 记录已发现的低分辨率或尺寸异常。EXIF 方向未定义时按正常未旋转画面处理，遇到无效原始数值另存 `source_exif_orientation`。

- 荷兰国家档案馆的黑白扫描件保留 TIFF 原始字节。预览和姿态检测只读解码单页、正向、无压缩的 8 位灰度 TIFF，支持分条存储和这批扫描件的灰度 Gamma 配置。画面上限为 3200 万像素，单边不超过 16384 像素。浏览器用临时位图显示，下载「原片」仍得到 TIFF。其他 TIFF 格式需另行核实。
- 摄影日期只能确认到年时，`shot_date` 只写年份，`shot_min` 和 `shot_max` 标出可核范围。根据生日核对两端年龄。若跨过生日，要求至少两项独立来源和文字依据，`age_at_shoot` 留空，保留 `age_min` 和 `age_max`。两端都须在 22 至 25 周岁内。若相机时钟疑似重置，保留 `exif_time` 并注明 `camera_clock_uncertain` 和核验依据。
- Fortepan 的历史时装照片使用 CC BY-SA 3.0。检查馆藏页面、下载地址和文件名中的编号完全一致，保留馆方要求的完整署名及[许可说明](https://fortepan.hu/en/about-us/)。捐赠者不一定是摄影师，数字化日期不能用于推算拍摄年龄。

## 目录和署名

每行 JSON 对应一张原片，所有路径相对于 `assets/portraits/`。同组不同姿势、相机位置或表情有独立的 `asset_id`。按已知帧序浏览，未知时保留 `null`。时间、文件名和来源页保留在 `source` 下。许可要求注明供稿方时，一并保留 `provider_url`，在预览和署名文件中提供原发布页链接。连拍的差异说明指向来源组中的前一张，前一张可能因技术原因没有分发。

| 相对目录 | 用途 |
| --- | --- |
| `index.jsonl` | 每张的身份、来源、拍摄日期依据、拍摄年龄依据、许可、搜索标签、尺寸、各文件长度与 SHA-256 |
| `ATTRIBUTION.md` | 分发时需一并携带的摄影署名、原作和许可链接、衍生变更说明 |
| `<series_id>/<asset_id>/original.jpg` | 来源发布的 JPEG 字节。也可保留受支持的其他原始扩展名。供稿文件名另存于索引 |
| `cutout.png` | 同目录、同一画布、RGBA 透明人物层。完全透明处清零，其他像素保留原片解码后的 sRGB |
| `action_zh.txt` | 中文逐帧动作、人物自身左右、画面方向、视线、支点和遮挡说明 |
| `skeleton.png` | 直接从最终关键点绘制的透明骨架 |
| `keypoints.json` | 可见性、坐标、检测模型与版本、连接顺序、调色板与兼容姿态数据 |
| `candidates.csv` | 本地候选来源页及待查问题。构建、离线分发与 Git 均排除此文件 |

[摄影授权与改动记录](../assets/portraits/ATTRIBUTION.md)独立于 FrameCue 代码许可。Creative Commons 摄影许可涉及作品版权。使用者还须考虑肖像、隐私、活动规则、商标和当地法律。不得暗示被摄者代言、同意再创作或参与本项目。未经进一步确认的照片不能随包发布。

## 核验一个现成素材包

维护工具与浏览器运行依赖分开安装。使用 Node.js 22.14 以上版本。在仓库根目录运行以下命令。

```sh
npm ci
npm ci --prefix tools/portraits
npm run verify:portraits
node --experimental-strip-types tools/portraits/verify.mjs /path/to/portraits
node tools/portraits/layers.mjs assets/portraits/AS20130315Y/FC00E79E4D0DA24686/keypoints.json redrawn.png
```

验证器逐张读取文件并核对五个摘要、源文件 SHA-1、方向、内容、透明度、可见像素和原片的 RGB 一致性、坐标范围与换算、骨架重绘结果。程序无法判断授权是否完整，也不能判断一缕头发该不该保留。请逐张在黑、白、棋盘格和叠加视图里核对，再作接纳决定。

## 坐标和检测

画布宽高取 EXIF 正常显示后的整数尺寸。坐标原点在左上角，向右为正 x，向下为正 y。归一化按 `x_px / width` 与 `y_px / height` 计算。左右以人物自身为准。储存尺寸、原始方向与变换名称可用于排查旋转问题。原片保留所有原始字节。

- `body` 是项目 COCO-18 顺序。颈点只在双肩可见时取中点并标为 `derived`。连接边和颜色取自 `src/skeleton.ts`。
- `mediapipe_33` 使用 MediaPipe 的 33 点顺序，`hands.left.points` 与 `hands.right.points` 各有 21 个位置。可见点的 `from` 表示测量模型、输入顺时针四分之一圈数与实际输出点号。补测时检查同一原片的哈希和画布。选择 RTMW 补测的条目另带 `wholebody`、面部及足部细点，保留真实 SimCC 峰值。
- `state` 可取 `visible`、`derived`、`occluded`、`out_of_frame`、`not_detected`。缺失点和遮挡点的坐标为 `null`，图上不强连。单点可靠度未由模型输出时，`confidence` 为 `null`。MediaPipe 的可见度、手别分值和 RTMW 响应峰分开记录。
- `openpose` 的三元组是供绘图和导入使用的兼容投影。缺失点保留空值，第三栏在没有可见度时只给可见点绘制权重。分析时应使用具名点。当前站点的导入适配器只在接口边界按项目既有规则转换。

## 维护新批次

临时工作目录和私人来源应放在仓库之外。输入 JSON 为逐图对象数组，最少先给每张本机原片的 `local_id`、`path`、`sha1` 与 `sha256`。先核验实际年龄依据、原片、单人构图、服饰遮盖、摄影许可和活动方附加条款。授权有疑问时，仅保留公开来源页和需要确认的问题。

测量复用项目的 MediaPipe 模型。执行 `npm run setup`，另备 Python、Pillow、Playwright 与 Chromium。用 `CHROME` 指向本机 Chromium 程序。预处理模型单独准备，工具在运行前核对模型文件摘要。模型权重不进入本仓库。

| 可选本机模型 | 原模型或公开发布页 |
| --- | --- |
| IS-Net 通用分割 | [rembg 发行文件](https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx) |
| MODNet 人像 | [Xenova/modnet 的 onnx/model.onnx](https://huggingface.co/Xenova/modnet/blob/main/onnx/model.onnx) |
| BiRefNet 轻量版 | [rembg 发行文件](https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx) |
| RTMW 全身补测 | [OpenMMLab 发布包](https://download.openmmlab.com/mmpose/v1/projects/rtmw/onnx_sdk/rtmw-dw-x-l_simcc-cocktail14_270e-384x288_20231122.zip) 中的 `end2end.onnx` |

```sh
python tools/portraits/measure.py sources.json work/model --turns 0,1,3
node tools/portraits/matte.mjs sources.json work/segments isnet-general-use.onnx isnet
node tools/portraits/matte.mjs sources.json work/segments modnet.onnx modnet
node tools/portraits/wholebody.mjs sources.json work/rtmw end2end.onnx
node --experimental-strip-types tools/portraits/proof.mjs sources.json work "*" layers
```

远景中的人物太小时，可在单张来源记录中指定 `sha256` 和 `pose_region_px`（按显示方向的左、上、宽、高，单位为像素），并在这张图的审核配置 `whole.region` 中填写同一数组。RTMW 按窗口独立缓存，检测后按实际缩放、补边、转向与窗口偏移还原到全图坐标。窗口外的补边点不当作可见关节。原片、抠图和骨架仍保留完整画布。复测后仍须目测叠加，不能把模型误认的背景点当作手指。

初筛可以先运行 `measure.py` 的 `--turns 0`、MODNet 和 RTMW，再把 `proof.mjs` 的最后一个参数改成 `survey`，逐张对照原片、两组姿态和初版透明层。遇到大角度转身、横卧、逆光或透明裙纱时，补测其他旋转方向或分割模型。为每张选好模型并记录遮挡、裁切和修边后，仍须跑 `layers`，检查叠加、黑底、白底与棋盘格。初筛结果不能直接入库。

复核文件 `work/marks.json` 按 `local_id` 组织。每条绑定原片 `sha256`，可指定 `turn`、`hide`、`outside`、`reject`、`hands`、`whole`、`note` 和 `mask`。遮罩模型通过 `mask.model` 选取，手动修边的 `mask.patches` 必须附 `mask.sha256`。多边形仅在原画布改变 Alpha。任何更改之后都要重新核图。

针对薄纱、细网眼等半透明面料，可在单个修边多边形内用 `"mode": "bound"` 和 `"alphaRange": [低值, 高值]` 限定已有透明度。两个端点为 0 到 255 之间的整数。区间内的褶皱透明度和原片 RGB 保持不变。先用叠加视图圈出可见衣料，避免跨越背景、手臂间隙或前景遮挡。该操作不还原被遮住的身体，也不能从单张照片测得真实透光率。

审核清单在输入记录上补齐 `filename`、`page`、`url`、`author`、`license`、`license_url`、`taken`、`taken_source`、`age`、`age_sources`、`series`、`frame_index`、`width`、`height`、`theme`、`scene`、`clothing`、`action`、`description`、`details`、`view`、`framing`、`occlusion` 和 `tags`。拍摄年龄限定在 22 至 25 周岁。能够核实周岁时用整数 `age`。只有出生年份且两种可能年龄均在范围内时，用 `age: null`，同时填写 `age_min`、`age_max`、`age_evidence` 和不同站点的两份独立依据。索引保留 `source.age_at_shoot: null` 和这个区间。任何无法确认成年的照片都不能收录。只在核对完成后逐项记录 `review` 的个人工序，所需字段见 `assemble.mjs` 中的 `checkReview`。

```sh
node --experimental-strip-types tools/portraits/assemble.mjs reviewed.json work assets/portraits
node tools/portraits/distribute.mjs assets/portraits
npm run verify:portraits
```

如果同一张原片有多份分割结果，可在 `mask.patches` 中指定 `mode` 为 `remask`，并把 `model` 设为另一个已运行的分割模型。多边形坐标以正常显示后的原片像素为准。工具只接受同一原片哈希、相同画布尺寸的单通道蒙版，在局部按羽化权重混合 Alpha。使用过的补充分割模型记录在 `matte.local_models`。必须在黑、白和棋盘底复查实际效果。

每个原片哈希只登记一次。已有记录与新文件不一致时停止该条导入，保留旧文件。同源重跑只补能够按原摘要重建的缺项。文字或文件不同的近似照片不合并。构建脚本检查全部文件路径、大小和 SHA-256，仅复制已验收条目。
