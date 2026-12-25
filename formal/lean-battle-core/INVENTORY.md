# Rule primitives for a mass port into Lean

Sources: production repo (the monorepo root) at `58737ced6`, Bend port (a separate checkout)
(HEAD of 2026-12-12, dirty working tree), Lean model at `6965125`. All read-only except this worktree.

**Scope.** Geometry stays outside the Lean model. Reach, range, area membership, distance, cover and
sight are inputs that the caller supplies. This is also how production works
(`ARCHITECTURE.md`, "Spatial Modeling Frontier"). `packages/tactical-space` is not on the port list.

**How sure is this.** Counts marked "tag" were computed from the 982 authored JSON records. Counts
marked "regex" come from the prose of monster entries that production keeps as text. Batch
assignment is a heuristic: `inventory/classify.py` (run it to reproduce), result in
`inventory/batches.json`. I spot-checked it and corrected about 40 records by hand. It plans work.
It does not decide rules.

## Summary

* Content: 289 spells, 160 class features, 30 species traits, 13 feats, 8 masteries, 74 magic items,
  312 monsters (960 procedures, 322 traits), 59 weapons/armour/shields/templates, 37 containers.
* The mechanics of all this are already **data** in production (Dhall, compiled to JSON, with a typed
  schema). A Lean port can translate records. It does not have to read prose, except for
  493 of the 960 monster procedures and 242 of the 322 traits, which are text only.
* 44 character-side records and 221 monster entries are expressible with today's Lean vocabulary.
* One batch of new operations and fields, with no new frame, opens another 137 records and 555
  monster entries. That is the largest step and by the Lean metrics the cheapest kind of growth.
* Four changes touch the state or the continuation and should be made once, by one author, before a
  swarm starts: death saves, caller facts on commands, a decision site between roll and result,
  and zones as state objects.

## 1. Primitive table

Paths: `R/` = `packages/battle-runtime/src/battle-reducer/`, `E/` =
`packages/battle-runtime/src/active-effect/`, `Q/` = `packages/shared-algebras/proofs/rule-core/`,
`B/` = `packages/battle-runtime/`. "Uses" = authored records that carry the tag (sp spell,
cf class feature, tr species trait, it item, mon monster).

Status:

* **data**: expressible now.
* **op**: needs a new `Op`, field, moment or guard. No new frame.
* **frame**: needs a new frame or a new place where triggers fire (45 to 190 lines of global proof
  each, `METRICS.md` "What an extension costs").
* **state**: needs a change of `State` or `Creature`.
* **fact**: caller-supplied spatial fact. Lean needs a place to receive it, never to compute it.
* **human**: free adjudication. Lean takes the answer as input or leaves the rule out.

### Rolls and modifiers

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| Attack roll, natural 1/20, crit doubles dice | `Q/attack-roll-damage-dice-core.qnt` | 258 (mon 239, sp 19) | data | |
| Attack bonus printed on the sheet, several weapons per creature | `Q/stat-block-attack-resolution.qnt`, `R/statblock-attacks.ts` | 285 monster attacks | state | Lean has one `Creature.weapon`. `AttackVia.spell a` can imitate a proficient attack but misses `strike` by weapon |
| Several attack rolls from one command, same target allowed | `R/spells-resolve-attack-sequence.ts` | about 4 sp (Eldritch Blast, Scorching Ray, Magic Missile darts) | op | `Targeting` demands different creatures |
| Saving throw, half on success | `Q/spell-save-gate.qnt`, `Q/spell-save-damage-projection-core.qnt` | 160 gates, 96 half | data | |
| Fixed DC | same | 48 mon saves + items | data | `DcSource.flat` |
| One roll of damage for many targets | `R/spells-resolve-area-effects.ts` | most of 84 area sp, 48 mon | data | `shared` |
| Ability check, contested check, skill | `Q/ability-check-proficiency-bonus.qnt`, `R/ability-check-roll-mode-collector.ts` | 9 sp, plus grapple, hide, search, escape (38 mon by regex) | op | none in Lean. Needs skill bonus on the sheet |
| Advantage/Disadvantage from any number of sources | `Q/d20-test-circumstance-core.qnt`, `R/attack-roll-mode-collector.ts` | 37 | data | |
| The same, but only against or from a given creature | `Q/frightened-core.qnt`, `R/frightened-roll-qualification.ts` | Charmed, Frightened, Vex, Protection, Pack Tactics 17 mon | op | `Contribution` cannot see the other party. `mark` does it for damage only |
| Flat and dice bonuses to d20 rolls | `R/d20-roll-modifier-terms.ts` | 22 | data | ability checks missing |
| Bonus read from the source's scores | `R/emanation-aura.ts` | 3 cf | op | listed as missing in `FEATURES.md` |
| Automatic success or failure of a save | `R/saving-throw-modifier-collector.ts` | Paralyzed, Stunned, Unconscious, Petrified | op | |
| Automatic critical hit within 5 ft | `Q/attack-roll-damage-dice-core.qnt` | Paralyzed, Unconscious | op + fact | |
| Critical range, no critical against me | tags `modify_crit_range`, `suppress_incoming_critical_hit` | 2 | op | |
| Initiative roll, swap, surprise | `Q/../initiative-algebra-invariant.qnt`, `B/battle-runtime-turn-order.qnt` | 3 | op | before the battle; order is an input |
| Reroll, minimum die, replace die | `R/heroic-inspiration-reroll.ts`, `Q/d20-test-failed-test-added-dice-core.qnt` | 6 tag, plus Heroic Inspiration | frame | decision between roll and result |
| Die added or subtracted after the roll | `R/ability-check-success-window.ts`, `R/reaction-modifiers.ts` | Bardic Inspiration, Cutting Words, Tactical Mind | frame | same site |
| Castings of one spell do not add up; strongest counts | `Q/combining-spell-effects-core.qnt`, `R/combining-spell-effects.ts` | every ongoing effect | state | Lean replaces the older one. Known open defect e in `METRICS.md`; the fix makes `contribution_perm` false |

