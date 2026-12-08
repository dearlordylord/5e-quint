# @dnd/battle-runtime

[Public API](src/index.ts) · [Consumer protocol](src/consumer-protocol.ts) · [Protocol codecs](src/protocol-codecs.ts)

## Runtime protocol

[Session resolver and frontier types](src/battle-session-execution.ts) · [Frontier tests](src/battle-mechanical-frontier.test.ts)

## Weapon slot implementation restrictions

[Hand custody tests](src/held-weapon-pickup-hand-custody.test.ts) · [Off-hand procedure](src/battle-reducer/attack-offhand.ts)

## Quint, MBT, and RAW parity

[Obligation registry](../../plans/rules-kernel-coverage/matrix.json) · [Witness closure check](../../scripts/check-mbt-driver-closure.cjs)

Composition owns spell components, equipment access, focus/pouch substitution,
hand legality, and consumed-component inventory. Battle owns admitted effects
and slot expenditure. Unsupported content must fail admission precisely before execution. Battle termination is a
Table Decision, including when no Acts are offered.
