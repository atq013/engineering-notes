---
title: "Resume a server-sent event stream after reconnect"
description: "Use event IDs and a bounded replay window so clients can recover after a temporary disconnect."
date: 2026-12-08
category: "Web Development"
tags: ["sse","eventsource","streaming"]
slug: sse-event-id-reconnect
attribution: ai-generated
featured: false
---

A browser dashboard that streams progress updates will occasionally lose its connection while a job is still running. Reconnecting to the live feed may omit the update that happened during the gap. Server-sent events can attach IDs to messages and provide the last event ID on reconnection. The server can use that value to replay updates when it maintains a bounded history.

## Send stable IDs and replay by position

Give each update a stable ID within the feed and send it with the event stream's ID field. On a reconnect, find the client's last position and send later retained events in sequence. Keep the transition from replay to live streaming clear so an event arriving between the two is not missed. Update the rendered job state idempotently because a reconnect or replay can still cause the client to see an update twice.

## Define the end of replay

Retaining an endless history has storage and query costs. If the client presents a position older than the available window, use a documented reset response or event that instructs it to fetch a current snapshot. Scope each feed to the authorized user or job on every connection. The trade-off is that snapshots introduce a second recovery mechanism, but they prevent clients from becoming permanently stale after a long disconnect.

## Test disconnects at awkward times

Start a stream, receive one event, close the connection and emit another update before reconnecting. Confirm the missing event is replayed and the browser ends in the correct state. Repeat with an expired replay position and a duplicate update. Run at least one test through the deployment proxy to catch buffering and idle timeout behavior. A local connection that streams correctly can behave differently after a reverse proxy is introduced.

## References

- [Primary documentation](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
