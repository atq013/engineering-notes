---
title: "Synchronize browser preferences across tabs"
description: "Use BroadcastChannel for cross-tab notifications and a persistent store for initializing newly opened tabs."
date: 2026-12-08
category: "Web Development"
tags: ["browser","state","synchronization"]
slug: broadcast-channel-tab-preferences
attribution: ai-generated
featured: false
---

When a reviewer changes the display density in one tab, another tab may still render the old preference. A reload eventually restores consistency if both tabs share storage, but an open dashboard can remain stale for hours. BroadcastChannel is a small messaging primitive for eligible browser contexts. Pair it with a persistent representation of the preference so both current and newly opened tabs can converge on the same value.

## Store first and notify second

Write the new setting to the durable browser store and update the current tab's view. Send a compact message such as a preference key and revision through a named channel. On receipt, confirm that the message has the expected shape and read the latest state from storage. The current tab should apply its own change directly, because a channel object does not receive its own messages. Use the same storage reader for initialization and notifications.

## Handle concurrent edits and missed messages

A browser context may be closed, frozen or partitioned when another context sends a message. Treat the channel as a notification and the stored state as the source of truth. Independent settings can be stored independently to reduce conflicting writes. The trade-off is that a simple preference can accept the last stored value, while valuable collaborative data needs stronger ordering and durability than these browser primitives provide alone.

## Check lifecycle and recovery

Open two tabs, change density in one and verify the other updates without reloading. Close the receiver, update the sender and reopen the receiver. Verify that it initializes from storage even though it missed the message. Unmount and remount the component to check that listeners are cleaned up and the channel is closed when no longer needed. Also test with storage unavailable so the page can degrade to an in-memory setting without breaking navigation.

## References

- [Primary documentation](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API)
