---
title: "SDK & Release Pipeline"
description: "Zero-dependency Go protocol packages (gemmux-sdk), embeddable pkg/server, cpa-translator rebasing, and multi-platform release artifacts."
---

# SDK & Release Pipeline

GemMux is structured so downstream Go projects can embed the full gateway or import stateless Google wire codecs independently without inheriting heavyweight dependencies.

## Zero-Dependency Google Protocol SDK (`sdk/` → `GemMux/gemmux-sdk` in v1.0)

Four stateless Go packages currently live under `sdk/` with **zero external dependencies** (pure Go standard library only—no SQLite, no `wazero`, no Wails):

| Package | Responsibility |
| :--- | :--- |
| `sdk/vertexnorm` | AI Studio ↔ Vertex AI payload normalization, regional endpoint builder (`global` / `us` / regional), and `gs://` `mimeType` injection |
| `sdk/resumable` | Google Resumable Upload protocol state machine (`X-Goog-Upload-*` headers, offset tracking, 4 KB magic-byte MIME verifier) |
| `sdk/audio` | Verbatim Whisper request/response codecs, `srt`/`vtt` timestamp formatters, and 24 kHz PCM → RIFF WAV header encoder |
| `sdk/live` | Live Interactions (`WSS /v1beta/interactions/live`) & `BidiGenerateContent` setup/usage/token frame helpers |

::: info Planned `v1.0` Standalone MIT Extraction
During `v1.0`, these four zero-dependency packages are scheduled to migrate into the standalone **MIT-licensed** repository **`GemMux/gemmux-sdk`** (`github.com/gemmux/gemmux-sdk`), while `GemMux/GemMux` imports it as a clean module dependency.
:::

## Embeddable Gateway Package (`pkg/server`)

Third-party Go applications and the isolated Wails desktop wrapper (`desktop/`) embed GemMux directly via `pkg/server` and register compile-time Track A Go plugins via `pkg/plugin` without duplicating server bootstrap logic.

## Maintaining `GemMux/cpa-translator`

[`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) (`MIT`) tracks upstream [`router-for-me/CLIProxyAPI`](https://github.com/router-for-me/CLIProxyAPI) while retaining strictly the Google (`Gemini` + `Interactions`) protocol translator packages plus GemMux's `SetExternalPreviousResponseResolver` hook. Use `scripts/prune-cpa-translator.sh` in the main repository when rebasing onto newer upstream releases.

## Build & Release Matrix

`.goreleaser.yaml` and `Dockerfile` build reproducible `CGO_ENABLED=0` binaries across:
- **OS / Arch**: `linux/amd64`, `linux/arm64`, `darwin/amd64`, `darwin/arm64`, `windows/amd64`, `windows/arm64`
- **Distribution Channels**: GitHub Releases (`checksums.txt`), Docker (`ghcr.io/gemmux/gemmux`), Homebrew Tap (`GemMux/homebrew-tap` with `brew services`), `npm` (`npx gemmux`), `PyPI` (`uvx gemmux`), `winget` (`GemMux.GemMux`), and native Wails desktop builds (`desktop/`).
