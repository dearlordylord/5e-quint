# What should a refused Move show when an Ogre could attack?

These are expected results, written before the fix and before any run. They come from SRD 5.2.1 and `docs/assumptions`. The author read the [counterexample](README.md) and the scene helpers, and did not read the movement, transaction or damage source, the Neon review, or any production output. No row here has been executed.

Use the tables to judge the fix for [a refused Move that still deals damage](README.md#the-counterexample). Two choices are not rules questions and stay with the design: [when a refusal may come, and which saves need the implementation](#left-to-the-design).

**Three rows cannot expose a fallback through HP alone.** In row 5 no Spike damage is due. In row 8a and row 9 HP stays at 22 whether the damage was applied or refused. Those rows need the observable named in their (b) line.

## Scene

| Fact                               | Value                                                                                         | Basis                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Mover                              | Fighter, 22 of 22 HP, no Temporary HP, AC 13, Speed 30                                        | Scene helper; Speed 30 is the usual species value and must be checked in the fixture |
| Path                               | 5 feet inside Spike Growth, starting 5 feet from the Ogre and leaving its reach               | Scene helper                                                                         |
| Spike damage                       | 2 + 2 = 4 Piercing                                                                            | [Spike Growth][spike]                                                                |
| Cost of the path                   | 5 feet + 5 extra = 10; 20 left                                                                | [Difficult Terrain][terrain]                                                         |
| Ogre                               | Greatclub +6, reach 5 feet, 2d8 + 4                                                           | [Ogre][ogre]                                                                         |
| Ray of Frost                       | +5 to hit, 1d8 Cold, Speed -10                                                                | [Ray of Frost][ray]; level 1 Wizard, Intelligence 16                                 |
| Ray, when released in these tables | d20 = 8, total 13, hits AC 13; d8 = 3                                                         | Chosen dice                                                                          |
| Paid before the Move               | Druid: one level 2 slot. Wizard: the action, no slot (cantrip); Concentration holds the spell | [Ready][ready]                                                                       |

**No row spends a spell slot.** Releasing the Ray spends the Wizard's Reaction and ends the held spell. It never spends a slot.

### Order inside the Move

```text
Mover declares the path
  Ogre is asked            "right before it leaves your reach": 0 feet travelled, 0 spent
    attack roll, damage    only if the Ogre attacks
  Mover travels 5 feet     only if it still can
    2d4 is rolled          damage for the 5 feet travelled; 10 feet of movement spent
      Wizard is asked      right after the damage
  Mover keeps the rest of its turn
```

The Ogre always precedes the spikes. [The attack][oa] "occurs right before it leaves your reach", and the spikes hurt a creature "for every 5 feet it travels". [A190][a190] says the same of the Move: "It has done nothing yet when an Opportunity Attack comes, so it goes on from what the attack leaves".

### Which damage did the Wizard name?

The Wizard picks the trigger, so both declarations are lawful. They differ only when something other than the spikes deals damage.

| Name        | Trigger                                               | Offers                   |
| ----------- | ----------------------------------------------------- | ------------------------ |
| **T-spike** | Damage from the spikes                                | After Spike damage       |
| **T-any**   | Any damage, as the helper's plain `afterDamage` reads | After the Ogre's hit too |

Judge the scene as built by **T-any**. "Offers" below counts windows in which the Ray is still held; a release ends the count.

## Rules shared by every row

**(a) Saved and restored at every pause.** While question _k_ is open, the save holds the state shown after step _k - 1_. After any number of restores:

- the same question is open, for the same creature;
- accepted answers are not asked again, and their damage and costs are not applied again;
- the remaining answers give the same table, ending and next legal actions;
- one damage event gives one Ray offer, not one per restore.

The movement shown while the 2d4 question is open is not judged. It must be 10 once the damage has been applied.

**(b) The selected implementation refuses everything.** The result is an explicit refusal, not a completed Move and not a new question. Spike damage is absent. Movement for the refused step, the Wizard's Reaction and the held Ray are unspent. An attack the Ogre already made stands, with its damage and Reaction. An implementation that reports success and leaves HP and movement unchanged also fails the row. The "First difference" lines assume the refusal answers the 2d4 roll. If it comes before that question, the first difference is the 2d4 question itself.

**(c) The implementation is missing on restore.** Restoring is refused with an explicit reason. Nothing is applied, no question is answered natively, and the save is unchanged. Restoring the same save with the implementation present then continues as in (a).

In the tables, movement is _spent / left_. Each line shows the state after its answer.

## Row 1. The Ogre declines

| #   | Question         | Answer                          | HP  | Temp | Movement | Ogre Reaction | Wizard Reaction |
| --- | ---------------- | ------------------------------- | --- | ---- | -------- | ------------- | --------------- |
| 1   | Mover: path      | 5 feet, leaves the Ogre's reach | 22  | 0    | 0 / 30   | ready         | ready           |
| 2   | Ogre: attack?    | Decline                         | 22  | 0    | 0 / 30   | ready         | ready           |
| 3   | Spikes: 2d4      | 2, 2                            | 18  | 0    | 10 / 20  | ready         | ready           |
| 4a  | Wizard: release? | Ignore                          | 18  | 0    | 10 / 20  | ready         | ready           |
| 4b  | Wizard: release? | Release, hit, 3                 | 15  | 0    | 10 / 10  | ready         | spent           |

Offers: 1. The Move completes and the turn goes on. In 4b Speed falls from 30 to 20, so 10 feet remain.

| Check | Expected                                                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| (a)   | Pauses 2, 3, 4 and each Ray roll. Restoring at 3 does not ask the Ogre again. Restoring at 4 keeps HP 18; 14 means the damage was applied twice. |
| (b)   | Refused at HP 22, movement 0 spent, no offer. **First difference:** after 2, 2 a native fallback opens the Ray offer at HP 18.                   |
| (c)   | Refused at 2, 3 and 4. A restore at 2 that proceeds to 2d4 is already the fault.                                                                 |

## Row 2. The Ogre attacks and misses

| #   | Question         | Answer                                | HP      | Temp | Movement            | Ogre Reaction | Wizard Reaction |
| --- | ---------------- | ------------------------------------- | ------- | ---- | ------------------- | ------------- | --------------- |
| 1   | Mover: path      | As row 1                              | 22      | 0    | 0 / 30              | ready         | ready           |
| 2   | Ogre: attack?    | Greatclub                             | 22      | 0    | 0 / 30              | spent         | ready           |
| 3   | Attack roll      | d20 = 6, total 12 against AC 13: miss | 22      | 0    | 0 / 30              | spent         | ready           |
| 4   | Spikes: 2d4      | 2, 2                                  | 18      | 0    | 10 / 20             | spent         | ready           |
| 5   | Wizard: release? | Ignore / release, hit, 3              | 18 / 15 | 0    | 10 / 20, or 10 / 10 | spent         | ready / spent   |

Offers: 1. A miss deals no damage, so it asks for no damage roll and triggers no Ray.

| Check | Expected                                                                                                                                                       |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a)   | Pauses 2 to 5. From 3 on the Ogre's Reaction stays spent and the attack is not offered again.                                                                  |
| (b)   | Refused at HP 22, movement 0 spent, no offer, **Ogre Reaction still spent**. **First difference:** after 2, 2 a native fallback shows HP 18 and the Ray offer. |
| (c)   | Refused at every pause. The save still records the Ogre's Reaction as spent.                                                                                   |

