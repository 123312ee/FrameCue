# 制作图卡包

一张图卡把参考图、提示词和基础编号放在一起。图片用于选款，描述参与写作，`base` 决定构图示意采用哪种基础造型。图卡可以单选，也能把穿搭、动作和场景编成一套。

## 先试三张卡

用 `npm ci` 安装依赖后，在项目根目录执行以下命令。

```sh
npm run pack:cards -- examples/manifest.json FrameCue-examples.zip assets
```

打开「我的方案 → 导入素材包」，选择 ZIP。进入「打开图库 → 已导入」，找到海风红开衫、抬手迎风和竹影窗棂。在图卡详情点「套用整组」，检查三项是否一起切换。也可以把 ZIP 直接拖进页面。

[示例清单](../examples/manifest.json)演示基础格式。[内置图库](../art/studio.json)包含 810 张主图卡，按编号搜索 `V01`、`M09`、`R01` 可以看到剪裁、动作和场景的完整写法。

### 自制一套窗边搭配

把下面的 UTF-8 JSON 存为 `window.json`。示例直接使用仓库已有拼图，各取一格。替换为自己有权分发的单张图片时，删除 `cols`、`rows`、`index`，再按实际宽高修改 `aspect`。

```json
{
  "format": "framecue-pack/1",
  "title": "窗边日光",
  "entries": [
    {
      "kind": "outfit", "code": "WIN-DRESS", "name": "青梨色长裙", "base": 1,
      "file": "evening.png", "cols": 8, "rows": 4, "index": 0, "aspect": 0.75,
      "shape": "dress", "neck": "wide", "sleeve": "bare", "swatch": "#a8b45e",
      "zh": "青梨色缎面吊带长裙，细肩带，垂荡领",
      "en": "a pear green satin maxi dress with thin straps and a cowl neck",
      "cutZh": "青梨色细带长裙，垂荡领，裙身斜裁",
      "cutEn": "a pear green bias-cut maxi dress with slim straps and a cowl neck",
      "upperCutZh": "青梨色细肩带与垂荡领",
      "upperCutEn": "slim pear green straps and a cowl neckline"
    },
    {
      "kind": "pose", "code": "WIN-REACH", "name": "拉开窗帘", "base": 7,
      "file": "gestures.png", "cols": 12, "rows": 10, "index": 32, "aspect": 0.75,
      "posture": { "head": 4, "torso": 1, "left": 9, "right": 3, "legs": 0, "mood": 1 },
      "shot": 1, "angle": 0,
      "zh": "画面左侧的手举起拉开帘边，另一手扶腰，抬眼望向窗顶",
      "en": "The hand at frame left draws the curtain aside while the other rests on the hip. Eyes lift toward the top of the window",
      "bodyZh": "画面左侧的手举起拉开帘边，另一手扶腰",
      "bodyEn": "The hand at frame left draws the curtain aside while the other rests on the hip",
      "gazeZh": "抬眼望向窗顶", "gazeEn": "The gaze lifts to the top of the window",
      "shotZh": "平视全身，举起的指尖上方留白",
      "shotEn": "Full length at eye level with space above the raised fingers",
      "keywords": "drawing a curtain, hand on hip, looking up",
      "bodyKeywords": "drawing a curtain, hand on hip",
      "requires": ["window", "curtain"], "supportZh": "带可拉动窗帘的窗户"
    },
    {
      "kind": "scene", "code": "WIN-ROOM", "name": "晨光窗边", "base": 1,
      "file": "interiors.png", "cols": 4, "rows": 3, "index": 0, "aspect": 0.75,
      "zh": "白纱帘垂在落地窗前，晨光斜照木地板",
      "en": "white curtains at a tall window, morning light across the wooden floor",
      "ambient": 1, "placeZh": "白纱帘垂在落地窗前，浅木地板",
      "placeEn": "white curtains at a tall window, pale wooden floor",
      "provides": ["window", "curtain"]
    }
  ],
  "looks": [
    { "outfit": "WIN-DRESS", "pose": "WIN-REACH", "scene": "WIN-ROOM",
      "fabric": 2, "cover": 1, "shoes": 3 }
  ]
}
```

