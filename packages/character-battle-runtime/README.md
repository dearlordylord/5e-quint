# @dnd/character-battle-runtime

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
active effects, and battle-local resources is not written to `CharacterBuild`.

[Rules-kernel coverage](../../plans/rules-kernel-coverage/).
