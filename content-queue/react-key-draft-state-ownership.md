---
title: "Reset React editor state when the document changes"
description: "Use document identity to define the lifetime of a React editor draft and test exactly which navigation actions discard that draft."
date: 2026-12-02
category: "Web Development"
tags: ["react","state-management","frontend"]
slug: react-key-draft-state-ownership
attribution: ai-generated
featured: false
---

An issue tracker renders the same editor component while someone moves between tickets. A writer enters a draft on ticket A, clicks ticket B, and sees the old text in the new editor. Both screens rendered the editor at the same position in the React tree. The position and component type allowed React to keep the state even though the ticket changed.

## Put identity at the reset boundary

Set a key using the stable ticket ID on the smallest subtree that owns the draft. When the ID changes, React treats the keyed subtree as a different instance and initializes its state again. The toolbar can remain outside the keyed subtree if its state belongs to the workspace.

```tsx
function TicketPane({ ticket }: { ticket: Ticket }) {
  return (
    <section>
      <WorkspaceToolbar />
      <TicketEditor key={ticket.id} initialText={ticket.body} />
    </section>
  );
}
```

Keep the key stable during edits and data refreshes. Basing it on the ticket object, editable text, or a timestamp can cause remounts while someone is typing. Switching to a different component type at the same position also resets the subtree, so define the editor component outside its parent render function.

## Decide when losing state is acceptable

A key reset clears every state value and effect in the keyed subtree. It also replaces the relevant DOM, which can affect focus. The trade-off is that returning to ticket A creates a fresh editor. If product requirements promise unsaved drafts when switching tabs, move the draft state into a parent map keyed by ticket ID or persist it through an explicit draft feature.

A server refresh of the same ticket is a separate event. Leave the key unchanged if the editor should preserve local edits. Treat overwriting a dirty draft as a product decision with its own confirmation or conflict flow.

## Test identity with real input

Type text into ticket A, trigger a refresh for A, and assert that the edit remains. Switch to B and check that only B's initial body appears. Return to A and verify the chosen discard or restore behavior. Include a keyboard navigation test to confirm that focus moves to a useful element after the editor remounts.

## References

- [React documentation, preserving and resetting state](https://raw.githubusercontent.com/reactjs/react.dev/main/src/content/learn/preserving-and-resetting-state.md)
