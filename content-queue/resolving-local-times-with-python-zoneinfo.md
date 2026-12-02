---
title: "Resolve ambiguous booking times with Python zoneinfo"
description: "Use UTC round trips to detect missing and repeated local times, then make booking APIs ask users to resolve ambiguity before saving an instant."
date: 2026-12-02
category: "Software Engineering"
tags: ["python", "time-zones", "validation", "scheduling"]
slug: resolving-local-times-with-python-zoneinfo
attribution: ai-generated
featured: false
---

A booking form receives a date, a time, and a venue time zone. For a venue in Los Angeles, 01:30 on November 1, 2026 occurs twice. The earlier occurrence is 08:30 UTC and the later one is 09:30 UTC. If the API saves the earlier occurrence by default, reminders can go out an hour before the appointment the customer intended. On March 8, 2026, the same venue skips 02:30 entirely.

A booking API can classify each submission before saving it. Given a wall-clock timestamp and an IANA zone such as `America/Los_Angeles`, return zero, one, or two possible instants. The number of results determines what the client asks the customer to do.

## Check both interpretations through UTC

Python's `ZoneInfo` supports the `fold` flag. When a time repeats, `fold=0` selects the earlier occurrence and `fold=1` selects the later one. Attaching a zone with `replace(tzinfo=...)` also succeeds for a wall time in a gap. To establish that an interpretation actually exists, convert it to UTC, convert back through the venue zone, and check that the local fields match the input.

The following example uses Python 3.11 or later for `datetime.UTC` and requires IANA time zone data. It returns distinct UTC datetimes in chronological order.

```python
from datetime import UTC, datetime
from zoneinfo import ZoneInfo


def resolve_wall_time(wall_time: datetime, zone_name: str) -> list[datetime]:
    if wall_time.tzinfo is not None:
        raise ValueError("Expected a local datetime without an offset")

    zone = ZoneInfo(zone_name)
    instants = set()
    for fold in (0, 1):
        local = wall_time.replace(tzinfo=zone, fold=fold)
        instant = local.astimezone(UTC)
        round_trip = instant.astimezone(zone).replace(tzinfo=None)
        if round_trip == wall_time:
            instants.add(instant)

    return sorted(instants)


zone = "America/Los_Angeles"
assert resolve_wall_time(datetime(2026, 3, 8, 2, 30), zone) == []
assert resolve_wall_time(datetime(2026, 3, 8, 3, 30), zone) == [
    datetime(2026, 3, 8, 10, 30, tzinfo=UTC),
]
assert resolve_wall_time(datetime(2026, 11, 1, 1, 30), zone) == [
    datetime(2026, 11, 1, 8, 30, tzinfo=UTC),
    datetime(2026, 11, 1, 9, 30, tzinfo=UTC),
]
```

For an ordinary time, both attempts yield the same instant and the set collapses them. During a backward transition, both attempts survive with different UTC values. In a gap, both attempts return different local fields and the set stays empty. Deduplicate in UTC because Python's datetime comparison can treat two interpretations with the same local fields and the same `tzinfo` object as equal even when their `fold` flags differ.

## Make the booking decision explicit

For zero results, ask the customer for a different time. For one result, save it once ordinary booking checks pass. For two results, display the local time with each UTC offset and let the customer choose. In the Los Angeles example, the two labels would be “01:30 UTC−07:00” and “01:30 UTC−08:00.”

On confirmation, recompute the candidate list and verify that the chosen UTC instant still belongs to it. If the available interpretations have changed, show the updated choices. For a confirmed one-off booking, use the UTC instant for reminders and retain the zone and original local value for support and display. An unrecognized zone should produce a separate input error so the client can distinguish it from a valid zone with a skipped time.

## Account for time zone data and recurring schedules

`ZoneInfo` searches the system's time zone data and falls back to the first-party `tzdata` package when available. Keep the data source consistent across booking workers and tests. A pinned `tzdata` dependency gives a controlled test environment when launched with an empty `PYTHONTZPATH`, which directs `ZoneInfo` to ignore system data. Include transition cases relevant to the zones your application serves because the size and timing of offset changes vary.

The trade-off for retaining a fixed UTC instant is that a later rule change may alter the venue time displayed for that booking. Decide whether affected future bookings need review. For recurring appointments that promise a wall-clock time, retain the recurrence rule and venue zone, then resolve each occurrence using an explicit policy for gaps and repeated times. Adding a fixed duration to the previous UTC instant can shift the local appointment time when the offset changes.

## References

- [Python 3.12 documentation for zoneinfo and its data sources](https://docs.python.org/3.12/library/zoneinfo.html)
- [PEP 495 on local time disambiguation, including missing times and datetime comparisons](https://peps.python.org/pep-0495/)
