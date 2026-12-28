---
title: "Deposits, Budgets & 429 Pool"
description: "Lock-free fixed-tier concurrency deposits, official Flex/Standard/Priority multi-tier billing, restart-durable background holds, and passive 429 RPM/RPD scheduling."
---

# Deposits, Budgets & 429 Pool

A classic failure mode in LLM gateways is checking only post-hoc `actual_spent >= hard_limit`: under 20 concurrent requests, all 20 pass admission before the first response finishes, blowing past a $20 daily Vertex budget in seconds. Conversely, estimating input cost via `Content-Length / 4` misprices Base64 images and PDFs by 100×, causing false rejections.

## Fixed-Tier Concurrency Deposit Gate (`internal/ledger`)

GemMux solves both problems with sub-microsecond atomic math:

1. **Per-Concurrency Fixed Deposit (`inflight_deposit`)**: Each admitted request reserves a fixed, tier-calibrated deposit atomically (standard text/chat tier vs multimodal vs high-cost Deep Research / `background: true` tier) and checks `actual_spent + inflight_deposit >= hard_limit` **before** contacting Google.
2. **Concurrency Ceilings**: Enforces independent `max_concurrency` (interactive requests) and `max_bg_concurrency` (`background: true` jobs) per channel and per downstream client token.
3. **Exact Multi-Tier Settlement**: When the response completes (including final SSE `usageMetadata`), GemMux settles actual USD using official Google tiered rates—accounting for prompt length tiers (`<= 200k` vs `> 200k`), cached token discounts, thinking tokens, and service tier multipliers (**Flex `0.5×`**, **Standard `1.0×`**, **Priority `1.8×`**)—and releases the deposit atomically.
4. **Restart-Durable Background Holds**: Deposits for `background: true` Deep Research tasks are written to `active_background_deposits` in SQLite WAL and stay held until the task reaches a terminal state (`completed`, `failed`, `cancelled`, or deleted), even across gateway restarts.

## Budget Alert Webhooks

Configure threshold alerts (`50%`, `80%`, `100%`) per channel or token in `config.yaml`:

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

## Passive 429 Key Pool Scheduler (`internal/scheduler`)

GemMux **never** sends synthetic background health-check pings (which waste quota and trigger abuse signals). Instead, it drives priority-tiered routing (`P0` Free Tier AI Studio → `P1` Paid AI Studio → `P2` Vertex AI) purely from live response signals:

| Upstream Signal | Scheduler State | Recovery Behavior |
| :--- | :--- | :--- |
| Transient `429` (RPM / TPM) | `rpm_cooldown` | Exponential backoff honoring `Retry-After` header |
| Daily Quota `429` (RPD exhausted) | `rpd_sleep` | Sleeps cleanly until **Pacific Midnight (`00:00 America/Los_Angeles`)** when Google resets daily AI Studio quotas |
| `401` / `403` Invalid or Revoked Key | `dead` | Quarantined from pool until updated via `config.yaml` hot-reload |
