---
title: "Subscribe React to an external connectivity store"
description: "Provide stable external store snapshots and a consistent hydration value when a React view reflects browser connectivity events."
date: 2026-12-02
category: "Web Development"
tags: ["react","external-store","hydration"]
slug: react-external-store-snapshots
attribution: ai-generated
featured: false
---

An order console shows a banner when the browser reports that the device is offline. The first implementation reads navigator.onLine during every render. The UI therefore refreshes only when some unrelated state changes. A second implementation copies the value into local state across several screens, each with its own listener. React provides a direct subscription contract for this kind of external state.

## Supply a snapshot and an unsubscribe function

useSyncExternalStore receives a subscribe function, a way to read the current snapshot, and an optional server snapshot. Declare the functions outside the component so their identities stay stable across renders. Browser online and offline events can both use the callback supplied by React.

```jsx
import { useSyncExternalStore } from "react";

function subscribe(callback) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function ConnectivityBanner() {
  const online = useSyncExternalStore(
    subscribe, () => navigator.onLine, () => true
  );
  return online ? null : <p>Device appears offline.</p>;
}
```

## Keep the initial value consistent

The server cannot inspect the visitor's browser. This example chooses an optimistic server snapshot and uses that same value during hydration, after which React reads the actual browser value. The trade-off is that an offline visitor may briefly see the page without the banner. For a richer object snapshot, cache the immutable result until the underlying store changes. Returning a freshly allocated object on every read can repeatedly trigger rendering.

An online signal only describes the browser's connectivity heuristic. Treat network request failures separately since a reachable network interface does not establish that the order API is responding.

## Verify updates and cleanup

With a controllable external store, render a consumer, publish two distinct values, and assert the UI changes without a parent rerender. Unmount it and verify that the store has no remaining subscribers. For a server-rendered screen, exercise a case where the bootstrap snapshot differs from the first real client snapshot and check for both a clean hydration and the eventual correct banner.

## References

- [React API reference, useSyncExternalStore](https://raw.githubusercontent.com/reactjs/react.dev/main/src/content/reference/react/useSyncExternalStore.md)
