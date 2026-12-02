---
title: "Turn reliability targets into error-budget burn-rate alerts"
description: "Translate a request-based service-level objective into actionable alert conditions, with worked examples and safeguards for missing or sparse telemetry."
date: 2026-11-30
category: Cloud and DevOps
tags: ["observability", "sre", "slo", "monitoring"]
slug: error-budget-burn-rate-alerts
attribution: ai-generated
featured: false
---

An on-call engineer receives an alert whenever the error rate exceeds one percent. Sometimes that means a serious outage; sometimes it represents a single failed request during a quiet period. The rule has no connection to how reliable the service is expected to be or how much customer impact the team can tolerate. An error budget gives that threshold context.

## Define the service-level objective before the alert

Start with a specific user journey. Consider an illustrative document-export API with a 99.9% success objective over a rolling 30-day window. Count completed eligible export requests at the service boundary; classify each as successful or unsuccessful according to a documented contract. Decide how timeouts, cancellations, retries and malformed client requests are classified before the metric is implemented. If the system reports a successful acceptance response but the asynchronous export fails later, this metric must be measured at completion rather than request acceptance.

A service-level indicator is the observed success fraction. A service-level objective is the target for that indicator. The tolerated failure fraction in this example is 0.001. For an illustrative window containing exactly two million eligible events, the corresponding allowance is 2,000 failures. If 500 requests failed, one quarter of that allowance was consumed. These are hypothetical figures, not production measurements.

## Measure the rate at which the allowance is consumed

Burn rate expresses the observed failure fraction relative to the allowed failure fraction. A 1% observed failure fraction against a target allowing 0.1% gives a burn rate of 10. Sustaining that rate would exceed the objective over a full window. Shorter observation windows reveal significant regressions before the long-term indicator alone makes them obvious.

For a 30-day period with roughly constant traffic, burning at 10 times the target rate for three hours consumes approximately `10 * 3 / 720`, or 4.17% of the period's budget. This time-based approximation depends on traffic being reasonably uniform. For a request-based objective with sharply changing traffic volume, use actual event counts to determine the budget spent, rather than assuming every hour contains the same number of events.

## Evaluate more than one observation window

A long window smooths brief disturbances, but it may remain above a threshold after recovery. A short window reacts quickly, but can produce noisy alerts. Combine a long and short measurement for each alert condition. For example, Google's SRE Workbook recommends starting with paired one-hour and five-minute windows at 14.4 times the tolerated error fraction, and six-hour and thirty-minute windows at six times that fraction for paging a service with a 30-day objective.

The following simplified JavaScript example evaluates those paired conditions from already aggregated counts. Use the same time boundaries and definition of eligible requests in each input. It does not implement a monitoring backend, collect metrics, or send notifications.

```js
import assert from 'node:assert/strict';

const allowedFailureFraction = 0.001;

function burnRate({ failures, total }) {
  if (!Number.isSafeInteger(failures) ||
      !Number.isSafeInteger(total) ||
      failures < 0 || total < 0 || failures > total || total === 0) {
    return null;
  }
  return failures / total / allowedFailureFraction;
}

function assess(windows) {
  const rates = Object.fromEntries(
    Object.entries(windows).map(([key, counts]) => [key, burnRate(counts)])
  );
  const pairs = [['oneHour', 'fiveMinutes', 14.4],
                 ['sixHours', 'thirtyMinutes', 6]];
  const page = pairs.some(([long, short, threshold]) =>
    rates[long] != null && rates[short] != null &&
    rates[long] > threshold && rates[short] > threshold
  );
  const incomplete = ['oneHour', 'fiveMinutes', 'sixHours', 'thirtyMinutes']
    .some(key => rates[key] == null);
  return { page, incomplete };
}

const windows = {
  oneHour: { failures: 160, total: 10000 },
  fiveMinutes: { failures: 16, total: 1000 },
  sixHours: { failures: 180, total: 60000 },
  thirtyMinutes: { failures: 17, total: 5000 },
};
assert.deepEqual(assess(windows), { page: true, incomplete: false });
assert.deepEqual(assess({ ...windows, fiveMinutes: { failures: 0, total: 1000 } }),
  { page: false, incomplete: false });
assert.deepEqual(assess({ ...windows, fiveMinutes: { failures: 0, total: 0 } }),
  { page: false, incomplete: true });
```

Here an incomplete result is not evidence that the service is healthy. It must be handled by a separate telemetry-health check or an explicit no-data state. If only one pair is incomplete and the other pair breaches its thresholds, the alert still fires. In production, ensure counters are combined correctly across service instances and resets, and derive ratios from summed event counts rather than averaging instance-level percentages.

## Tune alerting with actual user impact

Review historical incidents and low-traffic periods before adopting thresholds. Sparse services may need synthetic journey checks, different aggregation boundaries, or an investigation workflow. Do not simply discard low-volume failures: a single failed payment or export can matter enormously to its user. The trade-off is sensitivity against unnecessary interruption of on-call staff. Establish who responds, how paging alerts are grouped, and which sustained lower-severity conditions create a ticket instead.

Budget consumption should also inform decisions outside monitoring. Teams can define what happens when reliability falls below the objective, such as prioritizing fault correction or pausing nonessential risky releases. An alert is useful when someone knows what action it calls for; a percentage without an operational response is only a dashboard statistic.

## References

- [Google SRE Workbook: Implementing SLOs](https://sre.google/workbook/implementing-slos/)
- [Google SRE Workbook: Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)
