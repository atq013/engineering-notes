---
title: "Design database indexes from query shapes"
description: "Learn to choose useful composite indexes, interpret query plans, and account for the write costs of an index."
date: 2026-11-30
category: "Databases"
tags: ["postgresql", "sql", "performance"]
slug: indexes-from-query-shapes
attribution: ai-generated
featured: false
---

An index is a data structure that trades storage and maintenance work for faster access to certain rows. Adding an index to every column often makes writes slower without improving the important queries. Work backward from the access pattern.

## Start with a real query

Imagine an application frequently lists recent orders for a customer:

```sql
SELECT id, created_at, total
FROM orders
WHERE customer_id = $1
ORDER BY created_at DESC
LIMIT 20;
```

A composite index beginning with `customer_id` and followed by `created_at` can support the equality filter and the requested ordering.

```sql
CREATE INDEX orders_customer_created_idx
ON orders (customer_id, created_at DESC);
```

This is a candidate, not a guarantee. The planner may select a different plan based on data distribution, statistics and table size.

## Read the actual plan

In a safe test environment, use `EXPLAIN (ANALYZE, BUFFERS)` to compare row estimates, actual row counts and buffer usage before and after an index change. Remember that `ANALYZE` actually executes the statement. Avoid experimenting on production writes without appropriate safeguards.

A sequential scan is not always a problem. Reading much of a small table can be cheaper than navigating the index and fetching individual rows.

## Budget the maintenance cost

Insertions, deletions, and some updates require index maintenance. Indexes consume storage and cache space, and large changes can affect deployment time. Look for redundant or overlapping indexes before adding another one. Consider workload variation, not just a single benchmark.

## Verify under representative conditions

Test with realistic cardinality and skew. An index that performs well for a typical customer may behave differently for a customer with millions of orders. Monitor observed query duration and write performance after the change.

The best index is the one that supports an important access pattern at an acceptable operational cost.
