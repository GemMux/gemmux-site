---
title: "有状态粘性、Files 与 Live 引擎"
description: "深入解析 55 天分片 LRU + SQLite/PostgreSQL 粘性路由、thoughtSignature 隔离、Files singleflight/多区域 GCS 回收与 Live 断连止损机制。"
---

# 有状态粘性、Files 与 Live 引擎

## 55 天全有状态粘性路由（`internal/affinity`）

Google Paid Tier 的服务端上下文与任务状态最长保留 **55 天**，且严格绑定到创建它们的原 Google 项目。GemMux 兼顾零阻塞读取性能与重启高可用：

```mermaid
flowchart LR
    Req["有状态轮询/<br/>续聊请求"] --> LRU["分片内存 LRU<br/>（读路径 0 DB 阻塞）"]
    LRU -- "未命中" --> DB[("SQLite WAL / PostgreSQL<br/>resource_affinity")]
    Create["新资源 ID 创建"] -- "同步落盘<br/>(background: true)" --> DB
    Create -- "异步批量通道<br/>(常规交互)" --> DB
    Create --> LRU
```

- **覆盖资源族**：`interactions`（`GET`/`DELETE`/`/cancel`/`:cancel`）、`cachedContents`、`batches`、`voices`、`agents`、`environments`、`fileSearchStores`、`operations` 与 `webhooks`。
- **多租户 `token_id` 所有权隔离（`404`）**：`resource_affinity` 每条记录均保存创建者的 `token_id`。跨令牌访问有状态子路由（`GET`/`DELETE`/`/cancel`）或请求体中的有状态引用（`previous_interaction_id`、`previous_response_id`、`cachedContent`）均会返回 HTTP `404`。
- **热启动预载**：网关启动时自动加载近 7 天活跃记录至分片 LRU，超过 7 天且在 55 天内的记录透明回源索引查询。
- **`thoughtSignature` 体系隔离**：AI Studio 与 Google Cloud Gemini 平台（原 Vertex AI）的思维链签名密钥域互不兼容。只要请求携带 `thoughtSignature` 或命中既有资源粘性，`internal/scheduler` 即锁定 `PinBackendFamily`，严禁跨 `AI Studio <-> Vertex AI` 故障切换。

## 暂存转发 Files 引擎（`internal/files`）

`/upload/v1beta/files` 在网关本地终结 Google Resumable Upload 协议，并在推理请求引用 `files/gmux_*` 时按需流式推送到目标上游：

1. **首块 4 KB 魔数嗅探**：`gemmux-sdk/resumable.ValidateMagicAndMIME` 校验真实文件头魔数与 Google 官方 MIME 白名单，伪造后缀直接 `415` 拒绝。
2. **令牌级上传、SHA-256 去重与删除隔离**：断点续传会话、流式 SHA-256 去重、元数据查询（`GET /v1beta/files/{id}`）与删除（`DELETE /v1beta/files/{id}`，经由 `DeleteFileForToken`）均严格限定在所属 `token_id` 作用域内；跨令牌访问一律返回 HTTP `404`，绝不跨租户暴露虚拟文件 ID。
3. **残片收割与 85% 水位 LRU 淘汰**：空闲超过 `files.upload_idle_min`（默认 30 分钟）的未完成上传会话自动销毁；本地缓存超过 `files.max_local_bytes` 85% 时，优先 LRU 淘汰已同步上云的本地物理副本。
4. **`singleflight.Group` 并发防击穿懒上推**：并发对同一 500 MB 视频发起多路提问时，相同 `{gmux_id, target_key_or_bucket}` 合并为单次 `io.Pipe` 流式上传（常驻内存 `< 8 MiB`）。
5. **多区域 Vertex GCS、租户所有权校验与强制 `mimeType` 回填**：`ResolveForTokenCandidateWithModel` 先校验 `token_id` 所有权，再根据 `vertexnorm.RegionForModel(model, ch.DefaultLocation)` 调用 `ch.BucketForLocation(loc)`（优先匹配 `gcs_buckets`，缺失回退 `gcs_bucket`），并在重写 `gs://` URI 时自动补齐 Vertex 必填的 `mimeType`；同时执行 `files.gcs_max_active_bytes` 上限拦截、48 小时主动删对象 GC 以及启动期全桶 `ProbeGCSLifecycle` 巡检。
6. **AI Studio 20 GB 空间溢出轮换**：单把 AI Studio Key 触发 20 GB 项目存储上限时，自动切至池内下一把健康项目 Key。

## 双代际 Live 与异常断连止损（`internal/live`）

- **双代际 WebSocket 代理与 `pinned_upstream` 强约束**：完整支持 `WSS /v1beta/interactions/live`（`ModeLiveInteractions`）与 `WSS .../BidiGenerateContent`（`ModeBidiGenerateContent`），全链路走渠道 `proxy_url`。Live WebSocket 与 Audio（`/v1/audio/*`）调度路径均统一强制执行客户端令牌的 `pinned_upstream` 绑定。
- **15 秒实消脉冲与看门狗**：每 `live.billing_pulse_sec` 秒实时结算音视频与交互世界渲染消耗（覆盖 `$6.00/分 = $0.10/秒` 的 `genie-4`），超预算、超过 `max_session_minutes` 或 `silence_timeout_sec` 立即切断连接。
- **客户端意外断连主动止损**：在 `ModeLiveInteractions` 模式下，一旦下游读循环返回错误（客户端崩溃或网络突断），GemMux 会立即在 2 秒写超时内向上游发出 `sdklive.BuildCompleteFrame(interactionID)` 终止帧，第一时间叫停 Google 服务端按秒计费。
- **WebRTC 隔离、租约绑定与代理门控**：`POST`/`DELETE /v1beta/interactions/{id}/auth_tokens` 校验 `token_id` 所有权（跨令牌返回 `404`）并在令牌已吊销或禁用时返回 `401`。`POST /v1beta/interactions/{id}:webrtc` 校验临时 `auth_token` 有效性及所属令牌活跃状态（无效、过期或已禁用返回 `401`），并校验租约是否绑定到目标 `{id}`（不匹配返回 `403`）。只要目标渠道配置了 `proxy_url` 或关闭了 `live.allow_webrtc_direct`，`:webrtc` 与 `/auth_tokens` 即返回 HTTP `422`，防止代理环境下出现不可达的 UDP 媒体流黑洞。
