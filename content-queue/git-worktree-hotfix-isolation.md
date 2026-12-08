---
title: "Use a Git worktree for an isolated hotfix"
description: "Check out a hotfix beside ongoing work while preserving the working tree that contains unfinished edits."
date: 2026-12-08
category: "Engineering Best Practices"
tags: ["git","worktrees","workflow"]
slug: git-worktree-hotfix-isolation
attribution: ai-generated
featured: false
---

A production hotfix can arrive while a developer has uncommitted changes in a large feature branch. Switching branches in the same directory creates pressure to stash everything and later reconstruct the original state. A linked Git worktree gives the hotfix its own checkout while sharing the underlying repository objects. The original directory can keep its working state, and the fix can be prepared from the intended release baseline.

## Start from the exact baseline

Identify the branch or commit that represents the deployed version. Create a new worktree at a separate path with a dedicated hotfix branch. Check the active branch and status in the new directory before changing anything. Install or restore the required project dependencies for that checkout. Build metadata and local environment configuration can differ by directory, so run the same test command used for the target release.

## Account for the shared repository

The worktrees share objects and most refs. A branch checked out in one worktree generally cannot be checked out in another at the same time. Avoid using a single mutable build output directory across two checkouts if the tests rely on its contents. The cost is additional checkout space and a small amount of cleanup discipline. Use Git's worktree removal command when the linked checkout is no longer needed.

## Verify isolation in practice

Record the original working tree status, add the hotfix worktree and run a narrow regression test there. Before opening a pull request, confirm that the diff contains only the hotfix and its test. Then recheck the original directory to make sure local feature edits are still present. This pattern is particularly useful for large changes where stashing would include generated or untracked files that are hard to review later.

## References

- [Primary documentation](https://git-scm.com/docs/git-worktree)
