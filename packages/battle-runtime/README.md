# @dnd/battle-runtime

[Public API](src/index.ts) · [Consumer protocol](src/consumer-protocol.ts) · [Protocol codecs](src/protocol-codecs.ts)

## Runtime protocol

[Session resolver and frontier types](src/battle-session-execution.ts) · [Frontier tests](src/battle-mechanical-frontier.test.ts)

## Weapon slot implementation restrictions

[Hand custody tests](src/held-weapon-pickup-hand-custody.test.ts) · [Off-hand procedure](src/battle-reducer/attack-offhand.ts)

## Quint, MBT, and RAW parity

[Obligation registry](../../plans/rules-kernel-coverage/matrix.json) · [Witness closure check](../../scripts/check-mbt-driver-closure.cjs)

MBT witnesses must call production entrypoints without duplicating reducer logic.
Expected Quint state must be independent of TypeScript results. Declare fixture
bounds and compare narrow mechanical projections rather than full state or
authored records. Cite local SRD passages; record ambiguous modeling choices in
[ASSUMPTIONS.md](../../ASSUMPTIONS.md).

Composition owns spell components, equipment access, focus/pouch substitution,
hand legality, and consumed-component inventory. Battle owns admitted effects
and slot expenditure. Store only non-derivable durable battle facts; unsupported
content must fail admission precisely before execution. Battle termination is a
Table Decision, including when no Acts are offered.
