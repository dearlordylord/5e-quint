# What must one admitted Spark do, once?

These results were written before the correction, against fixture source `5155aac409`. Spark is synthetic. It deals 4 damage without a hit roll. The fixture is the shared ordered-hit Core. Nothing here is a Battle Runtime, Quint or MCP result.

An _admission_ is one procedure accepted by the owner of the fixture battle. A _label_ is the text a rule author gives an application, shown in questions. Today the label also decides whether damage is a repeat.

The SRD supplies three facts used below.

> Whenever you take damage, subtract it from your Hit Points.

`.references/srd-5.2.1/playing-the-game.md:1146`. Two applications of 4 damage therefore cost 8 HP even when they share source, target and amount.

> **Casting Time:** Reaction, which you take in response to taking damage from a creature that you can see within 60 feet of yourself

`.references/srd-5.2.1/spells.md:3129`. The trigger does not require a hit, so non-hit Spark can offer Hellish Rebuke. Sight and range are supplied true.

> It makes a Dexterity saving throw, taking 2d10 Fire damage on a failed save or half as much damage on a successful one.

`.references/srd-5.2.1/spells.md:3134`. The fixture supplies a successful save. Dice 7 and 5 give 12, halved to 6.

The SRD says nothing about saves, labels or repeated requests. Those rows come from the [roadmap's admission question](../../../ROADMAP.md).

## Setup

The striker and the target each have 22 of 22 HP and AC 15. The target has a Reaction and one slot. Spark is label `Spark`, source striker, target target, amount 4. Every restore goes through a JSON string.

## Expected rows

| Row                               | Play                                                                                                                                                                                            | Expected                                                                                                                                                                                                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Same admission, new label      | Admit Spark. Save, restore, revisit the same admission with the label `Sparkle`.                                                                                                                | 22 to 18 HP and one notification with amount 4, HP loss 4 and no Hit. The revisit asks nothing, keeps 18 HP and sends no second notification.                                                                                                                               |
| 2. New admission, same label      | From the same save, admit a Ray labelled `Spark` with the same source and target. Answer attack `[8]` and Cold `[4]`.                                                                           | Questions `Spark attack`, `Spark damage Cold`. Total 16 hits AC 15. 18 to 14 HP. Exactly one new notification with amount 4, HP loss 4 and a Hit. A Ray labelled `Ray` gives the same HP.                                                                                   |
| 3. Pause inside the response      | Admit Spark with Hellish Rebuke registered for the target. Save at `Spark Hellish Rebuke?`, restore and revisit as `Sparkle`. Accept, save again, then supply the successful save and `[7, 5]`. | Before the answer the target has 18 HP, Reaction and slot intact, striker 22. After the restore the same question is owed at the same position, under the new label, and the target still has 18. Accepting spends one Reaction and one slot. End at target 18, striker 16. |
| 4. Two applications in one parent | One admitted parent deals Spark, then attacks with a Ray also labelled `Spark`, answers `[8]`, `[4]`. Save and restore at both questions. A second parent deals two identical Sparks.           | At `Spark attack` the target has 18. Both parents end at 14 HP with two notifications. Only the Ray's carries a Hit. Revisiting either finished parent changes nothing.                                                                                                     |
| 5. The same answer twice          | In row 3, submit each accepted answer a second time, before and after a restore, including the last one.                                                                                        | Every second submission is refused. HP, Reaction, slot and the owed question do not move.                                                                                                                                                                                   |

No row may add an identity, a replay key or an applied marker to a rule or a procedure.

## Expected controls

| Changed rule                                                      | First row that must fail                      |
| ----------------------------------------------------------------- | --------------------------------------------- |
| The label decides whether this is a repeat                        | 1, at 14 instead of 18 HP                     |
| Source, target and amount decide whether this is a repeat         | 2, at 18 instead of 14 HP, with row 1 passing |
| A finished admission runs again when revisited                    | 1                                             |
| The admission finishes as soon as its damage is written           | 3, the owed question is lost                  |
| An answer is accepted without checking the question it belongs to | 5                                             |

## Rows added after an independent review

The first owner passed rows 1 to 5 and still showed a refused player the world from before the pending damage. It also accepted several wrong implementations. These rows were written before the repair, on the fixture source merged at `6df4ed645d`. Rebuke now needs sight facts for its source, so the fixture supplies adjacent, unobstructed sight of the striker.

Row 5 already required that HP, Reaction and slot do not move on a refusal. It checked only the saved value. It must also compare the position shown with the refusal. After the first accepted answer that position is target 18, Reaction and slot spent, striker 22.

Rows 3 and 4 cleared the outside observer's array between answers. They must state the whole list instead. Each rebuild tells the array again about earlier damage in the same admission, so the parent in row 4 ends with Spark three times and the Ray once.

| Row                              | Play                                                                                                                                                                   | Expected                                                                                                                                                                                           |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6. Never issued                  | After one finished Spark, revisit admissions 0, -1, 0.5 and 2.                                                                                                         | Each stops with `was never issued`.                                                                                                                                                                |
| 7. An older step, a waiting one  | Decline Rebuke for Spark 1, then admit Spark 2 and stop at its Rebuke question. Answer question 0 of admission 1. Revisit admission 1. Admit a third Spark.            | The answer is refused, admission 1 is settled and the third Spark is not admitted. The player still sees target 14, Reaction and slot intact, striker 22, and admission 2 still owes its question. |
| 8. A different procedure returns | Stop at Rebuke with target 18. Return with no damage, with 20 damage, with a second Spark before the question, or without Rebuke. Try both a revisit and an answer.    | Every return stops with an error. The save is unchanged and the original procedure still finds target 18 and its question.                                                                         |
| 9. The question's label          | Stop at `Spark Hellish Rebuke?`, revisit as `Sparkle`, then answer the question that was issued under the old label.                                                   | Accepted. A question is its admission and its position. Its text is for the player, so a renamed rule cannot make a lawful answer stale.                                                           |
| 10. A pause after an effect ends | The target also holds Holy Aura. Spark ends its Concentration, then Rebuke is offered. Save and restore at both questions and decline Rebuke. The striker keeps 22 HP. | Both questions return at target 18. The ended aura does not survive the save as a different position.                                                                                              |

In row 10 Spark's 4 damage asks for a Concentration save against DC 10, from `.references/srd-5.2.1/rules-glossary.md:457`:

> The DC equals 10 or half the damage taken (round down), whichever number is higher, up to a maximum DC of 30.

| Changed rule                                                         | First row that must fail |
| -------------------------------------------------------------------- | ------------------------ |
| A waiting battle shows the world it was admitted to                  | 3                        |
| `answer` ignores the admission number                                | 7                        |
| `revisit` ignores the admission number while another admission waits | 7                        |
| `revisit` accepts any number up to the last settled one              | 6                        |
| `admit` ignores a waiting admission                                  | 7                        |
| A return may reach its question at another position                  | 8                        |
| A return may finish without reaching its question                    | 8                        |
| The question's label must match                                      | 9                        |

## Expected effect on the nine fixture commands

Only the known Spark row of `composition-series` may differ. That row calls `run` twice and gives the second call nothing but a world, so it cannot say that the second call is a revisit. If its call site is not changed, it must keep reporting 14 against 18.
