---
title: "Serialize maintenance tasks with PostgreSQL advisory locks"
description: "Coordinate cooperating maintenance processes with a transaction-scoped lock and explicit ownership rules."
date: 2026-12-08
category: "Databases"
tags: ["postgresql","locks","maintenance"]
slug: postgres-advisory-lock-migration
attribution: ai-generated
featured: false
---

Two scheduled workers can both decide that a reporting refresh is due, particularly after an orchestrator restart. If the refresh touches several tables, there may be no single natural row to lock first. A PostgreSQL advisory lock gives cooperating processes a shared key for that operation. The lock is useful when every competing entry point obtains it before doing work and checks the result if using a try-lock function.

## Choose a stable key and lifetime

Assign the refresh a documented key, or use the two-integer variant with one number for the subsystem and one for the operation. Use a transaction-scoped lock when the database work fits inside one transaction. For a refresh that is safe to skip while another is active, try to acquire the lock and exit clearly when it is held. Record that as a skipped run in job metrics so the dashboard can distinguish contention from failure.

## Keep the boundary honest

Advisory locks coordinate only sessions using the same key and convention. A human manually running the refresh SQL can bypass the convention, and locks in one database cannot coordinate an independent database. Session locks add a further risk in a connection pool because ownership follows the session. The trade-off for a transaction lock is that long external calls extend the transaction lifetime. For a lengthy cross-system job, a durable lease may be a better model.

## Verify failure recovery

Open two connections to a disposable database and start the refresh path in each. Verify that the second worker records a skip, then roll back the first session and confirm a third attempt can acquire the same key. Also test two unrelated keys to confirm that one subsystem need not block another. The critical assertion is that the protected refresh logic never runs in a session that failed to acquire the lock.

## References

- [Primary documentation](https://www.postgresql.org/docs/current/explicit-locking.html)
