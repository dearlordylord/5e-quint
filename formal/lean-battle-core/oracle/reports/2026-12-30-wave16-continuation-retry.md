# Retained continuation, rejected requests and retry ownership

The goal was to compare retained execution with replay after an interrupted attack, an accepted Shield and a refused answer. The practical result is bounded. Both E1 routes retain the accepted order but publish a stale next question after the mixed request. An empty reply on the returned transaction refreshes that question and lets both attacks finish without another order or Shield payment. Separately, retrying on the preceding transaction works on replay but returns `foreignTransaction` on E1 direct.

Publication and native base: `fc97aeaefac6027140a156c410bd6527c2c9b310`. Research E1 source: `6b376c872a130387a73894ea99a4675412b9f512`. The publication base lacks E1's core module and direct option. The stale order question also occurs on master ([#1805](https://github.com/dearlordylord/5e-quint/issues/1805)). The preceding token fails only on E1 direct among the routes tested. Only formal research artifacts and documentation change. There is no production, Quint, BEDR, CI or API change and no new capability readiness claim.

## Prediction and actual routes

The selected case is E1 `packages/battle-runtime/src/brutal-shield.mbt.test.ts:750–776`, `table(false, retained)`. The first argument excludes save/restore; the second selects replay or direct execution. D2's name was not used to infer its route.

Independent prediction was frozen before comparison: `/tmp/lean-program30/wave16/prediction/result.md`, SHA256 `b540b24061f51f26e941557385ab6c2dae26984e17c6ac465c95b715c6b690ba`. The execution prediction is `prediction.json`, SHA256 `7e5dd15237654b424d00c143a6a7af478f4d66186c4653e398b7b705309609ee`.

The actual offered attack bonus is +3. Natural 12 gives total 15, which still hits the Wizard's AC 10 plus Shield's five. Initial HP is 200. Shield spends one first-level slot and the Reaction. The accepted simultaneous order places Brutal Strike before weapon damage. The expected next question is the Barbarian's Hamstring Blow choice, followed by dice 3 + 3 + modifier 3, nine damage, HP 191 and one -15-foot Hamstring effect. The invalid tail is `concentrationSavingThrow` using the order hole. Its refusal does not imply that an earlier answer in the same request was rolled back.

Source-pinned observations prove actual ordinary replay calls on the false branch and core start, stored answers and retained interrupt return on the true branch. Generic nested spell calls may still replay on the direct branch. Observers record source hashes and pass through the real functions; they do not replace the attack with a test-only direct call. The import closure contains 1,829 original E1 source files. That is loaded-input identity, not rule coverage. All 210 local workspace links and the lockfile plus 15 dependency manifests were checked against the candidate and installed cache.

## Original returned-transaction comparison

The historical `damage()` helper answers an order again if one reappears. This probe checks the raw next question before any correction and never repeats the order automatically.

| History                         | Immediate result after order request                      | Bounded continuation                                                   |
| ------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------- |
| Replay, order only              | Actual Hamstring question                                 | Completes at HP 191                                                    |
| Direct, order only              | Actual Hamstring question                                 | Completes at HP 191                                                    |
| Replay, order plus invalid tail | Accepted order retained, but order question offered again | Empty reply on returned owner refreshes Hamstring; completes at HP 191 |
| Direct, order plus invalid tail | Accepted order retained, but order question offered again | Empty reply on returned owner refreshes Hamstring; completes at HP 191 |

At the first wrong question, HP remains 200, the slot expenditure is one and the Reaction is unavailable. The returned prefix contains target, feature, roll and exact order; it excludes the invalid tail. Local token identity changes from 5 to 6. Thus equal HP and payment do not establish the correct next decision.

Epoch 1 stops at that first mismatch. Its four histories contain 28 requests, two completed control attacks and two stopped invalid histories. Epoch 2 adds only the bounded empty reply on the actual returned session/token 6. Both routes then offer real Hamstring on token 7 and damage on token 8. No copied control question or second order is submitted. All four epoch 2 attacks finish with one Shield payment, one Hamstring effect and identical next offered acts. They contain 34 requests: 32 accepted and two invalid-tail refusals. These are attack histories, with zero completed battles.

