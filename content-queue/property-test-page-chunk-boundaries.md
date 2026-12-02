---
title: "Property-test a chunker for missing and reordered items"
description: "Generate arrays and chunk sizes to verify order, coverage, and bounds instead of relying on a few evenly divisible examples."
date: 2026-12-02
category: "Engineering Best Practices"
tags: ["property-testing","typescript","testing"]
slug: property-test-page-chunk-boundaries
attribution: ai-generated
featured: false
---

A web client splits selected inventory identifiers into bulk update requests. Tests cover twelve items with a chunk size of four, but a loop condition drops the last short chunk when someone selects thirteen items. Example tests around boundaries are valuable. A property test can also explore many lengths and chunk sizes while checking guarantees that every valid input should satisfy.

## State the properties independently

For positive sizes, chunks should be nonempty, respect the size limit, and flatten to the original sequence. Compare whole sequences so duplicate identifiers and their positions are preserved. The sample assumes the production function is named chunk and that invalid sizes are handled by separate tests.

```typescript
import assert from "node:assert/strict";
import fc from "fast-check";
import { chunk } from "./chunk.js";

fc.assert(
  fc.property(
    fc.array(fc.integer({ min: 0, max: 5 }), { maxLength: 100 }),
    fc.integer({ min: 1, max: 20 }),
    (items, size) => {
      const original = items.slice();
      const groups = chunk(items, size);
      assert.deepEqual(items, original);
      assert.deepEqual(groups.flat(), original);
      assert.ok(groups.every(group => group.length >= 1 && group.length <= size));
    },
  ),
);
```

The narrow identifier range encourages duplicate values, helping detect accidental deduplication. Copy the input before calling the function so a mutation cannot also change the expected result. If the contract requires every group except the last to be full, add that property explicitly. The current checks would permit a chunker that emitted only singleton groups.

## Keep failures reproducible

Keep the seed and counterexample path from a failure so the run can be reproduced with the same generator and configuration. Shrinking can suggest a smaller failing case, but the minimal example depends on the generated values and the property. The trade-off is a wider input space and more test runs in exchange for coverage of interactions that are easy to miss in handwritten cases.

## Confirm the property catches the intended defects

Temporarily run it against a local variant that drops the final group and another that sorts the results. Verify it can catch both, then preserve useful failures as explicit regression examples. Include direct tests for empty input, size one, and invalid sizes. Properties intended for valid inputs do not exercise API error handling without a generator for those inputs.

## References

- [fast-check source and API comments for array generators](https://raw.githubusercontent.com/dubzzz/fast-check/main/packages/fast-check/src/arbitrary/array.ts)
