---
title: "快速开始"
description: "通过 Docker、预编译零 CGO 二进制、Homebrew、npx、uvx、winget 或源码快速部署 GemMux。"
---

# 快速开始

GemMux 以单个 `CGO_ENABLED=0` 可执行文件交付，内置网关引擎、纯 Go SQLite WAL 账本、`wazero` WASM 插件沙箱与嵌入式 React 19 控制台。

## 1. 准备 `config.yaml`

复制主仓库中的 [`config.example.yaml`](https://github.com/GemMux/GemMux/blob/main/config.example.yaml) 为 `config.yaml`，至少修改两处配置：
- `server.admin_secret` — 控制台与 `/api/admin/v1/*` 管理密钥。
- `upstreams.aistudio[0].keys[0].api_key` — 你的 Google AI Studio API Key（或启用 Vertex AI 通道）。

## 2. 使用 Docker 部署（推荐）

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

::: tip 如需在 WebUI 在线编辑配置，请去掉 `:ro`
GemMux 内嵌控制台支持在线增删上游、白名单模型与下游 Token，并以原子写入触发 `fsnotify` 热重载。如需启用此能力，请将 `./config.yaml:/app/config.yaml` 以可读写方式挂载。
:::

## 3. 包管理器与零依赖启动器

```bash
# Homebrew（macOS / Linux，支持 brew services 后台守护）
brew install GemMux/tap/gemmux
brew services start gemmux

# Node.js 零依赖启动器（自动下载校验对应平台二进制）
npx gemmux --config config.yaml

# Python uvx 启动器
uvx gemmux --config config.yaml

# Windows Winget
winget install GemMux.GemMux
```

## 4. 从源码编译

需准备 Go 1.24+ 与 Bun（或 Node.js 22+）构建内嵌前端：

```bash
git clone https://github.com/GemMux/GemMux.git
cd GemMux

# 1. 构建嵌入式 React 控制台
cd web && bun install && bun run build && cd ..

# 2. 编译零 CGO 单二进制
CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/gemmux ./cmd/gemmux

# 3. 复制配置并启动
cp config.example.yaml config.yaml
./bin/gemmux --config config.yaml
```

## 5. 验证启动并进入控制台

1. 浏览器打开 `http://127.0.0.1:8080/`，输入 `server.admin_secret` 解锁控制台。
2. 使用示例配置中的下游密钥 `gm-sk-local-dev` 发起一次 OpenAI 兼容冒烟请求：

```bash
curl http://127.0.0.1:8080/v1/chat/completions \
  -H "Authorization: Bearer gm-sk-local-dev" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-4-neon",
    "messages": [{"role": "user", "content": "你好 GemMux！"}]
  }'
```

下一步：查看 [桌面端与 CLI 一键配置](/zh/guide/desktop-and-cli) 或查阅完整的 [配置文件与代理](/zh/guide/configuration)。
