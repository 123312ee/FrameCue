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

`trial-poses.json` 存下三张历史试拍实际使用的归一化关节，供原配同种子复现。不要用后来的人台覆盖历史坐标。[第 425 组和第 413 组](../docs/production.md)来自外部生图工具。`assets/guide-425.zip` 和 `assets/guide-413.zip` 位于项目根目录下的 `assets` 中，含当时的九份输入文件。成图分别是 `guide-park.png` 和 `guide-413.png`。更换样片时同步更新来源说明和校验测试。

## 重建多视角参考

[来源、许可与重建方法](../docs/reference-sources.md)记录了筛选范围和来源版本。运行 `node art/reference-atlas.mjs /path/to/shisei`，要求检出指定版本，并可执行 ImageMagick 的 `magick`。脚本核对 2,015 个源文件后生成 132 张 4×4 图集。每格为 300×400 像素。将 `angles.json` 中的数字整除 16 得到图集号，余数为图格索引。各系列封面单独排布，打开图库时只需加载可见页的图集。

## 重新绘制动作

安装 Node.js 22.14 或更新版本与 Inkscape，在仓库根目录运行以下命令。命令按当前清单顺序重新生成 `assets/gestures.png`。只更新文字时可跳过绘制。

```sh
npm ci
node --experimental-strip-types art/render-poses.mjs
npm run check
```

站点与单文件都直接使用 `assets/` 下已提交的图集，普通构建无需 Inkscape。`art/wardrobe/` 的绘图脚本生成图稿和初始字段。正式清单还含有编辑后的剪裁短句、取景、检索与动作搭配，请勿直接覆盖。

只在公开仓库维护可分发的图卡。个人图库可在仓库外按 [ZIP 说明](../docs/packs.md)制作，自动构建与截图测试均使用公开示例。
