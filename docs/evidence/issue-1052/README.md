# Rejected End Turn retry

Goal: retain the incoming Saving Throw after rejecting a direct End Turn Fill. Fixes [issue #1052](https://github.com/dearlordylord/5e-quint/issues/1052).

The tested upstream base is `6030021430a56ea5de43bba74b1ba5aacb97d5e9`. The test-first commit is `9357c67a8`; the production correction and complete regressions are in `29e6e7632`. The initial reproduction also confirmed the failure on the issue's original revision, `f86e7380341cafa1d68f33b7082fe0d763b4f21c`. The logs here record the final integrated tests on the upstream base.

## Same tests before and after

Run from the repository root with pnpm-installed dependencies. The baseline config substitutes only `battle-session-execution.ts` from the specified unfixed revision. It leaves the final regression tests and Quint model unchanged.

```sh
END_TURN_BASELINE_REVISION=6030021430a56ea5de43bba74b1ba5aacb97d5e9 pnpm exec vitest run --config docs/evidence/issue-1052/baseline.config.mjs -t 'publishes an End Turn|applies deferred source-start effects once|retries a stale Death Saving Throw'
pnpm exec vitest run packages/battle-runtime/src/battle-session-execution-replay.test.ts packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts packages/battle-runtime/src/death-saving-throw.mbt.test.ts
```

The unfixed run exited 1 with three failing tests and 45 skipped tests. Each failure was the expected lost frontier: the pending Saving Throw holes were replaced by available Acts. [final-before.log](final-before.log) records the complete differences, including the forced SDK retry witness. These failures establish the missing retry prompt, not corruption of committed battle state.

The fixed run exited 0 with all 48 tests passing across three files. [final-after.log](final-after.log) records the result. This count includes the existing replay and Cloudkill fixtures and two model-based tests; it is not a count of distinct game scenarios.

## Bounded retry witness

The deterministic SDK witness uses one trace and three transitions. It discovers the incoming Death Saving Throw, rejects a stale hole identifier, then accepts roll 5. Quint independently retains the request and outgoing/incoming ownership on rejection, then advances to the target with two death-save failures. The driver compares direct and subject SDK results at every submission against the Quint projection. The general witness uses the default one generated trace, bounded at five transitions.

```sh
pnpm exec quint run packages/battle-runtime/battle-runtime-death-saving-throw.mbt.qnt --mbt --n-traces 1 --out-itf /tmp/1052-final-trace.itf.json --backend typescript --seed 42 --max-steps 3 --init init --step retryStep
```

[model-trace.log](model-trace.log) records the four executed states, including rejection and valid retry. This is bounded execution and SDK/model parity, not an inductive proof. The separate Quint-only `staleFillRetry` run also specifies the retry sequence.

Cloudkill retries compare the complete durable interrupt checkpoint and battle state with the clean subject path after rejecting duplicate movement. The existing fixture then resumes that checkpoint and checks effects and movement. Equality at that checkpoint gives both paths the same continuation input without duplicating the continuation driver.

## Other focused checks

```sh
pnpm --filter @dnd/battle-runtime typecheck
pnpm exec prettier --check packages/battle-runtime/src/battle-session-execution.ts packages/battle-runtime/src/battle-session-execution-replay.test.ts packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts packages/battle-runtime/src/death-saving-throw.mbt.test.ts docs/evidence/issue-1052/baseline.config.mjs
```

Both commands exited 0. Formatting passed, and the package typecheck reported no errors. [typecheck.log](typecheck.log) records the package command.
