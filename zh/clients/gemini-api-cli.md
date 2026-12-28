---
title: "Google gemini-api CLI"
description: "将 Google 官方 gemini-api CLI 通过 API Key 连接到自建 GemMux 服务器——含配置方法、环境变量覆盖避坑与全套命令实战。"
---

# Google `gemini-api` CLI

Google 官方的 [`gemini-api`](https://github.com/google-gemini/gemini-api-cli) 命令行工具将 Gemini API 全部能力直接封装成终端子命令——覆盖文本生成、概率决策（`decide`）、图像/音乐/视频生成、逐字语音转写与 TTS、大文件上传以及 Deep Research 后台 Agent。

因为 GemMux 直接在根路径暴露纯净的 Google 原生路由（无需额外拼接 `/v1beta` 前缀），你可以直接通过 `--server-url` 与你的 GemMux API Key（`gm-sk-*`）无缝连接自定义服务器。

## 1. 安装 `gemini-api`

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/google-gemini/gemini-api-cli/main/scripts/install.sh | bash
```

验证安装是否成功：

```bash
gemini-api --version
```

## 2. 使用 API Key 连接自定义 GemMux 服务器

### 方式一：通过 `gemini-api configure` 一键写入（推荐）

将 `gemini-api` 指向你的 GemMux 地址，并填入 `config.yaml` 中 `tokens:` 下签发的下游密钥（如 `gm-sk-local-dev`）：

```bash
# 桌面环境（API Key 存入系统钥匙串，server_url 写入 config.yaml）
gemini-api configure \
  --server-url http://127.0.0.1:8080 \
  --api-key gm-sk-local-dev
```

在**无图形界面的 Linux 服务器、容器或 SSH 会话**中，加上 `--no-keyring`（或设置 `GEMINI_NO_KEYRING=true`），将地址与密钥一并写入 `~/.config/gemini-api/config.yaml`：

```bash
gemini-api configure \
  --server-url https://gemmux.example.com \
  --api-key gm-sk-local-dev \
  --no-keyring
```

### 方式二：直接编辑 `~/.config/gemini-api/config.yaml`

你也可以手工创建或编辑 `~/.config/gemini-api/config.yaml`（或在 GemMux Web 控制台 **Plugins & CLI** 页面点击 **Inject** 一键自动备份并注入）：

```yaml
server_url: http://127.0.0.1:8080
api_key: gm-sk-local-dev
```

### 方式三：环境变量（CI / 自动化脚本 / 临时切换）

无需改动本机配置，直接在当前终端会话或 CI 任务中导出环境变量：

```bash
export GEMINI_SERVER_URL="http://127.0.0.1:8080"
export GEMINI_API_KEY="gm-sk-local-dev"
```

或在单次命令中通过全局参数临时指定：

```bash
gemini-api --server-url http://127.0.0.1:8080 --api-key gm-sk-local-dev \
  generate --model gemini-4-neon "你好，来自 GemMux！"
```

::: warning 头号避坑：检查 `GEMINI_API_KEY` 环境变量优先级
`gemini-api` 按严格顺序读取凭据（先命中者生效）：
1. 命令行参数（`--api-key`、`--server-url`）
2. 环境变量（`GEMINI_API_KEY`、`GEMINI_SERVER_URL`）
3. 操作系统钥匙串（Keychain / Secret Service）
4. `~/.config/gemini-api/config.yaml`

如果你之前在 `~/.zshrc` 或 `~/.bashrc` 中配置过直连 Google 的 `GEMINI_API_KEY`，它会**直接覆盖** `config.yaml` 与钥匙串，导致请求带着错误的 Key 发送到 GemMux（报 `401`）！务必运行 `gemini-api whoami` 确认当前生效来源，必要时执行 `unset GEMINI_API_KEY`（或使用 `env -u GEMINI_API_KEY gemini-api ...`）。
:::

## 3. 验证连接与模型可见性

先用 `whoami` 和 `--dry-run` 确认请求确实指向你的 GemMux 服务器：

```bash
# 查看当前生效的服务器地址、脱敏后的 API Key 及其来源
gemini-api whoami

# 离线预览实际发出的 HTTP 请求头与路径（密钥自动脱敏）
gemini-api generate --model gemini-4-neon "ping" --dry-run

# 查看当前令牌可见的已启用模型（本地零上游秒回）
gemini-api models list
gemini-api models get gemini-4-neon
```

## 4. 常用命令实战（全部经由 GemMux 调度与风控）

配置完成后，所有 `gemini-api` 子命令都会自动享受 GemMux 的免费/付费 Key 池切换、代理通道、预算熔断与 55 天有状态粘性路由。

### 文本生成与多轮上下文链

```bash
# 单轮流式对话（原生零解析直通，完整保留 95% 隐式前缀缓存）
gemini-api generate --model gemini-4-neon "用简洁的要点解释 Raft 选主流程。"

# 多轮对话链（自动锁定在同一 Google Project 上，不会跨项目 404）
TURN1=$(gemini-api generate --model gemini-4-neon "给出两种适合时序日志的索引方案。" --jq '.id')
gemini-api generate --model gemini-4-neon "对比两者在高写入吞吐下的优缺点。" \
  --previous-interaction-id "$TURN1"
```

### 校准概率决策（`/v1beta/decisions`）

```bash
# 调用 gemini-decision-2（支持 110 MiB 专用大包上限，自动路由至 AI Studio 或 Vertex 区域端点）
gemini-api decide --model gemini-decision-2 -i ./architecture-proposal.pdf \
  "这份方案是否满足零停机数据库迁移要求？"
```

### 图像、语音、音乐与视频生成

```bash
# 使用 Nano Banana 3 生成高分辨率图像
gemini-api image "极简等距视角的云端 API 网关图标，干净背景" \
  --aspect-ratio 16:9 --image-size 2K --out ./gateway.png

# 使用 Gemini 3.8 Flash TTS 生成逐字播报 WAV 音频
gemini-api tts "所有服务已就绪。<short pause> 发布校验全部通过。" \
  -v Kore --style "沉稳、清晰" --out ./status.wav

# 使用 Lyria 4 生成 48 kHz 立体声音乐
gemini-api music "温暖舒缓的合成器环境音，适合专注写代码" \
  --model lyria-4 --out ./focus.mp3

# 使用 Gemini Omni 1.2 Flash 异步生成视频（轮询自动粘性回源）
VID_ID=$(gemini-api video "清晨薄雾笼罩的盘山公路航拍" \
  -m gemini-omni-1.2-flash --aspect-ratio 16:9 --resolution 1080p --async)
gemini-api video --resume "$VID_ID" --out ./mountain.mp4
```

### 大文件上传、视频分析与字幕转写

通过 `gemini-api files upload` 上传的文件由 GemMux 暂存一次（最高支持 `2 GiB`，PDF 上限 `50 MiB`，SHA-256 自动去重），后续无论调度到哪把 AI Studio Key 还是 Vertex GCS 存储桶都能直接复用：

```bash
FILE_URI=$(gemini-api files upload ./meeting-recording.mp4 --wait)

# 分析视频内容
gemini-api analyze -m gemini-4-neon -i "$FILE_URI" \
  "列出所有待办事项、负责人和对应时间戳。"

# 逐字转写并导出 SRT 字幕
gemini-api transcribe -m gemini-transcribe-1 -i "$FILE_URI" \
  --format srt --out ./meeting.srt
```

### Deep Research 后台长任务

GemMux 会把后台任务持久锁定在原 Google 项目上（即使网关中途重启也不会失联），并持续保留后台预算押金直至任务终态：

```bash
# 提交后台深度研究任务
RUN_ID=$(gemini-api agent run \
  "结合原始 RFC 文档对比 QUIC 与 HTTP/2 在高丢包场景下的多路复用表现。" \
  --agent deep-research-preview-04-2026 --background --jq '.id')

# 轮询任务状态（GemMux 重启后依然可继续查询）
gemini-api agent status "$RUN_ID" --jq '.status'

# 提取完整报告正文
gemini-api agent status "$RUN_ID" \
  --jq '[.steps[]? | select(.type=="model_output") | .content[]? | select(.type=="text") | .text] | join("")'

# 如需中途终止，取消后立即释放后台预占预算
gemini-api agent cancel "$RUN_ID"
```

## 常见问题排查

- **提示 `404` 模型未启用**：请在 `config.yaml` 的 `models:` 列表中开启对应模型（如 `gemini-nano-banana-3`、`lyria-4`、`deep-research-preview-04-2026`），或在 AI Studio 渠道上开启 `allow_unlisted_models: true` 进行 Day-0 尝鲜。
- **明明改好了 `config.yaml` 却仍报 `401`**：运行 `gemini-api whoami`，检查终端里是否残留了旧的 `GEMINI_API_KEY` 环境变量或系统钥匙串条目。
- **想看实际发出的 HTTP 请求细节**：在任意 `gemini-api` 命令后加上 `--debug`，即可在 stderr 查看完整请求地址与响应头。
