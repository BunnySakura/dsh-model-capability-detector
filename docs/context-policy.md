# 模型容量与上下文策略

插件补全的是**渠道或模型声明的容量**，不修改 Agent 的压缩策略。以下公式按 DSH `0.4.0-rc.2` 随附的 `dsh-compaction-basic` 和 `v0.4.0-alpha.1/compaction-pressure-trigger` 迁移指南核对，不代表其他版本或某个 profile 的实际配置。

## 先分清三个数字

| 数值 | 应依据什么设置 |
|---|---|
| `contextWindow` | 渠道允许的总窗口；没有渠道声明时，模型规格只是参考。 |
| `maxTokens` | 模型最大输出，不是每次请求必定占用的空间。 |
| 压缩触发阈值 | Agent 决定何时整理历史的工作预算；可以低于总窗口。 |

模型页空字段显示的 `1M`、`128K` 是提示，不是服务端的容量证明。`max_input_tokens` 和 `inputTokenLimit` 只说明输入上限；插件不会把它们当成总窗口，也不会把输出再加上去。若渠道为某个账号设了更低的上限，按实际限制手填即可。默认模式下，插件不会仅因手填值比公开规格小就调高它。

## DSH 何时压缩

令 `W` 为路由模型的上下文窗口。默认压力触发阈值为：

```text
T = floor(min(W × thresholdRatio, W − headroomTokens))
thresholdRatio = 0.9
headroomTokens = 32768
```

例如 `W = 262144` 时，`T = floor(min(235929.6, 229376)) = 229376`。计算时不扣除请求的输出上限。实际请求若没有足够空间，会调低本次输出上限。不要为了提前压缩而把输出上限扣进模型容量。

希望更早压缩时，可降低 `thresholdRatio` 或增大 `headroomTokens`，也可以用 `modelPolicies` 针对具体路由配置。小窗口不能照搬大窗口的余量；还要检查摘要是否有空间。未指定单独的摘要提供方和模型时，令 `room = W − T`，`margin = min(32768, room / 4)`，必须满足：

```text
min(摘要 maxTokens, room − margin) ≥ minSummaryTokens
```

这里的 `maxTokens` 是 **`dsh-compaction-basic` 的摘要上限**，不是插件填写的模型输出上限。未单独设置摘要上限时，它跟随显式配置的 `headroomTokens`，否则默认 `65536`；`minSummaryTokens` 默认是 `min(16384, 摘要 maxTokens)`。留给摘要的空间不足会导致压缩失败，而不是自动提前压缩。

## 核对渠道限制

1. 在检测概览检查已保存的窗口和输出，尤其是「输出大于上下文」提示。已有冲突值需要人工核对，插件不会静默裁剪。
2. 结合渠道文档核对部署、版本和账号限制。网关接受请求，不能证明最大容量或推理参数生效。插件不通过计费请求测容量。
3. 调整压缩策略后，用至少两次模型请求的会话检查是否出现 `step compaction failed: compaction-basic:`；达到阈值时检查 `compaction/start`。需要比较摘要遗漏、请求失败、费用和延迟，而非一律把所有模型改成同一窗口。

参见[字段和别名的取值规则](data-sources.md)、[模型发现与编辑草稿](dsh-discovery-proposal.md)。
