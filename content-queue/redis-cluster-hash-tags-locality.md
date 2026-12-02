---
title: "Keep related Redis Cluster keys in the same slot"
description: "Use Redis Cluster hash tags for operations that require key locality and verify how that choice affects tenant distribution."
date: 2026-12-02
category: "System Design"
tags: ["redis","sharding","data-modeling"]
slug: redis-cluster-hash-tags-locality
attribution: ai-generated
featured: false
---

A service stores a shopping cart in two Redis keys, one for items and one for metadata. A script needs both keys. It worked on a single node, but a cluster rejects the operation when the keys hash to different slots. Redis Cluster can place related keys together if their names carry the same hash tag. The key design must keep the scope of that co-location small.

## Choose a tag for the unit of work

Redis Cluster ordinarily computes a slot from the key. When a key has a valid hash tag, it hashes the nonempty section between the first opening brace and the first closing brace that follows it. Use a stable cart identifier as that value. The rest of each key keeps its purpose clear to operators.

```text
cart:{c42}:items
cart:{c42}:metadata
cart:{c43}:items
```

The first two keys share a slot because they use the same tag. Another cart can land in any slot, including the same slot by chance. Normalize or encode the identifier before interpolation if it may contain braces. Keep related-key construction in one module so every caller follows the same format.

## Keep co-location proportional

Putting every cart in a merchant's slot would enable merchant-wide operations but concentrates storage and request pressure on the node that owns that slot. The trade-off for cart-level co-location is that operations across multiple carts must be orchestrated outside the single-slot command. If the business requires an atomic change across carts, revisit where the authoritative transaction should occur.

Changing key names in production creates a migration problem. Decide where old keys remain readable, how in-flight writers are coordinated, and when older key names can safely expire.

## Verify slot choice before deploying

Use CLUSTER KEYSLOT against a cluster-capable server to assert that the two related keys resolve to the same slot. Generate realistic cart identifiers and inspect slot distribution to catch an accidentally constant tag. Finally run the intended multi-key operation on a test cluster. A standalone integration test cannot expose a cross-slot error, so exercise both a valid pair and a pair known to be in different slots.

## References

- [Redis 7.2 implementation of cluster key slot selection](https://raw.githubusercontent.com/redis/redis/7.2/src/cluster.c)
