# Shared Algebras

`HoleId` pairs holes and fills across replay; `HoleInstanceKey` distinguishes
each hole occurrence in that replay path.

[Exports and public verification commands](package.json) own the package surface.
[Rule-core proofs](proofs/rule-core/README.md) own their local proof design.
The [dependency lint](../../scripts/eslint-rules/workspace-import-direction.mjs)
owns the named pure-algebra import boundary.
