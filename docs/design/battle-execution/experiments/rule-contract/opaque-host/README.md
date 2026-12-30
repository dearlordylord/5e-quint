# Can Core order a rule whose effect it can't read?

**By the three tests fixed in advance the split passes, and by little.** One of the six drawn Units needs a new law, where two would have failed it. An unread effect has to declare five kinds of fact, where six would have. No lie of mine changed a result unnoticed. **The count that spoke for the split is too high.** Of the 91 Units 75 hold, and the 13 further pieces reach 92 of the 231 battle Units and not half of them. Nothing is saved on the host's side: it needs 51 kinds of words for 61 of these Units.

**Status.** Fixture evidence. A stateless kernel plays with a pretended battle. No Battle Runtime, Quint model-based testing (MBT) or public MCP play ran. Nobody has reviewed it, and it makes no claim about production.

## What was tried?

[from-surface](../from-surface/README.md) found that a Core which understands every word of a rule needs as many words as the catalog. It proposed that Core reads only who may answer, when, at what price, for how long and in which order, and hands the rest on unread. By its count 91 Units would then need nothing new.

Here the [kernel](../kernel/README.md) plays rules that come out of the published records this way. Core gets a seal for each unread part and not the words, and looking into one throws.

```text
Topple as Core sees it                          what the host gets
  after my hit with this weapon
  I may, at no price
  the target makes a Constitution save  dc ---- { weapon_attack_dc, base: 8 }
    on a failure                        do ---- { apply_condition, prone }
```

[split.ts](split.ts) makes such rules with the unedited Surface compilers. Where they lack a word that [classes.json](../from-surface/classes.json) calls no law, it hands on the whole word.

## What must an unread effect say?

"Unread" is not free. Four facts are needed before it runs, and one duty while it runs. I [predicted these five](freeze.md) before any code, and no sixth came up.

| Fact                                                             | Why Core needs it                                      | What comes out wrong without it                                                |
| ---------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| 1. Does it last?                                                 | What lasts begins and ends with its rule               | Entangle would restrain for good                                               |
| 2. Does it deal damage?                                          | All damage of one save is one fact and comes first     | 19 of the 94 frozen scenes. Whoever saves against Fireball takes nothing       |
| 3. Which amount of the attack in progress does it change?        | Such work comes before the damage made from the amount | 3 frozen scenes. A halving can be placed after the damage                      |
| 4. Whom can it still concern?                                    | Nobody is offered something that can do nothing        | Topple is offered on a corpse, or Second Wind not at all                       |
| 5. What has it caused? Every damage, loss and drop to 0, at once | Others may answer that moment                          | An Orc whose Aid ends drops to 0 and is never asked about Relentless Endurance |

**The suspicion behind this experiment was half right.** It named damage, a drop to 0, a changed number that an open question depends on, and the end of Concentration. Damage must be declared before, because of the order. A drop to 0 can't be known before, so it is told when it happens. A changed number matters only if it belongs to the attack in progress. Healing, a raised maximum, conditions, Speed and the end of Concentration need no declaration at all, because the host reads them anew at every question.

**This counts kinds.** Counted by single words it is eight, because fact 3 has two amounts and fact 5 three reports. The host interface grows from 13 operations to 16. The kernel's own experiment allowed 15. Two of the old ones, `push` and `take`, are no longer needed if everything is unread, which would leave 14.

### How is a lie caught?

1. **When the rules are laid out.** Unknown words and fields are refused, and so is a claim that doesn't fit the kind of procedure behind it. Then every procedure runs on a sample creature, with every total that its dice can have.
2. **While it runs.** [watch.ts](watch.ts) compares the world before and after, field by field. Every field needs a reason why its change is harmless. A field without a reason stops the action, and nothing of it is saved.
3. **When it doesn't run.** Whoever makes a save takes half the damage. An effect on a failure that is secretly damage would then never run, and its half would be lost with nothing to compare. So it is tried on a copy of the world with that very target, again with every total.

The third check came late. My first version had only the comparison, and by the third test it failed: two frozen scenes lost their damage and no check spoke.

**What no check sees.** An effect that wrongly says it can still concern somebody leads to one question too many, and perhaps to a price paid for nothing. A procedure that heals 5 and not 7 is an ordinary mistake, and only a scene can find it. And the trial trusts that a procedure depends on nothing but what it is given.

## The four

20 of 20 playable scenes come out as [expected](scenes.ts), with 68 questions. The 21st was expected to fail, and does.

