# 内置图卡与插画源文件

`studio.json` 是创作台读取的公开图卡清单。修改已有图卡时保持 `code` 与 `kind` 稳定，避免影响收藏与旧方案。追加条目可参照[图卡格式](../docs/packs.md)。服装和动作图集按行读取，`index` 从 0 起算。

| 内容 | 编号与画稿 |
| --- | --- |
| 基础样式 | BF、BH、BW、BM、BS 对应外形、发型、穿搭、动作和场景。它们接到原有选项，可继续独立编辑身体部位 |
| 新增头像和室内场景 | A01–A12、H01–H12、R01–R12。对应 `heads.png`、`interiors.png` |
| 实景照片 | SC01–SC40。来源、作者和文件摘要见[实景说明](../licenses/Scenes.md) |
| 服装平铺 | [W01–W48、V01–V32、L01–L16](wardrobe/README.md) |
| 原创穿搭 | [T01–T48](wardrobe/atelier-notes.md) 与 [N01–N48](wardrobe/editorial-notes.md)。分别使用 `atelier.png` 与 `editorial.webp` |
| 多视角参考 | WC 穿搭、QP 全身动作、QU 上半身动作、SE 场景。`angles.json` 映射到 `ref-0.webp` 至 `ref-131.webp` |
| 配饰与布景 | `accents.json` 含 XC 配饰、XT 静物、XF 家具、XL 布光，视角与主图卡共用索引 |
| 动作 | M01–M60、I01–I36 及 24 个基础动作共用 `gestures.png`。展示统一的裤装，方便看清腿部和支点 |

## 样片和实测

`trial-poses.json` 存下三张历史试拍实际使用的归一化关节，供原配同种子复现。不要用后来的人台覆盖历史坐标。第 425 组和第 413 组来自外部生图工具。`assets/guide-425.zip` 和 `assets/guide-413.zip` 位于项目根目录下的 `assets` 中，含当时的九份输入文件。成图分别是 `guide-park.png` 和 `guide-413.png`。更换样片时同步更新来源说明和校验测试。

## 重建多视角参考

[来源、许可与重建方法](../docs/reference-sources.md)记录了筛选范围和来源版本。运行 `node art/reference-atlas.mjs /path/to/shisei`，要求检出指定版本，并可执行 ImageMagick 的 `magick`。脚本核对 2,015 个源文件后生成 132 张 4×4 图集。每格为 300×400 像素。将 `angles.json` 中的数字整除 16 得到图集号，余数为图格索引。各系列封面单独排布，打开图库时只需加载可见页的图集。

## 单品、动作和缩略图

- `closet.json` 保存已有 1,430 件单品，`day.json` 和 `night.json` 分别追加 110 和 160 件。列从左到右依次是编号、款式、中文名、英文名、色名、面料键和两种语言的说明。款式标记由 `src/closet-art.ts` 与 3D 渲染器使用。
- `stances.json` 和 `evening-stances.json` 按组保存造型动作。每组使用稳定的编号前缀、组名和动作数组。每行依次为名称、重心、右臂标记、左臂标记、躯干三轴、头部三轴与可选视线、可选道具。组内编号取决于顺序，请在末尾追加。
- `hands.json` 依次记录中英文名称、拇指到小指弯曲程度、指间展开、拇指偏转、对掌和可选指尖接触。手指控制范围以 `src/rig-edits.ts` 为准。
- `people.json`、`locations.json`、`lighting.json` 提供外形、场景与拍摄条件。普通构建读取已提交的缩略图。

只有修改素材顺序或渲染逻辑后才需要重绘缩略图。需 Node.js 22.14 或更新版本和 ImageMagick 的 `convert` 命令。可在末尾附上文件名片段，例如 `evening-poses`。

```sh
node --experimental-strip-types art/core-sheets.mjs
npm run check
```

个人图库请放在仓库外，按 [ZIP 说明](../docs/packs.md) 导入。项目版本库只保留可分发的素材。
