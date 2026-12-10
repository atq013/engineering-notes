---
title: "Give slow Kubernetes containers a startup budget"
description: "Use startup probes for slow initialization and keep readiness and liveness tied to distinct decisions."
date: 2026-12-08
category: "Cloud and DevOps"
tags: ["kubernetes","probes","containers"]
slug: kubernetes-startup-probe-migrations
attribution: ai-generated
featured: false
---

A service that loads a search dictionary can take far longer to initialize than it takes to answer a normal request. If a liveness probe begins with the same deadline used for an already running container, Kubernetes may restart the process before it ever finishes loading. Give the container an explicit startup probe and preserve separate checks for whether it should receive traffic and whether a restart is likely to help.

## Define what startup completion means

Choose a startup endpoint or command that reports success only after the essential local initialization finishes. Size the probe window from observations under realistic startup conditions, including cold nodes and slower disks. Once startup succeeds, Kubernetes can proceed with the normal liveness and readiness probes. Keep the readiness check sensitive to conditions that prevent useful requests and use liveness for failures that restarting the container can plausibly correct.

## Avoid cascading restarts

If an external database is temporarily unavailable, all containers can become unready at once. Making liveness depend on the same external call can also restart all of them, which increases pressure on the recovering dependency. The trade-off is that an overly generous startup threshold delays recognition of a broken image. Track startup latency separately and distinguish a normal slow initialization from repeated failures with no useful progress.

## Prove the rollout behavior

In a test namespace, start a version with intentionally delayed initialization. Check that its restart count stays stable, and verify that traffic arrives only after readiness succeeds. Then make the process unresponsive after startup and confirm that liveness restarts it as intended. Test loss of the database independently to see whether the readiness behavior matches the service contract. A rollout can appear healthy when only the happy path has been tested.

## References

- [Primary documentation](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/)
