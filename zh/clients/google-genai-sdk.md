---
title: "Google GenAI SDK"
description: "在 Python、TypeScript/JavaScript 与 Go 官方 Google GenAI SDK 中零改动接入 GemMux。"
---

# Google GenAI SDK

Google 官方 GenAI SDK（Python `google-genai`、TypeScript `@google/genai`、Go `google.golang.org/genai`）无需任何第三方适配包，只需将 `base_url` 指向 GemMux 根域名并填写下游令牌即可直通使用，100% 保留 Gemini 4 的 95% 隐式前缀缓存。

## Python（`google-genai`）

```bash
pip install google-genai
```

```python
from google import genai
from google.genai import types

client = genai.Client(
    api_key="gm-sk-local-dev",
    http_options=types.HttpOptions(
        base_url="http://127.0.0.1:8080",
    ),
)

response = client.models.generate_content(
    model="gemini-4-neon",
    contents="解释一致性哈希如何降低分布式缓存失效比例。",
)
print(response.text)
```

### 指定 Priority 或 Flex 计费档位

通过 `service_tier` 或请求头 `X-Vertex-AI-LLM-Shared-Request-Type: priority` 发起高优先级请求时，GemMux 会自动按对应倍率（Flex/Batch `0.5×`、Standard `1.0×`、Priority `1.8×`）结算：

```python
client = genai.Client(
    api_key="gm-sk-local-dev",
    http_options=types.HttpOptions(
        base_url="http://127.0.0.1:8080",
        headers={"X-Vertex-AI-LLM-Shared-Request-Type": "priority"},
    ),
)
```

## TypeScript / Node.js（`@google/genai`）

```bash
npm install @google/genai
```

```ts
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: "gm-sk-local-dev",
  httpOptions: {
    baseUrl: "http://127.0.0.1:8080",
  },
});

const resp = await ai.models.generateContent({
  model: "gemini-4-neon",
  contents: "为静态编译的 Go 二进制写一份精简 Dockerfile。",
});

console.log(resp.text);
```

## Go（`google.golang.org/genai`）

```go
package main

import (
	"context"
	"fmt"
	"log"

	"google.golang.org/genai"
)

func main() {
	ctx := context.Background()
	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:  "gm-sk-local-dev",
		Backend: genai.BackendGeminiAPI,
		HTTPOptions: genai.HTTPOptions{
			BaseURL: "http://127.0.0.1:8080",
		},
	})
	if err != nil {
		log.Fatal(err)
	}

	resp, err := client.Models.GenerateContent(ctx, "gemini-4-neon", genai.Text("你好，来自 GemMux！"), nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(resp.Text())
}
```

## 使用建议

- **`base_url` 不要附加 `/v1beta`**：官方 SDK 会自动拼接 `/v1beta/...`，直接填根地址（如 `http://127.0.0.1:8080`）即可。
- **一套客户端透明打通双后端**：客户端只需按标准 Gemini Developer API 方式传入 `api_key="gm-sk-..."` 与 `base_url`（无需在客户端切 `enterprise=True` / `vertexai=True`），GemMux 会在后端透明路由至 Google AI Studio 或 Google Cloud Gemini 平台（原 Vertex AI）。
- **免费算词不占预算**：`client.models.count_tokens(...)` 不会占用并发押金，也不计入日/月消费上限。
- **思维链签名保护**：携带 `thoughtSignature` 的多轮推理请求会自动留在同一体系内（AI Studio 只在 AI Studio 池内重试，Gemini 平台 / Vertex AI 只在同一体系内重试），杜绝跨后端签名校验失败。
