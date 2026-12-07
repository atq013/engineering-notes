---
title: "Scope Playwright actions to the correct table record"
description: "Target a row by its visible identity, then perform and verify a change within that row so tests survive reordering and duplicate button labels."
date: 2026-12-02
category: "Engineering Best Practices"
tags: ["playwright","testing","frontend"]
slug: playwright-scope-locators-to-records
attribution: ai-generated
featured: false
---

An operations page lists accounts with one Disable button per row. A browser test clicks the third button and then checks for a global success notification. The test still passes after sorting changes, even though it disables a different account. The action and its effect should both be scoped to a record that the test can identify independently of position.

## Name the row using what the user sees

Find the table by its accessible name, then filter its rows to one containing the exact account identifier. Inside that row, locate the action by role and name. Playwright resolves locators when an action uses them, so the expression can survive a render that replaces the row element.

```typescript
import { expect, test } from "@playwright/test";

test("disables the selected account", async ({ page }) => {
  await page.goto("/accounts");
  const table = page.getByRole("table", { name: "Accounts" });
  const row = table.getByRole("row").filter({
    has: page.getByRole("cell", { name: "ACCT-402", exact: true }),
  });
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: "Disable", exact: true }).click();
  await expect(row.getByRole("cell", { name: "Disabled", exact: true }))
    .toBeVisible();
});
```

The inner locator is evaluated relative to each candidate row. Pick an identifier that the page displays uniquely, or combine fields until the visible record identity is unambiguous. The test assumes the changed account remains in the table. If disabled accounts disappear by design, assert absence and verify the persisted effect through the appropriate interface.

## Keep assertions tied to behavior

Role-based locators depend on accessible semantics and displayed names. The trade-off is that copy changes may require test updates. Rows with duplicate visible names can use a deliberately defined test identifier when the UI supplies no unique label. Adding positional selectors to fix ambiguity can conceal a test fixture problem.

## Verify the selector under reordering

Seed two accounts with similar labels and identical action text. Run the test with opposite row orders and confirm that the neighbor remains enabled. If the application uses optimistic updates, reload the page and assert the final persisted state as well. A notification can complement the row assertion, but a generic message cannot establish which account was changed.

## References

- [Playwright documentation, locators and filtering](https://raw.githubusercontent.com/microsoft/playwright/main/docs/src/locators.md)
