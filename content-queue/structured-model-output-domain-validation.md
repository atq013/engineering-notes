---
title: "Validate structured model outputs before routing tickets"
description: "Separate schema-conforming model output from domain eligibility, refusals, and incomplete responses in a ticket triage workflow."
date: 2026-12-02
category: "AI Engineering"
tags: ["llm","structured-output","validation"]
slug: structured-model-output-domain-validation
attribution: ai-generated
featured: false
---

An internal service asks a model to suggest a queue for each support ticket. A JSON parser can establish that a response is an object. A structured response schema can additionally constrain queue values and field types. Routing still depends on business facts, including which queues accept work for the ticket's product. Treat the returned object as a proposal with a separate eligibility check.

## Give the successful response a narrow shape

For an OpenAI model and endpoint that support Structured Outputs, use the documented supported schema subset. The example uses a finite set of candidate queues and a short rationale for a reviewer. The schema shown is the payload shape, separate from the endpoint configuration that enables strict parsing.

```json
{
  "type": "object",
  "properties": {
    "queue": { "type": "string", "enum": ["billing", "delivery", "manual"] },
    "reason": { "type": "string" }
  },
  "required": ["queue", "reason"],
  "additionalProperties": false
}
```

Check the response state before consuming parsed data. In the Python SDK's Chat Completions parsing flow, refusal can be represented separately, and length or content-filter finish reasons can surface as exceptions. Route those outcomes to a defined fallback and distinguish them from a valid proposal for manual review.

## Apply a deterministic eligibility rule

Read the current queue availability and tenant configuration from the application. Accept a proposed destination only if it is enabled for the ticket. Otherwise leave the record in a manual queue and capture the reason for the fallback. Treat the explanation as free text intended for a reviewer. The trade-off of enum values is a stable contract at the cost of synchronizing schema changes when new destinations are introduced. Keeping eligibility in application code lets it change without generating a new response schema for every tenant.

## Verify each outcome explicitly

Stub a valid and eligible response, an otherwise valid but unavailable queue, a refusal and an incomplete response. Assert the routing effect and reviewer-visible state for each. Then evaluate recommendations against labeled examples before turning on automatic routing. A passing structure test says that an object has the expected shape. It does not establish accuracy on a queue assignment task.

## References

- [OpenAI Python SDK documentation, parsing structured responses](https://raw.githubusercontent.com/openai/openai-python/main/helpers.md)
