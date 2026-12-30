# Does the rule contract's vocabulary stop growing?

No. It slows down and does not flatten. In a random sample of 63 of the 246 Units that matter in battle at character levels 1 to 5, the [contract](../README.md) needs 148 words, and the last rules still bring 1.2 new words each. The whole catalog would need roughly 270 to 410. The strong form of the worry is wrong too: 45 of the 63 rules have no word that is theirs alone. But 18 have one, for which I found no second user among the 246, so about 80 words would each serve a single rule. The Surface that we already publish grows in the same way, to 513 words for 231 Units. **The contract is not an enumeration of the SRD, but it is an open list, and nobody should plan for a small closed one.**

**Status.** A count over rule skeletons that I wrote by hand from the SRD text. No skeleton was decoded or played, and nobody has reviewed the coding. This page makes no claim about production and does not recommend a migration.

## What is a word?

I [fixed this](lexicon.json) and drew the sample in `9ada93c3bd`, before coding any rule.

A word is something an author can write in one place of a rule and that needs a meaning of its own in Core. The places are the event, the condition, the price or limit, the targets, the operation, `give`, `change`, the amount and the lifetime. Numbers, names and participants are not words. Neither is an argument from a list that the SRD prints elsewhere, such as an ability, a damage type or a condition's name. `give:condition[prone]` and `give:condition[paralyzed]` are one word.

The definition decides the number, so every count has three versions.

| Version | What counts                                                | Words in 63 random rules | Used once | New words per rule, rules 51 to 63 |
| ------- | ---------------------------------------------------------- | ------------------------ | --------- | ---------------------------------- |
| Coarser | One for all words that a single Core mechanism could serve | 63                       | 11%       | 0.1                                |
| Middle  | The definition above                                       | 148                      | 50%       | 1.2                                |
| Finer   | Every different argument is another word                   | 249                      | 68%       | 2.8                                |

**Only the coarser count flattens, and it is weak evidence.** I grouped the words after I had seen them, so a word used once usually found a group. It says that perhaps 70 mechanisms could carry the 175 words of all 83 rules. It doesn't say that an author could write with 70.

The middle version agrees with the earlier counts. For the twenty rules already written it gives 70 words, and the [second author](../second-author/README.md) counted 65 without counting the prices `reaction` and `casting` or the save DC.

## The curve

Middle version, 200 random orders, seed 1349. The range covers 90% of the orders.

| Rules | Contract words | Range      | New per rule | Used once |
| ----- | -------------- | ---------- | ------------ | --------- |
| 5     | 32             | 22 to 43   | 6.4          | 78%       |
| 10    | 53             | 42 to 67   | 4.2          | 69%       |
| 20    | 82             | 69 to 96   | 2.9          | 59%       |
| 30    | 102            | 89 to 116  | 2.1          | 55%       |
| 40    | 119            | 107 to 129 | 1.6          | 52%       |
| 50    | 133            | 123 to 141 | 1.4          | 51%       |
| 63    | 148            | the sample | 1.2          | 50%       |

With the twenty written rules added there are 175 words for 83 rules, and 89 of them are used once.

```text
Contract, random rules
  10 ##### 53
  20 ######## 82
  30 ########## 102
  40 ############ 119
  50 ############# 133
  63 ############### 148

Surface, every Unit of the frame that has a record
  10 ###### 55
  20 ######### 90
  30 ############ 119
  40 ############### 145
  50 ################# 171
  63 #################### 201
 100 ############################ 280
 150 ###################################### 376
 200 ############################################## 461
 231 ################################################### 513
```

The places differ. Lifetimes, prices and targets are nearly complete. Gifts, conditions, operations and changes are not.

| Words after | Event | Condition | Price | Targets | Operation | Give | Change | Amount | Lifetime |
| ----------- | ----- | --------- | ----- | ------- | --------- | ---- | ------ | ------ | -------- |
| 20 rules    | 7     | 14        | 5     | 5       | 12        | 17   | 6      | 10     | 5        |
| 40 rules    | 10    | 21        | 7     | 6       | 17        | 26   | 10     | 14     | 7        |
| 63 rules    | 13    | 27        | 8     | 7       | 21        | 33   | 14     | 17     | 8        |

## How many words for the whole catalog?

For the Surface we know the real end, so it can test a forecast. Both columns use the 59 sampled Units that have a record. The sampled conditions have none.

| Middle version                                                       | Surface | Contract |
| -------------------------------------------------------------------- | ------- | -------- |
| Words in the 59 Units                                                | 169     | 136      |
| The second half of the curve, continued as a power law to 231 Units  | 430     | 274      |
| Chao's lower bound, from the words used once and twice               | 764     | 251      |
| Really, in all 231 Units                                             | 513     | unknown  |
| The power law, raised by the same error that it made for the Surface |         | 327      |
| If the contract grew exactly as the Surface did                      |         | 413      |

