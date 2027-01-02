---
title: "Web Console"
description: "Operate GemMux Console v2: mandatory first-login secret rotation, seven views across three sidebar groups, Scope Budgets filtering, live upstream probes, Request Inspector, and raw config.yaml diffing."
---

# Web Console

Every GemMux binary embeds **Console v2** directly at `http://127.0.0.1:8080/` (no separate frontend server required). Sign in with `server.admin_secret` from your `config.yaml` to monitor live spend, manage upstream pools, issue client tokens, and edit configuration with atomic validation and hot reload.

::: tip Looking for Desktop App, 1-Click CLI Setup, or WASM Plugins?
See [Desktop, CLI & Plugins](/management/webui-and-plugins) for the native **GemMux Desktop** tray app, local CLI injection (`gemini-api`, Claude Code, Codex CLI), and the Community WASM Plugin Registry.
:::

## First-Login Mandatory Secret Rotation

If `server.admin_secret` in `config.yaml` is still set to the bootstrap default `gemmux-change-me`, signing into the Web Console opens a blocking **Default Admin Secret Detected** modal before any control-plane view is unlocked:

1. Enter a replacement admin secret of **at least 8 characters** and confirm it.
2. GemMux rejects secrets shorter than 8 characters, the default `gemmux-change-me`, or the redacted placeholder value.
3. Click **Update Admin Secret & Continue**. The backend (`POST /api/admin/v1/auth/change-secret`) atomically updates `server.admin_secret` in `config.yaml` and refreshes your active console session immediately without restarting the gateway.

::: warning Cannot Be Dismissed
You cannot access the Console views until `server.admin_secret` is rotated away from `gemmux-change-me` (either through the modal or by pre-configuring a strong secret or `${GEMMUX_ADMIN_SECRET}` in `config.yaml`).
:::

## Navigation, Layout & Guardrails

Console v2 organizes all seven views into **three sidebar groups**:

| Sidebar Group | View | Primary Purpose |
| :--- | :--- | :--- |
| **Operations** | **Overview** | Live spend, held concurrency deposits, Scope Budgets, Passive Key Pool Health, and settled Usage Ledger with Request Inspector |
| **Operations** | **Live & Files** | Active duplex Live sessions (15-second spend pulse), local staging disk usage, Google Cloud Storage (GCS) staging telemetry, and GCS Lifecycle warnings |
| **Routing & Governance** | **Upstreams** | Google AI Studio key pools and Google Cloud Gemini platform (Vertex AI) channel editors, live draft probes, `Fetch Live Models`, and per-channel budget bars |
| **Routing & Governance** | **Models & Pricing** | Explicit model onboarding allowlist, cross-protocol aliases, official multi-tier pricing table, and optional remote pricing sync |
| **Routing & Governance** | **Client Tokens** | Downstream `gm-sk-*` token issuance, budget caps, optional `pinned_upstream`, and copyable CLI quick-connect snippets |
| **Extensibility & Config** | **Plugins & CLI** | Track B `wazero` WASM sandbox management, Community WASM Plugin Registry, and 1-click local CLI config injector |
| **Extensibility & Config** | **config.yaml** | Raw `config.yaml` editor with schema validation, atomic save, dirty-state diff counts, and hot reload |

### Shell Controls & Safety Features

- **Collapsible Sidebar**: Collapse the left navigation rail to icon-only mode (persisted in `localStorage`) for wider tables on desktop, or open the slide-over drawer on mobile screens. An amber dot on **config.yaml** alerts you whenever unsaved YAML edits exist.
- **Persistent Light & Dark Theme**: Toggle between Light and Dark themes from the header; your choice persists in `localStorage` and defaults to your OS `prefers-color-scheme`.
- **Header Utilities**: One-click copy for the **Gateway Base URL**, a **5-second auto-refresh** toggle for live operational telemetry, manual refresh, and **Sign Out**.
- **Confirmation Dialogs (`ConfirmDialog`)**: Destructive or high-impact actions—such as deleting an upstream channel, uninstalling a WASM plugin, revoking a client token, resetting all dead keys, or discarding unsaved `config.yaml` edits—require explicit confirmation in a modal dialog (press `Esc` or click **Cancel** to abort safely).

## Overview

The **Overview** view is your real-time operations hub for spend, concurrency holds, upstream key health, and request-level auditing:

