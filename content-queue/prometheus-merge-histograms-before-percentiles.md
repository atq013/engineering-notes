---
title: "Aggregate Prometheus histogram buckets before computing p95"
description: "Calculate a fleet latency percentile over pooled observations and use unequal traffic fixtures to catch misleading averages of per-instance percentiles."
date: 2026-12-02
category: "Cloud and DevOps"
tags: ["prometheus","metrics","observability"]
slug: prometheus-merge-histograms-before-percentiles
attribution: ai-generated
featured: false
---

A team plots an average of per-instance p95 request latencies. During a rollout, a canary receives very little traffic and one slow request can move its percentile sharply. Averaging the canary and the busiest instance gives those percentiles equal weight. A fleet percentile should represent the pooled distribution of individual requests. Classic Prometheus histograms expose the cumulative bucket counts needed for that computation.

## Merge rates by bucket boundary

Select a bounded population such as requests for one route. Take a rate of each bucket counter before summing across instances so individual counter resets can be handled. For classic histograms, retain the le label, which carries the upper bucket boundary. In this example the remaining route label produces a separate percentile for each route.

```text
histogram_quantile(
  0.95,
  sum by (le, route) (
    rate(http_request_duration_seconds_bucket[5m])
  )
)
```

Check the instrumentation before combining series. The classic histogram bucket boundaries should match across producers contributing to a route. If one service version omits boundaries used by another, a summed bucket may represent only part of the fleet.

## Understand what the estimate can answer

histogram_quantile estimates a percentile using bucket boundaries and interpolation. A very wide bucket around the percentile can yield a poorly resolved result even when observations are counted correctly. The trade-off in adding boundaries is more time series for classic histograms. Choose boundaries for decisions you need to make and validate their usefulness near those thresholds. For an objective defined by a particular threshold, the fraction of observations in a matching bucket can answer the question more directly.

## Test with unequal traffic

Create two synthetic producers with matching bucket boundaries. Feed one many fast requests and the other only a handful of slow requests. Compare the pooled bucket counts with the expected counts from the input and confirm that the plot reflects the fleet distribution. Simulate a counter reset in one producer and inspect the rate window. Finally check how the dashboard represents a route with no observations so operators can distinguish missing data from healthy latency.

## References

- [Prometheus documentation, histogram_quantile](https://raw.githubusercontent.com/prometheus/prometheus/main/docs/querying/functions.md)
