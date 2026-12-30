# Checked Stable start obstruction and recovered dice source check

Goal: check the Stable quiet-slot obstruction in Lean and rerun the dice-parser source check that lacked `OracleRun.olean` in Wave 1.

The [new isolated contract](../StableTurnContract.lean) checks a concrete counterexample against the existing definitions. Its synthetic party creature is Stable, has 0 HP and three passed saves, and has a living ally and foe. The state and synthetic forced start rule both satisfy their existing well-formedness predicates. The battle is undecided.

For any selected Stable actor, the generic lemmas show that `saveDue` queues a Death Save, `need` asks no save, and `runAuto` skips that instruction without changing the state. With no recharge frames, `startFrames` drains to an empty stack. That state fails the existing `AtHole` condition because the actor is not alive.

The concrete theorem `quietSlot_counterexample` checks `starts.WF ∧ ∃ s, s.WF ∧ s.outcome? = none ∧ ¬ (unwind starts (startFrames starts s) s).AtHole starts`. A positive control, `direct_start_grant_ready`, checks that dispatching the synthetic forced start grant directly reaches an actual input question. The normal `startFrames` path omits it and retains the original creature. This proves the missing dispatch is meaningful within the model. It is not a production replay or a Heroism qualification.

The selected Stable slot is a deliberate premise for a future scheduler. The present scheduler excludes it. Checked observations print `(false, 1, false, 0, some 1)`: no current Initiative participation, one queued save frame, no actual save need, an empty drained stack, and the next Initiative search skipping to the living ally. A visited Stable slot therefore cannot be returned as already ready. A separate bounded traversal or explicit turn phases remain necessary.

No existing executable definition or theorem statement changed. In particular, this does not prove traversal termination, internal dispatch multiplicity, or the existing frame and fuel conclusions for a new scheduler. The three printed proof dependency lists contain only `propext`, `Classical.choice`, and `Quot.sound`; no `sorryAx` appears. The check uses normal Lean kernel proofs, without `native_decide`, admission, or unsafe code.

## Executed checks and provenance

The formal head was `dc9cce40888f3d3f8bc0b52fb84399249461cc22`, with Lean `leanprover/lean4:v4.37.1`. The final contract SHA-256 is `a331fd031b9ddc0a2e9715f369abd66ff3dbd2e60ab9bf20f19936a02d2e866d`.

Only retained cache `lib` and `ir` outputs were copied into the local worktree. Comparing 819 source inputs found two retained source differences, `MasteryCleave.lean` and `RangerHuntersPrey.lean`. The cache was not accepted as input-matched. Lake validated the copied traces and rebuilt invalidated dependencies for the specific target `+OracleRun:olean`. No source or trace was patched. No native executable was linked. The recovered `OracleRun.olean` SHA-256 is `70996647c18f13940b9290ce15ee34de70d18b770db66b12f6518de04bd8b41c`. The full source manifest remains external at `/tmp/lean-day29/wave2/proof/cache-inputs.json`.

The [portable check command](../check-stable-turn-contract.sh) generates the normal ignored inputs, checks that target, checks the new contract with warnings as errors, and runs the exact formerly failing `DiceInputs.test_group_partition_fixed_and_empty_contract` method. Its final guarded run exits 0. The entire seven-method dice suite also exits 0. These seven methods include the repaired source-parser check and six existing runtime/native methods. They are not seven new battles, a new native build, a broad workspace gate, Quint MBT, or MCP play.

The runtime methods use the retained published native `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061` and engine `65a8e9eb93ebbea8f88319033e0ee3a96b636596620844ae055465c422f26c26`. That engine was built at `8158f86cc8788d4a13c3598961eedd832304cf08`, not the later formal-only head. Production packages and SRD inputs have no diff between those revisions. The original missing-module failure remains in `/tmp/lean-day29/replay/dice-inputs.log`; this passing source check supersedes that infrastructure limitation only.

Run from the repository root after the usual toolchain and dependency setup:

```bash
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh formal/lean-battle-core/oracle/check-stable-turn-contract.sh
```

Full logs and hashes remain under `/tmp/lean-day29/wave2/proof/`. Key receipts are `oracle-olean-build.log`, `final-check.log`, `dice-all.log`, and `dice-all-raw.ndjson`. The failed intermediate proof attempts remain separate. Final source is frozen for independent review.
