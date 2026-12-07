---
title: "Keep concurrent Node.js request logs correlated"
description: "Carry a request identifier through asynchronous service calls and verify isolation when multiple requests overlap in one Node.js process."
date: 2026-12-02
category: "Cloud and DevOps"
tags: ["node-js","logging","observability"]
slug: node-request-context-async-local-storage
attribution: ai-generated
featured: false
---

A Node.js service emits logs from its HTTP handler, a storage adapter, and an asynchronous notification client. During an incident, messages from concurrent requests interleave. Passing a request ID through every intermediate signature would work, but many of those functions only forward work. An asynchronous context can carry narrow diagnostic metadata through the request's lifetime.

## Establish context at ingress

Use one AsyncLocalStorage instance for the process. Call run at the HTTP boundary with a fresh store, then create the request's asynchronous operations inside that callback. Code invoked through supported asynchronous operations can call getStore and recover the same store. Outside a request the result may be undefined, so shared logging code needs a fallback.

```js
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

const requestContext = new AsyncLocalStorage();

export function withRequestContext(handle) {
  return requestContext.run({ requestId: randomUUID() }, handle);
}

export function log(message) {
  const requestId = requestContext.getStore()?.requestId;
  console.log(JSON.stringify({ requestId, message }));
}
```

## Limit what follows asynchronous work

Keep the store small and treat its fields as immutable. A logger can add correlation without making the store responsible for authorization or application behavior. Work intentionally detached from the request can outlive the response and still carry its context if created within the callback. When handing off a background job, send an explicit correlation field in the job payload so another process can record the relationship.

The limitation is that unusual callback APIs or custom asynchronous resources can lose context. If a specific adapter drops it, identify the boundary before using an AsyncResource or a binding helper. Passing explicit context is often simpler for cross-process calls and keeps important dependencies visible.

## Verify interleaving and missing context

Wrap two handlers in separate contexts and force their promises to resolve in the opposite order from initiation. Assert that every message from each request carries its own ID. Add a startup log outside either request and check that logging still succeeds. Include at least one real adapter in the test because a promise-only fixture cannot establish how a third-party callback behaves.

## References

- [Node.js 22 documentation, asynchronous context tracking](https://raw.githubusercontent.com/nodejs/node/v22.x/doc/api/async_context.md)
