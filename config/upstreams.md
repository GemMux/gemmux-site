---
title: "Upstream Providers & Models"
description: "Configure Google AI Studio (Gemini Developer API) key pools, Google Cloud Gemini platform (formerly Vertex AI) channels, multi-region GCS buckets, explicit model onboarding, and Day-0 unlisted models."
---

# Upstream Providers & Models

GemMux lets you combine multiple **Google AI Studio (Gemini Developer API)** key pools and **Google Cloud Gemini platform (formerly Vertex AI)** projects behind one endpoint, ordered by priority (`priority: 0` is tried first, followed by `1`, `2`, and so on).

::: info Naming Note: Gemini platform (formerly Vertex AI)
Google Cloud renamed **Vertex AI** (briefly *Gemini Enterprise Agent Platform*) to the **Gemini platform** / **Gemini platform API**. Underlying endpoints (`aiplatform.googleapis.com`) and billing remain 100% backwards-compatible, and GemMux retains the concise `upstreams.vertex:` YAML key for stability.
:::

## Priority Failover Strategy

A common cost-saving setup uses three priority tiers:
1. **`priority: 0`** — Free Google AI Studio keys (`tier: "free"`). Consumed first at `$0`.
2. **`priority: 1`** — Paid Google AI Studio keys (`tier: "paid"`). Takes over automatically when Free keys hit `429`.
3. **`priority: 2`** — Google Cloud Gemini platform (Vertex AI) Enterprise project. Serves as high-quota production fallback or EU/US data-residency backend.

## Google AI Studio Channels

```yaml
upstreams:
  aistudio:
    - id: "aistudio-free-pool"
      name: "AI Studio Free Keys"
      enabled: true
      priority: 0
      weight: 1
      base_url: "https://generativelanguage.googleapis.com"
      proxy_url: ""
      allow_unlisted_models: false # Set true to allow newly released Day-0 models on AI Studio
      keys:
        - id: "free-key-1"
          api_key: "${GEMINI_FREE_KEY_1}"
          project_id: "aistudio-proj-1"
          tier: "free"
          enabled: true
        - id: "free-key-2"
          api_key: "${GEMINI_FREE_KEY_2}"
          project_id: "aistudio-proj-2"
          tier: "free"
          enabled: true
```

### Important AI Studio Options

- **`base_url`**: Optional custom endpoint or reverse proxy URL. Expands `${ENV_VAR}` placeholders only (`ResolveEnvOnly`); `file://` references are intentionally disallowed on `base_url`.
- **`project_id`**: A logical identifier per Google Cloud project behind your AI Studio key. Give keys from **different** Google projects different `project_id` values so GemMux accurately pins stateful tasks (Deep Research, Interactions, Context Caches) to the exact project that created them.
- **`tier`**: Set `"free"` for free-tier keys (`$0` settled cost in the ledger) or `"paid"` for billing-enabled keys.
- **`allow_unlisted_models`**: Defaults to `false`. Setting `true` lets you test newly launched Google models on Day-0 through this AI Studio channel without adding them to `models:` first. Requests admitted this way **never** spill over to Google Cloud Gemini platform (Vertex AI) channels.
- **No Automatic Redirects**: All pooled upstream HTTP clients disable automatic redirect following (`CheckRedirect` returns `http.ErrUseLastResponse`) so upstream API keys and OAuth2 bearer tokens are never forwarded to redirect targets.

## Google Cloud Gemini platform Channels (formerly Vertex AI)

GemMux supports all three official Gemini platform API authentication methods: `service_account`, `adc` (Application Default Credentials), and `express` (**Gemini platform in express mode**).

```yaml
upstreams:
  vertex:
    - id: "vertex-prod"
      name: "Vertex AI Enterprise"
      enabled: true
      priority: 2
      weight: 1
      project_id: "my-gcp-project"
      default_location: "global"
      # Legacy single bucket fallback
      gcs_bucket: "my-gemmux-tmp-bucket"
      # Recommended for multi-region workloads (e.g. transcribe / decision-2 in us or eu)
      gcs_buckets:
        global: "my-gemmux-tmp-global"
        us: "my-gemmux-tmp-us"
        eu: "my-gemmux-tmp-eu"
      proxy_url: ""
      auth_type: "service_account"     # service_account | adc | express
      credentials_file: "./service-account.json"
      budget:
        daily_usd: 20.0
        monthly_usd: 200.0
        max_concurrency: 20
        max_bg_concurrency: 3
```

