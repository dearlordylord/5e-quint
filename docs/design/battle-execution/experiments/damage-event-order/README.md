# Who decides the order when one damage hurts several creatures

Burning Hands hurts a Cleric who concentrates on Bless, and the ally who has that
Bless and concentrates too. If the Cleric saves first and fails, the ally saves
without the 1d4. Today the order in which the table listed the targets decides,
and nobody is told.

**Status.** Prediction and expectations only. No code is written yet. Nobody has
reviewed this page.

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

## Prediction, before any code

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
