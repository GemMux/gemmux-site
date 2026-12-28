---
title: "Quick Start"
description: "Deploy GemMux via Docker, prebuilt zero-CGO binaries, Homebrew, npx, uvx, winget, or compile from source."
---

# Quick Start

GemMux ships as a single `CGO_ENABLED=0` binary containing the gateway server, pure-Go SQLite WAL engine, `wazero` WASM runtime, and embedded React 19 console.

## 1. Prepare `config.yaml`

Copy [`config.example.yaml`](https://github.com/GemMux/GemMux/blob/main/config.example.yaml) to `config.yaml` and replace at least two fields:
- `server.admin_secret` — Administrator password for the embedded WebUI and `/api/admin/v1/*`.
- `upstreams.aistudio[0].keys[0].api_key` — Your Google AI Studio API key (or enable a Vertex AI channel).

## 2. Run with Docker (Recommended)

### Docker Run

```bash
docker run -d \
  --name gemmux \
  --restart unless-stopped \
  -p 8080:8080 \
  -v "$(pwd)/config.yaml:/app/config.yaml:ro" \
  -v "$(pwd)/data:/app/data" \
  -v "$(pwd)/plugins:/app/plugins" \
  ghcr.io/gemmux/gemmux:latest
```

### Docker Compose

```yaml
services:
  gemmux:
    image: ghcr.io/gemmux/gemmux:latest
    container_name: gemmux
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - ./config.yaml:/app/config.yaml
      - ./data:/app/data
      - ./plugins:/app/plugins
    environment:
      TZ: America/Los_Angeles
```

::: tip Mount `config.yaml` read-write for WebUI edits
If you want to edit upstreams, models, or client tokens directly from the embedded WebUI console (which writes atomically and triggers `fsnotify` hot-reload), mount `./config.yaml:/app/config.yaml` without `:ro`.
:::

## 3. Package Managers & Prebuilt Binaries

GemMux provides zero-dependency launchers and native packages for macOS, Linux, and Windows:

```bash
# Homebrew (macOS / Linux)
brew install GemMux/tap/gemmux
brew services start gemmux

# Node.js launcher (downloads verified release binary automatically)
npx gemmux --config config.yaml

# Python uvx launcher
uvx gemmux --config config.yaml

# Windows Winget
winget install GemMux.GemMux
```

## 4. Build from Source

Requires Go 1.24+ and Bun (or Node.js 22+) for the embedded frontend:

```bash
git clone https://github.com/GemMux/GemMux.git
cd GemMux

# 1. Build embedded React console
cd web && bun install && bun run build && cd ..

# 2. Build zero-CGO single binary
CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/gemmux ./cmd/gemmux

# 3. Start GemMux
cp config.example.yaml config.yaml
./bin/gemmux --config config.yaml
```

## 5. Verify & Open Console

1. Open `http://127.0.0.1:8080/` in your browser and unlock with `server.admin_secret`.
2. Send a quick OpenAI-compatible smoke request using your downstream token (`gm-sk-local-dev` in the example config):

```bash
curl http://127.0.0.1:8080/v1/chat/completions \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-4-neon",
    "messages": [{"role": "user", "content": "Hello GemMux!"}]
  }'
```

Next: configure [Desktop & CLI Setup](/guide/desktop-and-cli) or explore every field in [Configuration & Proxy](/guide/configuration).