## Row 3. The Ogre hits and the mover survives

| #   | Question               | Answer                               | HP     | Temp | Movement            | Ogre Reaction | Wizard Reaction |
| --- | ---------------------- | ------------------------------------ | ------ | ---- | ------------------- | ------------- | --------------- |
| 1   | Mover: path            | As row 1                             | 22     | 0    | 0 / 30              | ready         | ready           |
| 2   | Ogre: attack?          | Greatclub                            | 22     | 0    | 0 / 30              | spent         | ready           |
| 3   | Attack roll            | d20 = 7, total 13 against AC 13: hit | 22     | 0    | 0 / 30              | spent         | ready           |
| 4   | Greatclub: 2d8 + 4     | 2, 2: 8                              | 14     | 0    | 0 / 30              | spent         | ready           |
| 5   | Wizard, **T-any only** | Ignore                               | 14     | 0    | 0 / 30              | spent         | ready           |
| 6   | Spikes: 2d4            | 2, 2                                 | 10     | 0    | 10 / 20             | spent         | ready           |
| 7   | Wizard: release?       | Ignore / release, hit, 3             | 10 / 7 | 0    | 10 / 20, or 10 / 10 | spent         | ready / spent   |

| Variant                                     | Expected                                                                                                                                                                          |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-spike                                     | Step 5 is absent. Offers: 1.                                                                                                                                                      |
| T-any, ignored at 5                         | Offers: 2. Ignoring the first does not use up the Ray.                                                                                                                            |
| T-any, released at 5, hits for 3            | HP 14, then 11. Speed 20, which still covers the 10-foot cost. Spikes: HP 7, movement 10 / 10. No offer after the spikes.                                                         |
| Highest non-critical damage, 8 + 8 + 4 = 20 | HP 2, then the spikes drop the mover to 0. It did travel the 5 feet: movement 10 spent, Speed 0, Unconscious, no Death Saving Throw failure. The Ray is offered after the spikes. |