### Regional & Model Rules on Google Cloud Gemini platform (Vertex AI)

- **Automatic Regional Switching**: Models that require specific regions (such as `gemini-transcribe-1` and `gemini-decision-2`) automatically route to the matching regional host (`us` or `eu`, including `aiplatform.{us|eu}.rep.googleapis.com` for `/v1beta/decisions`).
- **AI Studio-Only Models**: Models that Google only serves on AI Studio—such as `gemini-decision-1`—are automatically kept off Google Cloud Gemini platform (Vertex AI) channels so requests never fail with `404` errors.
- **Multi-Region GCS Buckets**: When uploading large files via `/upload/v1beta/files` for Google Cloud Gemini platform (Vertex AI) models, GemMux picks the matching bucket from `gcs_buckets` (falling back to `gcs_bucket`). At startup, GemMux checks each bucket for a 2-day Lifecycle Delete rule on `gemmux-tmp/` and displays a ready-to-run `gcloud` command in the Web Console (**Live & Files**) if missing.
- **No Custom `base_url` on Google Cloud Gemini platform (Vertex AI)**: Channels under `upstreams.vertex` always target official Google Cloud `googleapis.com` endpoints. Use `proxy_url` if your server requires a proxy to reach Google Cloud.

## Explicit Model Allowlist & Aliases

By default, clients can only invoke models explicitly enabled under `models:` (preventing accidental requests to expensive or deprecated models). You can also define aliases so Claude Code or OpenAI tools work transparently:

```yaml
models:
  # Core Gemini 4 & Multimodal models
  - id: "gemini-4-neon"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "gemini-4-hydrogen"
    upstream_model: "gemini-4-hydrogen"
    enabled: true
  - id: "gemini-4-carbon"
    upstream_model: "gemini-4-carbon"
    enabled: true
  - id: "gemini-decision-2"
    upstream_model: "gemini-decision-2"
    enabled: true
  - id: "gemini-transcribe-1"
    upstream_model: "gemini-transcribe-1"
    enabled: true
  - id: "gemini-3.8-flash-tts"
    upstream_model: "gemini-3.8-flash-tts"
    enabled: true
  - id: "gemini-3.8-flash-lite-tts"
    upstream_model: "gemini-3.8-flash-lite-tts"
    enabled: true
  - id: "gemini-live-duplex-1"
    upstream_model: "gemini-live-duplex-1"
    enabled: true
  - id: "gemini-4-live-translate"
    upstream_model: "gemini-4-live-translate"
    enabled: true
  - id: "gemini-omni-1.2-flash"
    upstream_model: "gemini-omni-1.2-flash"
    enabled: true
  - id: "gemini-embedding-2"
    upstream_model: "gemini-embedding-2"
    enabled: true
  - id: "lyria-4"
    upstream_model: "lyria-4"
    enabled: true
  - id: "genie-4"
    upstream_model: "genie-4"
    enabled: true
  - id: "deep-research-preview-04-2026"
    upstream_model: "deep-research-preview-04-2026"
    enabled: true

  # Cross-protocol aliases (clients receive their requested model name back)
  - id: "claude-sonnet-4-5"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "gpt-4o"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "whisper-1"
    upstream_model: "gemini-transcribe-1"
    enabled: true
  - id: "tts-1"
    upstream_model: "gemini-3.8-flash-tts"
    enabled: true
```

You can also discover live models directly from your Google accounts in the [Web Console](/management/web-console) under **Upstreams → Fetch Live Models**.

## Pinning a Token to a Specific Channel

If a team or project must stay strictly on one upstream (for example, an EU Google Cloud Gemini platform (Vertex AI) project for compliance or a dedicated paid AI Studio pool), set `pinned_upstream` on that client token. GemMux enforces `pinned_upstream` consistently across standard gateway inference, Audio (`/v1/audio/*`), and Live WebSocket flows:

```yaml
tokens:
  - id: "eu-app"
    name: "EU Compliance Service"
    key: "${EU_APP_TOKEN}"
    enabled: true
    pinned_upstream: "vertex-eu"
```

For multi-tenant `token_id` isolation, secret limits, and upstream proxy hardening details, see [Security, Deposits & Plugins](../reference/security-and-plugins.md).
