---
title: "Transfer byte buffers to Node.js workers deliberately"
description: "Give CPU-heavy Node.js workers ownership of dedicated buffers and test copy and transfer behavior before adding concurrency to a processing pipeline."
date: 2026-12-02
category: "Software Engineering"
tags: ["node-js","worker-threads","binary-data"]
slug: node-worker-transfer-buffer-ownership
attribution: ai-generated
featured: false
---

A service receives image tiles and computes a CPU-heavy checksum. Moving the computation to a worker protects the main thread from that CPU work, but sending large payloads can involve copying their contents. A transfer list can move an ArrayBuffer to the worker. It also changes what the sender may do with the buffer after sending it.

## Allocate a backing buffer you own

A typed array is a view over a buffer. Put the underlying ArrayBuffer in the transfer list. If the transfer succeeds, views of that buffer in the sender become unusable because the underlying storage has been detached. Use an allocation dedicated to a single job so unrelated views are unaffected.

```js
export function sendTile(worker, jobId, incomingBytes) {
  const owned = new Uint8Array(incomingBytes.byteLength);
  owned.set(incomingBytes);
  worker.postMessage({ jobId, tile: owned }, [owned.buffer]);
}
```

Node buffers can share a backing allocation, especially when created from a pool. Copy incoming bytes into a standalone typed array when ownership or allocation provenance is unclear. That initial copy has a cost but makes the ownership boundary explicit. If the producer can fill a dedicated buffer directly, it can skip the copy in the example.

## Define what happens when a worker fails

A transfer is a handoff, so a sender that needs to retry must retain a separate source or reconstruct the data. Give every job an identifier and handle worker errors and exits so pending callers receive a result or an explicit failure. Bound the number and total bytes of jobs waiting for a worker. Otherwise moving CPU work off the main thread can introduce an unbounded memory queue.

The trade-off is between copying overhead and the flexibility of retaining bytes. For small inputs, cloning can simplify retries. For large inputs, measure end-to-end latency and memory under realistic concurrency before deciding on transfer as the default.

## Verify bytes and ownership separately

Send a known asymmetric byte pattern and assert that the worker receives it intact. Check that a dedicated transferred buffer has zero byte length on the sender after handoff. Send a cloned buffer in a separate test and verify the sender still reads it. Simulate a worker exit and assert that the waiting job is resolved as a failure and that any retry has a usable data source.

## References

- [Node.js 22 documentation, worker threads and transfer lists](https://raw.githubusercontent.com/nodejs/node/v22.x/doc/api/worker_threads.md)
