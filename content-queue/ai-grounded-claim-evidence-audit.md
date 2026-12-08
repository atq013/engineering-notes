---
title: "Audit answer claims against cited passages"
description: "Evaluate citation coverage and evidence support independently for retrieval-based AI answers."
date: 2026-12-08
category: "AI Engineering"
tags: ["rag","evaluation","citations"]
slug: ai-grounded-claim-evidence-audit
attribution: ai-generated
featured: false
---

A retrieval-based assistant can include several citations and still make an unsupported claim. The existence of a link shows that the system found something to cite. It does not establish that the passage supports every statement around it. Evaluate citations at the level of individual factual claims so reviewers can distinguish missing evidence from evidence that is present but does not support the answer.

## Split a response into testable claims

For a support reply, write down each material assertion that a user could act on. A sentence may contain a deadline and an exception, which need separate checks. Associate each claim with the citation that supposedly supports it, then inspect the cited passage within its document context. Label support as present, partial or absent and record whether any important assertion has no citation at all.

## Keep coverage and support visible

A response can cite every claim yet cite the wrong passages, or support one claim well while omitting evidence for others. Track coverage and support as separate outcomes. The trade-off is reviewer time, so begin with high-impact and frequently asked questions. A model can assist with preliminary labeling, but use a human-reviewed sample to calibrate the labels and document disagreements before relying on automated judgments.

## Turn failures into repeatable examples

Include paired cases where similar-looking documents differ on one decisive exception. Check that citations point to the current section and that the cited text establishes the actual condition. Include a question for which the corpus has no answer and verify that the assistant acknowledges the gap. Use the evaluation again after changing a retriever or prompt. Aggregate answer scores can miss evidence regressions that matter for a single operational rule.

## References

- [Primary documentation](https://arxiv.org/abs/2305.14627)
