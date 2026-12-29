# Independent structured Ray focused run

- Revision: `052f5625967932887355f2a387fc0b371552be8e`, detached clean checkout `/tmp/1349-structured-ray-final`; the remote command printed the same revision.
- Server: dedicated 16-core ARM via `/workspace/.bedr-offload/offload --pull --node 24`; Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`. The normal broad resource lock was acquired.
- Result: exit **0**; **2 files and 46 tests passed**: 44 in `battle-runtime-cunning-strike.test.ts` and 2 in `tactical-shift-core-return.test.ts`. These counts are test cases, not distinct rule interactions. Log: `/tmp/1349-structured-ray-final-run.log`.
- The requested focused tests include native retained continuation restore, selected Ray response and independent second Ready Ray, with the causal checks in the frozen tests. This is bounded evidence for those test scenarios, not a JSON codec or cold-process restore check or proof that general Spark is fixed.
- No product changes, production route switch, MCP, MBT, or wider series were performed. Earlier setup failure remains separately recorded in `/tmp/1349-structured-ray-independent-run.log` and `/tmp/1349-structured-ray-independent-receipt.md`.
