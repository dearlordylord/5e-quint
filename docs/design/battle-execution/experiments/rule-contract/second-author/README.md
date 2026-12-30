# What can an author who never saw the Core not say?

Most of what makes a hard rule hard. Of ten such rules, two play as frozen: Bless with Bane, and Hellish Rebuke stopping a second attack. Four can't be written at all. The other four decode, and three of those lose the sentence that makes the rule.

**The vocabulary fails. The five kinds of statement survive, but only on paper.** I found no rule that needs a sixth kind or a third phase. The ten rules need 33 new words where the first ten needed 32, and for 13 of the 33 I could not name two other rules at levels 1 to 5. Nothing proposed here has been built.

**Status.** Fixture evidence on the disposable Core. No Battle Runtime, Quint model-based testing or public MCP play ran. I wrote the rules and predictions from the SRD, `schema.ts` and the two READMEs (`36eb289e87`), then opened the frozen scenes (`0801102ec2`), then read `core.ts`. Nobody has reviewed this.

## The ten rules

"Plays" means against the unedited [frozen scenes](../expectations/further-rules.ts). Class **a** is a new word in an existing place, **b** a new place, **c** a sixth kind of statement or a third phase. The last column names two rules that first appear at character levels 1 to 5 and would use the same word.

| Rule                                                                                                             | Decodes             | Plays                                                                                                          | Missing                                                 | Class | Others that would use it                               |
| ---------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----- | ------------------------------------------------------ |
| [Counterspell](rules/counterspell.json)                                                                          | Yes, with no effect | No. The caster's slot is already spent when the question comes. Past that, nobody can counter the Counterspell | Any spell                                               | a     | Invisibility, Silence                                  |
|                                                                                                                  |                     |                                                                                                                | A spell with these components                           | a     | Slow, Silence                                          |
|                                                                                                                  |                     |                                                                                                                | Cancel the proposed event                               | b     | Slow (the spell), Sanctuary (the attack)               |
|                                                                                                                  |                     |                                                                                                                | The slot is kept                                        | b     | **None found**                                         |
| [Fireball](rules/fireball.json)                                                                                  | For one target      | No, in both orders. After the first save it asks for damage, not for the second save                           | A spell aimed at a point                                | b     | Sleep, Silence                                         |
|                                                                                                                  |                     |                                                                                                                | Each creature in an area                                | b     | Breath Weapon, Turn Undead                             |
|                                                                                                                  |                     |                                                                                                                | An amount rolled once and used again                    | b     | Breath Weapon, Vampiric Touch                          |
|                                                                                                                  |                     |                                                                                                                | More for a higher slot                                  | a     | Hellish Rebuke, Divine Smite                           |
| [Fire Shield](rules/fire_shield.json)                                                                            | Warm shield only    | No. The attacker is asked to order the damage and the flames. If damage is chosen, the rest plays              | Choose one of two                                       | a     | Blindness/Deafness, Protection from Energy             |
|                                                                                                                  |                     |                                                                                                                | A melee attack                                          | a     | Divine Smite, Cleave                                   |
|                                                                                                                  |                     |                                                                                                                | The attack is over                                      | a     | **None found**                                         |
| [Feather Fall](refused/feather_fall.json)                                                                        | No                  | No. Nothing is asked                                                                                           | A creature falls                                        | a     | Slow Fall, Fly when it ends                            |
|                                                                                                                  |                     |                                                                                                                | It lands. Damage "from this fall"                       | a     | **None found** for landing. Slow Fall for the damage   |
|                                                                                                                  |                     |                                                                                                                | Up to so many creatures of your choice                  | b     | Aid, Slow                                              |
| [Nick](refused/nick.json)                                                                                        | No                  | No. The first attack plays, then no extra attack is offered                                                    | Something you may do at a time you choose               | b     | Cunning Action, Second Wind                            |
|                                                                                                                  |                     |                                                                                                                | An attack as an operation                               | a     | Cleave, the Monk's Bonus Unarmed Strike                |
|                                                                                                                  |                     |                                                                                                                | The price "Bonus Action"                                | a     | Cunning Action, Rage                                   |
|                                                                                                                  |                     |                                                                                                                | The price "part of the Attack action"                   | a     | **None found**                                         |
|                                                                                                                  |                     |                                                                                                                | Once per turn                                           | b     | Sneak Attack, Cleave                                   |
|                                                                                                                  |                     |                                                                                                                | Without the ability modifier. With another Light weapon | a     | Cleave for the modifier. **None found** for the weapon |
| [Great Weapon Fighting](refused/great_weapon_fighting.json) with [Savage Attacker](refused/savage_attacker.json) | No                  | No. After the hit it asks for the damage dice, and Savage Attacker is never offered                            | A change to the damage dice of my own attack            | b     | Sneak Attack, Divine Smite                             |
|                                                                                                                  |                     |                                                                                                                | Roll the dice again                                     | a     | Empowered Spell, the Halfling's Luck                   |
|                                                                                                                  |                     |                                                                                                                | A die counts as at least 3                              | a     | **None found.** Reliable Talent comes at level 7       |
|                                                                                                                  |                     |                                                                                                                | Held in two hands                                       | a     | **None found**                                         |
| [Bless](rules/bless.json) with Bane                                                                              | For one target      | **Yes**                                                                                                        | Up to three creatures. More for a higher slot           | b, a  | As above                                               |
| [Sanctuary](rules/sanctuary.json)                                                                                | Only its endings    | No. The attack roll comes at once, with no save                                                                | An attack is aimed, before its roll                     | a     | Reckless Attack, Vex                                   |
|                                                                                                                  |                     |                                                                                                                | Choose a new target                                     | b     | **None found.** Mirror Image alone comes close         |
|                                                                                                                  |                     |                                                                                                                | A damaging spell                                        | a     | **None found**                                         |
| [Relentless Endurance](refused/relentless_endurance.json)                                                        | No                  | No. The Orc falls to 0 and nothing is asked                                                                    | Damage that is only proposed                            | b     | Stone's Endurance, the Resistance cantrip              |
|                                                                                                                  |                     |                                                                                                                | Uses that come back with a rest                         | b     | Second Wind, Stone's Endurance                         |
|                                                                                                                  |                     |                                                                                                                | Drop to 1 instead. It would drop to 0 and not be killed | a     | **None found.** Death Ward comes at level 7            |
| [Hellish Rebuke](rules/hellish_rebuke.json)                                                                      | Yes                 | **Yes**, and the Core refuses the dead goblin's second attack                                                  | More for a higher slot                                  | a     | As above                                               |

