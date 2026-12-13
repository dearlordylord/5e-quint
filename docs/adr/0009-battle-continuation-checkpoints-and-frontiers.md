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

This decision supersedes [ADR 0006](0006-battle-runtime-holes-do-not-expose-partial-state.md).
The [Battle protocol](../../packages/battle-runtime/README.md) owns current API details.
