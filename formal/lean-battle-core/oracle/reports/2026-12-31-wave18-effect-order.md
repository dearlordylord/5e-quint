# Effect order and whether damage is owed

Goal: give sufficient conditions for reordering two actual effect applications without changing whether an ordinary attack must ask for damage. Compare after both applications. Intermediate observations, revalidation and equality of complete pending messages are outside the general projection.

Base: `db10fc9e4df4ca58626897b517dcd03edcc3cee9`. The new law derives selection from applications and current AC from that selection. A legal synthetic pair links the law to public execution; dropping distinct selection names changes the first post-application question. The frozen executable artifacts pass independent ordinary-kernel review.

## General law

[EffectOrderLaw.lean](../EffectOrderLaw.lean) defines a structural `Independent` contract. Both effects must be fresh at the paid baseline, have different IDs/names, no dependencies or existing dependents, and add no condition immunities or armor bases/floors. New and old benefits have fixed requirements; passive eligibility is static and armor is plain. These are sufficient conditions, deliberately stronger than necessary.

`independent_selection` derives actual gainEffect lists, both newcomers counting and preservation of old selection. `independent_ac_orders` derives both effective ACs from the baseline and authored bonuses, including negative bonuses. Equal final AC is not a premise. `independent_damage_frontiers` composes this result with the actual retained Basic damage tail, deriving both Frame.need and runAuto results. It concludes equal question presence and remaining Basic instructions, while retaining each order's actual groups/state separately.

Execution premises keep the same retained weapon attack, context, cover facts and source creature. The target exists and is not dead. Natural1/20, forced hit/stray miss and Potent Cantrip fallback are excluded. A structural no-aura-suppliers condition derives zero aura AC. The law uses default gainEffect metadata own=false/levelnone and begins after payment. It does not prove arbitrary Reaction preservation, expiring effects, dynamic eligibility, scheduler behavior or complete group/provenance equality.

This is more than contribution addition commuting. Existing Modifiers.sameLead/contribution_perm/ac_perm and Rules.ac_gainEffect already own selection or arithmetic under their premises. The new value is deriving the application/selection conditions and carrying them to actual pending damage work.

## Independent expectation and rule boundary

Prediction was frozen before final comparison: `/tmp/lean-program30/wave18/prediction/pinned-expectation.md`, SHA256 `d3376fbb25f5a51be13cbd1c7e7866217038f27b49a42349a2778b0beb18a9c6`. Root selected-pair prediction SHA256 is `52122ea5fa1390043def893de2a385c6609405cda4ca2cff0210fd1e621637f6`.

Local SRD `.references/srd-5.2.1/spells.md:254` uses the most potent same-spell effect and the most recent on equal potency. Recency dependence is intended. A79 selects roll-modifier castings before skill matching. A81 ranks AC bonuses by signed amount, not absolute size. The original prediction mistakenly associated +/-3 AC with production A81; `prediction/source-overlap.md` preserves the source-based correction made before final qualification.

The synthetic equal-priority group below is legal declared Lean authoring data, not two SRD spell castings or a production AC tie. The final Reaction is mundane and slot-powered by its explicit synthetic price. General spell-combining rules do not imply all unrelated mundane effects compete; these authored effects explicitly share that selection group only in the counterexample.

## Production implication

At the same pinned production base, the guarded battle-runtime typecheck and two selected existing Guidance tests pass. Twenty-nine other tests are intentionally filtered out. The collector test exercises both skill orders; the real Hide resolver test observes its pending abilityCheck question omitting older Stealth Guidance suppressed by later Perception Guidance.

The helper inserts effects with `durationTicks: 600` from one source. It does not cast Guidance or qualify two overlapping concentrating casters. Both orders run at the collector; only the Perception-last order runs through Hide. This is real production observation with fixture insertion, not a complete legal public casting pair, attack run, MCP play or MBT result.

Selection before skill eligibility agrees with A79. Production AC uses numeric bonus itself as potency, so +3/-3 cannot reproduce the synthetic tie. Ordered D20 terms and source identities can also differ despite equal totals; this is a stronger observation than damage-question presence. No production defect is confirmed and no GitHub action is warranted.

Exact selected tests in `packages/battle-runtime/src/battle-runtime-d20-roll-modifier-terms.test.ts` are `the more recent Guidance applies, even to checks only the earlier one reaches` and `a Stealth check hole drops a Guidance a later Perception Guidance stops`. Commands, raw outputs, unchanged source/dependency pins and fixture limits are in `/tmp/lean-program30/wave18/production`.

