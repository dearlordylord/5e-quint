# Damage due at the end of a turn meets the battle that the last step left

Two Acid Arrows and Hideous Laughter all act as one creature's turn ends. What
does each damage ask, once a save has ended the spell or an earlier damage has
broken Concentration or dropped the creature?

This page answers violations 5, 8 and 9 of the [record](README.md). The layer is
the Battle Runtime, then Quint. MCP wasn't played by hand. The table of expected
results was committed before the fix (`b211f2596c`), which starts at `a07305e5ef`.

## Rules

- `spells.md:271`, Acid Arrow: "On a hit, the target takes 4d4 Acid damage and
  2d4 Acid damage at the end of its next turn."
- `spells.md:3190`, Hideous Laughter: "At the end of each of its turns and each
  time it takes damage, it makes another Wisdom saving throw. The target has
  Advantage on the save if the save is triggered by damage. On a successful save,
  the spell ends."
- `spells.md:4061`, Phantasmal Killer: "On a failed save, it takes the Psychic
  damage again."
- `rules-glossary.md:1297`: "If two or more things happen at the same time on a
  turn, the person at the game table—player or GM—whose turn it is decides the
  order in which those things happen."

So a save and a damage due at the same turn end have two lawful orders, and the
person whose turn it is chooses. Neither order lets one of them act on the battle
as it was before the other. The project assumptions add nothing: A2 makes the end
of the turn the timing boundary and doesn't order what happens there.

| Order                     | Hideous Laughter, a success, 2 Acid damage                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| The save, then the damage | One save. The spell ends, and the acid triggers none                                                             |
| The damage, then the save | The acid triggers a save with Advantage. After a success the spell has ended, and the turn's own save isn't made |

## The order that the Runtime takes