The original first-frontier assertion remains red after the diagnostic completes: two controls pass and two invalid histories fail that delayed assertion. Recovery distinguishes a stale outgoing question from lost accepted execution. It does not make the invalid response's question correct. The manual reproducer is not registered as a passing production MBT lane and uses no `test.fails` classification.

Epoch 1 author commit is `b2559fe8ef46529b09231e898f8a9ee7db173c26`; its probe SHA256 is `c55626437aa3784c73aa177c6a197b1c3608542fe14c9b8de57fb84d85097a0a`. Epoch 2 author commit is `60a07d65daaed8650cecef0086eb12bfb9ee0301`; final probe SHA256 is `720ad823b02a9b5effd5bd9e9fbd04439152a18dec7a99e9f25e09954e45a66b`. Epoch 1 raw files remain byte-identical. Evidence is under `/tmp/lean-program30/wave16/runtime/{baseline,epoch2}` with typecheck logs, source receipts and read-only audits.

## Which answers must the player repeat?

Igor authorized considering atomic rejection of the last submitted request. That alternative is separate from replay versus direct execution and from whether an old token remains usable. No atomic policy was implemented.

| Submission boundary                             | Atomic last-request alternative                            | Accepted-prefix contract exercised by E1                             |
| ----------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| One request `[order, invalid]`                  | Reject both new answers; repeat order and correct the tail | Preserve order on the returned owner; correct the remaining question |
| Successful `[order]`, then separate `[invalid]` | Preserve the earlier order; correct only the later answer  | Preserve the earlier order; correct only the later answer            |

Both alternatives preserve Shield and its earlier payment. Neither asks the player to cast Shield again or repeat an order accepted by a previous successful request. Actual E1 instead publishes a stale order question for the mixed request; the measured empty refresh avoids repeating it.

### Actual retry on the preceding transaction

The policy addendum prediction was frozen before these comparisons, SHA256 `5b4a9647d3547601e9f80ea0b190a5d772d145ff51f8ae3aece47173f860169d`. The new probe actually saves the preceding session and transaction, submits the mixed request, then submits order on those exact preceding objects. Retaining a JavaScript reference or projecting it is not counted as usable retry.

| Source and route | Legal order control | Mixed rejection, actual preceding-owner retry | Successful order, separate rejection, returned-owner correction |
| ---------------- | ------------------- | --------------------------------------------- | --------------------------------------------------------------- |
| E1 replay        | Attack completes    | Retry accepted; attack completes              | Earlier order retained; attack completes                        |
| E1 direct        | Attack completes    | `foreignTransaction`                          | Earlier order retained; attack completes                        |
| fc97 replay      | Attack completes    | Retry accepted; attack completes              | Earlier order retained; attack completes                        |

Nine new attack histories ran, eight completed and one stopped at the consumed direct token. Every completed history ends at HP 191, with one Shield slot expenditure, Reaction unavailable, original Shield effects, one -15-foot Hamstring effect and identical next acts. No later effect is claimed for the stopped history. Six E1 and three fc97 tests pass their outcome classification, not a claim that all retries work. Both focused TypeScript checks pass.

The pure policy configuration pins source bytes without E1 core imports or observer transforms. It records 1,829 loaded files on E1 and 1,832 on fc97. These are import counts. Author commit `f85f09ff092ac3cd990f266cd45d057b604bd8a0` adds only three policy files; probe SHA256 `9933c79dd0078ed51c7733b376f0530a47ca02d282e639ae3dc2e2e1b7a50f21`. Main epoch 2 bytes remain unchanged. Raw identities, operations, prefixes, questions, costs and effects are frozen under `/tmp/lean-program30/wave16/runtime/policy/{e1,fc97}`; `frozen-evidence.json` and `result.md` record checks and commands.

This ran the normal Runtime transaction API, not the complete Oracle JSON/HTTP evaluator. It executes the evaluator's preceding-owner retention pattern at the Runtime boundary. Public batch admission and caller behavior below are source audits, not end-to-end transport qualification.

### Live callers and trace grouping

At fc97 and E1, `packages/opaque-oracle/src/oracle-evaluation.ts:325–382` passes `ordinarySubject.fills` to settlement. On invalid, lines 348–350 record the reason and keep the preceding session/transaction. Oracle defaults to replay, where the measured retry works at both pins. E1 direct deletes a replaced old token in `settleTransactionOperation`; promoting it under this caller requires an explicit ownership/rejection contract. The observed direct refusal alone is not a confirmed public-base defect.

