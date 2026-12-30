# dsh-model-capability-detector

在 DSH 中添加或保存第三方 API 渠道时，自动补全模型的上下文长度、最大输出、识图能力和推理等级，不必逐个手填。

> English: [README.en.md](README.en.md)

## 功能

- 点击「获取可用模型」时，插件为使用 `openai-completions`、`openai-responses` 或 `anthropic-messages` 的自定义渠道补全草稿，不保存配置。Gemini 原生协议（`google-generative-ai`）及其他协议交给 DSH 处理。
- 保存或修改渠道、重载配置、启动数秒后，插件在后台补全缺失的字段。对于上述三种协议以外的渠道，插件不请求模型列表，但仍可按设置参考目录。
- 默认保留手填值。导入草稿和后台补全都会跳过导致最大输出超过上下文窗口的候选值，其他能力照常处理。
- 设置页提供检测报告，告诉你每个字段的值来自哪里，没填上的原因是什么。

## 安装

在 DSH「插件」页的安装输入框填写：

```text
https://github.com/BunnySakura/dsh-model-capability-detector
```

要固定版本，在地址末尾加 `#<标签>`，例如 `#1.4.0`，该标签必须已在 GitHub 上。也可以安装本地目录（绝对路径）或 `.tgz` 压缩包。安装影响当前 profile 的全部会话。

1.9.0 新增 DSH `^0.4.0-rc.2` 支持，保留原有的 `0.2.x`、`^0.3.0-rc.2` 范围。插件本身需要 Node.js 20.3.0 或更高版本，运行 DSH 时还需满足该版本的 Node.js 要求。无需编译，也不执行安装脚本。若 DSH 启动时已跳过旧版链接插件，更新本地目录后请完整退出并重启 DSH。

## 设置

打开「插件」页，进入「模型能力自动检测」。

- **检测概览** 默认只读取本地配置。按渠道或模型搜索，也可以勾选「只看缺项」。展开模型可查看各项来源。统计只计算已保存的值，报告中的参考值仍计为缺项。
- **模型试查** 可以用模型名称和可选的渠道 ID 检查别名与公开规格。在概览展开模型，点「试查此模型」会带入两项，按回车或点查询才会试查。
- **检测设置** 默认展开常用选项，其他设置按用途折叠。切换菜单会保留草稿。「恢复全部默认」也需要保存才生效。
- **版本更新** 可以检查版本并配置启动时检查更新。

保存后立即生效，只有「启动延迟」要等下次启动。保存设置会触发后台检测。**覆盖已有值**模式下，保存设置和手动重检都需确认（预览除外）；后续自动检测也会按此策略写入，不逐次询问。筛选只影响显示，不限制检测范围。

此外还可以在 profile 的 `cordis.patch.yml` 里为本插件写 `config`。取值优先级从低到高：内置默认值、`config`、设置页保存的值。设置页保存的值写在 `$DSH_HOME/model-capability-detector/settings.json`，只含下表的选项，不含密钥。

| 选项 | 默认值 | 说明 |
|---|---|---|
| `enabled` | `true` | 关闭后停止后台检测和模型页增强 |
| `settingsNs` | `llm-pi-ai` | 保存渠道配置的设置命名空间 |
| `discoveryTrigger` | `true` | 在「获取可用模型」时补全草稿 |
| `overwrite` | `false` | 用新结果覆盖已有值 |
| `dryRun` | `false` | 只计算不写入，配合日志查看计划 |
| `timeoutMs` | `15000` | 单次渠道模型列表请求的超时 |
| `maxResponseBytes` | `4194304` | 渠道响应大小上限，超过即取消 |
| `debounceMs` | `800` | 合并短时间内连续的渠道改动 |
| `startupDelayMs` | `3000` | 启动后多久做一次兜底扫描 |
| `catalogFallback` | `true` | 允许使用公开来源，关闭后连内置规格也不用 |
| `catalogNumbers` | `true` | 允许公开来源补上下文和最大输出 |
| `catalogNumericStrategy` | `official` | `official` 为分档取值；`minimum`、`consensus` 为旧版兼容模式 |
| `thirdPartySources` | `true` | 允许参考 OpenRouter 和 LiteLLM |
| `reasoningPreset` | `none` | 来源一致认为模型会推理、却没有等级时自动填入的预设（`openai`、`extended`、`deepseek`、`toggle`），`none` 为不填。换一套预设会替换上一套填过、且没被改过的等级 |
| `probeEnabled` | `false` | 在检测报告里提供「探测渠道」按钮，会向渠道发少量计费请求，从不自动运行 |
| `openrouterUrl` | `https://openrouter.ai/api/v1/models` | OpenRouter 模型列表地址。默认地址访问不了时可改成镜像，只接受不含凭据的 http(s) |
| `litellmUrl` | LiteLLM 仓库里的 `model_prices_and_context_window.json` | LiteLLM 模型表地址，规则同上 |
| `upgradeWritten` | `true` | 出现更强来源时升级插件早先写入的值 |
| `modelAliases` | `{}` | 全局模型名别名，格式见下文 |
| `routeModelAliases` | `{}` | 按渠道 ID 配置的模型别名，优先于全局别名；所有渠道合计最多 64 条 |
| `catalogUrl` | `https://models.dev/api.json` | models.dev 目录地址，只接受不含凭据的 http(s) |
| `catalogTimeoutMs` | `30000` | 目录请求超时 |
| `catalogMaxBytes` | `16777216` | 目录大小上限 |
| `catalogTtlMs` | `604800000` | 公开来源缓存有效期，7 天 |
| `logging` | `false` | 向 DSH 日志输出脱敏的诊断信息 |
| `logFile` | `""` | 诊断日志路径，须以 `.log` 结尾；相对路径基于 DSH 主目录，非空时也启用日志；在设置页保存时须位于主目录内 |
| `updateCheckOnStartup` | `false` | 启动约 10 秒后检查一次新版本 |