| Check | Expected                                                                                                                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| (a)   | Pauses 2 to 7. Restoring at 6 shows HP 14. Final HP 10; 2 means the Greatclub counted twice, 6 the spikes.                                                                                                   |
| (b)   | Refused at **HP 14**, movement 0 spent, Ogre Reaction spent, no offer after the spikes. HP 22 would erase a finished attack. **First difference:** after 2, 2 a native fallback shows HP 10 and a Ray offer. |
| (c)   | Refused at every pause. The save keeps HP 22 before step 4 and HP 14 after it.                                                                                                                               |

## Row 4. The attack is listed, but the Ogre's Reaction is already spent

The Ogre spent its Reaction before this Move and has not started its next turn.

| #   | Question         | Answer                   | HP      | Temp | Movement            | Ogre Reaction | Wizard Reaction |
| --- | ---------------- | ------------------------ | ------- | ---- | ------------------- | ------------- | --------------- |
| 1   | Mover: path      | 5 feet, Ogre listed      | 22      | 0    | 0 / 30              | spent         | ready           |
| 2   | Spikes: 2d4      | 2, 2                     | 18      | 0    | 10 / 20             | spent         | ready           |
| 3   | Wizard: release? | Ignore / release, hit, 3 | 18 / 15 | 0    | 10 / 20, or 10 / 10 | spent         | ready / spent   |

Offers: 1. **The Ogre is never asked.** The list can become stale in two ways:

| Case                                       | Expected                                                                                                                                                                                                                                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No Reaction when the path is asked         | The question does not name the Ogre ([A194][a194]). A path that lists it is refused, the path question stays open and nothing is spent. The corrected path gives the table above. Accepting the list and silently skipping the Ogre is the other reading; every later line is the same. |
| Reaction spent after the path was accepted | The list was valid. The attack is passed over without a question and the Move goes on.                                                                                                                                                                                                  |

| Check | Expected                                                                                                                                                                                                                               |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a)   | Pauses 1 to 3. A restore must not make the Ogre's Reaction ready again.                                                                                                                                                                |
| (b)   | Refused at HP 22, movement 0 spent, no offer. **First difference:** after 2, 2 a native fallback shows HP 18 and the Ray offer. A path refused for listing the Ogre is **not** this refusal; submit the corrected path before judging. |
| (c)   | Refused at 2 and 3.                                                                                                                                                                                                                    |

## Row 5. The Opportunity Attack drops the mover to 0 HP

From 22 HP only a Critical Hit can do this: an ordinary Greatclub hit deals at most 20. A critical deals at most 36, which leaves 14 over, less than the 22 needed for instant death.

