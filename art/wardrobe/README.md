# Wardrobe flats · 服装图卡

共 96 套原创平铺插画，分为 W、V、L 三组。请在本目录中运行对应脚本，将需要更新的 PNG 复制到仓库的 `assets/`。生成的 SVG、预览图和临时 JSON 可留在本地。

| 分组 | 生成命令 | 图集 |
| --- | --- | --- |
| W01–W48 | `python3 build.py` | `wardrobe.png` |
| [V01–V32](evening-notes.md) | `python3 evening.py` | `evening.png` |
| [L01–L16](lounge-notes.md) | `python3 lounge.py` | `lounge.png` |

## W 组

48 套原创平铺插画及中英文服装描述。六行依次为日常休闲、职业通勤、轻装户外、花园约会、节日晚装、现代中式。全部为有实色覆盖的服装，无人物或品牌。裁剪比例、织物纹样、褶数及色泽均为示意，不能用作裁衣纸样。

运行 `python3 build.py` 需要 Python 3.10 或更高版本，以及可从命令行调用的 Inkscape 1.2 或更高版本。在 Inkscape 1.4 下验证。使用 `--preview` 可跳过最终 PNG 渲染。全程离线，无需第三方 Python 库、字体或图片。

- `looks.txt` 记录每套款式、面料、颜色和全身提示词。`closeups.txt` 按相同顺序提供近景衣领描述。
- `build.py` 使用原创矢量路径、渐变和图案绘制整套插图。
- `wardrobe.svg` 为可编辑的源图。`wardrobe.png` 为八列六行的发布图集，每格 360 × 480 像素。`preview.png` 为缩小版总览。
- `cards.json` 为图卡数组。将其作为 `framecue-pack/1` 清单的 `entries`，与 `wardrobe.png` 放在同一层即可。索引从左上角的 0 开始，按行读取。服装基础轮廓、领型和袖长只映射最接近的内置值。

**术语参考**　羊腿袖的上宽下窄轮廓参考 [FIT Fashion History Timeline](https://fashionhistory.fitnyc.edu/leg-of-mutton-sleeves/)。晚装的缎面、裙摆和斜裁分类参考 [FIT 的 1930 年代时装梳理](https://fashionhistory.fitnyc.edu/1930-2/)。柱形长裙的搭配参考 [大都会艺术博物馆的晚装藏品分类](https://www.metmuseum.org/art/collection/search/82453)。没有引用或嵌入相关机构的图片、原文或代码。现代中式款式为自行设计的当代搭配，没有复原历史服制。

The drawings, garment descriptions and generator are original. All are intended for release with FrameCue under the Unlicense. No third-party illustrations, fonts or brand logos are bundled.
