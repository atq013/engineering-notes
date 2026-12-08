---
title: "Check TypeScript route tables without widening their keys"
description: "Use satisfies to verify a route registry against a shared contract while preserving the literal route names used by navigation helpers."
date: 2026-12-02
category: "Software Engineering"
tags: ["typescript","type-system","routing"]
slug: typescript-satisfies-route-tables
attribution: ai-generated
featured: false
---

A dashboard groups navigation paths and access requirements in a shared route registry. A consuming helper accepts a route identifier and should reject nonexistent names during compilation. Annotating the registry as a string-keyed record checks each value but exposes a broad string index to callers. The lost information matters when an engineer renames a route and expects references to fail.

## Check the shape at the declaration

TypeScript 4.9 introduced the satisfies operator. It checks that an expression fits a target type while keeping the expression's resulting type available. In this case the target describes each entry, while inference preserves the actual keys. A type derived from the keys can then be used by callers.

```typescript
type Route = {
  path: `/${string}`;
  access: "member" | "staff";
};

const routes = {
  inbox: { path: "/inbox", access: "member" },
  billing: { path: "/billing", access: "staff" },
} satisfies Record<string, Route>;

type RouteName = keyof typeof routes;

export function routePath(name: RouteName) {
  return routes[name].path;
}
```

## Decide which side owns the list

A record with string keys allows the author to add routes without updating a separate list. If a product contract requires a fixed set of route identifiers, use that union as the record key type instead. The compiler can then flag missing entries and unexpected keys in the registry literal. The trade-off is an extra declaration that must change when the contract changes.

The entry shape only describes values checked by TypeScript. Strings that arrive from a URL or external configuration need a runtime membership check before calling the helper. Access tags are descriptive metadata until a server or middleware actually enforces them.

## Verify the expected compiler behavior

Run the type checker after replacing a path with one lacking its leading slash. It should report the invalid entry. Then call the helper with a misspelled route name and check that the caller fails independently. A negative type test can use an expected-error directive to ensure that a later widening of the registry causes the test to fail.

## References

- [TypeScript 4.9 release notes, the satisfies operator](https://raw.githubusercontent.com/microsoft/TypeScript-Website/v2/packages/documentation/copy/en/release-notes/TypeScript%204.9.md)