| #   | Question               | Answer                 | HP  | Temp | Movement | Ogre Reaction | Wizard Reaction |
| --- | ---------------------- | ---------------------- | --- | ---- | -------- | ------------- | --------------- |
| 1   | Mover: path            | As row 1               | 22  | 0    | 0 / 30   | ready         | ready           |
| 2   | Ogre: attack?          | Greatclub              | 22  | 0    | 0 / 30   | spent         | ready           |
| 3   | Attack roll            | d20 = 20: Critical Hit | 22  | 0    | 0 / 30   | spent         | ready           |
| 4   | Greatclub: 4d8 + 4     | 5, 5, 4, 4: 22         | 0   | 0    | 0 / 0    | spent         | ready           |
| 5   | Wizard, **T-any only** | Ignore                 | 0   | 0    | 0 / 0    | spent         | ready           |

| Question in the brief             | Answer                                                                                                                                                                                        |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is there still Spike damage?      | **No.** The mover is hit before it leaves, becomes Unconscious with Speed 0, and travels no feet. The 2d4 question is not asked.                                                              |
| In what order?                    | Attack, damage, Unconscious and Prone, Move cancelled. Nothing of the Move follows.                                                                                                           |
| How much movement is spent?       | **0** ([A160][a160]). Speed is 0, so none is left.                                                                                                                                            |
| Death Saving Throws               | 0 failures. One failure is the mark of Spike damage wrongly dealt at 0 HP. The first save comes at the start of the mover's next turn.                                                        |
| How often is the Ray offered?     | T-spike: 0. T-any: 1, for the Greatclub. A release that hits adds one Death Saving Throw failure; Unconscious gives Advantage, Prone beyond 5 feet gives Disadvantage, so the roll is normal. |
| Ogre knocks the mover out instead | Lawful: HP 1, Unconscious, Speed 0. Again no Spike damage and 0 spent.                                                                                                                        |

