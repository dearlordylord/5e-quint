# Does the contract hold when the rules get hard?

Yes for nine of ten hard rules, but the vocabulary keeps growing. The first version of this prototype played its first five rules and failed on most of [ten harder ones](../second-author/README.md). This second version adds general laws to Core and rewrites those ten rules in [further/](further/). Counterspell, both Fireball orders, Fire Shield, Feather Fall, Nick, Bless with Bane, Sanctuary, Relentless Endurance and Hellish Rebuke now play exactly as [frozen](../expectations/further-rules.ts), with the same five kinds of statement. Great Weapon Fighting stays unwritten on purpose.

The price is a Core twice as large. One question is left for the lead: [is an option with a price still a `give`?](#did-anything-overturn-the-contract)

**Status.** Fixture evidence on a disposable Core. No Battle Runtime, Quint model-based testing (MBT) or public MCP play ran, and nobody has reviewed it. I did not write the first version, the frozen scenes or the outside author's rules. I had read all of them, and the review of the first version, before I wrote any of this.

## What does an author write now?

This is Sanctuary without its header, its duration and its endings. "Any creature who targets the warded creature with an attack roll [...] must succeed on a Wisdom saving throw or either choose a new target or lose the attack" (`spells.md:4709`).

```json
{
  "kind": "before",
  "event": {
    "kind": "attack_aimed",
    "attacker": "another",
    "target": "me",
    "weapon": "any"
  },
  "do": [
    {
      "kind": "save",
      "who": "attacker",
      "ability": "wis",
      "dc": { "kind": "spell_save_dc", "of": "source" },
      "onFail": [
        { "kind": "cancel" },
        {
          "kind": "attack",
          "by": "attacker",
          "weapon": "of_this_attack",
          "at": "another",
          "orNobody": true
        }
      ],
      "onSuccess": []
    }
  ]
}
```

No word says "choose a new target". The attack is cancelled and another may be made. The outside author had found no second rule for that word, and it turned out that none is needed.

A spell's header now says how it is cast: its time, and its targets or its area. A target that the text doesn't let you choose is refused before anything is paid. A target that you may choose but that can't be affected still costs the slot (`spells.md:236`). So "that you can see within range" belongs in the header, and "Humanoid" stays an `if`.

The author still says nothing about order, saving, simultaneous damage, who may answer a casting, or when a slot is spent.

## Which laws does Core have now?

None of them knows a rule. Each has a scene that fails when the law is broken.

| Law                                    | What it does                                                                                                                                                                                                             | What it needed from authors |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| Check, propose, commit                 | An unlawful action is refused and costs nothing. A casting is proposed, others answer it, and only then is its slot expended. A countered one has wasted its Reaction or action and keeps its slot (`spells.md:1497`)    | `cancel`                    |
| A Reaction spell is a casting          | Whoever pays `casting` casts. Shield, Feather Fall and Counterspell can be countered                                                                                                                                     | Nothing                     |
| One fact can concern several creatures | Everybody saves, the dice are rolled once, every amount and every drop to 0 is settled, all is taken, all consequences are collected, and only then is anything done                                                     | Nothing                     |
| The same spell counts once             | Of several castings on one creature the most recent applies (`spells.md:254`). Nothing that a casting begins here depends on its slot, so all are equally potent                                                         | Nothing                     |
| What changes an amount comes before it | Core reads which amounts of this attack a clause can change, also behind a save or a choice, and puts it before the damage. A harmless gift for this attack is an ordinary tie                                           | Nothing                     |
| Damage knows its attack                | Work can be owed at the hit and wait until the attack is over, as [ruling A112](../../../../../assumptions/rolls-hits-and-reactions.md#a112-fire-shields-damage-comes-once-the-attack-is-over-whatever-the-hit-did) says | `wait`                      |
| What is true is read in one place      | Conditions, this attack, the damage's dealer and a Speed of 0 mean the same for every reader ([truth.ts](truth.ts))                                                                                                      | Nothing                     |

Two of the ordering laws still look at what a clause contains and not at an amount. Work that can only end its own rule is dropped once the rule is over, and work that only gives an option for later is never put to a vote. Both are true of any rule with that content.

### The hardest case, by hand

The enemy Wizard casts Fireball at the Wizard, and the rescuer stands 50 feet behind it. This is the frozen scene `counterspell-on-counterspell`.

```text
Fireball is proposed                    enemy Wizard's slot: still there
  Wizard: Counterspell? yes             Reaction spent, slot still there
    Counterspell is proposed
      rescuer: Counterspell? yes        Reaction spent
        nobody can answer               rescuer's slot expended
        Wizard's Constitution save      fails, so its casting is cancelled
    Counterspell is gone                Wizard keeps its slot
  nobody else can answer                enemy Wizard's slot expended
Fireball is cast
```

A casting without a slot is different. The text spares only a slot, so I let a countered free casting be used up. That is a reading, and no scene tests it.

## What makes a question the same question?

Its name now holds a digest of everything accepted before it, then the cause, the instance, the clause, the place in the clause, the purpose and the decider, as nested JSON. The digest starts from the whole world, the rules, the reading and the action.

| Attempt                                                      | First version          | Now                                         |
| ------------------------------------------------------------ | ---------------------- | ------------------------------------------- |
| An 18 in one branch and a natural 20 in another offer Shield | One question           | Two. A yes from one is refused by the other |
| Two dice from one instance                                   | Crashed: "Asked twice" | Two questions                               |
| Two instances with one id, or somebody twice in the order    | Accepted               | Refused                                     |
| A creature or a key twice in the text of a save              | The last one won       | Refused                                     |
| An attack on nobody                                          | Crashed                | Refused                                     |

Reversing every object's keys, moving any instance, and reversing the statements inside every rule change no scene.

## What ran?

| Check                                                                       | Result                                                                                                                     |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Frozen fight                                                                | 23 of 23                                                                                                                   |
| Frozen further rules                                                        | 10 of 11 scenes. The eleventh stops where Great Weapon Fighting would count a 1 as a 3                                     |
| The judge itself                                                            | 2,249 frozen values changed one at a time, and every change is noticed                                                     |
| Frozen wrong answers                                                        | 11 of 11 refused                                                                                                           |
| [Scenes of the first author](own-scenes.ts)                                 | 15 of 15, one of them corrected, see below                                                                                 |
| [My scenes for the laws](law-scenes.ts)                                     | 37 of 37                                                                                                                   |
| Orders of installation                                                      | 24,411 arrangements of 85 scenes, with the same questions and results                                                      |
| Restart in a new process at every question of the 33 playable frozen scenes | 182 of 182 go on exactly as before. Each first refused every other question's answer and misshapen ones, 29,090 in all     |
| Broken Cores                                                                | 40 of 40 noticed by the scene or check named for it                                                                        |
| One part removed from each of the 22 rules                                  | 87 parts missed by some scene. Five are redundant: the Bond's three "within 60 feet" and Fire Shield's two "within 5 feet" |

**The judge was the first thing to repair.** The first version told nobody its amounts, so its judge could not compare them. When I changed 1,611 declared values of the frozen fight one at a time, 803 changes went unnoticed. Core now tells every roll, comparison and damage with its steps, and the judge holds each against the frozen file, in order, together with the state at that moment. No frozen scene turned red, so the first version's arithmetic was right.

**The laws were stated before the new Core existed.** I committed 26 scenes at `302f343596` and played them on the first Core. 25 failed. (That commit's message says 21 of 22, which is a miscount.) The new Core played all 26 at its first complete run, so I broke it in one place for each law to see the scenes fail.

**Three things came out only afterwards.**

- Two damages of one effect on one creature did not know of each other. An Orc with 8 Hit Points that takes 5 Fire and 5 Cold was never offered Relentless Endurance. I expected this hole, wrote the synthetic scene, saw it fail and repaired it.
- Two allies want to counter one Fireball. While the first casts Counterspell, the second is asked whether to counter that one too. I had not expected this question. The text allows it: "a creature [...] casting a spell" (`spells.md:1492`).
- Taking the rules apart showed 22 parts that no scene missed, such as every spell's range. Eight more scenes now miss 20 of them. The other two are listed as redundant.

Interactions that ran here for the first time, beyond the frozen ones: Counterspell with Shield, with Hold Person and with Feather Fall. Fireball on a bonded pair, where the Cleric falls and still owes the Rogue's share. Two Rebukes of one Fireball. Relentless Endurance against knocking out. Warm against chill Fire Shield. Sanctuary with Shield, with Fire Shield and with another Sanctuary. Fire Shield after a Push. The orders, restarts and removed parts repeat known combinations and are no new interactions.

**One expectation of the first author changed.** `out-of-reach` expected that a Hold Person on somebody unseen or too far costs its slot. "Choose a Humanoid that you can see within range" (`spells.md:3216`) leaves no such choice, so the action is now refused and nothing is paid. No frozen scene says anything about it.

## How fast do the words grow?

[words.ts](words.ts) counts every key and every fixed value in the JSON. Counted so, the first version had 91 words after five rules and 109 after ten. The authors' count is by hand: events, operations, gifts, changes, conditions, amounts and lifetimes, and from the eleventh rule also places.

| Rules | Every word: this version | New per rule | The authors' count: first version | This version |
| ----- | ------------------------ | ------------ | --------------------------------- | ------------ |
| 5     | 95                       |              | 26                                | 29           |
| 10    | 112                      | 3.4          | 32                                | 35           |
| 15    | 134                      | 4.4          | 54, projected                     | 50           |
| 19    | 145                      | 2.8          | 65 for 20, projected              | 59           |
| 22    | 153                      | 2.7          |                                   |              |

**The curve does not flatten.** It is a little lower than the projection because laws replaced four words: nobody writes that dice are rolled once, that a slot is kept, that a fall ends, or that a target is chosen anew. Great Weapon Fighting would be the twentieth and is not counted. The last three are Light, Cunning Action and Steady Aim, which the frozen Nick scene needs. The rules were chosen to be hard, so this is no forecast for the SRD.

### Does each new word have two users?

The brief allowed only words that two unrelated SRD rules at levels 1 to 5 would use.

| Word                                   | Here                              | Elsewhere in the SRD                                         |
| -------------------------------------- | --------------------------------- | ------------------------------------------------------------ |
| `cancel`, any spell                    | Counterspell, Sanctuary           |                                                              |
| `area`                                 | Fireball                          | Thunderwave, Breath Weapon                                   |
| `morePerSlotLevel`                     | Five spells                       |                                                              |
| `choose`                               | Fire Shield                       | Blindness/Deafness, Protection from Energy                   |
| `melee`                                | Fire Shield                       | Divine Smite, Cleave                                         |
| `wait` until the attack is over        | Fire Shield, by ruling A112       | Withdraw: "Immediately after the attack" (`classes.md:7083`) |
| `falls`, `this_fall`                   | Feather Fall                      | Slow Fall (`classes.md:5192`)                                |
| `some` of the creatures concerned      | Feather Fall                      | Careful Spell (`classes.md:7730`)                            |
| `attack_over`                          | Nick, Light                       | Horde Breaker (`classes.md:6823`)                            |
| `attack`, `of_this_attack`, `orNobody` | Nick, Light, Sanctuary            | Cleave, Horde Breaker                                        |
| `withoutModifier`                      | Nick, Light                       | Cleave                                                       |
| `oncePerTurn`                          | Nick, Light, Savage Attacker      | Sneak Attack, Cleave                                         |
| `attack_aimed`                         | Sanctuary                         | Reckless Attack (`classes.md:274`)                           |
| `bonus_action`, `use`                  | Sanctuary, Relentless Endurance   | Second Wind                                                  |
| `drops_to_0`                           | Relentless Endurance              | Dark One's Blessing (`classes.md:9747`), Hex                 |
| `option`, `until_end_of_turn`, `take`  | Light, Cunning Action, Steady Aim | Step of the Wind                                             |
| `advantage`, `no_speed`                | Steady Aim                        | Reckless Attack, the Grappled condition                      |

**Five words don't meet that bar, and I kept them.** `light` and `but` this item are used by Light and Nick alone, which are one family. `stay_at_1` has one author, although Core's own knocking out does the same. In `roll_again` the value `either` serves only Savage Attacker, while Empowered Spell and the Halfling's Luck reroll and must use the new roll. Without these words three frozen scenes could not be played.

**Left unwritten.** A die that counts as at least 3, and a weapon held in two hands (Great Weapon Fighting). A damaging spell (Sanctuary). Another price for the same offer (Nick's "instead of"). Not having moved (Steady Aim). Spell components, although Slow and Silence would use that word too. Rests, light, burning objects and the speed of a slow fall. Each file says what it leaves out under `omits`.

## How large is Core?

2,000 lines without comments, against 990. The schema has 578 against 390. [core.ts](core.ts) holds the play, [truth.ts](truth.ts) what is true, [world.ts](world.ts) the save and [identity.ts](identity.ts) the names. Movement, falling, options and the facts for the judge are new subjects. The rest of the growth is the seven laws. A rule still takes 32 to 165 formatted lines, and Fire Shield writes everything twice because its two shields differ in two words.

## Did anything overturn the contract?

| Condition in the decision                   | Answer                                                                                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| A rule needs a function                     | No                                                                                                                                        |
| Core names a rule                           | No. [decoding.ts](decoding.ts) searches the text. Core knows general rules: attacks, castings, Concentration, falling, knocking out, Dash |
| A sixth kind of statement                   | No, if an option with a price is a `give`                                                                                                 |
| Reversing the rules changes something       | No                                                                                                                                        |
| A restart changes the question              | No                                                                                                                                        |
| A restart accepts another question's answer | No, also not from another branch of the same fight                                                                                        |
| A frozen expectation must change            | No. Fire Shield plays as frozen. The outside author had proposed to change it                                                             |

**The option is the weakest point.** "You have a Bonus Action to take only if a rule explicitly says so" (`rules-glossary.md:273`), so having one is a fact that is true meanwhile, and I wrote it as a gift. But this gift holds a price and operations, which no other gift does. If you count that as a sixth statement, the condition is met, and this is the smallest case, the whole of Cunning Action's Dash:

```json
{
  "kind": "give",
  "effect": {
    "kind": "option",
    "name": "Dash",
    "pay": ["bonus_action"],
    "do": [{ "kind": "take", "action": "dash", "who": "me" }]
  }
}
```

I count it as a `give`, because it adds no moment and no order: the player names the option as an action, and Core checks, charges and performs it like any other. None of the nineteen written rules needs it. Only the three neighbours of Nick do.

## What does this not settle?

- **Whether the words end.** 22 rules are a small part of the SRD, and each group of five still adds about ten to twenty words.
- **Potency.** The most potent casting wins first. Here all castings are equal, so only "most recent" was tested. A begun effect that grows with the slot can't be written yet.
- **Two damages of different types on somebody who concentrates.** Core asks for two saves. The SRD doesn't say.
- **Hidden dependencies.** Core sees a clause that changes this attack's damage. It does not see that a Push may move somebody out of a gift's range, and calls that a tie.
- **Before the damage is taken.** Stone's Endurance needs a place that authors still don't have.
- **What the table must still say.** Which attacks belong to the Attack action, how many actions a turn has, and what Disengage and Hide then do.
- **Nick beside Light.** With both published, declining Nick leaves Light's Bonus Action, while [ruling A105](../../../../../assumptions/spells-items-weapons-and-classes.md) offers only the Nick route.

**What would show that I am wrong.** Give an author who has not seen this Core ten rules picked at random from levels 1 to 5, not picked to be hard. If they still need three new words each, the vocabulary is not a contract but a list of rules.

## Reproduce

```sh
docs/design/battle-execution/experiments/rule-contract/prototype/check.sh rules
```

The other parts are `orders`, `restarts`, `controls` and `parts`. They are independent, so run the five side by side on the server. The longest took 6 minutes. They passed at `bc06d493ef`. `pnpm exec tsx .../run.ts scenes` alone is light.

The outside author's [check.sh](../second-author/check.sh) belongs to the first version. Its results stand at `57f65e3074` and it does not run on this Core.
