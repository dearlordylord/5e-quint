# MCP qualification at eb1351

On source `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`, tree `df708aa7badfe2e6c1c61d5ee66100bda201f9cd`, full MCP typecheck passed, including continuation codec verification (13,778 descriptors, 65 refinements). All five selected Vitest files passed: 16 tests total, consisting of 10 Core/Ready scenarios and 6 upstream Deflect cases. [Raw ARM log](arm.log).

The 10 scenarios comprise four Tactical Shift cases, two Ready Ray with Shield cases, two two-Ray cases reopened in the same process, and two two-Ray cases reopened in a different process after the producer received SIGKILL. Each pair covers regular and ChatGPT MCP surfaces. The six Deflect cases cover three outcomes on each surface; these are test counts, not counts of distinct mechanics. This run does not establish regeneration stability or a production switch.

The isolated checkout `/tmp/dnd-1349-mcp-eb1351` was clean before and after pull. ARM reported aarch64, Node v24.22.3 and pnpm 10.29.3. Offload exited 0 after 768 seconds; the pulled output tree equals the input tree. Existing resource limits and locks were used, with one Vitest worker, normal test timeouts, no retry, and no source changes.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'set -eu; git rev-parse HEAD; git rev-parse HEAD^{tree}; git status --short; node --version; pnpm --version; uname -m; . scripts/resource-lock-owner.sh; with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/mcp run typecheck; with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/mcp exec vitest run src/tactical-shift-return-public.test.ts src/two-core-rays-public.test.ts src/two-core-rays-cold-public.test.ts src/ready-ray-shield-public.test.ts src/deflect-raging-attacker-play.test.ts --pool=threads --maxWorkers=1 --bail=1'
```
