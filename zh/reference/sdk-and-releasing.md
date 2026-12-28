---
title: "零依赖 SDK 与发布流程"
description: "零依赖 Google 原生协议 Go 工具包（gemmux-sdk）、可嵌入 pkg/server、cpa-translator 上游同步与跨平台发布矩阵。"
---

# 零依赖 SDK 与发布流程

GemMux 在模块分层上确保外部 Go 项目既可以完整嵌入网关引擎，也可以按需独立复用 Google 原生协议编解码器，而不被 SQLite、`wazero` 或 Wails 依赖拖累。

## 零依赖 Google 原生协议 SDK（`sdk/` → v1.0 独立为 `GemMux/gemmux-sdk`）

当前位于主仓库 `sdk/` 下的四个无状态包仅依赖 Go 标准库（**0 外部依赖**）：

| 包名 | 职责 |
| :--- | :--- |
| `sdk/vertexnorm` | AI Studio ↔ Vertex AI 负载外科手术归一化、区域端点生成（`global` / `us` / 区域）与 `gs://` `mimeType` 注入 |
| `sdk/resumable` | Google Resumable Upload 协议状态机（`X-Goog-Upload-*` 响应头、偏移量校验与 4 KB 魔数 MIME 嗅探） |
| `sdk/audio` | `verbatim` Whisper 请求响应编解码、`srt`/`vtt` 时间轴格式化与 24 kHz PCM → RIFF WAV 实时封装 |
| `sdk/live` | Live Interactions（`WSS /v1beta/interactions/live`）与 `BidiGenerateContent` 握手、用量与 Token 帧编解码 |

::: info 计划于 `v1.0` 拆出独立 MIT 仓库
在 `v1.0` 阶段，这四个零依赖包将整体迁出至独立 **MIT 协议**仓库 **`GemMux/gemmux-sdk`**（`github.com/gemmux/gemmux-sdk`），主仓库 `GemMux/GemMux` 通过标准 Go Module 依赖引用。
:::

## 可嵌入网关包（`pkg/server`）

第三方 Go 应用与隔离在 `desktop/` 下的 Wails 桌面端均可直接导入 `pkg/server` 启动网关实例，并通过 `pkg/plugin` 注册编译期 Track A 原生插件。

## 维护 `GemMux/cpa-translator`

[`GemMux/cpa-translator`](https://github.com/GemMux/cpa-translator)（`MIT`）追踪上游 [`router-for-me/CLIProxyAPI`](https://github.com/router-for-me/CLIProxyAPI)，仅保留 Google（`Gemini` + `Interactions`）协议转换包并附加 `SetExternalPreviousResponseResolver` 粘性解析钩子。后续跟随上游新版本同步时，可直接运行主仓库中的 `scripts/prune-cpa-translator.sh`。

## 跨平台构建与分发矩阵

通过 `.goreleaser.yaml` 与多阶段 `Dockerfile` 输出可复现的 `CGO_ENABLED=0` 产物：
- **目标平台**：`linux/amd64`、`linux/arm64`、`darwin/amd64`、`darwin/arm64`、`windows/amd64`、`windows/arm64`
- **分发渠道**：GitHub Releases（含 `checksums.txt`）、Docker（`ghcr.io/gemmux/gemmux`）、Homebrew Tap（`GemMux/homebrew-tap` + `brew services`）、`npm`（`npx gemmux`）、`PyPI`（`uvx gemmux`）、`winget`（`GemMux.GemMux`）及独立 Wails 桌面包（`desktop/`）。
