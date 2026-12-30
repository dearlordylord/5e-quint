# Several things act as one creature's turn ends

A creature ends its turn in two or more standing areas, or drops there and
leaves the battle. What is still asked, who puts it in order, and whose turn
comes next?

This page answers violations 1 and 2 of the [record](README.md). The layer is
the Battle Runtime, then Quint, then a game through MCP. The tables of expected
results were written from the rules before any code changed.

## Rules

- `spells.md:2902`, Grease: "A creature that enters the area or ends its turn
  there must also succeed on that save or fall Prone."
- `spells.md:2526`, Flaming Sphere: "Any creature that ends its turn within 5
  feet of the sphere makes a Dexterity saving throw, taking 2d6 Fire damage on a
  failed save or half as much damage on a successful one."
- `spells.md:3976`, Moonbeam, asks its save of a creature that "ends its turn
  there".
- `rules-glossary.md:1297`, Simultaneous Effects: "If two or more things happen at
  the same time on a turn, the person at the game table—player or GM—whose turn it
  is decides the order in which those things happen."
- `spells.md:254`, Combining Spell Effects: "the effects of the same spell cast
  multiple times don't combine. Instead, the most potent effect [...] applies while
  their durations overlap." A107 already reads this for areas: castings of one
  spell that hold a creature at once share one save, and "Different spells still
  apply independently."
- `spells.md:2297`, Find Familiar: "When the familiar drops to 0 Hit Points, it
  disappears."
- `playing-the-game.md:889`: "Each participant in the battle takes a turn in
  Initiative order."
- A73: a dead creature "makes no rolls, saves, or choices", and "the remainder of
  that turn passes to the next living participant".

The first three sentences each ask their own save, and the fourth orders them. It
drops none. So the turn is over once each of them is settled, and Initiative then
moves on by one creature.

## Who puts them in order

The person whose turn it is. No fixed order is lawful as a rule of the engine.

| What is due at one turn's end                          | Is the order asked today?                                           |
| ------------------------------------------------------ | ------------------------------------------------------------------- |
| Two areas                                              | Yes, since this repair: the person picks which save to report first |
| An area, and a repeated save such as Hold Person's     | No. The areas come first, then the creature's own saves             |
| A repeated save and a due damage, such as Acid Arrow's | Only when a Monk's Self-Restoration is due                          |

The second row matters. A Paralyzed creature fails the Sphere's Dexterity save
automatically. If it first shakes off Hold Person, it can roll.

## Expected results

A Fighter A has 40 Hit Points. Each failed save against the Sphere or Moonbeam
deals 8. A row holds in one run and with a save and restore at each question and
between two saves. B is the next in Initiative.

| #   | Scene at A's turn end                                                                                       | Questions                               | Result                                          |
| --- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------- |
| 1   | One Wizard's Grease and Sphere, either first                                                                | Both saves, one damage                  | 32, Prone, B's turn                             |
| 2   | A Wizard's Sphere and a Druid's Moonbeam, either first                                                      | Both saves, both damages                | 24, B's turn                                    |
| 3   | Spheres of two Wizards                                                                                      | One save, one damage                    | 32, B's turn                                    |
| 4   | Grease, Sphere and Moonbeam, in any order                                                                   | Three saves, two damages                | 24, Prone, B's turn                             |
| 5   | A stands in the Sphere's reach only, and Grease lies elsewhere                                              | The Sphere's, then End Turn             | 32, not Prone, B's turn                         |
| 6   | Between the two saves                                                                                       | No Move, attack, action or Bonus Action | A's turn is still the current one               |
| 7   | Hold Person on A, Sphere and Grease; the Wisdom save succeeds                                               | Both areas, then one Wisdom save        | 32, Prone, not Paralyzed                        |
| 8   | A has 8 Hit Points. Sphere, then Moonbeam                                                                   | Both saves, both damages                | 0, dying, one failure                           |
| 9   | A has 1 of 7 Hit Points. Sphere, then Moonbeam                                                              | The Sphere's only                       | Dead, B's turn                                  |
| 10  | A's own Sphere and a Druid's Moonbeam. Moonbeam first, A loses the save                                     | Moonbeam's, then Concentration          | 32. The Sphere is gone and asks nothing         |
| 11  | The same, Sphere first, and A loses its Concentration to it                                                 | The Sphere's, Concentration, Moonbeam's | 24                                              |
| 12  | As 10, and A has 8 Hit Points                                                                               | Moonbeam's, then Concentration          | Dying, no failure. The Sphere is gone           |
| 13  | A Warlock may answer the first damage with Hellish Rebuke                                                   | The Reaction, then the second save      | Both damages, whatever the Rebuke did           |
| 14  | Command's Grovel makes A end its turn beside the Sphere                                                     | The Sphere's save and damage            | 32, Prone, B's turn                             |
| 22  | A Sphere, then Spirit Guardians                                                                             | Both saves                              | 40 - 8 - 6 = 26. End Turn, then B's turn        |
| 23  | Grease, and Moonbeam that A entered on this turn. Moonbeam: "A creature makes this save only once per turn" | Grease's only                           | 32, Prone, B's turn                             |
| 24  | An Undead flees under Turn Undead and ends its turn beside a Sphere                                         | The Sphere's save and damage            | The next creature's turn. It doesn't flee twice |
| 25  | As 9, and Hold Person holds A                                                                               | The Sphere's only                       | Dead, B's turn. It makes no Wisdom save         |

