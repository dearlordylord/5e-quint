# Return to the nearest waiting caller

Production revision: `a618e16173b89d897850aae01fe11e53ed8f5f0d`.

Status: scoped Lean and real runtime checks pass; the reached planted wrong return is detected and its declined control passes. Independent rule and code reviews pass.

## Question and prediction

A makes an ordinary Scimitar attack against B. B answers the damage with Hellish Rebuke. A fails its Dexterity save and chooses Legendary Resistance. That succeeds on the save; it does not finish B's spell. B still owes its Fire damage roll before A continues. The pending caller must remain distinguishable before either execution changes HP.

The profile is explicitly synthetic: existing `legendaryGoblinStatBlock()` combines the catalog Goblin Warrior with the Balor's three daily Legendary Resistances. This is not a canonical Goblin ability or new production profile. A has maximum HP 10 and starts wounded at 7. B has a level-2 Warlock class label, HP 19, Charisma 16 and two declared first-level slots. The runtime fixture omits `slotPool` and admits these as `spellcasting`; it does not qualify Pact Magic pool parity. [Wave 14’s static pool audit](2026-12-30-wave14-cost-audit.md#correct-the-historical-pool-label) records the correction; the qualified executable and historical observations remain unchanged. Runtime identities are A `nearest-attacker`, B `nearest-warlock`; native identities are 0 and 1.

The second prediction was pinned before fallback execution in `/tmp/lean-program30/wave13/prediction-v2.json`, SHA-256 `7617bd9a428d752bac6c54c26e35ff9ff0cb3ee3923a5dec21832536993a00cc`. An ordinary natural 15 +4 hits B. Scimitar face 1 +2 deals 3, leaving B at 16. A's save natural 2 +2 = 4 fails DC 13. Rebuke faces 1 and 1 total 2: successful Legendary Resistance leaves A at 6; declining leaves A at 5. At the checkpoint before damage, correct and skipped returns both have A at 7 and B at 16. Only the correct return retains B's owed damage question.

## Rules and observable scope

Goblin HP, save and Scimitar: `.references/srd-5.2.1/monsters-A-Z.md:7327–7395`. Balor Legendary Resistance at line 922 permits choosing success after a failed save. Hellish Rebuke at `spells.md:3129–3134` requires damage from a visible creature within 60 feet and still deals half on a successful Dexterity save. Reaction timing: `playing-the-game.md:695–697`; Round Down: line 113. The synthetic trait combination is a fixture, not an SRD monster claim.

Legendary Resistance is an outcome choice and daily resource, not another paid Reaction. The native theorem concerns existing public `step` and exact source, target, remaining burn and arbitrary outer tail. Native Rebuke omits sight, range and upcasting; this fixture does not qualify those requirements. It does not establish all recursive returns. Neither native input nor runtime's shared interrupt hole supplies independently addressable identical occurrence tokens. Runtime refuses a different outer subject against B's actual pending damage, then accepts a legal retry. It does not distinguish two otherwise identical occurrences.

Native Rebuke pays its slot at Reaction acceptance; production may defer debit until damage completion. Intermediate resource equality across implementations is outside the claim. Final debits and the runtime refusal's own unchanged state remain observable.

## Initial unsupported path

The first prediction selected Adult White Dragon Rend, Rebuke and Legendary Resistance. Its native witness was ordinarily kernel-checked at `c5be3a9f6f958f9e63d60d6babee4ce3b6bd825c`. Normal runtime initialization refused the Dragon's third action, Cold Breath, as an unsupported procedure before battle initialization. That diagnostic contains zero played histories, zero reached Legendary Resistance choices and zero killed faults. This admission limit is not a caller-return defect. Receipts remain in `/tmp/lean-program30/wave13/runtime/diagnostic-3` and `runtime/admission-blocker.json`.

The second prediction preceded execution of the existing synthetic fallback. The concrete native witness was adapted to the same fallback rather than presenting the Dragon result as a runtime match.

## Checks and evidence

### Lean

