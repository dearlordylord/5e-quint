# Rejected End Turn retry

Goal: retain the incoming Saving Throw after rejecting a direct End Turn Fill.

The unfixed production revision is `f86e7380341cafa1d68f33b7082fe0d763b4f21c`.
Commit `825db111f` introduces the initial failing regressions before the production correction.

Initial reproduction commands, run from the repository root with pnpm-installed dependencies:

```sh
pnpm exec vitest run packages/battle-runtime/src/battle-session-execution-replay.test.ts -t 'publishes an End Turn'
pnpm exec vitest run packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts -t 'applies deferred source-start effects once'
pnpm exec vitest run packages/battle-runtime/src/death-saving-throw.mbt.test.ts
```

Each command failed against unfixed production. The attached logs show expected pending holes and received Acts. The Death Saving Throw and Cloudkill commands each ran one failing test; the initial MBT command ran one failing test. These failures establish the missing retry frontier, not corruption of committed battle state.

The final deterministic SDK witness uses `retryStep`, one trace and three transitions. It discovers the incoming Death Saving Throw, rejects a stale hole identifier, then accepts roll 5. Quint independently retains the request and outgoing/incoming ownership on rejection, then advances to the target with two death-save failures. The driver compares both direct and subject SDK results at every submission against the Quint projection. The general witness remains bounded to five transitions and its configured trace count.

This is bounded execution and SDK/model parity, not an inductive proof. The Quint-only `staleFillRetry` run separately asserts the same model sequence.

Cloudkill retries compare the complete durable interrupt checkpoint and battle state with the clean subject path after the rejected duplicate movement. The existing fixture then resumes that checkpoint and checks effects. This avoids duplicating the continuation driver while proving the same continuation input.

The final tests against unfixed production used the committed baseline transform config. It replaces only `battle-session-execution.ts` with `git show` output from the unfixed revision. All final test/model code remains unchanged.

```sh
pnpm exec vitest run --config docs/evidence/issue-1052/baseline.config.mjs -t 'publishes an End Turn|applies deferred source-start effects once|retries a stale Death Saving Throw'
```

Outcome: three files failed, three tests failed, 41 tests skipped. Each failure was the expected lost frontier. `final-before.log` records the complete differences, including the forced SDK stale/retry witness. The fixed production and final assertions are in `0e5047f01` before subsequent integration rebases.

Final fixed check:

```sh
pnpm exec vitest run packages/battle-runtime/src/battle-session-execution-replay.test.ts packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts packages/battle-runtime/src/death-saving-throw.mbt.test.ts
pnpm exec quint run packages/battle-runtime/battle-runtime-death-saving-throw.mbt.qnt --mbt --n-traces 1 --out-itf /tmp/1052-final-trace.itf.json --backend typescript --seed 42 --max-steps 3 --init init --step retryStep
```

The SDK suite passed all 44 tests in three files. The separate Quint execution reached all four states, including stale rejection and valid retry. `final-after.log` and `model-trace.log` contain these outcomes. The deterministic SDK witness uses the same three transitions with checks after each. The initial reproduction logs were omitted because the final baseline log contains all three decisive failures.

The package typecheck was stopped during resource contention. Integration will run the intended single-threaded package check on the final upstream base.
