---
title: "Design deployments that can roll back safely"
description: "Treat deployment as a reversible change process with versioned artifacts, health checks and compatible data migrations."
date: 2026-11-30
category: "Cloud and DevOps"
tags: ["deployment", "ci-cd", "reliability"]
slug: deployments-that-can-roll-back
attribution: ai-generated
featured: false
---

A deployment is not complete simply because new processes start. It is complete when the service behaves correctly under representative traffic. Rollback must be planned before release rather than invented during an incident.

## Promote immutable artifacts

Build once and promote the same artifact through environments. Record its version, source revision and configuration assumptions. This avoids differences introduced by rebuilding separately for staging and production.

Keep a known-good artifact available. If an environment requires runtime configuration, validate that configuration against the application version before traffic is routed to it.

## Verify meaningful health

A liveness check asks whether a process is alive. A readiness check determines whether it should receive traffic. A release verification check asks whether important user journeys still work. These are different questions.

Use staged rollout or a canary where the environment supports it. Compare the candidate's error rate, latency and key business outcomes with the existing version. Define thresholds in advance and account for sample size.

## Make schema changes compatible

A rollback can restore code but may not restore the old data shape. Prefer an expand-and-contract migration where possible: introduce an additive schema change, deploy compatible readers and writers, migrate existing data safely, then remove obsolete fields only after older versions are no longer needed.

Do not assume a destructive migration can be undone. Backups, tested restoration and a forward-fix strategy may be necessary.

## Keep the release checklist short

- Identify the exact revision and artifact being deployed.
- Know which checks must pass before rollout continues.
- Define who or what can stop the rollout.
- Confirm that the previous version can operate against the current data.
- Document recovery actions for irreversible changes.

Reliable delivery is built around constrained, observable changes. Reversibility gives engineers room to move quickly without gambling on a perfect release.