### Damage, healing, death

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| Damage by type | `Q/damage-component-adjustments.qnt` | 327 | data | |
| Two damage types from one hit | same, `R/damage-apply.ts` | 96 mon attacks, about 4 sp | op | two `damage` ops break `allRules_singleBlows` and count `mark`/`strike` twice. Needs one op with a list of packets |
| Resistance, Vulnerability | same | 68 mon, 19 effects; 15 mon | data | order resist then double |
| Immunity to damage | same | 145 mon immunity lists | op | |
| Flat reduction, scalar on mixed damage | same, A43 | Deflect Attacks, Uncanny Dodge, Resistance cantrip | op + frame | site before damage lands |
| Conditional extra damage | tag `conditional_bonus_damage`, `add_attack_damage_dice` | 4 + 6 | op | condition on the roll or the target |
| Temporary Hit Points | `Q/hit-point-damage.qnt` | 6 grants, 12 mon | op | Lean absorbs them, no op grants them |
| Heal, heal to max, cap | `Q/hit-point-recovery.qnt` | 15 | data | "to max" and pooled healing are ops |
| Block or maximise healing | `Q/spell-maximized-healing-core.qnt` | 2 | op | |
| Max HP up or down | `R/hit-point-maximum.ts`, `Q/hit-point-maximum-decrease.qnt` | 6 tag, 10 mon (regex) | op | `hp_le` invariant to re-prove |
| Death saves, stable, damage at 0, massive damage | `Q/zero-hit-point-lifecycle.qnt`, `R/creature-death.ts` | every character | **state** | Lean `Life.dying` has no counters and a dying creature gets no turn. Also changes `teamAlive` and turn skipping |
| Knock out instead of kill | `R/knocked-out-state.ts` | every melee hit | frame | choice at 0 HP |
| Drop to 1 instead of 0 | `Q/unit-feature-zero-hit-point-core.qnt`, `Q/spell-damage-zero-hit-point-protection-core.qnt` | 3 | frame | |
| Damage to the attacker afterwards | `R/melee-hit-retaliatory-damage.ts`, `R/linked-defense-damage-share.ts` | 3 sp, about 5 mon traits | frame | forced reaction with damage: `ReactionSpec.WF` forbids it today |
| Revive | `Q/spell-revive-dead-creature.qnt` | 2 | op | |