运行 `npm run pack:cards -- window.json Window.zip assets`，再从「我的方案 → 更换素材包」选取 `Window.zip`。先单选长裙，保持面料、遮盖和位置为默认值，检查原款的缎面描述。再点「套用整组」，检查斜裁裙身、半透雪纺外层、完整内衬和芭蕾平底鞋。把头部改成看镜头，手拉帘边的动作应保留，原来的抬眼方向应消失。改为微俯拍时，原先的「平视全身」也会消失。

## 字段速查

所有选项编号从 **0** 开始，顺序见 [catalog.ts](../src/catalog.ts)。校验和导入逻辑见 [packs.ts](../src/packs.ts) 与 [engine.ts](../src/engine.ts)。

| 字段 | 写法 |
| --- | --- |
| `kind`、`base` | `face` 外形、`hair` 发型、`outfit` 穿搭和 `scene` 场景用 0–5，`pose` 动作用 0–23。新增图卡使用自己的 `code`，基础编号仍指向上述范围。 |
| `code`、`name` | 必填。编号在整个包内唯一，1–42 个英文字母、数字、下划线或连字符。显示名最多保留 36 字。建议加自定义前缀，避免与内置卡重名。 |
| `zh`、`en`、`keywords` | 中文必填，最多保留 600 字。英文可选，最多保留 900 字。缺少英文时可能沿用中文。可用英文逗号分隔的短语提供 SD 标签。 |
| `group`、`contexts` | 可选分组和搜索提示。后者是字符串数组，最多取 8 项，每项 24 字。 |
| `file`、`aspect` | 相对图片路径必填，允许多级目录。目录名与文件主名限英文字母、数字、下划线和连字符，扩展名为小写 `.jpg`、`.jpeg`、`.png` 或 `.webp`。单格宽度除以高度，默认 1，范围 0.2–4。 |
| `cols`、`rows`、`index` | 等大无间隔拼图。行列数分别为 1–12，左上角为 0，从左到右逐行计数。默认 1、1、0。 |

### 穿搭与面料

- `zh/en` 写原款。`cutZh/cutEn` 保留色彩、领型、轮廓、褶线与装饰，去掉固定面料、透度和里衬。换面料时使用剪裁描述，避免同一件衣服同时出现两种材质要求。
- `upperZh/upperEn` 写近景可见的原款领肩细节。`upperCutZh/upperCutEn` 写换面料后的近景剪裁。`backZh/backEn` 写背面特征。旧卡缺少分段时会尝试从原文提取简述，复杂套装建议补全字段。
- 构图支持主色 `swatch` 和下装色 `lower`（`#RRGGBB`）。`shape` 可选 `pants`、`coat`、`dress`、`short`，`neck` 可选 `stand`、`crew`、`wrap`、`halter`、`wide`，`sleeve` 可选 `bare`、`short`、`long`。

下列五项写在 **`looks` 的每一组搭配** 或 **`recipe.parts`** 中。手动套用整组时，未指定的细节恢复为 0。随机套用时会保留已锁定的细节。

| 选项 | 编号 |
| --- | --- |
| `fabric` 面料 | 0 原面料，1 轻雾薄纱，2 半透雪纺，3 花纹蕾丝，4 高透欧根纱，5 全透网纱 |
| `cover` 遮盖 | 0 按原款或自动选择，1 完整内衬，2 局部拼接，3 最小遮挡（必要位置保留稳固的不透明裁片） |
| `panel` 位置 | 0 自动，1 肩袖，2 侧腰，3 后背，4 下摆，5 外罩 |
| `hosiery`、`shoes` | 0 沿用原款。袜装 1–11，鞋履 1–12。鞋履与短袜需全身取景，七分身可写入 1–7 号袜装。 |

前三项全为 0 时沿用原款。只选面料时默认完整内衬，只选拼接位置时默认局部拼接。局部拼接未指定位置时默认侧腰。未指定新面料时，最小遮挡用细网纱，其余改款用雪纺。这些选项不会改写参考图。输出会根据景别省略画外细节，例如及膝长靴（鞋履 8）会遮住短袜（袜装 8–10），详见 [wardrobe.ts](../src/wardrobe.ts)。

### 动作与机位

`posture` 覆盖基础动作的部分参数，支持 `head`、`torso`、`left`、`right`、`legs`、`prop`、`frame`、`angle`、`mood`。头部 0–6，躯干 0–5，两臂各 0–14，腿部 0–9，道具 0–16，表情 0–4。这里的左右按观看者视角。导出的[身体骨架](poses.md)使用人体自身的左右。

