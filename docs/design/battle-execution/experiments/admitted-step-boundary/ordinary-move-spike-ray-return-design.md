# What remains of Move after Spike Growth opens a Reaction?

The mover has already traveled through the thorns when the readied Ray is
offered. The ordinary Move owes the result of that admitted movement. It can
retain a completed movement outcome alongside the damage sequence's existing
object outcomes. Tactical Shift still owns any Second Wind healing that is due
after its move. This is a proposed Runtime shape for the
[frozen ordinary Move scene](ordinary-move-spike-ray-expectations.md).

The source comparison uses Runtime at
`1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82`. The separate documentation
checkout, based on `e14ef2d35103e110ae7d813cfc61cd1e88385183`, has identical
`packages/battle-runtime/src` and `packages/mcp/src` trees. The earlier
executable counterexample comes from the Spike Growth admission experiment.
[Existing counterexample](same-source-existing-counterexample-7580.md)

## What each procedure owns today

| Procedure                 | State or work at the pause                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ordinary Move             | `resolveMovementEffectsAfterMovement` applies movement, consumes the area damage and lifecycle answers, and returns the new state and `damageResults`. `settledMoveResult` rejects unrelated fills and derives the final outcome from the before/after states. It returns that outcome and settles without using the damage results. [Movement settlement][movement]                                                                                                                 |
| Runtime's damage response | An `afterDamageSequence` keeps the original subject, remaining damage events and object damage, ignition and drop results. Each Reaction can update the same battle. When the sequence is empty it settles its caller or finishes the caller's explicit remaining work. [Sequence][sequence], [retention][retain], [resume][resume]                                                                                                                                                  |
| Tactical Shift            | The self-healing feature pays the Bonus Action and feature use before opening the damage response. Its `bonusActionHealingMovement` completion keeps the movement and the original healing roll only when healing is still due. The finisher checks the live original feature and applies any remaining heal to the post-Reaction state. A saved frame with a different owner is refused. [Feature entry][tactical], [healing owner and finisher][heal], [restore check][validation] |
| Core Ray                  | The selected spell resolves the offered target and hit, asks for its own damage, and returns to Runtime. Runtime's selected route remains tied to the active Reaction checkpoint. The Ray can change the mover's HP and Speed without taking ownership of the Move or its answers. [Core Ray][ray], [selected route binding][route]                                                                                                                                                  |

Two existing movement continuations run on the earlier side of the boundary.
`movement` can apply an admitted path after an Opportunity Attack.
`movementThenAfterDamageSequence` applies movement first and then opens
damage Reactions. Its forced-movement caller has yet to move when it saves
that continuation. An ordinary Move that already spent movement and applied
Spike damage needs to return its outcome from the later side of the boundary.
[Earlier movement continuations][earlier], [forced movement caller][forced]

## Smallest proposed result to retain

Add an optional nonempty list of existing `BattleMovementOutcome` values
to the ordinary damage sequence. The only new producer in this experiment
is the original `runtimeCommand:move`. It supplies exactly one outcome,
already normalized by the same settlement that handles an uninterrupted
Move. Keep the original Move subject on the sequence. Runtime checkpoints
already hold the moved, damaged state and the selected Reaction. The
additional data is the result to give back when the Move settles.
[Existing resolved movement outcome][outcome], [Runtime continuation contract][adr]

1. At ordinary Move settlement, validate the movement's remaining fills
   first. When the movement has a settled result and exactly one sourced,
   positive damage result, pass that damage and the movement outcome to
   the existing damage-response sequence. Preserve `sourceId`, `targetId`,
   `amount` and `hpLoss` from the damage application. The fixture's Spike
   damage carries no hit. Pass the admitted state to Runtime's ordinary
   Reaction discovery. If nobody can respond, the sequence resolves
   immediately with the same move output. [Damage application and result][movement]
2. Carry the outcome across each retained and reopened sequence. Publish
   its movement once with the terminal resolved result and build the
   snapshot from the current post-Reaction state. Leave admission,
   target answers, Reaction spends, refusal and route restoration with
   their existing Runtime owners. Validate the new saved payload as an
   output of the retained ordinary Move, including the matching mover.
   For this experiment keep it separate from spell replay and explicit
   healing completion. The retained outcome grants no authority to
   apply the movement a second time. [Sequence terminal][sequence],
   [retention][retain], [resume][resume], [retained validation][validation]
3. Scope publication to the Move's own result. The current reaction
   lifecycle appends child object outcomes, which is a precedent for
   retaining results, with its own merge contract. A response that also moves a creature needs its own aggregation and
   ordering check. The Core Ray in the frozen scene returns spell effects
   only. [Object-outcome accumulation][objects]

