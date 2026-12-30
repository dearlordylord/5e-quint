# Should the regular MCP tools ask for proof of the state an act is meant for?

Parked on 30 December 2026. Nothing is built. The branch adds only this page to
`claude/1349-answer-identity`, and nothing depends on it. The project owner decides,
because the change breaks every host of the regular tools that doesn't follow it.

**The problem.** A question is shown under an id that names its asking, so a
repeated answer is refused
([question instance](../../../packages/mcp/src/battle-question-instance.ts)). An act
that asks nothing has no such id. On the regular tools `resolve_battle_act` sends only
the subject and `end_turn` only the `actorId`. A retry of End Turn that arrives at once
is refused, because the actor has changed. One that arrives at that creature's next
turn ends that turn.

**What ChatGPT has.** Every act has an `actKey`, a hash of the Play Session, the act
number and the shown battle
([battle-act-selection.ts](../../../packages/mcp/src/chatgpt/battle-act-selection.ts)).
A key from an earlier state is refused.

**Proposal.** The regular tools show the same key on each act, and
`resolve_battle_act` and `end_turn` require it.

- One owner: `battle-act-selection.ts` moves from `chatgpt/` to `src/`.
- `envelopeAsShown` in `battle-tool-payloads.ts` puts the key on each act. The act's
  schema in `battle-snapshot-presentation.ts` gets an optional `actKey`, as it has
  `otherActorIds`.
- The key proves the state, not the act. The table edits some subjects, such as the
  `memberIds` of an aura report, so the subject still comes along.
- The Play Session's id must be reachable from the root, because
  `battle-act-ready-calls.test.ts` expects a key of another session to be refused.
- A refusal says that nothing was done. Every refusal already carries the battle, and
  so the current keys.
- 61 files under `packages/mcp` and `scripts` name the two tools, 172 times. Change
  them through their helpers. A test of the raw contract gets the key explicitly.

**What a finished act leaves unchanged.** In four battles every offered act that asks
nothing was taken up to three times. Dash, Disengage, Dodge, Drop Prone, Action
Surge, Divine Sense, readied spells and End Turn all changed the key. Only Report Aura
Members with the members of the last report kept it, and that repeat changes nothing.

But a key can come back. A report of one member and then a report of none gave the
key from before both, so a late repeat of the first report would be taken. A number of
finished acts in the hash would close that. A saved game has none: the act number
counts only acts that took an answer, and the count of saved commands also grows when
somebody rolls dice. It would have to be stored.

**Next step.** The owner decides whether hosts must send the key, and whether to
store the number of finished acts. Then play a late End Turn, and Dash and Drop Prone
sent twice, on both surfaces, live and after reopening, before writing any code.
