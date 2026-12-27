# 居家与透光礼服

L01–L08 为八套居家服，L09–L16 为八套配有固定衬里或不透主裙的礼服。所有平铺插画均由原创路径构成，无人体、品牌标识或外部图片。网眼、光泽和垂褶为示意。近景和更换面料的剪裁描述分别存放，鞋袜只在相应的全身搭配中指定。

将 `lounge.py` 放在共享绘图模块 `art/wardrobe/build.py` 同一目录，运行 `python3 lounge.py`，或使用 `--base` 指定该模块的路径。需要 Python 3.10 及以上版本和 Inkscape 1.2 及以上版本。可加 `--preview` 跳过大图渲染。

- `lounge.png` 八列两行，每格 360 × 480 像素。另含 SVG 原稿和 `lounge-preview.png` 小图。
- `lounge-cards.json` 是图卡数组，`lounge-looks.json` 是引用现有动作和场景的搭配数组。使用搭配数组时应与相应图卡一起加载。

Original drawings, generator and bilingual descriptions intended for release with FrameCue under the Unlicense.
