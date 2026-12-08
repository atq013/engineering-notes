---
title: "Page invoice history with a stable PostgreSQL cursor"
description: "Use a compound cursor to keep invoice history pagination deterministic when timestamps repeat."
date: 2026-12-08
category: "Databases"
tags: ["postgresql","pagination","sql"]
slug: postgres-keyset-invoice-history
attribution: ai-generated
featured: false
---

An accounts payable dashboard often opens on the newest invoices and lets reviewers scroll backward. Ordering by creation time alone leaves a gap in the design because imports can assign the same timestamp to multiple rows. An invoice ID gives the database a stable tie breaker. Capture both values from the last invoice actually shown, and use that pair as the starting boundary for the next query.

## Turn the ordering into a predicate

For descending order, use `ORDER BY created_at DESC, id DESC`. The next page adds `(created_at, id) < ($1, $2)` to the same filter. Request one extra row to detect another page. If the display limit is twenty, the cursor comes from row twenty and the extra row remains available for the next request. An index beginning with the equality filter, such as the tenant ID, followed by both sort columns is a reasonable starting point.

## Decide what happens while records change

A cursor describes a position in an ordering. An invoice inserted ahead of that position appears when a reviewer refreshes the first page. Changing a sort value during a session can move an invoice across the boundary. Prefer an immutable ingestion timestamp for this view. A consistent export has different requirements and may need a transaction snapshot or a saved upper bound. Those approaches introduce transaction lifetime or implementation overhead.

## Test the boundary before rollout

Seed four records with identical timestamps, then use a page size of two and verify that all IDs appear once. Add a record ahead of the cursor and confirm the next page remains predictable. Reject malformed cursor values and scope every query to the authenticated tenant regardless of cursor contents. Run an execution plan on representative tenant sizes. A tiny development table often makes an index scan and a full sort look equally cheap.

## References

- [Primary documentation](https://www.postgresql.org/docs/current/functions-comparisons.html)