An owner-specific `finishMove` variant could encode the same one outcome
with a command-specific dispatch branch. That branch would only release
an already computed result. The existing explicit healing completion earns
its extra branch because it performs still-owed healing. A generic list of
already completed outcomes cannot express the difference between healing
before and after a Reaction. In the Tactical Shift `moveFirst` scene,
removing the healing completion would strand the Second Wind heal even if
the movement output survived. Conversely, the healing owner check requires
a matching self-healing feature and a movement that does not spend turn
movement. The ordinary Wizard Move satisfies neither condition.
[Healing owner and finisher][heal]

## A check that distinguishes return from replay

Use the frozen single-recipient scene. The first path and its `[2, 2]`
Spike dice leave the mover at 18 HP and 10 feet spent. At the selected Ray's
attack roll, restore and refuse the unavailable Seeking Spell response,
then submit the corrected roll through the returned question. Taking 3
Cold damage leaves 15 HP, Speed 20 and still 10 feet spent. The original
Move now publishes exactly one outcome. A second ordinary Move costs the
remaining 10 feet and the second Spike roll leaves 11 HP. End Turn passes
to the Druid. [Expected play](ordinary-move-spike-ray-expectations.md#expected-play)

A return that drops the movement outcome can still show the correct HP,
Speed and turn debit. Make the first accepted return assert exactly one
normalized movement result with cost 10 and retain the 5-foot distance
inside the area from the admitted observation. Compare with the later
Move's separate result. Reapplying that first path would consume the
remaining 10 feet or reopen its Spike dice, so the second Move or the
expected question sequence would fail. A control that removes just the
deferred outcome should fail the result assertion even if HP and movement
spent still match. No path length or position needs to be inferred by
Core. [Runtime resolved result][runtime-result], [Spatial ownership][spatial]

## Scope of the proposal

Keep the ordinary Move as the only new producer. The post-movement helper
also serves feature activation and other callers with their own budgets
and pending work. Carry, interruptions before the path happens, multiple
damage recipients, held movement, forced movement and responses that move a
creature require separate checks. In particular, a list of applied damage
results supplies no rule for when several recipients' responses happen.
[Shared helper call][activation], [Existing single-application guard][tactical]

Verify the exact movement outcome at Runtime. The existing MCP projection
publishes placement for a carried creature and has no standalone outcome
for this uncarried Move. A public game can check the movement question,
damage, remaining movement and End Turn through its existing tools.
Persistence will need the derived MCP continuation codec to represent
any new retained field. The proposal rests on source inspection. Runtime,
model and MCP verification remain open for this ordinary Move scene. [MCP projection][mcp],
[Migration conditions][migration]

[movement]: ../../../../../packages/battle-runtime/src/battle-reducer/movement-procedures.ts#L1474
[sequence]: ../../../../../packages/battle-runtime/src/battle-reducer/interrupt-execution.ts#L481
[retain]: ../../../../../packages/battle-runtime/src/battle-reducer/interrupt-execution.ts#L583
[resume]: ../../../../../packages/battle-runtime/src/battle-reducer/interrupt-continuation.ts#L135
[tactical]: ../../../../../packages/battle-runtime/src/battle-reducer/unit-features.ts#L3820
[heal]: https://github.com/dearlordylord/5e-quint/blob/1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82/packages/battle-runtime/src/battle-reducer/self-bonus-action-healing.ts#L51
[validation]: ../../../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L1874
[ray]: https://github.com/dearlordylord/5e-quint/blob/1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82/packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts#L151
[route]: ../../../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L3822
[earlier]: ../../../../../packages/battle-runtime/src/battle-reducer/interrupt-continuation.ts#L227
[forced]: ../../../../../packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts#L2819
[outcome]: ../../../../../packages/battle-runtime/src/battle-state-execution.ts#L3302
[adr]: ../../../../adr/0009-battle-continuation-checkpoints-and-frontiers.md
[objects]: ../../../../../packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts#L1194
[runtime-result]: ../../../../../packages/battle-runtime/src/battle-session-execution.ts#L144
[spatial]: ../../../../../ARCHITECTURE.md#spatial-modeling-frontier
[activation]: ../../../../../packages/battle-runtime/src/battle-reducer/ongoing-feature-activation-movement.ts#L259
[mcp]: ../../../../../packages/mcp/src/battle-tool-payloads.ts#L299
[migration]: ../../migration.md#how-two-implementations-can-coexist
