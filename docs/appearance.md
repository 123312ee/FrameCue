# FrameCue 清透工作台

清透是同一套工作台的可选外观。切换时保留当前搭配、锁定项、未提交的想法和撤销记录。标准构建在没有偏好设置时仍以经典界面启动。

![清透工作台浅色模式，使用内置的海风拂面样片](appearance-light.png)

## 试用

在此分支运行 `npm ci`、`npm run setup` 和 `npm run dev`。在同一个浏览器标签页访问 [清透版](http://127.0.0.1:3000/?ui=glass) 或 [经典版](http://127.0.0.1:3000/?ui=classic)。页面右上角有切换按钮。窄屏请打开「工作台设置 → 界面风格」。

- **看图**　在画面下方点样片栏旁的收合按钮，再点一次恢复。标题会区分参考样片、实时构图和搭配板。改款后以当前构图和提示词为准。
- **改稿**　点「人物」「服饰」「动作」「环境」或「镜头」回到对应选项。点右侧箭头可折叠段落，复制和下载仍包含完整正文。
- **找工具**　从编辑框移开焦点，按 `Ctrl + K`，macOS 用 `⌘ K`。试试「换鞋」「调手势」「参考图反推」或「ComfyUI」。用上下键选择，回车打开，按 Esc 关闭。搜索只匹配本地工具名和别名。每个结果都先打开对应界面。
- **调整外观**　两种界面分别记住浅色或深色设置和面板宽度。桌面宽度达到 1200 像素可拖动设置中的两个滑块。

![深色模式下收起样片栏的桌面工作台](appearance-dark.png)

## 怎么判断预览是否变大

默认三栏宽度、浏览器缩放 100%、同一个 3∶4 样片，测量画面元素的边界。下表单位为 CSS 像素，展示值四舍五入。面积变化用取整前的宽高计算，基准是经典界面。其他画幅会受可用宽度限制。

| 窗口 | 经典 | 清透 | 清透收起样片栏 |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 373 × 498 | 412 × 550（+22%） | 460 × 614（+52%） |
| 390 × 844 | 260 × 346 | 260 × 346 | 303 × 404（+36%） |

预览面积只影响浏览器显示。导出分辨率、模型、工作流参数和图卡内容沿用原配置。

## 用于前端迭代的提示词

> 以 FrameCue 的创作流程为中心，借鉴 macOS 照片编辑工具的布局。保持左侧选款、中央看图、右侧校对的操作顺序，让当前作品成为视觉中心。采用中文系统字体、清晰的灰阶、少量蓝色选中态和一致的圆角。只在浮动工具栏等控制层使用半透明材质，保证正文可读、图像与材质色样颜色准确。给高频工具提供可搜索的键盘入口。保留经典界面和随时切回的能力。用相同样片对照不同屏幕的可视面积，实际验证换装、关节调整、分段改稿、出图准备、撤销和导出。照顾键盘用户、深浅色、减少动态效果、高对比度和窄屏。

设计时参考社区项目 [Apple Design Skill](https://github.com/chaos-xxl/apple-design-skill) 的字阶与间距方法、[Apple Style Design](https://github.com/rik-python/apple-style-design) 的编辑器示例，以及 Apple 的 [macOS 界面指南](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos) 和 [材质指南](https://developer.apple.com/design/human-interface-guidelines/materials)。FrameCue 独立实现这些交互，使用系统自带字体和原有 Lucide 图标。构建过程无需下载这些设计项目。

## Windows 2.0 并行试用

已经安装 FrameCue 2.0 的用户可以从本分支的干净构建生成一个增量包。打包程序仅收录清透界面、独立启动脚本和使用说明。

```sh
npm run build
python desktop/build-portable.py --appearance-only FrameCue-Glass.zip
```

若原来的安装已包含 `service/collection/manifest.json`，可在打包时添加 `--collection`。这个参数只打开本机的素材读取开关。压缩包不会包含该文件或个人图片。输出路径必须是新文件。

关闭旧进程后解压到含 `Full.cmd` 的安装目录。双击 `Glass-Start.cmd` 只体验界面，`Glass.cmd` 沿用完整版服务，`Glass-Low-VRAM.cmd` 沿用低显存配置。只需启动一个入口。启动窗口按 `Ctrl + C` 结束服务。原有入口仍可直接使用。两个界面使用相同的本地来源和方案存储，建议先另存重要方案。

## 开发验证

```sh
npm run check
npm run format:check
npm start
```

另开终端，用安装了 Playwright 的 Python 运行以下脚本。请按本机环境替换 Chromium 路径。

```sh
python tests/appearance-browser.py --chromium /usr/bin/chromium
python tests/first-visit.py --url "http://127.0.0.1:3000/?ui=glass" --chromium /usr/bin/chromium
python tests/desk-browser.py --url "http://127.0.0.1:3000/?ui=glass" --chromium /usr/bin/chromium
```

`?ui=` 指定本次访问的外观，优先于浏览器偏好和页面默认值。只打开带参数的链接不会写入外观偏好。点击切换后会更新已有的有效参数，并保留其他参数和图册链接。主题、分栏、样片栏与段落的显示状态都不写入方案数据。
