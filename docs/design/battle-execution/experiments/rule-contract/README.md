# What does a rule author write for the shared Core?

Two prototypes each solved half of the problem. The [attack contract](../attack-lifecycle/README.md) lets rules answer with values, and the [change contract](../change-lifecycle/README.md) lets a rule live on a creature until it is over. Fable, Gemini Neon and Astra answered [one question](question.md) separately: what is the single contract? This page records the decision and the test that can overturn it. **Nothing here has run yet.**

**Decision.** A rule is data that something has for a time. It is made of five kinds of statement.

| Statement | Meaning                                    | Example                                      |
| --------- | ------------------------------------------ | -------------------------------------------- |
| `give`    | A fact that is true meanwhile              | Shield: +5 AC. Hold Person: Paralyzed        |
| `before`  | The event is proposed and may still change | Shield, once the attack would hit            |
| `change`  | How a later amount or roll is altered      | Uncanny Dodge: halve this attack's damage    |
| `after`   | The event is a fact, and something follows | Graze on a miss. Hold Person's repeated save |
| `end`     | When the rule stops                        | Warding Bond: more than 60 feet apart        |

"You can" names the creature that decides and the price. The rule never asks, pays, writes the world or states its place among other rules. Core does all of that.

**Since then.** [A third consultation](consilium-3/README.md) decides to build on this contract only as a kernel without state, adds a sixth statement `can` for what a player may start, and replaces the overturn condition that this meets.

## Where the three agree

- A rule is published data. Neither closures nor generators can be saved or written in Surface.
- Core collects every answer before it asks the first question, so the order in which rules were installed cannot matter.
- Work that a real event has caused is still owed after its source ends. Warding Bond pays its share even if that damage ends the bond.
- A saved question is identified by the event that caused it, the rule instance, the clause and who decides. Its position in a list is never used. A restart replays Core from the last settled world.
- The eight attack steps and the feat-specific flags go away.
- The first test is one fight with Shield, Uncanny Dodge, Hold Person, Warding Bond and Graze, loaded only from JSON.

## Where they differ

| Question                              | Fable                           | Neon                       | Astra                                  | Chosen, and why                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------- | -------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What moments does an author see?      | Two phases for every event      | About twelve named moments | Five kinds of statement                | **Five statements over plain events.** Uncanny Dodge decides it. The SRD says "When an attacker that you can see **hits you with an attack roll**, you can take a Reaction to halve the attack's damage". The choice comes at the hit, before the damage dice. Altering proposed damage, as Fable and Neon wrote it, would show the player the damage first. The rule must bind a later `change` to this one attack. |
| Does owed work need a mark?           | No                              | Yes, `persist`             | No                                     | **No mark.** Owed is the default. A save that would only end the spell is dropped when the spell is gone.                                                                                                                                                                                                                                                                                                            |
| Concentration save before a Reaction? | Core rule, recorded as a ruling | Core rule                  | Ask wherever the text leaves both open | **Open.** The prototype keeps it in one place in Core and runs both readings.                                                                                                                                                                                                                                                                                                                                        |

Astra received the question without the source files, because the coordinator's command failed to attach them. Her answer judges the prototypes only from the question's summary.

## What an outside author found in the two prototypes

A [fresh author](../second-author/README.md) wrote fifteen SRD rules from the two READMEs and types alone. Five came out whole or nearly so, six partly, and four could not be written: Uncanny Dodge, Mirror Image, Fire Shield and Holy Aura's blinding. The first failure is the case that decided the table above. "Damage first?" let the attacker put the damage before the Reaction that halves it. Thirty-two questions had no answer from the outside. This ran on the two older prototypes and says nothing yet about the contract on this page.

The [frozen expectations](expectations/README.md) for the first fight were written from the SRD by someone who does not write the interpreter.

## How large does the vocabulary get?

The five kinds of statement stay fixed. The words inside them do not. A [count over a random sample](vocabulary/README.md) of 63 of the 246 battle Units at levels 1–5 needs 148 words, the last Units still add 1.2 words each, and half the words serve one Unit. The whole catalog would need roughly 270–410. This is not worse than today: for the same 59 Units the published Surface uses 169 words and the contract 136. The words look like the size of the rules text itself. So the contract cannot be defended as a small language. Its remaining claim is that Core orders, asks, charges and restores without knowing which rule a word came from. Thirty missing pieces in the sample are such general laws. The Units were coded by one person from the text, and nothing was played.

**The frozen scenes were repaired on 30 December.** Neon recomputed them: every roll and end state was right, but some characters were unlawful and some lists of options incomplete. The [expectations](expectations/README.md) now name each correction. The prototype still plays the old scenes: four of the 36 repaired ones stop, because it asks the wrong player for an order, offers Hide without cover, or does not offer a choice. The repair itself has not been reviewed.

[A third author with twelve randomly drawn Units](third-author/README.md) confirms the cost. One can be written whole, two in part, and nine do not decode, for want of 31 new words. That raises the estimate for the catalog to about 320–490. The laws of Core and the kinds of statement held. An outside author cannot work with this vocabulary yet, and a second vocabulary beside Surface would have to grow to the size of Surface. The next question is therefore whether the kernel can read what Surface already publishes.

[It can for a rule and not for the catalog](from-surface/README.md). Nineteen of 31 records give the handwritten statements without a second description. But half of the 231 battle Units would need about 112 further pieces, and most pieces serve one Unit. Native readers have the same long tail. A split may shorten it: Core reads only who may answer, when, at what price and for how long, and hands the rest to the host unread. Counted by hand, 91 Units would then need nothing new and 13 pieces would reach half. That count was a classification. [Played](opaque-host/README.md), the split holds narrowly: five of six drawn Units need no new law, an unread effect must declare five kinds of fact, and one false declaration of 13 went unstopped, at the price of one needless question. The count was too high. 75 of the 91 Units hold, and with the further pieces 92 of 231 are reached, not half. No saving on effects is visible against native readers.

Two questions follow and are open. Is "you may do this at a price" a `give`? Twelve of 63 Units need it. May a `change` have a decider? If either counts as a sixth kind, the overturn condition below is met.

## What would overturn this

The interpreter reads rules only from JSON. The contract fails if any scene needs a function in a rule, a rule's name inside Core, or a sixth kind of statement; if reversing the installed rules changes a question or a result; if restarting at any question changes it or accepts an answer meant for another; or if a frozen expectation must change.

The mechanics most likely to break it are Counterspell, one area effect on several concentrating targets, Fire Shield, Feather Fall, Nick, and Great Weapon Fighting with Savage Attacker.

Not now: production migration, a Surface compiler, a general scheduler, or a Quint model of the whole Core.
