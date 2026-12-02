---
title: "Reserve deleted Protobuf field numbers during schema evolution"
description: "Remove a retired field without letting a later version interpret its serialized bytes as an unrelated field during mixed-version operation."
date: 2026-12-02
category: "Architecture and Design Patterns"
tags: ["protobuf","schema-evolution","compatibility"]
slug: protobuf-reserve-deleted-field-numbers
attribution: ai-generated
featured: false
---

A warehouse service sends Protobuf messages to a fulfillment API. An old release writes a field containing a packaging instruction. A new release removes it, and another engineer later uses its field number for a warehouse identifier. Both fields are strings, so an older message can parse without complaint while conveying the wrong value. Treat a released field number as a durable part of the wire contract.

## Reserve the retired name and number

In a proto3 message, the number identifies a field in the binary encoding. After removing a released field, reserve its number so the compiler rejects accidental reuse. Reserving its name also prevents another field with the same source name from being added to that message. Use separate reserved statements for names and numbers.

```protobuf
syntax = "proto3";

message FulfillmentRequest {
  reserved 3;
  reserved "packaging_note";

  string order_id = 1;
  string warehouse_id = 4;
}
```

The example assumes callers no longer need the packaging note. Before removal, confirm that every consumer has a valid fallback if the sender stops writing it. Binary compatibility alone does not ensure that a batch job or customer-facing feature remains correct.

## Plan for messages that outlive the rollout

Queue retention, persisted payloads, and rollback binaries can preserve old versions well after deployment. The trade-off for field reservations is permanent loss of some identifier choices in exchange for preserving meaning across that time. Keep a small release note explaining why a historically significant field disappeared. Schema review should use released descriptors when possible because a comparison against only the latest unreleased commit can miss an older contract.

## Verify with actual serialized fixtures

Save a small fixture written by the last version that populated the deleted field. Decode it with both versions and confirm that the new application still reads unchanged fields as expected. Encode a new message and pass it to an old reader to exercise its fallback. Finally try reusing the retired number in a throwaway schema and verify that the compiler rejects it. If the service also uses JSON conversion, test that path separately since its compatibility rules differ from binary encoding.

## References

- [Protocol Buffers proto3 language guide, deleting fields](https://raw.githubusercontent.com/protocolbuffers/protocolbuffers.github.io/main/content/programming-guides/proto3.md)
