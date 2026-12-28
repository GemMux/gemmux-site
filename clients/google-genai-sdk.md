---
title: "Google GenAI SDKs"
description: "Configure the official Google GenAI SDKs in Python, TypeScript/JavaScript, and Go to route natively through GemMux."
---

# Google GenAI SDKs

Official Google GenAI SDKs (`google-genai`, `@google/genai`, `google.golang.org/genai`) work directly against GemMux's root URL with zero wrapper libraries. Native requests without overrides flow straight through unmodified, keeping Gemini 4's 95% implicit prefix cache intact.

## Python (`google-genai`)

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
    contents="Explain how consistent hashing reduces cache misses.",
)
print(response.text)
```

### Using Priority or Flex Pricing Tiers

Pass `service_tier` (or `X-Vertex-AI-LLM-Shared-Request-Type: priority` for Vertex Priority traffic) and GemMux automatically applies the matching billing multiplier (`0.5×` Flex/Batch, `1.0×` Standard, `1.8×` Priority):

```python
client = genai.Client(
    api_key="gm-sk-local-dev",
    http_options=types.HttpOptions(
        base_url="http://127.0.0.1:8080",
        headers={"X-Vertex-AI-LLM-Shared-Request-Type": "priority"},
    ),
)
```

## TypeScript / Node.js (`@google/genai`)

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
  contents: "Write a clean Dockerfile for a static Go binary.",
});

console.log(resp.text);
```

## Go (`google.golang.org/genai`)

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

	resp, err := client.Models.GenerateContent(ctx, "gemini-4-neon", genai.Text("Say hello from GemMux!"), nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(resp.Text())
}
```

## Tips for Best Caching & Reliability

- **Do not add `/v1beta` to `base_url`**: The Google GenAI SDKs append `/v1beta/...` automatically; use the bare origin (`http://127.0.0.1:8080`).
- **One SDK for Both Google Backends**: Point your SDK at GemMux using the standard Gemini Developer API client mode (`api_key="gm-sk-..."`, no `enterprise=True` / `vertexai=True` required on the client)—GemMux transparently routes and translates to Google AI Studio or Google Cloud Gemini platform (formerly Vertex AI) behind the scenes.
- **Token counting is free**: `client.models.count_tokens(...)` never holds a budget deposit or counts against daily USD spend.
- **Multi-turn reasoning (`thoughtSignature`)**: GemMux automatically keeps multi-turn reasoning conversations inside the same backend family (AI Studio stays on AI Studio; Gemini platform / Vertex AI stays on Gemini platform) so thought signatures stay valid.
