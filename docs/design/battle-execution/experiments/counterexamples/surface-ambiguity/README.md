# Where does a poor Surface record make the battle wrong?

An [experiment](../../rule-contract/from-surface/README.md) that read published
Surface records word by word found words with two meanings and sentences left out.
Which of these gaps does a player of the present Battle Runtime meet?

**The words with two meanings cost a player nothing. The missing sight does, and
so do two missing effects.** Every native reader gives an ambiguous word the
meaning of the SRD. But 15 spells of levels 1 to 5 never ask whether the caster
sees the target, and take one that the battle itself knows to be Invisible. Mind
Spike lacks half of what it does. Remove Curse can't be cast in battle.

**Status.** Base `7c94871467`. Layer: Battle Runtime, played through the host
transaction (`settleBattleRuntimeTransaction`). No Quint, no MCP play, and nobody
has reviewed this. Nothing is repaired. Scenes:
[violations](../../../../../../packages/battle-runtime/src/hunt-surface-ambiguity-violations.test.ts),
where each red scene is a `test.fails`, and
[what is right](../../../../../../packages/battle-runtime/src/hunt-surface-ambiguity-lawful.test.ts).

**Repaired since: rows 1 to 3 below, except Vicious Mockery.** The nine spells
whose question already said that sight is needed now enforce it, and fourteen of
the fifteen records that lacked the word have it. The rest of this page describes
the base named above. The choice was to ask as an attack does. The question says that the
caster must see its targets, and takes `targetSightFacts` with the distance.
Trusting the table to leave a target out was dropped, because the battle alone
knows that a creature is Invisible, and a table that volunteered fog was refused.
One procedure decides for the offer and for the answer
([spell-target-sight.ts](../../../../../../packages/battle-runtime/src/battle-reducer/spell-target-sight.ts),
on the shared decision of
[ruling A106](../../../../../assumptions/space-sight-movement-and-areas.md#a106-sight-is-one-decision-the-table-gives-the-geometry-it-turns-on)).
Two objections shaped it:

- A caster with Truesight or Blindsight may target what others can't see. The
  battle didn't know the senses that class features and species traits grant, so
  it now records them when a character enters.
- The battle works out an interrupted spell again after a Reaction. A caster that
  the Reaction drops sees nobody, yet its darts are in the air. So a target counts
  as seen from the moment it is chosen. A glyph's stored spell never asks, since
  it targets whoever triggered it.

Making the word binding exposed one that was wrong. Resilient Sphere's question
said that sight is needed, and `spells.md:4615` asks only for "a Large or smaller
creature or object within range". Its caster now encloses a creature that it
can't see.

The fourteen records say `visibility: "caster_can_see"`, and the word is a rule
fact of every spell (`casterMustSeeTargets`), so no reader has to know it. Five
readers refused a record that has it, and learned to admit it first. A count
before and after guards this: 598 Units, 260 of them admitted, each by the same
reader. It caught Bane and Enthrall on the way, which one of two checks in their
reader still refused. The published format gained one optional field, on "any
number of" targets, for Enthrall.

**Next question.** May Surface get a second word, `caster_can_see_or_hear`? Only
Vicious Mockery needs it: "one creature you can see or hear within range"
(`spells.md:5768`). The question would then ask the table whether the caster
hears an unseen target. Without the word its record stays silent, and the battle
offers a target that the caster can neither see nor hear.

## What goes wrong, the lowest level first

| #   | Level | Scene                                                                                                                                                                                | The rule                                              | What Battle does                                                                      |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1   | 1     | A Blinded Cleric casts Healing Word, or a Wizard casts Sacred Flame at an Invisible creature. The same with 13 more spells, below                                                    | "that you can see within range"                       | Offers the target, takes it, and tells the table nothing of sight                     |
| 2   | 1     | The same with Command or Magic Missile, and at higher levels Enlarge/Reduce, Levitate, Phantasmal Force, Suggestion and Haste. A Blinded caster also takes Misty Step and Heat Metal | "you can see"                                         | Tells the table that sight is needed, but offers and takes what it knows to be unseen |
| 3   | 1     | Hunter's Mark moves to an Invisible creature after its first quarry drops                                                                                                            | "to a new creature you can see within range"          | As in 1                                                                               |
| 4   | 3     | Mind Spike hits, and the target turns Invisible or hides. The caster attacks it, or it attacks the caster                                                                            | "it gains no benefit from that condition against you" | The caster has Disadvantage, and the target has Advantage                             |
| 5   | 5     | A Cleric has Remove Curse prepared beside a creature under a Hex                                                                                                                     | "all curses affecting one creature or object end"     | The spell isn't offered                                                               |

Fog and darkness belong to the table, and there scene 1 is a question that is
never asked. The table can't even volunteer the answer: a `spellTarget` fact with
`targetSightFacts` is refused, because the question "doesn't ask for" it. What it
can do is withhold the fact about range, if it thinks of the rule by itself.
Invisible and Blinded belong to the battle
([ruling A106](../../../../../assumptions/space-sight-movement-and-areas.md#a106-sight-is-one-decision-the-table-gives-the-geometry-it-turns-on)),
so there the result is simply wrong.

**Already tracked.** [#1251](https://github.com/dearlordylord/5e-quint/issues/1251)
has the missing sight, with a list of 37 records and the remark that nothing
enforces `requiresSight`. New here: each of the 24 Units played, the refusal of a
volunteered fact, and that adding the word to a record tells the table nothing for
seven of them. Scenes 4 and 5 I found in no issue.

### Rules text

- Sight, 1 to 3: the lines are in the output of [list.ts](list.ts).
  `rules-glossary.md:994`, Invisible: "You aren't affected by any effect that
  requires its target to be seen unless the effect's creator can somehow see
  you."
- 4: `spells.md:3863` and `3865`, Mind Spike: "While you have this knowledge, the
  target can't become hidden from you, and if it has the Invisible condition, it
  gains no benefit from that condition against you."
- 5: `spells.md:4604`, Remove Curse. `spells.md:3173`, Hex: "You place a curse on a
  creature".

Vicious Mockery differs: "one creature you can see **or hear**" (`spells.md:5768`).
An Invisible target that the caster hears is lawful, so only the missing question
counts against it.

## Every Unit

"Asked" means that the question about the target says `requiresSight`, or that the
answer has to call the space or object visible. The
evidence of each result is a scene unless the last column says otherwise.

| Level | Unit                                                       | Gap in the record                                   | Result                                                                        | Native reader                                                                                                  |
| ----- | ---------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1     | Animal Friendship, Charm Person                            | Sight                                               | **Wrong, never asked**                                                        | `saveGatedCondition`                                                                                           |
| 1     | Bane                                                       | Sight                                               | **Wrong, never asked**                                                        | `rollModifier`                                                                                                 |
| 1     | Dissonant Whispers, Sacred Flame                           | Sight                                               | **Wrong, never asked**                                                        | `saveGatedDamage`                                                                                              |
| 1     | Healing Word                                               | Sight                                               | **Wrong, never asked**                                                        | `directHitPointRestoration`                                                                                    |
| 1     | Hex, Hunter's Mark                                         | Sight                                               | **Wrong, never asked**                                                        | `markedDamageRider`                                                                                            |
| 1     | Hideous Laughter                                           | Sight                                               | **Wrong, never asked**                                                        | `saveGatedConditionWithRepeat`                                                                                 |
| 1     | Vicious Mockery                                            | "See or hear"                                       | **Never asked**                                                               | `saveGatedDamage`                                                                                              |
| 1     | Magic Missile                                              | Sight                                               | Asked: the reader knows. **Wrong** when the battle knows the target is unseen | `repeatedDamageAllocation`                                                                                     |
| 1     | Command                                                    | None: it says `caster_can_see`                      | Asked. **Wrong** as above                                                     | `compelledNextTurnBehavior`                                                                                    |
| 1     | Cloud's Jaunt (Goliath)                                    | Sight of a space                                    | Not in battle (reading)                                                       | None                                                                                                           |
| 1     | Vex, Sap, Faerie Fire, Guiding Bolt, Vicious Mockery       | Whose attack                                        | Right                                                                         | `weaponMasteryVex`, `weaponMasterySap`, `saveGatedAttackRollAdvantage`, `spellAttackDamage`, `saveGatedDamage` |
| 1     | Divine Favor, Hex, Hunter's Mark                           | Extra damage                                        | Right                                                                         | `weaponDamageRider`, `markedDamageRider`                                                                       |
| 1     | Ensnaring Strike, Grease                                   | What the save decides                               | Right                                                                         | `afterHitSaveGatedCondition`, `persistentAreaSaveCondition`                                                    |
| 3     | Blindness/Deafness, Hold Person                            | Sight                                               | **Wrong, never asked**                                                        | `saveGatedCondition`                                                                                           |
| 3     | Enthrall                                                   | Sight                                               | **Wrong, never asked**                                                        | `rollModifier`                                                                                                 |
| 3     | Mind Spike                                                 | Sight, and the effect                               | **Wrong, never asked**, and scene 4                                           | `saveGatedDamage`                                                                                              |
| 3     | Levitate                                                   | Sight                                               | Asked: the reader knows. **Wrong** as above                                   | `controlledVerticalSuspension`                                                                                 |
| 3     | Enlarge/Reduce, Phantasmal Force, Suggestion               | None: they say `caster_can_see`                     | Asked. **Wrong** as above                                                     | `creatureSizeIncrease`, `saveGatedPhantasm`, `saveGatedCondition`                                              |
| 3     | Misty Step, Heat Metal                                     | None: they say "visible space" and `caster_can_see` | Asked. **Wrong** for a Blinded caster                                         | `selfTeleport`, `objectContactDamage`                                                                          |
| 3     | Blur, Heat Metal, Ray of Enfeeblement                      | Whose attack                                        | Right                                                                         | `perceptionGatedAttackRollDefense`, `objectContactDamage`, `abilityD20TestRollModeSaveGate`                    |
| 3     | Gust of Wind, Moonbeam, Phantasmal Force, Spiritual Weapon | What the save or attack decides                     | Right                                                                         | `directionalPersistentArea`, `persistentAreaSaveDamage`, `saveGatedPhantasm`, `spatialMeleeSpellAttackProxy`   |
| 5     | Mass Healing Word                                          | Sight                                               | **Wrong, never asked**                                                        | `directHitPointRestoration`                                                                                    |
| 5     | Haste                                                      | None: it says `caster_can_see`                      | Asked. **Wrong** as above                                                     | `compositeTargetBuffWithAftermath`                                                                             |
| 5     | Call Lightning                                             | Sight of a point, what the save decides             | Right on both                                                                 | `repeatableAreaSaveDamage`                                                                                     |
| 5     | Wind Wall                                                  | What the save decides                               | Right                                                                         | `persistentAreaSaveDamage`                                                                                     |
| 5     | Remove Curse                                               | The effect                                          | **Not in battle**                                                             | None                                                                                                           |

Two sentences outside these classes are native knowledge too: a Construct has
Disadvantage against Shatter, and Entangle spares its caster and can be escaped.
Neither stands in its record, and both play right. The other omissions of
[left-out.json](../../rule-contract/from-surface/left-out.json) I didn't play.

## Causes and the smallest place to repair

These are from reading, except where a script or a test is named.

| #    | Cause                                                                                                                                                                                                                  | Smallest place                                                                                                                                                                                                                                               |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1, 3 | **Record.** It doesn't say that the target must be seen. `spellTargetMustBeSeen` (`spells-targeting.ts:876`) can then only answer no                                                                                   | The word in 15 records. Then one more fact in `projectSpellDefinitionRuleFacts`, which every spell passes through, read by `spellTargetMustBeSeen`. Without that fact two readers swallow the word, and the other four refuse a record that has it           |
| 2    | **Neither.** `requiresSight` is only passed on in the question. `spellTargetHasNonSpatialPrerequisites` (`spell-target-prerequisites.ts:30`) looks at barriers, Antimagic, armor and creature type, and never at sight | That function, with `creatureChoiceSight`, which Abjure Foes and Deflect Attacks already use. It needs the senses of the session, or a caster with Truesight would be refused. Some sixty files use the functions above it, so this is no repair of 30 lines |
| 4    | **Record**, and the engine has no such effect. `combatantInvisibleBenefitDenied` (`observer-sight.ts`) is asked about the target alone, so a denial for one observer can't be said                                     | A failed save leaves an effect on the target that names the caster. That function gets the observer too. Attacks and hiding read the same decision                                                                                                           |
| 5    | **Record.** Its only effect is `none`, and no reader admits it                                                                                                                                                         | A record with an effect, and a procedure that ends Hex and Bestow Curse on the target                                                                                                                                                                        |

So nothing is repaired here. No group of failures has its one cause in one
native reader.

`plans/unit-profile-coverage/level1-3-full-support.json` leaves scene 4 out on
purpose, as knowledge "not consumed by promoted battle procedures". That no longer
holds: attack rolls ask who sees whom, and See Invisibility already changes the
answer for one observer.

## Three readers don't notice the opposite

Surface lets an author say `affects: "self_roll"` or `"rolls_against_self"`.
[words.ts](words.ts) gives each record the word that contradicts it. The readers of
Blur and Vicious Mockery refuse such a record. Those of Faerie Fire
(`saveGatedAttackRollAdvantage`), Guiding Bolt (`spellAttackDamage`) and Ray of
Enfeeblement (`abilityD20TestRollModeSaveGate`) admit it.
No published record is hit. An author's own Guiding Bolt that gives its target
Advantage plays as the SRD's, and a red scene shows it. The other two weren't
played.

## What Surface could say

A proposal, not an edit. The records are those of levels 1 to 5, and words.ts
tested the decoding and the readers.

| Meaning                       | Word that exists                                                                   | Records                                                               | Does the published format change?                                                                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The caster sees the target    | `visibility: "caster_can_see"`, in 6 records already                               | 16                                                                    | For 14 no, though Healing Word and Mind Spike must name `targetKinds` too. Yes for Enthrall (any number of targets) and Levitate (creature or object). Vicious Mockery, the 17th, needs a new value, "see or hear" |
| Whose attack                  | `affects`, in Reckless Attack, Holy Aura and others                                | Blur, Faerie Fire, Guiding Bolt, Ray of Enfeeblement, Vicious Mockery | For these five no. Yes for Heat Metal, Sap and Vex, whose types have no such field. Vex needs "against the creature hit" besides                                                                                   |
| More damage of this attack    | `add_attack_damage_dice`, in Sneak Attack and others                               | Divine Favor, Hex, Hunter's Mark                                      | Yes. Spells don't admit the word                                                                                                                                                                                   |
| Nothing goes on after a save  | `onSuccess: "end_current_effect"`, in Ensnaring Strike, Sleep and others           | Phantasmal Force                                                      | No. With it, `none` and `half_damage` can mean that the spell goes on, which is true of the other six                                                                                                              |
| No benefit against the caster | `suppress_condition_benefit`, in Faerie Fire, but there it holds against everybody | Mind Spike                                                            | Yes, a field for whom it holds against                                                                                                                                                                             |
| All curses end                | `all_curses_affecting_target_end`, inside Bestow Curse                             | Remove Curse                                                          | Yes. It must become an effect                                                                                                                                                                                      |

Every change of the format adds an optional field or one more alternative, so the
other records stay as they are. I would start with sight: it is the only gap that
costs players something in many places.

Changing a record alone is not safe. After the sight word is added, the readers of
Bane, Hex, Hunter's Mark, Hideous Laughter, Magic Missile, Healing Word and Mass
Healing Word admit it no longer, and the spell would vanish from battle. The same
happens to Phantasmal Force with `end_current_effect`. The readers of the other
seven that decode admit it and still tell the table nothing.

## Corrections to the experiment

- "27 of their records say nothing of it" counts too many. 17 lack the sight of a
  target and 2 that of a point or space. **Six do say it**, with `caster_can_see`,
  which the probe in `facts.ts` doesn't look for. In two texts nothing has to be
  seen: Find Familiar speaks of the familiar's eyes, and Turn Undead shares a heading
  with Divine Spark.
- "Nothing says whether what follows depends on it" is wrong for Ensnaring Strike,
  one of the seven. Its record says `end_current_effect`.

## What ran?

| Check                                        | Result                                                                                                                                                                                                                                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The scenes                                   | 64 right. 53 red, all expected to fail, beside 7 that pass in the same set-up                                                                                                                                                                                                       |
| Each red scene without `.fails`              | All fail at their last line, on the expected assertion, and none in its set-up                                                                                                                                                                                                      |
| Controls for the red scenes                  | The same casting in plain sight goes through for all 22 spells that choose creatures. Without Mind Spike, Invisible and hidden help the target. Dispel Magic is offered where Remove Curse isn't. Call Lightning refuses a Blinded caster, where Misty Step and Heat Metal take one |
| The right scenes with their cause taken away | 23 fail, as they must: without the casting, the mastery, the Construct or the failed save. Ensnaring Strike and Phantasmal Force are played both ways instead. Spiritual Weapon has no control                                                                                      |

The expectations were written from the SRD before each scene ran, with one
exception. I first expected the caster to stop concentrating at once when a creature
withstands Ray of Enfeeblement. The SRD doesn't say that. By
[ruling A85](../../../../../assumptions/spells-items-weapons-and-classes.md#a85-a-concentration-spell-whose-effects-have-all-ended-ends-the-casters-concentration) the Concentration ends when the
Disadvantage is used up, and it does.

**First failures that were mine.** Lists of targets were first answered in the
wrong shape. A quarry with 5 of 5 Hit Points died of massive damage and had no turn.
I had given Charm Person's record a second field besides the sight word, and
its reader refused that field and not the word.

**What only an exploratory run showed.** The committed scenes check that an unseen
target is offered, and Hold Person's plays on to the Paralyzed creature. That the
other 21 spells also take the target, Invisible or from a Blinded caster, and that a
volunteered `targetSightFacts` is refused, I saw in a run that isn't kept as a test.

## Limits

- One caster, one target, one level of slot. Readied and released spells, Glyph of
  Warding, familiars that deliver a touch, and Stat Block casters weren't played.
- A caster with Truesight, Blindsight or See Invisibility wasn't played. For it the
  same targets are lawful, and a repair must keep them.
- Hiding with Mind Spike was played from a hiding place that the test sets up. The
  attack then takes the table's usual default, an open line in good light.
- Remove Curse on an object and Bestow Curse weren't tried.
- That Wind Wall stays is shown by the Concentration only.
- Not repeated from the known errors: Moonbeam asks for no save as it appears
  ([#1186](https://github.com/dearlordylord/5e-quint/issues/1186)), and Faerie Fire
  and Bane keep their Concentration when everybody saves
  ([#1244](https://github.com/dearlordylord/5e-quint/issues/1244)).

## Reproduce

```sh
cd docs/design/battle-execution/experiments/counterexamples/surface-ambiguity
pnpm exec tsx list.ts        # each Unit, its gap, the SRD line and the reader
pnpm exec tsx words.ts       # what the existing words would do to each record
cd ../../../../../../packages/battle-runtime
pnpm exec vitest run src/hunt-surface-ambiguity
```

[gaps.json](gaps.json) holds the claims. list.ts fails when a quote isn't in the
text, or when a record learns the sentence.
