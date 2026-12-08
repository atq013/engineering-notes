---
title: "Index a frequently queried PostgreSQL JSONB field"
description: "Use a targeted expression index for a stable JSONB filter and verify the resulting query plan."
date: 2026-12-08
category: "Databases"
tags: ["postgresql","jsonb","indexes"]
slug: postgres-jsonb-expression-index-status
attribution: ai-generated
featured: false
---

An ingestion service keeps a copy of the original invoice metadata in a JSONB column. An operations screen needs to find records by a string property stored inside that document. A broad index may be useful for a range of document queries, while an expression index can target the exact value used by this screen. Identify the common predicate before adding an index so the physical design matches how the application actually queries records.

## Use the same expression in query and index

If the application filters on `metadata ->> 'review_state'`, an expression index can store the text result of that same expression. Choose a query that consistently uses the intended expression and type. If the operations screen always scopes queries by tenant too, consider a multicolumn index that starts with the tenant identifier. Check how missing and null values appear in the query results before relying on them in a partial condition.

## Measure selectivity and write cost

A state shared by most rows may still be faster to read with a sequential scan. Expression indexes also add write and storage overhead. The trade-off makes a targeted index most valuable when the filtering workload is frequent and sufficiently selective. If the property becomes a central business field with strong invariants, a conventional column can make the schema contract clearer than continuing to encode it in a flexible document.

## Compare plans on realistic data

Populate a test table with skew similar to production rather than distributing all states equally. Inspect the query with a rare state, a common state and an absent state. Verify that the query returns correct results for records with missing properties. Compare execution plans and timing across realistic tenant sizes. A plan on a tiny local table is a useful syntax check, but it may not predict decisions on the deployed dataset.

## References

- [Primary documentation](https://www.postgresql.org/docs/current/indexes-expressional.html)
