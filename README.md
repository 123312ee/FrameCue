# FrameCue · 海边开衫 #001 的 3D 制作素材

这套素材供制作同一位成年角色的换装与转身预览。原始网格需要按人物比例拟合、调整衣物轮廓和遮挡、重绑关节及制作贴图，再导出试装 GLB。工作台只加载符合 #001 规范的自含 GLB。素材目录本身不能直接导入试装窗口。

## 文件与用途

| 路径 | 内容 |
|---|---|
| [pipeline/srcfiles](pipeline/srcfiles) | 56 份角色基准资料。包含 hm08、成年女性形态、骨架和权重、眼球与眼睑、局部形变、肤质和配套测试资源。 |
| [wardrobe](wardrobe) | 77 项资源，包含 75 套 MHCLO 绑定、眼球材质组及肤质组。衣裤、鞋和皮带 28 项，发型 10 项，眉毛 26 项，睫毛 9 项，眼球 2 项。 |
| [headresearch/morph](headresearch/morph) | 77 个可选面部形变来自 MPFB。这些形变与基础目录存在少量相同目标，调整时只应用一次。 |
| [raw](raw) | 棕色眼球贴图、27 张布料与皮革表面贴图及一份摄影棚 HDRI。 |
| [files.json](files.json) | 按文件记录来源、上游作者、许可、字节数、SHA-256 及处理说明。 |
| [CREDITS.md](CREDITS.md) | 逐件署名和许可说明。复制或改作时随项目保留相关署名及修改说明。 |

全包 581 个素材文件，按内容哈希计 528 份不同数据。两个上游工具会按不同相对路径查找个别相同的资源。数量包含网格、绑定、材质定义、贴图与缩略图，并不表示有 581 套可直接换装的衣服。部分服装版型源自男装，适配成年女性角色时需单独改版。目录内没有私人照片或账户凭据。

## 在本机校验

使用 Python 3.10 或更新版本，从本目录运行下列命令。头三项只读取本地文件，使用 Python 标准库。后两项需要 NumPy。

```sh
python -B audit_kit.py
python -B pipeline/fetch_human.py --verify
python -B wardrobe/get_wardrobe.py --verify
python -B pipeline/test_fc_human.py
python -B pipeline/test_wardrobe.py
```

几何测试在同一成人体基准下检查网格、UV、权重和关节编号。通过这些检查仍需要目测衣物穿插、手与口袋接触、发丝和眼睑效果。部分原始 MHMAT 文件引用 MakeHuman 自带的着色器，转入其他引擎时需要独立配置材质。

## 按需补文件

只有手动运行下方下载命令时才联网。已有文件与清单不一致时脚本会报错，保留本地修改。上游更新归档后旧清单可能无法直接补取，可使用同一版本的本目录副本恢复。

```sh
python -B pipeline/fetch_human.py
python -B wardrobe/get_wardrobe.py --all
python -B audit_kit.py --fetch-extra
```

仅补一件衣服时，可先运行 `python -B wardrobe/get_wardrobe.py --list`，再使用 `python -B wardrobe/get_wardrobe.py mindfront_cardigan_long_open_front`。运行全量校验可检查其余缺项。基础体与衣物分别使用 [human-sources.json](pipeline/human-sources.json) 和 [wardrobe.lock.json](wardrobe/wardrobe.lock.json)。辅助材质与形变由 `audit_kit.py --fetch-extra` 按清单补取。

角色来自 MakeHuman 成年预设。未采用真人扫描或人物照片作为脸部贴图。副本按各自原始许可提供，项目脚本的许可不会替代素材许可。

项目原创脚本采用 [Unlicense](LICENSE)。素材各自的许可及作者见 [CREDITS.md](CREDITS.md)。[工作台源码与下载](https://github.com/123312ee/FrameCue/tree/feature/fitting-room) · [完整制作素材 ZIP](https://codeload.github.com/123312ee/FrameCue/zip/refs/heads/assets/coast-001)