MCP's ordinary constructor in `battle-tool-transaction.ts:229–239` submits one fill and its invalid branch adopts the returned owner. Nested interrupt-choice fills are a separate array. Public Oracle schemas admit ordinary arrays, and exported SDK access does not establish all downstream usage. No inspected live caller demonstrably requires partial acceptance inside one ordinary request; existing Runtime tests explicitly pin it. External clients remain unknown.

The published fc97 corpus has 12 cases and five ordinary input attempts: three empty, two single-fill and zero batched, plus one interrupt attempt. This counts one corpus artifact, not live traffic or all tests. The Opportunity Attack test at `oracle-case-trace.test.ts:1197–1248` nevertheless checks successful batches ending in dice and damage disposition at the same third trace continuation. Those fresh evaluations establish successful grouping, not invalid-batch acceptance.

Current Oracle emits one trace transition per successful attempt. Three successful single-fill attempts therefore yield three transitions. A host can display its own grouped summary or assemble a final batch after collecting answers; that does not preserve the unchanged Oracle trace through a current grouping option. Internally folding single fills and emitting one final frame is hypothetical implementation work. The inspected SDK bridge is a lower replay resolver, not an incremental transaction host. No API change was made. Static audit receipts are `/tmp/lean-program30/wave16/{consumers,policy,trace}/result.md` and `trace/corpus-count.json`.

## Scoped native law

[ContinuationRetry.lean](../ContinuationRetry.lean) uses existing public execution and `run_append`. Reconstructing the original immutable facts with an accepted ordered prefix and suffix equals continuing from the retained state with that suffix. Preconditions include identical rules, facts and order, no intervening mutation, and exclusion of the refused input from the accepted prefix.

The actual paid-Shield prefix reaches its exact retained damage caller. A wrong d20 is refused, legal damage and End Turn succeed, and Shield is paid once. Native damage is five and HP 195, distinct from E1's nine and 191. A private stale internal Shield answer on already-paid state spends the second slot at equal HP and caller; the matched settle preserves it. That plant deliberately bypasses eligibility. A duplicate public Shield answer is separately proved refused.

The first unsupported shared edge is Brutal's pre-roll choice, simultaneous ordering and E1's partial-batch/returned-token semantics. No full E1 theorem or TypeScript correctness follows. Author commit `10bb4c918f4ac5391c8a7d12ca700d0899b977c5`; proof SHA256 `fe505901abf5679be5ab2c6fa8355d53e76aebc8786820fbba94f8c3396df045`. Author and independent ordinary kernel checks pass with `-j1 -DwarningAsError=true`. Seven axiom reports contain only standard axioms, with no new axiom, sorry, native_decide or raised limit. The readonly cache was qualified against 68 source/config inputs and six selected modules. Native receipts and independent review are in `wave16/native` and `wave16/review/rules-native.md`.

## Reached fault and independent review

The accepted-order fault is qualified only against epoch 1 probe bytes. At E1's `invalidTransactionWithRetryOwner` seam it removes only the accepted order after the invalid tail. A synchronous runtime HIT precedes the missing-prefix assertion. The planted history fails there; the unmodified history passes that assertion and fails later at the stale question. The ordinary baseline failure is not counted as detecting the plant.

HP 200, Shield slot expenditure one, unavailable Reaction and raw frontier remain equal at the planted failure. The matched replay control has zero hits, passes and matches its full baseline JSON exactly. Two separate fault histories ran; the direct route was not fault-qualified. Fault author commit `1ef1dcb1ef366d6340d793271ee184fedd457b21`; config SHA256 `8f418787cd28c70029c3851995b037fec79e75f7f9066ad5355920b0bd8087d4`. Original, instrumented and planted hashes, HIT receipt and assertions are retained under `wave16/fault`.

One independent epoch 1 direct-invalid execution reproduces the full raw history byte-for-byte, SHA256 `1007fff016f880bedcef186290f4f982b58b2eeb5e73180fe527632862050996`. Review separately checks source identity, local links, both main epochs, the reached fault and native scope. Epoch 2 and the policy extension receive source/raw review, not an additional independent execution. Final policy review is recorded in `wave16/review/code-policy*`.

## Rerun