### Conditions and effects

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| 14 conditions | `packages/shared-algebras/src/conditions-algebra.ts`, `E/condition-ledger.ts` | 75 records apply one; 153 mon (regex) | see below | |
| Blinded, Poisoned, Restrained, Incapacitated, Stunned | same | | data | without ability checks and auto-failed saves |
| Prone (stand up costs half Speed, 5 ft matters) | `R/stand-from-prone-policy.ts` | 41 mon (regex) | op + fact | |
| Paralyzed, Petrified, Unconscious | same | 12 + 4 + 6 mon | op | auto-fail, auto-crit |
| Charmed, Frightened | `Q/frightened-core.qnt` | 9 + 12 mon | op + fact | relative to a source; "can see" is a fact |
| Grappled with escape DC, size limit | `R/initial-grapples.ts`, `R/statblock-attack-hit-condition-riders.ts` | 17 tag, 38 mon (regex) | op | needs ability check and `Creature.size` |
| Exhaustion levels | `R/exhaustion.ts` | 3 | op | |
| Condition implies condition | `Q/../conditions-algebra-inductive.qnt` | all | op | an effect needs condition tags so rules can ask "is Prone" |
| Condition immunity (suppress, not end: A83) | `E/condition-ledger.ts` | 94 mon, 8 effects | op | |
| Remove a condition | `R/direct-condition-lifecycle.ts` | 8 | op | `endEffect` takes an effect id, not a condition |
| AC bonus | `R/armor-class-collector.ts` | 13 | data | |
| AC base formula, AC floor | same, `Q/armor-class-base.qnt` | 6 | op | max of formulas, then add |
| Speed up, halve, set to 0 | `R/speed-collector.ts` | 26 | op | Lean speed is a constant |
| Ability score set or raised | `R/active-ability-score-floor.ts` | 16 (mostly it) | op | |
| Ban on spells, on reactions, action or bonus action but not both | `R/action-eligibility.ts` | 5 | op | `bars` is all or nothing |
| Effect grants an action to its bearer | tags `on_caster_spends_action` | 17 sp | data | an action that `requires := [.hasEffect e]` |

### Duration and expiry

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| Start/end of the source's n-th turn | `E/expiration.ts` | 98 timed, 121 concentration | data | |
| Start/end of the *target's* turn | same | 3 mon tag, more in text | op | `Expiry` counts source turns only |
| Until used once, until damaged, until it attacks | `earlyEnd` tag | 25 | data | `Moment` covers attack, damage, down, engage |
| Until it casts, dons armour, a named creature damages it | `earlyEnd` tag | about 12 | op | new moments |
| Concentration, save on damage | `R/concentration-procedures.ts`, `Q/reactions-continuations-concentration.qnt` | 121 | data | |
| Repeat save each turn | `R/repeat-save-condition-route-events.ts` | 25 mon (regex), about 15 sp | data | `HoldPerson.lean` |
| Counted saves (3 successes, 3 failures) | `Q/spell-staged-save-condition-lifecycle-core.qnt` | 2 sp | op | counter in the effect |
| Damage or healing at a turn boundary | `Q/spell-turn-hook-core.qnt` | 13 tag, Regeneration 4 mon | frame | forced, so the same WF bar |
| Order of simultaneous turn effects | `R/turn-boundary-lifecycle.ts` | whenever two apply | frame + human | the turn's owner chooses |
| Hours, days, permanent | `R/long-casting-lifecycle.ts` | 36 sp cast in minutes or hours | human | outside battle |

### Triggers and reaction sites

Production interrupt kinds, `B/src/battle-interrupt-triggers.ts`: `attackHit`, `attackDamage`,
`abilityCheckSucceeded`, `spellCast`, `saveFailed`, `afterDamage`, `creatureFalls`,
`opportunityAttack`, `reportedReadyTrigger`.

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| Hit, miss, damaged, casts, turn starts/ends | `R/interrupt-lifecycle.ts` | Shield, Parry 7 mon, Hellish Rebuke | data | |
| Leaving reach | `R/opportunity-attack-window.ts` | every creature | data + fact | `announces` |
| Damage about to land | `attackDamage` | Uncanny Dodge, Deflect Attacks, storm giant | frame | between the dice and `applyDamage` |
| Save failed, check succeeded | `saveFailed` | 32 mon Legendary Resistance, Indomitable, Countercharm | frame | must rewrite `Ctx.saved` |
| Dropped to 0, died, killed somebody | `R/creature-death.ts` | Dark One's Blessing, Death Burst 5 mon | frame | |
| Falls | `creatureFalls` | 2 | fact | caller announces it |
| Ready: held action, held spell | `R/ready.ts`, `R/readied-release.ts` | every creature | frame + human | the trigger is free text; the caller reports it |
| Rider on a hit, once per turn | `R/attack-hit-uses.ts`, `R/triggered-use-stage.ts` | 30 (cf 10, sp 8, mastery 7) | frame | optional use after a hit; order chosen by the turn's owner (A88) |
| Counter a counterspell | `R/interrupt-continuation.ts` | 1 rule | op | Lean reactions fire no `casts` |
| Effect that intercepts a hit | `R/duplicate-hit-interception.ts` | Mirror Image | frame | |

