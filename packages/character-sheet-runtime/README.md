# @dnd/character-sheet-runtime

[Public API](src/consumer-protocol.ts) · [Exports and commands](package.json) ·
[Construction](src/fresh-character-sheet-construction-core.ts) ·
[Saved state](src/stored-character-sheet.ts)

Store mutable state and selections; derive capacities from Character Build and
Unit facts. Restore with the same support profile used for Creation. Static
projections derive facts from authored records; keep mutable play state outside
them and authored identity out of execution dispatch.

New reducer semantics must extend a
[rules-kernel semantic obligation](../../plans/rules-kernel-coverage/) and
connect QNT ownership to production TypeScript through MBT or deterministic
replay. [Run-block gate](../../scripts/check-qnt-run-block-separation.cjs) ·
[Driver closure gate](../../scripts/check-mbt-driver-closure.cjs).
