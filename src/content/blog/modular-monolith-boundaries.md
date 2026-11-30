---
title: "Find good boundaries in a modular monolith"
description: "Use dependency direction, explicit interfaces and ownership rules to keep a growing application modular without unnecessary distributed complexity."
date: 2026-11-30
category: "Architecture and Design Patterns"
tags: ["architecture", "modularity", "design-patterns"]
slug: modular-monolith-boundaries
attribution: ai-generated
featured: false
---

A modular monolith is a single deployable application organized around meaningful internal boundaries. It can offer clear separation of responsibilities without the operational overhead of running every capability as a separate service.

## Organize around capabilities

A folder for controllers, a folder for services and a folder for repositories may be appropriate in a small app. As the app grows, changes to one business capability can spread across every layer. Grouping behavior by capability can make ownership and dependencies easier to understand.

```text
src/
  billing/
    public.ts
    invoice-service.ts
  orders/
    public.ts
    order-service.ts
  shared/
    money.ts
```

A module should expose a small public interface. Other modules should not import its private implementation or update its tables directly without an explicit ownership agreement.

## Watch dependency direction

If billing needs order information and orders need billing information, a circular dependency can appear. Ask which module owns the decision. Sometimes a use-case coordinator belongs above both modules, or an event can communicate a completed state transition. Avoid introducing events just to hide a synchronous dependency.

## Make boundaries testable

Treat the public interface as a contract. Run module-level tests through that interface and enforce import rules with linting or architectural tests. A diagram alone does not prevent a future contributor from bypassing the boundary.

## Split only for a reason

Independent scaling, deployment cadence, failure isolation, or team ownership may eventually justify extracting a service. That extraction is easier when the existing module already owns its behavior, interfaces and data.

A monolith is not inherently unmaintainable. The important distinction is between a single deployment with disciplined boundaries and a tightly coupled codebase where every change affects everything.
