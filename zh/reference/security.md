---
title: "安全边界与 WASM 沙箱"
description: "GemMux 的控制面鉴权、模型准入白名单、文件魔数嗅探、代理隔离与 wazero WebAssembly 沙箱约束。"
---

# 安全边界与 WASM 沙箱

GemMux 在控制面、大文件上传入口、上游代理传输与第三方插件运行时均落实纵深防御边界。

## 控制面与密钥隔离

- **单一 Admin Secret 常量时间比对**：`/api/admin/v1/*` 强制使用 `crypto/subtle.ConstantTimeCompare` 校验 `server.admin_secret`（支持 `Authorization: Bearer` 与 `X-Admin-Secret`）。
- **细粒度下游 Token（`gm-sk-*`）**：可按业务或团队限定 `allowed_models`、独立日/月美元上限以及独立 `max_concurrency` / `max_bg_concurrency`。
- **显式模型准入白名单**：未在 `models:` 中显式启用（`enabled: true`）的模型在入站阶段直接拒绝，阻断越权调用高价模型。
- **上游凭证零泄露**：AI Studio API Key 与 Vertex AI Service Account OAuth2 令牌仅在出站传输层注入，绝不回流下游客户端。

## 上传与云端容量防滥用（`internal/files`）

- **请求体上限**：常规 JSON 接口受 `server.request_max_bytes`（默认 `100 MiB`）约束；断点续传流式接口受 `files.max_file_bytes`（`2 GiB`）与 `files.max_pdf_bytes`（`50 MiB`）双重约束。
- **4 KB 魔数强校验**：直接嗅探上传流前 4 KB 魔数字节并对照 Google 官方媒体白名单，拒绝伪造后缀名或恶意可执行文件。
- **本地与 GCS 双重水位封顶**：本地磁盘受 `files.max_local_bytes`（85% 水位 LRU 淘汰）保护，Vertex GCS 远端受 `files.gcs_max_active_bytes` 封顶，防止恶意刷爆云存储账单。

## `wazero` WebAssembly 沙箱（`internal/wasmhost`）

每个 `.wasm` 模块运行于隔离的纯 Go `wazero` WASI 实例内：
- **线性内存上限**：由 `plugins.max_memory_pages` 强制限制（默认 `256` 页 = `16 MiB`）。
- **执行超时截断**：每次钩子执行严格绑定上下文超时 `plugins.timeout_ms`（默认 `500 ms`）。
- **无宿主机文件与原始 Socket 权限**：插件无法读写宿主机文件系统或建立任意 TCP 连接。
- **显式域名白名单出网**：宿主函数 `env.gemmux_http_call` 默认关闭，仅在插件清单显式开启 `allow_http: true` 且目标 Host 精确命中 `allowed_hosts` 时放行。
- **二进制流零接触**：文件上传原始字节流与 Live PCM 帧不进入 WASM 内存空间。
