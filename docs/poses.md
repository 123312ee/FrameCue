# 动作、机位与控制图

动作列表的「套用」可选全身、头部、躯干、左右臂和左右腿。选择「自选多个部位」时先勾选部位再点姿势。所有左右都按人物自身方向理解。手势单独选择。脚踝锁定后请先解锁再换腿部动作。

点「调动作」在 3D 视图拖动关节。末端控制位置，肘膝决定弯曲方向。接近关节限位时模型会约束幅度。按需调整镜头，查看骨架和深度图，再从提示词旁的下载按钮导出。

| 用途 | 整套 ZIP 中的文件 |
| --- | --- |
| 继续编辑所有搭配和镜头 | `FrameCue.json` |
| 把精确关节应用到另一套搭配 | `gesture.json` |
| 传递二维关节或导入控制工具 | `openpose.json` 与 `pose.png` |
| 体积和遮挡 | `depth.png` |
| 保留配色、位置和人物占比 | `composition.png` 与 `actor.png` |

导入时选「导入 → 动作 JSON」。OpenPose 文件只提供投影点，不能唯一确定手脚前后和身体旋转。原生动作 JSON 保留了可编辑信息，重用时更准确。

## 读取 COCO-18 身体点

JSON 的 `version` 为 1.3。`canvas_width` 和 `canvas_height` 给出画布尺寸。`people[0].pose_keypoints_2d` 包含 54 个数，从下标 `3 * 编号` 开始取三个值，依次是像素坐标 `x`、`y` 和可见度 `v`。原点在左上，横轴向右、纵轴向下。表中左右按人体自身区分，创作台的动作文字按观看者所见的画面左右描述。

| 编号 | 部位 | 编号 | 部位 |
| --- | --- | --- | --- |
| 0 | 鼻 | 9 | 右膝 |
| 1 | 颈部（双肩中点） | 10 | 右脚踝 |
| 2 | 右肩 | 11 | 左髋 |
| 3 | 右肘 | 12 | 左膝 |
| 4 | 右腕 | 13 | 左脚踝 |
| 5 | 左肩 | 14 | 右眼 |
| 6 | 左肘 | 15 | 左眼 |
| 7 | 左腕 | 16 | 右耳 |
| 8 | 右髋 | 17 | 左耳 |

照片路径从 MediaPipe 的 33 个点中选取并重排身体点，另算双肩中点作为颈部，取两肩中较低的可见度。归一化坐标超出 `[0, 1]` 或 `v < 0.55` 的点写成 `[0, 0, 0]`。有效坐标分别乘以宽度减一、高度减一，保留至多两位小数，可见度上限为 1，保留至多三位小数。边缘的点可以有 `x = 0` 或 `y = 0`，应读第三项判断是否有效。

### 验证两个手腕

在项目根目录把下段代码保存为 `check-pose.mjs`，用 `node --experimental-strip-types check-pose.mjs` 运行。它检查[导出函数](../src/skeleton.ts)是否保留画面中央的右腕、跳过画外左腕，并确保兼容转换不改动原始值。

```js
import assert from 'node:assert/strict'
import { poseDocument } from './src/skeleton.ts'

const points = Array.from({ length: 18 }, () => ({ x: 0, y: 0, v: 0 }))
points[4] = { x: 0.5, y: 0.5, v: 0.9 }
points[7] = { x: 1.1, y: 0.5, v: 1 }
const original = poseDocument(points, 769, 1025)
const point = (doc, i) => doc.people[0].pose_keypoints_2d.slice(3 * i, 3 * i + 3)

assert.deepEqual(point(original, 4), [384, 512, 0.9])
assert.deepEqual(point(original, 7), [0, 0, 0])
```

## 导入其他工具前

检查手腕、膝盖、脚踝和裁切。确认目标工具接受 COCO-18、像素坐标和对应画幅。BODY_25、COCO-17 和归一化数据需要转换。二维检测在遮挡或侧身时可能推错深度，建议对照 3D 视图手动修正。