The first version of row 12 expected Moonbeam's question only. The Runtime asks a
Concentration save for every damage, also for one that drops the creature, where
either answer ends the spell. The end-of-turn damage model takes that too, so the
row now names the save.

Scenes 22 to 25 were added with the repair, before they ran.

Scene 13 needs a Reaction window at this damage. If the engine opens none
([#1223](https://github.com/dearlordylord/5e-quint/issues/1223)), the repair
must not close the way to it. That window belongs to other work.

| #   | Who drops at its own turn's end                | Next turn                                                     |
| --- | ---------------------------------------------- | ------------------------------------------------------------- |
| 15  | A Cat (familiar), by the Sphere or by Moonbeam | B's                                                           |
| 16  | The Cat, with another area on the battlefield  | B's. The Cat is gone, so nothing more is asked                |
| 17  | A monster that dies                            | B's                                                           |
| 18  | A character that falls Unconscious             | B's                                                           |
| 19  | The Cat, last in the round                     | The first creature's, one round later. Durations go down by 1 |
| 20  | The Cat, and the creature after it is dead     | The one after the dead creature                               |
| 21  | The Cat, and the creature after it is dying    | The dying creature's, with its Death Saving Throw             |

An effect that lasts "until the end of" the Cat's turn has ended in all of these.

## What changed

An area's save was itself the End Turn. Now the one place that ends a turn asks
first whether another area could still act on the creature.

```text
A ends its turn in the Sphere and in Grease
  report the Sphere         save, damage
    another area is due?    yes: the turn stays A's, and is ending
  report Grease             save, Prone
    another area is due?    no: A's own repeated saves and due damage, then B's turn
```

The battle knows no positions. So it can't tell whether A stands in the Grease, and
it offers the report. End Turn answers that no other area holds A. If only one area
is on the battlefield, its save ends the turn as before.

While the turn is ending, the creature has no movement and no action. An area that
has acted isn't offered again, and neither is a second casting of the same spell.
A creature that died or left is asked nothing. A subject that obeys Command or Turn
Undead ends the turn at the same place, so it leaves the areas due too.

For violation 2, End Turn now knows whose turn ends. It used to read that from the
Initiative order, which a removed familiar has already moved on.

## The question that is still not asked

Status: a proposal for the next slice. Nothing below is built, and this branch keeps
the old order without ruling that it is right.

An area and the creature's own repeated save have two lawful orders. The engine takes
one without asking: the areas first. With the numbers of scene 7 and a Dexterity save
that would succeed on a roll:

| Order                                       | The Sphere's Dexterity save         | A ends with |
| ------------------------------------------- | ----------------------------------- | ----------- |
| The areas, then Hold Person's save          | Fails automatically: A is Paralyzed | 32          |
| Hold Person's save succeeds, then the areas | A rolls it, and takes half of 8     | 36          |

The second row can't be played today.

### What it looks like without a Monk

`endTurnOccurrenceOrder` exists for a Monk's Self-Restoration. It lists everything
that is due and takes one full order. Without a Monk one thing is new: the battle
doesn't know the areas in advance. The table names them one report at a time. So one
full order at the start isn't possible, but this is:

1. The table reports an area, or takes End Turn. If something else is due too, the
   battle asks for the order of **this area and all that is still due**.
2. It settles that order **up to and including the area**. What stands after it stays
   due.
3. The next report asks again, with what is left. End Turn asks for the order of the
   rest, and then the turn is over.

```text
A is held, beside the Sphere and in Grease
  report the Sphere    order? [Hold Person, Sphere]
                       A chooses Hold Person first
    Wisdom save        succeeds. A is no longer Paralyzed
    Dexterity save     rolled
  report Grease        nothing else is due, so no order is asked
    Dexterity save
  B's turn
```

Every order can be reached this way. For Sphere, Hold Person, Grease, the person puts
the Sphere first, and Hold Person's save is offered again beside Grease. If only one
thing is due, nothing is asked, as at the start of a turn.

### Who would call it

| Owner                                                                                   | Today                                | What it would need                                                  |
| --------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------- |
| End Turn                                                                                | Asks only for a Monk                 | Ask whenever two or more things are due                             |
| The four areas whose save ends the turn: Grease, Gust of Wind, Flaming Sphere, Moonbeam | Ask their save, then go to End Turn  | Ask the order before their save, and settle what stands before them |
| The reports of Spirit Guardians, Cloudkill, Wall of Fire and the like                   | Settle at once, and the turn goes on | The same, and start the end of the turn                             |
| Command and Turn Undead                                                                 | Leave the turn ending                | Nothing. The next report or End Turn asks                           |

The steps exist. `traverseSeededOutgoingOccurrences` in
`turn-boundary-lifecycle.ts` already settles each occurrence on the battle that the
one before left. It takes a Monk's choice as a required part, which would become one
occurrence like the others.

### The smallest change of the type

```ts
// now
occurrences: readonly [
  { kind: "selfRestoration"; occurrenceId },
  EffectOccurrence,
  ...EffectOccurrence[],
];
// then, the same shape as startTurnOccurrenceOrder
occurrences: readonly [Occurrence, Occurrence, ...Occurrence[]];
// Occurrence is EffectOccurrence, "selfRestoration", or
// { kind: "areaSave"; occurrenceId; areaId; effectRef }
```

The answer, a list of `occurrenceIds`, doesn't change. Three things go with it:

- The question's identity uses the Monk's `sourceProcedureRef`. It would use the
  creature, the round and how often the order was asked at this turn's end.
- `currentTurnResources.endingTurn` remembers only the areas that have acted. It must
  also remember the saves and damage that are settled. A failed save leaves its spell
  on the creature, so it would be asked twice.
- The codec in `battle-codecs.ts`, the MCP save codec and the published oracle schemas
  repeat the fixed first member.

### Open for that slice

- The Monk's list also holds effects that merely expire at the turn's end. A bonus to
  saves that lasts "until the end of" the turn could matter for the order. Whether the
  person orders those too isn't decided.
- Two due damages without any other effect give the same result in most battles.
  Asking always is simpler and matches the start of a turn. Asking only where it
  matters needs a rule for "matters".

## Not covered

- The damage of the Sphere and of Moonbeam opens no Reaction window. In scene 13 the
  Warlock is never asked, so that scene shows only that both areas act.
- Which of two castings of one spell acts. The table picks it by its report. The
  most potent one should ([Combining Spell Effects](#rules)), and the engine doesn't
  compare them for Grease, Flaming Sphere, Moonbeam and Gust of Wind.
- A creature that Spirit Guardians or a similar area has acted on as its turn ends
  can still move and act, if that area is reported first. This was so before.
- A familiar that drops in the middle of its own turn, not at its end. The next
  creature then becomes the current one without the start of its turn. That is in
  `combatant-removal.ts`, and it wasn't played here.
