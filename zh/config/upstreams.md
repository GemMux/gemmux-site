---
title: "上游渠道与模型"
description: "配置 Google AI Studio（Gemini Developer API）密钥池、Google Cloud Gemini 平台（原 Vertex AI）渠道、多区域 GCS 存储桶、显式模型白名单与 AI Studio Day-0 新模型直通。"
---

# 上游渠道与模型

GemMux 可以把多个 **Google AI Studio（Gemini Developer API）** 密钥池与 **Google Cloud Gemini 平台（原 Vertex AI）** 项目汇聚在同一个入口之后，按 `priority`（优先级数字越小越先调度）自动分级接力。

::: info 命名说明：Gemini 平台（原 Vertex AI）
Google Cloud 已将原 **Vertex AI**（过渡期曾称 *Gemini Enterprise Agent Platform*）正式更名为 **Gemini 平台（Gemini platform / Gemini platform API）**。底层接口域名（`aiplatform.googleapis.com`）与计费结构 100% 向后兼容，GemMux 的配置文件也继续保留简洁稳定的 `upstreams.vertex:` 字段名。
:::

## 推荐的三级优先级组合

1. **`priority: 0`** — AI Studio 免费 Key 池（`tier: "free"`）：优先消耗免费额度，记账 `$0`。
2. **`priority: 1`** — AI Studio 付费 Key 池（`tier: "paid"`）：免费 Key 触发 `429` 时无缝接管。
3. **`priority: 2`** — Google Cloud Gemini 平台（原 Vertex AI）企业项目：高配额生产兜底，或满足美/欧数据驻留要求。

## Google AI Studio 渠道

```yaml
upstreams:
  aistudio:
    - id: "aistudio-free-pool"
      name: "AI Studio 免费池"
      enabled: true
      priority: 0
      weight: 1
      base_url: "https://generativelanguage.googleapis.com"
      proxy_url: ""
      allow_unlisted_models: false # 设为 true 可在 AI Studio 上抢先直通 Day-0 新发布模型
      keys:
        - id: "free-key-1"
          api_key: "${GEMINI_FREE_KEY_1}"
          project_id: "aistudio-proj-1"
          tier: "free"
          enabled: true
        - id: "free-key-2"
          api_key: "${GEMINI_FREE_KEY_2}"
          project_id: "aistudio-proj-2"
          tier: "free"
          enabled: true
```

### 关键选项说明

- **`base_url`**：可选的自定义入口或反向代理地址。仅支持 `${ENV_VAR}` 环境变量展开（`ResolveEnvOnly`），不支持 `file://` 文件引用。
- **`project_id`**：标识该 Key 所属的 Google Cloud 项目。**不同项目下的 Key 请务必填写不同的 `project_id`**，这样 GemMux 才能准确地将 Deep Research、Interactions 与上下文缓存锁定回创建它们的原项目，避免跨项目轮询 404。
- **`tier`**：免费 Key 填 `"free"`（账本记为 `$0`），绑卡付费 Key 填 `"paid"`。
- **`allow_unlisted_models`**：默认 `false`。设为 `true` 后，你可以在 Google 发布全新模型的当天直接通过该 AI Studio 渠道尝鲜调用，无需先手动加白名单；同时 GemMux 会严格保证这类未登记模型**绝不会**溢流到 Google Cloud Gemini 平台（原 Vertex AI）渠道产生意外云费用。
- **禁用上游自动重定向**：所有上游 HTTP 客户端池均禁用自动重定向（`CheckRedirect` 返回 `http.ErrUseLastResponse`），防止上游 API Key 或 OAuth2 令牌泄露至重定向目标主机。

## Google Cloud Gemini 平台渠道（原 Vertex AI）

支持全部三种官方 Gemini platform API 鉴权模式：`service_account`（服务账号 JSON）、`adc`（环境默认凭据）与 `express`（**Gemini 平台 Express 模式**）。

```yaml
upstreams:
  vertex:
    - id: "vertex-prod"
      name: "Vertex AI 生产兜底"
      enabled: true
      priority: 2
      weight: 1
      project_id: "my-gcp-project"
      default_location: "global"
      # 兼容单桶配置
      gcs_bucket: "my-gemmux-tmp-bucket"
      # 推荐：按区域配置多存储桶（匹配 transcribe / decision-2 的 us / eu 区域）
      gcs_buckets:
        global: "my-gemmux-tmp-global"
        us: "my-gemmux-tmp-us"
        eu: "my-gemmux-tmp-eu"
      proxy_url: ""
      auth_type: "service_account"     # service_account | adc | express
      credentials_file: "./service-account.json"
      budget:
        daily_usd: 20.0
        monthly_usd: 200.0
        max_concurrency: 20
        max_bg_concurrency: 3
```

