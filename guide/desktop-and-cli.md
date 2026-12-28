---
title: "Desktop & CLI Setup"
description: "Run GemMux as a native Wails desktop app and configure Claude Code, Codex CLI, and gemini-api CLI in one click."
---

# Desktop & CLI Setup

GemMux keeps its server binary strictly `CGO_ENABLED=0` by isolating native desktop bindings inside `desktop/go.mod`, while exposing a 1-click local CLI injector directly inside both the Desktop app and the embedded WebUI console.

## 1-Click Local CLI Injection

Under the **Plugins & CLI** tab of the embedded WebUI (`http://127.0.0.1:8080/`) or via `/api/admin/v1/desktop/*`, GemMux automatically discovers supported local AI coding tools:

| Client | Target Config File | Injected Configuration |
| :--- | :--- | :--- |
| **Claude Code** | `~/.claude/settings.json` | Points `ANTHROPIC_BASE_URL` to GemMux root origin and sets `ANTHROPIC_AUTH_TOKEN` to your selected `gm-sk-*` token |
| **Codex CLI** | `~/.codex/config.toml` | Configures GemMux as an OpenAI Responses/Chat provider with your `gm-sk-*` token |
| **`gemini-api` CLI** | `~/.config/gemini-api/config.json` | Sets `server_url` directly to GemMux root origin (no `/v1beta` suffix) and binds your `gm-sk-*` key |

### Safe Backup & Atomic Rollback

Before modifying any local CLI configuration file, `internal/desktop` creates a timestamped backup alongside the original file. Clicking **Restore** in the console (or calling `POST /api/admin/v1/desktop/restore`) restores the exact prior configuration byte-for-byte.

## Manual CLI Environment Variables

If you prefer shell exports instead of modifying config files:

```bash
# Claude Code (Anthropic Messages protocol)
export ANTHROPIC_BASE_URL="http://127.0.0.1:8080"
export ANTHROPIC_AUTH_TOKEN="gm-sk-local-dev"

# OpenAI / Codex SDKs
export OPENAI_BASE_URL="http://127.0.0.1:8080/v1"
export OPENAI_API_KEY="gm-sk-local-dev"

# Google GenAI SDK / gemini-api CLI (clean root domain!)
export GEMINI_API_KEY="gm-sk-local-dev"
gemini-api --server-url "http://127.0.0.1:8080" interact --model gemini-4-neon "Summarize Go memory model"
```

## Building the Native Wails Desktop App

The desktop wrapper shares the exact `pkg/server` engine as the headless binary without adding CGO dependencies to root `go.mod`:

```bash
cd desktop
wails build -tags desktop
```