The two that play cost the contract little. Hellish Rebuke was already one of the prototype's neighbours and I wrote it the same way again. Bless is Bane with another sign.

"None found" is a search of the SRD by phrase, not a proof. Slow, Fly, Protection from Energy and Vampiric Touch are level 3 spells, so they arrive at character level 5.

## Why is no rule in class c?

Nick came closest. "You can make one extra attack as a Bonus Action later on the same turn" (`equipment.md:76`) answers no event, so `before` and `after` don't fit. The SRD itself speaks of having it: "you have a Bonus Action to take only if a rule explicitly says so" (`rules-glossary.md:273`). A fact that is true meanwhile is a `give`. But this `give` would hold a price, a decider and operations. **If you count that as a sixth statement, the contract has failed.** I don't, because nothing about time or order changes.

Sanctuary and Relentless Endurance look like a third phase. They only need `before` on two more events.

## The smallest general additions

| Addition                                                                                                          | Covers                                                         |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `cancel` as an operation inside `before`                                                                          | Counterspell, and losing the attack under Sanctuary            |
| `before` on `damage_taken`, and on a new `attack_aimed`                                                           | Relentless Endurance, Sanctuary                                |
| Creatures as a list: chosen up to a number, every creature within a distance of a point, or all that fall at once | Fireball, Bless, Bane, Feather Fall                            |
| A roll with a name, that later amounts may use                                                                    | Fireball                                                       |
| `change` for damage I deal, with `roll_again`                                                                     | Savage Attacker, and the place for Great Weapon Fighting       |
| A limit inside `may`, with a name so that two offers can share it                                                 | Nick and Light together, Savage Attacker, Relentless Endurance |
| `give` an option with a price                                                                                     | Light. Nick is then the same option at another price           |

