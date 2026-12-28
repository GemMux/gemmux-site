---
title: "配置文件与代理"
description: "config.yaml 完整配置说明：AI Studio 与 Vertex AI 通道边界、统一 SOCKS5/HTTP(S) 代理、显式模型白名单与 fsnotify 热重载。"
---

# 配置文件与代理

GemMux 严格区分**声明式配置文件**（`config.yaml`，通过 `fsnotify` 零停机热重载）与**运行时交易状态**（SQLite WAL 账本、粘性表与文件注册表）。

## 最小可运行示例

```yaml
server:
  listen: ":8080"
  admin_secret: "replace-with-strong-secret"
  sqlite_path: "./data/gemmux.db"
  request_max_bytes: 104857600 # 100 MiB

upstreams:
  aistudio:
    - id: "aistudio-free-pool"
      name: "AI Studio Free Keys"
      enabled: true
      priority: 0
      weight: 1
      base_url: "https://generativelanguage.googleapis.com"
      proxy_url: "" # 支持 socks5h://127.0.0.1:1080 或 http://127.0.0.1:7890
      keys:
        - id: "free-key-1"
          api_key: "AIzaSy-REPLACE-ME"
          project_id: "aistudio-proj-1"
          tier: "free" # free | paid
          enabled: true

  vertex:
    - id: "vertex-prod"
      name: "Vertex AI Enterprise Fallback"
      enabled: false
      priority: 2
      weight: 1
      project_id: "my-gcp-project"
      default_location: "global" # gemini-transcribe-1 自动切换至 "us"
      gcs_bucket: "my-gemmux-tmp-bucket"
      proxy_url: "" # 推理、OAuth2 换票、GCS 与 WebSocket 统一走此代理
      auth_type: "service_account" # service_account | adc | express
      credentials_file: "./service-account.json"
      budget:
        daily_usd: 20.0
        monthly_usd: 200.0
        max_concurrency: 20
        max_bg_concurrency: 3
        webhooks:
          - url: "https://example.com/webhook"
            format: "generic" # generic | feishu | telegram | slack
            thresholds: [50, 80, 100]
```

## 上游通道架构边界

| 后端体系 | 自定义 `base_url` | `proxy_url`（`socks5` / `socks5h` / `http` / `https`） | 鉴权方式 |
| :--- | :--- | :--- | :--- |
| **Google AI Studio** | 支持（默认 `https://generativelanguage.googleapis.com`） | REST、Files 与 WebSocket 全面支持 | 多 Key 池（区分 `free` / `paid` 档位） |
| **Google Cloud Vertex AI** | **刻意禁止**（始终直连官方区域 `googleapis.com`） | 推理、OAuth2 换票、GCS REST 上传删除与 Live WebSocket 统一代理 | `service_account` JSON、GCP `adc` 或 `express` Key |

::: warning 为何 Vertex AI 不允许自定义 `base_url`
Vertex AI 的多区域调度（`global`、`us`、`us-central1` 等）、GCS 存储 REST 接口与 Google OAuth2 令牌交换强依赖官方 `googleapis.com` 域名体系。在受限网络环境中，请直接为 Vertex 通道配置 `proxy_url`，GemMux 会将所有子链路统一通过该代理隧道转发。
:::

## 分布式存储、可观测性、Files、Live 与插件配置项

```yaml
# 可选多副本集群存储（默认零依赖本地 SQLite WAL）
storage:
  driver: "sqlite"                  # sqlite | postgres
  postgres_dsn: ""                  # 例：postgres://user:pass@localhost:5432/gemmux?sslmode=disable
  redis_url: ""                     # 例：redis://127.0.0.1:6379/0（Redis Lua 原子并发押金闸门）
  redis_key_prefix: "gemmux:"
  redis_lease_ttl_sec: 900

# 可选 OpenTelemetry 链路/指标与 Prometheus /metrics 抓取端点
telemetry:
  enabled: false
  service_name: "gemmux"
  otlp_endpoint: ""                 # 例：http://127.0.0.1:4318
  insecure: true
  sample_ratio: 1.0
  prometheus_enabled: true
  prometheus_path: "/metrics"

files:
  temp_dir: "./data/files"
  max_local_bytes: 21474836480      # 本地暂存 20 GiB 上限（85% 水位 LRU 淘汰已上推文件）
  max_file_bytes: 2147483648        # 单文件上限 2 GiB
  max_pdf_bytes: 52428800           # 单 PDF 上限 50 MiB
  gcs_max_active_bytes: 53687091200 # Vertex GCS 活跃总容量上限 50 GiB
  retention_hours: 48
  upload_idle_min: 30
  gcs_prefix: "gemmux-tmp/"

live:
  max_session_minutes: 30
  silence_timeout_sec: 90
  billing_pulse_sec: 15
  allow_webrtc_direct: true         # 通道配置 proxy_url 时自动禁用

plugins:
  dir: "./plugins"
  registry_url: "https://raw.githubusercontent.com/GemMux/gemmux-plugins/main/index.json"
  timeout_ms: 500
  max_memory_pages: 256             # 16 MiB 线性内存沙箱上限（256 × 64 KiB）
  entries: []                       # 自动发现 *.wasm 及可选 <name>.json 清单
```

## 显式模型准入白名单与跨协议别名

GemMux 默认拦截未在 `models:` 中显式启用（`enabled: true`）的任何模型，防止客户端意外调用未经核准的高价预览版模型。你可以在 WebUI 点击 **Fetch Models** 一键拉取 Google 实时模型列表，或手动配置跨协议映射别名：

```yaml
models:
  - id: "gemini-4-neon"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "whisper-1"
    upstream_model: "gemini-transcribe-1"
    enabled: true
  - id: "tts-1"
    upstream_model: "gemini-3.8-flash-tts"
    enabled: true
  - id: "claude-sonnet-4-5"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "gpt-4o"
    upstream_model: "gemini-4-neon"
    enabled: true
```

当下游客户端使用 `claude-sonnet-4-5` 或 `gpt-4o` 等别名时，GemMux 会在上游映射为目标模型，并在响应体及 SSE 流中自动回填原始别名。

## 下游 Token 与参数覆写

```yaml
tokens:
  - id: "team-coding"
    name: "Engineering Agents"
    key: "gm-sk-team-coding"
    enabled: true
    allowed_models: ["gemini-4-neon", "gemini-4-hydrogen", "claude-sonnet-4-5"]
    budget:
      daily_usd: 15.0
      monthly_usd: 150.0
      max_concurrency: 10
      max_bg_concurrency: 2
    overrides:
      force_set: {}
      default_set: {}
      strip_paths: []
```

::: tip 保持原生 Fast-Path 隐式缓存全速命中
对原生 Gemini 客户端，请将 `overrides` 三项保持为空，即可零解析透传原始请求字节流，最大化 95% 隐式前缀缓存命中率。
:::
