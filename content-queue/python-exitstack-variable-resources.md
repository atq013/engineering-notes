---
title: "Release partially acquired resources with Python ExitStack"
description: "Open a variable number of input files and guarantee that earlier handles close when a later acquisition or the processing step fails."
date: 2026-12-02
category: "Software Engineering"
tags: ["python","context-managers","resource-management"]
slug: python-exitstack-variable-resources
attribution: ai-generated
featured: false
---

A reconciliation job opens a list of statement files before comparing their headers. The number of files is supplied by configuration. A list comprehension that calls open can fail on the third file after opening the first two. The caller receives no complete list to clean up, so release becomes dependent on object lifetime and implementation behavior.

## Register each resource as it is acquired

ExitStack manages a dynamic set of context managers. Enter the stack before opening any file and use enter_context for each acquisition. Each successful entry schedules cleanup before the next file is opened. If a later file fails, the stack unwinds in reverse order. Use the result before the stack exits because the handles are only valid inside that scope.

```python
from contextlib import ExitStack


def read_headers(paths):
    with ExitStack() as stack:
        files = [
            stack.enter_context(
                open(path, encoding="utf-8", newline="")
            )
            for path in paths
        ]
        return [file.readline() for file in files]
```

## Match the resource lifetime to the operation

If the whole list must be examined concurrently, holding the handles together makes the lifetime clear. If headers can be consumed one at a time, a conventional with block inside a loop keeps fewer descriptors open. The trade-off of the stack approach is peak resource use. Bound the configuration or process batches if the number of open files could approach platform limits.

Each context manager remains responsible for its own acquisition. If its enter method raises after allocating something internally, it must release what it acquired before the failure because the stack registers its exit only after successful entry. Prefer context managers with clear ownership semantics.

## Verify both acquisition and work failures

Substitute controlled context managers that record entries and exits. Have the third manager fail on entry, then assert that the second and first exited in that order and that the failure reached the caller. Repeat with a manager whose read operation fails after all acquisitions. For the success case, verify that the returned headers are ordinary strings that remain available after the handles have closed.

## References

- [Python 3.12 documentation, contextlib.ExitStack](https://raw.githubusercontent.com/python/cpython/3.12/Doc/library/contextlib.rst)