写在 `cordis.patch.yml` 里的例子：

```yaml
- id: dsh-model-capability-detector
  name: dsh-model-capability-detector
  config:
    timeoutMs: 20000
    modelAliases:
      my-gateway-gpt: gpt-4o
```

`config` 里的无效值会被忽略并记入日志，不会让插件加载失败。

## 能力值从哪里来

每个字段按下面的顺序取值，越靠前越优先：

1. **渠道 API**：渠道模型列表里含义明确的字段，如 `context_length`、`max_output_tokens`。
2. **原厂文档**：内置的核验记录，以及 models.dev 里带原厂文档域名的原厂记录。
3. **权威第三方**：OpenRouter、LiteLLM、models.dev 三家中至少两家一致才采用。数值相差 5% 以内算一致，取较小的值。
4. **API 参考值**：含义不明的 `max_tokens` 只在没有更好输出来源时使用。`max_input_tokens` 单独作为输入上限提示，不作为总上下文补值，也不与输出机械相加。

推理等级只来自渠道 API 和原厂记录。渠道只列 `deepseek-v4.1-flash`、原厂只登记带日期的 `deepseek-v4.1-flash-1017` 时，若该厂商所有带日期快照给出相同等级，会据此推断，并在报告里标「同系快照推断」。上下文和最大输出不做这种推断。原厂规格是模型本身的能力，**不保证第三方渠道开放同样的上限**。

未设置别名且原名查不到时，插件会参考渠道明确返回的 `canonical_model_id`、`canonical_slug` 或模型映射中的 ID 查规格。日期快照和 `:free` 等变体不会自动退回基础模型。中文和 `+` 等有意义的后缀也会保留。

仍然对不上时，可以在「模型名别名」里每行写一条 `渠道里的名字 = 标准模型名`。别名精确匹配，不嵌套，只用于查规格，不修改实际请求 ID。手填映射优先，映射到自身可阻止自动改用其他名称。

同名部署在不同渠道指向不同模型时，使用「渠道模型别名」：每行 `渠道 ID | 请求模型名 = 标准模型名`。渠道 ID 区分大小写，模型名忽略大小写；这张表优先于全局别名，不递归。例如：

```yaml
routeModelAliases:
  gateway-a:
    deployment: gpt-4o
  gateway-b:
    deployment: claude-sonnet-4-5
```

「试查模型名」可以指定渠道 ID 来验证映射。创建渠道时 DSH 尚未提供请求渠道 ID 的场景只能使用全局映射，保存后的检测会使用渠道映射。

具体规则见 [数据来源与取值规则](docs/data-sources.md)。

上下文容量与压缩策略应分开设置，参见[需求判断与上下文策略](docs/context-policy.md)。

## 检测报告

设置页的「检测报告」按渠道和模型列出每个字段的值和来源，没填的会写明原因：

| 原因 | 含义 | 可以怎么办 |
|---|---|---|
| 没有原厂记录 | 找不到这个模型 | 配别名，或手填 |
| 原厂记录未给出 | 记录里没有这一项 | 手填 |
| 原厂记录不一致 | 不同原厂记录给出了不同的值 | 手填 |
| 没有第三方数据 | OpenRouter 和 LiteLLM 都没收录 | 配别名，或手填 |
| 只有一家第三方来源 | 凑不够两家 | 手填 |
| 第三方来源不一致 | 数值相差明显且票数相同 | 手填 |
| 公开来源已关闭 | `catalogFallback` 为 `false` | 打开该选项 |

「试查模型名」输入模型名和可选渠道 ID，查看映射和来源，不改配置；报告和试查不联系渠道。「立即重新检测」会执行检测，可能请求你的渠道模型列表，完成后自动刷新报告。这些页面不显示渠道地址、密钥或请求头。来源区分渠道声明、模型规格和渠道未确认；渠道声明不代表已实测容量。最大输出超过当前窗口时报告提示核对，不擅自修改已有值。

## 常见问题

**为什么设置页没有「更新」按钮，只有一段说明？** 当前运行的是链接到开发目录的副本（profile 里写成 `link:路径`）。让插件管理器更新这样的副本，会替换链接指向的目录，可能删除其中的文件。请在该目录里用 git 拉取对应标签，或把 profile 里的 `link:` 改成 GitHub 地址安装。

