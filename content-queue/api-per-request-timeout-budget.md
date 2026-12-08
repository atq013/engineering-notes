---
title: "Allocate request timeouts across downstream calls"
description: "Share one end-to-end deadline across service calls and keep enough time to produce a useful response."
date: 2026-12-08
category: "System Design"
tags: ["timeouts","reliability","services"]
slug: api-per-request-timeout-budget
attribution: ai-generated
featured: false
---

An API can have a two-second response target and still spend far longer waiting if each of three downstream calls receives its own two-second timeout. An end-to-end deadline makes the available time explicit across the entire request. That helps callers choose whether to retry, return a partial response or abandon work that cannot finish in time.

## Pass remaining time through the call chain

Measure a deadline at ingress and calculate the remaining allowance before starting each consequential operation. For example, if a request has 600 milliseconds left, reserve some of that time for serialization and response delivery. Use the rest for the downstream operation. Some RPC libraries can propagate deadlines, and other protocols need a service agreement. Avoid relying on a client's clock timestamp if the systems do not share sufficiently synchronized clocks.

## Make retries respect the same deadline

A retry consumes time from the original request budget. Starting a fresh full timeout on a retry can overwhelm a dependency during a slowdown. Treat a retry as eligible only if it is safe for that operation and meaningfully likely to finish before the deadline. The trade-off is that an aggressive deadline can lose work that would have succeeded just outside the window, so tune it against observed service latency and actual user expectations.

## Test the deadline with a slow dependency

Use a fake downstream service that waits longer than its allocation. Verify that the caller returns its intended error or partial result and that cancellation reaches the downstream work where the protocol supports it. Add a sequential test that spends most of the allowance in the first call and verify the second gets only the remainder. This catches timeout resets that succeed in ordinary tests but surface under load.

## References

- [Primary documentation](https://grpc.io/docs/guides/deadlines/)
