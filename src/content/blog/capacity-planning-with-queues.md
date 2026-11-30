---
title: "Capacity planning with queues and latency budgets"
description: "Understand how arrival rate, service time, backlog and latency targets inform the design of an application under load."
date: 2026-11-30
category: "System Design"
tags: ["capacity", "latency", "queues"]
slug: capacity-planning-with-queues
attribution: ai-generated
featured: false
---

Capacity planning begins with a workload rather than a server count. Describe expected arrivals, peak traffic, service time, and which requests must complete synchronously. A system that handles an average day may still fail under a short burst.

## Model the bottleneck

Suppose a worker processes one item in 200 milliseconds on average. A single worker can handle approximately five items per second, ignoring overhead. Ten independent workers can process roughly fifty items per second if no shared bottleneck limits them.

If sixty items arrive every second, the backlog grows by around ten per second. Adding a queue absorbs temporary bursts, but it does not create processing capacity.

## Connect throughput and time

Little's law relates average work in progress to average throughput and time in a stable system. If a service completes 100 requests per second and a request spends 0.2 seconds in the system on average, the average number of requests in the system is 20.

```text
L = lambda × W
20 = 100 requests/second × 0.2 seconds
```

This describes long-run averages under appropriate steady-state assumptions. It does not predict tail latency or apply unchanged to an indefinitely growing backlog.

## Make overload explicit

Set concurrency limits around scarce resources such as database connections. Use bounded queues, request deadlines, and backpressure. Decide which low-priority work can wait or be rejected. Retrying an overloaded service without limits can amplify the original problem.

## Validate with measurements

Run load tests that include representative payload sizes, realistic dependencies and bursts. Record percentiles rather than only mean latency. Watch saturation, queue age and dependency error rates. Increase traffic until you find the first constraint, then decide whether to optimize, scale or alter the workload.

A capacity model is a hypothesis. Measurements turn it into a usable engineering decision.
