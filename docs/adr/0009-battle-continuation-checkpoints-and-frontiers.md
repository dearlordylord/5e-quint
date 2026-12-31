---
status: accepted
---

# Battle continuation separates replay from interrupt checkpoints

Ordinary continuation replays a typed Battle subject and its accepted fills from
the preceding durable checkpoint. An open or rejected ordinary procedure leaves
that checkpoint available for retry. Battle Runtime owns interrupt checkpoints,
including committed Reaction spends and the exact outer continuation. Opening a
window does not itself imply that a Reaction has been spent.

Replaying every interrupt from a caller-owned prefix was rejected because it
externalized sequencing and Reaction-spend ownership. Runtime-owned interrupt
frames preserve those responsibilities and support interactive session recovery.
The checkpoint snapshot, continuation frontier, and presentation remain separate
projections.

The Cleanroom Opaque Oracle runs this protocol inside a fresh call-local
evaluation. Its stateless wire contract does not require an interactive Battle
to abandon durable interrupt checkpoints. Making the product protocol follow
that wire contract was rejected because conformance evaluation does not own
product state.

## Evidence about the checkpoint

Compare [Whispers with and without the original damage event](../design/battle-execution/README.md#when-are-two-battle-states-the-same).
Both runs leave 18 HP and two spent Reactions. Only one lets the Wizard
release a held spell. The opportunity to respond is a fact of play even
when Runtime derives it. [ADR 0010](0010-battle-pending-procedures-derive-from-execution-requests.md)
explains which request supplies that choice.

[Two readied Rays](../design/battle-execution/recovery.md#what-did-two-rays-prove-about-replay)
resumed across processes with native interrupt frames. Both responses
were declined. That result leaves the [proposed replacement](0011-battle-procedures-and-recovery.md)
and the cost of reconstructing an accepted nested response open.

This decision supersedes [ADR 0006](0006-battle-runtime-holes-do-not-expose-partial-state.md).
The [Battle protocol](../../packages/battle-runtime/README.md) owns current API details.
