# @dnd/battle-runtime

[Public API](src/index.ts) · [Consumer protocol](src/consumer-protocol.ts) · [Protocol codecs](src/protocol-codecs.ts)

## Runtime protocol

[Session resolver and frontier types](src/battle-session-execution.ts) · [Frontier tests](src/battle-mechanical-frontier.test.ts)

Use the resolver's checkpoint and pending frontier together. The frontier
identifies selected work and its next input; the checkpoint includes any
committed Reaction effects. A stale or rejected fill can return a correlated
request for recovery. A visible snapshot alone does not identify the continuation.

Two attacks of one turn ask with the same hole ids, so a hole id does not say
which question an answer is for. The transaction token does. A host that keeps an
answer, retries it or takes it from another process must submit it with the
session and token that asked, not with the ones it holds now: with the current
token, the answer to the first attack's roll is taken for the second one's. The
Runtime cannot see the mistake
([test](src/transaction-token-names-question.test.ts)). The MCP tools hold the
token themselves, so they show each question under an id that names its asking
([question instance](../mcp/src/battle-question-instance.ts)).

A host may send several answers together as long as each question was shown or
follows at once. If a Reaction window or the act's end comes first, the whole
submission is refused, because the answer could stand for a question that the
table never saw ([test](src/answer-behind-reaction-window.test.ts)).

One [spell declaration](src/battle-reducer/spell-procedure-profiles/registry.ts)
supplies admission and execution views. Deriving them from one declaration
replaces wiring that agreed only on repeated procedure strings.
[Admission](src/battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts) projects typed mechanics once so
execution can use admitted facts without reparsing authored records.

## Weapon slot implementation restrictions

[Hand custody tests](src/held-weapon-pickup-hand-custody.test.ts) · [Off-hand procedure](src/battle-reducer/attack-offhand.ts)

## Quint, MBT, and RAW parity

[Obligation registry](../../plans/rules-kernel-coverage/matrix.json) · [Witness closure check](../../scripts/check-mbt-driver-closure.cjs)

Composition owns spell components, equipment access, focus/pouch substitution,
hand legality, and consumed-component inventory. Battle owns admitted effects
and slot expenditure. Unsupported content must fail admission precisely before execution. Battle termination is a
Table Decision, including when no Acts are offered.

### Commanding a dominated creature's Reaction

The table decides whether a Reaction follows the controller's command or the
creature acts on its own, and confirms that the telepathic link reaches it on
the same plane. An interrupt decision hole lists `reactionCommands` with the
responder, controller, and active source identifiers. For a commanded Reaction,
copy its `controllerId` and `sourceProcedureRef` into the resolve decision's
`reactionCommand`. Battle validates that active relationship and the
controller's ability to take a Reaction, then spends both Reactions when the
choice is accepted. Completing the active procedure does not charge them again.
Omit `reactionCommand` for an autonomous Reaction; this spends only the creature's
Reaction. Declining a response spends neither. Commands, tactics, and plane
geometry remain table observations rather than inferred engine behavior.
