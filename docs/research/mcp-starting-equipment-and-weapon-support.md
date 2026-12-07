# MCP starting equipment and weapon support

[Historical investigation](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/docs/research/mcp-starting-equipment-and-weapon-support.md)
records the 2026-09-13 source and trial observations. It is not a current support
report or a new rules or architecture contract.

[Creation equipment](../../packages/character-creation-runtime/src/character-build-equipment.ts),
[loadout operations](../../packages/mcp/src/character-session-operation-tool-input.ts),
and [Battle weapon admission](../../packages/battle-runtime/src/procedure-admission/weapon-definition.ts)
own their executable contracts.

## Acceptance requiring qualification

A bounded follow-up should extend the existing acceptance owners across bundle,
mixed-gold, and all-gold branches, checking inventory through loadout, sheet,
battle attack, and resolution, plus selected mastery admission and a
representative packed stdio journey.

[Nick #502](https://github.com/dearlordylord/5e-quint/issues/502) and
[Vex #503](https://github.com/dearlordylord/5e-quint/issues/503) retain public MCP
journey acceptance dependent on usable equipment/loadout and handoff paths
coordinated with [#465](https://github.com/dearlordylord/5e-quint/issues/465),
[#466](https://github.com/dearlordylord/5e-quint/issues/466), and
[#472](https://github.com/dearlordylord/5e-quint/issues/472).
Local runtime support does not discharge that vertical requirement.
[Starting-gold follow-up #501](https://github.com/dearlordylord/5e-quint/issues/501)
owns that observed boundary's requirements.

The requested outcome remains a build/test failure when an advertised journey
requires an unimplemented mechanic. A universal traversal or generated journey
runner is not established by this research.