Use an isolated worktree at the named source revision, normal dependencies with local workspace links, and only the corresponding formal files from this branch. Do not copy E1 production files onto fc97. Keep evidence directories fresh. All heavy commands use the normal resource guard; no limits are raised.

For native, build the required imports with the project toolchain, then run from the repository root:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash formal/lean-battle-core/oracle/check-continuation-retry.sh
```

A qualified `LEAN_PATH` may use the byte-matched readonly cache recorded in `wave16/native/lean-cache.json`. Otherwise the script uses `lake env lean`.

For the main epoch 2 reproducer, use exact E1 and its final three `continuation-retry` files:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsc -p formal/lean-battle-core/oracle/continuation-retry.tsconfig.json --noEmit --singleThreaded
with_resource_lock_owner scripts/with-resource-lock.sh broad env CONTINUATION_RETRY_REVISION=6b376c872a130387a73894ea99a4675412b9f512 CONTINUATION_RETRY_EVIDENCE=/absolute/new/epoch2 pnpm exec vitest run --config formal/lean-battle-core/oracle/continuation-retry.config.mjs
```

Expected exit is one: two passing controls and two delayed stale-frontier failures after successful recovery. For the fault, restore the three epoch 1 files from publication history `d7e5ddd38e`, keep the fault config, and run each filter separately:

```sh
with_resource_lock_owner scripts/with-resource-lock.sh broad env CONTINUATION_RETRY_REVISION=6b376c872a130387a73894ea99a4675412b9f512 CONTINUATION_RETRY_EVIDENCE=/absolute/new/fault CONTINUATION_RETRY_FAULT=lose-accepted-order CONTINUATION_RETRY_FAULT_RECEIPT=/absolute/new/fault/hits.jsonl pnpm exec vitest run --config formal/lean-battle-core/oracle/continuation-retry-fault.config.mjs -t '^replay-invalid$'
```

Expect the earlier missing-prefix failure and one HIT. Use a separate evidence directory and `^replay-control$` for exit zero and zero hits. Qualification belongs to epoch 1, not the later probe.

For the policy comparison, use either exact E1 or exact fc97 and the three `continuation-policy` files. Set `SOURCE` to its full revision. On fc97 additionally export `CONTINUATION_POLICY_REPLAY_ONLY=1`; omit it for E1.

```sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsc -p formal/lean-battle-core/oracle/continuation-policy.tsconfig.json --noEmit --singleThreaded
with_resource_lock_owner scripts/with-resource-lock.sh broad env CONTINUATION_POLICY_REVISION="$SOURCE" CONTINUATION_POLICY_EVIDENCE=/absolute/new/policy pnpm exec vitest run --config formal/lean-battle-core/oracle/continuation-policy.config.mjs
```

Expect six E1 or three fc97 passing outcome classifications, with direct old-token refusal explicitly recorded. Local audit scripts and exact command logs remain in the receipt directories. They inspect raw evidence and do not add engine executions.

## Decision and limits

Runtime can refresh this returned continuation without rule-specific replay knowledge through the measured empty request. This does not establish a universally correct immediate frontier or general retained/replay equivalence. Decide the last-request rejection boundary and token ownership together before changing the caller to direct. Atomic last-request rejection is a viable design alternative to assess, not the current E1 behavior or an implemented fix. Preserve earlier successful work and keep trace grouping as a separate contract.

Follow-up review of the recorded fc97 responses confirmed [#1805](https://github.com/dearlordylord/5e-quint/issues/1805). In `replay-mixed-old.json`, `observations.mixedReturned.prefix` includes the exact order submitted in `rows[5]`, but that response asks for the order again. With the order accepted in a separate request, `replay-split-returned.json` at `rows[6]` correctly offers the triggered use. The outcome classifications check the later retry and can pass despite the earlier stale question. Native scope stops before Brutal/batching; no Quint MBT, MCP play, full Oracle transport, cold restart or wider corpus was run. Existing Quint bridges remain intact. Further variants have poor returns until BEDR chooses the rejection/token contract or changes the affected path.

Prove It Works required real routes, an actual preceding-token retry and a reached fault before claims. Explain the Number kept histories, requests, import closures, classified outcomes and completed battles separate. Separate Before Serializing Shared State kept author, fault and reviewer execution in disjoint worktrees. Evidence includes setup diagnostics and resource-guard waits; it supports no speed or cost comparison.
