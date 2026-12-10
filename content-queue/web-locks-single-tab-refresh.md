---
title: "Coordinate a shared browser refresh with Web Locks"
description: "Avoid duplicate same-origin refresh work across tabs by acquiring a short-lived browser lock."
date: 2026-12-08
category: "Web Development"
tags: ["browser","concurrency","locks"]
slug: web-locks-single-tab-refresh
attribution: ai-generated
featured: false
---

A web app with several open tabs can request the same expensive catalogue refresh at the same moment. A server-side cache can reduce upstream cost, but the browser still performs duplicate requests or redundant local writes. The Web Locks API lets cooperating contexts coordinate access to a named resource. A lock can be useful when the work is naturally shared and the successful result can be stored for the other tabs to read.

## Check data again after acquiring the lock

Choose an operation-specific lock name. Inside the lock callback, read the shared cache and check its freshness again. Another tab may have performed the refresh while the current request waited. If a refresh is still needed, await the network call and the cache write before letting the callback finish. Other tabs can either wait for their turn and recheck or use a nonblocking request and retain a usable stale copy until a later attempt.

## Keep the scope clear

The browser lock coordinates cooperating contexts in its scope. An unrelated browser or server process can still initiate the operation, so the backend must handle concurrency that arrives from elsewhere. The trade-off is that a slow lock holder can delay other tabs. Give the refresh a bounded duration and define a fallback if the API is unavailable. Use distinct names for operations that can proceed independently.

## Test work sharing and failure

Open two tabs on the same application and start refreshes close together. Instrument the actual request count and confirm the second tab reuses the cached result. Simulate a rejected network request and verify the lock becomes available for another attempt. Repeat with an expired cache and a valid cache to ensure the lock does not accidentally force every navigation to wait. This coordination helps only when all participating refresh paths agree to use the same name.

## References

- [Primary documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)
