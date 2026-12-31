# Ordinary Move through Spike Growth with a readied Ray

Frozen expectations for one mover using ordinary turn movement in #1349.
One non-hit damage event leads to an offered, selected Core Ray of Frost.
The accepted damage survives restore and refusal. The same Move then
finishes, and the mover can spend the remaining movement and end the turn.

## What the existing results establish

The reference at `eff41dd23581729086a0d0ad8331ab0d37415121` plays two ordinary
Moves through the same area. It restores and corrects an answer **before**
the first damage is accepted, then reaches 14 HP and 20 feet spent. Its
separate Rebuke case stops at 18 HP and 10 feet spent with a settled Move
and no `afterDamage` offer. See `spike-runtime-admission.test.ts:232–314,342–416`.
[Execution record][spike-record]

At frozen source `7580abf05dcc6e8de190211eaadd300697bcc291`, the ordinary
path receives the damage results from `resolveMovementEffectsAfterMovement`
and settles with state, snapshot and movement
(`movement-procedures.ts:1629–1748)). The open question is whether the
table can restore an offered Ray **after** Spike damage and finish the
interrupted Move with Ray's consequences. The earlier result already
identifies the missing offer. [Source comparison][counterexample]

## Rules and scene

- A level 3 Druid casts prepared Spike Growth with a level 2 slot and
  maintains Concentration. “When a creature moves into or within the area,
  it takes 2d4 Piercing damage for every 5 feet it travels.” The area is
  Difficult Terrain. “If a space is Difficult Terrain, every foot of
  movement in that space costs 1 extra foot.” The table saw the cast and
  can attest that each path travels 5 feet of actual distance wholly
  inside the same area. Each costs 10 feet of movement and deals 2d4.
  [Druid preparation][druid], [Spike Growth][spike], [spell slot][slot],
  [Difficult Terrain][terrain]
- A level 1 Wizard with Intelligence 16 uses Ready on their turn to hold
  Ray of Frost until they see the mover recoil from the thorns. “When the
  trigger occurs, you can either take your Reaction right after the
  trigger finishes or ignore the trigger.” Ready spends the Action and
  requires Concentration while holding the spell. Release spends the
  Wizard's Reaction. The cantrip costs no slot. [Ready][ready],
  [Reaction][reaction], [cantrip slots][cantrip]
- The mover is a separate level 3 Wizard with 22 HP, AC 13, Speed 30, no
  Concentration and no further damage response. Initiative is Druid,
  Ray Wizard, mover. The target is visible at 30 feet with no cover and
  no foe within 5 feet of the Ray Wizard. A normal d20 of 10 plus
  Intelligence (+3) and proficiency (+2) totals 15 and hits AC 13.
  “On a hit, it takes 1d8 Cold damage, and its Speed is reduced by 10 feet
  until the start of your next turn.” The mover deducts each part of a
  move from their Speed. “If the reaction interrupts another creature's
  turn, that creature can continue its turn right after the Reaction.”
  [Ray of Frost][ray], [Wizard spellcasting][wizard],
  [attack rolls][attack], [spell proficiency][proficiency],
  [ranged attacks in close combat][close-combat], [movement][movement],
  [continuing the turn][continue-turn], [Initiative order][initiative]

## Expected play

| Table input                                                                                                                                                                      | Expected result                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take the offered ordinary Move. Answer its path and terrain questions for 5 actual feet inside the area, then give the Spike dice as `[2, 2]`.                                   | The mover has 18 HP and 10 feet spent. The damage has source Druid, target mover, amount 4 and HP loss 4, with no `hit` field. The same Move stays pending while `afterDamage` offers the Wizard's Ready release.                                                                                                                                                       |
| Take the offered Ray with its procedure reference and choose the mover. Save at Ray's attack-roll question and restore with the same deployment dependencies.                    | The restored question belongs to that selected Ray under the same pending Move. The Spike damage and movement debit are still applied. The mover still owns the turn.                                                                                                                                                                                                   |
| Submit the current attack answer with an unavailable Seeking Spell option. Correct the refusal through the returned session, transaction and frontier with natural 10, total 15. | The refusal returns the same Ray question at 18 HP and 10 feet spent. The saved Core resolver accepts the correction and asks for 1d8 Cold.                                                                                                                                                                                                                             |
| Give 3 for the Cold die.                                                                                                                                                         | The mover has 15 HP, Speed 20 and 10 feet spent. The Wizard has spent one Reaction and the held Ray and its Concentration are gone. The Druid keeps Concentration and has spent one slot in total. The original Move completes with one result of 5 actual feet costing 10 feet. No old question is reopened.                                                           |
| Take a newly offered Move for another 5 actual feet inside the same Spike Growth. Give the new damage dice as `[2, 2]`, then take the offered End Turn.                          | The second path costs the remaining 10 feet of effective Speed, produces one new movement result and brings the mover to 11 HP and 20 feet spent before End Turn. There is no second Ray offer. The held spell and Reaction have already been spent. End Turn passes to the Druid next round. The mover is still at 11 HP and Ray's Speed reduction is still in effect. |

The first segment has already happened in the fiction when the Wizard sees
the injury. The pending work is completion of that admitted Move. Refusal
keeps the pending response, accepted damage, path and debit. A successful
reply closes the response and finishes the movement result once. The
mover then has Ray's damage and Speed reduction. The scene has one recipient and
leaves carry and competing responses for separate checks.

Tactical Shift with `moveFirst` also carries admitted movement through
the response. It owes Second Wind healing after the Ray, with the Bonus
Action and feature use already spent and regular turn movement untouched.
Ordinary Move owes completion of the movement result. Its turn movement
has already been debited. The scene has no heal, Bonus Action or feature
use. [Second Wind][second-wind], [Tactical Shift][shift],
[executed Tactical Shift comparison][tactical-public]

## Existing entrances for a future check

- Runtime discovers `runtimeCommand:move` and `runtimeCommand:endTurn`
  through `discoverBattleActs` and accepts the discovered subject and
  answers through `settleBattleRuntimeTransaction`. The old fixture
  supplies the path through the `movement` hole, the area-specific
  `areaDifficultTerrain` fact and the ensuing damage roll. See
  `spike-runtime-admission.test.ts:54–65,148–214` at `eff41dd235`.
- The existing Tactical Shift fixture at `7580abf05d` takes the offered
  `actionSpell` with `mode: { tag: "ready", trigger: "afterDamage" }`
  for the same visible thorns event
  (`tactical-shift-core-return.test.ts:197–206`). The interrupt code
  offers a held spell with the matching trigger
  (`interrupt-execution.ts:1149–1178`). Submit that offered
  `interruptDecision`. The deployment's `selectOfferedInterruptProcedure`
  uses the offered subject to select `resolveCoreReadiedSpell`
  (`battle-runtime-transaction.ts:3356–3379`,
  `lab1349-paid-owner/candidate-ray.ts:129–134`). A separate table
  report or stand-alone release starts from a different subject and
  would not exercise this pending Move.
- Use `retainBattleRuntimeContinuation(session, transaction)` and
  `restoreBattleRuntimeContinuation(retained, undefined, dependencies)`.
  After refusal, use its returned pair and the current
  `envelope.frontier.replaySubject` and hole. Verify the same selected
  dependency handles the corrected input after restoration without a new
  deployment selection. See `battle-runtime-transaction.ts:527,1998–2007,2827–2856`
  at `7580abf05d`.
- The public Tactical game uses `discover_battle_acts`, regular
  `resolve_battle_act` and `fill_battle_hole`, and ChatGPT offered calls
  and `provide_battle_input`. It uses `read_battle_state` after reopening
  the saved play and takes the actual offered End Turn. The deployment
  selects the Ray. See `damage-reaction-table.test-support.ts:262–329,493–495`
  and `tactical-shift-return-public.test.ts:221–296,458–512` at `7580abf05d`.
  [Public play record][tactical-public]

This source audit added zero tests and ran zero games. The restored ordinary
Move composition remains to be executed.

[spike-record]: https://github.com/dearlordylord/5e-quint/blob/34ed9f993ba2614020925b348cd92e61b8348415/docs/design/battle-execution/experiments/spike-runtime-admission/README.md
[counterexample]: same-source-existing-counterexample-7580.md
[tactical-public]: ../tactical-shift-return/public-mcp/README.md
[druid]: ../../../../../.references/srd-5.2.1/classes.md#L3501-L3505
[spike]: ../../../../../.references/srd-5.2.1/spells.md#L5136-L5147
[slot]: ../../../../../.references/srd-5.2.1/spells.md#L87
[terrain]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L725
[ready]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L1199-L1208
[reaction]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L1197
[cantrip]: ../../../../../.references/srd-5.2.1/spells.md#L95
[ray]: ../../../../../.references/srd-5.2.1/spells.md#L4501-L4512
[wizard]: ../../../../../.references/srd-5.2.1/classes.md#L10233
[attack]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L340
[proficiency]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L373-L375
[close-combat]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L1084
[movement]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L939-L955
[continue-turn]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L695-L697
[initiative]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L889-L897
[second-wind]: ../../../../../.references/srd-5.2.1/classes.md#L4794-L4798
[shift]: ../../../../../.references/srd-5.2.1/classes.md#L4830-L4832
