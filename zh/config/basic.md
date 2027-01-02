---
title: "基础配置"
description: "配置监听端口、管理密码、环境变量/文件密钥引用、请求大小限制、出站代理与热重载。"
---

# 基础配置

GemMux 通过单一声明式 YAML 文件（`config.yaml`）管理全部设置。无论你是直接修改磁盘上的 `config.yaml`，还是在浏览器控制台中点击保存，GemMux 都会自动校验并无缝热重载，不会中断正在进行的流式响应。

## 核心服务配置

```yaml
server:
  listen: ":8080"                  # 仅本机访问或前置反代时可改为 "127.0.0.1:8080"
  admin_secret: "${GEMMUX_ADMIN_SECRET}"
  sqlite_path: "./data/gemmux.db"
  request_max_bytes: 104857600     # 常规 JSON 请求体上限（100 MiB）
  decisions_max_bytes: 115343360   # /v1beta/decisions 专用大请求上限（110 MiB）
  price_sync_url: ""               # 可选：远程官方定价 JSON 自动同步地址
  price_sync_interval_hours: 24
```

| 字段 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `listen` | `":8080"` | HTTP/WebSocket 监听地址。若前面挂有 Nginx / Caddy / Cloudflare Tunnel，建议绑定 `127.0.0.1:8080`。 |
| `admin_secret` | `"gemmux-change-me"` | [Web 控制台](/zh/management/web-console) 与管理接口登录密钥。保持默认值 `gemmux-change-me` 时，首次登录会触发阻塞式强制轮换弹窗（要求 `>= 8` 位并原子写入 `config.yaml`）。若留空，配置校验（`Validate()`）会直接拒绝，且 `/api/admin/v1/*` 会故障关闭并返回 HTTP `401`。 |
| `sqlite_path` | `"./data/gemmux.db"` | 本地数据库文件路径，用于保存消费账本、预算统计与 55 天会话粘性。 |
| `request_max_bytes` | `104857600`（`100 MiB`） | 常规对话与生成接口的最大请求体限制。 |
| `decisions_max_bytes` | `115343360`（`110 MiB`） | 专门为 `/v1beta/decisions` 批量文档评估开放的独立大容量上限。 |

::: info 管理接口安全加固（`401` / `403` / `429`）
- **故障关闭鉴权（`401`）**：`/api/admin/v1/*` 对缺失、错误或为空的 `server.admin_secret` 一律返回 HTTP `401`。
- **跨站 CSRF 防护（`403`）**：带有 `Origin` 请求头的写操作（`POST`、`PUT`、`PATCH`、`DELETE`）仅放行同源请求与 Wails 桌面端 WebView（`wails://` / `wails.localhost`），其余跨站来源返回 HTTP `403`。
- **防爆破限流（`429`）**：同一 IP 在 1 分钟内连续 `20` 次管理鉴权失败后，返回 HTTP `429` 与 `Retry-After: 60`。

更多控制面与网关安全边界细节，请参考[安全边界、押金账本与插件开发](../reference/security-and-plugins.md)。
:::

## 密钥引用（`${ENV_VAR}` 与 `file://`） {#secret-references}

不要把真实的 Google API Key 或数据库密码明文提交到 Git 仓库。`config.yaml` 中所有敏感字段（`admin_secret`、AI Studio `api_key`、Vertex `express_api_key` / `credentials_json`、数据库 DSN、Redis URL、下游令牌 `key`）均支持两种动态引用格式：

```yaml
server:
  admin_secret: "${GEMMUX_ADMIN_SECRET}"

upstreams:
  aistudio:
    - id: "my-aistudio"
      enabled: true
      keys:
        - id: "key-from-env"
          api_key: "${GEMINI_AISTUDIO_KEY}"
          project_id: "proj-1"
          tier: "paid"
          enabled: true
        - id: "key-from-docker-secret"
          api_key: "file:///run/secrets/gemini_key"
          project_id: "proj-2"
          tier: "free"
          enabled: true
```

::: tip Web 控制台保存时保留注释与密钥占位符
在浏览器控制台修改模型开关、预算或令牌后保存时，GemMux 会在保留原有 YAML 注释的前提下原地更新，**绝不会**把 `${ENV_VAR}` 或 `file://` 覆盖成展开后的明文密钥。
:::

- **`file://` 密钥文件限制**：`file://` 读取上限为 **`64 KiB`**（`64 << 10` 字节），且仅接受普通文件；目录或超大文件会被拒绝展开。
- **AI Studio `base_url` 限制**：AI Studio 的 `base_url` 属于非密钥 URL 字段，仅支持 `${ENV_VAR}` 环境变量展开（`ResolveEnvOnly`），不支持 `file://`。

## 下游访问令牌（Client Tokens）

你可以为每位开发者、CLI 工具或业务服务签发独立的 `gm-sk-*` 令牌：

```yaml
tokens:
  - id: "local-dev"
    name: "本机开发令牌"
    key: "gm-sk-local-dev"
    enabled: true
    allowed_models: []          # 留空表示允许调用全部已启用模型；支持通配符如 "gemini-4-*"
    pinned_upstream: ""         # 可选：将该令牌强绑定到指定上游渠道 ID
    budget:
      daily_usd: 10.0
      monthly_usd: 100.0
      max_concurrency: 10
      max_bg_concurrency: 2
    overrides:
      force_set: {}             # 可选：强制覆盖请求 JSON 中的字段
      default_set: {}           # 可选：仅当客户端未传时补齐默认值
      strip_paths: []           # 可选：转发前移除指定 JSON 路径
```

::: warning 为保全 95% 前缀缓存，请尽量保持 `overrides` 为空
调用原生 Gemini 接口时，保持 `overrides` 为空可让请求原样透传，最大化命中 Gemini 4 隐式前缀缓存。仅在确有业务需求修改请求体时再配置 `overrides`。若应用 `overrides` 失败，GemMux 会**故障关闭**并返回 HTTP `400`，不会将未改写的原始载荷转发至上游。
:::

## 网络代理配置（受限网络环境）

每个上游渠道均可独立配置 `proxy_url`（支持 `socks5://`、`socks5h://`、`http://`、`https://`）：

```yaml
proxy_url: "socks5h://127.0.0.1:1080"
```

- **AI Studio 渠道**：同时支持 `proxy_url` 与自定义反代域名 `base_url`（`base_url` 仅展开 `${ENV_VAR}`，不支持 `file://`）。
- **Google Cloud Gemini 平台（原 Vertex AI）渠道**：始终请求官方 `googleapis.com` 区域域名，并将推理请求、OAuth2 换票、GCS 文件上传与 Live WebSocket 统一经由该渠道的 `proxy_url` 转发。
- **禁用上游自动重定向**：所有上游 HTTP 客户端池均禁用自动跟随重定向（`CheckRedirect` 返回 `http.ErrUseLastResponse`），防止 `Authorization` 或 `x-goog-api-key` 凭据泄露至非预期跳转目标。
- 当渠道配置了 `proxy_url` 时，GemMux 会自动以 HTTP `422` 拦截无法穿代理的 WebRTC UDP 直连接口，引导客户端平稳切换至代理友好的 WebSocket 实时通道。

## 热重载机制

直接保存 `config.yaml` 即可即时生效：
- 若新配置存在语法错误或非法字段，GemMux 会安全拒绝本次重载并打印明确报错，现有在线服务不受影响。
- 已建立的流式输出与 Live WebSocket 会话会平滑完成，新请求立即应用最新配置。
