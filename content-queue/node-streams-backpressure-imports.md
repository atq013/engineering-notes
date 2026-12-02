---
title: "Stream large Node.js exports with bounded buffering"
description: "Connect a record source to an output file with pipeline and verify that a slow destination applies backpressure and failures dispose of resources."
date: 2026-12-02
category: "Software Engineering"
tags: ["node-js","streams","data-export"]
slug: node-streams-backpressure-imports
attribution: ai-generated
featured: false
---

A reporting service exports transactions to a newline-delimited JSON file. A first version reads the whole result into an array and writes it after serialization. On a large export, the process holds the records and their serialized representation together. Streaming helps only when the producer responds to downstream pressure rather than filling another queue in memory.

## Connect the producer and consumer

Start with a source that fetches records in bounded pages or uses a database cursor. Give the source a cleanup path, such as a finally block that closes the cursor. Then connect it to a destination with the promise form of Node's pipeline. The generator yields one string per record, so it does not accumulate the whole export.

```js
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";

async function* ndjson(records) {
  for await (const record of records) {
    yield JSON.stringify(record) + "\n";
  }
}

export async function writeExport(records, temporaryPath) {
  await pipeline(ndjson(records), createWriteStream(temporaryPath, {
    flags: "wx",
  }));
}
```

## Publish only completed output

A rejected pipeline can leave a partial file. Use a unique temporary path on the destination filesystem and make the caller responsible for cleanup and publication after success. The storage layer should define whether replacing an existing export name is allowed. If multiple export requests can run at once, limit them separately from the per-stream pressure controls.

A stream's highWaterMark is a buffering threshold rather than a strict cap on memory. A single large record, a producer that prefetches pages, or several simultaneous exports can still consume substantial memory. The trade-off is that smaller database batches reduce memory but can increase round trips. Size batches using representative record sizes and monitor the process under concurrent load.

## Test with a slow and a failing destination

Use an instrumented iterator and a writable stream that completes writes slowly. Check that the source does not consume the entire dataset immediately and that output order matches input order. Then inject a destination error and verify that the export promise rejects, the database cursor closes, and no final artifact becomes visible. Test partial-file cleanup separately because it belongs to the surrounding job.

## References

- [Node.js 22 documentation, streams and pipeline](https://raw.githubusercontent.com/nodejs/node/v22.x/doc/api/stream.md)
