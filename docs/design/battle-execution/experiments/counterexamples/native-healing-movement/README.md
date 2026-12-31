# Does the native Battle Runtime repeat the shared Core's failures?

Mostly not. In the experiment's Core 20 lawful combinations of healing, dying,
durations, movement and control failed
([healing](../../composition-series/healing-and-duration/README.md),
[movement](../../composition-series/movement-and-control/README.md)). The native
Runtime plays 16 of them right. It gets 2 wrong, because it never asks for the
order of two effects at the end of a turn. The other 2 can't be played as
written, because no healing spell can be readied.

Building the same mechanics from real Units found more. The Runtime also leaves
out rules that the two fixture records didn't test: a push or a drag through
Spike Growth hurts nobody, and a melee spell attack can't spare its target.

**Status.** Executed on 29 December 2026 on production code of `d49fc9c7a5`,
layer **Battle Runtime**, through `settleBattleRuntimeTransaction` with catalog
Units. Nothing here ran Quint MBT or MCP. The author wrote both the scenes and
this reading. Nobody else has reviewed them. No production code was changed.

## Results by scene

"Native" is one of: **right**; **wrong** (it answers, and the answer breaks the
rule); **silent** (it leaves a rule out and tells nobody); **not offered** (the
battle says so by not offering the act). Tests are in
[healing scenes][hs], [healing violations][hv], [movement scenes][ms] and
[movement violations][mv]. Each scene has a control beside it.

