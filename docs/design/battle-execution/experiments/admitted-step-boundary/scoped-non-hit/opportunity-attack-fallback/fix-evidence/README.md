# Does a selected Move now keep its implementation?

**Yes, on the layers run below.** A Move that begins with a selected implementation gives it every Spike damage, or the step is refused. It never uses the native writer instead. This holds after an Opportunity Attack that is declined, misses, or hits, and after every restore. The setting stays default-off research. Without a deployment play is unchanged.

The [counterexample](../README.md) now ends as it should. The Ogre declines, the callee refuses the 2 + 2 of the spikes, and the mover stays at 22 HP with 0 feet spent. Before the fix it stood at 18 HP with the Ray offered.

## What changed

| Problem                                                                          | Now                                                                                                                                                           |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An optional callee was forgotten where the Move went on after a Reaction         | Every step that can apply Move damage takes a required route. An omission does not compile                                                                    |
| A Move that the callee cannot take ran natively under a retained name            | The path is refused as it is given, before the Ogre is asked and before any cost. The movement question stays open                                            |
| A callee could report success without the damage, or alter what the host gave it | The callee gets a copy of the state and a stand-in for the result. The host keeps its own and accepts only an answer that it made from damage that it applied |
| The name could stand in the wrong place of a save                                | Only the operation that began a Move can name an implementation. Any other place is refused before a replay                                                   |

The save still holds one name, on the root operation. No name went into an interrupted procedure or a resolution phase, so the decision's second falsifier did not occur. The saved format did not change.

## Which call was at fault?

The counterexample named two calls that lost the callee. **Only one of them could deal damage.**

```text
Reaction ends    -> resumeMovementContinuation             no answers yet: only asks for the 2d4
2d4 is answered  -> resolveSubjectMechanicalContinuation   applies the damage
```

Making the first one native changes no result: all tests stay green ([a1](mutations/a1-resumed-continuation-routes-natively.patch)). Making the second one native turns the matrix red ([a2](mutations/a2-answered-continuation-routes-natively.patch)). The route is required in both, because the first is safe only while it carries no answers.

## Which Moves are refused under a selection?

One rule, in the Move itself: more than one damage, or one damage while the mover carries or drags a creature. A path that deals no damage is always taken, also with a creature carried or dragged.

