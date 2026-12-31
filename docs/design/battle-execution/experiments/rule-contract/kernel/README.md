# Does the rule contract survive without its own battle?

**By the test fixed in advance it passes: 37 of 37 law scenes, with 13 operations of a host. But the pass is weaker than it looks.** The fake host is twice as large as the kernel, one other way of counting its operations fails the test, and it knows two things that Battle Runtime does not: every distance, and every rule in force as a list. Kernel and host were also cut from one Core that played these scenes already, so the pass shows only that the cut is possible. What the kernel adds to `ordered-hit.ts` is real and small. It finds who may answer, and it knows which work needs no order. The laws of order are needed mostly by the frozen fight, and by few of the law scenes.

**Status.** Fixture evidence. A stateless kernel plays with a pretended battle. No Battle Runtime, Quint model-based testing (MBT) or public MCP play ran. I read both reviews and the prototype before I wrote any of this. Nobody has reviewed it.

## What was tested?

The [prototype Core](../prototype/README.md) owns creatures, Hit Points, turns, costs, answers and saves. Three reviewers said that it may meet the real battle only as a stateless kernel, and one that such a kernel may buy nothing over the 53 lines of `ordered-hit.ts`.

The kernel receives a proposed event or a fact, and the rules in force. It says who may answer, at what price, with which operations and in what order, and names each question by its cause. [host.ts](host.ts) is all that it can ask for. [fake-host.ts](fake-host.ts) owns everything else.

```text
the battle                                   the kernel
  12 would hit Armor Class 10
  before(attack_hit) ----------------------> who has something to say?
                       <--- canPay, ask ---- Shield, if the Rogue likes
  Reaction and slot charged <------ pay ----
  keeps "+5 to Armor Class until the
  start of the Rogue's next turn" <- begin -
                       <------------- does it still hit?
  12 against 15: no ----------------------->
                       <---- nothing is left to offer
  attack_missed
```

## The fixed test and the prediction

The prediction was committed at `c37e5015f1`, before any kernel existed.

|                                                      | Predicted                       | Found                                                                                   |
| ---------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------- |
| Law scenes, at least 13 needed                       | 37 of 37                        | 37 of 37                                                                                |
| Operations of the host, at most 15 allowed           | 13                              | 13                                                                                      |
| Frozen fight                                         | 23 of 23                        | 23 of 23                                                                                |
| Frozen further rules                                 | 10 of 11                        | 10 of 11. Great Weapon Fighting stops where the prototype stops, at a word nobody wrote |
| First author's scenes                                | 15 of 15                        | 14 at the first complete run, then 15                                                   |
| Law scenes that pass with a kernel that says nothing | 4                               | The same 4. They prove nothing, so 33 of 33 count                                       |
| Law scenes that need more than `ordered-hit.ts`      | About 10                        | 17 notice when one law is gone. The other 16 need only matching, offering and paying    |
| Kernel, lines                                        | 450                             | 649, or 576 without comments                                                            |
| Fake host, lines                                     | 900                             | 1,318, or 1,185 without comments                                                        |
| Where it breaks first                                | A casting answered by a casting | No. It broke on the third reading of the Concentration save                             |

**How operations are counted decides the second line.** One operation is one member of `Host`, as `OrderedHitOperations` has seven. Three members pass on words of the rules that the kernel does not read: `holds` five kinds of condition, `canPay` and `pay` five prices each. **Counted by every such word there are 25, and by that count the experiment fails.** I wrote this down before the kernel existed and did not change the count afterwards.

**The first failure.** `turn-owner-orders` asked for Hellish Rebuke where the turn's owner should have chosen the order. My interface let the battle place its Concentration save before or after a Reaction, but not say "neither". I added the third word. The scene itself is the shortest reproduction.

**The frozen interface changed in two more places.** The level of a slot moved from the event to the cause before any scene ran. `begin` had to carry values, as the next section shows. The number of operations stayed the same.

## Does Shield count in a later attack that the battle resolves alone?

Yes, but not with the interface that I had frozen. There `begin` told the battle only where in the rule the effect is written. To learn "+5" it had to ask the kernel or read the rule, so a later native attack would have hit Armor Class 10. That version is kept as a control and fails `shield-counts-in-a-later-native-attack`.

`begin` now also hands over what is true meanwhile, as values: a bonus of 5 to Armor Class, until the start of this creature's next turn. [native.ts](native.ts) reads Armor Class from the battle's own record. It imports neither the kernel nor a rule, and no rule's name is in it. In the same turn 12 and 14 miss Armor Class 15 and 15 hits. From the start of the Rogue's next turn 12 hits 10 again. A published Shield with 1 instead of 5 fails the scene.

