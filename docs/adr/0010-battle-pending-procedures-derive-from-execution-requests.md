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

## What can go wrong if the question looks the same?

In the [Spike Growth trial](../design/battle-execution/migration.md#why-did-whispers-reject-the-spike-growth-roll),
Whispers and movement both asked for a Concentration save with the same
Hole ID. The first save had finished. The second belonged to damage from
the spikes. A display cursor could reproduce the prompt without proving
which answers the child had consumed.

The [Brutal Strike retry](../design/battle-execution/recovery.md#why-did-the-order-question-come-back)
also exposed a stale prompt after Runtime retained an order. Check the
first question on the returned transaction before a client retries.
Whether a rejected batch retains a valid prefix remains a separate policy
question. This decision identifies the source of the prompt.

[Execution requests](../../packages/battle-runtime/src/battle-state-execution.ts),
[pending procedures](../../packages/battle-runtime/src/battle-pending-procedure.ts),
and [frontier projection](../../packages/battle-runtime/src/battle-mechanical-frontier.ts)
own the current types and behavior.
