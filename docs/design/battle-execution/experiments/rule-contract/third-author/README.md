# Can an outside author write rules that nobody picked?

Hardly. Of twelve rules drawn at random, one can be written whole: Shield of Faith. Two more decode with their main sentences missing, and nine can't be written at all. The twelve need 31 new words, 2.6 for each rule. Where a rule could be written, Core played it as the SRD says, in every order and after every restart. **The five statements and Core held. The vocabulary did not.**

**Status.** Fixture evidence on the disposable Core. No Battle Runtime, Quint model-based testing or public MCP play ran, and nobody has reviewed this. It makes no claim about production.

## The twelve

[choose.ts](choose.ts) shuffles the 64 coded Units that have no JSON yet, with seed 20261230, and takes the first twelve. Nothing was skipped. My first version skipped Magic Initiate, Primal Knowledge and Topple because its test for "matters in a fight" was too narrow. I saw that list before I corrected it, and the correction leaves no choice: these are simply the first twelve.

"Plays" means against my two [frozen scenes](scenes.ts) for each rule. "Contract" as the blame means that a word or a general law is missing. The last column names other rules at levels 1 to 5 that would use the words, in the same order. [words.json](words.json) quotes them.

| Rule                                          | Decodes                                          | Plays                                                                                         | Words missing                                                                                                 | Blame                                  | Other users                                                                                                                                |
| --------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Unarmored Defense (Monk)                      | No                                               | Both scenes, if the sheet already says 16. With 13 on the sheet neither does                  | Base Armor Class. An ability modifier as an amount. Wears no armor. Holds no Shield                           | Contract                               | Mage Armor, Draconic Resilience. Cure Wounds, Dark One's Blessing. Mage Armor, Draconic Resilience. Only Unarmored Movement, also a Monk's |
| Extra Attack (Barbarian)                      | No                                               | Until the third attack, which Core accepts                                                    | Attacks in one Attack action                                                                                  | Contract: the table counts actions     | Slow, Haste                                                                                                                                |
| [Shield of Faith](rules/shield_of_faith.json) | **Whole**                                        | **Both**, one with Warding Bond                                                               | None                                                                                                          | None                                   |                                                                                                                                            |
| Entangle                                      | No. A [near text](near/entangle.json) does       | The saves, with Bless's die. Then nobody is Restrained                                        | A square. An effect on a place. Difficult Terrain. The price of an action. An ability check                   | Contract                               | Only Grease. Web, Fog Cloud. Grease, Spike Growth. Dragon's Breath, Web. Web, Dispel Magic                                                 |
| Second-Story Work                             | No                                               | No. The scene with Steady Aim passes without the rule, because the board is flat              | A Climb Speed. As much as the own Speed. Another ability instead                                              | Contract, and my second scene is weak  | Spider Climb, Fly. Spider Climb, Tactical Shift. Shillelagh, Pact of the Blade                                                             |
| Magic Initiate (Cleric)                       | No                                               | Both, with Bless and Counterspell, if the sheet has the free casting. Without it neither does | May cast this spell. What was chosen when the rule was taken                                                  | Contract                               | Paladin's Smite, Favored Enemy. Draconic Ancestry, Skilled                                                                                 |
| Aid                                           | No                                               | No                                                                                            | More Hit Points and a higher maximum. A fixed number. The slot's level inside a begun effect                  | Contract                               | Dwarven Toughness, Draconic Resilience. Goodberry, Draconic Resilience. Flaming Sphere, Spirit Guardians                                   |
| Primal Knowledge                              | No                                               | No. Nobody rolls to hide                                                                      | While a rule is active. Proficiency                                                                           | Contract                               | Only Frenzy, also a Barbarian's. Skilled, Keen Senses                                                                                      |
| [Martial Arts](rules/monk_martial_arts.json)  | Only the Bonus Action                            | Both, one with Light, if the sheet lists the fist as a weapon with a d6 and Dexterity         | An Unarmed Strike. A group of weapons. Holds nothing else. Another damage die. An amount from the level table | Contract. One question was my omission | Grappler, Alter Self. Sneak Attack, Archery. **None.** Shillelagh, Alter Self. Sneak Attack, Breath Weapon                                 |
| Topple                                        | No. A [near text](near/mastery_topple.json) does | Order, offer and save as frozen, also against Shield. Then nobody is Prone                    | A DC from the attack's ability. A lifetime until something ends it                                            | Contract, and Core once, below         | Breath Weapon, Monk's Focus. Grease, Command                                                                                               |
| Second Wind                                   | No                                               | No. With Nick it plays until the Bonus Action, which is still there                           | Healing. A class level                                                                                        | Contract                               | Cure Wounds, Lay On Hands. Dark One's Blessing, Lay On Hands                                                                               |
| [Alter Self](rules/alter_self.json)           | Concentration and choices                        | Until the claws strike. Hold Person ends at the right moment                                  | Another damage type. A choice that can be replaced                                                            | Contract. One expectation was mine     | Shillelagh, Pact of the Blade. **None**                                                                                                    |

