# Where does play go wrong after a Reaction?

A Reaction pauses somebody's move, attack or spell, and play then returns to
what was paused. This record holds a search for returns that break the rules, at
character levels 1 to 5. It was played against the Battle Runtime at
`5155aac409`. It changes no production code and settles no design question.

**Result.** Three rules are broken. Each shows without any save or load, and the
same after saving and loading at every pause. The other scenes below went as the
rules say.

**Next question.** Do the first two get repaired where they stand, or does the
procedure that replaces the Opportunity Attack and the move take them over? Both
come from the same habit: a second path does the work and leaves a part out. A
walk is checked before the pause and not in full after it, and an attack made as
a Reaction has its own copy of the attack.

## What is broken, the likeliest at a table first

| #   | Scene        | Rule                                            | What happens                        |
| --- | ------------ | ----------------------------------------------- | ----------------------------------- |
| 1   | M6           | A walk that the Speed no longer allows          | The walker goes the whole way       |
| 2   | K2, K3       | Deflect Attacks can redirect a hit reduced to 0 | The question is never asked         |
| 3   | M8, M11, K11 | A Ready response that is offered can be taken   | The battle refuses it with a defect |

### 1. A creature slowed by an Opportunity Attack still walks too far (M6)

B holds a Club and has its Slow mastery, as a level 1 Fighter can. A, with a
Speed of 30, declares a walk of 30 feet that leaves B's reach.

```text
A walks 30 feet
  B's Opportunity Attack hits for 6      A: 40 -> 34 Hit Points
    B uses Slow                          A's Speed: 30 -> 20
  back to the walk
    expected: 30 feet don't fit in 20    A stays, 0 feet spent
    observed: the walk goes on           A has spent 30 feet
```

- `equipment.md:108`: "If you hit a creature with this weapon and deal damage to
  it, you can reduce its Speed by 10 feet until the start of your next turn."
- `playing-the-game.md:939`: "On your turn, you can move a distance equal to
  your Speed or less."
- The SRD doesn't say what becomes of the rest of an interrupted walk. The
  project does. A190: a creature that the attack "drops, slows or knocks Prone so
  that it can't follow its route stays where it is". A160 says that a stopped
  walk spends no movement.

A walk of 20 feet in the same scene is the control: it still fits, and it is
walked. Fear's flight already asks for a new route when a creature is too slow
(`unit-profile-admission-fear.test.ts`). A Ray of Frost that a third creature
releases at the hit gave the same 30 feet in an exploratory run.

From reading: `moverCanStillMove` in `battle-reducer/battle-movement.ts` asks
whether any Speed is left, and compares the cost with it only for Levitate.

### 2. A Monk can't redirect a deflected Reaction attack (K2, K3)

A is a level 3 Monk with Focus Points. B hits A with a Longsword for 8, and
Deflect Attacks takes away more than 8.

| B's attack                        | Expected question after the damage | Observed                 |
| --------------------------------- | ---------------------------------- | ------------------------ |
| On B's own turn (K1, the control) | Redirect?                          | Redirect? B then takes 6 |
| An Opportunity Attack (K2)        | Redirect?                          | None. A's walk goes on   |
| A readied attack (K3)             | Redirect?                          | None. The turn goes on   |

- `classes.md:5178`: "When an attack roll hits you and its damage includes
  Bludgeoning, Piercing, or Slashing damage, you can take a Reaction to reduce
  the attack's total damage against you."
- `classes.md:5180`: "If you reduce the damage to 0, you can expend 1 Focus Point
  to redirect some of the attack's force."

Neither sentence asks whose turn it is. No ruling in `docs/assumptions` limits
the redirect; A86 covers only its damage type. The Monk's Reaction is spent, and
nothing tells the table that the second half of the feature was left out.

From reading: only `attack-main.ts` calls
`resolveAttackDamageReductionZeroDamageRedirectAfterReduction`.
`opportunity-attacks.ts`, which plays every Reaction attack, doesn't.

### 3. A Ready response can't be taken where the same creature is offered another Reaction (M8, M11, K11)

C, a creature with a melee attack, readied its move. B walks out of C's reach.