Neither forecast hit the Surface, so 270 to 410 is a range and not an estimate with a known error. A separate check puts a floor under the growth. I [searched all 246 texts](second-users.json) for a second user of each word that only one coded rule uses. For 59 of the 89 I found one. The other 30 include `critical_range`, `die_minimum`, `cannot_be_increased` and `ignore_cover`. Of these, 21 belong to the 63 random rules, which gives about 82 in the whole frame.

"Found none" covers this frame only. Throwing Acid replaces one attack just as the Dragonborn's breath does (`equipment.md:770`), and higher levels would give more words a second user.

## How does the Surface compare?

The [script](measure.ts) reads the published records of the same frame. It counts each `kind` and `family` value once in its place, and leaves out the casting header, as the contract does.

| Place         | Words | Used once | Most used                                                                             |
| ------------- | ----- | --------- | ------------------------------------------------------------------------------------- |
| Family        | 53    | 45        | `activation` 93, `ongoing_effect` 46, `passive` 29                                    |
| Trigger       | 61    | 43        | `passive` 37, `attack_outcome` 17, `on_caster_spends_action` 10                       |
| Operation     | 170   | 124       | `direct` 54, `save_gate` 53, `none` 53                                                |
| Condition     | 39    | 32        | `fixed` 4, `not_wearing_armor` 3, `unarmored` 3                                       |
| Amount        | 40    | 25        | `caster_spell_save_dc` 55, `linear_per_level` 43, `threshold_tiers` 23                |
| Duration      | 13    | 5         | `concentration` 60, `instantaneous` 42, `timed` 36                                    |
| Target        | 48    | 33        | `hole` 111, `target` 78, `area` 37                                                    |
| Price, limit  | 27    | 13        | `bonus_action` 23, `once_per_turn` 15, `standard_action` 14                           |
| Anything else | 62    | 56        | `hole` 7, `choice` 3                                                                  |
| **All**       | 513   | 376 (73%) | 496 if the place is ignored, 1,194 if every closed literal and flag is a word as well |

At the same 59 Units the contract is smaller, with 136 words against 169, and fewer of them are used once, 51% against 72%. **Don't read this as a win.** The Surface decodes, carries every detail and serves the running game. My skeletons are sketches by one author who reused a word whenever he could.

## What sets the number?

- **The SRD gives Units something of their own.** The 30 commonest words make up 62% of all uses but say only 6 of the 83 rules completely. Chill Touch is eight familiar words plus "it can't regain Hit Points".
- **The prototype's words reach little.** Of the 83 rules, 4 need nothing new: Shield, Uncanny Dodge, Push and Shield of Faith.
- **The author's grain.** From the coarser to the finer version the same 63 rules need 63 to 249 words.

## What is missing, and where does it belong?

| Class                     | How many | Rules that need it | Commonest                                                                                                                       |
| ------------------------- | -------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| New word                  | 138      | 79 of 83           | More for a higher slot (21), an option (13), choose one (12), up to so many creatures (10)                                      |
| General law of Core       | 30       | 64 of 83           | One casting ends as one (10), many targets are one event (9), areas on the board, movement and terrain, ability checks (7 each) |
| Not one of the five kinds | 2        | 2 of 83            | The damage of another rule that did not happen (Potent Cantrip), an instance that grows when it is received again (Exhaustion)  |

The laws also slow down without ending. The random rules meet 15 of them after 20 rules, 22 after 40 and 26 after 63.

**Two decisions matter more than the count.**

1. **Is "you may do this at a price" a `give`?** The second author asked this about Nick. It is common: 12 of the 63 random rules need `give:option`, for example Second Wind. If it is a sixth kind of statement, the contract has already failed.
2. **May a `change` have a decider or a limit?** The schema refuses both on purpose. The SRD needs them. "You can roll 1d6 in place of the normal damage of your Unarmed Strike or Monk weapons" (`classes.md:5141`), and Resistance works "only once per turn" (`spells.md:4632`). Shillelagh, Nick, Primal Knowledge and Second-Story Work read the same way.

## The hardest ten

