# FrameCue 镜语

**把人物、物品、动作和场景组合成可以直接复制的生图提示词。** 在浏览器里选款、看构图，也可以从一张参考照片开始。图像分析在设备上完成，无需账号和 API 密钥。

[下载离线版 ZIP](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.0.0/FrameCue-offline.zip) · [下载静态网站](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.0.0/FrameCue-web.zip) · [版本记录](https://github.com/123312ee/FrameCue/releases) · [创建图卡包](docs/packs.md) · [提示词示例](docs/prompts.md) · [参与开发](CONTRIBUTING.md) · [English](#english)

![FrameCue 桌面创作台，左侧挑人物，中间看样片，右侧复制提示词](docs/studio.png)

## 第一次试用

1. 下载上方离线版（压缩后约 37 MB），解压后用近期版本的桌面浏览器打开 `FrameCue.html`。想试试扩展素材，可直接导入[示例图卡包](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.0.0/FrameCue-examples.zip)。手机用户建议使用托管的网页版本。
2. 在预览下方选「窗边咖啡」。点「动作」尝试双手捧杯，观察人物、手和杯子的位置。
3. 在「场景」切到街角花店，进入「画面」选全身。选择改变后会出现构图示意。打开三分线可以检查裁切，点「查看图卡」可核对四项原始参考。
4. 点击「加入对比」固定当前组合。锁住满意的选项，点「随机搭配」，再点「对比方案」。
5. 选中文、英文或 SD 标签，复制正向词。箭头菜单可复制负面词、下载文本或导出姿势。

生成的文字可以粘贴到你选择的生图工具。画幅、参考图权重和姿势控制需要在目标工具中设置。FrameCue 既不调用生图服务，也不收取生成费用。

## 看清楚选了什么

| 功能 | 可调整的内容 |
| --- | --- |
| 外形 | 6 套人物样式，脸部特征与发型可独立选择，另有表情、体态、自定义人物描述 |
| 穿搭 | 6 套服装，7 种道具，可切换为空手。选择杯子或球拍时自动搭配手势 |
| 动作 | 24 种站姿、坐姿与动态，头部、躯干、画面左臂、画面右臂、腿部与道具可分别调整 |
| 场景 | 海滨、咖啡馆、雨巷、球场、花店与庭院，搭配 6 种光线 |
| 画面 | 5 种画幅、4 种景别、3 种机位、6 种风格，可叠加三分线 |
| 方案 | 撤销重做、锁定、并排比较、本机保存、导入导出 JSON、ZIP 图卡扩展与整组搭配 |

**样片**是提前生成的风格示例。**构图**把参数化服装插画放进所选场景，可预估轮廓、人物占比与姿势。它只近似表现视角、材质与光线。导入图卡时，细节以原图和图卡文字为准。最终画面由使用的生图模型、采样设置和参考条件决定。

![将捧杯坐姿安排在街角花店，左侧可单独调整手臂、躯干与下肢](docs/motion.png)

## 从照片提取提示词

在「图像解析」里选择、拖入或粘贴图片。也可以点桌面静物示例，先试试不含人物的画面。

- 物品检测支持 COCO 的 80 个常见类别。可手动改成「白色搪瓷杯」等更具体的描述。低于 50% 的候选默认不勾选。
- 人体与手部关键点用于估计可见姿势。多人画面可选择主体。手靠近某件物品不能证明手已握住它，请结合图片核对。未识别到人体时，提示词不会自动添加默认模特。
- 可以复制图片描述，或把可见姿势估计带到创作台。姿势转换会映射到最接近的预设选项。可编辑的图片描述与几何估计分开保存，修改文字不会重新定位关节。
- 导出的黑底骨架 PNG 和关键点 JSON 使用 [COCO-18 顺序](docs/poses.md)。可从创作台或参考图导出。目标工具需要支持相同格式。

![本地检测网球拍、人物和身体关键点](docs/analysis.png)

## 从源码运行

需要 Node.js 22.14 或更高版本，推荐 Node.js 24。首次安装与构建需要联网获取 npm 依赖和 Google 的三个公开模型文件。下载时按固定 SHA-256 校验。

```sh
git clone https://github.com/123312ee/FrameCue.git
cd FrameCue
npm ci
npm run dev
```

访问 [http://127.0.0.1:3000](http://127.0.0.1:3000)。开发命令先构建再启动静态服务。改代码后，在另一个终端运行 `npm run build` 并刷新。

| 命令 | 用途 |
| --- | --- |
| `npm run setup` | 仅准备模型缓存，位置在 `.cache/models/` |
| `npm run check` | 类型检查、单元测试和标准构建 |
| `npm run build` | 生成可独立托管的 `dist/`，支持部署在子目录 |
| `npm run build:offline` | 另生成包含代码、许可证、模型与样片的单文件 `FrameCue.html` |
| `npm start -- --host 127.0.0.1 --port 3100` | 在指定端口服务已构建的站点 |

缓存完整后，设置 `FRAMECUE_OFFLINE=1` 可以禁止构建脚本下载缺失模型。自动化浏览器测试、隐私边界与目录说明见 [贡献指南](CONTRIBUTING.md)。

## 数据和许可

- 标准网页只向所在站点请求脚本、样片、WASM 和模型。导入图片和图卡 ZIP 在当前页面处理，关闭页面后释放。导出文件由用户自行保管。没有遥测、外部字体或第三方推理接口。
- 方案保存在当前来源的 `localStorage`。换设备、换域名、隐私模式或清理浏览器数据都可能影响读取。导出 JSON 可保留配置与自定义文本，照片需另存。分享前请检查文字中的个人信息。
- 请只提交有权分享的内容。不要把个人图卡、未公开照片或密钥放进 `assets/` 或公开站点。自托管时，静态服务不提供登录功能。
- 项目遵循仓库的 [Unlicense](LICENSE)。五个原创 AI 示例图文件均为虚构人物或场景。第三方模型、运行库与图标保留各自许可，详见 [NOTICE.md](NOTICE.md)。

## English

FrameCue is a browser-based visual prompt editor for image creators. Pick a character, outfit, pose and scene, inspect an illustrated composition, or extract candidate objects and body landmarks from a reference photo. Export Chinese or English prompts, short SD tags, a pose PNG or COCO-18 JSON. Controls are in Simplified Chinese. Imported text is preserved verbatim.

Download and unzip the [offline package](https://raw.githubusercontent.com/123312ee/FrameCue/refs/tags/downloads-v1.0.0/FrameCue-offline.zip) and open `FrameCue.html` in a modern browser, or use Node.js 22.14+ and run `npm ci` followed by `npm run dev`. The first build downloads checksum-pinned models. Inference runs locally with MediaPipe. This tool produces prompts and pose guides. Connect your own image generation workflow separately.
