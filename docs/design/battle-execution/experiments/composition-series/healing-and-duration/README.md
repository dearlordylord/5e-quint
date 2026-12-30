# Healing, dying and ending effects against the shared Core

Can independently written rules for healing, dying, durations, Concentration
and resources share the Core in [ordered-hit/core.ts](../../ordered-hit/core.ts)
without knowing about one another? For 15 of the 17 sets below, no. A level 1
Wizard under False Life dies from a hit the SRD says they survive. A
knocked-out creature stays unconscious after Healing Word. Nobody is asked
which of two turn-boundary effects comes first.

**Status.** These are executed fixture results on `5155aac409`. They describe
the experiment's Core. Production stays native, and the native Runtime already
owns most of the missing concepts (see [below](#who-owns-this-today)). Nothing
here ran Quint MBT or MCP. The concepts named as missing are this author's
suggestions and have not been reviewed or accepted.

## What ran

Each rule in [rules.ts](rules.ts) is written the way its own author would write
it, through the Core's exported operations, knowing the general rules and its
own text. [cases.ts](cases.ts) holds the questions, dice, Hit Points and costs
that the SRD requires. Commit `f6dcadb20f` froze them before the first run and
none was changed afterwards. Five `removal` controls were added after that run.

Attacks go through `resolveAttack`, which calls Battle Runtime's
`resolveOrderedHit`. The other cases use the Core's `applyDamage`, `heal` and
`update`. So the layer is **fixture Core** in every row, marked "hit" where the
shared ordered hit takes part. Turn boundaries, admission, range, sight and
earlier casts are supplied by the fixture.

The level is the lowest at which a character can have the mechanics. The other
creatures are supplied. All dying creatures are characters, so Monster Death
does not apply.

| #   | Set                                                                  | Level | Layer   | First failure, or pass                                                                                                                  | Control                                                                                    | Missing concept                                                            |
| --- | -------------------------------------------------------------------- | ----: | ------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 1   | False Life, attack, Massive Damage, Healing Word                     |     1 | hit     | 11 damage at 3 of 8 HP with 7 Temporary HP: **dead**, should be alive at 0. Healing Word then restores 0, should restore 6              | Without False Life the death is right: pass                                                | A step before Hit Points are lost                                          |
| 2   | Warding Bond, fall, Massive Damage, Concentration on Bless           |     3 | fixture | 20 damage at 5 of 14 HP, halved to 10: **dead**, should be alive at 0. The Cleric's share and the end of Bless and the bond are right   | Without Resistance: pass                                                                   | Same as 1                                                                  |
| 3   | Heroism, leftover False Life, Concentration, turn start              |     1 | hit     | Visible state **passes** for both answers to "keep 2 or take 3?". The Core still reports 2 HP lost, should be 0                         | Remove the refund: 7 HP instead of 9                                                       | Same as 1. Damage taken and HP lost differ                                 |
| 4   | Relentless Endurance, Concentration on Bless, dropping to 0          |     1 | hit     | Installed last: Bless ends with **no save asked** and the Orc is Prone. Installed first: pass                                           | Without Relentless Endurance: pass. Removed from the passing order: diverges               | Replacement of the drop to 0                                               |
| 5   | Chill Touch, Relentless Endurance, Healing Word                      |     1 | hit     | Healing Word takes the Orc from 1 to **9 HP**, should regain 0                                                                          | Without the prohibition: pass                                                              | Healing that rules can prevent                                             |
| 6   | Knocked out at 1 HP, Healing Word, Prone, Hellish Rebuke             |     1 | hit     | After Healing Word the creature is **still Unconscious**, so the next arrow is rolled normally, should be at Disadvantage               | Without the knock-out: pass                                                                | Consequences of regaining Hit Points                                       |
| 7   | Melee hit on a dying creature, failed saves, readied Cure Wounds     |     1 | hit     | The damage question asks for **one die**, should be two. The second failure and the death are out of reach                              | An arrow from range, one failure, the readied cure works: pass                             | Critical Hit as a fact of the hit and its damage                           |
| 8   | Third failed Death Saving Throw, Healing Word                        |     1 | fixture | **Throws** `Creature effects cannot change Hit Points or death`                                                                         | From no earlier failures: pass                                                             | Death by a rule other than damage                                          |
| 9   | Healing Word between failures, a new drop, damage at 0               |     1 | hit     | **Pass**: one failure, not three                                                                                                        | Remove the reset: the third failure is reached                                             | None, but see [the limit](#what-the-passes-do-not-show)                    |
| 10  | Readied Cure Wounds between two attacks of one creature              |     1 | hit     | Cure installed first: the target is **never Prone**, so the second attack loses Advantage. Dying installed first: pass                  | Remove falling Prone: diverges                                                             | Falling Unconscious completes before other responses                       |
| 11  | Aid, Massive Damage, Aid ending                                      |     3 | fixture | Casting Aid **throws** the same error as 8                                                                                              | Without Aid, 15 damage at 4 of 10 HP kills: pass                                           | A maximum that effects raise and lower                                     |
| 12  | Burning and Heroism at the start of one turn                         |     1 | fixture | The order is **never asked**. Heroism first leaves 4 HP, burning first leaves 1                                                         | Order given: both pass. Without burning: pass. Remove Concentration: diverges              | A turn boundary that collects what is due and asks the order               |
| 13  | Acid Arrow and Sleep's second save at the end of one turn            |     3 | fixture | The order is **never asked**. Acid first owes no save. Save first leaves the sleeper Prone                                              | Order given: both pass. Without acid: pass. Remove Sleep's ending: a stale save is asked   | Same as 12                                                                 |
| 14  | Acid Arrow, a readied shot that drops the caster, Hold Person's save |     3 | hit     | The order is **never asked**. Acid first ends the spell before its save                                                                 | Order given: both pass. Without acid: pass. Remove Concentration: a stale save is asked    | Same as 12                                                                 |
| 15  | Bane, its Concentration save and Hellish Rebuke after one damage     |     2 | fixture | The Core runs them in **installation order** and asks nobody. With Rebuke first supplied, Bane's die is **missing from the save**       | Order given, Concentration first: pass. Without Bane: pass. Remove Concentration: diverges | An order among damage responses, and a saving throw other rules can change |
| 16  | Ray of Enfeeblement on a creature that rebukes its caster            |     3 | hit     | The 1d8 is **never subtracted**. The caster drops to 0, should keep 4 HP and make a Concentration save                                  | Without the ray: pass                                                                      | One damage roll for hits and everything else                               |
| 17  | Shield of Faith, Barkskin, Bless replacing the first, attack         |     3 | hit     | After Shield of Faith ends, AC is **15**, should be 17, and a 16 hits. Barkskin cast first gives **19**, should be 17, and an 18 misses | Without Barkskin: pass                                                                     | AC computed from the active effects                                        |

17 sets, 57 runs. Of the 27 runs that state what the SRD requires, 5 pass and
22 diverge. All 14 runs without the rule in question pass, and all 8 removals
diverge. Of the 8 runs given an order, 7 pass and one fails on Bane's die. The
exact divergences are in [first-divergences.json](first-divergences.json).

## The most valuable failures

### 1. Damage has no step before Hit Points are lost

```text
False Life [1,2]          7 Temporary HP, 3 of 8 HP
swing [12] damage [5,3]   11 damage
  SRD    11 - 7 = 4, then 4 - 3 = 1 left over, 1 < 8, alive at 0 HP
  Core   11 - 3 = 8 left over, 8 = 8, dead, 7 Temporary HP untouched
```

`DamageApplication.resolve` subtracts Hit Points and settles death in one
write, then runs `damageTaken`. An author's only way to absorb damage is to
heal the loss back. That works in set 3 because the Bard stays above 0. It
cannot undo a death (1, 2). When the drop to 0 is itself replaced, or has
general consequences, the result depends on which rule was installed first (4,
10).

What seems to be missing is one application with named stages: adjust the
damage, spend Temporary Hit Points, let a rule replace the drop to 0, write,
then settle falling Unconscious. Only then do other rules respond. The receipt
needs both amounts. Warding Bond and the Concentration DC use damage taken.
Falling and failures use HP lost.

### 2. Damage is the only change to Hit Points that rules can see

`heal` consults nobody and tells nobody. Chill Touch's author can record "can't
regain Hit Points" but only every healer could honor it (5). The knock-out's
author never learns that the creature regained Hit Points (6). Testing for "HP
above 1" would wrongly put the creature back to sleep when later damage brings
it to 1 again. Relentless Endurance has to be written as healing 1, which Chill
Touch must not stop, so the two rules conflict as soon as `heal` can be
prevented.

The guard that stops effects from editing Hit Points also stops the two rules
that need it. A third failure cannot kill (8), and Aid cannot be cast (11). The
guard is right to refuse arbitrary writes. It needs named procedures beside
damage: regain, die, change the maximum.

### 3. Nobody chooses the order of simultaneous effects

The Core asks for an order only among the items of one hit. Responses to damage
run in installation order (15) and turn boundaries do not exist (12 to 14).
Sets 12 to 14 pass in both orders once the order is supplied. Each author
checks that their own effect is still there when its turn comes, and that is
enough to drop an obsolete save. The gap is therefore narrow: collect what is
due, ask the creature whose turn it is, and let each item check itself.

## The rules behind each expectation

Links point to the SRD 5.2.1 text used.

- **Temporary Hit Points (1, 3, 12).** "If you have Temporary Hit Points and
  take damage, those points are lost first, and any leftover damage carries over
  to your Hit Points." [playing-the-game.md:1255](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1255)
  "If you have Temporary Hit Points and receive more of them, you decide whether
  to keep the ones you have or to gain the new ones." [:1263](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1263)
  "Temporary Hit Points last until they're depleted or you finish a Long Rest".
  [:1259](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1259)
  Heroism does not say otherwise, so the last point in set 3 outlives the spell.
- **Massive Damage (1, 2, 11).** "When damage reduces a character to 0 Hit Points
  and damage remains, the character dies if the remainder equals or exceeds their
  Hit Point maximum." [:1221](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1221)
- **Dying (7, 8, 9).** "If the damage is from a Critical Hit, you suffer two
  failures instead." [:1241](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1241)
  "On your third failure, you die." [:1235](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1235)
  "The number of both is reset to zero when you regain any Hit Points or become
  Stable." [:1237](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1237)
- **Dead (1, 8).** "A dead creature has no Hit Points and can't regain them unless
  it is first revived by magic". [rules-glossary.md:672](../../../../../../.references/srd-5.2.1/rules-glossary.md#L672)
- **Unconscious (7, 10, 13).** "Any attack roll that hits you is a Critical Hit if
  the attacker is within 5 feet of you." [:1515](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1515)
  "When this condition ends, you remain Prone." [:1507](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1507)
- **Knocked out (6).** "The creature remains Unconscious until it regains any Hit
  Points". [:1006](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1006)
  The arrow comes from beyond 5 feet, so Prone gives Disadvantage. [:1191](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1191)
- **Concentration (2, 3, 4, 12, 14 to 17).** "If you take damage, you must succeed
  on a Constitution saving throw to maintain Concentration." [:457](../../../../../../.references/srd-5.2.1/rules-glossary.md#L457)
  "Your Concentration ends if you have the Incapacitated condition or you die."
  [:459](../../../../../../.references/srd-5.2.1/rules-glossary.md#L459)
  "You lose Concentration on an effect the moment you start casting a spell that
  requires Concentration". [:455](../../../../../../.references/srd-5.2.1/rules-glossary.md#L455)
- **Order (12 to 15).** "If two or more things happen at the same time on a turn,
  the person at the game table—player or GM—whose turn it is decides the order in
  which those things happen." [:1297](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1297)
- **Warding Bond (2).** "it has Resistance to all damage. Also, each time it takes
  damage, you take the same amount of damage." [spells.md:5880](../../../../../../.references/srd-5.2.1/spells.md#L5880)
  "The spell ends if you drop to 0 Hit Points". [:5882](../../../../../../.references/srd-5.2.1/spells.md#L5882)
- **Relentless Endurance (4, 5).** "When you are reduced to 0 Hit Points but not
  killed outright, you can drop to 1 Hit Point instead." [character-origins.md:323](../../../../../../.references/srd-5.2.1/character-origins.md#L323)
- **Chill Touch (5).** "it can't regain Hit Points until the end of your next
  turn." [spells.md:964](../../../../../../.references/srd-5.2.1/spells.md#L964)
- **Aid (11).** "Each target's Hit Point maximum and current Hit Points increase by
  5 for the duration." [:297](../../../../../../.references/srd-5.2.1/spells.md#L297)
- **Heroism (3, 12).** The creature "gains Temporary Hit Points equal to your
  spellcasting ability modifier at the start of each of its turns." [:3160](../../../../../../.references/srd-5.2.1/spells.md#L3160)
- **Burning (12).** "A burning creature or object takes 1d4 Fire damage at the
  start of each of its turns." [rules-glossary.md:367](../../../../../../.references/srd-5.2.1/rules-glossary.md#L367)
- **Acid Arrow (13, 14).** "2d4 Acid damage at the end of its next turn." [spells.md:271](../../../../../../.references/srd-5.2.1/spells.md#L271)
- **Sleep (13).** "until the end of its next turn, at which point it must repeat
  the save." "The spell ends on a target if it takes damage". [:5020](../../../../../../.references/srd-5.2.1/spells.md#L5020)
- **Hold Person (14).** "At the end of each of its turns, the target repeats the
  save, ending the spell on itself on a success." [:3216](../../../../../../.references/srd-5.2.1/spells.md#L3216)
- **Bane (15).** "Whenever a target that fails this save makes an attack roll or a
  saving throw before the spell ends, the target must subtract 1d4 from the attack
  roll or save." [:697](../../../../../../.references/srd-5.2.1/spells.md#L697)
- **Ray of Enfeeblement (16).** "it also subtracts 1d8 from all its damage rolls."
  [:4499](../../../../../../.references/srd-5.2.1/spells.md#L4499)
- **Barkskin (17).** "the target has an Armor Class of 17 if its AC is lower than
  that." [:726](../../../../../../.references/srd-5.2.1/spells.md#L726)

**Where the text is open.** Set 15 treats the Concentration save and the Reaction
as simultaneous. One could also read "a Reaction takes place immediately after its
trigger" ([playing-the-game.md:697](../../../../../../.references/srd-5.2.1/playing-the-game.md#L697))
as putting the save first, because the save is part of taking damage. I recommend
the first reading, since both start from the same event. Under the second, the
missing question disappears but the Core still lets installation order decide.
Bane's missing die then needs another example, because Bane may already be over.

When Aid ends below the raised maximum, the text does not say whether current HP
also drops by 5. The native Runtime deducts it. Both Aid cases avoid the question:
the creature is at 0 or at full Hit Points, where the readings agree.

## What the passes do not show

- **Set 9** passes because its author resets the failures at the next drop from
  above 0. In between, the stale count of 2 is still stored. Set 6 is the case
  where waiting for the next drop is too late.
- **Orders given to 12 to 14** come from the fixture. They show that the pieces
  compose, not that the Core can find or order them.
- **Rule state** such as Temporary Hit Points is kept in fields the Core's
  `Creature` type does not declare. Writing them compiles. Reading them back needs
  a cast. [limits.ts](limits.ts) records this and eight other things the types do
  not offer, and stops compiling once one of them is added.
- Stabilising, Second Wind, Lay on Hands, the end of Mage Armor and expiry by the
  clock did not run.

## Who owns this today

Read in the source, not executed here. The native Runtime computes absorption
before the loss (`hpDamageProjection`), prevents healing
(`hitPointRegainPrevented`), resets death saves and ends a knock-out on healing
(`battleCreatureStateAfterHitPointIncrease`), changes the maximum
(`applyHitPointMaximumIncrease`), all in
[damage-apply.ts](../../../../../../packages/battle-runtime/src/battle-reducer/damage-apply.ts),
collects AC in
[armor-class-collector.ts](../../../../../../packages/battle-runtime/src/battle-reducer/armor-class-collector.ts),
and has start-of-turn and end-of-turn order questions
(`BattleStartTurnOccurrenceOrderHole`, `BattleEndTurnOccurrenceOrderHole` in
[battle-state-execution.ts](../../../../../../packages/battle-runtime/src/battle-state-execution.ts)).
`resolveNonHitDamage` leaves the write to its host, so a native host can keep
these stages. A Core that takes over the write itself would have to supply them.

## Reproduce

From the repository root:

```sh
dir=docs/design/battle-execution/experiments/composition-series/healing-and-duration
pnpm exec tsx "$dir/run.ts"
pnpm exec tsx "$dir/run.ts" --only false-life-massive-damage
```

The run exits nonzero if a control stops behaving as a control or a first
divergence differs from the recorded one. After a Core change, compare the
output, then rewrite the record with `--record`.
