# An unseen defensive Reaction and the pending attack

Goal: connect effective AC after an authored defensive Reaction to actual pending ordinary attack execution, without Shield identity or interpreter changes. Tested base is `3aed203daf12955b85b877e07b3ee57983db911e`.

Four public synthetic paths reach the predicted next work without Shield in the ruleset. The scoped law and examples pass an independent ordinary kernel check. A weaker same-spell casting refutes unconditional addition. This is Lean evidence, not a production change or TypeScript portability result.

## Scoped composition law

[ReactiveArmorLaw.lean](../ReactiveArmorLaw.lean) proves three statements in existing semantics. `retained_hit_guard` derives the current hit guard from a retained ordinary weapon roll and effective AC including cover and aura. `basic_damage_frontier` proves the actual Basic tail stops at damage dice exactly when that threshold is met. Below it, automatic execution consumes the tail without changing state or retained context. `fresh_effect_damage_frontier` composes this result with existing `ac_gainEffect`.

The law assumes current source/target lookups, a target that is not dead, a retained weapon roll with natural face neither 1 nor 20, neither forced hit nor stray miss, and no Potent Cantrip miss-damage fallback. Critical promotion/protection preserve the hit guard and are handled. This is a law about the hit guard and next work, not a fixed damage amount.

The fresh-effect corollary starts from the already paid creature. It requires freshness, no new condition immunities, unchanged passive selection and existing benefits, plain armor, and no new armor base or floor. It explicitly requires the current target to be that creature with the effect applied. It does not prove arbitrary Reactions preserve the attack or that payment preserves unpaid AC. Resource-sensitive passives can change AC during payment. Separate public witnesses establish this synthetic path's preservation and reachability.

The law author's ordinary guarded -j1/warningAsError check passes. Three axiom reports contain only propext, Classical.choice and Quot.sound. Existing ac_gainEffect and contribution_weaker already own the arithmetic and suppression; no interpreter change or duplicate Shield threshold theorem was added.

## Frozen independent expectation

Prediction was frozen before final comparisons. `/tmp/lean-program30/wave17/prediction/result.md` SHA256 is `4a8f9efbe0001d9d71afa0dbfcab49293c2ce54411ddfb953890fc725e2dae86`; root `prediction.json` is `8d92c7bf063d0847a3fd0903ec4c6f15d72986101648af63ad91cccd9c6aba40`. The separate assumption addendum is `5378e3feb4e4d499ed16f01b40c01f5c6f1b234857262f93989455e2db662e93`. The following sections retain independent rule expectations and source audit, not new execution claims.

## Independent rule expectations

`.references/srd-5.2.1/playing-the-game.md:340` states: "An attack roll hits if the roll equals or exceeds the target's Armor Class."

`.references/srd-5.2.1/playing-the-game.md:1027` states: "On a hit, you roll damage unless the particular attack has rules that specify otherwise."

`.references/srd-5.2.1/playing-the-game.md:695` states: "When you take a Reaction, you can't take another one until the start of your next turn."

`.references/srd-5.2.1/playing-the-game.md:697` states: "In terms of timing, a Reaction takes place immediately after its trigger unless the Reaction's description says otherwise."

The SRD does not identify this synthetic Reaction. The authored test must explicitly give its bonus applicability to the triggering attack. General Reaction timing alone does not establish that applicability. Natural 20 and natural 1 override AC at `playing-the-game.md:391` and `:393`.

For the negative control, `.references/srd-5.2.1/spells.md:254` states: "the effects of the same spell cast multiple times don't combine." It continues: "Instead, the most potent effect—such as the highest bonus—from those castings applies while their durations overlap."

The independent prediction illustrated stronger +4 and weaker +3 at total 15. The checked witness uses stronger +3 and weaker +1 at total 13. Both distinguish lawful suppression from unconditional addition. This declared same-spell relationship does not generalize to unrelated AC features.

## Quint and TypeScript overlap

`packages/shared-algebras/proofs/rule-core/triggered-armor-defense.qnt:5` fixes a +5 bonus. Its `:8` through `:17` model trigger, target, Reaction, and spell slot eligibility. It is existing Shield-shaped rule evidence, not a universal +n synthetic Reaction theorem.

`packages/battle-runtime/battle-runtime-shield-reaction-decision.qnt:30` through `:67` model decline, resource admission, Reaction spend, Shield application, and closing the offer. `packages/battle-runtime/battle-runtime-direct-shield-reaction-resolution.qnt:43` through `:80` model take and decline resumption for supported direct spell attack frames. The weapon-specific owner is `packages/battle-runtime/battle-runtime-weapon-shield-reaction-resolution.qnt` and is part of the same covered obligation.

`packages/shared-algebras/proofs/rule-core/armor-class-collector-core.qnt:34` through `:61` models bases, bonus and penalty addition, floors, and cover. Its explicit scope is composition of numerical AC parts, not admission of every authored Reaction. `plans/rules-kernel-coverage/matrix.json:7818` through `:7847` identifies the actual TypeScript parity witness as `packages/battle-runtime/src/battle-runtime-armor-class-collector.test.ts`, a contract test. It does not list an MBT driver for this collector obligation.

