---
status: accepted
---

# Pending procedures derive from canonical execution requests

Pending procedure metadata comes from the typed request where execution needs
input. The replay root and accepted fills stay distinct from the active
procedure. Different procedures can ask for the same Hole, so its input shape
cannot determine timing or actor ownership. A separate presentation classifier
would duplicate that interpretation and could drift.

Ordinary turn-boundary requests are ephemeral and replay from the last
checkpoint. Persisting a second cursor would duplicate occurrence ordering and
duration ownership and commit ordinary progress early. A runtime-owned interrupt
retains the canonical sequence and the ending actor when there is one; the
Battle-opening turn start has no ending actor. Its active request owns the
presented frontier until it closes, then resumed execution derives the pending
occurrence from the retained sequence.

[Execution requests](../../packages/battle-runtime/src/battle-state-execution.ts),
[pending procedures](../../packages/battle-runtime/src/battle-pending-procedure.ts),
and [frontier projection](../../packages/battle-runtime/src/battle-mechanical-frontier.ts)
own the current types and behavior.