It never asks for the order, except when a Monk's Self-Restoration is due. It
settles the saves, then the damage that was due anyway, then the damage of the
failed saves. This fix keeps that order. [What asking would need](#what-asking-for-the-order-needs)
is below.

Phantasmal Killer's save and its damage belong together, so the acid between them
is no lawful sequence of its own. Its result still equals a lawful one. If the
acid ends Phantasmal Killer, the result is that of the acid first: the spell deals
nothing. If it doesn't, the two damages add up as in either order.

## Expected questions and results

Every row holds in one run and with a save and restore at each question. "Acid 2,
then 1" is two Acid Arrows whose later damage is 2 and then 1.

| Scene                                                                                                                                                | Questions after the turn's own saves and the dice | Result                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------- |
| Violation 5: the save against Hideous Laughter succeeds, then acid                                                                                   | None                                              | Only the acid's damage                        |
| The save fails. The first acid's save succeeds, then a second acid                                                                                   | One Wisdom save with Advantage                    | The spell ended, both damages                 |
| The save fails, and so does each acid's                                                                                                              | Two Wisdom saves with Advantage                   | The spell goes on                             |
| Violation 8: an Orc at 5 Hit Points, acid 3 and 3                                                                                                    | Relentless Endurance, on the second acid          | 1 Hit Point                                   |
| An Orc at 2 Hit Points, acid 3 and 3, and it uses the trait                                                                                          | Relentless Endurance, on the first acid only      | 0 Hit Points, dying, no failure               |
| A creature with no such trait at 2 Hit Points, acid 3 and 3                                                                                          | None                                              | 0 Hit Points, dying, one failure              |
| The first acid kills outright: 1 of 10 Hit Points, acid 12, then 2                                                                                   | None                                              | Dead. The second acid changes nothing         |
| The first acid kills a creature that the Cleric has warded, and the Cleric holds Bless                                                               | One Concentration save, by the Cleric             | The Cleric shares the first acid only         |
| The first acid kills a creature under Hideous Laughter                                                                                               | None                                              | Dead. It makes no save for the second acid    |
| A Monk orders the acid first, and the acid kills it                                                                                                  | Concentration, if it holds any                    | Dead. It chooses and saves nothing more       |
| Violation 9: a Cleric that holds Bless, the first save fails                                                                                         | One Concentration save                            | Bless ended                                   |
| The same, and the first save succeeds                                                                                                                | Two Concentration saves                           | Bless goes on                                 |
| The Cleric has warded the burning creature and holds Bless. Its first save fails                                                                     | One Concentration save, by the Cleric             | Bless ended, the bond goes on                 |
| Phantasmal Killer's caster has warded the creature. The creature fails the save, and the acid, shared through Warding Bond, breaks the Concentration | One Concentration save                            | Phantasmal Killer deals nothing: it has ended |
| The same, and the caster keeps its Concentration                                                                                                     | Two Concentration saves                           | Both damages                                  |
| Nothing is due                                                                                                                                       | None                                              | The next turn                                 |

Nothing can heal a creature between two due damages: the Runtime offers no
Reaction there ([#1223](https://github.com/dearlordylord/5e-quint/issues/1223)).
Relentless Endurance is the only way that Hit Points rise between them.

## What happens to an answer already given

The turn's own saves and the dice of the damage due anyway are asked together, on
one battle, and may be answered in any order. None of those answers removes
another of those questions. Every later question depends only on answers already
given, with one exception:

- The dice of a failed save's damage are asked beside the question that an
  earlier damage raises. If that damage ends the effect, dice already given stay
  accepted and deal nothing: they answered a question that was open. If they
  weren't given, they are no longer asked, also not beside the question of a later
  damage.

An answer to a question that was never asked is refused, as before. For example,
a second Concentration save sent along with a failed first one is an
`invalidFill`, not silently dropped.

## What changed, and what now catches it

End Turn asked every question from one projection of all the damages, on the
battle before the saves. Now it applies the saves, then takes the damages one at
a time: Resistance die, the spell's save, Concentration, dropping to 0, damage.
The Monk's path already worked this way, and both now use the same steps.
Two creatures that one damage makes save, through Warding Bond, are still asked
together. The Monk's path asks them one by one, as before.

One existing test expected the saves of two damages against one Hideous Laughter
together (`end-turn-answer-checked-when-sent.test.ts`). That can't be right: a
success on the first ends the spell. The test now expects the second save only
after a failure.

- [end-turn-due-damage.test.ts](../../../../../../packages/battle-runtime/src/end-turn-due-damage.test.ts)
  plays the table. The three red tests of the record turned green, live and restored.
- [The Quint model](../../../../../../packages/battle-runtime/battle-runtime-end-turn-due-damage.mbt.qnt)
  states the questions and results from the rules, for one or two arrows, 1 to 12
  Hit Points, Hideous Laughter, Concentration and the Orc's trait. Its three walks
  replay against the Runtime. On the unfixed Runtime each walk fails, one for each
  violation. The earlier end-of-turn models couldn't see the error: the model of
  the turn boundary and Acid Arrow's own model have one damage and no save before
  it.

Not in the model: another order, Massive Damage, Warding Bond and Phantasmal
Killer. The tests play the last three.

## What asking for the order needs

The question `endTurnOccurrenceOrder` exists, and the Monk's path already settles
each occurrence on the battle the one before left. Its type can't be asked
without a Monk: `BattleEndTurnOccurrenceOrderHole.occurrences` must start with
`selfRestoration`, in `battle-state-execution.ts`, in `battle-codecs.ts`, in the
published oracle schemas and in MCP's generated continuation descriptor.

The same boundary offers no Reaction to the damage (#1223). So a readied shot at
Hold Person's caster, due after the acid and before the save, is lost. Settling one
damage at a time leaves a place for that window, but opening it belongs to the
code that suspends a turn for a Reaction.

## What an outside review changed

A review of the first version found that it went on with a creature that an earlier
damage had already killed. `rules-glossary.md:672`: "A dead creature has no Hit
Points". A73: it "makes no rolls, saves, or choices".

```text
A Cleric (36 Hit Points, Bless) has warded a creature with 1 Hit Point of 5
  acid 12, halved to 6     the creature dies. The Cleric takes 6 and saves
  acid 8, halved to 4      before: the Cleric took 4 more and saved again
                           now: nothing, and the Cleric has 30
```

The same check now covers the Monk's ordered path and a creature that an area killed
just before. The review also found that the dice of a spell that had ended were still
asked beside a later acid's question. Both have scenes that fail without the repair.

Two of its points stay as they are:

- A Concentration save is asked also for a damage that drops the creature, where
  either answer ends the spell (`rules-glossary.md:459`). Every damage in Battle does
  this. The question comes from `damage-apply.ts`, so it isn't changed here.
- A Hydra's heads grow back after the due damage, without asking for an order. A157
  decides that: "other end-of-turn damage settles before regrowth."