**Battle Runtime already has a home for this value.** `spellArmorClassBonus` (`active-effect/types.ts:1009`) holds a bonus, its end and a key for castings that don't combine, and `armor-class-collector.ts` reads it for every attack.

**The other half of Shield has none.** "You take no damage from _Magic Missile_" (`spells.md:4915`) is written in the rule as no damage from the spell `magic_missile`. In Runtime it is the flag `negatesRepeatedDamageAllocation` on that same Armor Class bonus, read by `repeatedDamageAllocationNegatedForTarget` (`spells-damage-fills.ts:2868`). An adapter that sets this flag mirrors one effect of one spell. By the rule for this experiment that is a failure, so the slice must either replace the flag by a general "no damage from this spell" or refuse the word.

## The critical cases

| Case                                                       | Result                                                                                                                                                                                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One defender with Shield and Uncanny Dodge                 | Six scenes. Shield that makes 12 a miss leaves nothing to dodge. After a declined Shield the Dodge is offered, before the damage is rolled. A Shield that doesn't help, or is countered, has spent the Reaction. A miss offers nothing |
| A restart between the two questions                        | The battle replays its own accepted answers in a new process. The kernel has nothing to restore                                                                                                                                        |
| Shield proposed and not yet committed                      | While Counterspell is asked, Armor Class is still 10 and the slot is there. The saved world still has the Reaction. Once Shield is cast, the next read must show 15 although nothing is saved yet                                      |
| Work owed after its source has ended                       | The Bond's share, Fire Shield's flames and a dropped repeated save play as frozen                                                                                                                                                      |
| One damage event on several creatures                      | Fireball on a bonded pair and two Rebukes play as frozen. Two defenders with Shield and Dodge in one Fireball are asked nothing                                                                                                        |
| A Dodge and other damage during the same attack, synthetic | Only the attack's damage is halved                                                                                                                                                                                                     |

**The battle must show its own unsaved changes.** This is the one duty that the interface can't express in a type. A host that showed only what is saved failed 31 scenes and checks.

## Does the kernel do anything that ordered-hit.ts does not?

`ordered-hit.ts` rolls, checks the hit, lets somebody defend, checks again, asks for an order whenever two things are due, and does them. Matching, offering and paying are left to its caller. I removed one law at a time from the kernel and counted what noticed. There are 94 playable scenes, each also installed backwards, and four further checks.

| Law taken away                                                              | Noticed by | Of them law scenes |
| --------------------------------------------------------------------------- | ---------- | ------------------ |
| Only a true tie is asked. Without it every order is, as in `ordered-hit.ts` | 30         | 3                  |
| A tie is never settled by the order of installation                         | 17         | 5                  |
| One event concerns several creatures                                        | 11         | 6                  |
| Work can wait until the attack is over                                      | 7          | 5                  |
| A Reaction comes at once                                                    | 7          | 0                  |
| Somebody asks again whether the event still stands                          | 5          | 0                  |
| What changes an amount comes before it                                      | 4          | 2                  |
| The battle's ruling between its own save and a Reaction                     | 4          | 0                  |
| An option for later needs no place                                          | 2          | 0                  |
| The same spell counts once                                                  | 2          | 2                  |
| Owed work is collected before anything ends                                 | 1          | 1                  |
| A repeated save is dropped with its spell                                   | 1          | 0                  |
| A change for one attack touches no other damage                             | 1          | 0                  |

- **The largest gain is that nobody is asked for an order that the rules already settle.** With the order of `ordered-hit.ts` a player would have to place Uncanny Dodge before the damage by hand, and could place it wrongly.
- **Finding the answers is most of the code, and half of the law scenes need nothing more.** With matching, offering and paying alone, in the order of installation, 21 of 37 law scenes passed. With what ends by an event and what waits for the end of the attack, 29 did. This is what `reactionRollOrDamageReductionChoices` and `triggeredReactionSpellChoices` do natively, once for each family.
- **Runtime has several of these laws already, in separate places.** The same spell counts once in `combinedSpellEffects` (`combining-spell-effects.ts:80`). Damage dealt back waits for the end of the attack in `pendingMeleeHitRetaliatoryDamage`. Uses at one point of an attack get one order from `comeInOneOrder` (`triggered-use-stage.ts:1234`). What Runtime lacks is one collector for all of them.
- **Naming a question by its event buys nothing while the battle keeps its history.** Without the event in the name nothing here notices. Without the history the frozen wrong answers are still refused, and only the identity check fails. Without both, the wrong answers are accepted. What does matter is that a choice is named by its rule and clause and not by its place in a list. Runtime does that already with `procedureRef`.

## What of the fake host does Runtime have?

Files are in `packages/battle-runtime/src/battle-reducer/` at `562b29c933`.

