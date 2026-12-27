# Evening · V01–V32

32 套原创成年女装，实色面料或完整内衬。未使用第三方服装图片、商标、字体或网络资源。每行依次为细带与缎面、交叠深领、短裤与短裙、单肩与露肩。图中没有人物、鞋或袜。图示展示选款差异，非裁衣纸样。

脚本会读取同目录的共享绘图模块 `build.py` 和款式表 `evening-looks.txt`。需要 Python 3.10+、Inkscape 1.2+。执行 `python3 evening.py`，生成独立的 `evening-cards.json`、`evening.svg`、`evening.png` 和 `evening-preview.png`。加 `--preview` 会跳过最大 PNG 的渲染。

`evening.png` 为 2880 × 1920，八列四行，每格 360 × 480 像素。卡片数组中的 `lower` 为裙或裤的主色。`hosiery` 为造型建议，短裤、短裙和可见部分小腿的裙长推荐搭袜，长裤、落地裙和长款斜裁裙默认关闭，仍可自由搭配。领型、袖型只映射到最接近的内置值。

Original illustrations and descriptions intended for release with FrameCue under the Unlicense.
