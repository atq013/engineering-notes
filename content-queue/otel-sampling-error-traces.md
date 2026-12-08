---
title: "Choose trace sampling around the questions you ask"
description: "Compare early and late trace sampling for workloads with rare errors or unusually slow requests."
date: 2026-12-08
category: "Cloud and DevOps"
tags: ["opentelemetry","tracing","sampling"]
slug: otel-sampling-error-traces
attribution: ai-generated
featured: false
---

A team investigating scattered latency spikes may find that ordinary trace sampling discards the exact requests it wants to examine. A policy chosen at request start has limited knowledge of how the request ends. A policy applied after spans arrive can consider status and duration, but needs infrastructure that can bring related spans together. The right choice depends on the diagnostic questions and on the volume the telemetry pipeline can handle.

## Establish a predictable baseline

Head sampling can select a stable subset of traces early and propagate the decision across services. That reduces instrumentation and ingestion load when the main goal is a representative view under steady traffic. Document the chosen sampling ratio and remember that rare errors can disappear from a low-rate sample. Keep independent error counters even when a trace for a particular failure may be unavailable.

## Budget for decisions after collection

Tail sampling can keep a high proportion of error traces or exceptionally slow traces if the collector has the necessary spans before it decides. This requires routing related spans consistently and allowing time for late arrivals. The trade-off is memory, network and processing overhead in the telemetry pipeline. Trace completeness can suffer when collectors restart, spans arrive late or a traffic spike exceeds capacity.

## Compare policies with test traffic

Generate a controlled set of successful, failed and delayed requests and record how many traces each policy retains. Check trace completeness across two services, and monitor collector memory during a burst. Repeat with late spans so you understand what the wait period costs. Use metrics for counts and trend estimates, because a policy that intentionally favors failures can make the trace sample unsuitable as a direct estimate of the real failure rate.

## References

- [Primary documentation](https://opentelemetry.io/docs/concepts/sampling/)