[NearestCaller.lean](../NearestCaller.lean) proves `resistance_returns_to_burn` for the existing interpreter. Its premises describe a live offered choice, the actual failed-save frame, an open outcome and a still-needed burn. They do not assume the conclusion. The result preserves an arbitrary outer tail after the exact resumed burn.

The concrete fixture starts with an empty stack and a well-formed ready state. Five accepted public inputs reach LR; acceptance returns to B’s burn. Refusal of an outer end-turn retains that need, and legal damage retry finishes at A6/B16. Decline from the same offer finishes at A5/B16. Removing only the reached burn exposes an outer command while retaining A7/B16.

Proof author commit: `750d09c1ad843483ecd07cedf4c84af428c2c2a9`; integrated unchanged as `b3589896e9`. Source SHA-256: `606b52624cd3b3bb04e7e7e4975536bf0b6853ecc5b52f05a0d1bf9b9ff01c42`. Author and independent rule reviewer each passed ordinary `lean -j1 -DwarningAsError=true` on these exact bytes. Eight axiom dependency reports use only standard Lean axioms; no `sorry`, `native_decide`, added axiom or raised resource limit. All 67 tracked model/toolchain inputs and six selected cache pins remained unchanged. The read-only cache is content-matched to the base; this is not a new full model build.

Author receipts: `/tmp/lean-program30/wave13/proof/fallback-result.md`; independent receipts: `/tmp/lean-program30/wave13/review/rules-v2.json` and `.log`.

### Runtime and reached control

The unchanged production runtime passed the exact-byte focused TypeScript check and two actual histories, accepted LR and declined LR. Each history submits nine operations: eight accepted requests and one expected wrong-outer-subject refusal. Thus the authored pair contains 18 submitted operations, 16 accepted requests and two atomic refusals, not 18 battles. Neither history completes a battle.

Both reach B’s actual post-save damage frontier at A7/B16. The refused outer subject changes neither the detached whole session, transaction nor pending frontier. The exact B subject then accepts damage, clears the pending transaction and exposes A’s end-turn. Final HP is A6/B16 after LR or A5/B16 after decline. B spends its Reaction and one first-level slot; A retains its Reaction and spends one LR only in the accepted case. Production records zero slot debit at the damage frontier and one after completion; this is a debit counter, not a count of available slots.

Author receipts: `/tmp/lean-program30/wave13/runtime/clean-freeze.json` and `runtime/fallback-1`. The 1,829 loaded production file pins match the named base; 210 local workspace links and dependency/probe hashes match before and after. Those counts establish input provenance, not rule coverage. Verification planner reports formal oracle files as unowned and selects workspace fallback; the bounded checks do not qualify the full workspace.

The nonauthor code reviewer audited every frozen receipt, actual source blob and history chain, then ran exactly the accepted-LR case again in the integrated checkout at `927a1df1c48b946cb32e5f105569a6fd825cc8c6`. That independent execution passed nine requests (eight accepted, one expected refusal). Its entire raw JSON equals the author’s accepted case, including identical SHA-256 `dba59a182ff80ef8f0a68c0380d16ea1dcf79656026032e8deb40fa397e0e29a`; the 1,829-file closure also matches exactly. Frozen probe hashes, 210 local links and 17 dependency inputs remained unchanged. This is one replay of an existing case, not a third distinct scenario. Receipts: `/tmp/lean-program30/wave13/review/code-author-audit.json`, `code-independent-runtime.json` and `review/independent-runtime`.

### Private wrong-return contrast

[Fault config](../nearest-caller-fault.config.mjs) transforms exactly one source fragment in the real `triggered-reaction-spell-procedures.ts` damage-question return, only after accepted LR for A/B. It records a synchronous source HIT before prematurely resolving instead of asking for B’s damage. Production files and the frozen probe remain unchanged. Parsing the transform was a preflight, not fault credit.

Two separate filtered invocations prevent the cumulative HIT file from contaminating the control. Accepted LR records exactly one actual HIT, passes the A7/B16 equality assertion and then fails the intended missing-question assertion at probe line 296: `expected undefined to be holes`. The positive HIT assertion precedes HP and question checks. The first six full raw request/result rows equal clean execution; the seventh is the same LR request and the first divergent result. Clean has B’s rolledDice frontier; the fault has none. Both also retain equal observed resources: expended-slot counter 0, B Reaction spent, A Reaction available, LR 2. Equal HP and equal resource counters alone would miss this return error.

