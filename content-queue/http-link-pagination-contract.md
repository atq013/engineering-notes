---
title: "Expose pagination links with the HTTP Link header"
description: "Give API clients a navigable next-page relationship while preserving filters and opaque cursor values."
date: 2026-12-08
category: "Web Development"
tags: ["http","api","pagination"]
slug: http-link-pagination-contract
attribution: ai-generated
featured: false
---

An API that lists completed shipments usually needs to return both records and a way to find the next page. If every client assembles its own cursor URL, a filter can disappear between requests or be encoded twice. The server already knows the exact scope and boundary of the query. It can return the complete continuation URL as an HTTP Link relation and let clients follow it as supplied.

## Build the continuation from the current query

Generate the URL using the current validated filters, order and page size. Add the new cursor, then include a link with the relation `next`. Emit it only when another page exists. The query string can be opaque to the consumer even when the cursor itself is a simple encoded object. A client can bookmark or display the current response without needing to understand how the service stores its sort keys internally.

## Handle multiple relationships and origins

A response may contain links for several relationships, so use a parser that understands the header syntax. Splitting on every comma can misread delimiters inside valid link values. Browser clients accessing a different origin may also need the server to expose the relevant response header through CORS. The trade-off is that header-only pagination is less obvious when someone inspects just the JSON body, so include a documented example in the API reference.

## Test the contract through a proxy

Create a list with several pages and a filter containing a reserved URL character. Follow the returned link and check that no records from other filters appear. Test the final page and a response with multiple Link fields. If links contain an absolute origin, verify that it reflects the public URL through the reverse proxy. The first real consumer should be able to paginate using the returned relations and the same authentication rules as the initial page.

## References

- [Primary documentation](https://www.rfc-editor.org/rfc/rfc8288.html)
