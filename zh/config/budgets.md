---
title: "预算、配额与告警"
description: "通过日/月美元上限、并发闸门、多档定价结算、Webhook 告警与 429 自动恢复守住你的云账单。"
---

# 预算、配额与告警

GemMux 在**上游渠道**与**下游令牌**两个维度同时实施硬预算管控。只要任意一侧触达上限，新的付费请求都会立刻被 HTTP `429` 拦截，绝不放行超支请求。

## 配置预算与并发上限

在任意上游渠道（`upstreams.aistudio[]` / `upstreams.vertex[]`）或下游令牌（`tokens[]`）中配置 `budget:`：

```yaml
budget:
  daily_usd: 20.0            # UTC 每日消费硬上限（0 表示不限制）
  monthly_usd: 200.0         # UTC 每月消费硬上限（0 表示不限制）
  max_concurrency: 20        # 最大同时在途请求数
  max_bg_concurrency: 3      # 最大同时运行的后台长任务数（如 Deep Research）
  webhooks:
    - url: "https://open.feishu.cn/open-apis/bot/v2/hook/xxx"
      format: "feishu"       # generic | feishu | telegram | slack
      thresholds: [50, 80, 100]
```

### 如何防止高并发瞬间击穿预算？

当大量并发请求同时涌入时，GemMux 会在放行前先为每个请求临时预占一笔与模型档位匹配的极小固定押金（如 `gemini-4-hydrogen` 为 `$0.02`、`gemini-4-neon` 为 `$0.10`、后台 Deep Research 为 `$2.00`），待 Google 返回真实用量后立即按实消多退少补：

- **不会误杀大图与 PDF**：大体积 Base64 多模态输入不会因为字节数大而被误判超预算。
- **免费工具接口免押金**：`:countTokens` 算词与 `GET /v1beta/models/{model}` 查模型元数据永不占用并发押金，也不计入消费。
- **后台任务重启不丢账**：即使网关在 15 分钟 Deep Research 任务中途重启，后台任务的预算预占也会持续保留，直到任务完成、取消或删除后才释放结算。

## 支持的多档定价结算

GemMux 内置 2026 年 12 月 Google 官方多档基准定价（并可选通过 `server.price_sync_url` 定期自动同步更新）：

| 服务档位 | 客户端指定方式 | 计费倍率 |
| :--- | :--- | :--- |
| **Flex / Batch** | 请求体 `"service_tier": "flex"` 或 `"batch"` | `0.5×` |
| **Standard** | 默认 | `1.0×` |
| **Priority** | 请求体 `"service_tier": "priority"` 或请求头 `X-Vertex-AI-LLM-Shared-Request-Type: priority` | `1.8×` |

同时精准处理多模态细分计费：
- **前缀缓存折扣**：命中缓存的输入 Token 自动按 `0.05×`（立省 95%）结算。
- **视频与文本输出分档**：`gemini-omni-1.2-flash` 自动区分文本输出（`$9/1M`）与视频输出（`$12/1M`），不会重复计费。
- **实时音视频与世界模型**：`gemini-live-duplex-1`、`gemini-4-live-translate` 与 `genie-4`（`$0.10/秒`）每 15 秒实时脉冲结算一次，一旦超预算立即止损断开。
- **AI Studio 免费 Key**：标记 `tier: "free"` 的密钥实消恒为 `$0.00`。

## Webhook 消费告警

每个周期内，当某渠道或令牌的消费首次跨越 `50%`、`80%`、`100%` 阈值时，GemMux 会发送一条去重告警通知，原生支持四种格式：

- `feishu` — 飞书 / Lark 机器人卡片
- `telegram` — Telegram Bot 消息
- `slack` — Slack Incoming Webhook
- `generic` — 标准 JSON，便于接入企业微信中转、PagerDuty 或 n8n

## 被动 `429` 自动切换与恢复

无需手写复杂的 RPM / RPD 限流表，一切全自动运转：
- 当某把 Google Key 返回每分钟限流（RPM `429`）时，仅该 Key 进入短时指数退避（`15s → 30s → 60s → 120s`），GemMux 会在返回首字节前透明重试同池其他健康 Key 或下一优先级渠道。
- 当 Google 明确返回每日配额耗尽（RPD）时，该 Key 自动休眠至 **美国太平洋午夜（`America/Los_Angeles`）**，与 Google AI Studio 官方每日刷新时刻完全对齐。
- 在 [Web 控制台](/zh/management/web-console) 的 **Overview** 页面即可实时查看每把 Key 的健康状态、冷却倒计时，并支持一键重置恢复。
