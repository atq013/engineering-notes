---
title: "Prevent overlapping room reservations with PostgreSQL ranges"
description: "Represent reservations as half-open timestamp ranges and use an exclusion constraint to reject conflicts across concurrent writes."
date: 2026-12-02
category: "Databases"
tags: ["postgresql","constraints","scheduling"]
slug: postgresql-exclude-overlapping-room-bookings
attribution: ai-generated
featured: false
---

A meeting room API checks for an overlapping reservation and then inserts a booking. Two simultaneous requests can both pass the lookup when neither has committed its insert. A database exclusion constraint can enforce the rule at the point of write. The application still owns the error message and any business rules about which rooms are bookable.

## Model the accepted interval precisely

Use half-open time ranges so an appointment ending at ten and a second starting at ten can coexist. Store instants in timestamp-with-time-zone fields. Require a positive duration explicitly because an empty range would not overlap another reservation. This example assumes PostgreSQL with the btree_gist extension available for equality over the room identifier.

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE room_reservations (
  room_id bigint NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  CHECK (starts_at < ends_at),
  EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
);
```

The exclusion constraint rejects a pair of rows when the room IDs are equal and the ranges overlap. Reservations for different rooms can use the same interval. Translate an exclusion violation into an availability conflict at the API boundary.

## Decide which rows occupy a room

The example treats every stored reservation as occupying its room. If the system keeps canceled reservations, a partial exclusion constraint can limit enforcement to rows in occupying states. Model transitions into those states as operations that can fail with a conflict. Also decide whether temporary holds block confirmed reservations and when those holds expire.

The trade-off is index maintenance and database-specific schema. Existing overlaps must be investigated before installing the constraint. Give administrators a recovery path for moving reservations, because an update that changes an interval must satisfy the same rule as a new row.

## Verify boundaries and concurrent writes

Test equal endpoints, adjacent intervals, a partial overlap, and simultaneous bookings in different rooms. Use two separate database connections for the race test. Hold an overlapping insert open in one transaction, attempt the conflicting insert from the other, then commit the first. Confirm that only one reservation persists and that the losing API response offers a usable conflict outcome.

## References

- [PostgreSQL 17 documentation, range types and exclusion constraints](https://raw.githubusercontent.com/postgres/postgres/REL_17_STABLE/doc/src/sgml/rangetypes.sgml)
