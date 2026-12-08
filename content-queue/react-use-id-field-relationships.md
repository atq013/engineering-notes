---
title: "Connect reusable React fields with stable accessible IDs"
description: "Use React useId to keep labels and error messages attached to their own inputs when a server-rendered form has repeated field components."
date: 2026-12-02
category: "Web Development"
tags: ["react","accessibility","forms"]
slug: react-use-id-field-relationships
attribution: ai-generated
featured: false
---

A checkout page renders the same postal code field for shipping and billing. Each instance uses a hardcoded input ID. Clicking the billing label can focus the shipping field, and the error text can be associated with the wrong control. The field component needs an identifier for relationships within the rendered document.

## Derive related IDs from one call

Call useId at the top of the field component, then derive an ID for the error message. Pass the input ID to the label and set aria-describedby when the error message exists. A separate name attribute should still describe how the input participates in form submission.

```tsx
import { useId } from "react";

function PostalCode({ name, label, error }: {
  name: string; label: string; error?: string;
}) {
  const inputId = useId();
  const errorId = inputId + "-error";
  return (
    <div>
      <label htmlFor={inputId}>{label}</label>
      <input id={inputId} name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined} />
      {error && <p id={errorId}>{error}</p>}
    </div>
  );
}
```

## Preserve the relationship through hydration

React can generate matching IDs for server and client rendering when the component tree matches. If two independent roots share a document, configure distinct identifier prefixes and match each root's prefix across server and client. A generated ID is useful for DOM relationships. Business identifiers and list keys should come from the data because their meaning extends beyond one render tree.

The limitation is that correct ID wiring depends on the referenced element actually existing. If errors render conditionally, update the description attribute along with them. For validation that appears after a submit, also decide how users will discover the errors, such as moving focus to an error summary.

## Test by accessible name and description

Render both postal fields in an integration test. Find them by their respective names instead of locating a generated ID. Activate the billing label and confirm that the billing input receives focus. Then fail validation for only shipping and verify that the shipping input alone has the error description. A hydration test should catch server and client differences in conditional field rendering.

## References

- [React API reference, useId](https://raw.githubusercontent.com/reactjs/react.dev/main/src/content/reference/react/useId.md)