The real MBT driver `packages/battle-runtime/src/rule-core-reactions.mbt.test.ts:8` through `:16`, `:48` through `:67`, and `:175` through `:181` calls production battle functions. Its driver action schema at `:118` through `:132` explores Opportunity Attack, readied movement, and Concentration cases. Despite a Shield profile annotation, that action schema does not exercise synthetic AC Reaction resumption.

`packages/battle-runtime/src/reaction-spell-route.mbt.test.ts:66` through `:81` runs the reaction payload route Quint owner for one step. Its `:121` through `:139` obtains the route through the production public reducer using the named Shield spell, and `:142` through `:175` selects that concrete route. That checks route correspondence for the selected case. It does not establish a general unseen Reaction law or broad stateful exploration.

No Quint or TypeScript test was run for this receipt. Source ownership describes what the existing checks compare, not a new passing result. The proposed Lean law and examples add evidence about this Lean implementation. They do not demonstrate TypeScript portability and do not replace the Quint-to-production bridge.

## Checked public execution

[SyntheticDefense.lean](../SyntheticDefense.lean) contains the checked rule data and public witnesses.

Each `advance` use has a successful public `step` equality. Three `run` theorems reach the accepted or declined Reaction prefix. The weaker-duplicate `run` theorem reaches its completed damage. Ruleset well-formedness and both initial ready states are proved. The observed histories use source 0, target 1, a printed +3 attack bonus, a 1d6 weapon with +2 flat damage, and ordinary faces 9 or 10. Both combatants begin alive at HP 40 and AC 10.

| Full public inputs                                                               | Reached next decision and payment                                                                                                                                                                                                                                    | Final observed HP |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `use 1 [1] {}`, `d20 9`, `react 901`                                             | Effective AC 13. Retained total 12 becomes a miss. Empty procedure stack, no damage question. Reaction 0 and slots 1 from initial 2.                                                                                                                                 | 40                |
| `use 1 [1] {}`, `d20 10`, `react 901`, `dice [3]`                                | Effective AC 13. Retained total 13 hits. The actual next question is one d6. Reaction 0 and slots 1.                                                                                                                                                                 | 35                |
| `use 1 [1] {}`, `d20 9`, `decline`, `dice [3]`                                   | AC 10. Retained total 12 hits. The actual next question is one d6. Reaction 1 and slots 2.                                                                                                                                                                           | 35                |
| `use 901 [] {}`, `endTurn {}`, `use 1 [1] {}`, `d20 10`, `react 902`, `dice [3]` | Public prime action creates +3 before the attacker turn. The weaker +1 casting is offered, accepted and paid. Both effect IDs remain, but only +3 counts. AC remains 13 and total 13 asks for one d6. Initial slots 3 become 2 after prime and 1 after the Reaction. | 35                |

`use` and `endTurn` above are public `Input.command` values. `react`, `decline`, `d20`, and `dice` are public `Input` constructors. The accepted attack record and exact offered and resumed stacks retain source, target, selected weapon, face, bonus, and neutral facts. A supplied damage answer after the total-12 miss is separately proved refused. The legal damage input 3 plus flat 2 causes the five-HP decrease. These are four bounded attack histories. They are not complete battles or MCP plays.

## Nonstacking counterexample

The +1 effect has a distinct effect ID but `sameAs := some effect.id`. It is declared to be a weaker casting of the same visibly synthetic spell. Both effects are nonstacking and per-source. The stronger casting's potency is 3 and the weaker casting's potency is 1. The weaker Reaction is legally accepted and charged although its numerical contribution is suppressed.

The checked `weaker_is_suppressed` result shows that both effects remain present, only ID 901 counts, and AC after the weaker casting equals AC before it. That AC differs from prior AC plus the weaker printed +1. `weaker_is_not_fresh` proves that the fresh-effect premise fails because the name is already present. The reached pending attack at total 13 hits and damages. The false additive calculation would use AC 14 and miss. This falsifies unconditional addition while preserving the public Reaction and continuation path.

This control concerns same-spell castings under the declared synthetic relationship. It does not generalize the SRD's Combining Spell Effects rule to unrelated mundane features. The existing `contribution_weaker` theorem already proves the suppression arithmetic. The new witness reaches that behavior through actual public execution.

## Verification and reached fault

`check.sh` runs ordinary Lean under the project resource owner and broad lock with `DND_VERIFICATION_NEED_GIB=15`, `-j1`, and `-DwarningAsError=true`. `lean-final.exit` is 0. `lean-final.log` prints dependencies for nine selected declarations. Their union contains three standard Lean axioms, `propext`, `Classical.choice`, and `Quot.sound`. Those are dependency reports, not nine new axioms. The source has no `sorry`, new axiom, `native_decide`, or raised limit. The final guarded script exits 0. Staged whitespace and shell syntax checks pass.

