---
title: "Carry files and typed metadata in multipart requests"
description: "Design an upload contract that preserves filenames, validates text fields explicitly, and handles duplicate parts before creating an attachment."
date: 2026-12-02
category: "Web Development"
tags: ["http","uploads","full-stack"]
slug: multipart-files-and-metadata
attribution: ai-generated
featured: false
---

A support form uploads a photograph with an issue identifier and a flag indicating whether the attachment should appear in a customer portal. The front end uses FormData, but the server treats the string false as truthy. A second problem appears when callers retry with two fields of the same name and different middleware chooses different values. Define the part names and their cardinality at the HTTP boundary.

## Let the browser encode the body

Create one part per field. Use strings for scalar values and a File for the attachment. The browser sets a multipart Content-Type header that includes the boundary it used to serialize the body. Setting the header manually without the matching boundary breaks parsing.

```js
async function uploadAttachment(file, ticketId, visible) {
  const body = new FormData();
  body.set("ticketId", ticketId);
  body.set("customerVisible", visible ? "true" : "false");
  body.set("attachment", file);
  return fetch("/attachments", { method: "POST", body });
}
```

## Validate all parts before creating the record

Require exactly one occurrence of each declared part. Decode the visibility field only if it equals one of the two allowed strings. Treat the provided filename as display metadata and generate the storage identifier independently. An uploaded Content-Type is a client claim. If media type affects processing, inspect the bytes according to your application's supported formats.

A streaming parser can count bytes while accepting an upload. If validation depends on a field arriving after the file, write the bytes to temporary storage with a size limit and discard them on rejection. The trade-off is a cleanup path for abandoned work. With small attachments a bounded buffer can simplify ownership, provided the service budgets memory across concurrent requests.

## Test requests at the HTTP boundary

Exercise a browser upload alongside requests with duplicate flags, a missing file, a mismatched media type and a file that exceeds the size limit. For each rejection, verify both the response and the absence of a durable attachment. A server unit test that directly constructs the decoded object misses boundary encoding and duplicate-part behavior.

## References

- [WHATWG HTML, multipart form submission](https://raw.githubusercontent.com/whatwg/html/main/source)
- [WHATWG Fetch, extraction and encoding of a FormData body](https://raw.githubusercontent.com/whatwg/fetch/main/fetch.bs)
