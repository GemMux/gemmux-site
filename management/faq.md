---
title: "Troubleshooting & FAQ"
description: "Quick solutions for the most common HTTP error codes, proxy issues, gemini-api auth precedence, and Google Cloud Gemini platform (Vertex AI) routing behaviors."
---

# Troubleshooting & FAQ

## Common Error Codes

### HTTP `401 Unauthorized`

- **Check the token value**: Verify the client key matches an enabled entry in `tokens:` (`gm-sk-*`).
- **`gemini-api` CLI using the wrong key**: An exported `GEMINI_API_KEY` environment variable overrides `~/.config/gemini-api/config.yaml` and the OS keychain. Run `gemini-api whoami` to see which source won, then `unset GEMINI_API_KEY` if needed.

### HTTP `404 Not Found` on a Valid Google Model

- **Model not enabled in allowlist**: GemMux blocks unlisted models by default to prevent accidental spend. Add the model under `models:` in `config.yaml` (or enable it in the [Web Console](/management/web-console) under **Models & Pricing**).
- **Testing brand-new Day-0 models**: Set `allow_unlisted_models: true` on an **AI Studio** channel. Note that Google Cloud Gemini platform (Vertex AI) channels intentionally remain strictly allowlisted to prevent accidental cloud billing.
- **Polling a stateful ID (`interactions/{id}`, `batches/{id}`)**: If GemMux's SQLite database was wiped between creating and polling a background job, GemMux cannot look up which Google project owns that ID. Always persist `./data/gemmux.db` (or use PostgreSQL in clustered deployments).

### HTTP `413 Request Entity Too Large`

- Standard JSON endpoints enforce `server.request_max_bytes` (default `100 MiB`).
- `/v1beta/decisions` enforces a separate, larger limit `server.decisions_max_bytes` (default `110 MiB`).
- For videos, long audio, or large PDFs, upload via `/upload/v1beta/files` (`gemini-api files upload <file> --wait`) instead of inline Base64—this supports files up to `2 GiB` (`50 MiB` for PDFs).

### HTTP `422 Unprocessable Entity` on Live WebRTC

- Direct WebRTC media (`:webrtc` / `/auth_tokens`) uses direct UDP and cannot traverse an HTTP or SOCKS5 `proxy_url`.
- When your channel uses a proxy, GemMux intentionally returns `422` so clients fall back to `WSS /v1beta/interactions/live` (which tunnels smoothly over your configured proxy).

### HTTP `429 Too Many Requests`

Check the response message to distinguish between two causes:
1. **GemMux Budget or Concurrency Cap**: Your channel or token reached `daily_usd`, `monthly_usd`, `max_concurrency`, or `max_bg_concurrency`. Check live spend and held deposits on the [Web Console](/management/web-console) **Overview** page (or raise limits in `config.yaml`).
2. **All Upstream Keys Cooling Down**: Every eligible Google key returned `429`. RPM-limited keys recover automatically within `15–120s`; RPD-exhausted keys wait until Pacific Midnight (`America/Los_Angeles`). Add a paid AI Studio or Google Cloud Gemini platform (Vertex AI) channel at a lower priority (`priority: 1` or `2`) for seamless fallback.

## Frequently Asked Questions

### Why did `gemini-decision-1` skip my Gemini platform (Vertex AI) channel?

Google only offers `gemini-decision-1` on Google AI Studio (Google Cloud Gemini platform / formerly Vertex AI only serves `gemini-decision-2`). GemMux automatically keeps `gemini-decision-1` on AI Studio channels so you never get spurious cloud `404` errors.

### Why didn't my prompt hit Gemini 4's 95% prefix cache?

Prefix caching requires identical leading bytes across turns (`4,096+` tokens). Make sure:
1. You are calling native Google endpoints (`gemini-api` CLI or Google GenAI SDKs) rather than translating through `/v1/chat/completions` when maximum caching matters.
2. You have not configured `overrides` (`force_set` / `default_set` / `strip_paths`) or a request-mutating WASM plugin (like `dlp-mask` or `hotwords`) that rewrites the request JSON on every turn.

### Will editing settings in the Web Console erase my YAML comments or `${ENV_VAR}` secrets?

No. GemMux updates `config.yaml` structurally while preserving your comments and `${ENV_VAR}` / `file://` secret placeholders intact.

### Does GemMux support non-official OAuth or consumer subscription scraping?

No. GemMux only supports official Google AI Studio (Gemini Developer API) keys and official Google Cloud Gemini platform (formerly Vertex AI) credentials (`service_account`, `adc`, and `express`).