### Action economy and resources

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| Action, Bonus Action, Reaction, movement | `R/action-resource-kinds.ts` | all | data | |
| Attack action with n attacks | `Q/attack-action-additional-attacks.qnt` | 7 cf | data | |
| Extra action with a restriction | tag `grant_extra_action` | 3 | op | Haste, Action Surge without Magic |
| Multiattack by named attacks | `Q/stat-block-multiattack.qnt` | 68 tag + 109 text = 177 mon | op | owed attacks need a name each |
| Replace an attack by something | tag `replace_attack` | 2 + 45 mon (regex) | op | |
| Uses per rest, per day, points, slots by level | `Q/feature-resource-pool.qnt` | 38 + 58 + 3 | data | a rest itself is outside battle |
| Recharge 5-6 | `R/turn-resource-reset.ts`, `B/battle-runtime-turn-advancement-recharge.qnt` | 86 mon | frame | d6 at the start of the turn |
| Upcasting | tag `linear_per_level` | 65 | data | one `ActionSpec` per slot level, generated by a Lean function |
| One slot per turn | `R/spell-turn-resources.ts` | all slotted spells | op | a per-turn counter |
| Once per turn | tag `once_per_turn` | 24 | op | same counter |
| Legendary actions | `R/legendary-action-window.ts`, `Q/stat-block-legendary-action-lifecycle.qnt` | 30 mon, 82 entries | frame | offered after another creature's turn, own pool; 41 entries say "can't take this again" |
| Lair | tag `lair_bonus` | 27 mon | data | only one more use. SRD 5.2.1 content here has no lair action list |
| Metamagic | `R/metamagic.ts` | 1 feature, 10 options | frame | modifies a cast before it resolves |

### Movement, area, position (all spatial facts come from the caller)

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| Area shapes: sphere, cube, cone, line, cylinder, emanation, wall | `packages/surface/src/surface/schema-spell.ts` | 84 sp, 48 mon | fact | the caller lists the creatures inside |
| Range, reach, long range, enemy within 5 ft | `R/attack-spatial.ts` | all attacks | fact | |
| Cover | `Q/cover-defense-core.qnt`, `R/saving-throw-cover.ts` | all attacks, Dex saves | fact | +2, +5 or untargetable is the rule part |
| Sight, light, obscurement, special senses | `R/observer-sight.ts` | 21 sp, 238 mon senses | fact | |
| Movement cost, difficult terrain, climb, swim | `R/movement-path.ts` | 14 sp | fact | caller gives the cost of the path; Lean spends it |
| Push, pull, teleport, moved without provoking | `R/movement-procedures.ts` | 10 + 2, 18 + 14 mon (regex) | fact | Lean records that it happened and whether it provokes |
| Flying, falling, jump | tags | about 10 | fact | |
| Persistent zone | `R/persistent-area-save-damage.ts`, `B/battle-runtime-area-trigger-timing.qnt` | 27 sp | **state** | an object with source, body and once-per-turn marks. The caller reports enter, start, end, zone moved |
| Aura of a creature | `R/emanation-aura.ts` | 3 cf, about 6 mon traits | **state** | same object, attached |
| Hide, search | `R/unit-features.ts`, `B/battle-runtime-hidden.qnt` | all | op + fact | |

### Other actions, equipment, creatures

| Primitive | Defined in | Uses | Status | Note |
|---|---|---|---|---|
| Dodge | `R/dodge-action.ts` | all | data | exists |
| Dash, Disengage | `R/mobility-actions.ts` | all | data | |
| Help | `R/help-attack.ts` | all | op + human | ally and enemy are table decisions |
| Grapple, Shove, escape | `Q/movement-spatial-grapple.qnt`, `Q/shove-outcome.qnt` | all | op | save against 8 + Str + PB |
| Weapon properties, hands, loading, ammunition, thrown | `R/weapon-grip.ts`, `R/loading-weapon.ts` | 38 weapons | **state** | list of weapons, hands |
| Weapon masteries | `R/weapon-mastery-uses.ts` | 8 | frame | hit riders |
| Item charges, attunement, worn bonuses | `R/held-item-charge-activation.ts`, `R/worn-items.ts` | 54 it | op | charges are a `Resource`; dawn is outside battle |
| Objects as targets | `R/object-damage.ts` | 14 | state or leave out | |
| Summon, insert into initiative | `R/companion-lifecycle-procedures.ts` | 10, 4 mon (regex) | **state** | roster grows; ids are indices, so append only |
| Banish, demiplane, leave the battle | `R/away-from-battlefield.ts` | 3 | state | |
| Shape change | `R/druid-wild-shape.ts`, `R/shape-shifting.ts` | 5, 11 mon text | **state** | swap the sheet, keep the old one |
| Control of another creature | `R/compelled-behavior-procedures.ts`, `Q/spell-domination.qnt` | about 6 sp | human + op | |
| Random behaviour table | `R/rolled-turn-behavior.ts` | 1 | frame | |
| Suppress magic, dispel | `R/magic-suppression-ongoing-effect.ts` | 2 | op | effects need a spell level |
| Swallow, engulf | text only | 10 mon | state | no owner in production either |
| Illusion, disguise, information, travel | tags | 23 tag, 83 sp in batch N | human | |

