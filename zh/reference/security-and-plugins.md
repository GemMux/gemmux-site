---
title: "安全边界、押金账本与插件开发"
description: "鉴权隔离、配置 AST 密钥保护、固定并发押金硬熔断原理，以及 Track A Go 插件（pkg/plugin）与 Track B wazero WASM ABI 开发指南。"
---

# 安全边界、押金账本与插件开发

## 控制面与密钥卫生

- **常量时间管理鉴权**：`/api/admin/v1/*` 通过 `crypto/subtle.ConstantTimeCompare` 校验 `server.admin_secret`（支持 `Authorization: Bearer` 与 `X-Admin-Secret`）。
- **细粒度令牌隔离**：每个 `gm-sk-*` 令牌拥有独立的 `allowed_models`、可选 `pinned_upstream`、`budget` 与 `overrides`。
- **AST 保留注释与密钥占位符（`internal/config/secret_ast.go`）**：`${ENV_VAR}` 与 `file://` 仅展开到内存运行时副本；WebUI 保存时通过 `yaml.Node` AST 合并修改项，完整保留 YAML 注释与原始密钥占位符，并通过 SHA-256 哈希去抖抑制 `fsnotify` 自写重载循环。

## 固定分档并发押金硬熔断（`internal/ledger`）

GemMux 放弃高开销本地分词器与易误伤 Base64 的 `Content-Length / 4` 估算，采用 `< 1 µs` 无锁分档固定并发押金：
1. 进站准入同时在**上游渠道**与**下游令牌**两个作用域原子校验 `spent + inflight_deposit + deposit <= limit` 与 `inflight_concurrency + 1 <= max_concurrency`。
2. `background: true` 后台任务押金落盘 `active_background_deposits`，跨重启持续冻结直至终态（`completed`/`failed`/`cancelled`）或 `DELETE`。
3. 请求结束后立即释放押金并按真实多档用量结算（含 `Flex 0.5×`、`Standard 1.0×`、`Priority 1.8×`、`0.05×` 缓存读折扣，以及 `gemini-omni-1.2-flash` 文本 `$9/1M` 与视频 `$12/1M` 分项核算）。

## Track A：编译期 Go 原生插件（`pkg/plugin`）

通过 `pkg/server` 嵌入 GemMux 或构建自定义二进制时，可实现 `pkg/plugin.Plugin` 接入全部 **6 个生命周期钩子**（零序列化开销，可访问原始字节与实时帧）：

1. `OnBeforeRequest` — 审查或改写请求（改写原生 JSON 将使当次请求退出 Fast-Path）。
2. `OnAfterResponse` — 审查或转换非流式响应。
3. `OnStreamChunk` — 观察或改写 SSE 流式分片。
4. `OnFileUpload` — 对二进制文件上传执行自定义扫描或审计。
5. `OnLiveFrame` — 观察 Live WebSocket 音视频帧。
6. `OnBillingSettled` — 消费落账后触发自定义回调。

## Track B：零 CGO `wazero` WASM 热加载沙箱（`internal/wasmhost`）

将编译好的 `.wasm` 模块（配合可选 `<name>.json` 清单）放入 `plugins.dir`（`./plugins`），通过 `POST /api/admin/v1/plugins/reload` 或 WebUI 插件市场（严格校验 `GemMux/gemmux-plugins/index.json` SHA-256）免重启热加载。

### 沙箱硬隔离不变量

- **纯 Go 零 CGO**：基于 `github.com/tetratelabs/wazero` WASI 运行时。
- **内存与超时硬顶**：线性内存上限 `plugins.max_memory_pages`（默认 `256` 页 = **`16 MiB`**），单次执行超时 `plugins.timeout_ms`（默认 **`500 ms`**）。
- **二进制流自动旁路**：大文件上传字节流与 Live PCM 音视频帧**绝不进入** WASM 线性内存。
- **严格主机白名单出网**：Guest 无任何宿主文件系统或裸 Socket 权限；外部 HTTP 请求只能通过宿主导入函数 `env.gemmux_http_call` 发起，且要求清单显式声明 `allow_http: true` 及精确匹配的 `allowed_hosts`。

### 编译官方 Go WASI 插件示例

```bash
GOOS=wasip1 GOARCH=wasm go build -o plugins/dlp-mask.wasm ./plugins/examples/dlp-mask
GOOS=wasip1 GOARCH=wasm go build -o plugins/hotwords.wasm ./plugins/examples/hotwords
GOOS=wasip1 GOARCH=wasm go build -o plugins/billing-webhook.wasm ./plugins/examples/billing-webhook
```

可选配套清单示例（`plugins/billing-webhook.json`）：

```json
{
  "enabled": true,
  "hooks": ["OnBillingSettled"],
  "allow_http": true,
  "allowed_hosts": ["hooks.example.com"]
}
```