```text
B walks 10 feet
  Opportunity Attack? C                  the battle waits
    the table reports C's Ready trigger
    Ready? C                             C takes the readied step
      C's route is answered              C's Reaction is spent
    back to "Opportunity Attack? C"      nobody is left who could react
  back to B's walk
    expected: B has walked 10 feet, and its turn goes on
    observed: defect, unsettledSubjectContinuation
```

The defect comes instead of an answer, and the battle stays at its last question.
The table is left with a choice that it was offered and can't finish.

- `rules-glossary.md:1203`: "you choose to move up to your Speed in response to
  it".
- `playing-the-game.md:695`: "When you take a Reaction, you can't take another
  one until the start of your next turn. If the reaction interrupts another
  creature's turn, that creature can continue its turn right after the Reaction."

When A, who isn't the one asked about the Opportunity Attack, takes a readied
step at the same pause, B's walk goes on (the control). It also goes on when C
declines the step (M9). So the failure needs the Reaction that empties the outer
question. The table can avoid it: C passes the Opportunity Attack, and the
trigger is reported after the walk. `rules-glossary.md:1206` puts a readied
Reaction "right after the trigger finishes", which also favors that order, but
the battle offers the other one.

It isn't only the step and not only the walk:

| At the pause                                  | The same creature releases                                                                    | Observed                  |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------- |
| Opportunity Attack? C                         | A step (M8), an attack that misses (M11); an attack that hits and a Dodge in exploratory runs | Defect                    |
| Opportunity Attack? C or D                    | C takes a step, and D is still asked (exploratory)                                            | Right                     |
| Hellish Rebuke? B, after a Longsword's damage | B's step (K11)                                                                                | Defect                    |
| Shield? B, at the Longsword's hit             | B's step (K11, the control)                                                                   | Right: the damage follows |

A Warlock who readied "if it hits me, I step away" meets the third row at level 1.

## What went as the rules say

Every scene ran twice, played through and with a save and a load at each pause.
Unarmored creatures have Armor Class 10. The expected questions, Hit Points and
costs of M1 to M7 were written before their first run. The other scenes were
first played in an exploratory run against an expected outcome, and their exact
order of questions was written down after it. So a wrong but plausible order of
questions there would not stand out.

| Scene | What it shows                                                                                                     | Rule                         |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| M1    | The first of two Opportunity Attacks drops the walker: no second one, no feet spent, and the turn ends            | A160                         |
| M2    | The walker's Hellish Rebuke drops the first attacker; the second still attacks, and the walk is finished          | `playing-the-game.md:695`    |
| M3    | Shield against the first Opportunity Attack makes the second miss too                                             | `spells.md:4914`             |
| M4    | A lost Shield of Faith lets the second attack hit Armor Class 10                                                  | `rules-glossary.md:457`      |
| M5    | A lost Haste stops the walk, and the turn still ends                                                              | `spells.md:3083`             |
| M7    | A readied step provokes an Opportunity Attack from the creature whose turn it is; alive it goes, dropped it stays | `rules-glossary.md:1121`     |
| M9    | A declined readied step leaves the Opportunity Attack on offer                                                    | `rules-glossary.md:1206`     |
| M10   | Dissonant Whispers' flight past two attackers, alive and dropped, with no Reaction left for Hellish Rebuke        | `spells.md:1845`             |
| K1    | Deflect Attacks redirects a hit of the attacker's own turn                                                        | `classes.md:5180`            |
| K4    | Uncanny Dodge halves one Opportunity Attack and not the next                                                      | `classes.md:7087`            |
| K5    | Cutting Words takes all the damage: no Hellish Rebuke. None of it: Rebuke is offered                              | `spells.md:3129`             |
| K6    | A held Ray of Frost and Shield answer one hit, in both orders; the attacker drops                                 | A190                         |
| K7    | A ray at the hit drops the Opportunity Attacker; the hit still deals its damage                                   | A190                         |
| K8    | Shield declined on the first ray and cast on the second                                                           | `spells.md:4914`             |
| K9    | Shield on the caster's own turn takes the turn's one slot; only a cantrip is left                                 | `spells.md:167`              |
| K11   | A readied step at a hit that Shield could answer: the damage still follows                                        | `rules-glossary.md:1206`     |
| K10   | Hellish Rebuke answers Hellish Rebuke                                                                             | `spells.md:3129`             |
| C1    | A countered Bane still ends Bless                                                                                 | `rules-glossary.md:455`      |
| C2    | Counterspell to a spell cast for Ready, with both saves                                                           | `rules-glossary.md:1208`     |
| C3    | Two Rebukes to one Burning Hands; the first drops the caster, the second is a failed Death Saving Throw           | `playing-the-game.md:1241`   |
| C4    | One of two Magic Missile targets casts Shield                                                                     | `spells.md:4914`             |
| C5    | A countered Hellish Rebuke gives its slot back, and the Reaction is wasted                                        | `spells.md:1497`             |
| C6    | A countered Healing Word leaves a slot for Cure Wounds on the same turn                                           | `spells.md:167`              |
| C7    | A second Counterspell ends the spell that withstood the first                                                     | `spells.md:1497`             |
| C8    | A held ray is lost with Concentration at its own trigger, and released when it is kept                            | `rules-glossary.md:1208`     |
| C9    | Shield spends the Reaction that a held ray waits for                                                              | `playing-the-game.md:695`    |
| C10   | Refused answers change nothing, and the lawful ones finish the turn                                               | none; the project's protocol |
| C11   | A caster who spent a slot on this turn can't answer a Rebuke with one                                             | `spells.md:167`              |

