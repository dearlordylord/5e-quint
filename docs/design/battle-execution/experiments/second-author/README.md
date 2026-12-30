# Can a second author write only the rule?

Not yet, on either side. I had never seen the [attack](../attack-lifecycle/README.md)
and [change](../change-lifecycle/README.md) contracts. From the SRD text, the exported
types and three example rules on each side I wrote 15 rules. Five came out whole or
nearly so: Blur, Bardic Inspiration, Parry, Death Ward and Protection from Energy.
Four cannot be written at all today. The rest leave out a part of their text.

I never had to edit another rule. I did have to know about others, in three ways.
My memory of who has saved shows up in the order question of any rule that acts
at the start of a turn. My false miss wakes Graze and Bardic Inspiration. Death Ward
is right only if nobody else replaces the same drop.

**Status.** Fixture evidence from two separate prototypes. No Battle Runtime, Quint
model-based testing (MBT) or public MCP play ran. I judged my own results, and
nobody has reviewed them. Predictions were committed before the first two runs, at
`1a62fb863b` and `b7aacbd8f9`. Two scenes came later without that proof, "Shield too
weak" and "An ally's Reaction imposes Disadvantage". The log has 32 questions that the
README files and types left open. Twice I read an interpreter body to get on, and once I
saw parts of one by accident.

## What happened to each rule?

Lines exclude comments and the helpers that all attack rules share. "Blocked" counts entries in
[log.md](log.md). A "wrong version" is a plausible mistake that the compiler accepts.
The refused and accepted ones are in [probes.ts](probes.ts).

