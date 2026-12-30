# Where does a poor Surface record make the battle wrong?

**WIP.** Not finished: the last version of the scenes has not been seen green, and
the sections on causes, repair and Surface are missing.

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

**Next question.** Whoever repairs sight decides first what the battle does when
the table says nothing about a target in fog: ask as an attack does
(`targetSightFacts`), or trust the table to leave the target out, as `requiresSight`
does now.

## What goes wrong, the lowest level first

| #   | Level | Scene                                                                                                                             | The rule                                              | What Battle does                                                                                 |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1   | 1     | A Blinded Cleric casts Healing Word, or a Wizard casts Sacred Flame at an Invisible creature. The same with 13 more spells, below | "that you can see within range"                       | Offers the target, takes it, and tells the table nothing of sight                                |
| 2   | 1     | The same with Command or Magic Missile, and at higher levels Enlarge/Reduce, Levitate, Phantasmal Force, Suggestion and Haste     | The same                                              | Tells the table that sight is needed, but offers and takes the target that it knows to be unseen |
| 3   | 1     | Hunter's Mark moves to an Invisible creature after its first quarry drops                                                         | "to a new creature you can see within range"          | As in 1                                                                                          |
| 4   | 3     | Mind Spike hits, and the target turns Invisible or hides. The caster attacks it, or it attacks the caster                         | "it gains no benefit from that condition against you" | The caster has Disadvantage, and the target has Advantage                                        |
| 5   | 5     | A Cleric has Remove Curse prepared beside a creature under a Hex                                                                  | "all curses affecting one creature or object end"     | The spell isn't offered                                                                          |

Fog and darkness belong to the table, and there scene 1 is a question that is
never asked. The table can't even volunteer the answer: a `spellTarget` fact with
`targetSightFacts` is refused, because the question "doesn't ask for" it. What it
can do is withhold the fact about range, if it thinks of the rule by itself.
Invisible and Blinded belong to the battle
([ruling A106](../../../../../assumptions/space-sight-movement-and-areas.md#a106-sight-is-one-decision-the-table-gives-the-geometry-it-turns-on)),
so there the result is simply wrong.

**Already tracked.** [#1251](https://github.com/dearlordylord/5e-quint/issues/1251)
has the missing sight, with a list of 37 records and the remark that nothing
enforces `requiresSight`. New here: each of the 22 Units played, the refusal of a
volunteered fact, and that adding the word to a record changes nothing for eight
of them. Scenes 4 and 5 I found in no issue.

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

"Asked" means that the question about the target says `requiresSight`. The
evidence of each result is a scene unless the last column says otherwise.

| Level | Unit                                                       | Gap in the record                       | Result                                                                        | Native reader                                                                                                  |
| ----- | ---------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1     | Animal Friendship, Charm Person                            | Sight                                   | **Wrong, never asked**                                                        | `saveGatedCondition`                                                                                           |
| 1     | Bane                                                       | Sight                                   | **Wrong, never asked**                                                        | `rollModifier`                                                                                                 |
| 1     | Dissonant Whispers, Sacred Flame                           | Sight                                   | **Wrong, never asked**                                                        | `saveGatedDamage`                                                                                              |
| 1     | Healing Word                                               | Sight                                   | **Wrong, never asked**                                                        | `directHitPointRestoration`                                                                                    |
| 1     | Hex, Hunter's Mark                                         | Sight                                   | **Wrong, never asked**                                                        | `markedDamageRider`                                                                                            |
| 1     | Hideous Laughter                                           | Sight                                   | **Wrong, never asked**                                                        | `saveGatedConditionWithRepeat`                                                                                 |
| 1     | Vicious Mockery                                            | "See or hear"                           | **Never asked**                                                               | `saveGatedDamage`                                                                                              |
| 1     | Magic Missile                                              | Sight                                   | Asked: the reader knows. **Wrong** when the battle knows the target is unseen | `repeatedDamageAllocation`                                                                                     |
| 1     | Command                                                    | None: it says `caster_can_see`          | Asked. **Wrong** as above                                                     | `compelledNextTurnBehavior`                                                                                    |
| 1     | Cloud's Jaunt (Goliath)                                    | Sight of a space                        | Not in battle (reading)                                                       | None                                                                                                           |
| 1     | Vex, Sap, Faerie Fire, Guiding Bolt, Vicious Mockery       | Whose attack                            | Right                                                                         | `weaponMasteryVex`, `weaponMasterySap`, `saveGatedAttackRollAdvantage`, `spellAttackDamage`, `saveGatedDamage` |
| 1     | Divine Favor, Hex, Hunter's Mark                           | Extra damage                            | Right                                                                         | `weaponDamageRider`, `markedDamageRider`                                                                       |
| 1     | Ensnaring Strike, Grease                                   | What the save decides                   | Right                                                                         | `afterHitSaveGatedCondition`, `persistentAreaSaveCondition`                                                    |
| 3     | Blindness/Deafness, Hold Person                            | Sight                                   | **Wrong, never asked**                                                        | `saveGatedCondition`                                                                                           |
| 3     | Enthrall                                                   | Sight                                   | **Wrong, never asked**                                                        | `rollModifier`                                                                                                 |
| 3     | Mind Spike                                                 | Sight, and the effect                   | **Wrong, never asked**, and scene 4                                           | `saveGatedDamage`                                                                                              |
| 3     | Levitate                                                   | Sight                                   | Asked: the reader knows. **Wrong** as above                                   | `controlledVerticalSuspension`                                                                                 |
| 3     | Enlarge/Reduce, Phantasmal Force, Suggestion               | None: they say `caster_can_see`         | Asked. **Wrong** as above                                                     | `creatureSizeIncrease`, `saveGatedPhantasm`, `saveGatedCondition`                                              |
| 3     | Blur, Heat Metal, Ray of Enfeeblement                      | Whose attack                            | Right                                                                         | `perceptionGatedAttackRollDefense`, `objectContactDamage`, `abilityD20TestRollModeSaveGate`                    |
| 3     | Gust of Wind, Moonbeam, Phantasmal Force, Spiritual Weapon | What the save or attack decides         | Right                                                                         | `directionalPersistentArea`, `persistentAreaSaveDamage`, `saveGatedPhantasm`, `spatialMeleeSpellAttackProxy`   |
| 5     | Mass Healing Word                                          | Sight                                   | **Wrong, never asked**                                                        | `directHitPointRestoration`                                                                                    |
| 5     | Haste                                                      | None: it says `caster_can_see`          | Asked. **Wrong** as above                                                     | `compositeTargetBuffWithAftermath`                                                                             |
| 5     | Call Lightning                                             | Sight of a point, what the save decides | Right on both                                                                 | `repeatableAreaSaveDamage`                                                                                     |
| 5     | Wind Wall                                                  | What the save decides                   | Right                                                                         | `persistentAreaSaveDamage`                                                                                     |
| 5     | Remove Curse                                               | The effect                              | **Not in battle**                                                             | None                                                                                                           |

Two sentences outside these classes are native knowledge too: a Construct has
Disadvantage against Shatter, and Entangle spares its caster and can be escaped.
Neither stands in its record, and both play right. The other omissions of
[left-out.json](../../rule-contract/from-surface/left-out.json) I didn't play.
