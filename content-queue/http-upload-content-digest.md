---
title: "Verify uploaded bytes with HTTP Content-Digest"
description: "Use a content digest to detect byte changes and keep integrity checks separate from authorization."
date: 2026-12-08
category: "Web Development"
tags: ["http","uploads","integrity"]
slug: http-upload-content-digest
attribution: ai-generated
featured: false
---

A document pipeline may accept a file, forward it through an intermediary and store the result for later review. If a transfer is truncated or a middleware rewrites content, the stored bytes may differ from what the sender expected. An HTTP Content-Digest field gives cooperating systems a standard way to communicate a digest for the message content. It can support transfer integrity when both parties agree on the digest algorithm and the bytes being checked.

## Hash the content at a well-defined boundary

Have the sender compute the digest over the message content defined by the protocol and format the field using its structured syntax. The receiver computes the digest over the corresponding bytes and compares the result before treating the upload as complete. If a gateway transforms the content, decide which component is responsible for verifying or regenerating the digest. Keep this rule near the upload contract and document how content coding interacts with verification.

## Pair the digest with normal trust controls

A digest can detect a mismatch against an expected value. It cannot establish who supplied that value if an intermediary can alter both the content and the digest field. Maintain the appropriate authenticated transport and access checks. The trade-off is extra computation and potentially temporary storage when the application needs to validate bytes before exposing the upload to other workflows. For large files, compute incrementally where the upload stack permits.

## Test real intermediaries

Send a known file through the production-like proxy chain and verify the receiver computes the expected digest. Repeat with a deliberately altered file and a correct header for the original. Confirm that the rejected object is never offered to a reviewer and that failure logs contain useful identifiers without exposing document content. Include one test for unsupported algorithms so clients can understand which values the service accepts.

## References

- [Primary documentation](https://www.rfc-editor.org/rfc/rfc9530.html)
