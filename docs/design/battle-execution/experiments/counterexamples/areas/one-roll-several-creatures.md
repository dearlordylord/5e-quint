# One spell damages several creatures, and the first changes what the next one faces

A Cleric at 4 Hit Points has warded a Fighter with Warding Bond. Burning Hands
burns both for 8. Who has Resistance, who shares damage, and who is offered
Relentless Endurance, if the Cleric is burned first?

This page answers violation 4 of the [record](README.md) and violation 6 of the
[Concentration record](../concentration/README.md). The layer is the Battle
Runtime, then Quint. MCP wasn't played by hand. The expected results below were
committed before the fix.

## What is simultaneous, and what follows in order

| Step                                                     | How it goes                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------- |
| The creatures in the area, or the darts at each          | Fixed at the casting                                                |
| The saves against the spell                              | All of them, on the battle before any damage                        |
| The damage roll, with what lowers its caster's rolls     | Once for all                                                        |
| What the roll does to a creature, and what comes with it | One creature at a time, each on the battle that the one before left |
| Reactions to the damage                                  | After the last creature is damaged, as before                       |

"What comes with it" is everything that the damage of that one creature causes:
its Resistance, its Resistance die, the damage that others share, each
Concentration save, a drop to 0 Hit Points, and the spells that end by it.

- `playing-the-game.md:1170`: "When you create a damaging effect that forces two
  or more targets to make saving throws against it at the same time, roll the
  damage once for all the targets."
- `spells.md:3655`, Magic Missile: "The darts all strike simultaneously, and you
  can direct them to hit one creature or several."
- `rules-glossary.md:1297`: "If two or more things happen at the same time on a
  turn, the person at the game table—player or GM—whose turn it is decides the
  order in which those things happen."
- `spells.md:5880`, Warding Bond: "it has Resistance to all damage. Also, each
  time it takes damage, you take the same amount of damage." `spells.md:5882`:
  "The spell ends if you drop to 0 Hit Points".

The SRD doesn't say whether what the damage to one creature ends still protects
the next. There are two readings.

1. **One instant.** Every creature is damaged on the battle before the spell. The
   Fighter keeps its Resistance and takes 4. The bond was there at that instant,
   so the Cleric owes the 4 that the Fighter took as well.
2. **One creature after another**, in the order that `rules-glossary.md:1297`
   gives to the person whose turn it is.