**为什么很多模型的推理等级是空的，界面也没有推理选项？** DSH 对没有 `reasoningEfforts` 的自定义模型一律按「不推理」处理。等级只能来自渠道 API 和原厂记录；第三方来源不给等级，不少原厂记录也只写了开关。检测报告里，这类模型会显示来源是否认为它会推理，并提供两个办法：
- 从预设里选一套手动套用（low/medium/high、low/high/max、只有开关等）。预设是对渠道可接受取值的猜测，用之前确认你的渠道认这些值。
- 打开「允许探测请求」后点「探测渠道」，让插件向你的渠道试探它接受哪些等级，再决定是否套用。会产生少量计费请求。

也可以在设置里选「等级未知时套用的预设」，让插件对「来源一致认为会推理」的模型自动填入，默认关闭。

**为什么获取模型后推理开关仍是关的？** DSH `0.4.0-rc.2` 的原生导入草稿只接收容量和输入类型。直接保存渠道，插件会在有证据时补写推理等级，「检测概览」自动刷新已保存值。原生编辑器如果还显示旧草稿，保存自己的编辑后再重开卡片。不要为了触发检测先打开推理开关，否则会保存 `low/medium/high` 模板，默认按手填值保留。

**新模型还查不到？** 在概览点「立即重新检测」。对仍有缺项或可升级的模型，它会重新请求渠道列表，并按需刷新用到的公开目录，不必等七天。若渠道和目录都没提供证据，插件不会按相似名称猜测容量。

**关闭推理为什么有不同的值？** 渠道明确列出 `none` 和可用推理档位时，插件保留 `off: "none"`。`off: null` 表示交给协议处理；普通 `openai-completions` 无专用格式时会省略该参数，不等同于显式发送 `none`。

**为什么已有的值会变化？** 默认情况下，插件只有在当前值与写入记录一致、渠道地址和 API 协议也匹配时，才会用更可靠的来源更新它。仅仅与 DSH 的初始推理模板相同不算匹配。关闭「升级插件写入的值」即可停用自动升级。

**换了渠道需要重新填写吗？** 不需要。默认情况下，地址或协议改变后，插件会保留已有值，继续补空。旧版记录缺少地址和协议摘要时也一样。若要按新渠道重新检测某个字段，清空该字段后保存即可。

**怎么让它覆盖已有值？** 打开 `overwrite`，或先清空那个字段再保存。

**怎么完全不访问公开来源？** 把 `catalogFallback` 设为 `false`，只用渠道 API。只想不访问 OpenRouter 和 LiteLLM，把 `thirdPartySources` 设为 `false`。

**「获取可用模型」没有反应或报错？** 插件通过包装 DSH 的 `llm.discoverModels` 方法接入，DSH 更新后可能不兼容。把 `discoveryTrigger` 设为 `false` 关掉这一接入，保存和重载时的后台补全不受影响。

## 隐私与网络

- **渠道请求**：向你配置的渠道发 `GET {baseURL}/models`（Anthropic 为 `/v1/models`）。API key 通过 DSH 的凭据服务即时取用，请求拒绝重定向。
- **渠道探测**：默认关闭。打开「允许探测请求」后，只在你点击某个模型的「探测渠道」时，向该渠道发约 8 个极小的对话请求（`POST {baseURL}/chat/completions`，固定提示词，每个最多 256 个输出 token，会计费）。结果只含各等级是否被接受，不含回答、地址或密钥。
- **公开来源**：models.dev 目录、`openrouter.ai/api/v1/models`、GitHub 上 LiteLLM 的 `model_prices_and_context_window.json`。OpenRouter 和 LiteLLM 的地址可以换成镜像。请求不带任何凭据和用户数据，响应有大小上限。
- **更新检查**：默认关闭。开启后只访问本项目的 GitHub Releases。
- **本地文件**，都在 `$DSH_HOME` 下，不含密钥、渠道地址和请求头：
  - `cache/model-capability-detector/` 保存公开来源缓存和写入记录。记录用哈希匹配路由、模型、字段及渠道地址和协议，不保存明文地址、请求头或密钥。
  - `model-capability-detector/settings.json` 保存设置页的取值。
- **日志**默认全部关闭。开启后，URL 里的账号、查询参数和常见凭据格式都会被脱敏。路由名和模型名仍可能暴露你的部署，分享日志前请先检查。

## 更新

设置页的「检查更新」会读取本项目 GitHub Releases 的最新稳定版。有新版本时，确认后由 DSH 插件管理器完成安装，兼容性检查、脚本授权和是否需要重启都由它决定。Agent 另有只读工具 `model_capability_detector_updates`，只能查询，不能安装。

版本变化见 [更新记录](CHANGELOG.md)。

## 文档

- [设计与架构](docs/architecture.md)
- [数据来源与取值规则](docs/data-sources.md)
- [开发与发布](docs/development.md)

## 许可证

[MIT](LICENSE)