## Quint overlap

The existing combining-spell-effects-core Quint owner already specifies most-potent/latest-tie selection and different-key addition. Its registered parity witness is a production contract test, not a direct paired-composition MBT driver. The D20 roll-modifier core independently specifies selection before eligibility. Adjacent real MBTs for roll modifiers, Concentration teardown and Slow remain intact; their inspected scopes do not establish this exact two-application/pending-damage pair. No Quint proof or MBT run was added.

## Public paths and consequences

Two visibly synthetic alternative Reactions are offered to the same defender on the same ordinary attack hit. Both are mundane and have a synthetic price of one Reaction and one first-level slot. Reaction 911 applies `raised` then `lowered`; Reaction 912 applies `lowered` then `raised`. Choosing 912 requires declining the earlier 911 offer. The checked exact offers establish that both histories respect the required decision order.

The effects change AC by +3 and -3. Their IDs are 911 and 912, each with declared potency 3. Both are per-source and nonstacking. Neither has conditions, dependent contribution requirements, armor base or floor, immunities, or auras. Both expire at the defender's next turn start. The two applications are automatic instructions within one selected Reaction body. No public answer occurs between them. This makes no promise about an intermediate observation or revalidation.

The attacker has a printed +3 attack bonus and a 1d6 weapon with +2 damage. Both creatures start at HP 40 and AC 10. Face 9 gives the retained ordinary total 12. Every history begins from the same `initial` State. Ruleset well-formedness and initial readiness are proved for both name settings. The rulesets contain Basic and the synthetic records, with no Shield record.

| Names     | Full legal public prefix                                  | Application order | Observation after both                                             | Same dice answer                                           |
| --------- | --------------------------------------------------------- | ----------------- | ------------------------------------------------------------------ | ---------------------------------------------------------- |
| Different | `command (use 1 [1] {})`, `d20 9`, `react 911`            | +3 then -3        | AC 10. Next question is one d6.                                    | `dice [3]` is accepted. HP becomes 35.                     |
| Different | `command (use 1 [1] {})`, `d20 9`, `decline`, `react 912` | -3 then +3        | AC 10. Next question is one d6.                                    | `dice [3]` is accepted. HP becomes 35.                     |
| Shared    | `command (use 1 [1] {})`, `d20 9`, `react 911`            | +3 then -3        | Latest -3 counts, AC 7. Next question is one d6.                   | `dice [3]` is accepted. HP becomes 35.                     |
| Shared    | `command (use 1 [1] {})`, `d20 9`, `decline`, `react 912` | -3 then +3        | Latest +3 counts, AC 13. The attack misses and its procedure ends. | `dice [3]` is refused as `unexpectedInput`. HP remains 40. |

Both effect IDs remain present in every path. Their application order and their selected membership are checked separately. Each accepted Reaction leaves Reaction budget 0 and one slot from initial two. Declining the first offer permits the second without paying for the first.

`forward_reached` and `reverse_reached` establish all four legal prefixes through public `run`; each underlying `advance` has a successful public `step` theorem. Separate public-step equalities establish all three accepted damage answers. The missed damage answer has an explicit error equality. These are four bounded model histories, not completed battles or MCP plays.

## General-law connection and counterexample

`paid` uses the shared `Creature.pay (forward false).price defender` procedure. `actual_targets` proves that each actual public target is exactly that paid creature with the two general-law `gainEffect` calls in its corresponding order. The effect instance metadata also matches: source and clock 1, `own=false`, level `none`.

`positive_premises` proves the full `EffectOrderLaw.Independent` record. `law_derives_actual_ac` uses `independent_ac_orders` and the exact public-target equalities to derive AC 10 for both actual histories. It does not assume equal final observations. The public next-question and HP witnesses are then checked against those actual histories.

Only `lowered.sameAs` changes between the positive and counterexample rulesets. `only_name_changes` proves that exact record update. `shared_name_breaks_one_premise` proves the general law's distinct-name condition no longer holds. Both initial effects remain fresh on the empty defender and keep different IDs. The new shared name makes equal declared potency select the newest effect. Effective AC is the first numeric difference after both applications. The actual next damage question differs, then the same dice answer changes HP only in the hit history. Stored-list inequality alone would not prove this result.

