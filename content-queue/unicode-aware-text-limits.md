---
title: "Make text limits Unicode-aware in JavaScript"
description: "Validate user-facing text with grapheme boundaries and UTF-8 byte limits, avoiding broken emoji and misleading character counters."
date: 2026-11-30
category: Software Engineering
tags: ["javascript", "unicode", "internationalization", "validation"]
slug: unicode-aware-text-limits
attribution: ai-generated
featured: false
---

A display-name field promises 20 characters. The interface accepts an English name of that length, but someone entering a name with combining accents reaches the limit earlier. A person using an emoji sees the counter jump several places at once. The database may have another limit altogether. These are not three unrelated bugs: the implementation never agreed on which unit it was measuring.

## Choose the unit for the requirement

JavaScript strings expose their size in UTF-16 code units through `length`. Iteration with `for...of` or the spread operator counts Unicode code points instead. Neither necessarily matches the boundaries a person expects when editing a name or caption.

Three different measurements can each be appropriate:

- Code units are useful when working with JavaScript string offsets and APIs that define their indices in those units.
- Grapheme clusters approximate visually and logically meaningful editing units. They are a better default for a user-facing character counter.
- UTF-8 bytes are useful for a resource limit when data will be encoded as UTF-8, such as a stored UTF-8 text value or an encoded field.

For instance, the sequence `e\u0301` contains a base letter and an accent, so its UTF-16 length is two, but it forms one grapheme cluster. A developer should not assume that a limit on any one of these measurements automatically enforces the others.

## Count and validate with the internationalization API

Use the ECMAScript internationalization API to segment text by grapheme. Keep a separate byte limit for the encoded value. The following example targets modern JavaScript runtimes, including Node.js 22. It assumes the configured limits are nonnegative integers and that the request has already been bounded by the application before validation.

```js
import assert from 'node:assert/strict';

const segmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});
const encoder = new TextEncoder();

function validateLabel(text, maxGraphemes, maxBytes) {
  if (typeof text !== 'string' || !text.isWellFormed()) {
    return { ok: false, reason: 'invalid-text' };
  }
  if (encoder.encode(text).byteLength > maxBytes) {
    return { ok: false, reason: 'byte-limit' };
  }

  let count = 0;
  for (const _ of segmenter.segment(text)) {
    if (++count > maxGraphemes) {
      return { ok: false, reason: 'grapheme-limit' };
    }
  }
  return { ok: true, count };
}

const accent = 'e\u0301';
const emoji = '\u{1F469}\u200D\u{1F4BB}';
assert.equal(accent.length, 2);
assert.equal(emoji.length, 5);
assert.deepEqual(validateLabel(accent, 1, 3), { ok: true, count: 1 });
assert.deepEqual(validateLabel(emoji, 1, 11), { ok: true, count: 1 });
assert.equal(validateLabel(emoji, 1, 10).reason, 'byte-limit');
assert.equal(validateLabel('AB', 1, 10).reason, 'grapheme-limit');
assert.equal(validateLabel('\uD800', 1, 100).reason, 'invalid-text');
```

The loop stops after detecting one extra cluster rather than materializing every segment in an array. The byte encoding step still has a cost proportional to the input. A transport-level request limit therefore remains necessary; the validator is not a substitute for bounding incoming data. Rejecting malformed strings also avoids silently replacing unmatched surrogate code units during encoding.

## Design the error messages and storage contract

Tell users which limit they exceeded. A character counter should reflect the same grapheme policy on both the client and the server. The server remains authoritative because clients and runtimes may differ in segmentation data. A byte limit is a separate technical constraint and should have its own clear message.

Do not truncate by slicing at an arbitrary UTF-16 index: that can separate parts of a grapheme or a surrogate pair. For a visual preview, use segment boundaries or CSS presentation rather than modifying the underlying stored name. If the product needs normalization for searching or comparisons, define that as a separate policy. Preserve original display text unless modifying it is a deliberate product requirement.

## Test with a multilingual corpus

Include composed and decomposed accents, emoji sequences, right-to-left scripts, empty text, and values exactly at both limits. Exercise the same fixtures in the browser and backend runtimes. The trade-off is a small amount of extra processing and a requirement for internationalization support. A grapheme count is also an approximation of how people perceive text, not a measure of display width or the number of bytes a complete JSON request occupies.

The important decision is not which counter is universally correct. It is making the measurement correspond to the product promise and enforcing the actual storage constraint independently.

## References

- [Unicode Standard Annex #29: Unicode Text Segmentation](https://www.unicode.org/reports/tr29/)
- [ECMAScript Internationalization API: Intl.Segmenter objects](https://tc39.es/ecma402/#sec-intl-segmenter-objects)
- [MDN: String length and UTF-16 code units](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length)
