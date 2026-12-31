# Who decides the order when one damage hurts several creatures

**FAILED by two of the limits set for it, though the rule holds and the owner replaces
copies.** A test in a folder that was out of bounds stays red, and the edits with
tests are 1.8 times the prediction.

Burning Hands hurts a Cleric who concentrates on Bless, and the ally who has that
Bless and concentrates too. If the Cleric saves first and fails, the ally saves
without the 1d4. On the base commit `31a9d12a48` the order in which the table
listed the targets decided, and nobody was told.

Whoever's turn it is now orders the damage, and only when the
order can change how it ends. Scenes 5, 27 and 28 of the frozen fights are right, and
the 24 others are unchanged, with no new row of accepted differences.

The two limits, set in the brief before the work:

- **One test in `lab1349-paid-owner/` stays red.** In `composed-caller.test.ts`,
  "native child return releases a grapple when Ray incapacitates its holder", a Ray
  drops a concentrating Wizard, and the test then answers a Concentration save.
  Scene 5 says that nobody asks for it. Dropping `"save"` from the test's list of
  answers should repair it, untried. The folder was out of bounds, so it was not touched.
- **The edits exceed the prediction.** Production, rulings and registry came to 1.3
  times the predicted lines, within the limit of 1.5. With tests and models the sum
  is 1.8 times. The save that a fall makes void stood in seven Quint models and six
  tests, which the prediction named only in part, and the new tests took twice the
  predicted lines.

Nobody has reviewed this page or the code. The layers are the Battle Runtime, Quint
MBT and one game over the public tools. The Lean core was not changed or run. It may
still ask a dropped creature for the save.

## Rules

- `rules-glossary.md:1297`: "If two or more things happen at the same time on a
  turn, the person at the game table—player or GM—whose turn it is decides the
  order in which those things happen."
- `playing-the-game.md:1170`: "When you create a damaging effect that forces two
  or more targets to make saving throws against it at the same time, roll the
  damage once for all the targets."
- `rules-glossary.md:459`, Concentration: "Your Concentration ends if you have the
  Incapacitated condition or you die."
- `spells.md:810`, Bless: "Whenever a target makes an attack roll or a saving
  throw before the spell ends, the target adds 1d4".
- `spells.md:5880`, Warding Bond: "each time it takes damage, you take the same
  amount of damage."
- [A172](../../../../assumptions/spells-items-weapons-and-classes.md) has the
  creature whose turn it is order the damages, and "the second is damaged on what
  the first damage left". This page keeps that reading and applies it to every
  damage of one event. What a creature owes (its saves, its drop) belongs to its
  own damage, so one order covers both.

## What was built

