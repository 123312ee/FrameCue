# 五个同类项目的素材从哪里来

核对日期为 2026 年 12 月 28 日。下文的代码和目录链接固定到当时的提交。原站条款会更新，使用前应复核当前页面。

**最容易误读的是「张」和「组」。** 同一姿势的五个角度、线稿及深度图可以帮助控制画面，但仍是一个动作。两个项目也可能使用同一套目录。这里分别统计条目、视角和文件，并把允许再发布的内容单列。

## Open Pose & Costume

[维护者的来源记录](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/SOURCES.md)和[同步清单](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/data/sync-manifest.json)能回答不同的问题。前者记录后续来源与许可变化，后者保存 2026 年 11 月 2 日同步的原站、行数与哈希。12 月线上人像的数量还要结合运行时代码。

| 类别 | 来源与加工 | 按固定版本复算 |
| --- | --- | --- |
| 姿势 | ギア的 [AI Pose Gallery](https://ai-pose-gallery.pages.dev/)，部分中文名来自 [Anhao 汉化版](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/THIRD_PARTY_NOTICES.md)。按系列与动作编号分组 | [原始索引](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/data/source/pose.json)有 287 组各 5 个视角、1 组 4 个视角，共 1,439 张。加 55 组自建五视角，合计 **343 组、1,714 张** |
| 深度 | [AI Pose Depth Gallery](https://ai-pose-depth-gallery.pages.dev/) 与线稿共享视角编号，自建线稿另有推断深度 | 另一种显示方式。统计姿势组时只算一次 |
| 服装 | [AI Costume Gallery](https://ai-costume-gallery.pages.dev/) 和 [AI Costume Anime Gallery](https://ai-costume-anime-gallery.pages.dev/) 提供两个系列，另有维护者自建参考 | [写实](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/data/source/costume.json) 1,407 条、[动漫](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/data/source/costume-anime.json) 1,320 条、[自建](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/data/custom/costume.json) 94 条，合计 **2,821 条** |
| 人物 | あぎ的旧 [AI Portrait Gallery](https://ai-portrait-gallery.pages.dev/)、[AI Model Database](https://ai-model-database.pages.dev/#terms) 和[自建人物](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/data/custom/character.json) | 静态版 1,499 + 40 = **1,539 条**。线上完整合并后 5,096 + 40 = **5,136 条** |

### 为什么自建站和官网的总数不同

[静态目录](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/public/data/catalog.json)的 `items` 共 4,703 条，按 `variants` 展开共 6,074 个视角。[合并逻辑](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/src/model-library.ts#L14-L63)仅在指定的三个站点域名下尝试加载扩展人像。扩展清单必须有 5,096 条，并通过编号与类型校验。成功后替换 1,499 个旧编号，净增 3,597 条。完整结果为 **8,300 条、9,671 个视角**，与 [README](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/README.md) 一致。离线和远端失败时保留基础目录。扩展清单的重合数取自维护者说明，未批量获取远端人像复核。

### 为什么关键词和文件数也不能直接相加

- 按两个服装索引的原始 `id` 对齐，重合 1,320 项。其中分类字段完全相同的有 1,320 项，关键词逐字相同的有 1,274 项。分系列编号能避免覆盖。文本相同只能提示相似性，不能证明原图相同或裁剪、版型相同。
- 2026 年 10 月 30 日的[分批归档](https://github.com/hongye007/open-pose-costume/commit/4db5e069259e58d576553cc97adc96e708825e6f)在仓库根目录留下 2,878 个姿势文件和 2,814 个服装文件，分别是 1,439 与 1,407 的两倍。这里同时保存封面和原图。
- [自建素材说明](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/data/custom/README.md)记录了参考图提取、重绘、隐形人台和自建角度等做法，条目保留批次与来源。重绘可能补足原本看不到的部位，这类推断应与可观察到的细节分开描述。

### 哪些图片能带进另一个开源项目

原站允许逐张用于创作参考，限制批量采集、再发布和镜像。维护者称取得了在其 GitHub 仓库归档部分图片的额外许可，同时明确该说明没有授予下游再分发权。公开记录也没有附上可独立核实的授权文件。[自建图片条款](https://github.com/hongye007/open-pose-costume/blob/5e21404631e81d16a6727db774afe5b36812f252/public/custom/LICENSE.txt)限定为非商业个人学习和使用，公开打包需另获书面授权。代码的 MIT 许可不覆盖这些图片。

旧人像库曾被两项目记为 CC0。核对时，旧域名显示的页面已明确限制重新发布、镜像和自动采集。新库另有条款，不能把旧标签沿用到新快照。这里没有判断某个历史副本的权利状态。FrameCue 未从上述图库导入图像、原始目录或人物照片。

## 另外四个项目

| 项目 | 能从仓库直接核查的内容 | 对 FrameCue 的启发 |
| --- | --- | --- |
| [衣姿 PoseWear](https://github.com/LiunFan/posewear-/blob/799a5c5d3684d26b1093fca21b6e19a76dbb5fe9/README.md) | [构建脚本](https://github.com/LiunFan/posewear-/blob/799a5c5d3684d26b1093fca21b6e19a76dbb5fe9/scripts/fetch-assets.py#L14-L74)指向与上表相同的姿势、写实服装、动漫服装和旧人像站点。仓库提供程序、翻译和文档示例，图库依赖构建时另取。[深度包清单](https://github.com/LiunFan/posewear-/blob/799a5c5d3684d26b1093fca21b6e19a76dbb5fe9/depth/packs/gia-depth/manifest.json)声明图片由原站托管 | 让用户切换参考形式并保留选择。把[深度包的 items](https://github.com/LiunFan/posewear-/blob/799a5c5d3684d26b1093fca21b6e19a76dbb5fe9/depth/packs/gia-depth/items.json)与上面的姿势索引解析为 JSON 后逐条比较，**1,439 条完全相同**。不能把两套目录合并后宣称增加一倍动作 |
| [PromptPuppet](https://github.com/Eric-Lautanen/PromptPuppet/blob/5f4b02a74e70468498d89ed2cbdd1724e53ee6e8/README.md) | [姿势数据](https://github.com/Eric-Lautanen/PromptPuppet/blob/5f4b02a74e70468498d89ed2cbdd1724e53ee6e8/assets/poses.json)包含 16 类 500 条预设，496 个不同标题。按关节名排序后比较坐标，得到 464 组不同的坐标表。[相机](https://github.com/Eric-Lautanen/PromptPuppet/blob/5f4b02a74e70468498d89ed2cbdd1724e53ee6e8/src/canvas3d.rs#L18-L90)、[肘膝约束](https://github.com/Eric-Lautanen/PromptPuppet/blob/5f4b02a74e70468498d89ed2cbdd1724e53ee6e8/src/skeleton.rs#L13-L40)和[姿态描述](https://github.com/Eric-Lautanen/PromptPuppet/blob/5f4b02a74e70468498d89ed2cbdd1724e53ee6e8/src/semantics.rs#L20)分别处理 | 旋转视角时保留同一姿势。对比动作时分清坐标、机位与文字，坐标不同也可能只是很小的变化 |
| [ComfyUI Photoreal Prompt Builder](https://github.com/artokun/ComfyUI-Photoreal-Prompt-Builder/blob/a8a60f0d5aa392aa5e8bb695641e87844ddce05e/README.md) | [灯光继承场景](https://github.com/artokun/ComfyUI-Photoreal-Prompt-Builder/blob/a8a60f0d5aa392aa5e8bb695641e87844ddce05e/nodes.py#L529-L535)，[衣物组合器](https://github.com/artokun/ComfyUI-Photoreal-Prompt-Builder/blob/a8a60f0d5aa392aa5e8bb695641e87844ddce05e/nodes.py#L759-L819)分开处理单品、色彩和配饰，[列表节点](https://github.com/artokun/ComfyUI-Photoreal-Prompt-Builder/blob/a8a60f0d5aa392aa5e8bb695641e87844ddce05e/list_nodes.py)支持批量比较 | 把环境与光线分开写。换灯时保留地点并移除旧灯光，换衣时保留锁定的细节 |
| [Pose and Outfit Selector](https://github.com/Ancastal/Pose-and-Outfit/blob/ebab4e22e6a67f2b87dd4e946ad58181d0524a3f/README.md) | [姿势目录](https://github.com/Ancastal/Pose-and-Outfit/tree/ebab4e22e6a67f2b87dd4e946ad58181d0524a3f/openpose_presets)含 10 张 PNG，[服装目录](https://github.com/Ancastal/Pose-and-Outfit/tree/ebab4e22e6a67f2b87dd4e946ad58181d0524a3f/outfits)含 1 张 PNG，也允许用户放入自备图片。[姿势预处理](https://github.com/Ancastal/Pose-and-Outfit/blob/ebab4e22e6a67f2b87dd4e946ad58181d0524a3f/nodes.py#L114-L184)与[服装分析和条件合并](https://github.com/Ancastal/Pose-and-Outfit/blob/ebab4e22e6a67f2b87dd4e946ad58181d0524a3f/nodes.py#L345-L475)分离。仓库附 [AGPL-3.0](https://github.com/Ancastal/Pose-and-Outfit/blob/ebab4e22e6a67f2b87dd4e946ad58181d0524a3f/LICENSE) | 让动作与服装分别替换。自备图片的可用范围由上传者掌握，仓库示例未作为可分发素材引入 |

上述五个项目用于行为和数据结构对照。没有复制其代码、模板词表、图片或关节库。以上数字来自固定版本的 JSON、代码和文件树，未运行这些项目的下载程序。

## 本次采用的可分发素材 Shisei

另行核查的 [Shisei](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/README.md) 在 [NOTICE](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/NOTICE) 中声明图像为项目独立制作，主体为素体或虚构成年人。其 [LICENSE-images](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/LICENSE-images) 与 [授权说明](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/docs/LICENSING.md) 将图像、自有英文描述和质检结果按 CC0 1.0 提供。代码和文档另用 Apache-2.0。借自其他图库的姿势选题目录、原始编号 `orig_id`、名称 `name_*` 和分类 `class_*` 不在授权范围内。FrameCue 依据合格图像与获授权的英文描述单独编写动作名称和分组。源文件路径仅用于追溯。

[制作记录](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/docs/GENERATION.md)与[质检流程](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/docs/qc/README.md)描述了补图、缺失机位和画面与描述不符的复核。CC0 覆盖发布者享有的权利，作者对第三方权利和生成结果的准确性没有提供额外保证。静态多视图是分别绘制的示意图，不能作为测量得出的三维关节坐标。

### 初筛保留 2,061 个视角

以下为打包前符合筛选条件的原始候选。每个类别只看 `w300` 的单一尺寸，保留分级为 `general` 的记录。逐机位要求 `status` 为 `pass`、有非空路径且仓库存在相应文件。缺图的机位留空。所选文件均核对 Git blob、字节数、WebP 解码和宽度。

| 类别 | 目录和质检依据 | 有图条目 | 合格视角 |
| --- | --- | ---: | ---: |
| 单人姿势线稿 | [catalog](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/catalog.json)、[qc](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/qc.json)。只选普通全身与上半身线稿，分别 69 组和 27 组。16 组另有部分匹配说明，核对时优先读 `sets.actual` | 96 | 414 |
| 女装与中性服装 | [costumes](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/costumes.json)、[costume-qc](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/costume-qc.json)。原目录 494 件，有图 484 件。筛选 `F`、`U` 后将配饰单独统计 | 238 | 924 |
| 配饰 | 同一服装目录的 `AC` 类 | 43 | 170 |
| 场景 | [scenes](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/scenes.json)、[scene-qc](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/scene-qc.json)。68 项设计中 4 项无合格机位 | 64 | 168 |
| 光线 | [lights](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/lights.json)、[light-qc](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/light-qc.json) | 50 | 108 |
| 道具 | [props](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/props.json)、[prop-qc](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/prop-qc.json) | 32 | 114 |
| 家具 | [furniture](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/furniture.json)、[furniture-qc](https://github.com/wquguru/shisei/blob/4ad9e43c96dafbeec74b453a58b83e3708aa617d/data/furniture-qc.json) | 41 | 163 |
| **合计** | **11,602,494 字节，逐文件内容哈希互异** | **564** | **2,061** |

### 最终收录 564 组、2,015 个视角

逐组比对线稿时发现，某些角度单看合格，切换机位后手脚位置或承重关系却发生明显变化。复核剔除了 46 张冲突视图，保留全部 96 组动作，其中全身 250 张、上半身 118 张。其余类别数量保持不变。

- **主图卡增加 398 张**，包括 238 套服装、96 组动作和 64 个场景。
- **布景与配饰参考增加 166 组**，包括 50 种光线、32 件道具、41 件家具和 43 件配饰。
- [逐图映射清单](../licenses/Shisei.json)按 FrameCue 编号记录机位、源路径和 Git blob ID。每组第一项用于图库封面。2,015 份源图共 11,307,830 字节，图集重新编码后体积会变化。

如需复核图集，准备清单中 `revision` 对应的 Shisei 本地目录，并安装项目要求的 Node.js 和带 `magick` 命令的 ImageMagick。在 FrameCue 根目录运行 `node art/reference-atlas.mjs /path/to/shisei`。[本地重建脚本](../art/reference-atlas.mjs)只读取清单中的路径，逐张核验 Git blob ID，然后重建 `assets/ref-*.webp` 和 `art/angles.json`。该步骤会覆盖本地生成文件。

例如摄影棚的白纱帘能支持伸手掀帘，只看到玻璃窗时不应推断有可拉的窗帘。篮球场有场线和篮板，现有网球动作需要单独的网球场标签。场景标题、实物支点和可替换灯光分别记录，便于让用户预览并检查搭配。
