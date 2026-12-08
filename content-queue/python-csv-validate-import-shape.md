---
title: "Validate spreadsheet CSV rows before importing them"
description: "Use Python's CSV parser to handle embedded newlines while rejecting ragged rows and malformed headers before an import can update records."
date: 2026-12-02
category: "Software Engineering"
tags: ["python","csv","data-import"]
slug: python-csv-validate-import-shape
attribution: ai-generated
featured: false
---

A billing team uploads rate sheets exported from several spreadsheet applications. A description can contain a quoted newline and a comma. Splitting the file into lines and then calling split on the comma turns part of the description into another record. The import also needs to tell operators which input record failed when a file contains missing or extra fields.

## Give the parser control of record boundaries

Open text files with newline set to the empty string so the csv module can handle newlines itself. The sample assumes comma delimiters and UTF-8, accepts a UTF-8 byte order mark, and requires the exact header order. It checks the column count before unpacking values.

```python
import csv


def read_rate_rows(path):
    with open(path, encoding="utf-8-sig", newline="") as source:
        rows = csv.reader(source, strict=True)
        if next(rows, None) != ["plan", "amount", "description"]:
            raise ValueError("Unexpected rate sheet header")
        for row in rows:
            if len(row) != 3:
                raise ValueError(f"Wrong column count at line {rows.line_num}")
            yield row
```

The reader's line counter describes physical input lines consumed. A record with a quoted newline can end on a later physical line than expected. Report that distinction so an operator can find the offending record. Validate the plan and amount according to billing rules before applying a row.

## Choose the import failure policy

A generator can detect late failures after earlier records have been delivered to the caller. To promise all-or-nothing behavior, stage parsed data or keep database writes inside a transaction that is rolled back on input failure. The trade-off for staging is extra storage and a cleanup step. For large files it can keep a transaction from remaining open during input parsing.

## Exercise a representative file corpus

Include a quoted newline, a literal comma, an escaped quote, an empty file and records with too few and too many cells. Assert parsed values and failure messages, including the reported line for a multiline record. Then run an integration test with a valid first record and an invalid final record. Verify that the promised atomic import leaves the billing table unchanged.

## References

- [Python 3.12 documentation, CSV readers and dialects](https://raw.githubusercontent.com/python/cpython/3.12/Doc/library/csv.rst)