| Rule                                  | Lines | Blocked | Another rule I had to know                                                                                                                        | Wrong version compiled               | Result against prediction                                                                                                                                                                                                      | Today                                                                                                                                                                      |
| ------------------------------------- | ----: | ------: | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Attack side**                       |       |         |                                                                                                                                                   |                                      |                                                                                                                                                                                                                                |                                                                                                                                                                            |
| Uncanny Dodge                         |    24 |       2 | No                                                                                                                                                | Yes, all of them                     | Wrong. The attacker may put the damage before the Reaction. Beside Resistance the target loses 5 instead of 2. A second attack is halved too                                                                                   | **Impossible.** A change to this hit's damage, chosen at the hit                                                                                                           |
| Slow                                  |    14 |       3 | Reactions to damage                                                                                                                               | Yes, at `hit`, before any damage     | Beside Concentration as predicted. Beside Hellish Rebuke it comes first, and [A90](../../../../assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step) wants it last     | Partly. "Until the start of your next turn", and a place after the whole hit                                                                                               |
| Protection                            |    17 |       2 | No                                                                                                                                                | Yes, as a modifier                   | As predicted beside Shield and Bardic Inspiration                                                                                                                                                                              | Partly. The style is not in the SRD, so this is the Shield Guardian's. Its end and its 5 feet are missing. A Reaction that imposes Disadvantage compiles and costs nothing |
| Divine Smite                          |    15 |       2 | No                                                                                                                                                | Yes, without its costs               | As predicted beside Shield and Concentration                                                                                                                                                                                   | Partly. Radiant, creature types, Melee weapon                                                                                                                              |
| Bardic Inspiration                    |    16 |       1 | No                                                                                                                                                | Yes, returning the new total         | As predicted beside Parry and Graze                                                                                                                                                                                            | Yes                                                                                                                                                                        |
| Blur                                  |     8 |       1 | No                                                                                                                                                | Yes, on the wrong side of the attack | As predicted beside Prone and Concentration                                                                                                                                                                                    | Yes, without Blindsight and Truesight                                                                                                                                      |
| Mirror Image                          |    17 |       3 | Every rule about a miss                                                                                                                           | Yes, the only version                | Right beside Shield. Wrong beside Graze, Bardic Inspiration and a natural 20                                                                                                                                                   | **Impossible.** Something else is hit instead                                                                                                                              |
| Parry                                 |    17 |       1 | No                                                                                                                                                | Yes, as a lasting AC                 | As predicted on a natural 20. Beside Graze I misread Graze                                                                                                                                                                     | Yes, if the caller knows that the attack is melee                                                                                                                          |
| **Change side**                       |       |         |                                                                                                                                                   |                                      |                                                                                                                                                                                                                                |                                                                                                                                                                            |
| Fire Shield                           |    24 |       2 | Every rule that deals damage                                                                                                                      | Yes, the only version                | Right for a hit. Burns the caster of Acid Arrow at the end of a turn                                                                                                                                                           | **Impossible.** Being hit by an attack roll                                                                                                                                |
| Holy Aura's blinding                  |    17 |       2 | No                                                                                                                                                | Yes, the only version                | Right while the spell lasts. If the hit ends the spell, the save is gone, against [A102](../../../../assumptions/rolls-hits-and-reactions.md#a102-holy-auras-blinding-save-happens-whatever-the-hits-damage-does-to-the-spell) | **Impossible.** Being hit, work that outlives its source, Blinded                                                                                                          |
| Sanctuary ending                      |     8 |       3 | No                                                                                                                                                | Yes, as ordered work                 | As predicted beside Hellish Rebuke and Acid Arrow                                                                                                                                                                              | Partly. An attack roll was made                                                                                                                                            |
| Spirit Guardians                      |    53 |       6 | Every rule at a turn's start                                                                                                                      | Yes, a save for every step taken     | As predicted on entering and beside Relentless Endurance. Beside Burning the table must order my bookkeeping                                                                                                                   | Partly. An area, a rule's own memory, Speed                                                                                                                                |
| Death Ward                            |     8 |       1 | Relentless Endurance                                                                                                                              | Yes, forgetting to end               | As predicted for massive damage. For 8 damage the table is asked to order the two                                                                                                                                              | Yes alone. "Would drop" before "are reduced"                                                                                                                               |
| Protection from Energy                |     5 |       0 | No                                                                                                                                                | Yes, without `concentration`         | As predicted beside Fire Shield and its own Concentration                                                                                                                                                                      | Yes                                                                                                                                                                        |
| Bane                                  |     5 |       0 | No                                                                                                                                                | No, an attack penalty is refused     | As predicted on a Wisdom save. Its die is never asked for on a Concentration save                                                                                                                                              | Partly. Attack rolls, and a Concentration save that is rolled                                                                                                              |
| **Both at once**                      |       |         |                                                                                                                                                   |                                      |                                                                                                                                                                                                                                |                                                                                                                                                                            |
| Halved hit, then Concentration        |    10 |       1 | No                                                                                                                                                | Yes, taking off the wrong half       | Right on the change side for a hit. It also offers the Dodge against Acid Arrow. On the attack side the save can come before the Dodge                                                                                         | Neither side whole                                                                                                                                                         |
| Hellish Rebuke before an extra attack |     0 |       1 | No. Core applies [A190](../../../../assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points) | Not applicable                       | Cleave is not offered. An Extra Attack that the caller makes is rolled at 0 Hit Points                                                                                                                                         | Attack side only. Who may still attack                                                                                                                                     |
| Topple's Prone while Blur ends        |     0 |       1 | No                                                                                                                                                | Not applicable                       | As predicted once I knew the form of the order question                                                                                                                                                                        | Attack side only, with Blur stored as a name                                                                                                                               |

[run.ts](run.ts) plays 44 scenes, 26 on the attack side.

| Outcome                                                                  | Scenes |
| ------------------------------------------------------------------------ | -----: |
| As predicted                                                             |     25 |
| The contract gives another result than a ruling or my reading of the SRD |      9 |
| My own rule is wrong, and it compiled                                    |      8 |
| I predicted badly                                                        |      2 |

Each scene with a rule of mine is replayed without it and must then differ. For
Sanctuary the control keeps the spell and removes its ending. Two scenes needed repair on
the way. Sanctuary's target had no spell slot, and Hellish Rebuke was skipped without
a word. The first Divine Smite scene passed with and without the rule, so I replaced it.

## Which one reads closer to the SRD?

Each is close to different sentences.

| Sentence in the SRD                                         | Closer  | Why                                                                              |
| ----------------------------------------------------------- | ------- | -------------------------------------------------------------------------------- |
| "When [...] hits you [...], you can take a Reaction to"     | Attack  | `hit` or `contest`, `may`, `cost`. I wrote Parry by copying the sentence         |
| "The spell ends if", "instead drops to 1", "has Resistance" | Change  | `ends`, `instead`, `gives`. My Death Ward matches the existing one word for word |
| "Until the start of your next turn"                         | Change  | `until`. The attack side can only write the fact down                            |
| "Halve the attack's damage"                                 | Neither | One has no answer. The other wants the part to take off, so 15 needs 8           |
| "A creature makes this save only once per turn"             | Neither | No rule has a memory of its own                                                  |

