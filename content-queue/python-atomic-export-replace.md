---
title: "Replace a Python export file atomically"
description: "Write exports through a same-directory temporary file so concurrent readers see complete versions."
date: 2026-12-08
category: "Software Engineering"
tags: ["python","files","exports"]
slug: python-atomic-export-replace
attribution: ai-generated
featured: false
---

A nightly exporter writes the latest purchase order snapshot to a file that several jobs read. Opening the destination in write mode truncates it immediately. A reader can then see only a header or a partial set of rows if the export takes time or the writer crashes. Building the new snapshot in a temporary file before replacing the destination gives readers a clear transition between completed versions.

## Create the temporary file beside the destination

Use a unique temporary name in the destination directory. Write the full CSV, close it and then call `os.replace` with the temporary and final paths. Using the same directory avoids a cross-filesystem move. Check platform behavior if other processes hold the destination open, especially on Windows. Where crash durability matters, include the appropriate file and directory synchronization for the operating system and storage layer.

## Decide what happens when writers overlap

An atomic replacement protects readers against seeing intermediate bytes. Two writers can still finish in the wrong order and replace a fresher snapshot with an older one. Use a versioned path, a process lock or a single writer if writer ordering matters. The cost of a temporary file is an extra copy of the export on disk during generation. Make cleanup specific to the temporary path owned by that operation.

## Exercise a failed and successful export

Start with a known snapshot and deliberately raise an exception halfway through a new export. Assert that the final path still contains the old snapshot. Repeat successfully and check that the new file contains every expected row. For a larger integration test, loop over reads while replacing versions and assert that every successful read has a valid header and row count. Keep file replacement tests on the storage system used in deployment when possible.

## References

- [Primary documentation](https://docs.python.org/3/library/os.html#os.replace)