Each word stands at the first rule that lacks it. [missing.json](missing.json) has the full list for each rule, written before I opened Core or the skeletons.

Five of the 31 words don't have two unrelated users: "holds no Shield", "a square", "while a rule is active", "holds nothing else" and "a choice that can be replaced".

## The numbers

| Question                                              | Answer                                                                                                                                                |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rules that needed nothing new                         | 1 of 12                                                                                                                                               |
| Words after 19 rules and after 31, the authors' count | 59 and 90                                                                                                                                             |
| The same, every key and fixed value                   | 145 and 204                                                                                                                                           |
| Words lacked by each rule on its own                  | 3.5 on average, 42 with repeats                                                                                                                       |
| Questions that the documents did not answer           | 22, listed with the later answers in [missing.json](missing.json)                                                                                     |
| Interactions that ran here for the first time         | 3: Shield of Faith on a bonded ally, the Bonus Unarmed Strike against Light, Alter Self letting go of Hold Person. The two near texts are not counted |

The [prototype's test](../prototype/README.md) says that the vocabulary is only a list of rules if ten random rules "still need three new words each". The first ten need 2.7 new words each. If you count what one author lacks for one rule, it is 3.5. So it passes narrowly or fails, depending on which of the two was meant.

I wrote Alter Self's changeable choice as a sixth kind of statement because that was the shortest. It isn't needed. An option with an operation that replaces the choice says the same.

## Is the estimate of 270 to 410 words right?

**It is too low, probably by about a fifth.** For these twelve rules the [skeletons](../vocabulary/coded.json) predict 21 new words, and I needed 31. The ten more have two causes.

| Cause                                       | Words | Which                                                                                                                                                                                                   |
| ------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Really missing from the skeletons           | 6     | A fixed number, as much as the own Speed, the slot's level inside a begun effect, the player's choice when taking the rule, a choice that can be replaced, proficiency. The last was left out knowingly |
| I split what the skeletons keep as one word | 5     | A group of weapons and an Unarmed Strike, two uses of a level, holding nothing else, a square and the effect on it                                                                                      |
| Predicted and not needed                    | -1    | "Not", because I wrote "wears no armor" as one word                                                                                                                                                     |

Counted in the skeletons' own grain that is 26 words instead of 21, or 1.24 times as many. Applied to everything beyond the 70 words of the twenty written rules, the range becomes about 320 to 490. In my grain it would be about 370 to 570. This assumes that twelve rules coded by two authors stand for the rest, which is a weak basis. [count.ts](count.ts) prints the counts.

A skeleton also hides work that is no word. Its author lists ability checks, movement, areas on the board and the composition of the Attack action as laws of Core. All four stopped my scenes.

## Where did Core go wrong?

**It offers Topple on a corpse.** The smallest case uses the near text. The Fighter hits a Goblin with 3 Hit Points, chooses the damage first, and kills it. Core still asks "Topple?", and a yes does nothing, because the save skips the dead. Core's own rule is that nobody is offered something that could do nothing at all, but it checks this only for attacks. The prototype's own Push does the same: it asks how far to push the dead Goblin.

Two more cases differ from the SRD, and I blame the contract for both.

- **An action costs nothing.** Alter Self has "Casting Time: Action", and the Wizard may still attack on that turn, although a creature can "take one action" (`playing-the-game.md:903`). The word `"time": "action"` decodes and does nothing. The prototype leaves the counting to the table.
- **Concentration needs a victim.** If everybody saves against the near Entangle, the Druid concentrates on nothing. The plants would still be there, but an effect can only begin on a creature.

[probes.ts](probes.ts) holds these cases and two that come out right.

## First divergences

[first-run.txt](first-run.txt) is the first run, unchanged. Apart from the missing words it shows these mistakes of mine.

| Scene                     | What differed                                                           | Whose mistake                                                                                     |
| ------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Martial Arts, two strikes | Core asks whether to knock the Goblin out                               | My expectation. "you can instead reduce the creature to 1 Hit Point" (`playing-the-game.md:1205`) |
| Alter Self, both          | While the option is being chosen, nobody concentrates on Alter Self yet | My expectation. The SRD fixes only the end of the older Concentration (`rules-glossary.md:455`)   |
| Magic Initiate, countered | Core tells that the spell was cancelled                                 | My table, which didn't expect the message                                                         |
| Entangle, in a later run  | Both saves come before anybody is Restrained                            | My expectation. The spell affects both at once                                                    |

## What ran?

| Check                                | Result                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| 24 scenes through the unedited judge | 9 reach their end: 4 with a rule of mine, 4 where the sheet carries the rule, and one that proves nothing |
| Controls                             | With the rule emptied, or its number taken off the sheet, every one of the first eight fails              |
| Orders of installation               | 76 arrangements, no difference                                                                            |
| Restarts in a new process            | 67 questions, no difference. 4,958 wrong answers refused. 33 of the questions lie before a divergence     |

The judge doesn't read actions, movement or height, because Core has none of the first and no word for the last. [bench.ts](bench.ts) prints such keys as `unread`.

## Could an outside author work with this?

**Not yet.** A rule that fits is short, and the author never has to think about order, restarts or payment. But most rules don't fit, and nothing says so beforehand.

- **The words end too early.** Healing, an ability check, a condition other than Paralyzed, Disadvantage, an action as a price and a fixed number are ordinary. Build these before anything rare.
- **The author can't tell the sheet from a rule.** Unarmored Defense and Magic Initiate play if someone writes their result on the sheet. No document says whether that is the intended way.
- **A mistake is not named.** For Aid, the first complaints are about the event, which is right.
- **Some words promise more than they do.** `"time": "action"` costs nothing, and `hide` only tells the table that somebody hides.

**What would show that I am wrong.** Add the six ordinary words above and draw twelve more. If at least half can be written whole, the vocabulary was only unfinished, and an outside author can use it.

## Limits

- I had read the prototype's README, the second author's results and the first part of the vocabulary's README, which says that Shield of Faith needs nothing new.
- I wrote the two near texts after the first run, to see how far Core gets.
- One author chose the grain of the words. That accounts for 5 of the 31.

## Reproduce

From the repository root. Only the restarts take long, about four minutes.

```sh
cd docs/design/battle-execution/experiments/rule-contract/third-author
pnpm exec tsx choose.ts          # the draw. "choose.ts text" adds the SRD text
pnpm exec tsx check-scenes.ts    # recomputes every frozen number and quote
pnpm exec tsx decode.ts
pnpm exec tsx bench.ts scenes    # or orders, or restarts
pnpm exec tsx probes.ts          # four of its six cases differ
pnpm exec tsx count.ts
```