This page takes the second. [A172](../../../../../assumptions/spells-items-weapons-and-classes.md#a172-dimension-doors-blocked-arrival-is-one-damage-roll-and-the-table-says-when-an-arrival-is-blocked)
already rules so for Dimension Door, whose damage is also one roll at one moment:
"the second is damaged on what the first damage left". Dragon's Breath, the
Explosive Rune and a moving Cloudkill already deal their damage this way. The
Runtime followed neither reading for the other spells: the Fighter kept the
Resistance, and the Cleric didn't pay for it.

No new question asks for the order. It is the order in which the table lists the
creatures in the area, the darts, or the creatures that touch the hot metal.

## Expected questions and results

A warded B, unless the row says otherwise. The roll deals 8 to each. Both have at
most 40 Hit Points. Every row holds in one run, and with a save and restore at
each question. "Endures" uses Relentless Endurance.

| Scene                                                                              | A before B                                                         | B before A                                                    |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------- |
| A at 4: Burning Hands, Fireball, the burst of Ice Knife, Magic Missile, Heat Metal | A dying, no failure. B 40 - 8 = 32                                 | A dying, one failure. B 40 - 4 = 36                           |
| Nobody drops                                                                       | A 40 - 8 - 4 = 28, B 36                                            | The same                                                      |
| A is an Orc at 10, or at 4 with 6 Temporary Hit Points, and endures                | Asked at the shared 4. A 1, B 36                                   | Asked at its own 8. A 1, B 36                                 |
| A is an Orc at 5 and endures                                                       | Asked at its own 8. The bond holds, so the shared 4 drops it. B 36 | Asked at its own 8. A 1, B 36                                 |
| The same, and it declines                                                          | One question. The bond ends: B 32                                  | One question. A dying, no failure. B 36                       |
| A is an Orc at 5, one dart of 4 at A, two at B                                     | Asked at the shared 4. A 1, B 36                                   | Asked at its own 4. A 1, B 36                                 |
| A at 4, B an Orc with 4 of 4                                                       | B takes 8 and is killed outright: no question                      | B takes 4 and is asked. A dying, one failure                  |
| A at 4 of 8                                                                        | A dying, no failure. B 32                                          | The shared 4 drops A, and its own 8 kills it. B 36            |
| No bond. A concentrates on Protection from Energy (Fire) on B, and loses it        | B 32                                                               | B 36                                                          |
| The same, and A keeps it                                                           | B 36                                                               | B 36                                                          |
| No bond. A concentrates on Resistance (Fire) on B, and loses it                    | No die is asked. B 32                                              | The die is asked and lowers B's damage                        |
| No bond. A concentrates on Hideous Laughter on B, and loses it                     | B isn't asked for a save against it                                | B is asked, with Advantage, and then A saves                  |
| A also concentrates on Bless, and fails its first save                             | One save. A 28, B 36                                               | The same                                                      |
| A at 4 of 100, B at 100 of 100 concentrates, the roll is 48                        | B's save is for 48: DC 24                                          | B's save is for 24: DC 12                                     |
| A at 4, B knows Hellish Rebuke                                                     | B is offered the Rebuke, at 32                                     | B is offered the Rebuke, at 36                                |
| Nobody drops, and both know Hellish Rebuke                                         | A is asked, then B, after all the damage                           | B is asked, then A                                            |
| A at 1, the roll is 3, B saves for half (1)                                        | B takes 1 and is offered the Rebuke                                | B's 1 is halved to 0: no damage, no share, no Rebuke. A dying |

## What changed, and what now catches it

Four procedures worked out every damage, and every question about it, on the
battle before the first damage, and then dealt the damage in turn: spells with
saves, Magic Missile, the burst of Ice Knife, and Heat Metal. Now all four hand
one roll to one procedure, `dealSpellDamageToSeveralCreatures`, which takes the
creatures one at a time: Resistance die, saves that the damage triggers,
Concentration, the drop to 0, the damage and what others share of it.

```text
Orc Cleric at 10 warded a Fighter at 40, 8 damage, Orc first
Before   save, roll                       Orc 0, dying   Fighter 36
Now      save, roll, choice at the 4      as chosen      Fighter 36
```

So the questions about two creatures come one after the other, also where the
answers don't affect each other. An answer to a question that was never asked is
refused, as before.

Two gaps closed with it, since one procedure asks for all four: the burst of Ice
Knife and Heat Metal never asked for the die of the Resistance cantrip.

- [spell-damage-to-several-creatures.test.ts](../../../../../../packages/battle-runtime/src/spell-damage-to-several-creatures.test.ts)
  plays the table, live and restored. The red tests of both records turned green.
- [The Quint model](../../../../../../packages/battle-runtime/battle-runtime-damage-to-several-creatures.mbt.qnt)
  states the questions and results from the rules, for Burning Hands, Ice Knife
  and Magic Missile in either order, under Warding Bond or Protection from Energy,
  with the trait and with Bless to lose. Its two walks replay against the Runtime.
- Three existing checks expected the old behaviour. The scene of Protection from
  Energy in `hunt-areas-lawful.test.ts` now plays both orders. The model of a
  broken Concentration asked both casters in a Cone of Cold at once, and left out
  the d4 of a Bless that the first save ends, a known error of the Runtime
  ([#1593](https://github.com/dearlordylord/5e-quint/issues/1593)). It now takes
  the two in the order they are struck and compares that d4.
  A test of Magic Missile and Warding Bond asked the bond's caster for its
  Concentration before the struck creature's own save against Hideous Laughter.
  They come the other way round now: by A172 the shared damage follows.

Not in the model: Temporary Hit Points, Massive Damage, Reactions, Heat Metal and
the other spells that a creature can lose. The tests play the first four.

## Seen next to it, and not fixed

Ice Knife's shard hits a creature under the Resistance cantrip for Piercing. The
Runtime doesn't ask for the 1d4, and the hit deals nothing: 40 Hit Points stay 40
after a 10, where 40 - (10 - 1d4) is due. Without the cantrip the same hit leaves 30. One run on
the base showed both. The hit is a damage to one creature, so it isn't part of
this fix.
