---
title: "Make Docker runtime images explicit with build stages"
description: "Separate build tools from runtime files and exercise the final image under production-like settings."
date: 2026-12-08
category: "Cloud and DevOps"
tags: ["docker","containers","build"]
slug: docker-multi-stage-runtime-files
attribution: ai-generated
featured: false
---

A TypeScript service may need a compiler, package manager and development dependencies to build, while the final process needs only compiled code and a smaller runtime dependency set. A Docker multi-stage build makes the boundary visible. The build stage produces artifacts and the runtime stage copies in the pieces it actually needs. This makes accidental reliance on tools installed for compilation easier to detect.

## Treat the copy list as a runtime contract

Start the runtime stage from the appropriate base image and copy only the application output and required runtime files. Include assets and migrations when the application actually reads them at startup. Ensure that native modules are installed or built for an environment compatible with the final stage. A build that succeeds on one Linux base can still fail after a binary is copied into an incompatible runtime.

## Preserve a way to diagnose failures

A smaller image generally has fewer tools available when a production incident occurs. That trade-off is easier to accept when startup errors are clear and the service exposes useful health information. Keep debugging tooling in a separate target if operators need it during investigations. Record which files and working directory the service expects so future maintainers can spot missing assets without trial and error.

## Test the image that gets pushed

Start the final image with a production-like command, storage layout and user account. Exercise a request that loads an asset from disk and another that initializes a runtime dependency. Check shutdown with the same signal your orchestrator sends. Verify that a source change invalidates the expected build layers while a repeat build can reuse unchanged dependency layers. A successful compile alone says little about whether the final image contains everything required to start.

## References

- [Primary documentation](https://docs.docker.com/build/building/multi-stage/)
