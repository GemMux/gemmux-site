---
title: "SDK & Release Pipeline"
description: "Zero-dependency Go protocol packages (gemmux-sdk), embeddable pkg/server, cpa-translator rebasing, and multi-platform release artifacts."
---

# SDK & Release Pipeline

GemMux is structured so downstream Go projects can embed the full gateway or import stateless Google wire codecs independently without inheriting heavyweight dependencies.

## Zero-Dependency Google Protocol SDK ([`GemMux/gemmux-sdk`](https://github.com/GemMux/gemmux-sdk))

Four stateless Go packages live in the standalone **MIT-licensed** module `github.com/gemmux/gemmux-sdk` (`v1.0.0`) with **zero external dependencies** (pure Go standard library only—no SQLite, no `wazero`, no Wails):

| Package | Responsibility |
| :--- | :--- |
| `vertexnorm` | AI Studio ↔ Vertex AI payload normalization, regional endpoint builder (`global` / `us` / regional), and `gs://` `mimeType` injection |
| `resumable` | Google Resumable Upload protocol state machine (`X-Goog-Upload-*` headers, offset tracking, 4 KB magic-byte MIME verifier) |
| `audio` | Verbatim Whisper request/response codecs, `srt`/`vtt` timestamp formatters, and 24 kHz PCM → RIFF WAV header encoder |
| `live` | Live Interactions (`WSS /v1beta/interactions/live`) & `BidiGenerateContent` setup/usage/token frame helpers |

Install independently in any Go project:

```bash
go get github.com/gemmux/gemmux-sdk@v1.0.0
```

## Embeddable Gateway Package (`pkg/server`)

Third-party Go applications and the isolated Wails desktop wrapper (`desktop/`) embed GemMux directly via `pkg/server` and register compile-time Track A Go plugins via `pkg/plugin` without duplicating server bootstrap logic.

## Maintaining `GemMux/cpa-translator`

[`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) (`MIT`) tracks upstream [`router-for-me/CLIProxyAPI`](https://github.com/router-for-me/CLIProxyAPI) while retaining strictly the Google (`Gemini` + `Interactions`) protocol translator packages plus GemMux's `SetExternalPreviousResponseResolver` hook. Use `scripts/prune-cpa-translator.sh` in the main repository when rebasing onto newer upstream releases.

## Build & Release Matrix

`.goreleaser.yaml` and `Dockerfile` build reproducible `CGO_ENABLED=0` binaries across:
- **OS / Arch**: `linux/amd64`, `linux/arm64`, `darwin/amd64`, `darwin/arm64`, `windows/amd64`, `windows/arm64`
- **Distribution Channels**: GitHub Releases (`checksums.txt`), Docker (`ghcr.io/gemmux/gemmux`), Homebrew Tap (`GemMux/homebrew-tap` with `brew services`), `npm` (`npx gemmux`), `PyPI` (`uvx gemmux`), `winget` (`GemMux.GemMux`), and native Wails desktop builds (`desktop/`).