- **Scope Budgets (Click-to-Filter)**: Switch between **Summary**, **By Channel**, and **By Token** views to inspect daily spend vs. cap, monthly spend vs. cap, total spend, in-flight concurrency deposits, and sync/background slots. In **By Channel** or **By Token** mode, click any row to apply a `FILTERED` badge and automatically filter the **Usage Ledger** below to that channel or token (click again to clear).
- **Passive Key Pool Health & Inline Recovery**: Monitor every upstream credential's live state (`healthy`, `unverified`, `rpm_cooldown`, `rpd_sleep`, `dead`, `invalid`), error streak, and cooldown timestamp.
  - Click **`Reset Key`** on an individual dead, invalid, or cooled-down key to clear its error streak immediately.
  - Click **`Reset All Dead`** (guarded by a confirmation dialog) to clear error streaks across all dead/invalid credentials so the scheduler can probe them again.
- **Usage Ledger & `Request Inspector`**: Filter settled requests by token, channel, or model, then click any row to open the slide-over **`Request Inspector`** drawer (`Esc` to close). The drawer displays a copyable **Request ID**, Log ID, UTC timestamp, HTTP status, token, channel, backend family, model, service tier, full token breakdown (prompt, cached, cache write, output, thinking), grounding queries, live audio/video seconds, latency, and settled USD cost—plus one-click **`Filter by Token`** and **`Filter by Channel`** buttons.

## Upstreams

The **Upstreams** view manages both **Google AI Studio** key pools and **Google Cloud Gemini platform (Vertex AI)** channels (`service_account`, `adc`, and `express`):

- **Interactive Channel Editors**: Add, edit, enable/disable, or delete channels with priority, weight, proxy URL, multi-region GCS buckets, and per-channel budget limits without hand-editing YAML.
- **Live Probes on Saved & Unsaved Drafts**: Click **Test** on any saved channel—or run a live credential probe directly inside the channel editor before saving. During unsaved draft probes, GemMux expands `${ENV_VAR}` and `file://` references server-side so you can verify environment-backed credentials without writing plaintext secrets to disk.
- **`Fetch Live Models`**: Click **`Fetch Live Models`** on a channel card to query Google directly and discover currently available models for onboarding.
- **Inline Key Health & Verification Pills**: Each channel card displays an overall verification pill (`VERIFIED`, `INVALID`, `COOLDOWN`, `UNVERIFIED`, or `DISABLED`) alongside per-key status pills (`key_id: state`).
- **Budget Utilization Bars**: When a channel defines budget or concurrency caps, **Upstreams** renders live progress bars for **Daily**, **Monthly**, **Sync Slots**, and **BG Slots** directly on the channel card.

## `config.yaml`

The **`config.yaml`** view provides direct access to the raw configuration file on disk with built-in safeguards:

- **Dirty-State Pills & Line Diff Counts**: Displays a green **`SYNCED`** pill when the editor matches disk. As soon as you edit the file, the header switches to an amber **`UNSAVED CHANGES`** pill alongside live **`+added / -removed lines`** diff counts (and marks `config.yaml` in the sidebar).
- **Revert Guardrail**: Click **Revert** while dirty to open a confirmation dialog (**Discard unsaved config.yaml edits?**) showing the exact `+added / -removed` line counts before restoring the last loaded disk snapshot.
- **Atomic Validation & Hot Reload**: Clicking **Validate & Save config.yaml** validates the full YAML schema before atomically replacing `config.yaml` and hot-reloading the gateway—leaving comments and `${ENV_VAR}` / `file://` references intact.

## Other Console Views

- **Live & Files**: Track active bidirectional Live WebSocket / WebRTC sessions (settled every 15 seconds), local staging disk consumption (LRU eviction at 85%), Google Cloud Storage (GCS) active temp usage (48-hour active GC), and missing 2-day GCS Lifecycle rule warnings with copyable `gcloud` fix commands.
- **Models & Pricing**: Add or toggle explicit models and cross-protocol aliases (`claude-sonnet-4-5`, `gpt-4o`, `whisper-1`, `tts-1`), inspect official multi-tier pricing benchmarks, and trigger optional remote pricing sync.
- **Client Tokens**: Mint scoped `gm-sk-*` keys (plaintext shown once at creation), configure daily/monthly USD caps and optional `pinned_upstream`, revoke tokens (with confirmation), and copy ready-to-run `gemini-api`, Claude Code, and OpenAI snippets.
- **Plugins & CLI**: Hot-reload `./plugins/`, toggle or uninstall sandboxed `.wasm` modules, install verified plugins from the Community WASM Plugin Registry, and run 1-click local CLI config injection or restoration. See [Desktop, CLI & Plugins](/management/webui-and-plugins) for step-by-step plugin and desktop instructions.