| 目标 | 可选字段和行为 |
| --- | --- |
| 更换视线 | `bodyZh/bodyEn` 只写身体、手势和道具，`bodyKeywords` 写相应短标签。有 `bodyZh` 时调整头部会保留这段动作。旧卡没有此字段，调整头部会改用分部描述。改动躯干、手臂、腿或道具后会退出整张动作卡，改用分部描述。 |
| 更换表情 | `gazeZh/gazeEn` 只写头部朝向、视线和闭眼状态，避免固定笑容。与 `posture.mood`、身体分段配合，能在更换表情后保留注视目标。 |
| 按景别写动作 | 半身可填 `waistZh/waistEn/waistKeywords`，大腿中段填 `thighZh/thighEn/thighKeywords`，膝下填 `kneeZh/kneeEn/kneeKeywords`。各组只写这个范围内可见的动作、道具和支点，另用 `gazeKeywords` 写视线标签。全身沿用完整描述。 |
| 切到近景 | 从其他景别切到正面或侧面近景时，`closeZh/closeEn/closeKeywords` 只写拍到上胸时仍可见的手势和道具局部。完整动作保留在原始描述里。 |
| 指定镜头 | 在动作卡顶层填 `shot`（0 半身、1 全身、2 七分身、3 近景、4 大腿中段）与 `angle`（0 平视、1 微俯拍、2 低机位、3 垂直俯拍）。同时提供 `posture` 对象，顶层编号优先于对象里的 `frame/angle`。匹配时可用 `shotZh/shotEn` 写双语取景说明。 |
| 保留遮挡或角度 | `fixedShot: true` 适合被沙发等遮挡、拉远仍看不到下肢的动作。提示词会限制最宽景别。`fixedAngle: true` 用于必须采用特定机位的动作，搭配检查会提示角度不符。 |
| 描述人物朝向 | `view` 可选 `front`、`turned`、`back`、`closed`、`occluded`。纯背影、闭眼、面部遮挡可避免强加不合适的面部描述。 |
| 保持镜面关系 | `mirror` 可选 `reflection` 只拍一道倒影、`edge` 只带镜框边缘、`outside` 镜面在画外。沿用原定取景时，也要在 `shotZh/shotEn` 里写清镜面位置。 |

### 场景和搭配规则

场景的 `ambient` 是原有光线编号（0–5）。`zh/en` 可以包含光线，`placeZh/placeEn` 只写环境。换光时优先取环境分段，再加所选光线。

- 动作的 `requires` 必须**全部**出现在场景的 `provides` 中。上例需要窗和帘，只有窗的房间不会入选。没有硬性需要的动作可省略 `requires`。缺少 `provides` 的场景无法满足非空要求。
- 两边都用字符串数组。只读取前 32 项，标签由小写英文字母开头，后接小写字母、数字、下划线或连字符，总长度 1–31。可复用 `seat`、`bench`、`table`、`window`、`curtain`、`rail`、`court`、`outside` 等，也能自定义。程序逐项精确比较，不推断 `bench` 自动包含 `seat`。
- `supportZh` 写所需设施的短语。手动混搭时可查看缺失提示，随机与灵感候选会筛掉不匹配项。判断只依据标记，不识别照片里的设施。详见 [support.ts](../src/support.ts)。
- `looks` 通过本包编号关联三张卡。没有场景图时，`scene` 也可直接填 `{"code":"ROOM","name":"书房","zh":"窗边书桌","base":1,"provides":["window","table"]}`。构图会用相近的基础背景示意。
- 随机搭配优先尝试与锁定项相容的整组，找不到时可以自由混搭。在整组上设置 `manualOnly: true` 可保留手选入口，同时从自动搭配中排除该组。写在单卡上时，该卡和引用它的整组都会被排除，其他卡仍可独立使用。

## 打包、预载与保存

[打包脚本](../tools/pack.mjs)的第三个参数是图片目录。省略时从清单所在目录查找。建议按下面的结构组织文件，运行 `npm run pack:cards -- collection/manifest.json MyCards.zip`。脚本会试读新包，不会覆盖同名输出。手工打包时应把 `manifest.json` 放在 ZIP 根目录，文件名大小写与清单一致。导入时不执行压缩包内的脚本，也不解析远程图片网址。