| Check | Expected                                                                                                                                                                                                                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| (a)   | Pauses 2 to 5. Restoring at 4 still leads to HP 0 with no 2d4 question.                                                                                                                                                                                                                                      |
| (b)   | **The same result as an implementation that works.** No damage is due, so there is nothing to refuse, and the attack stands. A correct native path shows the same, so this row does not detect a fallback. It detects two other faults: a 2d4 question after the drop, and a refusal that undoes the attack. |
| (c)   | Refused at 2, 3 and 4, where Spike damage is still possible. At 5 it no longer is; see [the design choice](#left-to-the-design).                                                                                                                                                                             |

## Row 6. The mover drags or carries a creature

The mover has a Medium passenger Grappled, at 12 HP. Both travel the same 5 feet inside the area. No attack is listed.

| #   | Question               | Answer           | Mover HP | Passenger HP | Movement | Wizard Reaction |
| --- | ---------------------- | ---------------- | -------- | ------------ | -------- | --------------- |
| 1   | Mover: path, passenger | 5 feet, dragging | 22       | 12           | 0 / 30   | ready           |
| 2   | Spikes, mover: 2d4     | 2, 2             | 18       | 12           | 15 / 15  | ready           |
| 3   | Wizard: release?       | Ignore           | 18       | 12           | 15 / 15  | ready           |
| 4   | Spikes, passenger: 2d4 | 3, 2             | 18       | 7            | 15 / 15  | ready           |
| 5   | Wizard, **T-any only** | Ignore           | 18       | 7            | 15 / 15  | ready           |

| Point                    | Expected                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who takes damage         | **Both**, each from its own 2d4 ([ambiguous](#ambiguities)).                                                                                            |
| Cost                     | 5 feet + 5 for Difficult Terrain + 5 for dragging = **15**. It is 10 if the passenger is Tiny or at least two sizes smaller. The passenger spends none. |
| Order                    | Both are hurt at once, so the mover's player orders them. The table shows the mover first.                                                              |
| Offers                   | T-any: up to 2, but one Reaction, so a release at 3 removes 5. T-spike naming only the mover: 1.                                                        |
| Release at 3, hits for 3 | Mover 15 HP, Speed 20, movement 15 / 5. The passenger still takes its 5.                                                                                |
| Ogre present             | Only the mover can provoke it. The passenger is moved without using its own movement.                                                                   |

| Check | Expected                                                                                                                                                                                                                                                       |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a)   | Pauses 2 to 5. Restoring at 4 keeps mover 18, passenger 12 and still owes one roll.                                                                                                                                                                            |
| (b)   | Refused at mover 22, passenger 12, movement 0 spent, no offer. **First difference:** after the first roll a native fallback shows mover 18 and the Ray offer. Check the passenger too: 22 and 7 means one creature was refused and the other written natively. |
| (c)   | Refused at every pause, including 4, where only the passenger's damage is left.                                                                                                                                                                                |

## Row 7. Two Spike Growth areas

Two Druids each concentrate on one casting. No attack is listed.

### 7A. Successive: 5 feet in the first area, then 5 feet in the second, no overlap

| #   | Question         | Answer                  | HP  | Temp | Movement | Wizard Reaction |
| --- | ---------------- | ----------------------- | --- | ---- | -------- | --------------- |
| 1   | Mover: path      | 10 feet, 5 in each area | 22  | 0    | 0 / 30   | ready           |
| 2   | First area: 2d4  | 2, 2                    | 18  | 0    | 10 / 20  | ready           |
| 3   | Wizard: release? | Ignore                  | 18  | 0    | 10 / 20  | ready           |
| 4   | Second area: 2d4 | 1, 2                    | 15  | 0    | 20 / 10  | ready           |
| 5   | Wizard: release? | Ignore                  | 15  | 0    | 20 / 10  | ready           |

Two rolls and up to two windows. If the Ray is released at 3 and hits for 3, HP is 15 and Speed 20. The last 10 feet of movement exactly pay for the second area: HP 12, movement 20 / 0, no second offer.

### 7B. Overlapping: the same 5 feet lie in both areas

| #   | Question           | Answer              | HP  | Temp | Movement | Wizard Reaction |
| --- | ------------------ | ------------------- | --- | ---- | -------- | --------------- |
| 1   | Mover: path        | 5 feet, inside both | 22  | 0    | 0 / 30   | ready           |
| 2   | Later casting: 2d4 | 2, 2                | 18  | 0    | 10 / 20  | ready           |
| 3   | Wizard: release?   | Ignore              | 18  | 0    | 10 / 20  | ready           |

**One roll, one window.** Castings of one spell do not combine, and equally potent ones leave the most recent. Difficult Terrain does not add up either.

| Check                     | Expected                                                                                                                                                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a)                       | 7A: pauses 2 to 5. Restoring at 3 or 4 keeps HP 18 and one roll owed. 7B: pauses 2 and 3; no second roll appears after a restore.                                                       |
| (b)                       | Both: refused at HP 22, movement 0 spent, no offer. In 7A the second roll is never reached. **First difference:** after the first roll a native fallback shows HP 18 and the Ray offer. |
| (b), extra control for 7A | An implementation that accepts the first area and refuses the second: HP 18 and movement 10 stay, because the table saw them at 3. HP 15 means the second area was written natively.    |
| (c)                       | Refused at every pause. In 7A this includes 4, after the first damage was applied.                                                                                                      |

## Row 8. Temporary HP absorb the damage

No attack is listed. With one that is declined, step 2 of row 1 comes first and nothing else changes.

| #   | Question         | Answer          | 8a: HP / Temp | 8b: HP / Temp | Movement | Wizard Reaction |
| --- | ---------------- | --------------- | ------------- | ------------- | -------- | --------------- |
| 1   | Mover: path      | 5 feet          | 22 / 5        | 22 / 3        | 0 / 30   | ready           |
| 2   | Spikes: 2d4      | 2, 2            | 22 / 1        | 21 / 0        | 10 / 20  | ready           |
| 3a  | Wizard: release? | Ignore          | 22 / 1        | 21 / 0        | 10 / 20  | ready           |
| 3b  | Wizard: release? | Release, hit, 3 | 20 / 0        | 18 / 0        | 10 / 10  | spent           |

Offers: 1 in both. Absorbed damage is still damage taken.

| Check | Expected                                                                                                                                                                            |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a)   | Pauses 2 and 3. 8a restored at 3 keeps Temp 1; a second application gives 19 / 0.                                                                                                   |
| (b)   | Refused at 22 / 5 and 22 / 3, movement 0 spent, no offer. **First difference:** in 8a **HP is 22 either way**, so check Temp 5 against 1, or the Ray offer. In 8b HP 21 against 22. |
| (c)   | Refused at 2 and 3.                                                                                                                                                                 |