Four changes belong in the Core and need no word from an author.

- **A proposed casting can't go away.** `cast` pays first and then proposes an event that nothing can alter.
- **A spell cast as a Reaction is not announced.** The Core shows Shield to nobody, even to a Counterspell that names it.
- **Several damages at once are one fact.** `perform` finishes the first target's damage and everything it causes before it reaches the second. Both Concentration saves must be open together, because the caster's player orders them. A list of targets alone would not fix this.
- **One spell cast twice counts once.** Two Clerics who bless one Fighter give two dice today, and Fire Shield cast twice burns twice. "That target gains the spell's benefit only once" (`spells.md:254`).

## How fast do the words grow?

| Rules | Which                                                   | New words | All words | New per rule |
| ----- | ------------------------------------------------------- | --------- | --------- | ------------ |
| 5     | The five of the fight                                   | 26        | 26        | 5.2          |
| 10    | Push, Flaming Sphere, Rebuke, Bane, Magic Missile       | 6         | 32        | 1.2          |
| 15    | Counterspell, Fireball, Fire Shield, Feather Fall, Nick | 22        | 54        | 4.4          |
| 20    | The other five here                                     | 11        | 65        | 2.2          |

The first two rows are the prototype's own count. The last two count what the table above names, with places included: 4, 4, 3, 4, 7, then 4, 0, 3, 4, 0. Where a table row names two things, I count two. Nick's 7 include the Light property it changes. I left out light, burning objects and the speed of a slow fall.

The curve does not flatten. The two cheap rows are rules close to earlier ones. These ten were chosen to be hard, so 3.3 words per rule is not a forecast for the whole SRD.

## Wrong versions that decode

Each file in [wrong/](wrong/) decodes and plays to an end without an error.

| File                                                                      | What happens                                                                        |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [counterspell_as_immunity](wrong/counterspell_as_immunity.json)           | The target also takes nothing from a second Wizard's Fireball, and the slot is lost |
| [fire_shield_two_offers](wrong/fire_shield_two_offers.json)               | The caster takes both shields. One hit burns twice                                  |
| [sanctuary_at_the_hit](wrong/sanctuary_at_the_hit.json)                   | The attack hits for 0, and Push still moves the warded creature                     |
| [feather_fall_as_resistance](wrong/feather_fall_as_resistance.json)       | A hammer does half damage                                                           |
| [savage_attacker_as_extra_dice](wrong/savage_attacker_as_extra_dice.json) | Both rolls count, on every hit of the turn                                          |

My honest files are wrong too where the word is missing. Fire Shield also burns an archer 5 feet away. Counterspell takes a Reaction and a slot, and Fireball goes on. An empty `onFail` with an empty `onSuccess` decodes, and `omits` is text that nothing checks.

A mistake in a rule without `spell` is reported as `Missing key at ["spell"]`. The real mistake is not named.

## Is the contract overturned?

| Condition in the decision             | Answer                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------- |
| A rule needs a function               | No                                                                                 |
| Core names a rule                     | No. But the four Core changes above are needed first                               |
| A sixth kind of statement             | No, if an option with a price is a `give`. That is a decision for the lead         |
| Reversing the rules changes something | No, in the two scenes that play and in Fire Shield past its first divergence       |
| A restart changes something           | Not tested in a new process. The save became text and was read again at every step |
| A frozen expectation must change      | Undecided for Fire Shield, below                                                   |

