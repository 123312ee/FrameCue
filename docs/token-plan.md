# 用百炼 Token Plan 出一张图

在 FrameCue 顶部点「千问生图」，选好搭配、图像模型和尺寸，核对文字。点「复制指令」，把指令粘贴到自己使用的 Qwen Code 或 Codex 对话中。执行前核对模型和描述。把智能体生成的 PNG 存到设备，回到「千问生图 → 对照成图」导入图片。

整条流程无需安装 FrameCue 的扩散模型。**只持有中国大陆百炼 Token Plan 密钥时，优先选 Qwen Code。** 首次配置里，对话和图像均使用套餐端点。已有 Codex 的用户可选下方技能。

![工作台预览参考样片、画幅、模型和即将带给智能体的提示词](token-plan.png)

这张截图左侧是选款参考。FrameCue 在本机整理指令，不会调用百炼或读取环境变量。复制、导出和导入不消耗套餐。实际生成在智能体工具中完成。百炼的[使用规范](https://help.aliyun.com/zh/model-studio/token-plan-permissions-and-usage)允许订阅人在编程或智能体工具里交互使用，禁止将套餐密钥接进自定义应用后端或用作批处理。

## 开始前

- 本文针对中国大陆北京地域的[个人版](https://help.aliyun.com/zh/model-studio/token-plan-personal-overview)套餐。确认使用 Token Plan 专属密钥。普通百炼按量密钥、旧 Coding Plan 密钥和其他地区的服务未验证。
- 套餐执行消耗 Credits。对话和工具调用也可能占额度。按实际出图张数和[控制台的用量记录](https://help.aliyun.com/zh/model-studio/token-plan-usage-quota)核对。使用已有配置时，请另查当前对话模型的计费来源。
- 个人版输入和生成内容会用于模型优化。请只使用有权提交的内容。指令可能含手改稿、补充描述或从照片整理的文字。提交前删掉私人信息。原图、本机路径、方案名、整册图卡和本地模型参数都无需发送。
- 不要把密钥贴到网页、对话、命令参数或 Git 仓库里。默认变量名为 `QWEN_TOKEN_PLAN_API_KEY`。如果已设置 `QWEN_TOKEN_PLAN_APIKEY`，在 Qwen Code 的「首次配置 → 环境变量名」中选中这个名字再下载。Codex 技能自动识别两种写法。请只配置一个。在智能体运行环境的密钥管理中绑定，或用下面的临时输入方式。

## 方式一　Qwen Code

1. 使用支持 `image_gen` 的 [Qwen Code](https://qwenlm.github.io/qwen-code-docs/zh/users/features/image-generation/)。在已有的 Node.js 24 环境中可用 `npm install -g @qwen-code/qwen-code@0.32.0` 安装本次离线验证过的版本。
2. 打开「千问生图 → Qwen Code → 首次配置」。新用户点「下载首次配置」，将文件存为自己主目录下的 `.qwen/settings.json`。Windows 对应 `%USERPROFILE%\.qwen\settings.json`。也可以用配套包里的 `Qwen-Code/settings.json`。若你的变量名是 `QWEN_TOKEN_PLAN_APIKEY`，改用 `Qwen-Code/alias/settings.json`。
3. **已有设置时不要覆盖原文件。** 选「已有配置」，将导出的单个图像条目合并到现有 `modelProviders.openai` 数组，并更新顶层 `imageModel`。同一模型、相同地址只留一项。合并文件使用原来的聊天模型。若有普通按量渠道，请确认所选聊天服务的账户和费用。
4. 确保运行 Qwen Code 的进程能读到密钥变量，打开一个只放创作资料的空文件夹，在里面启动 `qwen`。运行 `/model --image`，选与工作台一致的图像模型和套餐地址。Web Shell 使用 Settings → Image Model。
5. 将指令粘贴到对话。核对本次仅使用 `image_gen`、所需尺寸及一张图，再同意执行。新图通常放在工作区 `.qwen/generated-images/` 下的会话文件夹。Web Shell 可在 Artifacts 中查看并下载。

首次配置包含以下地址。请逐项核对。图像模型选项不会替你修改另一应用的设置。

| 用途 | 模型 | 根地址 |
| --- | --- | --- |
| 对话 | `qwen3.8-flash` | `https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1` |
| 图像 | `qwen-image-3.0-pro`、`wan2.7-image`、`wan2.7-image-pro` | `https://token-plan.cn-beijing.maas.aliyuncs.com/api/v1` |

工具自行拼接图像服务路径。配置里的 `\u0000` 是 Qwen Code 0.32.0 用来区分同名模型地址的 JSON 转义，请保留。新用户配置关闭了把合成图片送回聊天模型复看的选项。已有设置或其他版本的行为可能不同。

### 只在本次终端使用密钥

已由系统密钥管理配置的用户直接运行 `qwen`。其余用户可选择下面一种方式。等终端显示输入提示后再输入密钥。请在自己信任的设备和没有不明扩展的工作区中操作。

Bash（例如 Linux、macOS 的 Bash 或 WSL）

```bash
(
  read -r -s -p "Token Plan Key " QWEN_TOKEN_PLAN_API_KEY
  printf '\n'
  export QWEN_TOKEN_PLAN_API_KEY
  qwen
)
```

Windows 的 PowerShell 7.1 或更新版本

```powershell
try {
  $env:QWEN_TOKEN_PLAN_API_KEY = Read-Host -Prompt 'Token Plan Key' -MaskInput
  qwen
} finally {
  Remove-Item Env:QWEN_TOKEN_PLAN_API_KEY -ErrorAction SilentlyContinue
}
```

这些命令只启动交互式智能体。只在输入提示处输入密钥，不把它写进命令历史。子进程可能继承环境变量，请核对智能体的工具权限，不授权与出图无关的操作。使用已经启动的桌面版或守护进程时，需要让实际运行工具的进程继承变量。

## 方式二　Codex

适用于有 Codex CLI 或 IDE 扩展、POSIX 命令行和 Python 3.10+ 的个人环境。Codex 对话遵循自己的账户和计费设置，图片请求使用 Token Plan。

1. 选择「千问生图 → Codex → 首次配置」，检查并下载技能 ZIP。将解压后的 `framecue-image` 完整文件夹放入 `~/.agents/skills/`，保留 `SKILL.md` 与 `agents/openai.yaml`。也可从配套包的 `Codex/` 或源码的 `integrations/` 取这份文件夹。参见 [Codex 技能安装说明](https://developers.openai.com/codex/skills/)。
2. 让自己的 Codex 会话继承 `QWEN_TOKEN_PLAN_API_KEY` 或 `QWEN_TOKEN_PLAN_APIKEY`。如果云端设置里有「应用到当前聊天」，请点它使变量在本次会话生效。若两个变量值不同，技能会停止。前述 Bash 写法将最后一条 `qwen` 换为 `codex` 即可。连接需要本机能解析公网 IPv4，支持直连或本人信任的系统 HTTP CONNECT 代理。代理地址不得含凭据。
3. 粘贴以 `$framecue-image` 开头的单张指令。也可导出图标旁的 JSON 文件，在同一对话中主动指定 `$framecue-image` 和该文件。核对内容、模型、尺寸和额度。技能只接受本次明确指定的一条任务，保存到 `~/FrameCue-Private/`。

## 挑选模型与核对成图

- 先看千问 Image 3.0 Pro 的构图。想试另一种生成风格，可以保留描述和画幅，只换万相 2.7 或万相 2.7 Pro。每次重新发出指令都会产生新的用量。
- 支持 3∶4、9∶16、1∶1、4∶5、3∶2 和两档尺寸。3∶4 标准为 960 × 1280，高清为 1728 × 2304。用创作台的画幅选项修改比例。图像解析页按参考图选取邻近比例。
- 工作台按当前语言取稿。普通 SD 标签会转为中文描述，已另存的同语言手改稿保留原文。按需把负面词作为描述的一部分。工作台每份限制 4000 个字符，不会自动截断。智能体或模型可能改写提示词。输入长度、支持参数以[千问](https://help.aliyun.com/zh/model-studio/qwen-image-generation-and-editing-api-reference)和[万相](https://help.aliyun.com/zh/model-studio/wan-image-generation-and-editing-api-reference)的当期说明为准。
- 两张图即使描述相同，也可能在人物、姿势、手指与衣料上不同。图卡图片、人脸、姿势骨架、LoRA 和本地种子不会随文字转移。要严格对照骨架，可用原有的自建模型方案。
- 「对照成图」在本页保留最近四条指令。支持选择、粘贴或拖入静态 PNG、JPEG、WebP，每张最多 20 MiB、2400 万像素、最长边 8192。刷新前请保留智能体给出的原文件。不要把试拍图片、出图单与密钥提交到公开仓库。

## 保存和恢复

从创作台进入「千问生图」后，点「存为方案」给指令命名。保存时分开记录正向词和负面词，也保留客户端、模型、尺寸和是否附带负面词。这样可以切换负面词开关，重新打开时不会把负面词拼接两次。

打开「我的方案」，点击带有「千问方案」标记的标题，可以还原上述设置，也能把它与当前组合对比。换回 A 会还原 A 的设置。保存和比较不会发起模型请求。对照区里的成图需自行下载，「导出全部」只备份已保存的设置和文字。

「已存方案」表示浏览器中存在这份方案。看到「暂存在本页」时，请立即到「我的方案」导出备份。「图像解析」来源可下载单张文字出图单，照片和解析结果不自动加入已存方案。

## 如果没有出图

| 情况 | 可以检查的地方 |
| --- | --- |
| 没有 `image_gen` | 检查版本、密钥变量、图像模型选择和端点。工具在部分受限模式中不可用，请保留环境要求的安全设置。 |
| 提示 401 或 403 | 检查密钥所属套餐、账户权限、地域和有效期，避免误用其他 API Key。 |
| 提示 404 | 确认图像地址结尾是 `/api/v1`，不要填聊天地址或重复拼接路径。 |
| 返回内容审核提示 | 停止本次生成，核对请求与服务的使用规范。 |
| 超时、额度不足、取图失败 | 先核对套餐用量和智能体已有文件。图片链接会过期。已生成但未下载时也可能计费。不要直接重复提交。 |

## 验证边界

有一份经授权的单张实测。通过交互式 Codex 会话使用北京套餐端点调用 `qwen-image-3.0-pro`，以文字请求一张 960 × 1280 的照片，收到 HTTP 200 并下载了相同尺寸的 PNG。提交到收到响应约 44 秒，下载和图片校验完成约 46 秒。未做批量评测，耗时只代表这一次。测试采用与技能相同的请求和验图流程，额外记录了各阶段耗时。没有在 Qwen Code 中用个人额度生成图片，也未对两款万相模型做线上推理。

支持配套成图的图卡包可在样片下方点击「对照成图」，放大并保存原图，或用「采用指令」载入当时的模型、尺寸与文字。图包作者可参考[格式说明](packs.md)。预载了这种图包时，网址末尾添加 `#compare` 会打开第一组对照。只有文字、模型和尺寸均符合该记录时，工作台才会把原图作为这份指令的配套成图。

在无网络的测试环境中加载了正式发布的 Qwen Code 0.32.0，使用真实的配置加载器、工具注册表、`image_gen` 请求构造器和 PNG 保存逻辑。聊天决策、图像接口和图片下载使用模拟响应。两种变量名分别测试三个模型，检查正常配置、同名异址、缺少指定地址、选择歧义、鉴权失败和审核拦截。另在 Chromium、Firefox 和 WebKit 验证导出与本机导入。这些测试不能证明任一账号的可用额度、实际画质、推理速度或费用。

[百炼接入图像生成模型](https://help.aliyun.com/zh/model-studio/token-plan-image-generation) · [百炼智能体接入概览](https://help.aliyun.com/zh/model-studio/token-plan-integration-overview) · [Qwen Code 0.32.0 图像工具](https://github.com/QwenLM/qwen-code/blob/7d4842bec52fc7aa13987cc30280516aeef780b4/packages/core/src/services/image-generation-service.ts)
