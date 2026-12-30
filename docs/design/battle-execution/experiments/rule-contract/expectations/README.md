# What must the five-rule fight do?

These are the expected results for the [rule contract](../README.md) test, taken
from the SRD before the interpreter was written. Status: **frozen, and nothing
has run against them.** The author of these expectations does not write the
interpreter. If a value here is wrong, correct it in its own commit with the SRD
sentence that decides it. A change made to fit the interpreter counts against the
contract.

| File                                 | Contents                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------- |
| [fight.ts](fight.ts)                 | The cast, 25 scenes, what holds at every question, 11 answers to refuse     |
| [further-rules.ts](further-rules.ts) | Ten rules for a second author, one scene each, and a second Fireball order  |
| [quotes.ts](quotes.ts)               | Every SRD sentence with file and line, and the project rulings              |
| [types.ts](types.ts)                 | The shape of a scene                                                        |
| [check.ts](check.ts)                 | Compares quotes with the source and recomputes every roll, amount and `end` |

## Who can lawfully bring all five rules?

An attacker hits a Rogue. A Cleric has cast Warding Bond on the Rogue and holds a
Tough with Hold Person. Everyone is level 5, and nobody needs two classes.

- **The Rogue has Shield and Uncanny Dodge.** Uncanny Dodge comes at Rogue 5. A
  Human may take Magic Initiate (Wizard), which gives one casting of Shield without
  a slot. Both rules cost the same Reaction, so one hit offers both and only one can
  be taken.
- **The Cleric runs both spells.** Only Hold Person needs Concentration.
- **The attacker is a character.** A mastery property needs Weapon Mastery. A Ranger
  has that and two attacks. A Champion Fighter would add an offer after each
  Critical Hit.
- **Push ends the Bond by distance.** None of the five rules moves anybody between
  a hit and its damage. The attacker swaps the Greatsword for a Warhammer in three
  scenes, which adds a sixth rule there.

## The hardest scene, by hand

The attacker rolls 12 + 6 = 18 against Armor Class 17.

| Step               | Who decides  | Result                                                                |
| ------------------ | ------------ | --------------------------------------------------------------------- |
| The attack hits    | The Rogue    | Shield. Armor Class 22, Reaction and casting spent, the attack misses |
| The attack misses  | The attacker | Graze for 3. Resistance makes it 1, and the Rogue goes from 43 to 42  |
| The Rogue takes 1  | Nobody       | The Cleric takes 1 and goes from 38 to 37                             |
| The Cleric takes 1 | The dice     | Concentration, DC 10. An 8 + 2 keeps Hold Person                      |

In `share-drops-the-caster` the Cleric has 6 Hit Points. The Rogue takes 7 after
Resistance, the Cleric takes the same 7 and falls, and both spells end. The Rogue's 7
is not recalculated. The next attack meets Armor Class 16 and full damage.

## What the numbers cannot show

Halving 15 for Uncanny Dodge and then for Resistance gives 3. The other order also
gives 3, for every amount. The scenes catch a missing, doubled or late halving, not
a swapped pair.

Choices that are open at any time are not listed as questions: ending Concentration,
dismissing Warding Bond, moving, or casting Hunter's Mark. The order of damage and
further end-of-turn effects is listed only where two of them meet.

## Where the SRD leaves a choice

| Question                                                                                                                                                                                                                                                                                       | Readings                                                                                                                                                        | Recommendation                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| One damage calls for a Concentration save and allows a Reaction. Which is first? "If you take damage, you must succeed on a Constitution saving throw to maintain Concentration." (`rules-glossary.md:457`) "a Reaction takes place immediately after its trigger" (`playing-the-game.md:697`) | The save, the Reaction, or the choice of the person whose turn it is, because "two or more things happen at the same time on a turn" (`rules-glossary.md:1297`) | **Open, all three readings are frozen.** With Hold Person only the questions change places. With Bane the attacker ends at 49 or 43. The third reading asks one question more, `a1.order`, which the two `attacker-orders-` scenes hold. I recommend the save first: it is part of taking the damage, and the Reaction follows its trigger |
| May the attacker push before dealing damage? "If two or more things happen at the same time on a turn" (`rules-glossary.md:1297`)                                                                                                                                                              | Damage always first, or the attacker orders them                                                                                                                | The attacker orders them, as ruling A88 says. Both orders are frozen                                                                                                                                                                                                                                                                       |
| Does the Cleric's own Resistance reduce the share? "you take the same amount of damage" (`spells.md:5880`)                                                                                                                                                                                     | The amount is final, or it is damage like any other                                                                                                             | The amount is final. No scene depends on it. Production passes on the reduced amount (read in code, not run)                                                                                                                                                                                                                               |
| Is damage beyond the last Hit Point shared? "each time it takes damage" (`spells.md:5880`)                                                                                                                                                                                                     | The 7 damage taken, or the 4 Hit Points lost                                                                                                                    | The damage taken. Massive Damage also counts what "remains" (`playing-the-game.md:1221`)                                                                                                                                                                                                                                                   |
| Can the attacker knock out the Cleric whom the share drops? "with a melee attack" (`playing-the-game.md:1205`)                                                                                                                                                                                 | Yes, the attack caused it, or no                                                                                                                                | No. The spell deals the share                                                                                                                                                                                                                                                                                                              |
| One Fireball makes two creatures save for Concentration, and one maintains the other's Bless                                                                                                                                                                                                   | One after another in an order the caster's player picks, or both at once with Bless                                                                             | One after another. Both orders are frozen                                                                                                                                                                                                                                                                                                  |
| Is an Orc ever at 0? "you can drop to 1 Hit Point instead" (`character-origins.md:323`)                                                                                                                                                                                                        | Never, or for an instant, which would end the Bond                                                                                                              | Never, because of "instead" (`character-origins.md:323`)                                                                                                                                                                                                                                                                                   |
| Is Great Weapon Fighting applied by itself? "you can treat any 1 or 2 on a damage die as a 3" (`feats.md:101`)                                                                                                                                                                                 | Always, because it can only help, or when the player chooses                                                                                                    | The player chooses for each die that shows a 1 or a 2, because of "you can". No ruling covers it. Battle Runtime also asks for each die (read in code, not run)                                                                                                                                                                            |
| When does Fire Shield burn the attacker?                                                                                                                                                                                                                                                       | At the hit, or after the attack                                                                                                                                 | After the attack and even if the caster fell, as ruling A112 says                                                                                                                                                                                                                                                                          |
| May Nick be declined in favour of the Bonus Action? "instead of as a Bonus Action" (`equipment.md:102`)                                                                                                                                                                                        | Yes, or no                                                                                                                                                      | The scene does not test it. Ruling A105 offers only the Nick route                                                                                                                                                                                                                                                                         |
| When does a creature under Feather Fall land?                                                                                                                                                                                                                                                  | The SRD gives a speed and no moment                                                                                                                             | Not frozen. Only the absence of damage and Prone is                                                                                                                                                                                                                                                                                        |

Uncanny Dodge is not ambiguous. It answers "hits you with an attack roll"
(`classes.md:7087`), so the Rogue chooses before the damage dice are rolled.

## How to use this

Every scene must end the same with the rules installed in reverse, and after a save,
an end of the process and a restart at each of its questions. `atEveryQuestion` says
what that means. `reverseWouldBreak` and `restart` name the likeliest failure in each
scene, and `mistake` names one that shows in every order. `notAsked` lists questions a wrong contract would add. The names of questions
are mine and may be mapped to others.

Check the files from the repository root:

```sh
pnpm exec tsx docs/design/battle-execution/experiments/rule-contract/expectations/check.ts
```
