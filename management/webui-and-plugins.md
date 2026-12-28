---
title: "Web Console, Desktop & Plugins"
description: "Manage channels, budgets, active Live sessions, 1-click CLI setup, and community WASM plugins from the built-in browser dashboard or desktop app."
---

# Web Console, Desktop & Plugins

Every GemMux binary includes a built-in browser console served at `http://127.0.0.1:8080/` (no separate frontend server needed). Sign in with `server.admin_secret` from your `config.yaml`.

## What You Can Do in the Web Console

- **Dashboard**: View today's and this month's spend across every channel and token, live active concurrency deposits, prefix-cache savings, and real-time `429` cooldown status for every API key.
- **Channels & Models**: Add or toggle AI Studio / Vertex AI channels, test upstream connectivity, click **Fetch from Upstream** to discover live Google models, and enable/disable models or aliases without editing YAML by hand.
- **Tokens & Budgets**: Mint scoped `gm-sk-*` tokens with custom model allowlists, optional `pinned_upstream`, daily/monthly USD caps, and webhook alerts.
- **Usage Logs**: Inspect recent settled requests with exact input, cached, output, thinking, and video token breakdowns and settled USD.
- **Files & Live**: Monitor local staging disk usage, active Vertex GCS staging bytes, GCS Lifecycle warnings (with copyable `gcloud` fix commands), and active Live WebSocket sessions.
- **Config YAML Editor**: Edit raw `config.yaml` directly in the browser with schema validation and instant hot reload.

## 1-Click Local CLI Setup

Open **Plugins & CLI** in the Web Console to detect local developer tools on your workstation:
- **Google `gemini-api` CLI** (`~/.config/gemini-api/config.yaml`)
- **Claude Code** (`~/.claude/settings.json`)
- **Codex CLI** (`~/.codex/config.toml`)

Click **Inject** to back up your original config and point the tool at your local GemMux gateway and selected `gm-sk-*` token. Click **Restore** at any time to revert cleanly to the saved backup.

## Desktop Tray App (Optional)

If you prefer a native desktop window with a system tray icon instead of running a terminal daemon, download the **GemMux Desktop** bundle (`macOS Universal`, `Windows`, or `Linux`) from [GitHub Releases](https://github.com/GemMux/GemMux/releases). It embeds the exact same GemMux gateway and Web Console.

## Installing Community Plugins (No Restart Required)

GemMux supports lightweight, sandboxed `.wasm` plugins that can mask sensitive PII, inject domain instructions, or forward custom billing events—without touching large binary file uploads or Live audio streams.

### 1-Click Install from the Web Console

1. Open **Plugins & CLI → Community WASM Plugin Registry**.
2. Browse verified official plugins from [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins):
   - **`dlp-mask`** — Redacts emails, API keys, and sensitive patterns from prompts before sending them to Google.
   - **`hotwords`** — Injects project-specific instructions or terminology hints.
   - **`billing-webhook`** — Pushes custom JSON billing notifications to your allowlisted endpoint after requests settle.
3. Click **Install**. GemMux downloads the plugin, verifies its SHA-256 checksum strictly against the registry manifest, and hot-loads it immediately.
4. Use the toggle switch or **Uninstall** button to enable, pause, or remove any plugin with zero downtime.

::: tip Want to Write Your Own Plugin?
See [Security, Deposits & Plugins](/reference/security-and-plugins) in the Architecture Manual for the Go and WASI WASM plugin developer guides.
:::