Declined LR passes with zero hits. Its nine raw requests/results and final state equal the clean declined history. The target’s exit 1 is expected fault detection; the control exits 0. This is one planted bug and one untargeted control, not a newly found production bug. Original 1,829-file source closures and 210 local links match in both invocations.

Fault author commit `0de9ed644f368c22ef7bf128190146522fb3b3f6`, integrated as `239f98241f`. Receipts: `/tmp/lean-program30/wave13/fault/result.md`, `audit.json`, `source-audit.json` and the two case directories. Target HIT SHA-256: `0cf499be1210265f25cfd61db503480305c95d834b89069a68d4c860b3b4fb24`. The independent code reviewer audited the complete pair without rerunning it.

## Independent verdicts

The nonauthor rule reviewer independently kernel-checked the final proof, then reviewed the frozen runtime/fault facts and limits without another execution. The nonauthor code reviewer checked provenance and raw histories, independently replayed one clean case, and audited the reached fault/control. Both report PASS with no findings. Receipts: `/tmp/lean-program30/wave13/review/rules-v2.md`, `code-final.md`, `code-final.json` and `code-fault-audit.json`.

Prove It Works led to checking actual public steps and a reached source fault rather than crediting a pre-injection failure. Explain the Number kept two histories, one replay, refusals and admission failures separate. Separate Before Serializing Shared State kept authors in distinct worktrees with disjoint files and normal shared resource admission.

## Reproduce the bounded checks

Run from the repository root with workspace dependencies and the project Lean toolchain. Use the normal resource owner and broad guard for each heavy command. The proof script uses existing Lake imports or an explicitly supplied, content-matched read-only `LEAN_PATH`.

```sh
. scripts/resource-lock-owner.sh
DND_VERIFICATION_NEED_GIB=15 with_resource_lock_owner scripts/with-resource-lock.sh broad bash formal/lean-battle-core/oracle/check-nearest-caller.sh
DND_VERIFICATION_NEED_GIB=15 with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsc --project formal/lean-battle-core/oracle/nearest-caller.tsconfig.json --noEmit --singleThreaded
START_TURN_REVISION=a618e16173b89d897850aae01fe11e53ed8f5f0d START_TURN_EVIDENCE=/tmp/nearest-caller-clean DND_VERIFICATION_NEED_GIB=15 with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec vitest run --config formal/lean-battle-core/oracle/nearest-caller.config.mjs
```

The pinned recorder rejects changed production bytes and foreign workspace source imports. Set a new evidence directory for every invocation; receipts must not be reused as another execution. For the planted fault, run the same Vitest command twice with `nearest-caller-fault.config.mjs` and `--testNamePattern legendary-return` or `--testNamePattern declined-lr-control`. Give each invocation its own `START_TURN_EVIDENCE`, `NEAREST_CALLER_FAULT_HIT_FILE` and `NEAREST_CALLER_FAULT_PATCH_RECEIPT` paths; create their parent directories first. Expected exits are 1 and 0 respectively, with HIT counts 1 and 0. Exact executed commands remain in `/tmp/lean-program30/wave13/fault/run-pair.sh`.

## Limits and next decision

Authored scope is formal verification only. No production repair, new MCP readiness, completed battle or universal scheduler claim. No production bug established by the admission diagnostic.

Existing `packages/battle-runtime/src/hellish-rebuke.mbt.test.ts` remains unchanged. Its `battle-runtime-hellish-rebuke.mbt.qnt` owner observes atomic Rebuke damage/resources rather than this intermediate caller. No Quint MBT executed this wave; Lean and runtime observations supplement that bridge.

For law 14 reuse the Ready payment ledger. Pursue only an uncovered accepted cost after nested resumption, distinguish owner or slot level while holding total fixed, and compare where each implementation commits payment. Do not enlarge this caller corpus or infer duplicate payment from different intermediate debit timing.