The change side has the shorter rules where it has the word. Where the word is
missing I replaced it with `damage`, and nothing objected.

## Which one hides surprises?

The attack side hides them in small places.

- `contest` returns a number. Only a run told me that it is added to the roll.
- "damage first?" lets the attacker decide whether the target's Uncanny Dodge
  is worth anything.
- `defense` does not say which attack it is about. My variable leaked into the next one.
- A use without a cost always comes before a Reaction. No type shows this.
- A modifier accepts `may` and `cost`. Core then gives the Disadvantage without asking
  the ally or spending the Reaction.
- The compiler reports a wrong word at the name of the step, some lines above it.

The change side hides them in what it does not say.

- An effect that ends loses the work it still owes. The README says so. The types do not.
- A fact missing from the world is a silent no.
- `become` is the only place to remember anything, and each use is an event
  that the table can be asked to order.
- Two `instead` rules are ordered by the table, whatever their texts say.

## Where do the styles clash?

| Question                  | Attack                                                                                         | Change                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| What does a rule return?  | A value. Core asks, collects costs and orders                                                  | Often a procedure that asks and spends for itself                     |
| Whose rule is it?         | Everyone's, on the table. The author checks whom it concerns, often through a factory argument | The bearer's. `self.on` and `self.by` are given                       |
| How is "you can" written? | `may` and `cost`                                                                               | `reaction(prompt, ...)` for a Reaction, otherwise `yesNo` and `spend` |
| Is Concentration there?   | A name in a string and a separate rule                                                         | A field, and Core does the rest                                       |
| How is a save made?       | The table says whether it succeeded                                                            | A d20 and a DC, except for Concentration                              |
| Damage types              | Five, capitalised                                                                              | Thirteen, in lower case                                               |

They cannot be joined by hand, because each has its own world. The compiler refuses an
attack inside a change rule. It accepts `damage` from the change side inside an attack
rule, and the play stops with a TypeError after the weapon's damage is dealt. The
crossing rules therefore ran on one side at a time.

## What would one author need in a single contract?

These are needs, not a design.

1. One world, one list of damage types and one way to say "you can" and its cost.
2. The hit as something both halves can see, with its attacker, whether it was
   melee, and the damage that belongs to it.
3. A place for what was chosen at the hit until that damage falls, and no longer.
4. Work that is owed even though its source has ended, told apart from work that
   dies with it.
5. A hit that lands on something else and is not a miss.
6. A rule's own memory that no table is asked about, and an area with inside,
   entering and leaving.
7. A difference between "would drop" and "are reduced", and between a consequence
   of the hit and one that follows the whole hit.
8. Every d20 rolled through one procedure, so that Bane reaches a Concentration save.
9. Units on what a rule returns: added to the roll, taken off the damage.
10. One owner of "can this creature attack now", also for an attack the caller makes.

**For the two earlier decisions.** The change record named "a rule that depends on
another author's" as a reason to reopen its choice. Spirit Guardians and Death Ward are
two candidates. The attack record named a rule that passes values across three steps.
Uncanny Dodge needs only two, `hit` and `defense`, and has no lawful place for the
value even so. Neither result says that the other shape in those records would do better.

**What could change this.** My order for Death Ward and Relentless Endurance rests on
"would drop to 0 Hit Points"
([spells.md:1667](../../../../../.references/srd-5.2.1/spells.md#L1667)) coming before
"When you are reduced to 0 Hit Points"
([character-origins.md:323](../../../../../.references/srd-5.2.1/character-origins.md#L323)).
The SRD does not order them. If both are one moment, the table's question is right.
Armor of Agathys, Absorb Elements and the Protection fighting style are not in the SRD,
so Fire Shield, Protection from Energy and the Shield Guardian stand in for them.

## Reproduce

```sh
dir=docs/design/battle-execution/experiments/second-author
pnpm exec tsx "$dir/run.ts" --controls   # add --prompts for every question
```

It exits 1 if a scene no longer goes as recorded. [predictions.ts](predictions.ts)
holds what I expected, [observations.ts](observations.ts) what was asked instead.
