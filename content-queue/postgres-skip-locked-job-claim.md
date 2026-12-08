---
title: "Claim PostgreSQL jobs without waiting on busy workers"
description: "Use row locks and a short transaction to coordinate workers that share a database-backed queue."
date: 2026-12-08
category: "Databases"
tags: ["postgresql","queues","concurrency"]
slug: postgres-skip-locked-job-claim
attribution: ai-generated
featured: false
---

A small image processing service can keep pending work in the same database as its application state. Competing workers need to agree on who owns a row before they start an expensive conversion. Selecting the oldest pending row in one statement and marking it later in another transaction leaves room for two workers to see the same candidate. Make the selection and state transition part of one short transaction.

## Lock during selection

Query eligible rows in a deterministic order and use `FOR UPDATE SKIP LOCKED` with a small limit. Change the selected rows to running and record a lease owner and expiry before committing. A worker that encounters a row already locked by another transaction can continue to a different candidate. Process the image after commit. Keeping the database transaction open during conversion would retain locks and occupy a connection throughout external work.

## Recover work after a crash

Treat the lease as an ownership record. A periodic recovery process can requeue expired rows, and the final update should match the lease owner or generation so an expired worker cannot overwrite a newer result. External side effects still need idempotency. For instance, write the rendered image to a predictable destination derived from the job ID and source version. The cost of leases is additional state and monitoring, particularly when jobs vary widely in duration.

## Exercise contention deliberately

Run two sessions against several pending rows. Hold the first claim transaction open and verify the second session takes another candidate. Then simulate a crash after commit and check that recovery eventually returns the abandoned job to eligibility. The lock-skipping behavior trades strict order for throughput, so track the age of the oldest pending row. A queue with a stuck item can look healthy if the only dashboard metric is total jobs processed.

## References

- [Primary documentation](https://www.postgresql.org/docs/current/sql-select.html)