## Row 9. The mover is immune to Piercing

The helper's immune mover is an Ogre stat block: 22 HP, AC 11, Speed 40. It is given 5 Temporary HP here, to show that they stay. No attack is listed.

| #   | Question    | Answer             | HP  | Temp | Movement | Wizard Reaction |
| --- | ----------- | ------------------ | --- | ---- | -------- | --------------- |
| 1   | Mover: path | 5 feet             | 22  | 5    | 0 / 40   | ready           |
| 2   | Spikes: 2d4 | 2, 2, reduced to 0 | 22  | 5    | 10 / 30  | ready           |

**Offers: 0.** An immune creature takes no damage of that type, so neither trigger occurs. The Ray stays held. Immunity to Piercing does not remove Difficult Terrain, so the cost is still 10. Leaving out step 2 is also lawful ([ambiguous](#ambiguities)).

| Check | Expected                                                                                                                                                                                                                                                                                                             |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a)   | Pause 2. The Move then completes without a Ray offer.                                                                                                                                                                                                                                                                |
| (b)   | Refused, movement 0 spent. HP, Temp and offers match a native fallback. **First difference: the Move itself.** A fallback completes it with 10 feet spent. If the design settles zero damage without asking the implementation, completion is correct and this row cannot detect a fallback; the design must say so. |
| (c)   | Refused at 2.                                                                                                                                                                                                                                                                                                        |

## Ambiguities

The recommendation is what the tables above use. What the engine does today was deliberately not looked up.

| Question                                              | Exact text                                                                                                                                                                                                             | Readings                                                                        | Recommendation                                                                                                                                                                                                                  |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does the Ogre's hit trigger the Ray? Rows 3, 5        | [glossary 1203][ready]: "First, you decide what perceivable circumstance will trigger your Reaction."                                                                                                                  | Only the named source; any damage                                               | Follow the declaration. The helper names no source, so any damage.                                                                                                                                                              |
| Can an ignored Ray be offered again? Rows 3, 6, 7A    | [glossary 1206][ready-ignore]: "When the trigger occurs, you can either take your Reaction right after the trigger finishes or ignore the trigger."                                                                    | Ignoring ends the Ready; the spell stays held                                   | Still held. The text ends it by release, broken Concentration or the start of the Wizard's next turn, not by ignoring.                                                                                                          |
| Movement spent by a Move the attack stops. Row 5      | [playing 943][move]: "you deduct the distance of each part of your move from it until it is used up or until you are done moving, whichever comes first"                                                               | Pay for ground covered before the hit; pay nothing                              | 0. A160 already decides it: "the declared move is canceled and spends no movement".                                                                                                                                             |
| Does a dragged or carried creature take damage? Row 6 | [spells 5145][spike]: "When a creature moves into or within the area, it takes 2d4 Piercing damage for every 5 feet it travels."                                                                                       | Only a creature using its own movement; every creature that travels             | Both take it. The text asks what travels, not what caused it. Elsewhere the SRD says when it means only chosen movement: "willingly" ([glossary 822][willing]), "moved without using your movement" ([playing 1098][oa-avoid]). |
| Carried clear of the ground? Row 6                    | [spells 5145][spike]: "The ground in a 20-foot-radius Sphere centered on a point within range sprouts hard spikes and thorns."                                                                                         | The area is the ground; the area is the Sphere                                  | Let the table report whether the passenger travels through the area. If it does, it takes damage.                                                                                                                               |
| One roll or two for two creatures? Row 6              | [playing 1170][multi]: "When you create a damaging effect that forces two or more targets to make saving throws against it at the same time, roll the damage once for all the targets."                                | One shared roll; one each                                                       | One each. Spike Growth has no saving throw, and "it takes 2d4" is stated per creature.                                                                                                                                          |
| Which creature is hurt first? Row 6                   | [glossary 1297][simul]: "the person at the game table—player or GM—whose turn it is decides the order in which those things happen"                                                                                    | None: decided                                                                   | The mover's player. A fixed order that is never asked is a limit to record.                                                                                                                                                     |
| Do overlapping castings both hurt? Row 7B             | [spells 254][combine]: "the effects of the same spell cast multiple times don't combine" and "The most recent effect applies if the castings are equally potent and their durations overlap."                          | Two damages; one                                                                | One, from the later casting. [A107][a107] does this for other damage areas but does not list Spike Growth.                                                                                                                      |
| Do separate areas both hurt? Row 7A                   | Same sentences                                                                                                                                                                                                         | The rule blocks the second for the whole duration; it blocks only shared ground | Both hurt. Each 5 feet has one effect on it. A107: "Leaving one area and entering another on the same turn triggers each separately."                                                                                           |
| Is absorbed damage "damage"? Row 8                    | [playing 1255][temp]: "If you have Temporary Hit Points and take damage, those points are lost first" against [glossary 577][damage]: "Damage represents harm that causes a creature or an object to lose Hit Points." | No HP lost, no trigger; damage taken, trigger                                   | Offer the Ray. The specific rule calls it taking damage, and [A72][a72] agrees.                                                                                                                                                 |
| Is 2d4 asked of an immune mover? Row 9                | [playing 1197][immune]: "Immunity to a damage type means you don't take damage of that type"                                                                                                                           | Roll and reduce to 0; skip the roll                                             | Accept either. No later observable depends on it.                                                                                                                                                                               |

## Left to the design

The SRD does not know about implementations. These two choices belong to the open question in the [README](README.md#next).

| Choice                               | Options                                                                           | Recommendation and what stays forbidden                                                                                                                                                                                                                                                                           |
| ------------------------------------ | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| When may the refusal come?           | Before the Ogre is asked; or at the Spike step                                    | At the Spike step. Row 5 shows that the attack can remove the damage, so an earlier refusal would reject a Move that never needs the implementation. If it comes earlier, the Ogre must not have been asked or charged. Forbidden: refusing after the attack and undoing it.                                      |
| Which saves need the implementation? | Every pause until the Move settles; or only while hazard damage is still possible | Every pause until the Move settles: one rule, no guess about what is left. The narrower rule differs only after the last damage, at rows 1, 2, 3, 4, 7 and 8's final Ray question, row 5 step 5 and row 6 step 5. If it is chosen, change those (c) lines. Forbidden under both: applying hazard damage natively. |

[spike]: ../../../../../../../.references/srd-5.2.1/spells.md#L5145
[ray]: ../../../../../../../.references/srd-5.2.1/spells.md#L4510
[combine]: ../../../../../../../.references/srd-5.2.1/spells.md#L254
[ogre]: ../../../../../../../.references/srd-5.2.1/monsters-A-Z.md#L12564
[terrain]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L725
[ready]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L1203
[ready-ignore]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L1206
[willing]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L822
[simul]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L1297
[damage]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L577
[oa]: ../../../../../../../.references/srd-5.2.1/playing-the-game.md#L1100
[oa-avoid]: ../../../../../../../.references/srd-5.2.1/playing-the-game.md#L1098
[move]: ../../../../../../../.references/srd-5.2.1/playing-the-game.md#L943
[multi]: ../../../../../../../.references/srd-5.2.1/playing-the-game.md#L1170
[temp]: ../../../../../../../.references/srd-5.2.1/playing-the-game.md#L1255
[immune]: ../../../../../../../.references/srd-5.2.1/playing-the-game.md#L1197
[a72]: ../../../../../../assumptions/turns-conditions-and-life.md
[a107]: ../../../../../../assumptions/space-sight-movement-and-areas.md
[a160]: ../../../../../../assumptions/space-sight-movement-and-areas.md
[a190]: ../../../../../../assumptions/rolls-hits-and-reactions.md
[a194]: ../../../../../../assumptions/space-sight-movement-and-areas.md
