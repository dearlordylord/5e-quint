# #1349. Final selected Ready Ray Runtime source

`132417bc2bfaa488ebf8f24b78f4d07a6e6dedaa` on `exp/1349-core-caller-return-red`. The final source differs from integrated `d6830ffdc0` in 12 files. The two quality follow-ups modify three of those files, with the test source and the quality baselines identical to `abe281c755`.

The selected procedure uses the existing Runtime token to wait for the response to Ray. The actual Core caller takes no step while the response remains open, including after retention, restore and refusal. It advances once from the accepted reply and reads the post-response world. Decline means Fighter 14 HP and Speed 20 when the caller advances. Native Hellish Rebuke with an accepted save, refused damage and restored correction additionally makes the caller see the Wizard lose 5 HP. Tactical Shift then records one movement, heals Fighter to 22 HP and permits End Turn to pass to Druid. The rejected synchronous miss plus extra damage returns the exact attack session and token with the same accepted history. The corrected miss releases Ready and Concentration and completes Tactical Shift at 26 HP and Speed 30.

The strict red, causal mutation with an early return at the correct 14 HP/Speed 20, post-claim failure red, and stale miss red are recorded in `/tmp/1349-core-caller-return-abe281c755-evidence.md`. `abe281c755` passed 202 tests and typecheck, but complexity rejected seven functions. The source-only refactor `5c282372c1` passed both quality checks and nine Tactical Shift tests (`/tmp/1349-core-caller-return-5c282372c1-quality-focused.log`). Its typecheck caught TS2339 in the extracted pause check (`/tmp/1349-core-caller-return-5c282372c1-runtime.log`). The final revision carries the already checked state alongside its checkpoint, which preserves the narrowing for the typecheck.

## Result on the final revision

All commands ran on dedicated ARM/aarch64 with Node v24.22.3 and the existing `broad` resource lock. Combined exit 0 after 248 seconds. Full output is `/tmp/1349-core-caller-return-132417bc2b-runtime-quality.log`.

- `pnpm check:complexity` found the same 448 existing violations across 199 source files. New production functions meet the limit of 8.
- `pnpm check:test-table-facts` found no additions and counted nine existing refused-fact exceptions.
- `pnpm --dir packages/battle-runtime run typecheck` passed.
- Targeted Vitest passed 202 tests in 13 files. That is 196 existing tests (47 baseline Tactical Shift/Cunning Strike plus 149 in eleven other files) and six experimental Tactical Shift cases. The nine Tactical Shift tests in this run include three existing cases.

The single offload command was run with `bash -c`. Each pnpm invocation was guarded by `. scripts/resource-lock-owner.sh` and `with_resource_lock_owner scripts/with-resource-lock.sh broad`. The Vitest invocation used `--maxWorkers=1` and selected the following files:

```text
src/tactical-shift-core-return.test.ts
src/battle-runtime-cunning-strike.test.ts
src/battle-runtime-transaction-admission.test.ts
src/battle-runtime-transaction-unwind.test.ts
src/battle-runtime-transaction-answer-ahead-of-roll.test.ts
src/battle-runtime-readied-attack-transaction.test.ts
src/battle-runtime-interrupt-lifecycle-continuation-boundaries.test.ts
src/battle-runtime-triggered-reaction-interrupt-boundaries.test.ts
src/battle-runtime-reactions-ready-and-sight.test.ts
src/interrupt-stack-resume.test.ts
src/hellish-rebuke-reaction-spell.test.ts
src/battle-reducer/interrupt-lifecycle.test.ts
src/battle-reducer/replay-continuation.test.ts
```

Scope is one selected Core procedure under an existing native `resolved` checkpoint, including native descendants and a synchronous Ray miss. A second selected Core route is rejected before its resolver runs. The source contract records open cases for a Core pause first opened by a partially accepted invalid batch, subject-phase object outcomes and aura suppression at the deferred return, and concurrent durable publication. These Runtime results alone establish no MCP deployment or Quint coverage for this exact revision.
