# 参与 FrameCue

## 提交前

使用 Node.js 22.14 或更高版本。需要 Python 3.10+ 才能运行可选浏览器测试。请使用独立分支和小范围提交，避免包含参考照、个人方案或模型缓存。

```sh
npm ci
npm run format
npm run check
npm run build:offline
```

`npm run check` 包含 TypeScript 类型检查、Node 测试和 Web 构建。浏览器测试需另行运行。安装与测试示例如下。

```sh
python3 -m venv .venv
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install chromium
npm start
```

保持服务运行，在项目根目录另开终端。

```sh
.venv/bin/python tests/browser.py
.venv/bin/python tests/browser.py --offline FrameCue.html
```

已有本机 Chromium 时可加 `--chromium /path/to/chromium`。测试使用全新临时上下文，验证移动端、锁定、比较、复制、方案往返、骨架导出及静物和人体识别。`--screenshots .test/screens` 会保存界面截图。`--skip-models` 仅用于快速检查 UI。请不要对有私人图卡的站点运行公开截图流程。

## 代码导航

| 文件 | 负责内容 |
| --- | --- |
| `src/catalog.ts` 和 `src/tags.ts` | 稳定的选项编号、中英文描述与短标签 |
| `src/engine.ts` | 从选项编排提示词、锁、组合检查、方案校验 |
| `src/drawing.ts` 和 `src/skeleton.ts` | 插画几何、关节顺序、导出坐标 |
| `src/vision.ts` | 加载本地模型，按需执行推理，空闲后释放 |
| `src/observations.ts` 和 `src/interpret.ts` | 可见性、方向、颜色、候选物品、姿势映射 |
| `src/app.ts`、`src/studio.ts`、`src/dialogs.ts`、`src/scan.ts` | 页面状态、交互与视图 |
| `src/packs.ts` | 受限的 ZIP 与 JSON 图卡格式 |
| `tools/` | 模型校验、打包与静态服务 |

## 修改要求

- 选项索引会进入用户保存的方案。新增项目请追加到末尾，并补齐图形、语言、标签和测试。调整现有顺序时必须设计版本迁移。
- 动作的左右按看图者确定，骨架的左右按人物身体确定。新姿势至少检查全身、近景、9∶16 和横幅。
- 保持图像推理在浏览器内完成。处理置信度和遮挡时保留人工核对入口。导入文本一律作为数据转义，禁止执行图卡里的代码。
- 新模型应写明作者、许可、版本、下载位置与校验值，同步更新 `NOTICE.md`。新增资产先确认有权公开分发。
- 如果提交涉及布局，请附上桌面与窄屏的界面截图，并在说明中列出实际运行的测试范围。
