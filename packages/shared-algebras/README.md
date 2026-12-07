# Shared Algebras

Keep reusable reducer state here and scalar/domain facts in `@dnd/shared`.
Surface-specific adapters translate authored vocabulary into reducer facts; that
translation must be explicit. Act subjects, Battle state, Unit support and
executable hole variants belong to the consuming runtime.

`HoleId` pairs holes and fills across replay; `HoleInstanceKey` distinguishes
each hole occurrence in that replay path.

Package tests must replay production reducers. Reducer transition owners require
tests and a parity proof lane.

[Exports and public verification commands](package.json) own the package surface.
[Rule-core proofs](proofs/rule-core/README.md) own their local proof design.
The [dependency lint](../../scripts/eslint-rules/workspace-import-direction.mjs)
owns the named pure-algebra import boundary.
