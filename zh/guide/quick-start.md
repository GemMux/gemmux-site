---
title: "快速开始"
description: "通过 Docker Hub、GitHub Releases 预编译二进制或源码编译快速部署并启动 GemMux。"
---

# 快速开始

选择最适合你服务器或本机环境的安装方式。所有方式启动的都是同一套内置浏览器控制台的服务，默认监听 `8080` 端口。

## 方式一：Docker Hub（推荐用于服务器部署）

### 1. 准备初始配置文件

下载示例配置 [`config.example.yaml`](https://raw.githubusercontent.com/GemMux/GemMux/main/config.example.yaml) 并保存为 `config.yaml`，填入至少一个 Google AI Studio API Key（或 Google Cloud Gemini 平台（原 Vertex AI）凭据）：

```bash
curl -fsSL https://raw.githubusercontent.com/GemMux/GemMux/main/config.example.yaml -o config.yaml
mkdir -p data plugins
```

### 2. 使用 `docker run` 启动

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

### 或使用 Docker Compose

保存为 `docker-compose.yml` 后执行 `docker compose up -d`：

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

::: tip 通过环境变量注入密钥
不必在 `config.yaml` 中硬编码明文 API Key。你可以在配置里写 `${GEMINI_AISTUDIO_KEY}`，再通过 Docker `-e` 或 `env_file` 传入真实密钥。详见 [基础配置 — 密钥占位符](/zh/config/basic#secret-references)。
:::

## 方式二：下载预编译二进制（GitHub Releases）

前往 [GitHub Releases](https://github.com/GemMux/GemMux/releases) 下载对应操作系统与 CPU 架构（Linux / macOS / Windows，`amd64` / `arm64`）的无依赖压缩包：

1. 解压得到 `gemmux` 可执行文件与 `config.example.yaml`。
2. 复制示例配置并启动：

```bash
cp config.example.yaml config.yaml
./gemmux --config config.yaml
```

也可通过环境变量覆盖配置文件路径与监听端口：

```bash
GEMMUX_CONFIG=/etc/gemmux/config.yaml GEMMUX_LISTEN=":8080" ./gemmux
```

## 方式三：从源码编译

需要本机安装 **Go 1.26+** 与 **Bun**（用于构建嵌入式 Web 控制台）：

```bash
git clone https://github.com/GemMux/GemMux.git
cd GemMux

# 1. 构建嵌入式 Web 控制台
cd web && bun install && bun run build && cd ..

# 2. 编译零 CGO 独立二进制
CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/gemmux ./cmd/gemmux

# 3. 复制配置并启动
cp config.example.yaml config.yaml
./bin/gemmux --config config.yaml
```

## 首次启动检查清单

1. **登录 Web 控制台并轮换默认密钥**：浏览器打开 `http://127.0.0.1:8080/`，使用 `config.yaml` 中的 `server.admin_secret` 登录（默认 `gemmux-change-me`）。使用默认密钥登录时会触发强制轮换弹窗，要求设置至少 8 位的新管理密钥，提交后会自动原子更新 `config.yaml` 并刷新当前会话。详见 [Web 控制台指南](/zh/management/web-console)。
2. **添加上游凭据**：在 [Web 控制台](/zh/management/web-console) 的 **Upstreams** 页面（或直接编辑 `config.yaml`）填入你的 AI Studio API Key 或 Google Cloud Gemini 平台（原 Vertex AI）Service Account。
3. **验证客户端连通性**：用 Google 官方 [`gemini-api` CLI](/zh/clients/gemini-api-cli) 做一次快速测试：

```bash
gemini-api configure --server-url http://127.0.0.1:8080 --api-key gm-sk-local-dev
gemini-api generate --model gemini-4-neon "你好，请确认 GemMux 连通正常。"
```

## 下一步

- 熟悉核心参数与代理配置：[基础配置](/zh/config/basic)
- 配置免费/付费分级池与 Google Cloud Gemini 平台（原 Vertex AI）：[上游渠道与模型](/zh/config/upstreams)
- 了解 Console v2 日常运维操作：[Web 控制台指南](/zh/management/web-console)
- 按工具接入你的开发环境：[客户端接入](/zh/clients/gemini-api-cli)
