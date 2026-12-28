---
title: "SDK & Release Pipeline"
description: "Zero-dependency Go protocol module (gemmux-sdk v1.0.1), embeddable pkg/server, cpa-translator rebasing, and Docker Hub + GoReleaser CI/CD."
---

# SDK & Release Pipeline

GemMux is modularized so downstream Go projects can embed the full gateway (`pkg/server`) or import stateless Google wire codecs (`github.com/gemmux/gemmux-sdk`) without inheriting heavyweight dependencies.

## Zero-Dependency Google Protocol SDK ([`GemMux/gemmux-sdk`](https://github.com/GemMux/gemmux-sdk))

Four stateless Go packages live in the standalone **MIT-licensed** module `github.com/gemmux/gemmux-sdk` (`v1.0.1`) with **zero external dependencies** (pure Go standard library only—no SQLite, no `wazero`, no Wails):

| Package | Responsibility |
| :--- | :--- |
| `vertexnorm` | AI Studio ↔ Vertex AI payload normalization, regional endpoint builder (`global` / `us` / `eu` + `aiplatform.{us\|eu}.rep.googleapis.com` for `/v1beta/decisions`), `RegionForModel`, `IsDecisionV1Model`, and `gs://` `mimeType` injection |
| `resumable` | Google Resumable Upload protocol state machine (`X-Goog-Upload-*` headers, offset tracking, 4 KB magic-byte MIME verifier) |
| `audio` | Verbatim Whisper request/response codecs, `srt`/`vtt` timestamp formatters, and 24 kHz PCM → RIFF WAV header encoder |
| `live` | Live Interactions (`WSS /v1beta/interactions/live`) & `BidiGenerateContent` setup/usage/token and `BuildCompleteFrame` helpers |

Install independently in any Go project:

```bash
go get github.com/gemmux/gemmux-sdk@v1.0.1
```

## Embeddable Gateway Package (`pkg/server`)

Third-party Go applications and the isolated Wails desktop wrapper (`desktop/`) embed GemMux directly via `pkg/server` and register compile-time Track A Go plugins via `pkg/plugin` without duplicating bootstrap code.

## Maintaining `GemMux/cpa-translator`

[`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator) (`MIT`) tracks upstream [`router-for-me/CLIProxyAPI`](https://github.com/router-for-me/CLIProxyAPI) while retaining strictly the Google (`Gemini` + `Interactions`) translator packages plus GemMux's `SetExternalPreviousResponseResolver` hook. Use `scripts/prune-cpa-translator.sh` in the main repository when rebasing onto newer upstream releases.

## Build & Release Matrix

`.github/workflows/release.yml`, root `VERSION`, and `Dockerfile` build reproducible `CGO_ENABLED=0` artifacts automatically whenever a PR bumping `VERSION` is merged into `main` (or on explicit `v*.*.*` tag pushes / `workflow_dispatch`):
- **Prebuilt Zero-CGO Binaries (GitHub Releases)**: `linux/amd64`, `linux/arm64`, `darwin/amd64`, `darwin/arm64`, `windows/amd64`, `windows/arm64` packaged with unified `checksums.txt` and release notes extracted from `CHANGELOG.md`.
- **Multi-Arch Docker Images (Docker Hub)**: Published as `linux/amd64` and `linux/arm64` manifests to Docker Hub (`elleryhe/gemmux:latest` by default; configured via `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, and optional `vars.DOCKERHUB_REPO`).
- **Wails Desktop Bundles**: Built in isolated `desktop/go.mod` for `darwin/universal`, `windows/amd64`, and `linux/amd64` (`webkit2_41`) and attached to the same atomic GitHub Release.
- **4-SDK Contract Regression Suite (`test/contract`)**: Runs under `go test -race ./...` in CI verifying Native GenAI Fast-Path, Interactions affinity, OpenAI Chat/Audio, Anthropic streaming, explicit allowlist, and `/metrics`.