### Facts the caller must supply

From `BattleTargetSpatialFact`, the interrupt facts and the 30 `table-owned-fact` fill kinds in
`plans/rules-kernel-coverage/battle-hole-frontier.jsonl`.

| Fact | Asked when |
|---|---|
| target is in range; long range or not | attack or spell command |
| attacker is within 5 ft of the target | Prone, automatic critical hit |
| an enemy that can see it is within 5 ft of the shooter | ranged attack |
| a non-incapacitated ally of the attacker is within 5 ft of the target | Pack Tactics, Sneak Attack |
| degree of cover | attack, Dexterity save |
| attacker sees target; target sees attacker | attack, reactions, "a creature you can see" |
| set of creatures in the area, in resolution order | area command |
| creature entered, left, starts or ends its turn in zone z; zone moved onto it | zones |
| members of an aura now | auras |
| cost in feet of the path; which creatures' reach it leaves; does it provoke | movement |
| feet moved inside a hazard | Spike Growth |
| fear source in sight | Frightened |
| pushed or blocked; landing; fall distance | displacement, falling |
| destination is free and visible | teleport, summon |
| two linked creatures still close enough | Warding Bond, Find Familiar |
| in sunlight, in magical darkness, strong wind | traits, fog |

Every fact is a Boolean, a small number or a list of creatures. One record `Facts` on
`Input.command` and on the answers to offers can carry all of them. Global theorems should
quantify over it, so no proof depends on geometry. Production rejects a fact that contradicts an
earlier one for the same question. Lean needs that rule only if it stores facts.

## 2. Content census

| Kind | Records | Supported at runtime (full / part / no) | Form |
|---|---|---|---|
| Spells | 289 of 339 in the SRD text | 102 / 78 / 109 | data |
| Class features | 160 | 135 / 13 / 12 | data |
| Species traits | 30 | 17 / 7 / 6 | data |
| Feats | 13 | 12 / 0 / 1 | data |
| Weapon masteries | 8 | 7 / 1 / 0 | data |
| Magic items | 74 | 22 / 0 / 52 | data |
| Item templates (+1/+2/+3) | 8 | 7 / 0 / 1 | data |
| Weapons, armour, shield | 38 + 12 + 1 | tables read by creation and battle | data |
| Classes, subclasses, species, backgrounds | 12 + 12 + 9 + 4 | containers | data |
| Monsters | 312, plus 18 form variants in 2 list files = 330 | 1558 of 2645 occurrences executable, 273 without owner, 757 text only | data, prose for the rest |
| Conditions | 14 + Exhaustion | all | hand-written TS and Quint |

"Supported" is the claim tag in `unit-matrix.json`. "No" includes records that are in no catalog.

Monster detail (312 records): 467 executable procedures (285 attacks, 68 Multiattack, 58 Spellcasting,
48 saves, 8 standard actions) and 493 text entries (330 actions, 82 legendary, 58 bonus actions,
23 reactions). Traits: 80 typed, 242 text. The 48 save procedures are typed but have no runtime owner.
56 monsters have no text entry at all.

**In what form.** Three layers, one rule each time:

1. *Content*: `packages/surface/content/<id>.dhall`, with derived `<id>.json`. No code per rule.
2. *Semantics*: hand-written TypeScript per **procedure profile**, about 375,000 lines in
   `battle-runtime/src` without tests. 347 profiles, 100 of them spell invocations.
3. *Model*: hand-written Quint per profile or mechanic, not per rule. 1070 `.qnt` files with
   151,000 lines in `packages/` (589 models, 304 MBT drivers, 156 test files, 21 inductive proofs).
   The brief says 630,000 lines. I count 176,480 in all tracked `.qnt` files, of which 965 files
   are a QA cache.

**Lists a swarm can iterate over**

