# Can one Core play rules that are only JSON?

Yes for the five rules it was asked about. Shield, Uncanny Dodge, Hold Person, Warding Bond and Graze are [JSON files](rules/) made of the five statements from the [decision](../README.md). [core.ts](core.ts) orders, asks, charges and restores, and names none of them. All 23 scenes of the independently frozen fight play as frozen, in every order of installation and after a restart at every question.

**Status.** Fixture evidence on a disposable Core. No Battle Runtime, Quint model-based testing (MBT) or public MCP play ran, and nobody has reviewed it. I wrote the forms, the Core and the judge. The fight came from another author, and I opened it after committing the forms, the five rules and a complete Core at `044df9253d`. [Three things changed after that](#what-changed-after-i-saw-the-frozen-fight).

## What does an author write?

This is Uncanny Dodge without its header. "When an attacker that you can see hits you with an attack roll, you can take a Reaction to halve the attack's damage against you" (`classes.md:7087`).

```json
{
  "kind": "after",
  "event": {
    "kind": "attack_hit",
    "attacker": "anyone",
    "target": "me",
    "weapon": "any"
  },
  "if": [{ "kind": "sees", "who": "me", "whom": "attacker" }],
  "may": { "by": "me", "pay": ["reaction"] },
  "do": [
    {
      "kind": "begin",
      "on": "me",
      "lasts": { "kind": "this_attack" },
      "statements": [
        {
          "kind": "change",
          "amount": "damage_taken",
          "from": "this_attack",
          "by": "half_damage"
        }
      ]
    }
  ]
}
```

The author says nothing about the damage dice, Shield, the Reaction being spent, saving, or the next attack. A rule begins another rule for a time, and that one has the same five statements. `me` has the rule and `source` began it. The event binds everyone else.

[schema.ts](schema.ts) accepts a word only where it means something. [decoding.ts](decoding.ts) makes 20 mistakes, and each is refused at the place of the mistake. Among them are the traps that caught the [outside author](../../second-author/README.md).

| Trap                                         | Now                                                                                                      |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A cost on a modifier was ignored             | `change` and `give` have no place for a cost or a decider                                                |
| A cost without anybody to decide             | The price is inside `may`, beside the decider. "Free" must be written as `nothing`                       |
| The attacker put the damage before the Dodge | Core puts a change to this attack before its damage                                                      |
| The second attack was halved too             | A halving that lasts `this_attack` can name no other, and one that lasts longer can't name `this_attack` |

Some mistakes still decode and only a play finds them. I tried Shield as `after` the hit, Uncanny Dodge as `before` it, and Graze with `any` weapon. A forgotten `if` also decodes.

## What does Core do with it?

The Rogue has Shield and the Bond, and the Cleric holds a third creature with Hold Person. This is the frozen scene `shield-then-graze`.

```text
attack roll 12 + 6 = 18 against 17
  attack_hit is proposed    → everyone with a `before` is collected → Shield? yes
                              Armor Class 22, so the proposal is gone
  attack_missed is a fact   → everyone with an `after` is collected → Graze? yes
    3 Slashing, halved by Resistance → the Rogue takes 1
      damage_taken is a fact → the Bond owes the Cleric 1
        the Cleric takes 1   → Concentration save
```

When something is a fact, Core first collects all work that it causes, then ends what is over, then does the work. That is why Warding Bond still owes its share after it has ended. Work is dropped only if ending its own rule is all it could do and the rule is already over.

**The order comes from four rules in one function**, `comesFirst`.

1. A change to this attack's damage comes before the damage.
2. A Concentration save and a Reaction to the same damage follow the chosen reading: save first, Reaction first, or the choice of whoever's turn it is.
3. Another Reaction comes before the other consequences of its trigger. "A Reaction takes place immediately after its trigger" (`playing-the-game.md:697`).
4. All else is a tie, and whoever's turn it is chooses (`rules-glossary.md:1297`).

With "save first", a pending Reaction also puts the save before the Bond's share. That follows from points 2 and 3 together. Without the Reaction the two are a tie. No scene has all three.

## How does a question survive a save?

The save is JSON with the world after the last finished action, the rule files, the action, the reading and the accepted answers. Core replays the action up to the first question without an answer. A question's name says what caused it, whose rule and which clause asks, what for and who decides.

```text
#1 attacker attacks rogue with greatsword > attack_hit > rogue's shield[0] > use it? @rogue
```

`#1` counts finished actions, so an answer to the first attack never fits the second. `[0]` is the clause's place in the rule text, and the save holds that text. Editing a rule between saving and loading would move it.

An answer is accepted if it names the open question and is possible for it. Otherwise nothing changes.

## What ran?

The frozen fight is `../expectations/fight.ts` at `32cf106a8e` on `claude/1349-rule-contract-expectations`, loaded unedited. I opened it shortly before that commit, and the file is byte for byte the same. [frozen.ts](frozen.ts) compares each question's decider and options, and every frozen state value at each question and at the end. It reads the amounts between proposed and taken damage only through the Hit Points they leave.

| Check                                                    | Result                                                                                                                |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Frozen scenes                                            | 23 of 23, with 128 questions                                                                                          |
| Frozen wrong answers                                     | 10 of 10 refused. The eleventh belongs to a Fireball scene for a later author                                         |
| [My own scenes](own-scenes.ts), predicted before running | 15 of 15                                                                                                              |
| Every order of installation                              | 22,854 arrangements of 38 scenes, with the same questions and results                                                 |
| Restart in a new process at every question               | 128 of 128 go on exactly as before. Each first refused every other question's answer and misshapen ones, 6,612 in all |
| Broken Cores                                             | 10 of 10 noticed by the scene named in advance                                                                        |
| The five rules with one part removed                     | Every part is missed by some scene except the Bond's three "within 60 feet", because beyond that the Bond is over     |

The orders and restarts repeat known combinations. They aren't new interactions. The fight brings together the five rules, Push, Flaming Sphere, Hellish Rebuke and Bane. The last four are in [neighbours](neighbours/), because 9 of the 23 scenes need one of them. My own scenes add Magic Missile against Shield and a Rebuke that ends the Bond before the share is paid.

| Broken Core                                  | Scene that notices             |
| -------------------------------------------- | ------------------------------ |
| Answers matched by position                  | `declined-then-sibling-attack` |
| Question without the action that caused it   | `declined-then-sibling-attack` |
| Price taken on refusal                       | `declined-then-sibling-attack` |
| Owed work dropped with its source            | `owed-share` (own)             |
| A save kept for a spell already over         | `repeated-save-dropped` (own)  |
| Installation settles a tie                   | `turn-end-hold-first`          |
| The halving applied to every attack          | `reaction-already-spent`       |
| The halving put after the damage             | `free-dodge` (own, synthetic)  |
| A Reaction that waits for other consequences | `push-before-damage`           |
| One fixed Concentration reading              | `reaction-first-bane`          |

A statement that is alone in its list can't be taken out, because an empty list doesn't decode. There I removed the whole rule.

No frozen scene notices owed work that is dropped with its source. The share is always paid at once there.

## What changed after I saw the frozen fight?

- **Shield's price.** I had written `reaction` and `slot`. The frozen Rogue casts Shield through Magic Initiate, "once without a spell slot" (`feats.md:39`). The rule now says `casting`, and Core knows how a creature can pay. I saw this before running.
- **The first failure.** 18 of 23 scenes passed at first. In the three Warhammer scenes, Core asked the attacker to order Push and Uncanny Dodge. The shortest reproduction is a hit with Push on a Rogue who may dodge. I had treated them as a tie. Point 3 above replaced that. It is general, and [ruling A90](../../../../../assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step) says the same. The other two failures were my judge, which read "1d20" with Advantage as one die.
- **Words for the neighbours.** Dice, half amounts and `damage_dealt` were there. I added the operation `push`, the gift `roll_with_die` for Bane, the condition `is_large_or_smaller`, and Core's own question about knocking a creature out.

One of my own scenes was too weak. It passed without the clause "cast again on either of the connected creatures". Taking each part out of the rules showed that, and two scenes replaced it.

## How many words are there, and does each earn its place?

| Kind       | The five rules need                                                                                                                                    | Neighbours add                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Events     | 5: `attack_hit` (Shield, Uncanny Dodge), `attack_missed` (Graze), `damage_taken` (the share), `turn_ends` (the repeated save), `spell_cast` (castings) | `damage_dealt`: Rebuke needs a creature that dealt it |
| Operations | 4: `damage`, `save`, `begin`, `end_this`                                                                                                               | `push`                                                |
| Gifts      | 4: Armor Class, saving throws, Resistance, a condition                                                                                                 | `roll_with_die`: Bane                                 |
| Changes    | 2: half and none, of damage taken                                                                                                                      |                                                       |
| Conditions | 5: sees, within, beyond, at 0 Hit Points, Humanoid                                                                                                     | Large or smaller                                      |
| Amounts    | 2: the attack's ability modifier, the damage taken                                                                                                     | dice, half of an amount                               |
| Lifetimes  | 4: this attack, until the start of a turn, a time, Concentration                                                                                       |                                                       |

Only `attack_hit` and `spell_cast` can be met by `before`. Five neighbours added six words and no kind of statement. That is a warning about growth. If each new rule keeps adding a word, the vocabulary is the cost of this contract.

The Core has 990 lines without comments and the schema 390. Neon guessed 250 for the interpreter. The rules take 34 to 128 formatted lines. `begin` nests deeply, and Shield repeats 15 lines because it has two triggers. Dhall can share them, JSON can't.

## Did anything overturn the contract?

| Condition in the decision                   | Answer                                                                                                                                                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A rule needs a function                     | No                                                                                                                                                            |
| Core names a rule                           | No. `decoding.ts` searches the text. Core does know the attack's own damage, the Concentration save, knocking out and the conditions, which are general rules |
| A sixth kind of statement                   | No for these ten rules                                                                                                                                        |
| Reversing the rules changes something       | No                                                                                                                                                            |
| A restart changes the question              | No                                                                                                                                                            |
| A restart accepts another question's answer | No                                                                                                                                                            |
| A frozen expectation must change            | No                                                                                                                                                            |

**What this doesn't settle.** From reading the forms, not from a run, these would need more.

- **Counterspell.** `before spell_cast` exists, but no operation cancels a proposal. A spell cast as a Reaction, such as Shield, isn't announced as `spell_cast` here, so nothing can answer it.
- **Several targets.** One casting reaches one creature. Hold Person at a higher level, Bane on three creatures and Fireball are out.
- **Before damage or a drop to 0.** Stone's Endurance and Relentless Endurance need a proposed `damage_taken`. Core already pauses there to ask about knocking out, so the moment exists but authors can't reach it.
- **A thing on the board.** Flaming Sphere's casting can't create the sphere. The table must place it first.
- **A rule's own memory**, "once per turn", rerolls, an attack as an operation, and the same spell from two casters on one creature.

Each file lists the sentences it leaves out under `omits`. Graze leaves out "can be increased only by increasing the ability modifier". Nothing in this vocabulary increases damage, so that sentence is untested. A character who starts a turn at 0 Hit Points stops the play with an error.

**Next.** The ten further rules frozen beside the fight were left unread. An author who hasn't seen this Core should write them, and each new word or change to `comesFirst` should be counted.

## Reproduce

```sh
docs/design/battle-execution/experiments/rule-contract/prototype/check.sh 32cf106a8e
```

It takes about 20 minutes on 8 cores, so run it on the server. It passed at `bbc46622ce`. Drop the commit once `../expectations` is in the same tree. `run.ts scenes` alone is light and accepts the folder in `EXPECTATIONS`.
