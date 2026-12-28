---
title: "Go 与 WASM 插件开发"
description: "通过 Track A 编译期 Go 原生插件（pkg/plugin）或 Track B 零 CGO wazero WASM 热加载沙箱扩展 GemMux。"
---

# Go 与 WASM 插件开发

GemMux 提供**双轨插件体系**，兼顾零开销 Go 原生深度定制与零重启、零 CGO 的安全 WASM 热加载扩展。

## Track A：编译期 Go 原生插件（`pkg/plugin`）

通过 `pkg/server` 嵌入 GemMux 或构建自定义二进制时，可实现 `pkg/plugin.Plugin` 接入全部 **6 个生命周期钩子**（包括二进制文件流与 Live WebSocket 帧）：

1. `OnBeforeRequest` — 审查或改写下游请求（注意：改写原生 JSON 负载将自动退出该次请求的 Fast-Path）。
2. `OnAfterResponse` — 审查或转换非流式响应。
3. `OnStreamChunk` — 观察或改写 SSE 流式分片。
4. `OnFileUpload` — 对二进制文件上传执行自定义扫描与审计。
5. `OnLiveFrame` — 观察 Live WebSocket 音视频帧。
6. `OnBillingSettled` — 在 SQLite 实消结算完成后派发自定义计费回调。

## Track B：零 CGO `wazero` WASM 热加载沙箱（`./plugins/*.wasm`）

只需将编译好的 `.wasm` 文件（及可选 `<name>.json` 权限清单）放入 `plugins.dir`（`./plugins`），在控制台点击 **Plugins & CLI → Reload Plugins** 或调用 `POST /api/admin/v1/plugins/reload` 即可零停机生效。

### 沙箱安全边界

- **零 CGO**：底层采用纯 Go `github.com/tetratelabs/wazero` 运行时。
- **硬资源上限**：线性内存严格限制在 `plugins.max_memory_pages`（默认 `256` 页 = **16 MiB**），单次调用超时 `plugins.timeout_ms`（默认 **`500 ms`**）。
- **二进制流强制旁路**：Files 二进制流与 Live PCM WebSocket 帧绝不穿透 WASM 边界，避免内存拷贝与实时音频抖动。
- **显式主机白名单出网**：WASM 沙箱无原始 Socket 权限；如需外发 HTTP 请求，只能调用宿主注入的 `env.gemmux_http_call`，且目标域名必须精确匹配清单中声明的 `allowed_hosts`。

### 官方 WASI Go 插件与一键 SHA-256 市场

官方插件已发布于独立 MIT 协议注册表 [`GemMux/gemmux-plugins`](https://github.com/GemMux/gemmux-plugins)（`index.json` 附带确定性 SHA-256 校验值），并在主仓库 [`plugins/examples/`](https://github.com/GemMux/GemMux/tree/main/plugins/examples) 同步提供本地参考示例。在嵌入式 WebUI 控制台进入 **Plugins & CLI → Community WASM Plugin Registry**，即可一键拉取索引、严格校验 SHA-256 安装、启停或卸载插件，全程零重启：

| 示例插件 | 挂载钩子 | 典型用途 |
| :--- | :--- | :--- |
| `dlp-mask` | `OnBeforeRequest` | 在发往 Google 前自动脱敏邮箱、密钥等敏感信息 |
| `hotwords` | `OnBeforeRequest` | 动态注入行业词表或系统提示词增强 |
| `billing-webhook` | `OnBillingSettled` | 借助白名单 `env.gemmux_http_call` 上报自定义计费事件 |

使用标准 Go 编译器即可直接构建 WASI WASM 模块：

```bash
GOOS=wasip1 GOARCH=wasm go build -o plugins/dlp-mask.wasm ./plugins/examples/dlp-mask
GOOS=wasip1 GOARCH=wasm go build -o plugins/hotwords.wasm ./plugins/examples/hotwords
GOOS=wasip1 GOARCH=wasm go build -o plugins/billing-webhook.wasm ./plugins/examples/billing-webhook
```

可选权限清单（`plugins/billing-webhook.json`）：

```json
{
  "enabled": true,
  "hooks": ["OnBillingSettled"],
  "allow_http": true,
  "allowed_hosts": ["hooks.example.com"]
}
```
