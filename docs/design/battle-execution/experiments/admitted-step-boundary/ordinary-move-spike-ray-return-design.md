# What remains of Move after Spike Growth opens a Reaction?

The mover has already traveled through the thorns when the readied Ray is
offered. The ordinary Move owes the result of that admitted movement. It can
retain a completed movement outcome alongside the damage sequence's existing
object outcomes. Tactical Shift still owns any Second Wind healing that is due
after its move. This is a proposed Runtime shape for the
[frozen ordinary Move scene](ordinary-move-spike-ray-expectations.md).

The implementation boundary is frozen against Runtime at
`eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`. The movement-admission
changes since `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82` leave the
settlement gap intact. The earlier executable counterexample comes from
the Spike Growth admission experiment. [Existing counterexample](same-source-existing-counterexample-7580.md)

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

Retain a nonempty list of existing `BattleMovementOutcome` values in
the reaction checkpoint's existing outcome accumulator. Ordinary
`runtimeCommand:move` is the only new initial producer. It supplies one
result from the same settlement that handles an uninterrupted Move.
The damage sequence still identifies the original subject.
[Existing resolved movement outcome][outcome], [Runtime continuation contract][adr]

1. After validating the remaining fills, start the existing damage
   sequence from the moved state for a native Move with one sourced,
   positive damage application to the mover. Preserve the damage amount
   and HP loss separately, along with the absent hit in the Spike case.
   If nobody can respond, Move returns its usual result immediately.
   [Damage application and result][movement]
2. The existing outcome accumulator appends completed child movements in
   order, including when a separately reported Ready closes over the
   inactive parent damage window. A closed child contributes its result
   once, and that result is held until the parent settles. Use the
   current post-Reaction state for the final snapshot. A saved original
   Move can validate its first outcome against its subject and the debit
   already in state. A later outcome identifies its own mover and can
   describe off-turn movement. Validation does not recompute terrain,
   reach or cost on the post-Reaction world. [Child lifecycle][objects]
3. Tactical Shift continues through its own healing completion. It
   supplies its movement there once. Generic collection adds only
   movements already completed and reported by a distinct child.
   Route authority, target answers, reaction spends, refusal and
   restoration stay with the existing Runtime owners.
   [Healing owner and finisher][heal], [selected route binding][route]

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

In the [frozen ordinary Move scene](ordinary-move-spike-ray-expectations.md#expected-play),
restore at the selected Ray attack roll and refuse the unavailable
Seeking Spell response. Correct through the returned question. Spike
first leaves 18 HP and 10 feet spent, and taking 3 Cold leaves 15 HP,
Speed 20 and still 10 feet spent. Assert one normalized movement result
with a 10-foot charge and its admitted 5-foot area fact. A separately
offered Move spends the other 10 feet and leaves 11 HP. End Turn
passes to the Druid.

In the [frozen child control](ordinary-move-ready-child-expectations.md),
report B's Ready trigger before choosing the Ray. Take B's offered
movement, answer the clear 5-foot route and decline C's offered
Opportunity Attack. The original Ray offer returns. Taking the Ray
and finishing the outer Move must produce exactly two movements,
Fighter then B, with costs 10 and 5 and turn-spend flags true and
false. Assert B's spend, no extra damage or Fighter debit, the second
Fighter Move and End Turn. The existing unwind witness shows the
report-to-OA route under another pending interrupt. This control
exercises it during Spike's damage response.

For the negative control, drop only the movements contributed by the
reported child at the inactive parent boundary. The direct Ray path
still passes. The child path should reach the same HP and movement
costs, then fail the result assertion because B's result disappeared.
Reapplying the first path instead would consume the remaining 10 feet
or reopen its Spike dice. Neither check requires Core to interpret
movement or replay. [Runtime resolved result][runtime-result],
[Spatial ownership][spatial]

## Scope of the proposal

Keep ordinary Move as the only new initial producer. Existing callers
retain their own movement and completion behavior. The two checks cover
one sourced damage application and one child movement admitted before
Ray selection. Carry, several damage recipients, further depths,
and other movement callers have separate timing and ownership questions.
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
[heal]: ../../../../../packages/battle-runtime/src/battle-reducer/self-bonus-action-healing.ts#L51
[validation]: ../../../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L1874
[ray]: ../../../../../packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts#L151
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
