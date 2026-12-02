---
title: "Summarize consecutive event groups with Python itertools"
description: "Use itertools.groupby on inputs ordered by the grouping key while making iterator ownership and bounded memory behavior explicit."
date: 2026-12-02
category: "Software Engineering"
tags: ["python","iterators","data-processing"]
slug: python-groupby-sorted-event-runs
attribution: ai-generated
featured: false
---

A batch script builds per-account summaries from a sorted event export. A dictionary of lists works for small inputs, but it retains every event until all groups are processed. A pipeline reading an account-ordered export can emit a summary as soon as it reaches the next account. Python's groupby supports this workflow because it groups consecutive runs of equal keys.

## Obtain ordered input before grouping

Arrange for the database export to order by the same account key the script uses, with compatible comparison rules. If a grouping key reappears later, groupby emits another group for it. Unlike SQL aggregation, it does not combine separated rows with the same key. The sample assumes each record contains a comparable account ID and an already validated quantity.

```python
from itertools import groupby
from operator import itemgetter


def summarize_units(ordered_events):
    for account, events in groupby(
        ordered_events, key=itemgetter("account")
    ):
        total = sum(event["units"] for event in events)
        yield {"account": account, "units": total}
```

## Consume the group before advancing

The group iterator and the outer iterator share the same source. A caller that stores group iterators for later consumption can lose access to their items after advancing the outer loop. Consume the needed values within the loop, or materialize one group when a downstream operation needs to visit it more than once.

The trade-off is relying on a global ordering contract. Sorting an arbitrary stream in Python first can use memory proportional to the entire input and defeats the purpose. If ordered export is impractical, use database aggregation or an external grouping method appropriate for the data size. Also confirm that the database ordering puts identical Python keys together when text collation is involved.

## Verify grouping and upstream assumptions

Compare the output against a dictionary-based reference for several small ordered inputs. Cover empty input, a single account, and a group with many events. Add an unsorted fixture with an account that appears at both ends. Use it to show what happens when the ordering assumption is violated, then separately test that the export query provides the required order.

## References

- [Python 3.12 documentation, itertools.groupby](https://raw.githubusercontent.com/python/cpython/3.12/Doc/library/itertools.rst)
