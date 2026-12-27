# 制作图卡包

每张图卡由一张图片或拼图中的一格、可复制的描述和一个基础造型编号组成。选择后，参考图用于挑选，文字写入对应段落，基础编号驱动构图插画。

## 两分钟示例

运行 `npm ci` 后，在项目根目录执行以下命令。

```sh
npm run pack:cards -- examples/manifest.json FrameCue-examples.zip assets
```

在创作台打开「我的方案 → 导入素材包」，选新生成的 ZIP。点「打开图库」可看到海风红开衫、抬手迎风和竹影窗棂。重复构建时请使用新的输出文件名，打包工具不会覆盖旧文件。

把 [示例文件](../examples/manifest.json) 复制到自己电脑上的空文件夹，换成自己有权使用的图片与文字。省略最后一个参数时，脚本从清单所在文件夹找图片。例如下列目录可运行 `npm run pack:cards -- collection/manifest.json MyCards.zip`。

```text
collection/
├── manifest.json
├── clothes.jpg
└── poses/
    └── walk.webp
```

也可以手动打包。ZIP 根目录要能直接看到 `manifest.json`，图片路径大小写与清单一致。应用不执行 ZIP 中的脚本，也不解析远程图片网址。方案导入和素材包导入是两种不同操作。

## 清单字段

```json
{
  "format": "framecue-pack/1",
  "title": "周末搭配",
  "entries": [
    {
      "kind": "pose",
      "code": "WALK-01",
      "name": "走近镜头",
      "group": "散步",
      "zh": "向前迈步，前脚跟刚落地，在画面右侧抬手向朋友挥手",
      "en": "mid-stride, front heel just landing, waving on the right of the image",
      "file": "poses/walk.webp",
      "aspect": 0.75,
      "base": 10,
      "posture": { "head": 0, "right": 4, "legs": 2, "frame": 1 }
    }
  ]
}
```

| 字段 | 说明 |
| --- | --- |
| `kind` | `face` 外形、`hair` 发型、`outfit` 穿搭、`pose` 动作、`scene` 场景 |
| `code` | 全包唯一，1 至 42 个英文字母、数字、下划线或横线 |
| `name`、`group` | 显示名与可选分组 |
| `zh`、`en` | 中文必填，英文可省。没有英文时英文和 SD 输出保留原文 |
| `file` | JPG、PNG 或 WebP。建议文件名用字母、数字、下划线或横线，允许子目录 |
| `aspect` | 单格宽度除以高度，默认 1，允许 0.2 到 4 |
| `cols`、`rows`、`index` | 等大无间隔拼图的列数、行数及序号，逐行从左上角 0 开始。默认 1、1、0 |
| `base` | 对应类别的基础编号，从 0 开始。外形、发型、穿搭和场景为 0–5，动作为 0–23 |
| `swatch`、`shape` | 可选服装色值 `#RRGGBB` 和轮廓 `pants`、`coat`、`dress` 或 `short` |
| `neck`、`sleeve` | 可选领型 `stand`、`crew`、`wrap`、`halter`、`wide` 与袖型 `bare`、`short`、`long`，构图仅近似显示 |
| `posture` | 动作可覆盖 `head`、`torso`、`left`、`right`、`legs`、`prop`、`frame`。具体编号见 [catalog.ts](../src/catalog.ts) |

示例连拍可用可选的 `examples` 数组。每项包含 `title`、`recipe` 以及同样的视觉字段（`file`、`aspect` 等）。先在创作台「导出当前方案 JSON」，取出 `items[0].recipe` 即可。预载图库会将第一套示例设为起始搭配。ZIP 手工导入后，可在「我的方案」里点击样片应用。

可选字段 `defaultLocks` 是一个字符串数组。例如 `["face", "hair", "ratio"]` 会在套用包内示例时锁定外形、发型和画幅。根据需要随时点锁或「清除全部锁定」解除。没有示例时不主动锁定。

还可以在清单顶层写入 `"looks": [{"outfit":"LOOK-A","pose":"MOVE-A","scene":"PLACE-B"}]`，关联三张已有图卡。点其中一张的「套用整组」即可同时更换服装、动作和场景。图库随机会优先选取与锁定项匹配的组合。没有对应关系时恢复自由混搭。没有背景图的场景也可以写成 `{"code":"PLACE-C","name":"明亮书房","zh":"窗边书桌与原木书架","base":1}`，以相近内置背景示意。

## 容量、保存与托管

- ZIP 文件上限 95 MiB，应用读取的解压内容合计上限 128 MiB，最多 160 个清单及图片文件。单张图最多 12 MiB，清单最多 2 MiB。图卡最多 1000 条。大图库使用拼图可以节省文件数。
- 图卡按整组描述覆盖相应段落。对动作的分部微调会退出整张动作卡，随后按分部重写，减少叠加的冲突。保存方案保留图卡文字和相近的预览参数，重新看到原图需要再次导入对应图库。
- 要在个人电脑上随服务自动载入自己的图库，可用 `npm start -- --collection ./collection`。默认绑定 `127.0.0.1`。服务会提供清单与其中列明的图片。能访问该地址的任何人都能看到这些内容。请勿将含有私人照片的目录公开。默认构建和离线构建均不读取此参数。