One scratch negative control changes only the synthetic contribution from +3 to +2. Before any expected failure, its kernel-checked `planted_lower_bonus_reached` theorem proves that the actual public attack and accepted Reaction reach AC 12, a hit, and the one-d6 damage question. Its dependency print contains only the same three standard axioms. The preserved AC-13/miss assertion then fails with `Tactic decide proved ... is false`. The preserved damage-refusal equality fails too, because the mutated path now accepts damage. `lower-bonus-fault.exit` is 1 as expected. `guard-final.log` records the successful classification of that reached fault. Exact marker, source bytes, failed assertions, and hashes remain in `lower-bonus-fault.lean`, `lower-bonus-fault.log`, `fault-marker.md`, and `freeze.json`. This is one controlled mutation, not a production defect or independent reviewer result.

`cache-before.json` and `cache-after.json` are byte-identical. They compare current and cached Dnd source, toolchain, and Lake configuration bytes against the prior qualified cache manifest. They also pin the reused olean bytes. No shared cache writes occurred. This qualifies the read-only cache reuse; it does not claim a fresh full native rebuild. Lean is 4.37.1, commit `6be762c4573d467cf3159beda61a8e74cc269a36`; Lake is `5.0.0-src+6be762c`.

The first exploration log retains authored setup errors. Multiline record syntax, a self-target action submitted with a nonempty target list, and initial ID 190017 prevented the initial fixture from checking. That ID exceeded the existing evaluator shift threshold 65536 during admission proof evaluation. IDs 901 and 902 fix the setup without changing any interpreter limit. Two large conjunctions needed separate `decide` subproofs for typeclass synthesis. These are fixture and proof setup corrections, not observed production defects. `lean-run1.log` and `lean-run2.log` are failed diagnostics and receive no passing credit. `lean-run3.log` and the final run pass.

## Independent review and limits

The nonauthor ordinary kernel wrapper passes at integration `c0c955ccf48bba225b1c5fb6707a5a14a966bf3b`. All twelve selected axiom reports contain only propext, Classical.choice and Quot.sound. Frozen source and readonly cache bytes match before and after. The reviewer found no necessary code or RAW issue. The scratch fault was source/log reviewed, not independently rerun. The independent kernel verdict is `/tmp/lean-program30/wave17/review/kernel-verdict.md`.

The general law is conditional on the post-Reaction target and retained context. The self-contained example does not import that new law. Its public witnesses separately establish eligibility, payment and preservation for this synthetic spell. Neither artifact proves arbitrary Reaction preservation, spell-attack behavior, later unrelated damage responses or universal termination. Concrete paths have neutral spatial facts and no cover/aura, damage reduction or additional responses. Decline at total 13 remains predicted, not checked.

These are four Lean attack paths, zero completed battles. No TypeScript, Quint MBT, MCP play, porting campaign, large adapter or broad inventory was run. No confirmed production defect or issue follows. Production and existing MBT bridges are unchanged. Navigation, ROADMAP and repository instructions remain owned by DOCS31.

## Frozen artifacts and rerun

Law author commit `a203f2d725365bfb4b1a3e33db99e5644db60ae8`, source SHA256 `729c76e2b529e2faa5ad4ad8461170ed522148968867df8e75e3e162563557f0`. Example author commit `ffce74d653ba989ed0267c5af1010ff3938f1e51`, source SHA256 `4cbe9f9599ef6a75ee3d4dc6455b6e378836ca589fb212459c78df5fb555a1b9`. Combined check script SHA256 `80ef53be79f1dcd8d4cb30cbfe561b335bebcda6c1e850c8f8be64e6d41bc0ed`.

Exact commands, source/cache qualification, compiler logs, fault reach and freezes are under `/tmp/lean-program30/wave17/{law,example,review}`. Helper and log paths in the preceding author receipt are relative to `example`, not additional committed product files.

From repository root with project toolchain and required imports built:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash formal/lean-battle-core/oracle/check-reactive-armor.sh
```

The script uses ordinary Lean, one job and warnings as errors. Normally it uses `lake env lean`. A readonly cache may be supplied through `LEAN_PATH` only after source, toolchain and Lake inputs are byte-qualified. Exact commands and qualifications are retained in receipts. Expect exit zero and standard-only axiom reports. `example/check.sh` and `example/result.md` record the reached scratch fault and expected nonzero compiler result. No interpreter extension or higher limit is needed.

## Next decision

An author can express this unseen defensive spell with supported data, and the existing Lean ordinary attack uses effective AC. The new general composition is the pending damage frontier. Retain roll/facts and the guarded tail, evaluate after payment/effect application, and respect suppression. Unconditional printed-bonus addition is false.

Use that frontier as a precise contract if BEDR chooses a new execution mechanism. A transfer claim needs its own real production witness and owning Quint comparison, including suppressed effects. More arithmetic variants offer poor returns. No interpreter extension is justified by this result.

Prove It Works required public step/run witnesses, actual next damage questions and the reached lower-bonus fault. Explain the Number separates model paths from completed battles and TypeScript results. Separate Before Serializing Shared State kept author and reviewer work in disjoint work areas.
