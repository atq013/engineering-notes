---
title: "Model asynchronous UI states with discriminated unions"
description: "Use explicit TypeScript state variants and exhaustive handling to make invalid UI state combinations harder to represent."
date: 2026-11-30
category: Web Development
tags: ["typescript", "state-machines", "frontend"]
slug: asynchronous-ui-discriminated-unions
attribution: ai-generated
featured: false
---

A loading interface often begins with three fields: a boolean, an optional data value, and an optional error. That is simple until a refresh leaves old data on the screen, a failed request allows a retry, or two requests finish out of order. Several combinations of those fields become possible even when the product does not define what they mean. Explicit state variants make the intended combinations part of the application's type model.

## Make the state vocabulary explicit

A discriminated union defines a set of variants with a shared literal property. Instead of checking whether an optional error exists, a renderer can branch on the status and receive the fields associated with that status. Start by deciding the transitions the user experience actually supports. For a list that clears its content on a new request, four states may suffice:

```ts
type LoadState<T> =
  | { status: 'idle' }
  | { status: 'loading'; requestId: string }
  | { status: 'success'; data: T }
  | { status: 'failure'; message: string };

function summary(state: LoadState<string[]>): string {
  switch (state.status) {
    case 'idle': return 'Ready';
    case 'loading': return 'Loading';
    case 'success': return `${state.data.length} items`;
    case 'failure': return state.message;
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
}
```

The literal `status` property allows TypeScript to narrow the union in each branch. If a new variant is added without updating the switch, the assignment to `never` becomes a type error.

## Model transitions, not just snapshots

The union prevents some impossible data combinations, but it does not automatically prevent a late response from overwriting a newer request. When starting a new request, attach a request identifier. Only transition from loading to success or failure when the completion identifier matches the active request. Cancellation can reduce unnecessary work, but matching identifiers still protects the state update if a completion arrives unexpectedly.

A design with stale-while-refresh needs a different vocabulary. For example, a `refreshing` variant can require existing data and an active request identifier. Do not treat the additional variant as mere stylistic overhead; it expresses a product decision about what should remain visible.

## Test the boundaries of the state model

Test transitions from idle to loading, completion after cancellation, failure followed by retry, and out-of-order completion. The trade-off is extra modeling work for simple interfaces. A union usually pays off when the states have distinct required fields or when multiple interactions can occur concurrently. It does not validate JSON received from a server at runtime; boundary validation remains necessary.

Keep the union near the workflow that owns it, and prefer variant names that communicate user-visible behavior. Exhaustiveness becomes a useful maintenance signal rather than another collection of boolean flags.

## References

- [TypeScript Handbook: Narrowing and discriminated unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
- [TypeScript Handbook: Unions and intersections](https://www.typescriptlang.org/docs/handbook/unions-and-intersections.html)