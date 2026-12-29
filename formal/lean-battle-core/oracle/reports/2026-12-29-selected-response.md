# Selected-response target validation

The bounded formal change in `81f6e0d18107df6133f0ea292936f0ea7c12346d` passes its proof and actual-engine qualification. It was integrated as `dbecb37f3d864822ce392af11fc214747ba56494`. This report covers the standalone qualification; it makes no claim about the later combined replay or the separate Rebuke facts change. [The JSON receipt](2026-12-29-selected-response.json) preserves source hashes, every control result, exact commands and raw evidence hashes.

Horde Breaker after a hit or a miss, and Cleave after a hit, now use one model-owned submitted-target contract. An offer appears before target facts and can be declined without them. When used, the model checks every distinct submitted ID before roster filtering or maximum truncation: nonempty selection, maximum count, known roster identity, permitted living-or-dying state, and exclusion of the reactor and original target. Existing requirements and contradictory range facts also apply. The successful volley receives exactly the checked asserted list. Invalid choices reject before payment; the pending offer, budgets, marks and full native state remain unchanged, and a valid retry works.

| Check | Count | What it establishes |
|---|---:|---|
| Truthful TS/native histories | 6 | Use and decline agree for Horde hit, Horde miss and Cleave; each returns to command |
| Native refusal/recovery controls | 21 | Empty, original, self, overfull, wrong/missing fact, contradictory range and actually killed targets refuse without state/payment changes |
| Prior-native bad acceptances | 12 | The immutable old model reaches and accepts empty, original, overfull or dead selections; the controls detect the old defect |
| Direct model controls | 6 | Unknown ID 99 or actually dead ID 3 rejects with `wrongTargets`; valid retry succeeds without relying on parser refusal |
| Input hashes | 29 | Identical before/after, including model, translators, adapters, generated inputs and all three executables |
| Normal build targets | 2,456 | `lake build Dnd oracle-lean` passes with the full proof imports |
| Kernel examples / translator tests | 11 / 4 | Generic rejection behavior and the two mapper boundaries pass separately |

These are overlapping short histories and controls, not completed battles. Successful use damages only the selected bear: Horde deals 4 secondary damage; Cleave deals 5 secondary damage versus 8 primary damage, preserving its negative-only ability-modifier rule. Dead-target controls first kill a creature through actual attacks. The full native-state inspector verifies all 21 refusals and recoveries beyond public observations.

One checked selector is shared by `Need.reject` and response construction. New exact-list, bounds, refusal and no-actionable-invalid-response laws accompany it. Existing `Library.react_asks`, `answer_accepted`, `Need.exists_answer`, `step_ok_iff`, fuel and safety theorem statements remain unchanged. No theorem hypotheses were weakened, proof imports skipped, axioms admitted, or game predicate added to the driver. Repeating, forced and compulsory declared selections are outside this contract's well-formed shape; absent declarations retain their previous behavior.

The SRD decides the target identity and Horde timing. `.references/srd-5.2.1/classes.md:6823` says: “Once on each of your turns when you make an attack with a weapon, you can make another attack with the same weapon against a different creature that is within 5 feet of the original target, that is within the weapon's range, and that you haven't attacked this turn.” `.references/srd-5.2.1/equipment.md:98` says: “If you hit a creature with a melee attack roll using this weapon, you can make a melee attack roll with the weapon against a second creature within 5 feet of the first that is also within your reach.” Geometry, reach/range and Horde's not-attacked-this-turn clause remain caller eligibility assertions. No attack-history ledger or inferred geometry was added; an asserted fact cannot override an identity the model knows is forbidden. `PORTING.md` records this boundary.

Production stayed frozen at `45e71b9e65b80655e34725479f20d581596dd6d5`, with Node `v24.22.3`. Actual SHA-256 values are TS bundle `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`, new native `b5014f5c3668566eb15786969ea154ccae32a29641ad3b8b4c22ee6c5d27b9f9`, and old native `5e1d1b111af442a6b9eb8570557344cd6f5a7b40eaacf2330abb28e80d58e566`. The runtime receipt names precommit base `46482baefaf1141c26cfa4c3f936bb870998ba22`; its exact owned file bytes match the committed unit.

The successful commands ran through the normal shared guard from the isolated worktree:

```sh
cd /tmp/lean1229/selected-response-worktree
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash /tmp/lean1229/selected-response/native.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash /tmp/lean1229/selected-response/snapshot.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash /tmp/lean1229/selected-response/qualify-3.sh
```

The JSON includes all three scripts verbatim, including frozen `DND_REPO`, `ORACLE_ENGINE`, both native paths and the permanent `oracle/fuzz/selected-response.test.mjs` invocation. Raw TS/native logs, cases, full-state and direct-model output are under `/tmp/lean1229/selected-response/run-3`; build and qualification logs are adjacent. Independent review at `/tmp/lean1229/independent-review/selected-response-final-review.md` recomputed all six comparisons and inspected all controls, state records and hashes without changing implementation or rerunning heavy jobs. Earlier run 1's final-HP assertion error and run 2's reserved-keyword helper compile failure are retained as diagnostics and receive no final execution credit.

The initial `port.py --check` failed on seven stale snapshots. Exact disposable baseline/candidate translator comparisons against frozen source showed zero snapshot text deltas; only the Horde/Cleave modules changed. The separate snapshot commit `8f2ffe002f051487f0d46949177ddd5243bbafa5` subsequently refreshed the audits and `checked.txt`. Its report `/tmp/lean1229/port-snapshots/report.md` and independent `/tmp/lean1229/independent-review/port-snapshots-review.md` establish unchanged hashes for all 1,021 frozen source files and all 755 semantic/control paths: 754 generated outputs plus unchanged `Support.lean`. A second ordinary generation reread the refreshed allocator and changed zero generated or snapshot bytes; post-check exits 0. Newly recorded Paladin Radiant Strikes and Resilient Sphere remain **BLOCKED**, with no new game support.

That audit is qualified, not an all-zero check claim: default `git diff HEAD^ --check` exits 2 with 139 faithful `census.tsv` warnings—138 empty third-cell separators and one 160-character generated sample ending after a separator. The other paths and the per-command non-EOL whitespace check pass. Exact raw warnings and independent reconstruction remain recorded; no global configuration or generator change hides them. This separate byte-equality audit does not establish a combined candidate replay result.

Completed battles, MCP plays, MBT runs and random campaigns counted here are all zero. The pool exclusion remains; no production, Quint, workflow or suppression behavior was changed, and no new production defect was established. Combined integration checks and their remaining differences are reported separately by the integration owner. These formal checks do not establish general feature readiness or replace Quint MBT and table play.