[`damage-event.ts`](https://github.com/dearlordylord/5e-quint/blob/eab13f2b9dcf79b36f8c0d23241a6eb2aeb172a8/packages/battle-runtime/src/battle-reducer/damage-event.ts)
owns one damage on several creatures. It asks for the order if it matters, then
damages the creatures one at a time. Each stands on the battle that the one before
left. A caller says how one creature is damaged and what it owes. The owner reads
answers and names the first question without one. It doesn't save, restart or know
how play pauses.

```text
order ← ask whoever's turn it is, only for the creatures whose order matters
for each creature in that order
  battle ← its damage, saves, share and drop, on the battle as it is now
```

**When the order matters.** For each pair the owner deals both damages in both
orders, for every way in which the dice and choices can fall. A question with the
same terms gets the same answer in both orders. If some ends differ, the order
matters. No list of spells or effects says so, and a new effect needs no entry.

```text
Cleric blesses the ally, both concentrate, 8 damage each
Cleric first   Cleric fails     → ally saves with 1d20 + Constitution
Ally first                      → ally saves with 1d20 + Constitution + 1d4
Different roll, so its result may differ: ask

The ally doesn't concentrate
Either order   Cleric saves     → same end: don't ask
```

| Event                                                             | Before                                      | Now       |
| ----------------------------------------------------------------- | ------------------------------------------- | --------- |
| Spells with saves, Magic Missile, Ice Knife's burst, Heat Metal   | List order, one shared procedure            | The owner |
| Dragon's Breath, Call Lightning                                   | List order, saves asked on the first battle | The owner |
| Breath Weapon and other features that damage an area              | List order, its own loop                    | The owner |
| Dimension Door's blocked arrival                                  | Always asks, its own loop (A172)            | The same  |
| Explosive Rune of Glyph of Warding                                | List order, saves asked on the first battle | The same  |
| Damage at the start or end of a turn, areas that ask per creature | Not looked at                               | The same  |

`damageLifecycleConcentrationSavingThrowHoles` had 17 production calls in 12 files
and has 14 in 10, as predicted. A single hit doesn't go through the owner. It can
knock out, a Critical Hit counts two failures, and Reactions come in between. With
one creature the owner would add only a loop of one. Ice Knife's shard lost its own
search for saves and uses the shared one.

Two changes come along with the owner. Dragon's Breath and Call Lightning now ask
for Dark One's Blessing and for the end of a charm, which their copy left out. A
test covers the Blessing. And a creature that the damage drops for certain is asked
for no Concentration save by any damage, weapon hits included.

## Prediction against result

| Predicted                                                           | Result                                                                                                                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 550 lines added and 585 removed in production, rulings and registry | 714 and 760. The owner has 333 lines instead of 230, since it has to know the possible answers to each kind of question                                 |
| About 780 lines of tests and models                                 | 1686 added and 239 removed                                                                                                                              |
| 14 calls in 10 files                                                | The same                                                                                                                                                |
| Breaks: a list's order in the state raises a needless question      | Didn't happen                                                                                                                                           |
| Breaks: an answer that a fill set doesn't know                      | Only the spells' fill set                                                                                                                               |
| Breaks: two existing MBT models                                     | Seven: these two, and Cloudkill, Insect Plague, Flaming Sphere, damage at the end of a turn and beams after a drop asked for the void save              |
| Hideous Laughter is a link                                          | Wrong. B's save is skipped if A fails first, but the spell is over then either way. The order changes a question and not the end, so nobody is asked    |
| Not predicted                                                       | The route events that report a fall hung on the void save's answer (`combatant-lifecycle-routes.ts`). They now hang on the first damage roll of the act |

That last repair reports less than before for one case: if a later beam, not the
first damaging one, drops the caster, the route events don't mention it. They are
diagnostic only.

## Judges

- **Frozen fights.** 27 right and 9 wrong, before 24 and 12.
- **Rows 1 to 24** of the table below are in
  [damage-event-order.test.ts](https://github.com/dearlordylord/5e-quint/blob/eab13f2b9dcf79b36f8c0d23241a6eb2aeb172a8/packages/battle-runtime/src/damage-event-order.test.ts),
  live and with a save and restore at each question. It adds a chain of three. Two
  gaps: row 7 isn't played with Dragon's Breath, and the monster of row 19 only live,
  because a saved battle refuses its made-up Stat Block at the first question.
- **Quint.** [The model](https://github.com/dearlordylord/5e-quint/blob/eab13f2b9dcf79b36f8c0d23241a6eb2aeb172a8/packages/battle-runtime/battle-runtime-damage-order.mbt.qnt)
  states from the rules when the order is asked, whom, and which save gets the 1d4.
  Its bridge is green here. On the production code of the base it is red: the battle
  asks A's save where the model asks for the order.
- **Public tools.** [One game](https://github.com/dearlordylord/5e-quint/blob/eab13f2b9dcf79b36f8c0d23241a6eb2aeb172a8/packages/mcp/src/damage-order-played.test.ts)
  from the characters' creation to End Battle, both orders, on the regular and the
  ChatGPT surface. The server stops and opens again before the order, between the
  order and the first save, and between the saves. A wrong order is refused.
- **Mutants.** Each is one change of the production code, run against the new tests,
  the new bridge and the frozen fights. All turned red. The unchanged code was red
  there only in the six restarted frozen fights that ran out of their 5 seconds,
  as on the base.

  | Change                                                                  | New tests | Bridge | Frozen fights |
  | ----------------------------------------------------------------------- | --------- | ------ | ------------- |
  | The list's order instead of the answer                                  | Red       | Red    | Red           |
  | Each save worked out on the battle before the first damage, a weak form | Two tests | Green  | Green         |
  | The same, the strong form                                               | Red       | Red    | Red           |
  | Always asks                                                             | Red       | Red    | Green         |
  | Never asks                                                              | Red       | Red    | Red           |
  | Looks only at pairs, not at what a third creature ends first            | One test  | Green  | Green         |
  | Asks the first creature and not whoever's turn it is                    | Red       | Red    | Red           |
  | Asks a dropped creature for its save                                    | Red       | Red    | Red           |

  The weak form kept the current record of the damaged creature, and Bless stands on
  that record, so only two tests saw it. The strong form also takes the
  creature from the battle before. No order is then asked at all, and the new test
  file stops while it is loaded, as it does if the battle never asks.

## Existing tests that changed

Now asked for the order, and only that answer was added:

- `spell-damage-to-several-creatures`, `own-and-shared-damage`, `breath-weapon-damage`,
  `hunt-areas-violations`, `hunt-areas-lawful`: a Warding Bond or a Protection from
  Energy between two creatures in the area.
- `battle-runtime-dark-ones-blessing`: the Warlock's Temporary Hit Points come before
  or after its own damage.
- `concentration-break-teardown.mbt`, `damage-to-several-creatures.mbt`: Bless or a
  protection in a Cone of Cold and others. Their models already took one order.

No longer asked for a save that a drop makes void, and that answer was removed:
`battle-runtime-eldritch-blast`, `battle-runtime-concentration-and-readied-spells`,
`stat-block-spell-concentration`, `native-healing-scenes`, the Opportunity Attack in
`unit-profile-admission-roll-modifier-and-resistance-spells`, and
`zero-hit-point-mid-resolution`. The models of the seven bridges above follow
`rules-glossary.md:459`. The driver of the frozen fights makes up the answer to the
question that `share-drops-the-caster` no longer asks, so that the battle can
refuse it.

## What the owner could give the questions' names

The `holeId` of a Concentration save names the creature and, for shared damage, whom
it shares with. It has no event in it, so an old answer fits the next damage. The
owner knows the event: the damage roll, the creature, and its place in the order. It
could hand each question `[damage event, creature]`, as the repeated saves against a
condition already have, and fill the field `damageOccurrence`, which says
`untrackedDamage` today. The order's own question is named after the damage roll.
Two castings of Burning Hands have the same name there too. No existing name was
changed.

## What the end of a turn could use unchanged

- The test for whether an order matters. It takes a battle, a list of things that
  happen and a way to do one of them, and doesn't look at what the things are.
- The loop that does them in turn, and the refusal of answers that nobody asked for.

It could not use the question, whose type lists creatures and not effects. There is
one for the end of a turn already, `endTurnOccurrenceOrder`. The possible answers
cover only what damage asks, so a save against Hold Person would count as unknown,
and unknown means that the battle asks. None of this was tried.

## Doubtful cases

They are listed with the expectations below. Play added these:

- If the battle meets a question whose answers it doesn't know, it asks for the
  order. This can be needless, for example for a Dragonborn Ranger's extra damage
  to a creature near its marked target.
- A repeated save that the order adds or removes without changing the end isn't a
  reason to ask, as for Hideous Laughter. If making the save costs something, such
  as a use of a feature, the battle doesn't see it.
- The cost grows with the pairs. One call for ten creatures took about 30 ms without
  links and 80 ms with them, on one developer machine and in one run each.

## Runs

Server folders are `/srv/logs/1349-claude-deo-*`. The last commit with code or tests is
`eab13f2b9d`. After `20b58120a3` only `damage-event-order.test.ts` changed, and a list of the
positions of known words (`authored-id-collision-sites.jsonl`, the same eight words).

| What                                                                                 | Folder or place                                                                              | Result                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New bridge on the base's production code                                             | `b1-base-bridge`                                                                             | Red: asks A's save where the model orders                                                                                                                                                                                          |
| Files that were red on the branch, on the base                                       | `b1-base-fails`                                                                              | The violation tests, `casting-reactions` and the time-outs are red there too                                                                                                                                                       |
| Changed files, two breaths, Dimension Door, Ice Knife, the lab file, the public game | `x5-final`, on `20b58120a3`                                                                  | 790 pass and 21 fail: 12 violation tests and 6 time-outs that are red on the base, 2 more time-outs beside other runs, and the lab test                                                                                            |
| The two more time-outs again                                                         | `heavy`, local                                                                               | The frozen fights pass whole. The new test was split in three and passes                                                                                                                                                           |
| `damage-event-order.test.ts`, types and lint of it                                   | `heavy`, on the last code commit                                                             | 53 pass, no findings                                                                                                                                                                                                               |
| Battle suite, parts 2, 3, 4, 6 and 8 of 8                                            | `x3-rt*`                                                                                     | Only reds of the base and the lab test                                                                                                                                                                                             |
| Battle suite, parts 1 and 7 of 8                                                     | `x1-rt*`, on the earlier `cb39cdb1ac`                                                        | Pass                                                                                                                                                                                                                               |
| Battle suite, part 5 of 8                                                            | `x3-rt5`, on `eab13f2b9d` with only this page and a list of word positions changed beside it | 1405 pass                                                                                                                                                                                                                          |
| MBT, half of all 127 files                                                           | `x3-mbt1`, `x3-mbt2`, `x3-mbt4`                                                              | 231 pass                                                                                                                                                                                                                           |
| MBT files that were red on the branch                                                | `heavy`, local                                                                               | 44 pass                                                                                                                                                                                                                            |
| MCP suite, parts 3, 4, 6 and 7 of 8                                                  | `x3-m*`                                                                                      | 1442 pass                                                                                                                                                                                                                          |
| Mutants                                                                              | `x3-mutants` on `27df716bab`, the strong form in `x6-mutant2` on `b66ee25fb9`                | See above                                                                                                                                                                                                                          |
| Character packages and the opaque oracle                                             | `x3-others`                                                                                  | 926 and 791 pass. Nine tests of the oracle fail, the same as on the candidate                                                                                                                                                      |
| Whole static check, beside the base                                                  | `x3-static`, on `b66ee25fb9`                                                                 | The same checks are green and red as on the base. Red there too: the table-facts check, the MBT inventory and the linter. The linter's eight findings and three unused names in the workspace's type check are in code of the base |

Not run on this code: the other half of the MBT files, parts 1, 2, 5 and 8 of the MCP
suite. Of the MBT files that
mention Concentration, an area spell or a bond, all ran at least once on this branch
(`x1-mbt0` to `x1-mbt3`, on `cb39cdb1ac`), and those that were red were run again.
The Lean comparison was not run.

## Prediction, before any code

This section and the next are as committed in `33b962ab26`, before the first line
of code. The corrections are above, not here.

### When the order matters

Two damages can change each other if, for some way in which the dice and choices
fall, doing them in the other order ends differently. The same question with the
same terms gets the same answer in both orders. A save with another DC or another
added die is another question, so its answer may differ.

By the rules this holds only through these links, from a creature A to a creature B:

1. A's Concentration can end, and what it sustains changes B's damage (Protection
   from Energy, Resistance), a save that B then owes (Bless, Bane), or what the
   damage lets B save against (Hideous Laughter).
2. A can drop to 0 Hit Points, which ends its Concentration without a save, and a
   Warding Bond that it cast on B.
3. A shares B's damage, and its own damage or the share drops it.
4. A's drop gives B Temporary Hit Points (Dark One's Blessing).

Nobody is asked if there is no such link, or if there is one that changes nothing:
the ally with Bless doesn't concentrate, the bond holds in both orders, two
strangers both save. Only creatures with a link are named in the question.

### Files and lines

Production, added and removed:

| File in `packages/battle-runtime/src`                  | Added | Removed | What                                                             |
| ------------------------------------------------------ | ----- | ------- | ---------------------------------------------------------------- |
| `battle-reducer/damage-event.ts` (new)                 | 230   | 0       | The owner: order, then each creature in turn. When order matters |
| `battle-reducer/spell-damage-to-several-creatures.ts`  | 60    | 70      | Becomes the spell's one-creature damage, given to the owner      |
| `battle-reducer/granted-area-save-damage.ts`           | 70    | 330     | Dragon's Breath and Call Lightning use the same, their copy goes |
| `battle-reducer/unit-features.ts`                      | 50    | 50      | Breath Weapon keeps its own one-creature damage, its loop goes   |
| `battle-reducer/spells-resolve-attack-burst.ts`        | 30    | 110     | Ice Knife's shard, one creature, asks like the rest              |
| `battle-reducer/damage-apply.ts`                       | 25    | 5       | A creature that this damage drops owes no Concentration save     |
| Fill sets, routes, the four spell callers              | 45    | 10      | Let the answer through, name the procedure                       |
| `packages/mcp` instruction text, changelog, assumption | 40    | 10      |                                                                  |
| **Sum**                                                | 550   | 585     |                                                                  |

Tests: about 700 lines added (a test file, a Quint model with its bridge, one MCP
game), about 80 changed in existing tests.

### Callers of `damageLifecycleConcentrationSavingThrowHoles`

Today 17 calls in 12 production files, its own file among them. Two files stop
calling it: `granted-area-save-damage.ts` (2 calls) and
`spells-resolve-attack-burst.ts` (1). Expected afterwards: 14 calls in 10 files.

Left as they are:

- `turn-boundary-lifecycle.ts` (3 calls) and `attack-main.ts` are off limits here.
- `glyph-durable-occurrence.ts` (3 calls) is a copy, but its answers come in one
  witness with its own fields and refusals, so the change would be larger than
  the rest together.
- `blocked-teleportation-arrival.ts` has its own loop and always asks, by A172 and
  its Quint model.
- The others damage one creature per call.

### Where it will break

1. Two ends that differ only in the order of a list inside the state would raise a
   question about nothing.
2. An answer that a fill set or a route doesn't know is refused before it is read.
3. A creature that may stay up through Relentless Endurance: whether it owes the
   save isn't known when the save is asked.
4. Existing tests and models that expect the save of a creature at 0 Hit Points.
   `damage-to-several-creatures.mbt` and `concentration-break-teardown.mbt` will
   need the added question.
5. The Lean core repeats the surplus save, so its comparison will differ there.

## Expectations, by hand, before any code

W is the caster and it is W's turn, unless the row says otherwise. The spell deals
8 to each. Everybody has 40 Hit Points unless said. "Order(A, B)" is the question
to the turn's owner, with the creatures that it names. "A: save 10" is a
Concentration save against DC 10, "+1d4" the die of Bless.

| #   | Scene                                                                                           | Questions after the damage roll                                             | End                                       |
| --- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------- |
| 1   | A concentrates on Bless on B, B concentrates. Listed A, B or B, A. Answer A first, A fails      | Order(A, B) to W. A: save 10. B: save 10 without a die                      | Bless over. Both 32                       |
| 2   | The same, A first, A succeeds                                                                   | Order(A, B). A: save 10. B: save 10 +1d4                                    | Both 32                                   |
| 3   | The same, answer B first, in either listing                                                     | Order(A, B). B: save 10 +1d4. A: save 10                                    | Both 32                                   |
| 4   | As 1, with C, who concentrates on something of its own that touches neither                     | Order(A, B) names no C. C's save once, DC 10                                | All 32                                    |
| 5   | As 1, and Bless is on C too, who concentrates                                                   | Order(A, B, C). In the order A, B, C with A failing, neither B nor C has it | All 32                                    |
| 6   | As 5, order B, A, C, A failing                                                                  | B +1d4, then A, then C without                                              | All 32                                    |
| 7   | A concentrates on Bless on B, B doesn't concentrate                                             | No order. A: save 10                                                        | Both 32. Bless over if A fails            |
| 8   | B concentrates and has Bless from somebody outside the area                                     | No order. B: save 10 +1d4                                                   | Both 32                                   |
| 9   | Both concentrate, neither on anything that touches the other                                    | No order. One save each                                                     | Both 32                                   |
| 10  | Nobody concentrates                                                                             | Nothing                                                                     | Both 32                                   |
| 11  | A has 5 Hit Points and concentrates on Bless on B, B concentrates. A first                      | Order(A, B). A isn't asked for a save. B: save 10 without a die             | A dying, Bless over                       |
| 12  | The same, B first                                                                               | Order(A, B). B: save 10 +1d4. A isn't asked                                 | A dying, Bless over                       |
| 13  | A at 4 warded B with Warding Bond. A first                                                      | Order(A, B)                                                                 | A dying, no failure. B 32                 |
| 14  | The same, B first                                                                               | Order(A, B)                                                                 | A dying, one failure. B 36                |
| 15  | A at 40 warded B. Neither concentrates                                                          | No order: the bond holds and the sums are the same                          | A 28, B 36                                |
| 16  | A at 40 warded B and concentrates on something that touches neither                             | No order. A saves for its own damage and, if it kept the spell, for B's     | A 28, B 36                                |
| 17  | A at 40 warded B, concentrates on Bless on B, B concentrates                                    | Order(A, B). A first: A, A for the share if it held, then B with or without | A 28, B 36                                |
| 18  | A concentrates on Protection from Energy (Fire) on B, who doesn't concentrate                   | Order(A, B). A: save 10                                                     | A first and failing: B 32. Otherwise B 36 |
| 19  | As 1, but W is a monster                                                                        | Order(A, B) to W, whom the GM plays                                         | As 1                                      |
| 20  | As 1, but W readied the spell and releases it with a Reaction on C's turn                       | Order(A, B) to C, not to W                                                  | As 1                                      |
| 21  | An answer that misses a creature, repeats one, names a stranger, or comes when nothing is asked | Refused. The same question stands                                           | Nothing changed                           |
| 22  | Row 1, saved to bytes and loaded at each question                                               | The same                                                                    | The same                                  |
| 23  | Dragon's Breath and Breath Weapon in place of Burning Hands, rows 1, 3, 7                       | The same                                                                    | The same                                  |
| 24  | A is an Orc at 5 with Relentless Endurance, concentrates on Bless on B, B concentrates          | Order(A, B). A may stand, so its save is still due if it does               | See the doubtful cases                    |

Doubtful, and what this page chooses:

- **Relentless Endurance and the save.** The Orc owes the save only if it stays up.
  The Runtime asks for the save before the choice. It keeps asking, because at that
  moment the save may be due. The answer has no effect if the Orc drops.
- **Bonuses that only the table knows.** An Aura of Protection ends when its Paladin
  is Incapacitated. If the battle doesn't list the bonus, it can't see that the order
  matters.
- **Reactions afterwards.** Two creatures with Hellish Rebuke react after all the
  damage, in the order of the damages. That order can matter too. Scenes 23 to 25
  leave the reading open, so it isn't asked about.
- **A save for Concentration that is lost anyway.** Rows 15 and 16 count two saves
  of one creature as harmless, since the spell lasts only if both succeed.
- **The dice of the Resistance cantrip** are tried at their lowest and highest value
  only.
- **Longer chains.** A ends B's protection, so B drops, so B's bond with C ends. The
  order is asked if one other damage before it makes a pair matter, not two.