```text
collection/
├── manifest.json
├── clothes.jpg
└── poses/
    └── walk.webp
```

| 加载方式 | 行为 |
| --- | --- |
| 本地 ZIP | 图片在当前页面读取，不上传。每次载入一个扩展包，与内置图库合并。换包、移除或刷新后要重新导入才能使用原包图片。 |
| 服务预载 | 先运行 `npm run build` 构建网站，再运行 `npm start -- --collection ./collection`。页面从服务读取清单与其中列出的图片。默认地址为 `127.0.0.1`。能访问服务的人都能获取这些文件。这个启动参数不会把图库写进静态构建或离线单文件。 |
| 离线预载 | 使用[嵌入脚本](../tools/embed.mjs)把一个 ZIP 中的清单和引用的图片放进新的离线 HTML，打开副本即加载。 |

如果同类别同编号的卡同时出现在扩展包和内置图库，导入卡会暂时替代内置条目，移除扩展包后恢复。收藏键区分来源、类别和编号。导入卡还会根据名称、中英文描述和分组生成标识。两个包的同名同编号卡若文字不同，会分别收藏。只替换图片时仍共用收藏。

要生成独立离线副本，可沿用上面的 `Window.zip`。输出名须以 `.local.html` 结尾，使用尚不存在的文件，放在发布目录以外。副本内的图片和文字可以提取，请按素材许可控制分发范围。

```sh
npm run build:offline
npm run pack:offline -- Window.zip Window.local.html
```

大型相册可以选用文件夹版。构建时只读取打包工具列出的应用资源，以及你指定的 ZIP 内的清单和所引用的图片。请把私人版输出到项目目录以外。路径中存在同名文件时，工具会停止，不会覆盖已有的包。

```sh
npm run build
npm run pack:folder -- ../Window.local.zip Window.zip
```

完整解压，打开 `FrameCue-Private/FrameCue.local.html`。保留同级 `FrameCue-data`，里面包括应用脚本和离线资源。只打开来源可信的工作台。个人相册以可提取的数据保存，整个文件夹都应妥善保管。移动目录或切换版本前，先在旧页面「我的方案」里导出备份，再到新页面导入。

### 样片与兼容性

可选的 `examples` 数组用于展示可直接套用的样片。每项含 `title`、图片字段和 `recipe`。在创作台导出当前方案 JSON，取 `items[0].recipe` 即可。预载完成时，如果创作台仍处于初始状态，会自动套用第一张样片。手动导入 ZIP 后可在「我的方案」或创作台预览下方点击样片。创作台可横滑或点箭头继续翻看，会保留当前横向位置。套用样片会添加 `defaultLocks` 指定的锁，例如 `["face","hair","ratio"]`。没有样片时不自动加锁。锁影响随机搭配，仍可手选或解除。

样片和搭配册的条目都可以在 `recipe` 同级带上 `shot` 对象。建议用工作台的「存为方案」和「导出」得到参数。例如 `{"pass":"quick","seed":271814,"pose":true,"adapt":true}` 表示快速试拍、固定种子、跟随构图和服装适配。可选 `quick` 或 `fine`，种子范围为 0 到 2147483647。两个开关均为布尔值。采用时只恢复可用的控制项，始终需要手动点击生成。该对象与动作卡内表示景别的数字 `shot` 分属不同位置。

复刻历史试拍时，`examples` 条目还可附上 `shotJoints`。仅在 `shot.pose` 为 `true` 时可用。依照 [COCO-18](poses.md) 的顺序提供恰好 18 个元素，每项为 `null` 或一对 0 到 10000 的整数，分别是相对于宽和高的位置乘一万。它与骨架导出文件中的像素坐标不同。仅在图卡、种子、档位和服装适配设置与原样片相符且没有手改和补充描述时复用。不改变实时人台。内置实测包的下载地址与自定义镜头由程序绑定，不能通过导入包指定外部下载。

### 附带一张可对照的成图

从「千问生图」下载单张 JSON。如果你有权分发这张成图，可以将 JSON 的三个字段和图包内的图片文件名一起放到样片的 `comparison` 字段。例子如下。

```json
{
  "file": "images/vase-result.png",
  "model": "qwen-image-3.0-pro",
  "size": "960*1280",
  "prompt": "白陶花瓶，清晨的侧光。"
}
```

