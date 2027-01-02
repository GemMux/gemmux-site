---
title: "Budgets, Quotas & Alerts"
description: "Prevent bill shock with daily/monthly USD limits, concurrency caps, service-tier billing, webhook notifications, and automatic 429 recovery."
---

# Budgets, Quotas & Alerts

GemMux protects your Google AI Studio and Google Cloud Gemini platform (Vertex AI) spend at **both** the upstream channel level and the individual client token level. If either scope reaches its cap, new paid requests are immediately blocked with HTTP `429`.

## Configuring Budgets & Concurrency Caps

Add a `budget:` block to any upstream channel (`upstreams.aistudio[]` or `upstreams.vertex[]`) and/or any downstream token (`tokens[]`):

```yaml
budget:
  daily_usd: 20.0            # Hard UTC daily spend cap (0 = unlimited)
  monthly_usd: 200.0         # Hard UTC monthly spend cap (0 = unlimited)
  max_concurrency: 20        # Max simultaneous active requests
  max_bg_concurrency: 3      # Max simultaneous background tasks (e.g. Deep Research)
  webhooks:
    - url: "https://hooks.slack.com/services/XXX/YYY/ZZZ"
      format: "slack"        # generic | feishu | telegram | slack
      thresholds: [50, 80, 100]
```

### How GemMux Stops High-Concurrency Overspend

When requests arrive simultaneously, GemMux temporarily reserves a small, model-appropriate concurrency deposit (for example, `$0.02` for `gemini-4-hydrogen`, `$0.10` for `gemini-4-neon`, or `$2.00` for background Deep Research) and reconciles it to the exact billed amount as soon as Google returns real token usage:

- **No Base64 False Rejections**: Sending a large image or PDF does not falsely trip your budget.
- **Free Utility Endpoints Exempt**: `:countTokens` and model metadata queries (`GET /v1beta/models/{model}`) never hold deposits or count against paid spend.
- **Restart-Safe Background Tasks**: If GemMux restarts while a 15-minute Deep Research job is running, the background deposit stays tracked until the task completes, cancels, or is deleted.

## Supported Pricing Tiers

GemMux includes built-in December 2026 official Google pricing benchmarks (and supports optional periodic remote updates via `server.price_sync_url`):

| Service Tier | How Clients Request It | Billing Multiplier |
| :--- | :--- | :--- |
| **Flex / Batch** | `"service_tier": "flex"` or `"batch"` | `0.5×` |
| **Standard** | Default | `1.0×` |
| **Priority** | `"service_tier": "priority"` or header `X-Vertex-AI-LLM-Shared-Request-Type: priority` | `1.8×` |

Specialized multimodal pricing is also tracked accurately, including:
- **Prompt Prefix Caching**: Cached input tokens billed at Google's `0.05×` read discount (95% savings).
- **Split Video vs Text Output**: `gemini-omni-1.2-flash` bills text output (`$9/1M`) and video output (`$12/1M`) separately without double-counting.
- **Real-Time Live & World Models**: `gemini-live-duplex-1`, `gemini-4-live-translate`, and `genie-4` (`$0.10/sec`) settle spend every 15 seconds while active.
- **Free-Tier AI Studio Keys**: Keys marked `tier: "free"` always settle at `$0.00`.

## Webhook Alerts

GemMux sends one deduplicated alert per scope and threshold (`50%`, `80%`, `100%` of daily or monthly limit) using your chosen webhook format:

- `generic` — Clean JSON payload for custom automation or PagerDuty/n8n
- `feishu` — Lark / Feishu interactive webhook card
- `telegram` — Telegram Bot API message
- `slack` — Slack Incoming Webhook payload

## Automatic `429` Failover & Recovery

You do **not** need to configure RPM or RPD quota tables by hand:
- When a Google API key returns HTTP `429` due to per-minute limits (RPM), GemMux puts only that key in short exponential cooldown (`15s → 30s → 60s → 120s`) and transparently retries on another healthy key or lower-priority channel before sending the first byte to your client.
- When Google signals a daily quota exhaustion (RPD), GemMux parks that key until **Pacific Midnight (`America/Los_Angeles`)**, matching Google AI Studio's official daily reset window.
- Monitor real-time key health, cooldown countdowns, and inline key recovery on the [Web Console](/management/web-console) **Overview** page.