| List | Path under the production repo |
|---|---|
| All records | `packages/surface/content/*.json` (skip `stat_block_find_familiar_forms.json` and `stat_block_wild_shape_recommended_forms.json`, which are arrays) |
| Published aggregate: 566 units, 330 stat blocks | `packages/surface/publication/srd-surface.json` |
| Schema of every mechanic tag | `packages/surface/src/surface/schema-spell.ts`, `schema-nonspell.ts`, `stat-block-types.ts` |
| Unit, claim, profile, evidence | `plans/unit-profile-coverage/unit-matrix.json` |
| Profile to Quint and TS owner | `plans/unit-profile-coverage/profiles.jsonl` |
| 256 reducer obligations with owners and tests (240 covered) | `plans/rules-kernel-coverage/matrix.json` |
| 2645 monster occurrences with status | `plans/stat-block-procedure-pressure/inventory.json` |
| 1511 class and spell rows, levels 1-20, 82 missing | `plans/unit-profile-coverage/srd-unit-inventory.json` |
| 91 recorded interpretations where the SRD is silent | `ASSUMPTIONS.md` |
| Rule text | `.references/srd-5.2.1/*.md` |
| **Batch per record, for Lean** | `inventory/batches.json` in this worktree |

## 3. Oracles

Each was smoke-run on this machine under load.

| Oracle | Command | Result | Good for |
|---|---|---|---|
| Quint, one function | `echo '<expr>' \| quint -r <file>.qnt::<module>` | works, 1.5 s CPU | arithmetic and order: damage, death saves, AC, resistances |
| Quint, tests of a file | `quint test <file>-examples.qnt --match='^test_'` | works, 31 tests, 12 s. Without `--match` it finds none | ready-made examples to turn into Lean `example`s |
| Quint, trace | `quint run <file>.mbt.qnt --max-samples=1 --max-steps=8 --seed=1 --out-itf=t.json` | works, 12 s, JSON trace | lifecycles of one mechanic |
| TS engine, scenario | `node --experimental-transform-types --no-warnings --import trace-scout/json-hook.mjs trace-scout/trace.ts` from the production root | works, 46 s, 48 lines, identical to `sample-trace.jsonl` | whole battles with several rules |
| TS opaque oracle | `node packages/opaque-oracle/dist/oracle.mjs stream < batch.ndjson` | starts, but **rejected a case built from the current corpus** (`unknownVariant`). `dist` is from September. From source it crashed while building a JSON schema | would be the best fit: JSON in, JSON trace out, no TS code per scenario |
| TS tests and MBT | `pnpm --filter @dnd/battle-runtime test:mbt:<name>` (216 MBT test files) | not run; `vitest`/`tsx` need esbuild, and `node_modules` holds the macOS binary (`trace-scout/README.md`) | |
| Quint proofs | `pnpm proof:qnt` | not run, long | |

Example of the first:

```sh
cd <monorepo root>
echo 'applyResolvedDamageToPositiveHitPoints({kind: PlayerCharacter, hitPoints: 20, hitPointMaximum: 30, temporaryHitPoints: 5, dead: false, unconscious: false}, 12)' \
 | quint -r packages/shared-algebras/proofs/rule-core/hit-point-damage.qnt::hitPointDamage
# damageToHitPoints: 7, hitPoints: 13, temporaryHitPoints: 0
```

Limits:

* `quint run` picks random steps. To force a scenario, write a `run` or evaluate expressions.
* The Quint battle model is a two-creature Fighter and Goblin fixture (`local_analysis_quint.md`
  in the Bend repo). Interactions of many rules have no Quint oracle. The TS engine is the only one.
* The TS engine accepts the caller's attack total and save result as given, even when they contradict
  the die (`trace-scout/README.md`, findings 1 and 2). Comparing traces does not test that arithmetic.
  Use the Quint functions for it.
* 757 text-only monster occurrences have no oracle at all. The SRD text is the only reference.

Worth doing first: rebuild the opaque oracle in a copy with Linux `node_modules`. One JSON case per
Lean scenario then replaces a TypeScript adapter per scenario. Whether that rebuild works is untested.

## 4. The Bend attempt

### How the pipeline works

One job per rule: select, draft contract, contract review, provision, implement, bind acceptance,
binding review, validate, candidate review, deliver (`docs/porting-factory.md`). Six roles, and author
and reviewer must differ. The contract pins the Quint and SRD commits, the laws, planned mutants and
who owns each touched boundary. A CLI keeps an append-only SQLite journal and enforces allowances.
Acceptance runs all proofs, a demo with exact output, and production mutants, each of which must break
a named law. `harness/acceptance.json` holds 661 mutations and is 2.9 MB.

### What it delivered

About 30 named rules, my count from the headings of `BOUNDARIES.md`: Attack with typed damage, criticals and range;
death saves and stable recovery; Second Wind, Action Surge, Extra Attack, Improved Critical, Archery,
Defense, Great Weapon Fighting, Savage Attacker, Martial Arts bonus strike, Peerless Aim, Relentless
Endurance, Lay On Hands, Help (stabilize), Spare the Dying, Poison Spray, Fire Bolt, Potent Cantrip,
Sacred Flame, Acid Splash, Eldritch Blast, True Strike, False Life, Hellish Rebuke, Evasion, Barbarian
Unarmored Defense, Dragonborn resistance, Dark One's Blessing, Potion of Healing. 478 commits over
three months, with gaps.

