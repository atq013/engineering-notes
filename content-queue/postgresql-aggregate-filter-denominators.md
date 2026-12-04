---
title: "Use PostgreSQL FILTER to preserve report denominators"
description: "Calculate several status counts over one population and verify that missing events, nulls, and join fan-out do not distort the report."
date: 2026-12-02
category: "Databases"
tags: ["postgresql","analytics","sql"]
slug: postgresql-aggregate-filter-denominators
attribution: ai-generated
featured: false
---

A subscription report groups payment attempts by merchant. It needs total attempts, successful attempts, and attempts awaiting review. Placing a success predicate in the query's WHERE clause removes failures before aggregation, inflating the success rate. Conditional aggregates let each measure select its own rows while keeping the report population visible.

## Define the population once

Apply shared reporting boundaries in WHERE, including a half-open timestamp window. Use FILTER on each aggregate for its individual condition. COUNT with a star counts input rows, including rows whose status is null. A filter only passes rows where its predicate is true, so track missing statuses explicitly if they indicate incomplete data.

```sql
SELECT merchant_id,
       count(*) AS attempts,
       count(*) FILTER (WHERE status = 'paid') AS paid,
       count(*) FILTER (WHERE status = 'review') AS in_review,
       count(*) FILTER (WHERE status IS NULL) AS unknown
FROM payment_attempts
WHERE attempted_at >= $1 AND attempted_at < $2
GROUP BY merchant_id;
```

## Protect the grain of the report

The example counts attempts. Joining attempts to several events per attempt can multiply the rows that reach every aggregate. If the measure needs event information, first reduce the events to one row per attempt or express the condition as an existence check. If merchants with no attempts must appear, start from merchants and handle the resulting null-extended rows deliberately. Counting a non-null attempt identifier in an outer join avoids treating the synthetic row as an attempt.

The trade-off for combining measures in one query is a shared scan and a shared row grain. When two metrics require incompatible populations or joins, separate queries can make the definitions easier to audit. Specify how a dashboard displays a zero denominator before attempting to calculate a rate.

## Verify the numbers against a small ledger

Seed a merchant with paid, failed, pending-review and null statuses, and document the expected count for each measure. Add multiple event rows for one payment to detect accidental fan-out. Include attempts at both window boundaries, then compare the grouped totals with a manually enumerated fixture. Test the no-attempt merchant separately if the report promises to show it.

## References

- [PostgreSQL 17 documentation, aggregate expressions](https://raw.githubusercontent.com/postgres/postgres/REL_17_STABLE/doc/src/sgml/syntax.sgml)
