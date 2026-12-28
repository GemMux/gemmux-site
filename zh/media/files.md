---
title: "暂存转发 Files 与 GCS 回收"
description: "GemMux 如何通过 4 KB 魔数校验、SHA-256 去重、singleflight 懒上推、Vertex 必填 mimeType 回填与 48h GCS GC 彻底解耦大文件上传。"
---

# 暂存转发 Files 与 GCS 回收

Google AI Studio Files API 的文件 URI 强绑定于单个 API Key 所属 Project，而 Google Cloud Vertex AI 要求传入 `gs://bucket/object` 且**强制要求同步携带匹配的 `mimeType`**（缺省直接报 `400`）。传统代理直接透传上传一旦触发 Key 429 切换，整个 500 MB 视频任务即刻失败。

GemMux 以工程化加固的**暂存转发 Files 引擎**（`internal/files` + `sdk/resumable`）彻底解耦文件上传与上游后端。

## 暂存与懒加载上推流转

```mermaid
flowchart LR
    C["客户端断点续传 (/upload/v1beta/files)"] --> V["4 KB 魔数 + MIME 白名单 + SHA-256 去重"]
    V --> S[("本地缓存盘 + SQLite file_entries")]
    S --> ID["返回虚拟标识: files/gmux_xxx"]
    ID --> Q["推理请求（1..N 并发引用）"]
    Q --> SF["singleflight.Group (gmux_id + 目标后端)"]
    SF --> AS["AI Studio Files API (io.Pipe 流式上推)"]
    SF --> VX["Vertex GCS JSON API + 自动补齐 mimeType"]
```

### 安全与防滥用护栏

1. **4 KB 魔数嗅探 + 官方 MIME 白名单**：每份上传在落盘前读取前 4 KB 校验真实文件魔数（PDF、PNG/JPEG/WebP、MP3/WAV/AAC/FLAC/OGG、MP4/WebM/MOV、纯文本/源码），拦截伪造后缀与不合规二进制文件。
2. **多维容量上限与 LRU 淘汰**：执行 `files.max_file_bytes`（`2 GiB`）、`files.max_pdf_bytes`（`50 MiB`）、`files.max_local_bytes`（`20 GiB`，达到 **85% 水位**时按 LRU 优先淘汰已完成远端上推的本地副本）及 `files.gcs_max_active_bytes`（`50 GiB` Vertex GCS 活跃容量上限）。
3. **流式 SHA-256 去重与孤儿分片回收**：同一 Token 上传相同内容自动去重；超过 `files.upload_idle_min`（`30 min`）未续传完成的孤儿分片由后台协程自动回收。
4. **并发防击穿锁（`singleflight.Group`）**：客户端拿到 500 MB 视频的 `files/gmux_abc` 后即便瞬间并发 4 次提问，网关也以 `{gmux_id, target_key_or_bucket}` 加 `singleflight.Group` 合并为单次 `io.Pipe` 零拷贝流式上推。
5. **Vertex AI 必填 `mimeType` 自动补齐**：改写报文为 `gs://` URI 时自动从 `file_entries` 补齐真实 `mime_type`，避免 `400 Missing mimeType`。
6. **AI Studio 20 GB 爆仓自动换 Key**：单个 AI Studio Key 返回存储配额耗尽时，网关自动从本地暂存流式切换至池中其他健康 Key 重推。

## Vertex GCS 48 小时垃圾回收与启动期巡检

AI Studio 文件 48 小时自动销毁，但推往你自有 GCS Bucket（`upstreams.vertex[].gcs_bucket`）的对象若不清理会持续产生云存储费用。

GemMux 提供双重清理保险：
- **48 小时主动 GC 协程**：通过 `file_upstream_maps` 追踪 `gemmux-tmp/` 下的每个远端对象，过期后经通道统一的 `proxy_url` 自动调用 GCS JSON API 执行删除。
- **启动期 Bucket Lifecycle 巡检**：启动时自动探测目标 Bucket 是否已配置 `<= 2 天` 的生命周期过期规则；若未配置，将在控制台 **Live & Files**（`GET /api/admin/v1/files`）展示醒目告警及可直接复制运行的 `gcloud` 配置命令。
