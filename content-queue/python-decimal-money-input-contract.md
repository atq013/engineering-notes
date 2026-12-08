---
title: "Parse money strings at the Python boundary"
description: "Keep invoice currency values exact by parsing decimal strings and defining where rounding is allowed."
date: 2026-12-08
category: "Software Engineering"
tags: ["python","decimal","money"]
slug: python-decimal-money-input-contract
attribution: ai-generated
featured: false
---

An invoice import might accept an amount from a CSV file, compare it to a purchase order and send an export to finance. Every stage needs the same interpretation of values such as ten dollars and five cents. Parsing the CSV value through a binary floating point number introduces an unnecessary representation change. Read the decimal string directly and reserve rounding for a documented business step.

## Validate the input shape before conversion

Define the format accepted from the CSV or API and reject ambiguous punctuation such as a thousands separator whose meaning depends on locale. Parse the validated string with `Decimal` and reject nonfinite values. Decide which values may be negative, such as credit adjustments. Keep the currency next to the amount throughout the comparison so that two equal numeric amounts in different currencies cannot silently match.

## Separate calculation from presentation

A unit price can have more precision than an invoice total. Preserve the required precision through multiplication, then apply the agreed scale and rounding mode at the documented boundary. The trade-off is that exact representation still leaves business decisions about rounding. A supplier that rounds each line can legitimately produce a slightly different total from a system that rounds only after summing all lines.

## Test realistic edge cases

Test a price with three decimal places, a credit amount and a number just halfway between two supported rounding outcomes. Include a currency mismatch with equal numeric values. Check that the exported strings match the finance system's contract and preserve enough detail for a reviewer to reproduce a mismatch. A useful failure identifies the calculation stage and value that differed, so the reviewer can tell formatting problems from a business rule that genuinely needs attention.

## References

- [Primary documentation](https://docs.python.org/3/library/decimal.html)