- **Carried, but only the mover is hurt.** This is refused too. The native Runtime opens no damage response for such a Move, and a save of one is refused. Accepting it would let play begin that cannot be reopened.
- **Dragged.** By [Spike Growth](../../../../../../../../.references/srd-5.2.1/spells.md#L5145), "When a creature moves into or within the area, it takes 2d4 Piercing damage for every 5 feet it travels." The native Runtime asks for no damage of a dragged creature. That gap is older than this work and stays open.
- **Two castings on one ground.** The Runtime keeps no positions. It refuses a path that counts the same 5 feet in both areas, and then takes the table's word for one of them. It does not choose the later casting. The expectation for row 7B holds when the table names the later one.

**The experiment from the decision.** The [counting deployment](counting-deployment.patch) was given to 109 existing Runtime test files, 2677 tests. 23 tests reached the callee. Two were refused, both for a carried creature that owes its own damage:

- `battle-runtime-monk-focus-carried-spike-growth.test.ts`: the carrier and the carried creature each roll.
- `battle-runtime-spell-damage-roll-ability-modifier-areas.test.ts`: the carrier's roll, then the carried creature's.

Step of the Wind with a passenger is lawful play, so a deployment for a whole game would make it unavailable there. None of the old tests drags a creature through a hazard or crosses two of them. Two other tests failed. One compares a save that now holds the name. One push-mastery case fails on `5155aac409` as well, without any deployment.

## How do the tests show it?

[The matrix](../../../../../../../../packages/battle-runtime/src/move-route-matrix.test.ts) plays rows 1 to 9 of the [expectations](../independent-expectations.md) directly and restored at every pause. At each pause it also tries to open the save without the implementation. The first version had [41 failures](red-before-0c9c328623.txt) before the fix. An outside review then found that a refused path lost the open Move and that a callee could alter the damage in place. Its points became [23 further failures](red-after-first-review-0f0bae3050.txt) before the repair. A second review asked for the check on the name's place, the recovery after a refusal, and the test of the source.

| Protection removed                                                                                         | Result                                                                                               |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| The answered continuation routes natively ([a2](mutations/a2-answered-continuation-routes-natively.patch)) | 43 red: after any Opportunity Attack the callee is not asked, or the native writer answers a refusal |
| The first continuation routes natively ([a1](mutations/a1-resumed-continuation-routes-natively.patch))     | **All green**, as explained above                                                                    |
| A resumed transaction layer routes natively ([a3](mutations/a3-resumed-layer-routes-natively.patch))       | 1 red, only the test of the source. No scene reaches a difference in play                            |
| Any reported result is accepted ([b1](mutations/b1-foreign-result-accepted.patch))                         | 7 red                                                                                                |
| Altered damage may be finished ([b2](mutations/b2-altered-damage-finished.patch))                          | 3 red                                                                                                |
| The callee gets the host's own state ([b3](mutations/b3-callee-shares-the-state.patch))                    | 1 red                                                                                                |
| An uncovered path runs natively ([c](mutations/c-uncovered-path-runs-natively.patch))                      | 14 red                                                                                               |
| The save does not hold the name ([d](mutations/d-root-pin-not-saved.patch))                                | 103 red                                                                                              |
| Coverage is not asked ([e](mutations/e-coverage-not-asked.patch))                                          | 14 red                                                                                               |
| The transaction uses an entry that chooses native ([f](mutations/f-transaction-uses-a-native-entry.patch)) | 1 red                                                                                                |
| A misplaced name is replayed ([g](mutations/g-misplaced-name-replayed.patch))                              | 3 red. Without this check such a save opened                                                         |

The transaction is the only holder of a Move that names an implementation. Older entries choose native by themselves, for callers without a transaction. [A test](../../../../../../../../packages/battle-runtime/src/move-route-imports.test.ts) fails if the transaction names one of them.

The names of the red tests are in [the results](mutations/results.txt). 152 tests ran for each row.

**Runs, all on `36279e3197`:**

| Check                                                                | Result                        | Where                                        |
| -------------------------------------------------------------------- | ----------------------------- | -------------------------------------------- |
| Runtime: the 30 earlier files and 7 more, with the matrix            | 736 tests pass                | container, 8 groups                          |
| Types of battle-runtime and mcp                                      | pass                          | container; battle-runtime also on the server |
| Public MCP: 18 games of `ff462747aa`, 14 earlier ones, both surfaces | 32 pass                       | `1349-claude-move-route-ind-mcp-z`           |
| Complexity, circular imports, test-table facts, authored-ID dispatch | pass                          | `1349-claude-move-route-static-z`            |
| Counting deployment                                                  | [result](counting-result.txt) | `1349-claude-move-route-counting-z`          |

Quint ran on `8d1cd94c0c`, which adds only this record. The six walks of `e4a3b089ee` and the older scoped Move pass (`1349-claude-move-route-ind-mbt-z`). The coverage model passes 13 of 18 (`1349-claude-move-route-ind-mbt3-z`); [the other five](#what-is-not-shown) are older faults of native play.

The import-ownership check fails, and it fails in the same way on `5155aac409`. The authored-ID certificate and the complexity baseline changed: nine rows for the word "command" follow the functions that hold it, and three complexity numbers went down.

## What is not shown

- No later Core step that must pause inside one damage application. The callee is synchronous.
- Nothing stops code inside the package from forging a route with `Object.assign`. That takes intent. The fault here was an omission.
- Expectation rows for a Ready trigger that names only the spikes: the Runtime's trigger is any damage.
- The movement of a Reaction inside the Move keeps its native damage. It is not the Move's.
- Quint for native play of the uncovered shapes. The coverage model `fead4cf8ef` passes its 11 walks with a selection and two native ones. Five native walks are red, on `5155aac409` too: natively the Runtime asks all rolls of a Move before any response, and asks none for a dragged creature.
