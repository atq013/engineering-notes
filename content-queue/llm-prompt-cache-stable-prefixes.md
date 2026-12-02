---
title: "Keep stable prompt prefixes in model API requests"
description: "Organize fixed instructions and tools ahead of changing ticket data and use per-request usage fields to verify prompt cache reuse."
date: 2026-12-02
category: "AI Engineering"
tags: ["llm","caching","measurement"]
slug: llm-prompt-cache-stable-prefixes
attribution: ai-generated
featured: false
---

A support assistant sends the same policy and tool definitions with each model request. A request builder places a fresh ticket timestamp at the beginning of the prompt. Even when two requests share substantial text after that field, the identical prefix ends early. For APIs that cache reusable prompt prefixes, the arrangement of fixed and variable input affects eligibility.

## Put shared content before request data

The OpenAI prompt caching example describes matching at the beginning of the input for supported requests. Place versioned instructions and stable examples ahead of the ticket content. Keep the tool definitions and their order stable when tools are used. The actual request must still follow the message and tool format supported by the selected endpoint.

```text
Stable instructions for policy version 7
Stable routing examples for policy version 7
Current ticket text, timestamp, and allowed destinations
```

Keep policy versions explicit in configuration and diagnostics. When a rule changes, change the shared instructions even though that may reduce reuse temporarily. Avoid padding a short prompt solely to cross a caching threshold. More input can increase cost and complicate behavior, and caching details vary by model.

## Observe reuse at the provider boundary

Inspect the reported cached input tokens for the endpoint. Compare equivalent requests that vary only near the end with a control that changes early text. Keep model and request format fixed in the comparison. The trade-off of standardizing a prefix is reduced room for per-request ordering. Some tasks may respond better when the input is arranged differently, so track output quality alongside token usage.

A prompt cache reuses input processing. Each request still produces a response. An application cache that returns a stored answer has separate correctness and freshness requirements.

## Verify the change with a controlled replay

Select safe test tickets and replay a small series with a warmup request. Record total and cached input tokens, plus end-to-end latency, for each call. Look for repeated prefix reuse while accounting for cache lifetime and request variation. Run the same test after changing the policy version to ensure the current instructions affect the response even when the previous version showed cache reuse.

## References

- [OpenAI Cookbook, prompt caching examples](https://raw.githubusercontent.com/openai/openai-cookbook/main/examples/Prompt_Caching101.ipynb)
