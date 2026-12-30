# Can Core play a rule from the record that Surface already publishes?

Yes for a rule, no for the catalog. Of the 31 rules that were written by hand, 19 come out of their published record without a second description. Sixteen of them carry the handwritten statements, one with another name for its limit, and all play the frozen fight in every order. But the 72 compilers behind those 19 cover only 20 of the 231 battle Units at levels 1 to 5. Half of the catalog needs about 112 more pieces and all of it 576, of which 443 serve a single Unit. **Translating whole records into the contract is one compiler per Unit under another name.** One split does better: Core reads only what decides who may answer, when, at what price and for how long, and hands the rest of the record to the host unread. By my count 91 Units then need nothing new and 13 further pieces reach half of the catalog, though all of it still takes 218. Nobody has played that split yet.

**Status.** Fixture evidence on the disposable Core of the [prototype](../prototype/README.md). No Battle Runtime, Quint model-based testing or public MCP play ran, and nobody has reviewed this. It makes no claim about production. The compilers' author had read the handwritten rules, so equal statements show that the record is enough. They don't show that somebody else would write the same compiler.

## The curve

A piece is one Surface word in one place, such as the trigger `on_attached_damaged` or the effect `heal_hp`, or one argument or field that a known word lacks. A Unit is covered when no piece of its record is missing and the result decodes. The order takes next what completes the most Units for each piece, so a better order may exist.

```text
Units covered after so many further pieces, all pieces, of 231
   0 ##### 24
  40 ############## 70
  80 #################### 99
 120 ######################## 120
 160 ########################### 136
 200 ############################## 151
 240 ################################# 167
 280 #################################### 178
 320 ###################################### 189
 360 ######################################## 198
 400 ######################################### 206
 440 ########################################### 214
 480 ############################################ 221
 520 ############################################# 226
 560 ############################################## 230
 576 ############################################## 231

Units covered after so many further pieces that are laws of Core
   0 ################## 91
  40 ############################# 144
  80 #################################### 178
 120 ######################################## 201
 160 ########################################### 216
 200 ############################################## 228
 218 ############################################## 231
```

| Units     | All pieces | Laws only |
| --------- | ---------- | --------- |
| 25% (58)  | 28         | 0         |
| 50% (116) | 112        | 13        |
| 75% (174) | 262        | 76        |
| 90% (208) | 407        | 138       |
| All, 231  | 576        | 218       |

**Where the start lies.** The compilers for the 31 are 8 families and 64 words. They cover 18 of the 31 inside the frame, because Fire Shield is a level 4 spell, and two Units more: Inflict Wounds and Shatter. A second pass added every word that the contract can already say and that no written rule had needed. It brought four Units: Protection from Energy, Expeditious Retreat, Cunning Action and Steady Aim. Of these 24, seven drop a part that matters and say so. So the limit is what the contract can say and not my diligence.

**Counting families is misleading.** Surface has 53 families here. Eleven have a compiler and hold 186 of the 231 Units. The other 42 hold 45, no more than three each. That looks like a few compilers for most of the catalog. It isn't, because the family is only the envelope. `activation` alone holds 93 Units with very different contents.

**What pays first.** `heal_hp` with the spellcasting modifier completes 3 Units. Cantrips, their damage by level, spell attacks and `modify_speed` complete 6 together. After about 30 pieces nearly every further one completes one Unit or none.

[curve.ts](curve.ts) prints all of it. `curve.ts pieces` lists each piece with its class and its Units.

## The 31

"Same" compares targets, times, prices and statements with the handwritten JSON.

