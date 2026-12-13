# Separate character authorship from battle projection

Creation owns draft choices and finalizes a build. The Character Sheet is the
canonical character record outside battle; monsters have separate authored Stat
Blocks. Both project into the shared Creature model for battle. Making battle
initialization the character builder would give combat ownership of background,
language, and loadout choices. A second MCP or app schema would create a parallel
authored owner. Quint owns creation and advancement semantics so TypeScript can
check parity against one rules model.

The proposed preview-before-commit workflow gave way to holes, fills, and
discovery. Open holes describe choices still to make; validation issues describe
illegal input. Keeping those outcomes distinct lets editing expose its
consequences without a separate preview protocol.

The [sheet-to-battle projection](../../packages/character-battle-runtime/src/character-sheet-battle-init.ts)
is one-way for authored facts. The separate settlement operation returns governed
battle outcomes to the sheet. That return path does not transfer authorship to
Battle Runtime.
