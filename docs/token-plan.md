# 用百炼 Token Plan 出一张图

在提示词右侧点击下载按钮，进入「千问与万相」。选择模型、尺寸和接收工具，检查文字，点「复制指令」或「任务 JSON」。在配置好的 Qwen Code 或 Codex 中执行。

![下载面板中的图像模型、尺寸、接收工具和待发送文字](token-plan.png)

工作台只在本机准备单张任务。它不读取百炼密钥，也不会自动调用百炼。粘贴到智能体并执行才会产生外部请求。眼下只持有百炼 Token Plan 密钥时，先试 Qwen Code。

## 开始前

- 本文针对中国大陆北京地域的[个人版](https://help.aliyun.com/zh/model-studio/token-plan-personal-overview)套餐。确认使用 Token Plan 专属密钥。普通百炼按量密钥、旧 Coding Plan 密钥和其他地区的服务未验证。
- 套餐执行消耗 Credits。对话和工具调用也可能占额度。按实际出图张数和[控制台的用量记录](https://help.aliyun.com/zh/model-studio/token-plan-usage-quota)核对。使用已有配置时，请另查当前对话模型的计费来源。
- 个人版输入和生成内容会用于模型优化。请只使用有权提交的内容。指令可能含手改稿、补充描述或从照片整理的文字。提交前删掉私人信息。原图、本机路径、方案名、整册图卡和本地模型参数都无需发送。
- 不要把密钥贴到网页、对话、命令参数或 Git 仓库里。默认变量名为 `QWEN_TOKEN_PLAN_API_KEY`。如果已设置 `QWEN_TOKEN_PLAN_APIKEY`，在 Qwen Code 的「首次配置 → 环境变量名」中选中这个名字再下载。Codex 技能自动识别两种写法。请只配置一个。在智能体运行环境的密钥管理中绑定，或用下面的临时输入方式。

## 方式一　Qwen Code

1. 使用支持 `image_gen` 的 [Qwen Code](https://qwenlm.github.io/qwen-code-docs/zh/users/features/image-generation/)。在已有的 Node.js 24 环境中可用 `npm install -g @qwen-code/qwen-code@0.32.0` 安装本次离线验证过的版本。
2. 展开「Qwen Code 配置」，选择正在使用的环境变量名。新用户点「首次配置」，将下载的 JSON 另存为 `.qwen/settings.json`，在选定的工作目录中使用。
3. 已有设置请点「合并片段」，先备份并保留原有配置，将图像模型条目合入相应数组，再检查 `imageModel` 是否指向选定条目。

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

1. 使用项目提供的 `integrations/framecue-image`，或用 `npm run pack:agent` 获取安装包中的 `Codex/framecue-image`。将整个技能文件夹放在自己使用的 Codex 技能目录，重新载入后核对工具和权限。回到「千问与万相」，选择 Codex。

2. 让自己的 Codex 会话继承 `QWEN_TOKEN_PLAN_API_KEY` 或 `QWEN_TOKEN_PLAN_APIKEY`。如果云端设置里有「应用到当前聊天」，请点它使变量在本次会话生效。若两个变量值不同，技能会停止。前述 Bash 写法将最后一条 `qwen` 换为 `codex` 即可。连接需要本机能解析公网 IPv4，支持直连或本人信任的系统 HTTP CONNECT 代理。代理地址不得含凭据。
3. 粘贴以 `$framecue-image` 开头的单张指令，或者明确要求已安装的技能读取导出的任务 JSON。执行前检查模型、尺寸、画面描述和费用。

## 挑选模型与保存

- 可在千问 Image 3.0 Pro、万相 2.7 和万相 2.7 Pro 之间切换。实际可用性由地区、套餐与客户端决定。
- 沿用当前画幅，两档可选尺寸。3∶4 的两档是 960 × 1280 和 1728 × 2304。
- 输入框取当前显示的提示词和负面词，可以直接编辑。任务 JSON 只包含模型名、尺寸和文字。长度超限或包含疑似密钥时会提示修改。
- 在「我的方案」里保留搭配。如需保存本次改动后的任务文字、接收模型和尺寸，请另存任务 JSON。成图可在日常页「导入 → 参考照片」中解析。

## 如果没有出图

| 情况 | 可以检查的地方 |
| --- | --- |
| 没有 `image_gen` | 检查版本、密钥变量、图像模型选择和端点。工具在部分受限模式中不可用，请保留环境要求的安全设置。 |
| 提示 401 或 403 | 检查密钥所属套餐、账户权限、地域和有效期，避免误用其他 API Key。 |
| 提示 404 | 确认图像地址结尾是 `/api/v1`，不要填聊天地址或重复拼接路径。 |
| 返回内容审核提示 | 停止本次生成，核对请求与服务的使用规范。 |
| 超时、额度不足、取图失败 | 先核对套餐用量和智能体已有文件。图片链接会过期。已生成但未下载时也可能计费。不要直接重复提交。 |

## 验证边界

2.1 的浏览器测试覆盖配置片段、复制指令、JSON 导出和密钥提示。测试使用本地文件与剪贴板，未向百炼提交真实图片任务。Qwen3-VL 本地润色是独立能力，无需使用百炼额度。
