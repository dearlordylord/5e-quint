# A casting needs one owner for its lasting setup

The native Moonbeam defect remains explicit. Its per-target body recreates the beam after Concentration ends. This campaign establishes the small authoring obstruction before adding an action phase. It does not repair the model or prove that its ended source stays ended.

The base is `d0264c49e0aac573ed4b3444e46df9b5aae86d87`, the accepted Wave20 source. All changes stay in the Lean laboratory. Production, Quint, Surface content and workflows are unchanged.

## Initial consequences and later triggers

[Moonbeam](../../../../.references/srd-5.2.1/spells.md#moonbeam) says, "When the Cylinder appears, each creature in it makes a Constitution saving throw." Its initial appearance commits a save and immediate consequence for each initial occupant. The [Concentration rule](../../../../.references/srd-5.2.1/rules-glossary.md#concentration) says, "If the effect's creator loses Concentration, the effect ends."

Recorded [A190](../../../../docs/assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points) keeps the immediate work of a spell already cast while its lasting effect ends. This supplies the project's timing ruling where the SRD does not schedule a Reaction between initial recipients. The second initial save remains owed. A new entry or turn-end save instead requires the area to exist at that later event. Requiring a live beam before the second initial save would erase owed work. Recreating the beam to retain that work would restore an effect that ended.

The paid failed-save response is the same visibly synthetic mechanic used in [Wave20](2026-12-31-wave20-begun-work.md). It is supported authoring data, not an SRD feature. Movement, Counterspell and later new choices remain separate.

## Existing phases and the obstruction

`ActionSpec` has shared packets and a body that runs for every target. `launch` pays the upfront cost and clears old Concentration before casting responses. `perform` pays the successful slot cost and calls `actionFrames`. Announcements precede the shared roll but are generated separately for each distinct target. Answering a volley copies the complete body and rolled pool into all target contexts.

[CastSetupLaw](../CastSetupLaw.lean) checks these actual structural relationships. It derives the paid shared frontier, announcement ordering and copied source-effect instruction. It also checks that an absence guard cannot distinguish "not created yet" from "created and ended". These statements concern this record and particular candidate encodings. They do not prove every arbitrary composition of existing rules impossible.

| Shape                               | Consequence                                                         |
| ----------------------------------- | ------------------------------------------------------------------- |
| Delete source creation              | The intact cast never creates its beam.                             |
| Gate initial saves on a live beam   | Later initial occupants lose already-owed consequences.             |
| Apply the beam whenever absent      | Absence also holds after Concentration ends.                        |
| Use a turn marker                   | Turn lifetime is not casting lifetime.                              |
| Create from a `casts` response      | This precedes successful slot payment and Counterspell resolution.  |
| Create from an `announced` response | Announcements are per distinct target and expose response ordering. |
| Add a post-payment setup list       | This introduces a phase contract requiring a supervisor decision.   |

The announcement alternative is a real pre-volley location. It is not a direct once-per-cast owner. Moving Concentration installation into an unconditional forced response repeats both its required Concentration cleanup and installation. Source-effect absence reopens after loss. No marker workaround, identity dispatch, new field or interpreter branch is added.

The smallest proposed extension is an authored setup list run once after successful payment and before announcements and shared damage. Existing instructions and procedure frames could execute it, but its placement still changes the contract. Wave21 requires a decision before that implementation. Whether setup can suspend, which context it receives and how it handles cancellation and empty casts remain open.

## Reached evidence and controls

The four [Wave20 public histories](../BegunWorkExamples.lean) retain their original checked assertions. The accepted base pins the before state. After source loss, the one-target and two-target paths both have no beam before B takes damage. The accepted empty-dice landing delivers the existing Radiant pool 12, leaving B at 28 HP. It is not another damage roll. The one-target beam stays absent. The two-target body restores it before C's initial save, while C is still at 40 HP. C then takes the same pool, reaching 28 HP. A later turn exposes another save from the restored beam. Costs and target marks remain checked by owner.

The bug assertions are not converted into success assertions because no repair was made. New bounded controls establish that the native empty cast creates a beam and pays its Action and second-level slot without a damage question or target marks. The paid intact control, for one and two initial targets, completes a later successful save and a new 2d10 group total 12. Half damage changes B from 28 to 22 HP and advances to the next actor. The genuinely ended one-target area rejects an unsolicited later save.

[CastSetupControl](../CastSetupControl.lean) adds one independent Fireball contrast. A beam is already present in the checked initial model state. This does not replay its earlier casting or qualify character creation. Both configured profiles and their RuleSets satisfy the model's stated well-formedness and readiness checks. The caster has the required feature and third-level resources; no class-level legality claim is made.

Two Fireball recipients share one pool. A paid response ends the caster's preexisting beam. Its matched control spends the same Reaction, first-level slot and marks to end only the responder's empty Concentration. Both branches finish both failed-save consequences at HP 28. The ended beam stays ended and the control beam remains. All six public inputs per branch return `.ok`, and complete `run` equalities exclude hidden selector fallback. These are two bounded cast histories, not completed battles or universal area coverage.

## Adjacent authoring and bridge limits

The handwritten source audit finds Moonbeam as the caster-side lasting application combined with a multi-target body. Bane has a different exposure: a save followed by a lasting target-side effect. That source inspection predicts a lifetime question after a response ends Concentration. It is not a newly executed Bane counterexample, and hoisting caster setup would not settle it.

The translator's `family_ongoing_effect.py` reads `initialPhase` and prepends an anchored source application to the action body. This is a source-level representation risk. No generated output or product defect is established by it. Editing generated output alone would leave the authoring owner unchanged.

The [Quint casting slice](../../../../packages/battle-runtime/battle-runtime-moonbeam-cast.qnt) creates the zone once at casting. The [movable-zone slice](../../../../packages/battle-runtime/battle-runtime-moonbeam-movable-zone.qnt) excludes initial appearance, move and entry saves, and off-turn Concentration loss. Its real production MBT bridge remains intact. This interrupted initial native cast is outside that slice. No Quint, MBT, TypeScript or MCP execution is claimed here. Cloudkill remains the separate known [#1333](https://github.com/dearlordylord/5e-quint/issues/1333) finding from Wave20. Its unchanged evidence is not rerun or posted again.

## Reproduce and interpret the checks

Use the repository's pinned Lean toolchain. For a fresh checkout, build the prerequisite imports from the repository root under the normal resource guard.

```sh
. scripts/resource-lock-owner.sh
export DND_VERIFICATION_NEED_GIB=15
with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c 'cd formal/lean-battle-core && lake build +Dnd.Laws:olean +Dnd.Features.Basic:olean +Dnd.Features.Moonbeam:olean +Dnd.Features.Fireball:olean'
```

The focused wrapper rebuilds the three native feature modules privately, then checks the retained law, historical and extended examples, structural law and unaffected control. From the repository root, with those prerequisites available:

```sh
. scripts/resource-lock-owner.sh
export DND_VERIFICATION_NEED_GIB=15
with_resource_lock_owner scripts/with-resource-lock.sh broad bash formal/lean-battle-core/oracle/check-cast-setup.sh
```

A qualified read-only library can instead be supplied through `LEAN_PATH`. The wrapper puts its freshly built private modules first. It uses ordinary `lean -j1 -DwarningAsError=true` and removes private artifacts on exit. No Dnd source dependency changes. Unchanged prerequisite sources, artifacts and toolchain still require qualification. This is a focused build, not a full cold library rebuild.

The independent ordinary-kernel run passes at frozen source `4a6bda71132c01dfd3b4185027fbeeafdccc03a0`, exit 0. Its complete command and log are `/tmp/lean-program30/wave21/review/kernel2-command.sh` and `kernel2.log`. The wrapper rebuilds three native roots and checks four oracle modules. Those compilation counts describe the check, not game-rule coverage. Selected axiom prints contain only `propext`, `Classical.choice` and `Quot.sound`. The Fireball control is kernel-checked without a separate axiom-print run.

The first independent wrapper run failed at the Basic import because its partial private `Dnd` directory hid the qualified package. It reached no oracle check. `kernel1.log` and `kernel1.exit` preserve that failure. The correction supplies the complete package through immutable artifact links and unlinks replacement module sidecars before compiling, so outputs cannot write through those links. This source change justified one retry. Imported sources, artifacts and toolchain qualify before and after; the entire supplied library tree also remains byte-identical. No Dnd source changes or shared-cache writes occurred.

`/tmp/lean-program30/wave21/review/final-review.md` and `final-freeze.json` bind the independently checked source and evidence. Author proof-construction and draft parse diagnostics remain in `/tmp/lean-program30/wave21/repair/` and `/tmp/lean-program30/wave21/risk/`. They were corrected without weaker assertions or higher limits. The report, roadmap and execution-law entries describe a decision awaiting a new phase contract, not an implemented repair. No full gate, scenario suite, oracle comparison, fuzzing or product check was run.

## Next decision

Authorize a narrowly specified once-per-cast setup phase before repairing native and translated owners. Decide permitted suspension, context, ordering with announcements, empty casts and cancellation. Separately decide how later target-side lasting applications avoid recreating Concentration after loss. Preserve initial damage while addressing that lifetime question. More ordinary area variants would not settle either contract.

Prove It Works keeps the reached bug and unaffected control explicit. Separate Before Serializing Shared State gives each author its own tree. Explain the Number prevents theorem, history and import counts from becoming coverage claims. Independent review is within the requested Sol family.