### Google Cloud Gemini 平台（原 Vertex AI）专属路由行为

- **自动区域切换**：对有区域要求的模型（如 `gemini-transcribe-1`、`gemini-decision-2`），GemMux 会自动切换至对应的官方区域节点（包括 `/v1beta/decisions` 专用的 `aiplatform.{us|eu}.rep.googleapis.com`）。
- **AI Studio 独占模型保护**：像 `gemini-decision-1` 这类 Google 仅在 AI Studio 提供的模型会自动避开 Google Cloud Gemini 平台（原 Vertex AI）渠道，防止无谓的 404 报错。
- **多区域 GCS 暂存桶**：在 Google Cloud Gemini 平台（原 Vertex AI）上使用大文件上传（`/upload/v1beta/files`）时，GemMux 会按模型所属区域自动选取 `gcs_buckets` 中对应的存储桶（缺失时回退到 `gcs_bucket`）。启动时自动巡检 `gemmux-tmp/` 2 天自动删除生命周期规则，如有缺失会在 Web 控制台（**Live & Files**）直接给出可一键复制的 `gcloud` 修复命令。
- **官方主机约束**：`upstreams.vertex` 渠道始终直连官方 `googleapis.com` 域名，不支持自定义 `base_url`；受限网络请使用 `proxy_url`。

## 显式模型白名单与协议别名

默认情况下，只有 `models:` 中明确启用的模型才允许客户端调用，避免误调高价或废弃模型。你也可以为 Claude Code、OpenAI 工具配置常用别名：

```yaml
models:
  # Gemini 4 及多模态官方模型
  - id: "gemini-4-neon"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "gemini-4-hydrogen"
    upstream_model: "gemini-4-hydrogen"
    enabled: true
  - id: "gemini-4-carbon"
    upstream_model: "gemini-4-carbon"
    enabled: true
  - id: "gemini-decision-2"
    upstream_model: "gemini-decision-2"
    enabled: true
  - id: "gemini-transcribe-1"
    upstream_model: "gemini-transcribe-1"
    enabled: true
  - id: "gemini-3.8-flash-tts"
    upstream_model: "gemini-3.8-flash-tts"
    enabled: true
  - id: "gemini-3.8-flash-lite-tts"
    upstream_model: "gemini-3.8-flash-lite-tts"
    enabled: true
  - id: "gemini-live-duplex-1"
    upstream_model: "gemini-live-duplex-1"
    enabled: true
  - id: "gemini-4-live-translate"
    upstream_model: "gemini-4-live-translate"
    enabled: true
  - id: "gemini-omni-1.2-flash"
    upstream_model: "gemini-omni-1.2-flash"
    enabled: true
  - id: "gemini-embedding-2"
    upstream_model: "gemini-embedding-2"
    enabled: true
  - id: "lyria-4"
    upstream_model: "lyria-4"
    enabled: true
  - id: "genie-4"
    upstream_model: "genie-4"
    enabled: true
  - id: "deep-research-preview-04-2026"
    upstream_model: "deep-research-preview-04-2026"
    enabled: true

  # 跨协议别名（响应会自动回填客户端请求的模型名）
  - id: "claude-sonnet-4-5"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "gpt-4o"
    upstream_model: "gemini-4-neon"
    enabled: true
  - id: "whisper-1"
    upstream_model: "gemini-transcribe-1"
    enabled: true
  - id: "tts-1"
    upstream_model: "gemini-3.8-flash-tts"
    enabled: true
```

你也可以直接在 [Web 控制台](/zh/management/web-console) 的 **Upstreams → Fetch Live Models** 一键拉取当前 Google 账号下可用的最新模型列表。

## 为单个令牌锁定指定渠道

若某个业务服务必须固定走特定上游（例如仅允许走欧盟区 Google Cloud Gemini 平台（原 Vertex AI）项目，或只走某个独立付费池），可在该令牌上设置 `pinned_upstream`。GemMux 会在常规网关推理、Audio（`/v1/audio/*`）与 Live WebSocket 全链路统一强制执行 `pinned_upstream`：

```yaml
tokens:
  - id: "eu-app"
    name: "欧盟合规服务"
    key: "${EU_APP_TOKEN}"
    enabled: true
    pinned_upstream: "vertex-eu"
```

关于多租户 `token_id` 隔离、密钥限制与代理加固详情，请参阅[安全边界、押金账本与插件开发](../reference/security-and-plugins.md)。
