# Stable traversal: checked end-effect obligation

The scheduler remains unchanged. A new kernel-checked example shows that visiting a Stable participant's automatic end effects can change its body even when traversal finishes at the same living actor, turn and round as the old scheduler. Therefore the experimental traversal cannot replace `nextTurn` while preserving its existing `nextTurn_same` conclusion.

`StableTraversalResidual.lean` uses only existing interpreter definitions. Its selected Stable creature is bound to living ally 2. A well-formed forced `turnEnds` reaction lets that ally dismiss the creature. `endTurn`, `unwind`, then existing `nextTurn` finish at living slot 2; creature 0 is dead. The old initial `passTurn` also reaches slot 2 but leaves creature 0 dying. The source state and rule set are well formed, both teams initially have living participants, the end frames drain without an input, and the final state has an actual command frontier. `nextTurn_contract_obligation` proves the resulting `SameBody` incompatibility. This is a deliberately selected-slot witness, not a history reachable through the unchanged scheduler.

`actual_deathSave_eligibility` separately proves for every existing creature that the actual Death Save question is present exactly when its life is dying and it is not Stable. The oracle predicate is a specification view; production and the scheduler do not call a new procedure.

Run from the repository root, with the usual workspace resource guard:

```sh
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh formal/lean-battle-core/oracle/check-stable-traversal-residual.sh
```

The script generates current port inputs and runs ordinary Lean with warnings as errors. Lean `leanprover/lean4:v4.37.1` checks the generic eligibility theorem and concrete obligation with only `propext`, `Classical.choice`, and `Quot.sound`; the executable observation is `(2, 2, dying, dead)`. No native relink, production replay, full Lean gate, scenarios, or collection comparison is claimed for this proof-only addition. Existing `Dnd` sources and theorem statements are unchanged.

The meaningful implementation attempt is retained externally at `/tmp/lean-day29/wave3/proof/TraversalExperiment-v5.lean`, hash `1e4cf24fba989bc1debc656f595ffc1f0ec5edd5732f743547adaaa57733660f`; its guarded passing receipt is `experiment-5.log`. It is not integrated or a usable public scheduler. Its structural phase-budget driver checks consecutive quiet slots, an actual dying-save stop, explicit exhaustion, initial last-standing/all-quiet terminal cases, one end-duration decrement, and the same end-dismissal obstruction. Generic terminal-first and remaining-budget bounds are checked. Instrumented event lists count scheduled boundaries, not hidden callback occurrences. The budget bounds execution only; adequacy under arbitrary roster mutations and resumption through the public answer path are unproved. No terminal-after-end-effect history or exactly-once public resumption claim is made.

The surviving obligation is to compose quiet start/end effects and genuine turn progress in a relation that permits their body changes, while retaining the old one-slot theorem as stated and proving the new scheduler's readiness, frame/resource and turn/fuel results. Merely raising a traversal budget cannot establish that relation. The experimental driver is excluded from this commit because it has not met the implementation gate/scenario/input-matched-collection/review bar.

Historical controls remain the exact 18-input Stable/Heroism mismatch and five matched histories from `2026-12-29-stable-controls.md`; they were not rerun or counted as new behavior here. The engine remains the build from production `8158f86cc8788d4a13c3598961eedd832304cf08` (SHA `65a8e9eb93ebbea8f88319033e0ee3a96b636596620844ae055465c422f26c26`), and the published native SHA remains `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061`. Neither includes this oracle-only proof.

Attempt logs, the initially failed frontier proof and corrected final receipt, cache provenance, source hashes and independent rerun receipt are retained in `/tmp/lean-day29/wave3/proof/`. The validated Wave 2 cache is reused: `Dnd/Invariant.olean` SHA `6f991309e1d5f61cb5da5ada0ba2fd6cd31ccad51de0b220f65f7f0b9bc5876c`; `OracleRun.olean` SHA `70996647c18f13940b9290ce15ee34de70d18b770db66b12f6518de04bd8b41c`. Cache recovery details remain in the Wave 2 report; this is not a fresh full build.

Final source SHA `2f7b7a8e68f6dbf59dfd70650c81aa0a6f843508e94ca6d8f4cb9c86bdb96b42` and script SHA `8c3f0c79fcffad9062ca177208644764ce1b9b7b0eafe575dce619af4ad78de1` passed the guarded author run (`residual-final-2.log`) and independent rerun (`independent-evidence-residual-final.log`), both exit 0. The earlier final attempt failed because `AtHole` had no inferred `Decidable`; a following shell hash command initially masked its status. That claim was corrected, the failure receipt preserved, and the frontier proved explicitly before both final passing runs.
