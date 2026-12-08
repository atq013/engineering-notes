---
title: "Version event envelopes with JSON Schema"
description: "Validate a common envelope and evolve event payloads with explicit compatibility checks."
date: 2026-12-08
category: "Architecture and Design Patterns"
tags: ["json-schema","events","contracts"]
slug: json-schema-versioned-event-envelope
attribution: ai-generated
featured: false
---

A service that consumes several event types often needs only a few fields to route each message. Mixing routing fields and event-specific data at the top level makes it harder to tell which part is stable. A small envelope containing an event ID, event type and schema version can give consumers a consistent entry point. The payload can then evolve under its own versioned contract.

## Validate the envelope before dispatching

Require the fields the router actually uses and select the payload schema using the event type and version. Make the mapping explicit in the consumer rather than assembling schema paths from incoming text. Keep sample envelopes in tests for every supported event family. This design makes unknown event versions easy to identify and lets the service choose whether to quarantine, defer or record unsupported messages.

## Choose extension behavior deliberately

Whether additional properties are accepted depends on who controls producers and how consumers evolve. Rejecting all new properties can catch mistakes early, but strict old readers can also reject a harmless addition. A permissive envelope should still enforce the required discriminator and identifier types. The trade-off is that tolerant readers can silently ignore data until someone adds explicit handling, so monitor unknown event types and versions.

## Test both rollout directions

Validate old producer fixtures against the updated reader and send a new producer fixture to a previous reader where that pairing is expected to work. Include a payload with a missing required property and a supported envelope with an unsupported version. Confirm that each failure category is visible to operators. Preserve the original message for investigation where retention and privacy rules permit. A schema test should demonstrate the compatibility rules your deployment actually depends on.

## References

- [Primary documentation](https://json-schema.org/understanding-json-schema/reference/object)