These come from the random sample. The last column names the [overturn condition](../README.md#what-would-overturn-this) each would meet. I judged this from the text, without a run.

| Unit            | What breaks                                                                                                                                                                  | Condition it would meet                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Potent Cantrip  | "the target takes half the cantrip's damage (if any)" (`classes.md:11530`). The amount stands in a branch of another rule that did not run                                   | A function in a rule, unless Core may read another rule's statements  |
| Exhaustion      | "This condition is cumulative" (`rules-glossary.md:778`). One instance keeps a number                                                                                        | A sixth kind, or Core names Exhaustion                                |
| Monk's Focus    | Five options at two prices from one pool (`classes.md:5159`)                                                                                                                 | A sixth kind, if an option is one                                     |
| Breath Weapon   | "you can replace one of your attacks" (`character-origins.md:152`). The option opens inside a running Attack action                                                          | A sixth kind, if an option is one                                     |
| Martial Arts    | With Shillelagh on a Quarterstaff, two rules replace the same die, d6 and d8 (`classes.md:5141`, `spells.md:4937`)                                                           | Reversing the rules changes the result, unless a `change` can ask     |
| Find Familiar   | "it must take a Reaction to deliver the touch when you cast the spell" (`spells.md:2293`). Another creature pays for my casting. A second casting changes the first familiar | A rule's name inside Core, if Core must recognise the old familiar    |
| Meld into Stone | "to the extent that you no longer fit within it" (`spells.md:3803`). Nothing on the board states this                                                                        | A function, unless the table reports it as an event                   |
| Spike Growth    | "2d4 Piercing damage for every 5 feet it travels" (`spells.md:5145`). Each 5 feet of a move is an event that can cause a question                                            | A restart accepts another question's answer, if one move is one event |
| Dispel Magic    | "For each ongoing spell of level 4 or higher on the target, make an ability check" (`spells.md:1832`). The targets are other rules                                           | None, if a rule may be a target and each check names its spell        |
| Calm Emotions   | "those conditions are suppressed for the duration" (`spells.md:912`). A rule is present, silent, and later speaks again                                                      | None, but Core needs a third state between running and over           |

No rule here needed a third phase between `before` and `after`.

## How was this done?

1. [inventory.ts](inventory.ts) lists the published spells of levels 0 to 3, class features up to level 5, species traits, feats and masteries, and adds the 15 conditions of the glossary, which are not Units. That makes 344, each with its SRD lines in [inventory.json](inventory.json).
2. [left-out.json](left-out.json) removes 98 and gives the test for "matters in battle". 42 only hand out another Unit, 12 work during a rest or study, 33 concern information, social play or scenery, and 11 repeat the text of another Unit. 246 remain.
3. The sample is random within each kind, in proportion and with at least three: 33 spells, 15 class features, 5 species traits, 3 feats, 3 masteries and 4 conditions. The twenty written rules were taken out before the draw.
4. [coded.json](coded.json) has one skeleton for each of the 83 rules, with the laws of Core it needs, what no statement can hold, and the sentences I left out.
5. [measure.ts](measure.ts) reads the words out of the skeletons and counts. It stops at a word that the lexicon doesn't have, at a rule outside the sample, and at a claimed second user outside the frame.

Not listed at all: classes, subclasses, species and backgrounds as containers, equipment, magic items and stat blocks. Six early spells have a record that isn't published: Alarm, Arcane Lock, Comprehend Languages, Gentle Repose, Phantom Steed and Silent Image. Five have no record: Create or Destroy Water, Floating Disk, Goodberry, Purify Food and Drink, and Unseen Servant. Fire Shield is a level 4 spell. It counts among the twenty and not in the frame.

## How stable is the coding?

I coded 15 of the sampled rules [again](recoded.json) from the text. The two passes share 90% of their words in the middle version, 91% in the coarser and 86% in the finer. The second pass found 73 distinct words where the first had 70. In 8 of the 15 rules it added a word, and in Vex it said "next attack roll" in another way. **So the counts are probably a little too low.**

This is a weak test. Both passes took place in one session, minutes apart, and I remembered the first. Only another author can show how much of the vocabulary is mine.

## Limits

- One author coded everything and reused words where the meaning fitted. A stricter author would find more.
- 14 rules leave out a sentence, mostly scenery. Each file lists them.
- The skeletons have no order, identity or restart. A word that looks harmless here may need more in Core.
- "Matters in battle" is my reading of 344 texts. Someone else would move some Units across the line.
- The Surface has no records for conditions, so the comparison uses 59 Units.

## What would change the answer?

- **Another author's skeletons** for the same 63 rules, with fewer than about 100 words that still say every sentence. Then the growth is my grain and not the SRD's.
- **A coarser vocabulary that decodes and plays.** If about 70 mechanisms with arguments can carry these rules and still refuse nonsense, the coarser curve is the right one.
- **A flat second sample.** Another 60 random Units should bring about 60 new words, by the power law. If they bring fewer than 20, the list closes.
- **A sixth kind.** If an option counts as one, the question of growth no longer matters.

## Reproduce

It takes a few seconds and prints the same numbers each time.

```sh
cd docs/design/battle-execution/experiments/rule-contract/vocabulary
pnpm exec tsx inventory.ts sample       # the lists and the draw
pnpm exec tsx inventory.ts text haste   # the SRD text, for recoding
pnpm exec tsx measure.ts                # every number on this page
```

To recode, edit `coded.json`, add each new word to `lexicon.json`, and run `measure.ts` again.
