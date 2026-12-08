---
title: "Plan node drains around PodDisruptionBudgets"
description: "Use disruption budgets to protect service availability during voluntary maintenance and test what blocks eviction."
date: 2026-12-08
category: "Cloud and DevOps"
tags: ["kubernetes","availability","operations"]
slug: kubernetes-disruption-budget-drain
attribution: ai-generated
featured: false
---

A team can run several replicas of a service yet lose more capacity than expected during a node maintenance window. Several evictions may happen close together, especially if an operator drains multiple nodes. A PodDisruptionBudget defines a limit that cooperating voluntary eviction requests observe. It is useful when a workload needs a minimum number of healthy replicas to handle normal traffic during maintenance.

## Pick a budget based on serving capacity

If three replicas serve a small application and two are needed during maintenance, a minimum of two available pods is a sensible starting point. Match the selector to the intended workload and verify that replicas land on multiple nodes. Then check that the cluster can schedule replacements elsewhere. A budget can regulate how fast voluntary evictions proceed, while placement and capacity determine whether a replacement can become ready.

## Understand why a drain can stall

If one replica is already unready, the cluster may have no room for another voluntary eviction under the configured budget. The maintenance command may wait until the workload recovers or new capacity becomes available. That protection comes with an operational cost because a tight budget can block a drain. A sudden node failure also falls outside what the budget can prevent, so design for involuntary loss separately.

## Rehearse before the maintenance window

Drain a test node using the same workflow as production and watch the available replica count, pending pods and eviction events. Then repeat with one replica intentionally unready. A useful runbook describes how to distinguish genuine capacity pressure from an overly broad selector. It should also identify who can decide whether to add capacity, repair the workload or postpone the drain when the budget cannot be satisfied.

## References

- [Primary documentation](https://kubernetes.io/docs/concepts/workloads/pods/disruptions/)