样片的 `recipe.edit.positive` 去掉首尾空白后要与 `prompt` 完全一致。请选择与样片画幅相符的受支持尺寸。示例中的画幅是 3∶4。使用图包内单独的图片文件。请勿填入远程链接、凭据或与结果无关的字段。

套用样片后点击「对照成图」。预载版本在网址末尾加 `#compare` 可打开首组对照，适用于静态服务和内嵌图包的单文件。此链接不会自动发送指令。改动模型、尺寸或提示词后，配套成图会从当前草稿中移除。图包提供者负责核对图片来源、尺寸和参数。

### 为搭配添加布景和机位

`looks` 数组中的单条记录可以加 `angle`（0 平视、1 微俯拍、2 低机位）和 `accents`。例如下方使用[内置编号](../art/accents.json)，额外的图卡由工作台提供。导入时会校验分类和编号，不会从这些字段加载外部文件。

```json
{
  "outfit": "N13",
  "pose": "BM14",
  "scene": "SE024",
  "shoes": 2,
  "hosiery": 8,
  "angle": 0,
  "accents": { "accessory": "XC406", "furniture": "XF013", "light": "XL052" }
}
```

穿搭、动作和场景仍须存在于同一个包里。`accents` 的四个可选键为 `accessory`、`prop`、`furniture` 和 `light`。静物放在环境里，不占用人物双手。用家具补足支撑时要检查位置。布光会覆盖场景默认灯光。近景会省略标有 `hideClose` 的物品，放宽取景时恢复。已保存的方案用 `recipe.accents` 记录相同结构。旧包省略这些字段即可。

### 附带一本搭配册

在「我的方案」里导出需要的方案，将整份 JSON 对象放入清单的 `recipeBook` 字段，保留 `format: "framecue/1"` 和 `items`。打开后在「搭配册」中查看。册子可按编号、服装、动作、场景和提示词搜索。点击「导出整册」可以另存。浏览、预览或套用都不会写入本机存稿，点「保存方案」才会新增一条。导入时用标准方案校验每一条记录，名称、手改稿和其他文本都作为普通文字处理。

每册最多 500 套。嵌入素材包时，整个 `manifest.json` 仍需在 2 MiB 以内，可先移除 JSON 的缩进与多余空格。单独使用「导入方案」时，文件上限为 32 MiB。没有 `recipeBook` 时，搭配册显示随程序自带的 460 组。包自带册子时，可以在「已导入」和「内置」之间切换。`#look=007` 指向已导入的册子，`#studio=425` 始终指向内置册子。导出只包含当前册子。导入图卡包会替换上一个手动载入的包。下载和备份时，请把素材与方案分别保存。

### 编号、语言和保存设置

- 在搭配册标题开头使用 `007 · 款式名称` 这样的唯一编号。没有编号时按列表位置从 1 开始编号。`#007`、`第 7 组` 和 `007` 均可查询。在已加载该搭配册的网址末尾附加 `#look=007`，可直接打开该条详情。不同搭配册的编号独立。
- 样片的 `recipe.basedOn` 可填同一本册里的整数编号（1 至 500）。工作台会在该组详情中提供入口。例如手动改过提示词的试拍版本可以与同一编号关联。编号用于检索，只有选择项匹配的图片才会显示成对应样片。
- `framecue/1` 的条目可含 `language`（`zh`、`en` 或 `sd`）以及 `locks`（选项键数组，另可含 `ratio`）。手改稿语言要与 `language` 一致。旧版没有记录语言时优先使用手改稿语言，否则沿用当前页面选择。
- `plan` 记录 `client`、`model`、`size` 和 `include`。它与 `shot` 互斥，必须同时保留 `recipe.edit`。请从千问方案导出实际条目，勿填入密钥、接口地址或图片文件。导入不会自动调用模型。

### 格式和大小

- ZIP 上限 95 MiB，读取的解压内容合计最多 128 MiB，清单与图片合计最多 160 个文件。单张图上限 12 MiB，清单上限 2 MiB。支持存储和 Deflate 压缩。清单允许 1–1000 张卡、最多 50 张样片和 3000 组搭配。多张卡可复用一份拼图。
- 清单格式仍为 `framecue-pack/1`，原有图卡可以继续导入。旧方案缺少五项穿搭细节时按 0 读取。`framecue/1` 方案 JSON 保存参数、图卡描述和手改稿，不含图片。要迁移图库，请同时保留图卡包。
