---
title: "Make optional patch fields mean leave unchanged"
description: "Model omission, replacement, and clearing in a settings patch while preserving the same behavior across the client and server."
date: 2026-12-02
category: "Software Engineering"
tags: ["typescript","api-design","settings"]
slug: typescript-optional-patch-fields
attribution: ai-generated
featured: false
---

A profile endpoint lets someone update a display name without touching other preferences. The timezone field also supports an explicit reset to the account default. If the client treats undefined, null, and omission as interchangeable, a generic serializer or object spread can erase that distinction. Document what each accepted value does before deciding how the request object is built.

## Represent three operations with two fields

In this contract an omitted field leaves the stored value unchanged. A string replaces the value. For the timezone only, null clears the override. With strict null checks and exactOptionalPropertyTypes enabled, TypeScript rejects explicitly assigning undefined to these optional fields unless their types admit it.

```typescript
type ProfilePatch = {
  displayName?: string;
  timezone?: string | null;
};

function makeZonePatch(selection: string | null | undefined): ProfilePatch {
  return selection === undefined ? {} : { timezone: selection };
}
```

Reading an optional property can still produce undefined because the key may be absent. The option constrains assignments. It does not turn a JSON payload into a trusted object, and the server still needs to validate the field presence and allowed values.

## Keep the storage mutation narrow

Decode the patch into explicit changes on the API boundary. If the timezone key is present and contains null, clear its stored override. If the key is absent, leave the database column out of the update. A SQL expression that coalesces the input with the current column combines absence and reset unless the query also receives presence information.

The trade-off for supporting a third operation is a more specific client interface. A dedicated reset action is worth considering if clearing a value triggers additional permissions or side effects. For a simple profile preference, the nullable patch is compact and remains inspectable in network traces.

## Verify at the wire and database

Submit an empty object, a timezone string, and a null timezone against identical starting rows. Assert the stored result for each case, including preservation of unrelated fields. Add a compiler fixture that rejects a patch containing an explicitly undefined timezone. Exercise validation with an empty string and an unknown key so mistakes in incoming requests cannot silently become successful updates.

## References

- [TypeScript TSConfig reference, exactOptionalPropertyTypes](https://raw.githubusercontent.com/microsoft/TypeScript-Website/v2/packages/tsconfig-reference/copy/en/options/exactOptionalPropertyTypes.md)