| Scene                                                                | Fixture Core                           | Native                                                                                        | Rule                                                                                      | Test                        |
| -------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------- |
| False Life, Massive Damage, Healing Word                             | Dies                                   | **Right**: alive at 0, then 6 HP and Prone                                                    | "those points are lost first" [ptg:1255][ptg]                                             | hs, False Life              |
| Warding Bond, Massive Damage, the Cleric's Concentration             | Dies                                   | **Right**: alive at 0, the Cleric takes 10                                                    | "you take the same amount of damage" [spells:5880][spells]                                | hs, Warding Bond            |
| Heroism over older Temporary HP, Concentration                       | Passes, reports a loss of 2 HP         | **Right**: 1 point outlives the spell                                                         | "last until they're depleted" [ptg:1259][ptg]                                             | hs, Heroism                 |
| Relentless Endurance, Concentration on Bless                         | No save when installed last            | **Right**: 1 HP, one save, not Prone                                                          | "you can drop to 1 Hit Point instead" [origins:323][origins]                              | hs, Relentless Endurance    |
| Chill Touch, Relentless Endurance, Healing Word                      | Heals to 9                             | **Right**: stays at 1, heals a round later                                                    | "can't regain Hit Points until the end of your next turn" [spells:964][spells]            | hs, Chill Touch             |
| Chill Touch, knocked out, Healing Word                               | Not in fixture                         | **Right**: stays Unconscious until it regains HP                                              | "remains Unconscious until it regains any Hit Points" [glossary:1006][glossary]           | hs, Chill Touch             |
| Knocked out, Healing Word, arrow                                     | Still Unconscious                      | **Right**: awake, Prone, Disadvantage                                                         | "When this condition ends, you remain Prone" [glossary:1507][glossary]                    | hs, knocked-out creature    |
| Melee hit on a dying creature                                        | One die                                | **Right**: two dice, two failures, death                                                      | "you suffer two failures instead" [ptg:1241][ptg]                                         | hs, Death Saving Throw      |
| Third failure                                                        | Throws                                 | **Right**: dead                                                                               | "On your third failure, you die" [ptg:1235][ptg]                                          | hs, Death Saving Throw      |
| Healing between failures                                             | Passes                                 | **Right**: the count starts again                                                             | "reset to zero when you regain any Hit Points" [ptg:1237][ptg]                            | hs, Death Saving Throw      |
| Readied Cure Wounds between two attacks, or on a dropped grappler    | Never Prone                            | **Not offered**: only damage spells can be readied                                            | "choose the action you will take" [glossary:1203][glossary]                               | hs, a healing spell         |
| Aid, Massive Damage                                                  | Throws                                 | **Right**: 6 left over against 15                                                             | "Hit Point maximum and current Hit Points increase by 5" [spells:297][spells]             | hs, Aid                     |
| Burning and Heroism at one turn start                                | Order not asked                        | **Right**: asked, 11 or 8 HP                                                                  | [Simultaneous Effects][glossary]                                                          | hs, burning                 |
| Acid Arrow and Sleep's second save at one turn end                   | Order not asked                        | **Wrong**: order not asked                                                                    | [Simultaneous Effects][glossary]                                                          | hv, Acid Arrow and Sleep    |
| Acid Arrow, a readied shot at the caster, Hold Person's save         | Order not asked                        | **Wrong**: the save comes first, and the Reaction is **silent**                               | [glossary:1206 and 1297][glossary]                                                        | hv, Ray of Frost readied    |
| Hold Person when its caster drops earlier                            | Not in fixture                         | **Right**: no save is asked                                                                   | "ends if you have the Incapacitated condition" [glossary:459][glossary]                   | hs, Hold Person             |
| Bane, its Concentration save, Hellish Rebuke                         | Installation order                     | **Right** under one reading, see [below](#choices-and-limits)                                 | "immediately after its trigger" [ptg:697][ptg]                                            | hs, Bane                    |
| Ray of Enfeeblement on Hellish Rebuke                                | 1d8 missing                            | **Right**: 8 damage, 4 HP left                                                                | "subtracts 1d8 from all its damage rolls" [spells:4499][spells]                           | hs, weakened Rebuke         |
| Barkskin, Shield of Faith, Bless replacing it                        | AC 15 or 19                            | **Right**: 17 in both orders                                                                  | "Armor Class of 17 if its AC is lower" [spells:726][spells]                               | hs, Barkskin                |
| Opportunity Attack drops a dragging grappler                         | Drags on, if a readied cure acts first | **Right** without the cure: the move stops and the captive is free                            | "if the grappler has the Incapacitated condition" [glossary:842][glossary]                | ms, Opportunity Attack      |
| Spike Growth, Concentration, readied Ray                             | Two results                            | **Right**: save, then Ray                                                                     | "immediately after its trigger" [ptg:697][ptg]                                            | ms, readied Ray             |
| Spike Growth drops the mover, readied Ray, Shield                    | Shield offered                         | **Right**: not offered                                                                        | "You can't take any action, Bonus Action, or Reaction" [glossary:927][glossary]           | ms, readied Ray             |
| Repelling Blast on a grappler                                        | Still grappled when damage is first    | **Right**: ends when the table says out of range                                              | "exceeds the grapple's range" [glossary:842][glossary]                                    | ms, Repelling Blast         |
| Landing beside a readied attack                                      | One d20                                | **Right**: Prone, Advantage                                                                   | "When the creature lands, it has the Prone condition" [glossary:800][glossary]            | ms, readied Mace            |
| Web and Grease of two casters in one move                            | Passes                                 | **Right**: the table reports the entries in its order, and Restrained reaches the second save | [Simultaneous Effects][glossary]                                                          | ms, Web and Grease          |
| Pushed through Spike Growth by Repelling Blast, Shove or Thunderwave | Passes for Thunderwave                 | **Silent**: no damage                                                                         | "2d4 Piercing damage for every 5 feet it travels" [spells:5145][spells]                   | mv, Spike Growth            |
| Dragged through Spike Growth                                         | Passes                                 | **Silent**: only the grappler is hurt                                                         | Same                                                                                      | mv, Spike Growth            |
| Misty Step out of a grapple                                          | Passes                                 | **Wrong**: still Grappled, known as #1165                                                     | "exceeds the grapple's range" [glossary:842][glossary]                                    | mv, Misty Step              |
| Dropping a creature with Chill Touch or Shocking Grasp               | Not in fixture                         | **Silent**: can't be spared                                                                   | "with a melee attack, you can instead reduce the creature to 1 Hit Point" [ptg:1205][ptg] | hv, knocking a creature out |

## The violations, by how likely a low-level table meets them

### 1. Misty Step leaves the caster Grappled (character level 3)

Known as [#1165](https://github.com/dearlordylord/5e-quint/issues/1165). A
grappled Wizard teleports 30 feet and stays Grappled with Speed 0. Many monsters
grapple, and this spell is the usual way out. The fixture passed the scene
because its one procedure for positions also checked grapples.

### 2. A melee spell attack can't spare its target (character level 1)

```text
Orc at 4 HP    Chill Touch [15] hits, damage [7]
  SRD          the Wizard may leave it at 1 HP, Unconscious
  Runtime      asks nothing, the Orc is at 0
```

Chill Touch says "make a melee spell attack" and the SRD says "A few spells also
involve melee attacks" [ptg:1088][ptg]. Shocking Grasp does the same. The choice
is offered only by `attackDamageDispositionHole` in
[attack-damage-apply.ts](../../../../../../packages/battle-runtime/src/battle-reducer/attack-damage-apply.ts),
which weapon and Unarmed Strike attacks reach. In these runs a spell attack
asked only about a replacement such as Relentless Endurance. I found no ruling or issue on this.
A Mace does offer the choice (hs, "knocked-out creature"), and Fire Bolt, a
ranged attack, rightly doesn't.

### 3. A push or a drag through Spike Growth hurts nobody (character level 3)

```text
Spike Growth is up. A Fighter shoves the Orc 5 feet into it.
  SRD          the Orc takes 2d4
  Runtime      the Shove settles with no question about the spikes, 30 of 30 HP
```

The table can't repair it either. The reports that the battle offers between
acts cover other standing areas, not this one (read in
[persistent-area-reports.ts](../../../../../../packages/battle-runtime/src/battle-reducer/persistent-area-reports.ts)).

The same happens with Thunderwave and Repelling Blast over 10 feet. A creature
that walks the same 10 feet is asked for 4d4 (the control). Dragging is the same
gap in another place: the grappler is asked for its own 2d4, and the captive is
never mentioned. The walk's answer has no field for the captive's distance in
the area. Only a Monk 10's Step of the Wind carry has one
(`carriedCreaturePlacement` in
[movement-procedures.ts](../../../../../../packages/battle-runtime/src/battle-reducer/movement-procedures.ts)).

"Moves" doesn't ask who caused the movement, and the area counts what the
creature "travels". [Issue #1406](https://github.com/dearlordylord/5e-quint/issues/1406)
is the nearest record. It lists four walks that skip this damage, but no push and
no drag. The other pushes (the Push mastery, Open Hand, a monster's push) weren't
played. A third creature's grapple after Shove and Thunderwave is a separate,
documented limit (A204, #1421).

### 4. Nobody orders two effects at the end of a turn (character level 3)

```text
Orc's turn ends. Due: Acid Arrow's 2d4 and Sleep's second save.
  Acid first   Sleep "ends on a target if it takes damage". No save. Standing.
  Save first   it fails, falls Unconscious and Prone. The acid wakes it. Prone.
  Runtime      asks for the save and the acid together, always applies the save first
```

"the person at the game table [...] whose turn it is decides the order in which
those things happen" [glossary:1297][glossary]. The Orc's player would choose
the acid and is never asked. The question exists: `endTurnOccurrenceOrder` is
asked when a Monk's Self-Restoration is due, and
[turn-boundary-lifecycle.ts](../../../../../../packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts)
takes the fixed order for everyone else. The start of a turn asks properly.

### 5. Damage at the end of a turn lets nobody react (character level 3)

A Wizard readies Ray of Frost for when the Orc takes damage. Acid Arrow's hit
offers the Reaction. Its damage at the end of the Orc's turn doesn't.
[#1223](https://github.com/dearlordylord/5e-quint/issues/1223) names this gap
from reading the code. This is the first run of it. With 4 it decides the scene
where the Ray would drop Hold Person's caster before the save: the native
Runtime takes the save first and the caster is never shot at.

### A question too many

When damage drops a concentrating creature to 0, the Runtime asks for a
Concentration save that can't matter, because being Incapacitated ends
Concentration. The prediction had no such question. The outcome is right in all
three scenes that met it. Known as item 7 of
[#507](https://github.com/dearlordylord/5e-quint/issues/507).

## What was predicted, and what I got wrong

Questions, Hit Points and conditions were committed before the first run
(`2bfbeba4ce`, `f1b73bf2e5`). The knock-out, burning, readied-Ray and Misty Step
scenes were added after it, each with its prediction. These changes afterwards
corrected my set-up and are not findings:

- Table facts: which spells ask for a willing target, how Hold Person lists its
  target, and that a readied attack asks for its target when released.
- Magmin's Touch deals 2d4 + 2, so the Bard starts the burning scene at 11.
- Incapacitated and Grappled were read from the wrong place in the state.
- The moot Concentration save above was added to the answers.

The scene in which a knock-out by Chill Touch meets Healing Word couldn't be
played, which is how violation 2 was found. A Mace now does the knocking out.

## Choices and limits

- **Bane.** The fixture record calls the Concentration save and the Reaction
  simultaneous. The Runtime asks for the save first. I count that as right, since
  taking damage includes the save and a Reaction comes "immediately after its
  trigger". Under the other reading it is another order that nobody is asked for.
- **Aid ending.** No battle of levels 1 to 5 lasts 8 hours, and Dispel Magic on
  Aid wasn't played. In the source the Runtime takes 5 from the current HP too,
  so they can't exceed the maximum, and a creature with 5 or fewer falls to 0.
  The SRD doesn't say. A183 states the same reading.
- **Falls** are reported by the table. Thunderwave off a ledge is two reports,
  so only the landing was played.
- **Readied healing.** The two fixture sets that need it (Cure Wounds between two
  attacks, and on the dropped grappler) stay unplayed beyond the missing offer.
- **Not played natively:** the captive's lost Concentration while dragged (the
  Runtime deals it no damage), Rebuke ending the spikes in the middle of a push,
  standing up in Grease after Ray of Frost, a shove into Web in the middle of a
  move, Command's Flee through spikes, two overlapping Spike Growths, Fly ending
  in the air, and dragging out of Entangle. All passed in the fixture.

## Reproduce

```sh
cd packages/battle-runtime
pnpm exec vitest run src/native-healing-scenes.test.ts src/native-movement-scenes.test.ts
pnpm exec vitest run src/native-healing-violations.test.ts src/native-movement-violations.test.ts
```

The first command passes all 40 tests. The second fails on purpose: 9 tests are
red and their 5 controls pass.

[hs]: https://github.com/dearlordylord/5e-quint/blob/2bfbeba4cecd034356629d8ce1abece7c429abae/packages/battle-runtime/src/native-healing-scenes.test.ts
[hv]: https://github.com/dearlordylord/5e-quint/blob/5fa5f6477a8e717bb1f5b1c2cc6440afae1748f5/packages/battle-runtime/src/native-healing-violations.test.ts
[ms]: https://github.com/dearlordylord/5e-quint/blob/f1b73bf2e54d828fdd0d8ec11f7a7e57bcba3f8c/packages/battle-runtime/src/native-movement-scenes.test.ts
[mv]: https://github.com/dearlordylord/5e-quint/blob/5fa5f6477a8e717bb1f5b1c2cc6440afae1748f5/packages/battle-runtime/src/native-movement-violations.test.ts
[ptg]: ../../../../../../.references/srd-5.2.1/playing-the-game.md
[spells]: ../../../../../../.references/srd-5.2.1/spells.md
[origins]: ../../../../../../.references/srd-5.2.1/character-origins.md
[glossary]: ../../../../../../.references/srd-5.2.1/rules-glossary.md
