---
title: "Choose transaction isolation around business invariants"
description: "Understand how PostgreSQL isolation levels affect concurrent business decisions, and why retry boundaries belong in application design."
date: 2026-11-30
category: Databases
tags: ["postgresql", "transactions", "concurrency"]
slug: transaction-isolation-business-invariants
attribution: ai-generated
featured: false
---

Two requests can each perform a correct calculation and still produce an incorrect combined outcome. This happens when the correctness of an operation depends on data read before a concurrent transaction changes it. Isolation is the database's way of constraining what concurrent transactions can observe and how their results can interact. The choice should follow the business invariant rather than a blanket preference for the strongest setting.

## Describe the invariant before choosing an isolation level

Suppose a scheduling system requires at least one technician to remain available during a particular shift. An update that marks one person unavailable may be valid in isolation, but two simultaneous requests can both observe two available technicians and each mark a different person unavailable. They update different rows, so a conflict over a single row is not sufficient to protect the overall condition. This is an example of write skew.

Start by stating the rule, the records participating in the rule, and what must happen if another request changes those records while the operation is in flight. Where possible, enforce invariants directly using database constraints. Not every multi-row invariant can be expressed as a simple check constraint.

## Distinguish statement snapshots from transaction snapshots

In PostgreSQL, the default Read Committed level gives each ordinary statement a snapshot of data committed before that statement begins. A second query in the same transaction can therefore observe a newer committed state. Repeatable Read offers a stable snapshot across the transaction, but a stable snapshot alone does not guarantee that every combined business decision is serializable.

Serializable isolation adds checks for conflicting patterns of reads and writes. If the database cannot maintain a serializable outcome, one transaction may be aborted. A conceptual transaction boundary looks like this:

```sql
BEGIN ISOLATION LEVEL SERIALIZABLE;
-- Read the current shift; enforce the business invariant.
-- Update the selected technician if the invariant permits it.
COMMIT;
```

The comments stand in for application queries; the example is deliberately not a complete scheduling implementation.

## Retrying the complete decision

A serialization failure is not an invitation to repeat only the final update. The entire decision must be made again using a new transaction and current observations. Limit retry attempts and introduce backoff. Keep irreversible external effects outside an automatically retried transaction, or coordinate them with durable idempotency and an outbox.

The trade-off is throughput and complexity: strong isolation may introduce retries under contention. Test concurrent operations from separate sessions, measure abort rates, and check that the invariant holds after successful commits. Row locking or redesigning ownership of the invariant may be a better fit for a particular workload. Do not assume merely raising the isolation level fixes application logic.

## References

- [PostgreSQL documentation: Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- [PostgreSQL documentation: SET TRANSACTION](https://www.postgresql.org/docs/current/sql-set-transaction.html)