| Unit        | Alone                                         | Against others                                                                                                                                                                                                                               |
| ----------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Second Wind | Heals 7 + 3, never above the maximum          | Refused at 0 Hit Points and after Cunning Action's Dash                                                                                                                                                                                      |
| Topple      | Prone after a failed save, and not after a 13 | The damage kills the target, so nobody is asked. Hellish Rebuke comes before a Topple that follows the damage. A Rebuke that kills the Fighter takes his Topple with it. Bless turns the save                                                |
| Aid         | Three creatures, and 10 with a higher slot    | Readied, it comes before the damage and leaves 2 Hit Points instead of 0. Its end costs 5 Hit Points, and brings an Orc to Relentless Endurance. It can end a Warding Bond and a Bless with no damage at all                                 |
| Entangle    | Restrained, with its Speed and attacks        | Bless helps in the save. Hold Person by the same Druid frees everybody before the new save is rolled. Fireball meets Disadvantage. A failed Concentration save frees the target. **The Druid in the square has to save too, which is wrong** |

**Aid's end changed the interface.** "Each target's Hit Point maximum and current Hit Points increase by 5 for the duration" (`spells.md:297`). When that ends at 3 Hit Points, the creature drops to 0 and may have an answer. The kernel's `end` was a plain call that could ask nothing. It is a procedure now. The SRD can also be read so that only the maximum goes back. I follow the first reading, as Battle Runtime and ruling A183 do.

**One answer differs from the older Core on purpose.** It offered Topple on a corpse. Ruling A88 skips a use whose target or owner is dead.

## The six

[draw.ts](draw.ts) took the first six of the 91 with seed 20261231, after the mechanism was committed at `e8eaff1c38`. Nothing was skipped.

| Unit             | Interacting rule                 | Result                                                                                                                             | What the host had to learn                             |
| ---------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Savage Attacker  | Uncanny Dodge                    | Right                                                                                                                              | Nothing. Core reads all of it                          |
| Lightning Bolt   | Entangle                         | Right. The Goblin saves while Restrained and is free after the damage                                                              | A Line                                                 |
| **Tiny Hut**     | Fireball, movement, Counterspell | **Needs a new law.** The hut stops a Fireball and a Goblin, but Core offers its owner a Counterspell that can't be cast through it | An Emanation, two walls, a casting that takes a minute |
| Elven Darkvision | Uncanny Dodge                    | Right. Without it the attacker is unseen and can't be dodged                                                                       | Darkness, and who sees in it                           |
| Fireball         | Aid                              | Right. The raised maximum prevents an instant death                                                                                | Nothing. Core reads all of it                          |
| Spider Climb     | Entangle                         | Right. A Climb Speed falls to 0 with the Speed                                                                                     | A Climb Speed                                          |

**The draw was mild.** Two of the six are read whole, so only four tested the split, and one of these broke. All of them came out as expected in the first run, Tiny Hut's two failures included. After freezing I changed only how a scene writes down where the hut stands.

### The smallest failure

A Wizard sits in his hut with a level 3 slot. A Mage outside, 40 feet away and in plain sight, casts Fireball at somebody else.

- **Expected:** nobody is asked. "Spells of level 3 or lower can't be cast through it" (`spells.md:5605`).
- **Seen:** the Wizard is asked whether he casts Counterspell, and pays for it if he says yes.

Core asks the host whether a casting can be paid for. It never asks whom the casting can reach. The same question is missing for Total Cover, which needs no hut: a caster "must have a clear path" to a target (`spells.md:228`). So this is a gap of the kernel for every Reaction spell, and Tiny Hut only shows it. With the target added to `canPay` the scene passes.

Tiny Hut has two more troubles. "The spell ends early if you leave" is missing from its record. And the effect that builds the wall doesn't say how large it is. That stands in another unread part, so **the host must get the parts of a rule together and not one by one.**

## The corrected count

[count.ts](count.ts) computes what the splitter does with all 91. [verdicts.json](verdicts.json) holds my verdict on each Unit that doesn't hold, read by hand from the SRD text and the record. **Ten Units were played with their published records, and one more as a probe. The rest is judgement.**

| Of the 91                                                     | Units  | Which                                                                                        |
| ------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------- |
| A law is lacking                                              | 3      | Tiny Hut, Rope Trick, Sanctuary                                                              |
| A price or a limit stands inside the effect that is handed on | 2      | Jump, Water Walk                                                                             |
| The record leaves a law out, or one word means two things     | 4      | Entangle, Calm Emotions, Color Spray, Fly                                                    |
| It begins on a place or a thing and not on somebody           | 7      | Silence, Darkness, Daylight, Pass without Trace, Speak with Plants, Light, Magic Weapon      |
| **It holds**                                                  | **75** | 23 of them Core reads whole. 7 need no Core at all or only another place for the unread part |

