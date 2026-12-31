# Begun damage and an ended lasting source

The native Lean two-target Moonbeam keeps damage already owed, but a later target recreates the lasting area after Concentration ends. The one-target contrast keeps the area ended. A scoped law proves the retained immediate work. The public counterexample rejects the broader claim that the remaining casting cannot restore its source. No interpreter repair is made.

The base is `9552ac7a078fe71b0c4ec04c8fa04b09add8587f`. All source changes are in the Lean laboratory. Production, Quint, Surface content, APIs and workflows are unchanged. Model and production findings below are separate.

## Rule and commitment boundary

[Concentration](../../../../.references/srd-5.2.1/rules-glossary.md#concentration) says, "If the effect's creator loses Concentration, the effect ends." [Moonbeam](../../../../.references/srd-5.2.1/spells.md#moonbeam) requires Concentration and gives each initial creature a save and immediate damage. The SRD does not expressly schedule a Reaction between the failed save and its result or between initial targets.

Recorded [A190](../../../../docs/assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points) keeps the immediate work of a spell already cast and ends its lasting Concentration effect. It also preserves the result of a failed standing-area save. This is the project's scoped ruling, not a universal rule that all work survives. Movement and Counterspell cancellation remain distinct. [A88](../../../../docs/assumptions/rolls-hits-and-reactions.md#a88-the-turns-creature-orders-the-uses-at-an-attacks-outcome-point-and-each-is-decided-when-its-turn-comes) and Wave 19 concern later new choices, not permission to undo this accepted casting.

The fixture uses the handwritten native [Moonbeam module](../../Dnd/Features/Moonbeam.lean), not generated-content or TypeScript parity. Its synthetic response 931 is a supported mundane failed-save response. It spends its owner's Reaction, first-level slot and mark931, including the full slot-use mark. The source-ending body ends the original caster's Concentration. The same-price control ends the responder's own Concentration instead. This response and timing are visibly synthetic authoring data, not an SRD spell.

## Scoped actual-semantics law

[BegunWorkLaw](../BegunWorkLaw.lean) derives a failed save and retained context from actual resolve. Its shared-save composition derives the pending land instruction, saved result and existing damage pool. Ending Concentration does not delete the source record or stack. With the source present and a nondead independent target, the retained damage or landing question remains actionable. The automatic Concentration-ending instruction composes with unwinding to that question. The area conjunction separately uses the existing zone_ends theorem to prohibit a fresh trigger from the ended area.

The shared-save theorem assumes distinct source and target and a target with no summon bond. More general participant lemmas explicitly require that the target does not leave with the lost effect. Direct dropConcentration lemmas do not require a living source. Automatic-instruction composition assumes the source is alive to identify lapse with that cleanup. Lost effects can change current defences and damage groups. No equal before/after damage amount or all-creature cost theorem is claimed.

The law stops at the pending immediate payload. It does not constrain arbitrary later instructions, which can install another effect. The public counterexample makes that limit consequential.

## Reached public model histories

The independent prediction was pinned before execution. It separated the legitimate A190 expectation from the source-based prediction that the next target would restore the beam. Public inputs use native cast 380, a shared damage group total 12, first target's failed save and paid source-ending response 931. All participants begin at HP 40.

After that response, the one-target and two-target paths both have the beam absent and first target still at HP 40. Their next question is land's empty-dice input. It confirms delivery of the existing shared pool, not a fresh damage roll. An exploratory assertion expected delivery too early and failed before this delimiter. That diagnostic is retained and does not qualify a behavior claim.

After the legal empty-dice input, the first target has HP 28. In the one-target path the beam remains absent. In the two-target path, the next native per-target body executes applyEffect beam again and asks the second target's save with the beam restored. The second target's already named initial work still goes on. The defect is restoring the lasting source, not retaining that immediate work. The same-price control keeps the beam throughout. Cast and nested response payments are checked by owner.

Both initial targets in the two-target path take the existing pool's damage, without paying another cast. The source stays alive at HP 40. Concrete law instances establish the retained failed result and Radiant pool 12. A later public end-turn contrast makes the recreated source consequential: the ended one-target area asks no new save, while the two-target area asks another save.

Four public histories vary one or two targets and source-ending or self-ending response. Individual transitions and concatenated histories pass author ordinary-kernel checking. They stop at the later save or next actor, not completed battles.

The independent ordinary-kernel wrapper run passes on the frozen source below. Its exit is zero. It uses the normal broad guard with 15 GiB declared outside the guard and `-j1 -DwarningAsError=true`. Only `propext`, `Classical.choice` and `Quot.sound` appear in the printed proof dependencies. Imported sources, artifacts and toolchain are byte-qualified before and after, with no shared-cache writes. No new axiom, admitted proof, native decider, limit raise or interpreter change is added.

This counterexample uses ordinary public model execution. It is not a private mutation, unsupported reconstructed stack, or production defect inferred from Lean. The model has no native Cloudkill route here. No interpreter features are added to imitate it.

## Production overlap and separate Cloudkill lead

Existing [act-source-after-reaction tests](../../../../packages/battle-runtime/src/act-source-after-reaction.test.ts) already cover standing-area failed saves after Concentration loss, removal of Web Restrained, retained immediate damage or Prone, the caster in its own ended Moonbeam, and accepted Ready release after its source ends. Other accepted-caster tests cover dropping or dying mid-spell. These were read for overlap. A new generic area or release corpus would add little.

The [Moonbeam Quint slice](../../../../packages/battle-runtime/battle-runtime-moonbeam-movable-zone.qnt) explicitly excludes initial, movement and entry saves and off-turn Concentration loss. Its MBT bridge remains present. Persistent-area arithmetic and lifecycle slices do not establish this interrupted two-target cast. No Quint or MBT run is claimed.

A190 separately records Cloudkill's start-of-caster-turn moving fog losing the rest of a save when a Reaction ends the spell. [Issue #1333](https://github.com/dearlordylord/5e-quint/issues/1333) already owns this limitation. The current test is byte-identical to the historical fixture, but its runtime consumers changed. A bounded pinned production investigation checks an isolated single-cloud case against the same Ready hit with Concentration preserved. It is independent of the model counterexample.

The current legal pair uses a Wizard at level 9 with proficiency bonus +4 caster and the same accepted Readied Ray dealing 4 in both paths. The owning package and the external fixture typechecks pass. The selected unchanged regression also passes because it explicitly expects cancellation; it is not proof that cancellation meets A190.

The preserved-Concentration control asks for the Cloudkill damage roll and deals 5, leaving the victim at HP 25 with the area present. The lost-Concentration case resolves without that roll, leaves the victim at HP 30 and removes the area. Ready release and the responder's spent Reaction remain in both. The paired defect probe exits 1 because the lost branch's expected HP 25 assertion fails. That failure confirms the recorded limitation rather than qualifying it as correct behavior.

The existing mixed-area regression uses a generic default Wizard at level 1 with a supplied level 5 slot. It is an implementation fixture, not the legal character evidence for this report. The external pair corrects that setup before casting and isolates a single cloud, so Flaming Sphere cannot confound the result. Its own strict TypeScript qualification is separate from the package typecheck. Earlier generic-profile and setup diagnostics remain.

This is a confirmed current instance of known production issue #1333, independently of the Lean finding. The existing issue's paired comment includes Sphere; its no-Sphere route declines rather than making the same comparison. The isolated legal pair adds evidence beyond a revision update. One verified [issue #1333 enrichment](https://github.com/dearlordylord/5e-quint/issues/1333#issuecomment-8263079000) records the isolated legal pair and failed expectation. No new issue was created.

The scenario assumes that the supported failed-save Ready circumstance is perceivable. These are configured battle profiles and direct resolver calls, not generated character sheets or MCP play. The caster retains the Ray's 4 damage at HP 36 and its expended fifth-level slot in both paths. Runtime provenance, strict fixture inputs and the ordinary failing assertion are pinned in the production receipt.

## Reproduce, limits and next decision

The frozen source head is `fc15c4f65a70fce163613468858522858fb057b9`. The final documentation commit preserves these bytes.

| File                   | SHA-256                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| BegunWorkLaw.lean      | `105da238d51efdbaf4b2c828dbbdab73da31e8398eb58d1f274a10d59ab610eb` |
| BegunWorkExamples.lean | `d96447daab006164f1074801e284bf9abcd28510957654cc58dc5191fb1a9fbe` |
| check-begun-work.sh    | `ee40c39a20c60e6664a7152f476de92357af7d9b0d3d72fb4d0a2a1e2edb0492` |

The wrapper compiles both new oracle modules into private temporary artifacts with ordinary `lean -j1 -DwarningAsError=true`. First build `+Dnd.Laws:olean`, `+Dnd.Features.Moonbeam:olean` and `+Dnd.Features.Basic:olean` with the pinned toolchain, or provide a byte-qualified read-only `LEAN_PATH`. This campaign reuses qualified imports, not a fresh full native build. Run from the repository root:

```sh
. scripts/resource-lock-owner.sh
DND_VERIFICATION_NEED_GIB=15 with_resource_lock_owner scripts/with-resource-lock.sh broad \
  bash -c 'cd formal/lean-battle-core && oracle/check-begun-work.sh'
```

Raw evidence is under `/tmp/lean-program30/wave20`. The independent pre-result expectation is in overlap/prediction-and-overlap.md and prediction-pin.json. Author law.md, result.md, frozen hashes and diagnostic logs remain in law and example. Production commands, strict probe types, failing/kept control results, source/import pins and verified issue action are in production. Independent kernel and final review are in review. The official programme checkpoint is `~/.local/state/robonanny/lean-research/receipts/20.md`.

No new axioms, proof escape, raised limits or source-cache writes are permitted. No MBT or MCP readiness is claimed. The mechanical TypeScript verification plan selects its workspace fallback for unowned formal paths; it is a plan, not a passing check. Focused ordinary Lean and the separate production checks answer their own questions.

The next decision should address cast-level setup versus remaining per-target work in the handwritten model, after checking related modules for the same concrete pattern. Do not replace the scheduler or grow an adapter merely to cover unsupported spells. The supervisor selects the next campaign. Product Cloudkill remains under its existing issue.

Prove It Works selected reached public states and an ordinary kernel rerun. Explain the Number separates model histories, repeated diagnostic checks and production histories. Separate Before Serializing Shared State selected independent author trees and private build artifacts.
