# FrameCue 的设计取舍与验收

这份对照回答三个问题。换掉一项搭配后，怎样找回同一组候选？修改提示词后，怎样保留原稿？从照片提取动作时，哪些判断需要人来确认？

下表依据八个 GitHub 原仓库的固定提交做静态审阅。项目名链接到所查源码，许可链接到同一提交。这里借鉴交互和数据组织思路，没有引入这些项目的实现、词库或模型。表中许可仅指所查仓库的代码。FrameCue 实际分发的依赖和素材见 [NOTICE](../NOTICE.md) 与[实景来源](../licenses/Scenes.md)。

## 搭配与提示词

| 原项目与代码许可 | 核对到的做法 | FrameCue 如何取舍 |
| --- | --- | --- |
| [adieyal/dynamicprompts](https://github.com/adieyal/dynamicprompts/blob/2750abb9c3905ddc6e9096e462fd2a34533486c1/src/dynamicprompts/generators/combinatorial.py#L46-L81) · [MIT](https://github.com/adieyal/dynamicprompts/blob/2750abb9c3905ddc6e9096e462fd2a34533486c1/LICENSE#L1-L5) | 按种子和序号取得组合，可限制返回数量。[候选权重](https://github.com/adieyal/dynamicprompts/blob/2750abb9c3905ddc6e9096e462fd2a34533486c1/docs/SYNTAX.md#L66-L76)影响被抽中的频率。 | [搭配生成器](../src/mix.ts)用编号打乱有限的图卡或整套搭配，跳过冲突与重复项，分页展示。省去模板语法。搭配编号只控制候选顺序。图像模型的随机种子需在生图工具中另设。 |
| [Physton/sd-webui-prompt-all-in-one](https://github.com/Physton/sd-webui-prompt-all-in-one/blob/266fdaf67c5c5c09eed5cb9aae84d2897ca42190/src/src/utils/promptTags/util/tag-weight.ts#L504-L534) · [MIT](https://github.com/Physton/sd-webui-prompt-all-in-one/blob/266fdaf67c5c5c09eed5cb9aae84d2897ca42190/LICENSE#L1-L5) | 支持[停用和调整标签权重](https://github.com/Physton/sd-webui-prompt-all-in-one/blob/266fdaf67c5c5c09eed5cb9aae84d2897ca42190/README.MD#L80-L83)，权重回到 1 时可去掉权重写法。 | [标签编辑](../src/controls.ts)提供开关与加减权重。保留括号内的逗号和转义逗号，不尝试解析所有模型专用语法。 |
| [DominikDoom/a1111-sd-webui-tagcomplete](https://github.com/DominikDoom/a1111-sd-webui-tagcomplete/blob/2706e306f65fb1d3f4a150e6eb57b874ab8ee240/javascript/tagAutocomplete.js#L749-L769) · [MIT](https://github.com/DominikDoom/a1111-sd-webui-tagcomplete/blob/2706e306f65fb1d3f4a150e6eb57b874ab8ee240/LICENSE#L1-L5) | 用别名和译名检索，并[标记已用标签](https://github.com/DominikDoom/a1111-sd-webui-tagcomplete/blob/2706e306f65fb1d3f4a150e6eb57b874ab8ee240/javascript/tagAutocomplete.js#L895-L905)。 | [图卡检索](../src/library.ts)使用本地别名。SD 编辑时标记重复项，由使用者决定是否移除，不附带第三方大词库。 |
| [tangramor/sd-prompt-builder](https://github.com/tangramor/sd-prompt-builder/blob/99ed1015646fe7e592b585f3212fd5eaea0d555e/src/cli/dupcheck.ts#L27-L62) · [AGPL-3.0](https://github.com/tangramor/sd-prompt-builder/blob/99ed1015646fe7e592b585f3212fd5eaea0d555e/LICENSE#L1-L5) | [支持中英文标签和导入](https://github.com/tangramor/sd-prompt-builder/blob/99ed1015646fe7e592b585f3212fd5eaea0d555e/README.md#L12-L34)，词库检查会统一大小写与下划线。 | 搜索时处理大小写和分隔符。[图卡包导入](../src/packs.ts)按精确编号检查重复，防止引用混淆。搜索用的简化写法不会覆盖图卡原文。 |
| [ComfyAssets/ComfyUI_PromptManager](https://github.com/ComfyAssets/ComfyUI_PromptManager/blob/0950fffb378bf02706b87d792116fbbc6608cfb3/database/library.py#L694-L713) · [MIT](https://github.com/ComfyAssets/ComfyUI_PromptManager/blob/0950fffb378bf02706b87d792116fbbc6608cfb3/LICENSE#L1-L5) | [按正向词归组实验](https://github.com/ComfyAssets/ComfyUI_PromptManager/blob/0950fffb378bf02706b87d792116fbbc6608cfb3/README.md#L50-L54)，导出时保留负面词变体和备注。 | [方案数据](../src/engine.ts)把手改稿的语言、正向词和负面词与参数一起保存。不同稿件可分开命名，无需存储生成图片或维护评分数据库。 |

### 如何验收

1. **重现一页候选**。锁定外形与穿搭，用「灵感 → 只换场景」生成一页。保持起始方案、锁定项、素材库、软件版本和页码一致，重新输入同一编号，核对候选顺序与锁定项。跨版本保留结果时请导出方案 JSON。
2. **保护标签边界**。在 SD 正向词中试用 `blue_sky, blue sky, (book, cup:1.2), red\, gold`。拆分后应有四项，第二项标为重复。停用第二项，把第一项的权重升到 1.1 再调回 1，确认括号内的词组、转义逗号和原有下划线仍保留。
3. **区分搜索与导入**。搜 `sc01` 应找到「旧书店长廊」。在[图卡包](packs.md)里给两条记录填入完全相同的 `code`，导入应被拒绝。
4. **保留手改稿**。在英文模式改写正向词与负面词，选择「另存手改稿」。导出并重新导入后核对两段原文。切换到中文时使用中文自动稿。更换参数后，再从「我的方案」打开已保存的英文稿。

## 图像解析与骨架

| 原项目与代码许可 | 核对到的做法 | FrameCue 如何取舍 |
| --- | --- | --- |
| [pharmapsychotic/clip-interrogator](https://github.com/pharmapsychotic/clip-interrogator/blob/bc07ce62c179d3aab3053a623d96a071101d11cb/clip_interrogator/clip_interrogator.py#L205-L255) · [MIT](https://github.com/pharmapsychotic/clip-interrogator/blob/bc07ce62c179d3aab3053a623d96a071101d11cb/LICENSE) | 从基础描述出发，把不同组的候选词加入描述，再比较整句与图像的相似度。 | [图片解析](../src/scan.ts)将物品框、动作估计、待确认道具和可编辑描述分开。用腕部距离筛选候选，不用文字相似度判断谁握着物品，也不自动加画家或流行词。 |
| [huchenlei/sd-webui-openpose-editor](https://github.com/huchenlei/sd-webui-openpose-editor/blob/0026f453f9ac9b7dec64129d2f2b83b04030c645/src/App.vue#L805-L831) · [MIT](https://github.com/huchenlei/sd-webui-openpose-editor/blob/0026f453f9ac9b7dec64129d2f2b83b04030c645/LICENSE) | 分人读取关节，区分像素与归一化坐标。所查版本的[显示条件](https://github.com/huchenlei/sd-webui-openpose-editor/blob/0026f453f9ac9b7dec64129d2f2b83b04030c645/src/Openpose.ts#L228-L242)要求置信值等于 1 且坐标大于 0。 | [骨架导出](../src/skeleton.ts)以所选人物为单位。保留照片的可见度，另提供 0 / 1 副本。副本只改变可见标记，无法消除第三方编辑器的边界限制。 |
| [fkunn1326/openpose-editor](https://github.com/fkunn1326/openpose-editor/blob/c935771507f57201e26f4ed507aa47f3812ca491/javascript/main.js#L367-L385) · [MIT](https://github.com/fkunn1326/openpose-editor/blob/c935771507f57201e26f4ed507aa47f3812ca491/LICENSE) | 变换关节后刷新连线并记录撤销。[读取人物](https://github.com/fkunn1326/openpose-editor/blob/c935771507f57201e26f4ed507aa47f3812ca491/javascript/main.js#L471-L491)时有[按画布大小和置信度换算坐标、补点](https://github.com/fkunn1326/openpose-editor/blob/c935771507f57201e26f4ed507aa47f3812ca491/javascript/main.js#L147-L197)的逻辑。 | 构图和导出沿用[同一套关节投影](../src/drawing.ts)。保留像素坐标，画外点置零，避免自行补出看不见的关节。没有引入完整骨架编辑器。 |

### 如何验收

- **切换人物**。一人双腕靠近杯子，另一人远离杯子。把杯子改名为「白色搪瓷杯」，分别套用两人的姿势。第一人的道具应保留名称，第二人不带杯。两人同样接近时应先确认归属。选择「只套用姿势，不带道具」后，不应留下模拟握持动作。
- **核对可见性**。只抬一侧膝盖时，不应写成双腿弯曲坐姿。脚踝出画时，下肢估计应提示信息不足。把「并膝正坐」改成半身，检查搭膝的手腕是否留在画内，并对照景别建议。
- **核对导出**。对同一张照片分别导出常规和兼容 JSON，每人应有 18 组身体点。可见度为 `0.9` 的点在兼容副本中应改为 `1`，坐标不变。未观测点仍为 `0,0,0`。导入其他工具前先对照[骨架格式](poses.md)，确认点序和单位。

开发者可在安装依赖后运行 `npm test`。其中[参考图测试](../tests/reference.test.mjs)覆盖图卡导入和点序，[多人测试](../tests/scan-review.test.mjs)用合成关节验证道具归属、改名、遮挡和手势。它们检验的是处理规则，照片上的识别准确率和其他编辑器的实际显示效果仍需分别验证。
