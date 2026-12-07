# @dnd/character-battle-runtime

Composition package for Character Sheet and battle-runtime integration.

This package owns Character Sheet to battle creature initialization and battle
handoff settlement back onto an existing Character Sheet.

Character Sheet inputs to this package are stored sheet state: mutable play
state and selected identities. Battle initialization and settlement may observe
capacity-rich snapshots, but Hit Point Maximum, Hit Dice capacity, ordinary
Spell Slot capacity, Pact Slot level/count, and class-feature resource capacity
must be derived from Character Build and Unit facts or checked against those
projections before any sheet state is written.

[Roster composition](src/battle-roster-composition.ts) ·
[Character initialization](src/character-sheet-battle-init.ts) ·
[Build projections](src/battle-character-build-projection.ts) ·
[Settlement](src/index.ts) ·
[Source-free construction exports](src/source-free-construction.ts)

Runtime encounter state such as combatant ids, initiative, turns, reactions,
active effects, and battle-local resources is not written to `CharacterBuild`;
settlement preserves the durable build output and writes only Character Sheet
play-state fields.

MCP and app code should call this package instead of owning parallel
Character Sheet/battle projection logic.

Rules-kernel coverage for battle/sheet composition semantics is tracked in
`plans/rules-kernel-coverage/`. New handoff or battle-initialization reducer
behavior should add or extend a semantic obligation and connect QNT ownership to
production TS through MBT or deterministic QNT replay.