### What a rule costs

| Measure | Value | Source |
|---|---|---|
| Implementation | 19,012 lines, about 630 per rule | `git ls-files battle` |
| Laws | 72,651 lines, 1366 laws | `git ls-files laws` |
| Proofs | 233,082 lines | `git ls-files proofs` |
| Laws and proofs per rule | about 10,000 lines | the sums above / 30 |
| Jobs | 66 started, 30 delivered, 24 stopped, 5 ready, 7 still active | `factory/journal.sqlite` |
| Delivered job | median 3.3 h wall clock, 32 journal events, on average 5.8 reviews and 4.8 drafts | same |
| Worst | Action Surge: 13 drafts, 13 contract reviews, 6 implementation attempts, 85 events | same |

Jobs include repairs of the factory itself, so they are not all rules.

Proof lines added by the commit that introduced a rule: Poison Spray 25,768, Fire Bolt 32,919,
Sacred Flame 25,348, Peerless Aim 28,228, Archery 19,845, Potion of Healing 13,478, False Life 3,594,
Acid Splash 3,240, Barbarian Unarmored Defense 498, Dragonborn resistance 3. The late ones are cheaper where they
reuse a shared path. Some work sits in neighbouring commits, so these are lower bounds.

Lean for comparison: 19 feature files, 3,802 lines in all, 200 per rule. The newest, written after the
lemma library, are 46 to 98 lines. Global proofs are paid once. The laws are not the same, so this
compares cost and not strength.

### Reducer: code per rule, not data

`battle/reduce.bend` matches on `BattleEvent`, and each rule is its own constructor, such as `FireBolt{..}` or
`SacredFlame{..}`, with its own procedure module, protocol adapter, laws and proofs. Shared leaves
exist (damage, zero HP, attack). No interpreter exists, and the docs say not to build one speculatively. Adding
Relentless Endurance touched 48 Bend files and wrote `T.NoEndurance{}` 251 times
(`research/factory-growth-evidence.md`).

### Left out

Geometry; movement; all conditions but Unconscious; interruptions in general; timed effects;
Concentration (named only as an omission); Multiattack; monsters' special abilities; import of
authored content (`BOUNDARIES.md`, "Deliberate exclusions").

### Copy

| Idea | Evidence |
|---|---|
| Mutants that must break a *named* law | in Lean the "crit does not double" mutant is caught only by the SRD-level theorems (`METRICS.md`); wave 4 already asks for 3 per feature |
| Pin source commit and SRD section in every rule | production changed under them, `source-baseline-198` job |
| Record where Quint and the SRD disagree, and follow the SRD | "Quint gaps" in `BOUNDARIES.md`; two massive-damage baselines found |
| Boundary index: one page with what is in, trusted or left out | guess: lets a worker find an owner without reading all |
| Reject invalid input by type | Miss/Hit/Crit instead of two Booleans |
| Author is not reviewer, for the *shared vocabulary* | guess: most useful where one mistake reaches all rules |
| Cheap environment check before a job | `check-validation-environment` (commit `f093081`); guess: added because runs were wasted |
| Merge acceptance into one manifest per rule, generated | the idea is good, the 2.9 MB shared file is not |

### Do not copy

| Practice | Evidence of cost |
|---|---|
| One constructor, procedure and proof set per rule | 10,000 lines per rule, 48 files for one trait |
| Contract review rounds before any code | 142 contract drafts and 143 contract reviews in the journal, for 30 deliveries |
| Laws about the replay protocol, repeated per rule | `proofs/acts/` holds many of the largest files; Lean proves replay once |
| A shared acceptance file that every job edits | "synchronize the acceptance contract" commits; 304 context rebindings |
| Journal with evidence blobs | `journal.sqlite` is 7.7 GB |
| A tool chain in the critical path | 92 of 478 commit subjects name factory, harness, journal, controller, workflow or eval |
| Fixed budgets that stop a job | 18 of 28 `stopped` events give the reason `budget`; False Life, Acid Splash, True Strike, Evasion and others needed a second or third job |

In Lean, `by decide` on `RuleSet.WF` plus the global theorems replaces most of what acceptance did
there. What no gate replaces is the question whether the data says what the SRD says. That is the only
review a data rule needs.

## 5. Port order

Batch = the highest primitive a record needs. "Entries" are monster procedures + traits. Monster
columns ignore which spells a caster knows.

