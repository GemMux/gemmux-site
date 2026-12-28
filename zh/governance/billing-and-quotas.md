---
title: "固定押金、预算与 429 池"
description: "无锁分档固定并发押金、Flex/Standard/Priority 多档实消结算、跨重启后台押金冻结，以及纯被动 429 RPM/太平洋午夜 RPD 恢复机制。"
---

# 固定押金、预算与 429 池

如果网关仅在入站时检查事后累加的 `actual_spent >= hard_limit`，高并发场景下瞬间涌入的 20 个并发请求会在首条响应返回前全部放行，轻松击穿 20 美元日预算；而若用 `Content-Length / 4` 粗估 Token，上传 Base64 图片或 PDF 时会被放大百倍造成严重假熔断。

## 固定并发押金硬熔断（`internal/ledger`）

GemMux 采用亚微秒无锁分档并发押金机制彻底封堵并发偷跑：

1. **分档固定并发押金（`inflight_deposit`）**：每次放行按模型档位（标准对话档 / 多模态档 / Deep Research 与 `background: true` 档）原子预占固定押金，并在发往 Google 前校验 `actual_spent + inflight_deposit >= hard_limit`。
2. **双维度并发闸门**：每个通道与每个下游 Token 独立配置 `max_concurrency`（实时交互并发上限）与 `max_bg_concurrency`（后台长任务并发上限）。
3. **Google 官方多档实消多退少补**：响应结束（含流式末尾 `usageMetadata`）后按官方精确阶梯价结算——完整区分输入长度阶梯（`<= 200k` vs `> 200k`）、缓存命中折扣、思考 Token 与服务档位倍率（**Flex `0.5×`**、**Standard `1.0×`**、**Priority `1.8×`**），并原子释放押金。
4. **后台任务押金跨重启持久化**：`background: true` Deep Research 任务的押金落盘于 SQLite `active_background_deposits`，直至轮询到终态（完成/失败/取消/删除）才释放，重启网关也不会丢失冻结额。

## 预算阈值告警 Webhook

支持为任意通道或下游 Token 配置 `50%`、`80%`、`100%` 阶梯告警：

```yaml
budget:
  daily_usd: 20.0
  monthly_usd: 200.0
  max_concurrency: 20
  max_bg_concurrency: 3
  webhooks:
    - url: "https://open.feishu.cn/open-apis/bot/v2/hook/..."
      format: "feishu" # generic | feishu | telegram | slack
      thresholds: [50, 80, 100]
```

## 纯被动 429 密钥池调度器（`internal/scheduler`）

GemMux **绝不**向 Google 发送主动探活 Ping（避免白耗配额与触发风控），完全依据真实业务响应执行优先级容灾调度（`P0` AI Studio 免费池 → `P1` AI Studio 付费池 → `P2` Vertex AI）：

| 上游信号 | 调度器状态 | 恢复策略 |
| :--- | :--- | :--- |
| 瞬时 `429`（RPM / TPM 限频） | `rpm_cooldown` | 优先遵循 `Retry-After` 响应头并执行指数退避 |
| 每日配额耗尽 `429`（RPD 见底） | `rpd_sleep` | 直接休眠至 **太平洋时间午夜（`00:00 America/Los_Angeles`）** Google 每日配额刷新时刻 |
| `401` / `403` 密钥无效或吊销 | `dead` | 移出健康池隔离，待 `config.yaml` 热更新修复后重新启用 |
