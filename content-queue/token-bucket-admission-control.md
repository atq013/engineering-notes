---
title: "Set burst and sustained limits with a token bucket"
description: "Use a monotonic clock to enforce a per-process request budget that can absorb short bursts without allowing permanently elevated traffic."
date: 2026-12-02
category: "System Design"
tags: ["rate-limiting","capacity","api-design"]
slug: token-bucket-admission-control
attribution: ai-generated
featured: false
---

A thumbnail endpoint should tolerate a browser opening several images at once without allowing one caller to sustain that burst indefinitely. A fixed per-second counter can allow larger spikes around a window boundary. A token bucket instead stores a bounded allowance and replenishes it according to elapsed time. Separate the refill rate from the largest burst the service can absorb.

## Charge requests against replenished capacity

This Python example implements one unit per request within a single process. Callers supply a monotonic timestamp in seconds. The bucket begins full, clamps refill to capacity, and consumes one token only for accepted work. The state update needs a lock if several threads access the same object.

```python
class Bucket:
    def __init__(self, capacity, rate, now):
        self.capacity = capacity
        self.rate = rate
        self.tokens = capacity
        self.updated_at = now

    def admit(self, now):
        elapsed = now - self.updated_at
        self.updated_at = now
        self.tokens = min(self.capacity, self.tokens + elapsed * self.rate)
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True
```

Use positive capacity and rate values in configuration. A capacity below one makes this unit-cost example unable to admit requests. Supply timestamps in nondecreasing order so a wall-clock adjustment cannot create or remove allowance unexpectedly.

## Choose how widely the budget applies

A per-process bucket is inexpensive and can continue working when a shared store is unavailable. Its limitation is that a caller routed to several replicas can use a separate allowance at each replica. A global budget needs coordination, a clear decision about failure behavior, and a storage operation that updates the bucket atomically. Prefer the local approach when its approximate behavior matches the requirement.

## Verify with an explicit clock

Start a bucket with two tokens and one token added per second. At time zero the first two admissions pass and the third fails. At half a second it still fails. At one second the next request succeeds. Advance time substantially and confirm that available capacity still caps the next burst. Test the concurrency or routing model independently from this deterministic arithmetic.

## References

- [Linux kernel implementation and explanation of the token bucket filter](https://raw.githubusercontent.com/torvalds/linux/master/net/sched/sch_tbf.c)
