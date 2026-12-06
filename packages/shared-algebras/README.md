# Shared Algebras

Keep reusable reducer state here and scalar/domain facts in `@dnd/shared`.
Surface-specific adapters translate authored vocabulary into reducer facts; that
translation must be explicit. Hole identity is shared, while act subjects,
Battle state, Unit support and executable hole variants belong to the consuming
runtime.

Use deterministic contracts for Surface vocabulary and authored-record coverage.
Use focused parity/proof lanes for state-transition algebras, replaying the
production module. Reusing an unchanged reducer family for another authored
record does not require another integrated battle MBT. Keep those coverage
scopes distinct; they do not establish exhaustive whole-battle coverage.

[Exports and public verification commands](package.json) own the package surface.
[Rule-core proofs](proofs/rule-core/README.md) own their local proof design.
The [dependency lint](../../scripts/eslint-rules/workspace-import-direction.mjs)
owns the named pure-algebra import boundary.
