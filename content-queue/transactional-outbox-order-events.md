---
title: "Record order events with a transactional outbox"
description: "Save the business change and its event intent together, then relay records with idempotent consumers."
date: 2026-12-08
category: "Architecture and Design Patterns"
tags: ["events","transactions","outbox"]
slug: transactional-outbox-order-events
attribution: ai-generated
featured: false
---

An order service needs to announce a shipment after recording it. If the service writes the database and then immediately sends a message, a crash between those operations can leave downstream systems unaware of the shipment. Sending first creates the opposite risk because consumers may hear about a shipment that never commits. An outbox stores the event intent in the same transaction as the shipment record.

## Write the event alongside the update

When changing the order state, insert an outbox row with its unique event identifier, aggregate ID, event type and payload. A separate relay reads pending rows and publishes them to the message system. Mark a row as sent when the broker confirms acceptance according to the relay's delivery contract. Keep enough information to investigate delivery without copying entire database records into event payloads.

## Assume a relay can repeat a send

If the broker accepts a message and the relay loses its connection before recording success, a later attempt may publish the same event again. Give consumers a stable event ID and make their state transition idempotent, using durable deduplication when necessary. Ordering across several events for one order needs an explicit design. The trade-off is eventual delivery and extra operational state, including backlog age and failed relay attempts.

## Test the two crash boundaries

First fail the original database transaction and verify that neither business state nor an outbox row survives. Then simulate a relay crash after broker acceptance and check that retrying has only one consumer-visible effect. Verify that old sent records are retained or pruned according to your operational needs. Monitor the oldest pending event because a low average send time can disguise a few records that never leave the outbox.

## References

- [Primary documentation](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)
