# Which level 1 combinations around an attack can Core not express?

Core has no step for a rule between the attack roll and its result, and none on
a miss. It also runs responses to damage in registration order and asks whether
a damage rule applies only when damage is rolled. These gaps change damage, Hit
Points or the next attack's Advantage in the scenes below.

Seventeen sets ran on the shared fixture [Core](../../ordered-hit/core.ts) at
`5155aac409`. It calls Battle Runtime's
[`resolveOrderedHit`](https://github.com/dearlordylord/5e-quint/blob/5155aac409cfbcef955189422829d5b5f22e28ce/packages/battle-runtime/src/ordered-hit.ts).
Seven scenes pass and ten stop. No Core file changed. This is no evidence about
native Runtime, Quint MBT or public MCP play.

The expected questions, Hit Points and costs were committed as `b6eab5ca72`
before the first run. [findings.ts](findings.ts) holds what that run observed.
The author of the scenes also judged the results. Nobody else has reviewed them.

```sh
pnpm exec tsx docs/design/battle-execution/experiments/composition-series/mastery-and-miss/run.ts
```

The command exits 1 if any case differs from its recorded result. A `broken`
case keeps the scene's expectation and removes one rule, so it must diverge.

## Results

All mechanics appear at level 1, except Spike Growth at level 3. "Nested" means
that a second attack ran inside the first. Each set names its scene in
[sets.ts](sets.ts).

| Set                                                        | Level | First failure or pass                                                                                       | Control seen                                                | Missing concept                                   |
| ---------------------------------------------------------- | ----: | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------- |
| Graze, Shield, Hellish Rebuke                              |     1 | Pass. Shield makes 15 miss AC 20, Graze deals 3, and no Rebuke is offered because Shield spent the Reaction | Without Shield the scene diverges                           | None at the caller. A rule cannot add Graze       |
| Graze, Concentration, Hellish Rebuke                       |     1 | Rebuke is asked before the Concentration save                                                               | Reversed registration passes. Without Rebuke passes         | Order of responses to one damage                  |
| Sacred Flame, Bane, Concentration, Hellish Rebuke          |     1 | Same. The striker ends at 8 HP instead of 15                                                                | Reversed registration passes                                | Order of responses to one damage                  |
| Cleave, Shield on the second creature                      |     1 | Asks "damage first?" although Cleave can only follow damage                                                 | Without Cleave passes                                       | An item that must follow another                  |
| Cleave, Shield, Hunter's Mark, Ensnaring Strike            |     1 | **Nested** pass in both legal orders. The mark die is rolled only while the mark lasts                      | An illegal order with Cleave before damage is also accepted | An item that must follow another                  |
| Cleave, Ensnaring Strike, Hellish Rebuke                   |     1 | Pass. The striker drops to 0 HP and begins neither follow-up                                                | Without Rebuke the scene diverges                           | None                                              |
| Topple, readied Ray of Frost, Concentration, Hunter's Mark |     1 | **Nested.** The Ray ends Concentration between hit and damage, and the hit loses its mark die (4 damage)    | A successful save passes with the die                       | A damage contribution fixed at the hit            |
| Topple, readied greatsword, Shield, Graze                  |     1 | **Nested** pass. Shield stops the inner attack, Graze deals 3, and the outer hit still deals 9 at AC 20     | Without Shield the scene diverges                           | None                                              |
| Vex, Sap, Nick                                             |     1 | After one miss the Nick attack still has Sap's Disadvantage                                                 | Without Sap passes                                          | "An attack roll was made", hit or miss            |
| Bless, Bane, Heroic Inspiration                            |     1 | Ends as a miss on 13 before any added die or reroll                                                         | Without added dice passes                                   | A step between rolling and deciding               |
| Sanctuary, Shield, Nick                                    |     1 | Asks for a Wisdom save although casting Shield ended the ward                                               | Without Sanctuary passes                                    | "A spell was cast"                                |
| Sanctuary, Hellish Rebuke, Nick                            |     1 | Pass. Rebuke's damage ends the ward, because Core does report damage                                        | Without the ending rule the scene diverges                  | None                                              |
| Sanctuary retargeting, Vex, Hunter's Mark, Nick            |     1 | Pass. Vex and the mark stay with the warded creature                                                        | Without Vex the scene diverges                              | None                                              |
| Push, Spike Growth, Concentration                          |     3 | Pass. The first 5 feet end the spell, so the second 5 feet deal nothing                                     | Without Concentration the scene diverges                    | None. Distance in the area is supplied            |
| Savage Attacker, Great Weapon Fighting, Hunter's Mark      |     1 | Goes to the mark die instead of rolling the greatsword again                                                | Without either feat passes                                  | A step that rerolls or replaces rolled dice       |
| Natural 20, Shield, Graze, Hunter's Mark                   |     1 | Shield turns the natural 20 into a miss, and Core offers Graze for 3 instead of 18 damage                   | A 19 passes                                                 | The natural d20 kept with the hit                 |
| Hunter's Mark, Rage's Resistance                           |     1 | Halves nothing. 13 damage instead of 4 Slashing + 5 Force                                                   | Without Rage passes                                         | Damage with types. Already listed as out of scope |

The last two gaps were known limits of the fixture. The first pressure trial
calls its rolls noncritical and leaves damage defenses out. Here they meet
Shield, Graze and Hunter's Mark for the first time.

## 1. What can a rule do once the d20 is rolled?

[Sap](../../../../../../.references/srd-5.2.1/equipment.md#L106): "that creature
has Disadvantage on its next attack roll before the start of your next turn."
[Bless](../../../../../../.references/srd-5.2.1/spells.md#L810): "the target adds
1d4 to the attack roll or save." [Heroic
Inspiration](../../../../../../.references/srd-5.2.1/rules-glossary.md#L867):
"reroll any die immediately after rolling it".

`run.ts` attaches one rule that fills five of the seven rule fields and prints
which ones Core reaches. A hit reaches `rollSources`, `defend`, `offer`,
`damage` and `damageTaken`. A miss reaches only `rollSources`, which can read
the world but not change it. The two fields left out cannot help.
`forgoAdvantage` runs before the roll and only with Advantage. `damageDieCost`
runs only in the damage step.

```text
turn 1  target hits striker with a longsword        Sap on striker
turn 2  striker attacks target [5, 9] Disadvantage  miss, Sap should be spent
        striker's Nick attack on another creature   expected one d20
                                                    Core asks for Disadvantage
```

For Bless the shortest failure is `[8]` + 5 against AC 15 with a 4 on the d4.
The total should be 17. Core compares 13 and ends the attack.

A caller could spend Sap after every attack or roll Bless beforehand. Every
procedure that starts an attack, including Cleave and a readied attack, would
then have to name Sap and Bless. A caller still could not reroll the d20.
Graze works at the caller today, with the same cost. The Runtime kernel already
has a `miss` operation, but the fixture's `Rules` cannot reach it.

## 2. Who answers damage first?

Core walks `damageTaken` in registration order and asks nobody. The target
concentrates on Bane against the striker, and takes 8 from Sacred Flame.
The Concentration save fails, the striker's Dexterity save is `[12]` + 2 against
DC 13, and Rebuke rolls `[8, 6]`.

| Registered first | Bane during the striker's save | Save | Rebuke | Striker |
| ---------------- | ------------------------------ | ---: | -----: | ------: |
| Concentration    | Ended                          |   14 |      7 |   15 HP |
| Rebuke           | −3                             |   11 |     14 |    8 HP |

The SRD does not say directly which comes first.
[Concentration](../../../../../../.references/srd-5.2.1/rules-glossary.md#L457):
"If you take damage, you must succeed on a Constitution saving throw to maintain
Concentration." [Simultaneous
Effects](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1297): "the
person at the game table—player or GM—whose turn it is decides the order in
which those things happen." Either the save belongs to taking damage and comes
before a Reaction, or the creature whose turn it is chooses. I used the first
reading. A native Runtime test is named "comes after the target's Concentration
save" (`battle-runtime-weapon-mastery.test.ts`, line 4004). Under both readings
registration order must not decide.

The existing `attack+aura+rebuke` scenario builds its expected questions from
the registration order. It therefore passes in both orders and cannot catch this.

## 3. Which facts belong to the hit?

A Ranger with a battleaxe hits the marked target and orders Topple before
damage. The target falls Prone. An ally of the target releases a readied Ray of
Frost, and the Ranger loses Concentration. The damage is still to be rolled.

[Hunter's Mark](../../../../../../.references/srd-5.2.1/spells.md#L3240): "you
deal an extra 1d6 Force damage to the target whenever you hit it with an attack
roll." The hit happened while the spell was active. [Project ruling
A90](../../../../../assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step)
says that "damage-step offers remain fixed from when the roll was made". The
expected damage is 6 + 3 + 4 = 13. Core rolls 9.

Core calls `damage` rules when the damage item runs, so a rule reads the world
after the Ray. The `offer` field does run at the hit. That is how Holy Aura
keeps its save after the aura ends. A damage rule could save the fact there in
a closure, but `offer` exists to add an ordered item, and a second hit could
read a stale closure.

## Smaller gaps

- **Cleave's place in the order.** [Ruling
  A88](../../../../../assumptions/rolls-hits-and-reactions.md#a88-the-turns-creature-orders-the-uses-at-an-attacks-outcome-point-and-each-is-decided-when-its-turn-comes)
  puts Cleave after damage. An offered item cannot say so. Core asks a question
  with one legal answer, and accepts the illegal one.
- **Sanctuary and spells without damage.** "The spell ends if the warded
  creature makes an attack roll, casts a spell, or deals damage."
  ([Sanctuary](../../../../../../.references/srd-5.2.1/spells.md#L4709)) Core
  reports only the damage. Shield would have to name Sanctuary.

## What stays open

Spike Growth says "When a creature moves into or within the area, it takes 2d4
Piercing damage for every 5 feet it travels"
([spells.md](../../../../../../.references/srd-5.2.1/spells.md#L5145)). It is
silent on a creature that is pushed. The passing scene supplies both 5-foot
segments as a fact and counts them. That is one reading, not a ruling.

Guiding Bolt, Slow, Hex and Shield's end at the next turn have no scene here.
Core failures past the first divergence are also unknown. A scene stops at its
first difference, so a repair may expose another one.