This tie is synthetic. A81 at `docs/assumptions/spells-items-weapons-and-classes.md:101` ranks AC bonuses by signed amount, so production would not tie +3 and -3 just because both have magnitude 3. The SRD's Combining Spell Effects passage at `.references/srd-5.2.1/spells.md:254` supplies strongest/newest selection but does not authorize this fixture's declared AC ranking. The slot-powered mundane Reaction is supported synthetic data, not an SRD feature or a production A81 tie. No production defect is claimed.

## Verification and rerun

Author checks and one independent guarded run of the integrated wrapper pass with ordinary Lean, one job and warnings as errors. The wrapper compiles the existing ReactiveArmorLaw plus the new law and examples in private oracle artifacts. Selected axiom reports contain only propext, Classical.choice and Quot.sound; only_name_changes uses none. No new axiom, sorry, native_decide, interpreter extension or raised proof limit is introduced. Qualified shared cache bytes remain unchanged.

The first spell-profile example is superseded because its level1 metadata did not literally match default gainEffect. The final supported mundane profile proves the exact target chains and Independent instance. Its first paid baseline omitted a slot-payment mark; replacing it with the shared Creature.pay procedure fixes the fixture. Failed import, proof and payment diagnostics remain separate from final passing source and logs.

From repository root with the project toolchain and required Dnd imports built:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash formal/lean-battle-core/oracle/check-effect-order.sh
```

The script uses private temporary oracle imports and removes only its own artifacts. A prebuilt readonly Dnd tree may be supplied through LEAN_PATH only after source, toolchain, Lake and imported module bytes are qualified; otherwise the script uses lake env. Exact author/reviewer commands and qualifications are under `/tmp/lean-program30/wave18/{law,example,review}`. No full native rebuild is claimed.

Existing production checks, from the pinned dependency-qualified production worktree:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime typecheck
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime exec vitest run src/battle-runtime-d20-roll-modifier-terms.test.ts -t 'the more recent Guidance applies, even to checks only the earlier one reaches|a Stealth check hole drops a Guidance a later Perception Guidance stops' --reporter=verbose
```

Raw tests/typecheck, exact test names, unchanged source and dependency pins are in `wave18/production`. The TypeScript package planner treats new Lean paths as unowned and selects a workspace fallback; it does not replace the focused proof lane or count as a passing test. No production source changed and no unrelated workspace sweep was run.

## Frozen artifacts

- Law author commit `2bce84f13bad6a3a1b2da5aa0df8fd422db7f24b`, source SHA256 `3c903137aa8c8d6aa9a31458906bccadba5517d28c9ce4126124883eddf1dfc1`.
- Final example author commit `526801bf0449e66815bcb201c79e1e66483be2c7`, source SHA256 `13c9c6fb2a1ad4a7b5ae4e3ac1072f82325b29af94f282264afe86e8a0cd83a5`.
- Combined script SHA256 `7267181ace1b53d296c4fef40c24a475d8a4f11ecfe372911d4451c2b71721fd`.

Independent executable integration is `02c9404fd022e89838b2f1c8559cdc7eb8b29d5e`. Frozen receipts and code/report verdicts are retained in `wave18/review`. No further source changes follow that qualification. Predictions and the source-based A81 correction are retained unchanged.

## Decision and next hypothesis

Two supported applications preserve whether damage is owed under the stated structural separation, stability and post-application observation conditions. This does not justify arbitrary action reordering, complete message equality or unchanged later eligibility. The synthetic shared-name counterexample changes the first damage question at equal HP/payment; real Guidance separately shows intended skill-modifier dependence. Neither is a new production defect. No GitHub issue is filed.

These are four Lean paths and two selected existing production tests, with zero completed battles. No production fix, Quint/MBT execution, MCP play, public overlapping-cast pair, porting campaign or larger adapter is claimed. The executable laboratory and existing MBT bridges remain intact.

Next test revalidation of a later choice when an earlier accepted effect changes its legality. This targets the excluded intermediate-observation boundary, without repeating Wave13 caller return or Wave16 rejected batches/tokens. Preserve already accepted costs and use a new legal control. More sum or tie-size variants offer poor returns.

Prove It Works required public application chains, the first damage question and actual production checks. Explain the Number keeps model paths, selected tests and completed battles separate. Separate Before Serializing Shared State kept author, production and reviewer work in separate trees/private artifacts.
