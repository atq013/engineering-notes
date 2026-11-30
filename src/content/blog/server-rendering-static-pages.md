---
title: "Choose static rendering by default when appropriate"
description: "A rendering decision framework for content pages, authenticated dashboards, freshness requirements and progressive enhancement."
date: 2026-11-30
category: "Web Development"
tags: ["frontend", "rendering", "performance"]
slug: server-rendering-static-pages
attribution: ai-generated
featured: false
---

Static rendering is often overlooked because modern frameworks make server rendering easy to enable. For a page whose content changes only when it is published, generating HTML during a build can eliminate request-time computation.

## Begin with the data lifecycle

Ask when data changes and who needs to see it. Documentation, articles, and public marketing pages are usually good candidates for build-time generation. Account dashboards depend on a user session and become stale quickly, making a dynamic approach more suitable.

Build-time rendering moves work from the request path into the publishing path. The resulting files can be distributed through a CDN. There is no application server to cold-start for the document itself.

## Add interactivity selectively

Search filters, theme switches, and copy buttons do not necessarily justify hydrating an entire page. Render the document as HTML and attach small scripts to the interactive controls. Keep navigation and reading usable when scripts fail.

```html
<button type="button" id="toggle">Toggle details</button>
<section id="details" hidden>Additional context.</section>
<script>
  const details = document.querySelector('#details');
  document.querySelector('#toggle').addEventListener('click', () => {
    details.hidden = !details.hidden;
  });
</script>
```

The example is deliberately small; production controls should also communicate expanded state where appropriate.

## Account for publication costs

A site with a huge number of pages may have long builds. Frequent updates may demand shorter regeneration cycles. Images, search indexing, and localized content can also increase build time. Measure both deployment latency and runtime latency.

## Decide, then measure

Use static output when freshness permits. Use server rendering when request context is essential, and client rendering when interaction demands it. Hybrid approaches are reasonable, but every extra runtime dependency should solve a real requirement.