| Unit                     | Result                                                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shield                   | Same                                                                                                                                                                   |
| Uncanny Dodge            | Same                                                                                                                                                                   |
| Counterspell             | Same                                                                                                                                                                   |
| Hellish Rebuke           | Same                                                                                                                                                                   |
| Feather Fall             | Same                                                                                                                                                                   |
| Fireball                 | Same, without burning objects                                                                                                                                          |
| Fire Shield              | Same, without light                                                                                                                                                    |
| Bless                    | Same                                                                                                                                                                   |
| Shield of Faith          | Same                                                                                                                                                                   |
| Push                     | Same                                                                                                                                                                   |
| Relentless Endurance     | Same                                                                                                                                                                   |
| Savage Attacker          | Same but for the name of its limit                                                                                                                                     |
| Warding Bond             | Same. Both drop "willing" and the rings                                                                                                                                |
| Graze                    | Same. Both drop "can be increased only by increasing the ability modifier"                                                                                             |
| Sanctuary                | Same. Both drop "or a damaging spell"                                                                                                                                  |
| Nick                     | Same. Both drop "instead of as a Bonus Action"                                                                                                                         |
| Hold Person              | **Differs.** The record has no "that you can see"                                                                                                                      |
| Bane                     | **Differs**, for the same reason                                                                                                                                       |
| Magic Missile            | **Differs**, for the same reason. Both put all darts on one target                                                                                                     |
| Flaming Sphere           | Refused. Laws: an area as an event's place, a paid option for the caster, a save for whom the sphere touches. Host: moving it. Value: damage by slot after the casting |
| Second Wind              | Refused. Host: healing. Value: an amount by class level                                                                                                                |
| Aid                      | Refused. Host: a higher maximum. Value: a plain number by slot                                                                                                         |
| Entangle                 | Refused. Host: a cube. Value: Restrained                                                                                                                               |
| Topple                   | Refused. Values: Prone, and a DC from the attack                                                                                                                       |
| Unarmored Defense (Monk) | Refused. Host: what is worn, base Armor Class. Value: the formula                                                                                                      |
| Magic Initiate (Cleric)  | Refused. Sheet: the record names only the spell list                                                                                                                   |
| Extra Attack (Barbarian) | Refused. Law: how many attacks an Attack action has                                                                                                                    |
| Second-Story Work        | Refused. Host: a Climb Speed. Law: another ability instead, if the player wants                                                                                        |
| Primal Knowledge         | Refused. Law: the same choice, while Rage is active. Sheet: a proficiency                                                                                              |
| Martial Arts             | Refused. Laws: a Bonus Action strike, another damage die, another ability. Host: what is held and worn                                                                 |
| Alter Self               | Refused. Law: a choice that can be replaced later. Host: swimming, breathing, natural weapons                                                                          |

I froze [these expectations](predictions.json) first. The 19 and the 12 are the ones I expected, and so is the number of families. I guessed 55 words and needed 64. I guessed 35 covered Units and got 20. I called Graze whole, but it drops a limit.

### What the records leave out

[facts.ts](facts.ts) prints families, triggers, conditions, amounts and durations of each record, and checks each claim below against the record and the SRD text. 18 of the 31 records lack a sentence that matters in battle.

- **Sight is the commonest gap.** "You can see" stands in the text of 38 battle Units, and 27 of their records say nothing of it. "Choose a Humanoid that you can see within range" (`spells.md:3216`) is one.
- **Entangle** lacks the Difficult Terrain, "(other than you)" and the escape by a Strength (Athletics) check (`spells.md:2134`, `2136`).
- **Magic Initiate** holds the name of the spell list and nothing else.
- **Remove Curse**, outside the 31, holds only the effect `none`.
- **Counterspell** and **Hellish Rebuke** say that one target is chosen. That it is the caster, or the creature that dealt the damage, stands in no field.

## One word with two meanings

The compilers refuse what they don't know. That does not protect them against a word they know and misread. Three cases showed up only when I read the SRD text of what had newly compiled.

| Record                                                                        | What it says                                  | What it means                                                                         |
| ----------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------- |
| Divine Favor, a `damage` effect at `attack_hit`                               | The same word as the damage of Inflict Wounds | More damage of this attack: "an extra 1d4 Radiant damage on a hit" (`spells.md:1871`) |
| Blur and Vex, both `modify_roll_advantage` on `attack_roll` with no `affects` | The same, but for the mode                    | Blur: attacks **against** the bearer. Vex: the bearer's **own** next attack           |
| Mind Spike, only a save and damage                                            | Concentration on nothing                      | The caster keeps knowing where the target is (`spells.md:3863`)                       |

My first count called Divine Favor and Mind Spike covered. A second damage would ask for a second Concentration save and miss the doubled dice of a Critical Hit. Both are refused now, as are eight records that don't say whose attack they mean. Seven more begin with a save, and nothing says whether what follows depends on it: it does for Ensnaring Strike and not for Moonbeam.

