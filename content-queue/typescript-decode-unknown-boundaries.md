---
title: "Decode unknown API responses at the TypeScript boundary"
description: "Turn an untrusted JSON response into a narrow application value with explicit runtime validation and predictable failure handling."
date: 2026-12-02
category: "Software Engineering"
tags: ["typescript","validation","api-design"]
slug: typescript-decode-unknown-boundaries
attribution: ai-generated
featured: false
---

An inventory dashboard reads a JSON response from a partner service. A version change switches an available quantity from a number to a string. A type assertion in the fetch helper hides the change from the compiler and the dashboard starts concatenating quantities when it calculates a total. The API response is a runtime value, so place a decoder beside the integration rather than allowing its shape to spread through the app.

## Inspect the fields the app actually uses

Start from unknown. After narrowing the top-level value to a non-null object, use presence and type checks for each required field. Apply domain rules as well as JavaScript value checks. An inventory quantity should be a nonnegative safe integer if the app expects exact integer arithmetic.

```typescript
type Stock = { sku: string; available: number };

function decodeStock(value: unknown): Stock {
  if (
    typeof value !== "object" || value === null ||
    !("sku" in value) || typeof value.sku !== "string" ||
    !("available" in value) || typeof value.available !== "number" ||
    !Number.isSafeInteger(value.available) || value.available < 0
  ) {
    throw new Error("Invalid stock response");
  }
  return { sku: value.sku, available: value.available };
}
```

## Separate failures by origin

Check the response status and parse the response body before applying the decoder. A successful HTTP status can still carry invalid JSON or valid JSON with an incompatible shape. Report those as integration failures and keep the raw payload out of routine logs. Include the partner endpoint and response status in operational context so a contract change can be traced without logging customer data.

The trade-off for a hand-written decoder is duplicated maintenance when the same contract serves many endpoints. A shared runtime schema may pay off once many services rely on the same definitions. For this small input, direct checks also allow deliberate tolerance of unused fields when a partner adds metadata.

## Verify the decoder independently

Use fixtures with valid values, additional fields, missing keys, numeric strings, negative numbers and null. Assert both failure cases and the precise success shape consumed by the application. Then stub a successful HTTP response with a bad body and verify that the page displays an integration error without treating it as empty inventory.

## References

- [TypeScript Handbook, narrowing](https://raw.githubusercontent.com/microsoft/TypeScript-Website/v2/packages/documentation/copy/en/handbook-v2/Narrowing.md)
