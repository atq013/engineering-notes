---
title: "Size reusable cards with CSS container queries"
description: "Adjust a card layout according to the width it receives in a sidebar, grid or main content column."
date: 2026-12-08
category: "Web Development"
tags: ["css","responsive-design","components"]
slug: css-container-query-reusable-cards
attribution: ai-generated
featured: false
---

A results card may appear in a wide search view and a narrow sidebar on the same desktop screen. A viewport media query sees the same screen width for both instances, even when one card has half the space. A container query lets a component respond to its available width. Start with the narrow layout and add a two-column variation only when the card has enough room for its content.

## Put the containment on a wrapper

Set `container-type: inline-size` on the wrapper that owns the card's available width. Use an inner element for the grid rules, because the query styles descendants of the qualifying container. A named container is useful when cards can be nested inside larger widgets with their own queries. Choose the breakpoint by checking the layout at the first width where the image and text fit comfortably together.

## Account for the sizing trade-off

Containment affects intrinsic sizing. A wrapper in an auto-sized track may need an explicit layout constraint from its parent to produce meaningful measurements. The narrow fallback should still present the entire card, with a title that wraps and a usable link. Avoid assumptions about one language or screen size. Translated titles, larger fonts and cards without images often expose problems that a single screenshot misses.

## Test several placements at once

Make a test page that renders the same card in a narrow sidebar, a medium grid and a wide panel. Resize each parent independently where possible. Check the layout one step below and above the breakpoint, then repeat with a long title and keyboard navigation. The reading order should remain understandable as columns appear or disappear. A viewport-only screenshot can hide the central benefit because it rarely shows multiple constrained components together.

## References

- [Primary documentation](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries)
