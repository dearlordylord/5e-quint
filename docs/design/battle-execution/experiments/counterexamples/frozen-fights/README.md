# The Battle Runtime plays 24 of the 36 frozen fights right and 12 wrong, and 27 after two repairs

The body is about `5615864e6f`. Scenes 9, 10 and 12 have been
[repaired since](#after-the-two-repairs-inside-a-hit) on `claude/1349-fix-inside-hit`.

None is unplayable. Three of the 12 test an order that the SRD leaves open, and
the battle plays another one. The other nine have six causes. The
[scenes](../../rule-contract/expectations/README.md) were worked out by hand from the
SRD, and only throw-away prototypes had played them.

**Next question.** What does a new Core have to beat? It must keep the 24, among
them every scene in which Shield, Uncanny Dodge, Graze, Warding Bond and
Concentration meet on a plain hit. The native engine loses where one moment
holds two things and somebody must order them, or where a change outside the hit
has to act before the hit ends.

**Evidence.** Battle Runtime, played through the host transaction
(`settleBattleRuntimeTransaction`) with catalog Units, on `5615864e6f` (the integration branch). Quint and MCP
play were not run. Before the scene starts, every spell is cast, every save
failed and every turn ended through the same transaction. One fact is written
into the state: a Reaction that `start` calls spent. The author of the driver
judged the results. Nobody else has reviewed them. No scene was edited, and I
found no scene that contradicts the SRD.

## What is wrong, the likeliest at a low-level table first

Classes: **a** is a wrong result, **b** a missing or surplus option or question.
"First level" is the lowest at which one party can have the parts.

| Scenes     | Class | First level | Smallest scene                                                                                             | What the battle does                                                                                                                                                                                                                                                                                     | Owner                                                                                                                                                                                                                  |
| ---------- | ----- | ----------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5          | b     | 1           | A Cleric at 1 Hit Point concentrates on Bless and is hit                                                   | It asks the Cleric for a Concentration save, although the drop to 0 has ended Concentration. The answer changes nothing. The concentration record (`counterexamples/concentration` on `docs/1349-claude-records`) saw it and did not count it, and existing tests expect the question                    | `damageLifecycleConcentrationSavingThrowHoles` in `damage-apply.ts`                                                                                                                                                    |
| 27, 28     | a, b  | 1           | Burning Hands hurts a Cleric with Bless on an ally, and that ally, who concentrates too                    | Both saves are asked at once on the battle before the damage. The holder's save gets the 1d4 of a Bless that the first save has just ended, and the caster is not asked for the order. **Repaired in part** by `claude/1349-fix-area-damage-order`, see [below](#on-the-candidate-with-tonights-repairs) | `spells-resolve-save-gates.ts`                                                                                                                                                                                         |
| 31         | b     | 3           | A Thief with a Bell in its pack                                                                            | Neither Fast Hands use is an act                                                                                                                                                                                                                                                                         | `bonusActionDelegatedStandardActions` is admitted as a fact of the sheet, and nothing in `battle-reducer` executes it                                                                                                  |
| 10, 12     | a, b  | 3           | A Cleric 3 wards a Fighter 55 feet away. A Warhammer pushes the Fighter 10 feet, ordered before the damage | The damage is halved and shared over a Bond of 65 feet, and the Cleric saves for its Concentration                                                                                                                                                                                                       | The pushed creature's distance is asked for a grapple (`grappleRangeRequests` in `BattlePushRequest`) and not for the Bond. `admitBattleRuntimeTransactionOperation` refuses "End Linked Effect" while the hit is open |
| 16, 17     | a, b  | 3           | A held creature ends its turn beside Flaming Sphere                                                        | The sphere always comes first, so the creature can't free itself and then dodge                                                                                                                                                                                                                          | `resolveMovablePersistentAreaSaveCommand` in `persistent-spatial-spell-procedures.ts`. Reporting End Turn first loses the sphere, see the areas record (`counterexamples/areas`, same branch)                          |
| 9          | b     | 5           | An attacker in the dark hits a Rogue                                                                       | Uncanny Dodge is offered and accepted, though the table has just said that the Rogue can't see the attacker                                                                                                                                                                                              | `reactionReductionSight` reads conditions and senses, not the attack's `attackTargetCannotSeeAttacker` fact                                                                                                            |
| 23, 24, 25 | a, b  | 1           | Damage to a creature that concentrates and has Hellish Rebuke                                              | The save always comes first, and nobody is asked. **Not a bug while the reading is open**                                                                                                                                                                                                                | `attack-main.ts` settles the save before the `afterDamage` window                                                                                                                                                      |

The smallest scenes are a reading of the frozen ones and were not played apart.
The rules that decide:

- `rules-glossary.md:459`: "Your Concentration ends if you have the Incapacitated
  condition or you die."
- `rules-glossary.md:1297`: "If two or more things happen at the same time on a
  turn, the person at the game table—player or GM—whose turn it is decides the
  order in which those things happen."
- `spells.md:810`, Bless: "Whenever a target makes an attack roll or a saving
  throw before the spell ends, the target adds 1d4".
- `spells.md:5882`, Warding Bond: "The spell ends if you drop to 0 Hit Points or if
  you and the target become separated by more than 60 feet."
- `classes.md:7087`, Uncanny Dodge: "When an attacker that you can see hits you".
- `classes.md:7135`, Fast Hands: "As a Bonus Action, you can do one of the
  following."

### An old answer fits the next attack

Eight of the 11 frozen wrong answers are refused, and none changes anything by being
tried. Three are taken. One is the surplus Uncanny Dodge of scene 9. In
`declined-then-sibling-attack` the Rogue's answer to the first hit is also taken
for the second, and so is the Cleric's first Concentration save for the second.
Both questions of a turn have the same `holeId`, so nothing in the answer says
which attack it means. A host that sends an answer twice can thus answer the next
question. Whether MCP guards against that was not checked. The owner is the
naming of the holes and of the interrupt decision (`battle:interrupt:decision`).

## What counts as agreement

A difference of order, grouping or table facts leaves a scene right. Each kind has
its reason in `ACCEPTED` in
[native-frozen-fights.test-support.ts](https://github.com/dearlordylord/5e-quint/blob/a0ab4f952f1e3e524be7c274d555eaaf1b5ef740/packages/battle-runtime/src/native-frozen-fights.test-support.ts),
and a difference without a row there fails the test.

| Kind                                                                                                                                                                               | Times     | Why it is agreement                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------- |
| The table names an attack's or spell's target                                                                                                                                      | 36        | The scene names it in the step                                                                        |
| Horde Breaker is offered after a hit or miss, or listed in the order                                                                                                               | 28        | The scene says that nobody else is within 5 feet. The battle knows no positions, so the table says no |
| Rebuke before or after the save, the trait after the save, the sphere before Hold Person                                                                                           | 11        | Same questions, options and end. Where a number differs, it counts as `a`                             |
| Hit Points, slots or conditions change only when the act goes on or ends                                                                                                           | 16 scenes | No question is asked on the old value                                                                 |
| Push or not, and how far: two questions                                                                                                                                            | 3         | The same choices                                                                                      |
| Savage Attacker's rolls, the floor and the choice, or Sanctuary's save and the new target: one answer                                                                              | 2         | The same choices                                                                                      |
| The Nick attack and the Bonus Action are acts of the turn                                                                                                                          | 2         | The options are compared                                                                              |
| Whom an area covers, that rings are too far apart, the total of falling dice, a failure without a roll, the spell save DC by name, a slot or condition that the scene has in words | 15        | The scene has the fact in its words, positions or sheets                                              |

The driver can't check who rolls damage dice, because the battle's question
doesn't say. It also gives the scene's outcome of each saving throw, because the
table and not the battle decides it. It compares the DC and the dice that the
battle lists instead. So scene 23 ends at the scene's 43, and what is wrong is
the missing Bane die. A table that trusts the battle would end at 49.

## Save, order of the sheet, wrong answers and controls

- **Restart.** At every question of every scene the battle is saved to bytes and
  loaded, twice. All 36 play exactly as without it, the 12 wrong ones wrong in the
  same way. The load happens in the same process.
- **Reversed sheets.** With the masteries, Units, features, resources and prepared
  spells listed backwards, all 36 play the same.
- **Wrong answers.** At every question the driver first sends an answer to another
  question, or a Reaction of somebody who has none, and the last answer again.
  For damage it sends dice that show 99, and for a save that fails without a roll
  a success. All are refused and change nothing.
- **Control.** A driver that skipped every comparison would also be green. The test file changes one end value and one value of a question in each scene, in memory, and all 36 turn red. A sweep outside the suite changed every value that the driver compares, 887 in all, and 866 turned red. Two of the 21 others showed gaps in the driver, which are closed. Fourteen belong to questions that the battle never asks, so they are red already. One makes the scene expect Battle's surplus Bless die. The rest are three things that the battle doesn't say: the height of the fall, and twice the number of Sanctuary's DC.
- The 12 wrong scenes are `test.fails`. A second test holds the exact list of what
  is wrong, so a set-up error can't pass for a known violation.

## On the candidate with tonight's repairs

The same driver ran on `547d5ad5e1`, the head of `claude/1349-candidate` at 03:30 on 30 December, in a detached worktree. It is still 24 right and 12 wrong, and nothing got worse. Only the two Fireball scenes changed:

| Scene | Before                                                   | Candidate                                                                                                                      |
| ----- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 27    | The holder's save gets the die of a Bless that has ended | Right numbers, one save after the other. The caster is still not asked for the order                                           |
| 28    | Right numbers                                            | Right numbers only if the table names the holder first among the creatures in the area. Named second, the holder loses the die |

So `claude/1349-fix-area-damage-order` makes each save meet the battle that the one before left, and the order of the table's list decides. Nobody is told that it does. In the test file exactly the tests of these two scenes turn red (server folder `/srv/logs/1349-claude-native-judge-candidate-1`, 80 pass, 15 expected failures, 3 red).

No repair branch of tonight covers the other causes. `claude/1349-fix-turn-end-areas` at `a613c0b82f`, not yet merged into that head, leaves 16 and 17 as they are: reporting the sphere still puts it first, and End Turn first still loses it (the Tough keeps 32).

## After the two repairs inside a hit

On `claude/1349-fix-inside-hit` scenes 9, 10 and 12 play as they are frozen, the
24 others as before, and nine scenes stay wrong for their old reasons. No
difference was newly accepted. The branch also has `claude/1349-fix-area-damage-order`, so scenes 27 and 28 differ as in the table above, and their five entries in the test file were red before these repairs. The row "the table reports that the rings are too
far apart, after the attack" is gone, because the push question now asks it.

- **Scene 9.** The word that the target can't see its attacker came with the
  attack's target, and only the attack roll read it. `reactionReductionSight` now
  reads it from the window that the hit holds open. Nothing more is asked or saved.
- **Scenes 10 and 12.** The push question listed the grapples that the push can
  break. It now lists Warding Bond beside them, and the table states the new
  distance once. At 60 feet the Bond holds, and at 65 it ends before the damage.

Which other rules have the same cause:

| Rule                                                                                                    | Text                                                                                                                  | What the battle reads                                                   | Right?                                                                                                              |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Uncanny Dodge                                                                                           | `classes.md:7087`, "an attacker that you can see hits you"                                                            | Before: conditions and senses. Now also the attack's word               | Repaired                                                                                                            |
| Cutting Words of the creature that is hit                                                               | `classes.md:1735`, "a creature that you can see within 60 feet" makes a damage roll or succeeds on an attack roll     | The same function                                                       | Repaired with it, for the hit and the damage                                                                        |
| Cutting Words of a bystander                                                                            | The same                                                                                                              | The bystander's own `sightFacts`. The attack's word is about its target | Right                                                                                                               |
| Hellish Rebuke                                                                                          | `spells.md:3129`, "damage from a creature that you can see within 60 feet"                                            | A report of its own, `reactorCanSeeSource`, given for the damage        | Right. An answer that contradicts the attack's word is taken                                                        |
| Retaliation, Deflect Attacks, Stone's Endurance, Shield, Parry                                          | None asks for sight of the attacker (`classes.md:365`, `classes.md:5180` asks for sight of the redirect's new target) | No sight                                                                | Right                                                                                                               |
| Redirect Attack (Goblin Boss)                                                                           | `monsters-A-Z.md:7487`, "A creature the goblin can see makes an attack roll"                                          | Not executed                                                            | Open                                                                                                                |
| Protection, Interception                                                                                | Not in SRD 5.2.1                                                                                                      |                                                                         |                                                                                                                     |
| A grapple                                                                                               | `rules-glossary.md:842`                                                                                               | Asked with the push (A204)                                              | Right for the Push property and Repelling Blast                                                                     |
| Warding Bond                                                                                            | `spells.md:5882`, "separated by more than 60 feet"                                                                    | Before: a report between two acts. Now asked with the push              | Repaired for the Push property and Repelling Blast                                                                  |
| Both, for Open Hand Technique's Push and Forceful Blow                                                  | `classes.md:5270`, `classes.md:310`                                                                                   | Not asked                                                               | **Wrong** when the attacker orders that push before the damage (read in the code, not played). A204 names the limit |
| Both, for a Stat Block's push, Shove and Thunderwave                                                    | Their text has the damage first, or none                                                                              | A report after the act                                                  | Right for the Bond                                                                                                  |
| Fear                                                                                                    | `spells.md:2194`, "at least 60 feet away from you where it can't see you"                                             | Its own move on its own turn                                            | No hit moves it that way                                                                                            |
| Mage Hand, Floating Disk, Dancing Lights, a pact weapon and other things that end or vanish by distance | `spells.md:3594`, `:2562`, `:1615`, `classes.md:9185`                                                                 |                                                                         | No number or question of a hit depends on them                                                                      |

## Predictions against results

The table of predictions was committed as `3d1d91ebc4` before the first run. All 36
verdicts held. One reason was half wrong: Hide is not offered in scene 31. The
first run needed five repairs of my own set-up: the Tiefling's legacy also gives
Darkness at level 5, a feat is no feature entry of a sheet, facts for Feather Fall
and for the new target under Sanctuary, and the dice named by the sphere.

| #   | Scene                                 | Predicted | Played    | What differs                                                                 | Reason given before the run                                                                                                                                                                              |
| --- | ------------------------------------- | --------- | --------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `shield-then-graze`                   | Right     | Right     |                                                                              | The same chain passed without the Bond in `native-attack-combinations.test.ts`                                                                                                                           |
| 2   | `uncanny-dodge`                       | Right     | Right     |                                                                              | `attackDamageReductionChoice` answers the hit, before the damage dice                                                                                                                                    |
| 3   | `declined-then-sibling-attack`        | Right     | Right     |                                                                              | Each hit opens its own `attackHit` window                                                                                                                                                                |
| 4   | `share-breaks-concentration`          | Right     | Right     |                                                                              | `damageLifecycleConcentrationSavingThrowHoles` asks everybody who takes the same damage                                                                                                                  |
| 5   | `share-drops-the-caster`              | Wrong     | **Wrong** | Extra question. End right                                                    | A creature that drops to 0 is still asked for its Concentration save. The concentration record saw this and did not count it, because the end is right. The scene forbids the question                   |
| 6   | `natural-20-with-shield`              | Right     | Right     |                                                                              | Passed without the Bond in `native-attack-combinations.test.ts`                                                                                                                                          |
| 7   | `reaction-already-spent`              | Right     | Right     |                                                                              | One `reactionAvailable` for every rule                                                                                                                                                                   |
| 8   | `reaction-returns-without-shield`     | Right     | Right     |                                                                              | A free casting is a resource of its own, and Shield ends at the start of the turn                                                                                                                        |
| 9   | `unseen-attacker`                     | Wrong     | **Wrong** | Extra option. It is also accepted                                            | `reactionReductionSight` reads only conditions and senses. The table has said `attackTargetCannotSeeAttacker` for the roll, and the window still offers Uncanny Dodge                                    |
| 10  | `push-before-damage`                  | Wrong     | **Wrong** | Rogue 38 HP, not 32. Cleric 33, not 38                                       | The Bond's end by distance is an act of its own, "End Linked Effect". `admitBattleRuntimeTransactionOperation` refuses another act while the hit is open, so the damage is still halved and shared       |
| 11  | `damage-before-push`                  | Right     | Right     | The Bond's end is reported after the attack                                  | The push comes last, so the table can report the distance after the attack                                                                                                                               |
| 12  | `dodge-then-push-before-damage`       | Wrong     | **Wrong** | Rogue 41 HP, not 38. Cleric 36, not 38                                       | As scene 10                                                                                                                                                                                              |
| 13  | `repeated-save-succeeds`              | Right     | Right     |                                                                              | Hold Person's save is part of End Turn, and A85 is implemented                                                                                                                                           |
| 14  | `repeated-save-fails`                 | Right     | Right     |                                                                              | The same                                                                                                                                                                                                 |
| 15  | `repeated-save-after-the-spell`       | Right     | Right     |                                                                              | Breaking Concentration removes the effect, so nothing is left to ask                                                                                                                                     |
| 16  | `turn-end-hold-first`                 | Wrong     | **Wrong** | Tough 23 HP, not 28. Order never asked                                       | `resolveMovablePersistentAreaSaveCommand` asks the Sphere's save and only then goes on to End Turn, which asks Hold Person's. The other order can't be chosen                                            |
| 17  | `turn-end-sphere-first`               | Wrong     | **Wrong** | Order never asked. End right                                                 | The end is right, but nobody is asked for the order. It is the only one there is                                                                                                                         |
| 18  | `temporary-hit-points`                | Right     | Right     |                                                                              | The share and the save's DC read the damage taken                                                                                                                                                        |
| 19  | `protected-creature-drops`            | Right     | Right     |                                                                              | `attackDamageDisposition` for the melee hit. The healing record passed the later part                                                                                                                    |
| 20  | `save-first-hold-person`              | Right     | Right     |                                                                              | Battle always asks the save before Hellish Rebuke                                                                                                                                                        |
| 21  | `reaction-first-hold-person`          | Right     | Right     | Save first. Same end                                                         | The other open reading. Two questions change places and the end is the same                                                                                                                              |
| 22  | `save-first-bane`                     | Right     | Right     |                                                                              | The healing record passed it                                                                                                                                                                             |
| 23  | `reaction-first-bane`                 | Wrong     | **Wrong** | The other open reading: no Bane die on the save                              | Battle plays only the reading of scene 22, so the attacker ends at 49 and not 43. That is not a bug while the reading is open                                                                            |
| 24  | `attacker-orders-save-first-bane`     | Wrong     | **Wrong** | The other open reading: order never asked. End right                         | The attacker is never asked for the order. The end is right                                                                                                                                              |
| 25  | `attacker-orders-reaction-first-bane` | Wrong     | **Wrong** | The other open reading: both of these                                        | The same, and the end is wrong for this reading                                                                                                                                                          |
| 26  | `counterspell-on-counterspell`        | Right     | Right     |                                                                              | Scene C5 of the reactions record                                                                                                                                                                         |
| 27  | `fireball-blesser-saves-first`        | Wrong     | **Wrong** | The holder's save still gets Bless's 1d4. Order never asked                  | `spells-resolve-save-gates.ts` builds every Concentration save on the state before the damage. The holder's save still gets the die of a Bless that has ended, and the caster is not asked for the order |
| 28  | `fireball-holder-saves-first`         | Wrong     | **Wrong** | Order never asked. End right                                                 | The end is right, but the caster is not asked for the order                                                                                                                                              |
| 29  | `fire-shield-outlives-its-caster`     | Right     | Right     |                                                                              | `unit-profile-admission-fire-shield.test.ts` drops the owner. A112 is implemented                                                                                                                        |
| 30  | `feather-fall-chooses-two`            | Right     | Right     | The battle asks for the total of the falling dice                            | `openCreatureFallsRuntimeInterruptWindow` takes the falling creatures as table facts                                                                                                                     |
| 31  | `nick-keeps-the-bonus-action`         | Wrong     | **Wrong** | Fast Hands' two uses are missing. Hide isn't offered, against the prediction | Fast Hands is admitted as a fact of the sheet (`bonusActionDelegatedStandardActions`), but no act executes it, so its two uses are missing. Hide is offered although the goblin sees the Rogue           |
| 32  | `great-weapon-savage-attacker`        | Right     | Right     | One question for four steps                                                  | Passed with other dice. Both rolls, the floor and the choice are one question                                                                                                                            |
| 33  | `bless-with-bane`                     | Right     | Right     |                                                                              | The attack passed in `native-attack-combinations.test.ts`                                                                                                                                                |
| 34  | `sanctuary-new-target`                | Right     | Right     | One answer for the failed save and the new target                            | Passed with a Shortsword. The failed save and the new target are one answer                                                                                                                              |
| 35  | `relentless-endurance-keeps-the-bond` | Right     | Right     | The Concentration save is asked before the trait                             | `resolveDamageRelationshipApplication` asks each creature that shares a weapon's damage                                                                                                                  |
| 36  | `rebuke-stops-the-second-attack`      | Right     | Right     |                                                                              | A dead attacker loses the rest of its Multiattack (A190)                                                                                                                                                 |

## Reproduce

In `packages/battle-runtime`:

```sh
pnpm exec vitest run src/native-frozen-fights.test.ts
```

On `5615864e6f` it reports 239 passes and 15 expected failures: the 12 wrong scenes
and the three wrong answers that are taken. After the two repairs there are 11
expected failures: nine scenes and two answers.

## Not covered

- Quint MBT and MCP play, except for the two repairs: `attacked-creature-sight.mbt.test.ts`,
  `warding-bond-damage-sharing.mbt.test.ts` and `facts-inside-a-hit-play.test.ts`.
- Species traits and class features that no scene meets are left off the sheets:
  the Life domain's, the Elf's and Dwarf's, Cunning Strike, invocations.
- A restart in a new process.
- The other lawful order where the battle asks none.
