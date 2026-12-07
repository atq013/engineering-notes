---
title: "Stage a PostgreSQL check constraint on a live table"
description: "Separate enforcement for new writes from verification of historical data, then test both stages and observe the locks involved."
date: 2026-12-02
category: "Databases"
tags: ["postgresql","migrations","constraints"]
slug: postgresql-validate-new-check-constraints
attribution: ai-generated
featured: false
---

A fulfillment service wants to enforce that every parcel has nonnegative weight. The table contains historical imports, including records that have never been checked. Adding the constraint and scanning the whole table in one operation can hold a restrictive lock while PostgreSQL reads existing rows. A staged constraint gives the team a way to enforce the rule before cleaning up the history.

## Install the rule for future writes

Add a named check constraint with NOT VALID in PostgreSQL 17. Existing rows are verified later. New inserts and updates must already satisfy the constraint, so deploy any application changes that produce compatible values first. Since a check expression can pass when it evaluates to null, handle nullability separately if every row must have a measured weight.

```sql
ALTER TABLE parcels
  ADD CONSTRAINT parcels_weight_nonnegative
  CHECK (weight_grams >= 0) NOT VALID;
```

Keep this migration short and commit it independently. Run it with a suitable lock timeout so it fails cleanly when another transaction blocks the initial lock acquisition. Review locking for the specific schema, particularly if the table has partitions or related migration work.

## Reconcile history and validate separately

Identify rows that violate the rule and correct them using an auditable business process. An update that leaves a historical row in violation can still be rejected after enforcement starts, even when it touches an unrelated field. When the data is ready, issue VALIDATE CONSTRAINT in another transaction. PostgreSQL uses a less restrictive lock for this validation than for the ordinary constraint addition, so normal writes can generally continue during the scan.

The trade-off is a period when historical rows remain inconsistent. Expose that state in migration tracking and establish an owner for finishing cleanup. Scanning the table also consumes database resources even though it uses a weaker lock.

## Verify the two phases with concurrent sessions

In staging, seed a historical violation before installing the rule. Confirm that a new invalid write is rejected and that validation fails while the old violation remains. Fix the historical row, validate again, and inspect the catalog's validation state. Repeat while a second session performs normal writes so the rollout plan reflects observed lock behavior.

## References

- [PostgreSQL 17 documentation, ALTER TABLE](https://raw.githubusercontent.com/postgres/postgres/REL_17_STABLE/doc/src/sgml/ref/alter_table.sgml)