Three more scenes went right in exploratory runs and have no test here: a
readied grapple inside an Opportunity Attack pause stops the walk, a dropped
grappler lets go of what it drags, and an attacker dropped by Hellish Rebuke
loses its Extra Attack.

### Does a spell come back whole?

An exploratory run compared spells of level 0 to 3 with themselves. Each was
cast once with nobody able to react. It was then cast again with one creature
able to: Counterspell, Hellish Rebuke, or a Ray of Frost held for the hit, the
failed save, the damage or the casting. The Reaction was declined, or the ray was
released and missed, or it hit, or the Rebuke was taken.

- 69 spells were played to the end, 67 of them with at least one pause. Their
  questions and final battles were the same, apart from what the Reaction itself
  did and the numbers given to effects.
- For Sleep and Thunderwave this holds only without a save. My answers for their
  areas had an extra field, which the saved battle refuses.
- Only declined windows left one more trace, the open legendary action window of
  issue 1288.
- 103 spells weren't compared. Some take no action in battle, and for others the
  run had no answer to a question, such as where an area lies.

The run isn't kept as a test. `action-after-reaction.test.ts` is the kept one of
this kind, for weapons and seven spells.

## Seen on the way, and not counted

- **An Opportunity Attack can't grapple or shove.** `rules-glossary.md:1121`
  allows "one melee attack with a weapon or an Unarmed Strike", and
  `rules-glossary.md:1493` lets an Unarmed Strike "damage, grapple, or shove".
  Only the damage is offered. It isn't a return, and a test would have to invent
  the answer's form, so there is none.
- **A held ray is offered after a hit deflected to 0.** Its trigger is damage,
  and none was dealt. Hellish Rebuke isn't offered after damage that Cutting
  Words took away (K5).
- **A redirect's victim is never offered Hellish Rebuke.** This looks like the
  areas and breath weapons of issue 1223.
- **Deflect Attacks is spent on a Cleave and reduces nothing.** This is
  issue 1337.
- Shield is still offered after Cutting Words turned the hit into a miss. This
  is issue 1453.

## Limits

- The scenes run in the Battle Runtime's tests. None was played over MCP, and
  Quint has no model of the broken ones.
- Set-up errors were found and excluded: answers with extra fields, a target
  that was out of range, and a Rebuke that didn't get its facts about sight.
- The causes given "from reading" were not confirmed by a repair.
- Not played to the end: Feather Fall and Slow Fall after an Opportunity Attack
  ends Fly. The battle does ask what happens to the flier.
- Not tried: Stone's Endurance, Sanctuary, and monsters' own Reactions. The
  SRD has no Absorb Elements, Protection, Interception or Sentinel.

## Run it

```sh
pnpm --dir packages/battle-runtime exec vitest run src/hunt-reactions-movement.test.ts src/hunt-reactions-attacks.test.ts src/hunt-reactions-casting.test.ts
```

12 tests fail and 72 pass. The six failing scenes are M6 at 30 feet, M8 with C,
M11, K2, K3, and K11 at the damage, each in both ways of playing. Don't repair
them by changing what they expect.
