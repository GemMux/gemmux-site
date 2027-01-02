---
title: "Quick Start"
description: "Deploy GemMux in minutes via Docker Hub, prebuilt GitHub Release binaries, or building from source."
---

# Quick Start

Choose the installation method that best fits your machine or server. Every method runs the exact same self-contained server and built-in Web Console on port `8080`.

## Option 1: Docker Hub (Recommended for Servers)

### 1. Create a starter configuration

Download [`config.example.yaml`](https://raw.githubusercontent.com/GemMux/GemMux/main/config.example.yaml) as `config.yaml`, then add at least one Google AI Studio API key (or Google Cloud Gemini platform (Vertex AI) Service Account):

```bash
curl -fsSL https://raw.githubusercontent.com/GemMux/GemMux/main/config.example.yaml -o config.yaml
mkdir -p data plugins
```

### 2. Run with `docker run`

```bash
docker run -d \
  --name gemmux \
  --restart unless-stopped \
  -p 8080:8080 \
  -v "$(pwd)/config.yaml:/app/config.yaml" \
  -v "$(pwd)/data:/app/data" \
  -v "$(pwd)/plugins:/app/plugins" \
  elleryhe/gemmux:latest
```

### Or use Docker Compose

Save the following as `docker-compose.yml` and run `docker compose up -d`:

```yaml
services:
  gemmux:
    image: elleryhe/gemmux:latest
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

::: tip Passing Secrets via Environment Variables
You do not have to hardcode API keys in `config.yaml`. Put `${GEMINI_AISTUDIO_KEY}` in `config.yaml` and pass `-e GEMINI_AISTUDIO_KEY=...` (or an `env_file` in Docker Compose). See [Basic Configuration](/config/basic#secret-references).
:::

## Option 2: Prebuilt Binary (GitHub Releases)

GemMux distributes standalone zero-dependency binaries for Linux, macOS, and Windows (`amd64` and `arm64`) on the [GitHub Releases](https://github.com/GemMux/GemMux/releases) page:

1. Download the archive matching your OS and CPU architecture (`linux`, `darwin`, or `windows`).
2. Extract `gemmux` and `config.example.yaml`.
3. Copy `config.example.yaml` to `config.yaml` and launch:

```bash
cp config.example.yaml config.yaml
./gemmux --config config.yaml
```

You can also override the config path or listen port via environment variables:

```bash
GEMMUX_CONFIG=/etc/gemmux/config.yaml GEMMUX_LISTEN=":8080" ./gemmux
```

## Option 3: Build from Source

Requires **Go 1.26+** and **Bun** (for the embedded Web Console):

```bash
git clone https://github.com/GemMux/GemMux.git
cd GemMux

# 1. Build embedded Web Console
cd web && bun install && bun run build && cd ..

# 2. Build standalone binary
CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/gemmux ./cmd/gemmux

# 3. Copy starter config and run
cp config.example.yaml config.yaml
./bin/gemmux --config config.yaml
```

## First-Run Checklist

1. **Open the Web Console & Rotate the Default Secret**: Visit `http://127.0.0.1:8080/` and sign in with `server.admin_secret` (default: `gemmux-change-me`). Signing in with `gemmux-change-me` triggers a mandatory first-login rotation modal requiring a new secret of at least 8 characters, which atomically updates `config.yaml` and refreshes your session. See the [Web Console Guide](/management/web-console) for details.
2. **Add an Upstream Key**: Go to **Upstreams** in the [Web Console](/management/web-console) (or edit `config.yaml`) and enter a Google AI Studio key or Google Cloud Gemini platform (Vertex AI) credentials.
3. **Verify a Client**: Run a quick smoke test with Google's official [`gemini-api` CLI](/clients/gemini-api-cli):

```bash
gemini-api configure --server-url http://127.0.0.1:8080 --api-key gm-sk-local-dev
gemini-api generate --model gemini-4-neon "Say hello from GemMux."
```

## Next Steps

- Review all core settings in [Basic Configuration](/config/basic)
- Configure Free-to-Paid failover and Google Cloud Gemini platform (Vertex AI) in [Upstream Providers & Models](/config/upstreams)
- Learn Console v2 workflows in the [Web Console Guide](/management/web-console)
- Connect your tools in [Client Setup](/clients/gemini-api-cli)