- **Color Spray and Shield both say "1 round".** For Shield that is the start of your next turn, for Color Spray the end of it. The compiler takes the start for both, and no check can notice.
- **The seven that begin on a place are the softest entry.** I played one: Silence, cast where nobody stands, begins nothing, and the Druid concentrates on nothing. A host that treats a place as a somebody could repair this without a new law. Then 82 hold.
- **Entangle passed its scenes and is not in the 75.** Its record lacks the exempt caster and the action that frees a creature.

Of the 13 pieces 9 hold, 3 don't and 1 is open. The attack action needs a price before a second attack means anything. Bardic Inspiration answers a failed D20 Test, an event that Core lacks. Animate Dead needs a creature that somebody commands. The nine bring 17 Units and not 25. One of them, healing the maximum, is no law after all.

|                         | from-surface | Corrected |
| ----------------------- | ------------ | --------- |
| Units without a new law | 91 (39%)     | 75 (32%)  |
| After 13 pieces         | 116 (50%)    | 92 (40%)  |

## Is anything saved?

**The work on effects moves, and it doesn't shrink.** For each kind of word the host owns the fields, the facts, the procedure and what the result means everywhere else. For Restrained that is Speed, both sides of an attack roll and Dexterity saves.

|                                           | Unread words here         | Native readers today      |
| ----------------------------------------- | ------------------------- | ------------------------- |
| For the 61 Units that have an unread part | 51 kinds, 32 for one Unit | 27 readers for 46 of them |

The two are not the same grain. A native reader takes a whole record, so Aid, Longstrider, Fly, Barkskin and Spider Climb share one, and an unread word is smaller. So the table shows only that no saving is visible. For the ten played Units the host learned ten kinds of words, about 200 lines. The battle around them grew by about 550, most of it machinery that a further word doesn't need.

**What Core takes over is the other half:** the trigger, "you can", the price, the save, the duration and its early end, one name for each question, and the order. In the played scenes none of that was written twice. Whether a native reader gets shorter by it was not measured.

## What ran?

All of it ran in the container, none on the server. At `7276266e66` every check below passed. The trial with every total of the dice came after that, at `719be9620f`. There the types and the scenes pass, and the other checks are still running.

| Check                                                                    | Result                                                                                                                       |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Scenes for the ten Units                                                 | 27 of 27 as expected, 89 questions. Four more fail as expected                                                               |
| **The frozen fights with every effect hidden**, not only what is lacking | 94 of 95 scenes and 411 questions, as when Core reads them. The 95th is Great Weapon Fighting, which has never been playable |
| Orders of installation                                                   | 54, with the same questions                                                                                                  |
| A new process at every question                                          | 89 restarts, all go on as before. 352 answers to other questions are refused                                                 |
| A Unit without its statements                                            | Every scene notices but one: Second Wind at 0 Hit Points is refused anyway                                                   |
| An unread part that does nothing                                         | Its scenes fail, for each of the first four Units                                                                            |
| An unknown word or field in every unread part                            | 52 tried, all refused before the first action                                                                                |
| Lies: 13, at least two for each fact                                     | 12 stopped, wherever the result would have changed. The 13th only asks one question too many                                 |

New interactions are those of the two tables above. The hidden fights, orders and restarts repeat known ones.

**First divergences.** [first-run.txt](first-run.txt) is the first run, with each error cut to one line. The watch stopped my own procedure for Aid's end twice, because it forgot what had just been told. In one scene I had given the Druid two slots, and Core rightly asked which one.

## Limits

- The host is a copy of the kernel's pretended battle and knows every distance.
- [kernel.ts](kernel.ts) is a copy with about 100 new lines, [battle.ts](battle.ts) one with about 550. `prototype/`, `kernel/` and `from-surface/` are unchanged.
- I drew from the 91, so nothing here tests the 140 other Units.
- The verdicts are one reader's. Sixteen Units left the 91 because I looked for reasons. Another reader may find more.
- Seven of the 24 Units that Core reads whole drop a part, as from-surface says. I took only Sanctuary out for that.

**What would show that the split is not worth it.** Take the five attack spells that `phase:attack_roll` should bring. If their damage needs a sixth fact because others change it while the attack is going on, the 13 pieces are only a list.

## Reproduce

```sh
cd docs/design/battle-execution/experiments/rule-contract/opaque-host
./check.sh play        # or types, controls, restarts
pnpm exec tsx draw.ts
```