**Fire Shield is a dispute about the rule.** The frozen scene burns the attacker after the attack, following [ruling A112](../../../../../assumptions/rolls-hits-and-reactions.md#a112-fire-shields-damage-comes-once-the-attack-is-over-whatever-the-hit-did). The SRD says "whenever a creature within 5 feet of you hits you with a melee attack roll, the shield erupts with flame" (`spells.md:2472`) and gives no order against the damage. The Core treats this as a tie and asks. Either the vocabulary gets "the attack is over" for one rule, or the ruling yields to the general tie. I recommend the second, because Push already works that way.

**What would show that I am wrong.** Build `cancel`, a list of targets and `before damage_taken`, and play the frozen Counterspell, Fireball and Relentless Endurance scenes. Fireball is the likeliest to break the Core, because both saves must be open at once. If that needs a sixth statement or a phase, the contract is over.

## Questions the outside did not answer

I logged these while writing, before reading the Core. The answers came later.

| Question                                                                 | Answer from the runs or `core.ts`                                    |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| How do I say "any spell"?                                                | You can't                                                            |
| What does Core compare again for a proposed `spell_cast`?                | Nothing. It always happens                                           |
| Can someone who is neither caster nor target answer it?                  | Yes                                                                  |
| Can Counterspell answer Counterspell?                                    | No                                                                   |
| What is the `target` of a spell aimed at a point?                        | There must be a creature                                             |
| Are the `dice` in both branches of a save one roll?                      | Each is its own roll, and only one branch runs                       |
| How do I write "as you choose" between two things?                       | You can't                                                            |
| Where is "melee"? Does `any` weapon include a spell attack?              | Nowhere. The Core has no spell attacks                               |
| Is the weapon's damage in a tie with my `after attack_hit`?              | Yes, and the creature whose turn it is orders them                   |
| What happens if a spell is cast again on its bearer?                     | Both stay and both count                                             |
| Are falls outside the contract, or not there yet?                        | Still open. The schema can't tell you                                |
| Is the Light property a rule or the table's action?                      | The table's. It simply attacks again                                 |
| How does a rule offer something when the player likes?                   | It can't                                                             |
| Where does a rule remember that it was used?                             | Nowhere, except `freeCastings` for spells                            |
| How does an attacker change their own damage?                            | It can't. `change` is read from the creature that takes the damage   |
| With both feats, do 1s become 3s before I pick a roll?                   | The frozen scene says yes. The contract has no order for two changes |
| Is anyone asked about the order of the Bless and Bane dice?              | No. They are sorted by the name of the instance                      |
| Is a Death Saving Throw a `saving_throw`?                                | Death Saving Throws are not built                                    |
| What is there before the attack roll?                                    | Nothing                                                              |
| Does the Warding Bond's share count as damage dealt?                     | No. It has no dealer                                                 |
| Is `at_0_hit_points` true before or after a character falls Unconscious? | The same moment                                                      |
| Can the bearer use Hellish Rebuke at 0 Hit Points?                       | No. The Core checks for every Reaction                               |
| Who cancels a dead attacker's second attack?                             | The table sends it, and the Core refuses it                          |
| Which word was wrong in a refused feature?                               | The message doesn't say                                              |

## How far do the runs reach?

- [judge.ts](judge.ts) plays the eleven frozen scenes and prints the first divergence of each. It matches the Bless and Bane dice by name, because the frozen file says a swap changes nothing. For Counterspell and Fire Shield it also forgives the first divergence and looks for the next.
- **Controls.** With the content of Bless, Bane, Hellish Rebuke or Fire Shield emptied, its scene is noticed. Hold Person only supplies the saving throw in the Bless scene, and emptying what it begins is not noticed.
- [own.ts](own.ts) plays the 14 scenes in [predictions.ts](predictions.ts), written before I saw the Core. All 14 end as I predicted for this contract, and 9 of those ends contradict the SRD. Two asked or refused something I hadn't predicted, printed after `but:`. I corrected my setups after the first run, for example so that a caster has slots of one level. Three more scenes at the end were written after reading the Core.

```sh
docs/design/battle-execution/experiments/rule-contract/second-author/check.sh
```
