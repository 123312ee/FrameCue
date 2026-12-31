# FrameCue 2.1 的工作台

## 交互和状态

入口由 `src/app.ts` 连接四个选择区、预览与提示词。人物、穿搭、动作和场景共用 `shelf.ts` 搜索、分页和收藏逻辑。`workspace.ts` 管理当前搭配、镜头、撤销与重做。日常和成人专区各使用自己的 Studio 实例、收藏、保存列表和历史。默认只自动保存日常草稿。

`mixes.ts` 处理单件锁、连身衣冲突和分部位套用。一次选择多个部位时先处理躯干，再把手臂投影到目标肩部坐标系，求解新的关节。身材变化时重新计算骨架。肢体长度受骨架约束，角度和支撑仍需视觉检查。

`stage.ts` 用当前方案和镜头构造同一帧。可见区域与控制图由相同机位计算。`direction.ts` 构建中文、英文和 SD 标签，手动稿只在对应语言中覆盖自动文字。`local.ts` 负责本机服务和生成结果，不会把凭据写进方案。`token-plan.ts` 只生成供其他工具使用的文字和 JSON。

## 可编辑样片和试装

`stage.ts` 的 `exampleFor` 只负责成片严格匹配。`sample-view.ts` 的 `compositionView` 和 `stage.ts` 的 `inheritedLens` 把隐含镜头与文字修改分开。局部套用沿用之前的画幅和机位，完整回望模板通过 `template-turn.ts` 写入可保存的动作与机位。`catalogueShot` 可追溯原始配方。更新文字不能自动授予旧种子或图片的匹配资格。

`editing-view.ts` 根据选中时的引用和时间生成原参考标签。`result-layer.ts` 通过工作区对象隔离明确选中的结果。`visible-shots.ts` 只在条目进入视口时渲染，一次处理一项。模板缓存最多 48 张，试装计划最多 18 张。分区、版本、人物、衣物、动作、场景、镜头或绑定图片变化会隔离缓存或触发失效。

`fitting-plan.ts` 列举 18 个可试方案。`fitting-room.ts` 管理装卸、取消和回退。`fitting-asset.ts` 在 WebGL 分配前验证依赖、资源上限、蒙皮和关节，`fitting-adapter.ts` 在需要时初始化随包附带的 Three.js 与 GLTFLoader。`fitting-rig.ts` 复用现有骨架和相机投影。`fitting-detail.ts` 的衣物细节只用于显示，不能改写生成输入。模型规范与开发验收见[试装与摄影指南](fitting-room.md)。

## 体量核对

和 `31d9207` 比较，统计 `src`、`desktop`、`renderer`、`tools`、`art` 中的源代码，包括样式、模板、命令、构建与素材生成脚本。按 Git 文件的换行符计数，两个版本使用同一范围。排除素材清单 JSON、依赖、权重、图片、测试和说明。下方命令会直接读取两个提交，不需要切换分支。

```sh
python - <<'PY'
from pathlib import Path
from subprocess import check_output
for rev in ['31d9207', 'HEAD']:
    names = check_output(['git', 'ls-tree', '-r', '--name-only', rev,
                          'src', 'desktop', 'renderer', 'tools', 'art'], text=True)
    items = [check_output(['git', 'show', rev + ':' + p]) for p in names.splitlines()
             if Path(p).suffix in {'.ts','.js','.mjs','.css','.html','.py','.cmd','.ps1'}]
    print(rev, len(items), sum(x.count(b'\n') for x in items), sum(map(len, items)))
PY
```

原版共 78,285 行，其中前端 69,886 行。减少的部分包括旧面板、重复预览路径和移出源码的静态表。衣物、人物、动作、手势、光线与地点清单改由 `art` 下的 JSON 管理。数据依然随应用打包。行数、压缩体积和浏览器运行内存是不同指标。

## 兼容与取舍

- 旧收藏、已存方案和衣橱读取通过显式导入完成。旧版本的专用对比页、CPU 试拍队列、单独的提示词工坊已退出主界面。仍需要旧界面时用 2.0 入口。
- 仅对匹配的预设显示原始样片。替换衣物、移动关节或换机位后使用 3D 构图。骨架图、深度图和构图都能单独导出。
- 参考图首先在浏览器分析。无法创建 WebGL 上下文时保留配色和手工记录，明确报告没有识别的内容。用户明确选择语言模型描述后才把缩小后的图片交给本机服务。
- 浏览器存储无法提供账号隔离或加密。独立入口只降低误入与误混搭的概率，重要记录请另外备份。
- 浏览器脚本验证日常工作流、升级恢复、分区和离线运行。实际模型以本地 CPU 试验验证。8 GB 显存是目标配置，性能和稳定性需要在目标 Windows 电脑上实测。
