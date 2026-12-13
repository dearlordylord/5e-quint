# Workspace reconciliation, 2026-12-09

The user requested publication of issue #739 and accounting for the other local
edits. The original checkout was based on `f86e73803`. Recovery began against
master at `519855bd8`, preserving newer upstream implementations.

The inventory covered 223 changed or untracked paths. Of these, 108 were source,
configuration, or documentation paths. The remaining 115 were generated artifacts,
local databases, lock ownership records, and a raw session transcript. These stay
local. A recovery snapshot also retains the original files and staged/unstaged
patches outside the repository.

## Published source changes

- Issue #739 records ordinary lethal damage after Temporary HP absorption as a
  zero-HP occurrence before Relentless Endurance settles final HP at 1. Both
  relationship discovery and Dark One's Blessing awards consume that occurrence.
- A seeded Battle SDK replay witness checks Uncanny Dodge damage, Reaction use,
  and deterministic replay.
- Instruction-audit inventory and probes retain their self-tests and quality gate.
- Resource-lock commands inherit Go GC and CPU targets, Node heap defaults, and
  lower scheduling priority. Explicit operator settings remain authoritative.
- Roll-visibility vocabulary separates the table audience from creature knowledge.

[Source dispositions](workspace-reconciliation-2026-12-09/source-dispositions.tsv)
account for every source path in the inventory. Already-integrated edits and
newer upstream replacements were not reapplied. This includes the Quint upgrade,
Dhall verification setup, runtime cleanup, schema-signature optimization, lint
rules, private-manifest checks, and compacted documentation. Both assumptions from
the original local-only commit remain in current master. Net staged and unstaged
changes to the dialogue runner canceled and required no publication.

The retired agent discovery metadata, classifier rule, plugin Skill, and dated
plans remain retired. The standalone workflow controller keeps its newer upstream
implementation. Existing local upload bundles, profiling/audit output, traits
SQLite files, lock records, and the raw transcript are not source changes to ship.

## Verification

The four focused battle test files pass all 36 tests, including seven new attack
cases. An independent reviewer reran the seven cases against current master and
confirmed that its existing death-test logic remained unchanged.

The recovered replay witness passes alongside the existing Uncanny Dodge case.
Instruction/SRD self-tests pass all 44 tests. Existing lint-rule, manifest, and
Linux-runner checks pass all 137 tests. Resource-lock checks exercise real child
process defaults, explicit overrides, and scheduling priority; the new assertions
fail against the previous wrapper. Formatting, scoped ESLint, whitespace, and
Quint inventory checks pass. Independent review found no correctness issues in
the recovered changes.

Battle-runtime and character-battle-runtime package typechecks both pass without
diagnostics against current-master dependencies.
