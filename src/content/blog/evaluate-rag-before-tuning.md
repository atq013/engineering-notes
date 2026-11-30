---
title: "Evaluate RAG before tuning the pipeline"
description: "Build a small retrieval evaluation loop that separates missing evidence from weak generation and makes changes measurable."
date: 2026-11-30
category: "AI Engineering"
tags: ["rag", "evaluation", "search"]
slug: evaluate-rag-before-tuning
attribution: ai-generated
featured: true
---

Retrieval-augmented generation combines search with a language model. When an answer is wrong, changing the prompt may feel like the fastest response, but the model cannot reliably answer from evidence it never received.

## Start with a small labeled set

Collect representative questions with expected evidence identifiers. Include missing-answer cases, ambiguous queries, exact identifiers, and questions that require multiple passages. Keep a held-out set that is not used for tuning.

The label should identify supporting documents or passages rather than demand exact wording from the generated answer. This makes retrieval quality independently testable.

## Measure retrieval separately

Recall at k measures the fraction of relevant items retrieved in the top k. A simple first metric for single-evidence questions is whether the expected identifier appears at all.

```ts
function hitAtK(retrieved: string[], expected: string[], k: number) {
  const top = new Set(retrieved.slice(0, k));
  return expected.some(id => top.has(id)) ? 1 : 0;
}
```

For questions needing multiple sources, calculate recall across all expected identifiers instead. Measure ranking quality too when the ordering matters; a relevant item at rank 20 is unlikely to help a prompt that receives only five passages.

## Evaluate the answer against evidence

Check whether each important claim is supported, whether citations refer to the correct passages, and whether the model abstains when evidence is insufficient. Use human review on a sample even if you automate some scoring. Model-based judges can be useful, but share some of the biases of the systems they evaluate.

## Control the experiment

Version the corpus, chunking configuration, embedding model and retrieval settings. Change one dimension at a time: chunk size, metadata filters, hybrid search, reranking, or prompt. Record latency and token use alongside accuracy.

A more expensive retrieval pipeline is not automatically better. The goal is sufficient evidence at an acceptable cost and latency. A repeatable benchmark makes that trade-off visible.
