---
title: "Desktop, CLI & Plugins"
description: "Configure local developer CLIs in one click, run the optional GemMux Desktop tray app, and install sandboxed community WASM plugins without restarting."
---

# Desktop, CLI & Plugins

::: tip Looking for the Built-In Web Console Guide?
All **Console v2** workflows—including mandatory first-login rotation of `gemmux-change-me`, all seven views across three sidebar groups, Scope Budgets filtering, live upstream probes, Request Inspector, and raw `config.yaml` diffing—now live in the dedicated **[Web Console Guide](/management/web-console)**.
:::

## 1-Click Local CLI Setup

Open **Plugins & CLI** in the [Web Console](/management/web-console) to detect local developer tools on your workstation:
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
