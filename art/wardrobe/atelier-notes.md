# Atelier · T01–T48

48 套原创成年女装平铺插画，随附双语描述和 48 组全身搭配。图卡只画衣物与衣物自带的配饰。鞋袜由搭配指定，展示时按取景范围处理。所有花纹、配色和轮廓均由本地矢量路径构成，无人物、商标或外部图片。

| 编号 | 分组 | 选款示例 |
| --- | --- | --- |
| T01–T08 | 修身线条 | T01 腰侧斜褶，T06 双道明线与膝部开衩 |
| T09–T16 | 细带与露背 | T09 交叉肩带与垂领，T14 颈后蝴蝶结 |
| T17–T24 | 肩腰设计 | T17 银环侧开口，T24 椭圆肩窗 |
| T25–T32 | 轻纱与蕾丝 | T26 花藤袖，T27 双层裙，T29 侧腰星点拼片 |
| T33–T40 | 短装造型 | T34 运动裙裤，T40 单侧燕尾 |
| T41–T48 | 泳池与海岸 | T43 平口拼色泳衣，T44 叶纹裹裙，T47 喇叭袖罩衫 |

## 离线生成

在仓库根目录运行以下命令。使用 Python 3.10 以上版本和 Inkscape 1.2 以上版本，在 Inkscape 1.4 下验证。仅生成元数据时无需 Inkscape。

```sh
python3 art/wardrobe/atelier.py --out .cache/atelier
```

- `--metadata` 只输出图卡与搭配的两个 JSON 数组。脚本不会改写主清单。
- `--preview` 输出两个数组、可编辑的 `atelier.svg` 和小图 `atelier-preview.png`。按图卡编号选择 SVG 中的同名组，即可查看单件服装路径。
- 完整命令另生成 `atelier.png`。图集为 2880 × 2880 像素，八列六行，每格 360 × 480。每次渲染前，脚本都通过 Inkscape 检查 48 个衣物组的边界。

## 修改款式

`atelier-looks.txt` 中每款占三行。首行写编号、名称、上下装色、基础领型与轮廓、动作、场景、鞋袜编号和可选的面料、覆盖方式与拼接位置。竖线后依次是中文检索词和英文标签。接下来的中英文各一行，每行按竖线分成五段。

1. 近景领肩剪裁
2. 其余可见剪裁与造型
3. 原款面料及固定衬里
4. 原款领肩面料
5. 后背结构

前两段构成换料所需的纯剪裁描述。第三段只用于原款全身描述，第四段只用于原款近景。背面独立成段，方便在回身动作里保留交叉肩带或低背结构。透光效果仅用于外罩或局部衣片。泳装描述为设计要求，实际材质表现取决于所用生图模型。

发布时按编号同步 `atelier-cards.json` 至 `art/studio.json` 的 `entries`，同步 `atelier-looks.json` 至 `looks`，将图集放到 `assets/atelier.png`。搭配数组引用现有动作和场景，应与主清单一起使用。格式见[素材包说明](../../docs/packs.md)。

Original fashion illustrations, bilingual descriptions and generator released with FrameCue under the [Unlicense](../../LICENSE).