| # | What Lean gets first | Status kind | Character-side records | Monster entries | Monsters complete, cumulative |
|---|---|---|---|---|---|
| 1 | nothing new; a translator from JSON | data | 44 (28 sp, 10 cf, 3 tr, 2 ft, 1 it) | 189 + 32 | 24 |
| 2 | ops and fields | op | 137 (64 sp, 51 cf, 11 tr, 9 it, 1 ft, 1 species) | 488 + 67 | 112 |
| 3 | `Facts` on commands; displacement; light | fact | 37 (25 sp, 9 tr, 3 cf) | 55 + 35 | 168 |
| 4 | forced damage at turn boundaries, counters in effects | frame | 17 sp | 9 + 12 | 181 |
| 5 | decisions between roll and result; recharge; legendary | frame | 60 (29 cf, 15 sp, 8 masteries, 5 ft, 3 tr) | 192 + 42 | 284 |
| 6 | zones and auras | state | 30 (27 sp, 3 cf) | 0 + 1 | 285 |
| 7 | equipment, charges | state | 132 (59 weapons and armour, 54 it, 10 sp, 8 cf, 1 ft) | 0 + 3 | 286 |
| 8 | roster growth, shape change, leaving | state | 25 (20 sp, 3 it, 2 cf) | 27 + 9 | 312 |
| N | nothing: creation, progression, information, illusion | human | 188 (83 sp, 54 cf, 36 containers, 15 other) | 0 + 121 | |

Sums: 670 records, 960 procedures, 322 traits. Batch 5 is mostly monsters: 48 breath weapons and other
saves, all with Recharge, and 82 legendary entries. If monsters matter most, take recharge out of 5
and put it before 3.

**Batch 0, before any swarm, one author, in this order.** Each invalidates feature proofs, so it is
cheapest while there are 19 features.

1. A list of attacks on `Creature` with a printed bonus. 285 monster attacks need it.
2. One damage op with a list of typed packets, and `SingleBlows` restated for it.
3. Condition tags on effects, condition and damage immunity, automatic save failure and critical.
4. `Facts` on `Input`, quantified in the global theorems.
5. Death saves: `Life.dying` with counters, turns for the dying.
6. Per-turn marks ("once per turn", "one slot per turn").

**Batch 2, by primitive** (records can need several):

| Primitive | Rules it serves |
|---|---|
| conditions with immunity, removal, auto-fail | 75 appliers, 94 monster immunity lists |
| several attack rolls, repeated targets, typed packets | about 8 sp, 96 monster attacks |
| ability checks with skills, grapple, escape | 9 sp, 38 monster entries |
| Multiattack by name | 177 monsters |
| speed, AC base and floor, ability score, max HP | 26 + 6 + 16 + 6 |
| grant Temporary Hit Points | 6 + 12 |
| creature-relative Advantage | Charmed, Frightened, Vex, Pack Tactics |

**How a swarm should work through it**

1. Translate, do not write. A script turns each JSON record into Lean data. An unknown tag is an
   error that names the missing primitive. Agents handle what it cannot do.
2. One agent takes about 10 records of one tag family, not one record.
3. Gate per record: `WF` by `decide`, one scenario with numbers from an oracle or by hand, one
   theorem stated in SRD terms where the rule is not a plain instance of its family, 2 mutants.
4. Text-only monster entries: first translate the prose to the same JSON shape, then as above. A
   second agent checks that translation against the text, since no oracle exists.
5. Vocabulary changes go to one owner. Workers report a missing op, they do not add it.
6. Give each family an id range by script. `RuleSet.WF` does not check features, resources and tags
   for clashes, and hand-assigned blocks will not survive 1000 rules. `by decide` over all rules in one
   list may also get slow: the scale is untested here.

## Not read

* `BOUNDARIES.md`: headings, scope and exclusion tables only. `docs/porting-factory.md`: lines 1-420
  of 686. `ARCHITECTURE.md`, `AGENTS.md` and `BEND.md` of the Bend repo: only grepped or not opened.
* Bend laws and proofs: line counts and names, no proof was read or run.
* `ASSUMPTIONS.md`: the 91 titles, not the text. Each can change the data of a rule.
* Quint sources: file names and a few heads. TypeScript reducers: file names, protocol kinds,
  spatial facts and trigger lists. "Defined in" was assigned from names, the obligation registry and
  `battle/REQUIREMENTS.md`, not from reading each file.
* `packages/character-battle-runtime`, `character-creation-runtime`, `character-sheet-runtime`,
  `mcp`: only counted. SRD chapters: not read; counts come from records.
* No proof, MBT or acceptance run. Lean was not built, since no `.lean` file changed.
