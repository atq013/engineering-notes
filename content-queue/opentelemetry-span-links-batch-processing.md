---
title: "Trace a batch consumer back to multiple producers"
description: "Use OpenTelemetry span links to represent several causal inputs without assigning an arbitrary producer as the sole parent of a processing span."
date: 2026-12-02
category: "Cloud and DevOps"
tags: ["opentelemetry","tracing","observability"]
slug: opentelemetry-span-links-batch-processing
attribution: ai-generated
featured: false
---

A worker combines several queued inventory events into one database operation. The events came from unrelated requests. Making the batch span a child of the first producer gives that producer a privileged place in the trace and obscures the others. Span links can record multiple causal relationships while giving the processing operation a parent that reflects its own execution.

## Preserve each producer context

Have the producer inject trace context into message metadata. At the consumer, extract any valid context from each message and turn it into a link when creating the batch span. Choose the parent based on actual execution. For example, if an existing receive span encloses processing, it can be the parent. The following pseudocode uses a new trace when there is no active receive operation.

```text
links = []
for message in batch:
    producer_context = extract_trace_context(message.metadata)
    if producer_context is valid:
        links.append(link(producer_context))

span = tracer.start_span("inventory.batch.apply",
                         parent=root_context, links=links)
```

Give links at creation time so a head sampler that considers them has the information available. Treat missing or invalid producer metadata as expected input. Processing must still work when a legacy sender has no tracing.

## Bound the tracing cost of large batches

SDKs and backends can limit the number of recorded links. The trade-off for a span per batch is less span volume and less individual detail. Record bounded attributes such as batch size, and decide whether high-value per-message actions merit their own spans. Some trace viewers display links differently from parent-child edges, so verify the workflow in the actual backend before depending on it during incidents.

## Verify the exported relationships

Use an in-memory exporter or collector fixture. Create messages from two known producer traces and one message without metadata. Assert that the batch span carries two links with the correct span and trace identifiers, and check that neither producer is selected as the parent in the root example. Then submit a batch above the configured capacity to understand whether links are dropped and what diagnostic information operators still have.

## References

- [OpenTelemetry trace API specification, links and span creation](https://raw.githubusercontent.com/open-telemetry/opentelemetry-specification/main/specification/trace/api.md)