Native code can live with this because it reads the whole shape. Its reader for Blur takes a missing `affects` as "against me" (`perception-gated-attack-roll-defense.ts:492`), and its reader for Vex takes the same silence as the bearer's own attack (`weapon-mastery.ts:407`).

## What did native code already know?

[native.ts](native.ts) asks the native readers about the same records. **135 readers admit 188 of the 231 Units, and 120 of them admit one.** The most used are `saveGatedDamage` with 12 and `spellAttackDamage` with 11. The other 43 are read elsewhere or not at all. So the long tail is no fault of the contract. It is the SRD, and both designs pay for it.

What the compilers had to say again, because no record says it:

| Knowledge                                                                                                                                                                                     | In the compiler                      | In native code                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------ |
| The target of a Reaction spell is the creature that caused it                                                                                                                                 | `triggered_reaction`                 | `spell-cast-interruption-reaction.ts:872`                                |
| Fire Shield burns once the attack is over ([ruling A112](../../../../../assumptions/rolls-hits-and-reactions.md#a112-fire-shields-damage-comes-once-the-attack-is-over-whatever-the-hit-did)) | `retaliatory_damage`                 | `pendingMeleeHitRetaliatoryDamage`, `melee-hit-retaliatory-damage.ts:90` |
| A mastery speaks of this weapon                                                                                                                                                               | From the kind of the Unit            | `weapon-mastery.ts:172`                                                  |
| What the extra attack of the Light property is                                                                                                                                                | The whole compiler for Nick's family | The reader returns only a label (`weapon-mastery.ts:182`)                |
| 1 round of Shield ends at the start of your next turn                                                                                                                                         | `timed`                              | `triggered-armor-defense.ts:30`                                          |

The compilers join words freely, and native readers don't. That is why four Units came for nothing. It is also why Divine Favor came out wrong.

## Where the contract has no place

[classes.json](classes.json) puts each of the 576 pieces in one class by hand.

| Class   | Meaning                                                                                  | Pieces | For one Unit | Units that lack one |
| ------- | ---------------------------------------------------------------------------------------- | ------ | ------------ | ------------------- |
| Law     | Core must know it to decide who answers, when, at what price, in what order, or how long | 212    | 166          | 134                 |
| Host    | An operation or a fact of the board. Core could hand it on                               | 220    | 180          | 137                 |
| Value   | Another number, name or filter in a place that exists                                    | 93     | 63           | 122                 |
| Sheet   | Settled before the fight or in a rest                                                    | 45     | 31           | 28                  |
| Surface | The record says too little, or two things with one word                                  | 6      | 3            | 21                  |

The commonest laws are a spell attack (16 Units), an action as a price (12) and an option that the caster pays for later (9). The commonest values are cantrips and their damage by level (19 each).

## What this means for the decision

The [third consilium](https://github.com/dearlordylord/5e-quint/blob/docs/1349-claude-records/docs/design/battle-execution/experiments/rule-contract/consilium-3/README.md) decided to build a kernel that says who may answer, at what price and in what order, and holds no state. Fable accepted the vocabulary "only as one vocabulary with Surface". My recommendation:

1. **Drop handwritten rule files for the first slice.** Shield and Uncanny Dodge, its two rules, compile whole from their records to the same statements. A second description of them buys nothing.
2. **Don't plan a full compiler.** It would grow by 2.8 pieces for each remaining Unit.
3. **Let the kernel read laws and hand the rest on.** This fits the boundary that the consilium drew. It also shows the price: 13 further pieces for half of the catalog and 218 for all of it, which are the 212 laws and the 6 words that Surface has to repair.
4. **Repair the words with two meanings in Surface first.** A kernel that reads word by word is wrong wherever only the shape decides. Three repairs concern 19 records: say whose attack a roll mode concerns, tell extra damage from damage, and say whether what lasts depends on the first save.
5. **Treat missing sight as a Surface gap** and not as something for a compiler to guess.

**The cheapest experiment that could prove me wrong.** Give the kernel one operation, "host, do this", that carries a Surface effect unread. Then play Second Wind, Topple, Aid and Entangle, which lack no law by my count. If Core must look into any of those effects to order or ask correctly, the 91 is too high. The danger is real: Core's ordering law already needs to know which clauses change this attack's damage.

## What ran?

| Check                                                                 | Result                                                                                                                                                                                                                        |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The prototype's 86 scenes with every compiled rule in place           | 84 as before. 81 scenes use a compiled rule, none of them edited                                                                                                                                                              |
| The two that differ, `out-of-reach` and `who-can-be-chosen`           | An unseen target is accepted. With "that you can see" put back by hand both pass                                                                                                                                              |
| The third author's nine playable scenes                               | 9 of 9, two of them with Shield of Faith                                                                                                                                                                                      |
| [Three scenes](more-scenes.ts) for four Units that nobody wrote       | 3 of 3 in every order, and each fails when a new rule is emptied                                                                                                                                                              |
| Orders of installation for the frozen scenes                          | 23,537 arrangements of 33 scenes, with the same questions and results                                                                                                                                                         |
| Every value of every compiled record changed                          | 481 values in 21 records. 260 changes are refused, and 77 make a scene fail. 40 change the rule and no scene here notices. 91 are named as omitted, or are ids, labels, components and scenery. 13 have no other value to try |
| An unknown word or an unknown field, in every place of the 21 records | 398 tried, none skipped                                                                                                                                                                                                       |
| Records with a family that has no compiler                            | 45 of 45 refused                                                                                                                                                                                                              |

Interactions that ran here for the first time: Inflict Wounds on a bonded creature, and Shatter against Protection from Energy. Expeditious Retreat played alone. Everything else repeats known scenes.

**First divergences.**

- [first-run.txt](first-run.txt) is the first run, unchanged, with the two sight scenes.
- My three new scenes failed at first by my own mistake. I had given the casters several slots, and Core rightly asked which one. I also had the name of a question wrong.
- **The controls found many places where my compilers skipped something in silence.** One traversal had marked a whole record as read, so an unknown field anywhere in Bless was ignored. Others didn't look at Shield's range, at Counterspell's components or at the level from which a higher slot counts. Now every plain value of a word must be read or the record is refused. That also uncovered fields I had missed in three Units, such as Daylight's `sunlight`.

The 40 unnoticed changes are mostly the casting time, the minutes of a duration, the level and one foot more of range, which no scene here reads. Seven belong to Shield of Faith, whose bonus only the third author's scenes read. [third.ts](third.ts) changes it to +3 there, and both scenes fail. Where Surface accepts only one value, the changed record went to the compiler undecoded.

The orders ran at `9ecff37733` and the controls at `95a72648e3`, both on the server, in `/srv/logs/1349-claude-s2c-orders-1` and `-controls-1`. After the orders, one more refusal was added to a compiler, and no compiled rule changed. Shield of Faith's controls ran here.

## Limits

- **The number of missing pieces is a lower bound.** Behind a word without a compiler I count the unknown words inside it, but not what it would do to its neighbors.
- **The grain is mine.** An argument such as "Advantage on a saving throw" counts as a piece of its own. The classes are my reading of 576 names.
- **"Laws only" is inferred.** No rule was played that way.
- The 15 conditions of the glossary matter in battle and have no record, so they are not in the 231.
- I read the SRD text of the 24 covered Units. Shatter's record lacks "A Construct has Disadvantage on the save" (`spells.md:4899`), so it is covered as a record and not as a rule.
- Restarts were not repeated, because the statements are the ones that the prototype restarted.
- Steady Aim and Cunning Action have handwritten rules but are not among the 31. The Light property is no Unit, so its handwritten rule stays.

## Reproduce

From the repository root. Nothing in `prototype/` or `packages/` is changed.

```sh
cd docs/design/battle-execution/experiments/rule-contract/from-surface
pnpm exec tsx facts.ts           # what the 31 records hold and leave out
pnpm exec tsx play.ts compare    # compiled beside handwritten
pnpm exec tsx curve.ts           # every number of the curve
pnpm exec tsx native.ts          # the native readers of the same records
./check.sh play                  # or types, orders, controls
```

[reading.ts](reading.ts) is the strict reader, [compile.ts](compile.ts) the compilers, and [publish.ts](publish.ts) the only place that gives a rule its id and name.