| Part of the fake host                            | In Runtime                                                                                                                                                                                                                                                  |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`, `submit`: replay from accepted answers   | Yes. `replayPendingTransaction` and `settleBattleRuntimeTransaction` (`../battle-runtime-transaction.ts`)                                                                                                                                                   |
| Which implementation plays, pinned and restored  | Yes. `selectInterruptProcedure`, `restoredProcedureRoute` (same file) and `BattleInterruptProcedureDeployment` (`../battle-procedure-route.ts`). A missing implementation refuses                                                                           |
| `attack`                                         | Yes for the readied Ray, on this shape: `runCoreAttack` (`../lab1349-paid-owner/candidate-ray.ts`) through `resolveOrderedHit`                                                                                                                              |
| `canPay`, `pay`                                  | Yes. `combatantCanTakeReactions` (`creature-state-leaves.ts:520`), `spendReaction` (`interrupt-execution.ts:190`), `reactionModifierResourceAvailable` (`reaction-modifiers.ts:748`), `spendSpellCastResources` (`spells-resolve-resources.ts:125`)         |
| `casting`, with others answering it              | Yes. `maybeOpenSpellCastInterruptWindow` (`interrupt-execution.ts:932`)                                                                                                                                                                                     |
| `deal`, `fateOf`, `concentrationSave`            | Yes, for one creature at a time. `resolveDamageRelationshipApplication` (`damage-relationship-decisions.ts:587`)                                                                                                                                            |
| `armorClass`                                     | Yes. `armorClassAgainstAttack` (`armor-class-collector.ts`)                                                                                                                                                                                                 |
| `ask`                                            | Yes, in another shape. One window lists every choice of every responder (`interruptChoices`, `interrupt-execution.ts:1351`). The kernel asks one yes or no after another                                                                                    |
| `savingThrow`, `push`, `take`, `endTurn`, `fall` | Yes, each inside its own procedures. `spellSavingThrowOutcomeHole` (`spells-damage-fills.ts:1453`), `straightAwayPushAnswer` (`straight-away-push.ts:47`), `applyDashToActor` (`mobility-actions.ts:10`)                                                    |
| `begin`                                          | One procedure for each kind of effect, such as `applyTriggeredArmorDefenseSpellActiveEffect` (`spells-active-effects.ts:4249`)                                                                                                                              |
| `end`                                            | For Concentration, `breakBattleConcentration` (`damage-apply.ts:263`). None for one effect by its id                                                                                                                                                        |
| `rulesInForce`                                   | **None.** Every family looks for its own procedures and effects                                                                                                                                                                                             |
| `holds`                                          | **Only partly.** Creature type, size and Hit Points are there. "The engine has no positions" (`../battle-state-execution.ts:1626`). Distance and sometimes sight come from the table together with the answer (`creatureChoiceSight`, `reactionSightIssue`) |
| `attackable`                                     | **None.** The table states reach and range with the target                                                                                                                                                                                                  |

So `holds` can't stay a plain yes or no. For Uncanny Dodge it must also say "the table has to state it with the answer". The fake host hid this from every scene here.

## The Runtime edits for the first slice

The scene is a readied Ray of Frost against a creature with Shield, then with Uncanny Dodge as well. None of this is done. The slice needs 7 of the 13 operations: `rulesInForce`, `holds`, `canPay`, `ask`, `pay`, `begin` and `end`.

**First Shield.** Its judges exist: `battle-runtime-ready-ray-shield.mbt.qnt`, `battle-runtime-touch-ready-ray-shield.mbt.qnt` with its driver, and `packages/mcp/src/ready-ray-shield-public.test.ts`.

1. **Add the kernel** beside `ordered-hit.ts`, with matching, the order laws and `begin` only. Its implementation ID holds a digest of the kernel and the rule files. I expect no edit of the transaction, because it already pins, restores and refuses by that ID.
2. **`candidate-ray.ts`, `runCoreAttack`.** `defend` calls `before`, and `items` with `order` becomes `happened` with the damage as the battle's own work.
3. **`reaction-triggered-spells.ts`, `triggeredReactionSpellChoices`.** Split "does the trigger match" from "can it be paid" and from building the choice. On the selected route the kernel answers the first and the native function keeps the other two. Otherwise Shield is offered twice.
4. **`interrupt-execution.ts`, `interruptChoices`.** On the selected route it takes the kernel's offers for the published rules and the native ones for all others, still in one window. Cutting Words must not disappear. **This is the largest edit.** The function knows neither the route nor its implementation, and it is called again after every answer (`interrupt-lifecycle.ts:604`), so both callers have to pass the implementation down.
5. **`applyTriggeredArmorDefenseSpellActiveEffect`.** Take the bonus and its end from `begin` and not from `armorClassBonus` of the invocation. The casting itself, its cost and the window for Counterspell stay native.
6. **The Magic Missile flag.** Replace it as said above, or refuse a rule file with that word. Until this is done the slice does not carry all of Shield.

**Then Uncanny Dodge.** It can't be added as data alone today, because Runtime refuses any reduction on a readied spell in three places. These edits belong to the words "this attack" and "half damage" and not to the rule. Make them with the Shield slice and freeze the code before the rule file is added. Otherwise the measure "only data changed" counts them against the contract, or hides them.

7. **Drop the refusals on the selected route:** `readiedSpellReplayRejectsDamageReduction` (`interrupt-lifecycle.ts:288`), and in `candidate-ray.ts` those in `defend` and `prepareCoreAttack`. The native release keeps its own (`spells-resolve-release.ts:1331`).
8. **`candidate-ray.ts`, `damageRollAnswer`.** Halve before the target's own adjustments, with `damageAmountByTypeEntriesAfterScalarReduction` (`attack-damage-events.ts:183`), as weapon attacks do.
9. **`holds` for sight** gets its third answer from `reactionReductionSight`, and `reactionSightIssue` checks the facts that come with the choice.

**One expectation must be settled before step 7.** Runtime shows Shield and Uncanny Dodge in one window, and the kernel asks for them one after the other. There is one Reaction, so both lead to the same results. The questions that Quint and the public games compare are different. I would keep the one window: choosing Dodge there declines Shield.

## What ran?

| Check                                                            | Result                                                                                                                                                                                        | Where                                                             |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Scenes, critical cases, wrong answers, identity, boundary, types | 94 of 95 scenes, 411 questions. The 95th is Great Weapon Fighting                                                                                                                             | Server, `/srv/logs/1349-claude-rule-kernel-1-rules`               |
| A new process at every question                                  | 693 restarts go on exactly as before and refuse 7,384 answers to other questions of the same scene. Many of the restarts repeat one another, because the judge played each frozen scene twice | Server, `/srv/logs/1349-claude-rule-kernel-1-restarts`            |
| Controls                                                         | All 21 noticed by the scene named for them                                                                                                                                                    | Server, `/srv/logs/1349-claude-rule-kernel-1-controls`            |
| Orders of installation                                           | 23,868 orders of 94 scenes, with the same questions and results                                                                                                                               | Container, at `989b6de12b`. A slower server run was stopped by me |

The server runs are at `3a3759cb2c`. The later commits change how the orders are run and this page, not the kernel, the host or a scene. Orders, restarts and controls repeat known combinations and are no new interactions. New here are Shield with Uncanny Dodge on one defender, and that pair with Counterspell.

**Controls.** The four that the experiment had to have each failed the scene named for it.

| Broken                                                    | Failed                                            |
| --------------------------------------------------------- | ------------------------------------------------- |
| Shield is offered on a miss                               | `a-miss-offers-nothing`                           |
| The order is reversed                                     | `shield-declined-then-dodge`                      |
| Owed work is dropped with its source                      | `owed-share`                                      |
| A question is identified by its position                  | `shield-declined-then-dodge`, installed backwards |
| A later attack gets no values, as in the frozen interface | `shield-counts-in-a-later-native-attack`          |
| The published Shield gives 1 and not 5                    | `shield-counts-in-a-later-native-attack`          |
| The host shows only what is already saved                 | `shield-leaves-nothing-to-dodge`                  |

Four of the controls that remove one law were first not noticed where I had said. For two I had only named the wrong scene. One law, that a change begun for this attack holds for no other damage, was noticed by nothing until I wrote `a-dodge-halves-only-the-attack`. The fourth was the name of the event in a question, which is redundant.

**The kernel can't reach around the interface.** It imports two functions for names and `host.ts`. The host gives it 13 functions and no value, and frozen copies of the rules in force without their end. No file here names a rule.

## What does this not settle?

- **Whether Runtime can be such a host.** The scenes ran against a battle that knows every distance. `holds` is the operation to watch.
- **Whether the next rule is cheaper.** All rules here were written for the prototype. The slice with Uncanny Dodge measures it.
- **Two collectors in one window.** Published rules and native Reactions never met here, because the fake host has no native Reactions.
- **Size.** The kernel is larger than predicted. About a third of it carries saves, choices, new attacks, options and several creatures, which the first slice doesn't need.

**What would show that the kernel buys nothing.** The slice needs a change to `comesFirst`, to the names of questions or to `pay` for Uncanny Dodge, or an adapter has to know which rule it carries.

## Reproduce

```sh
docs/design/battle-execution/experiments/rule-contract/kernel/check.sh rules
```

The other parts are `orders`, `restarts` and `controls`. They are independent.
