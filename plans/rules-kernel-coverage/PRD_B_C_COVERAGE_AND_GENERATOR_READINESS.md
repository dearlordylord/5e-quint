# Rules kernel coverage closure and generator readiness

## Scope

B connects every TS-current reducer semantic to QNT and production TS parity.
C prepares QNT as a future implementation source. Their done states remain
separate: B must not depend on generator architecture refactoring.

The denominator is behavior that current TS reducers admit and execute,
including legal next moves. Unsupported future SRD mechanics, parser-only
support and catalog presence do not enter it. Malformed payloads, unknown ids
and public protocol failures are boundary-only unless the rejection encodes a
rule semantic.

## B acceptance

The [coverage chain](README.md#coverage-chain),
[obligation registry](obligations.jsonl) and
[profile join](profile-obligations.jsonl) own declared coverage.
The [checker](../../scripts/rules-kernel-coverage-check.cjs) owns registry
consistency, markers, paths and generated-report freshness. A green registry
does not prove that every supported semantic has been enumerated or that a
marked witness establishes semantic equivalence.

Coverage must include:

- Battle movement, reactions, spells, features, stat-block controls, active
  effects, resources and holes.
- Character-creation choices, fill validation, batch atomicity, advancement and
  finalization.
- Character-sheet HP, rests, Hit Dice, spell slots, pact slots, Lay On Hands,
  Arcane Recovery, Armor Class and weapon mastery reselection.
- Character/battle initialization and handoff settlement, including composition
  without duplicated or lost runtime facts.

Each supported Surface executable profile needs production admission and an
executable runtime path. Schema or catalog presence alone is insufficient.
Profiles follow reducer procedure shape, not authored names. Composed profiles
must expose sequencing, shared resources, active-effect handoff and cleanup.
QNT owns abstract option legality, cardinality, timing and effects. Deterministic
Surface evidence owns concrete option enumeration and display payloads.

[Witness modes](README.md#parity-witness-modes) retain the distinction between
semantic parity and Surface admission. QNT-generated projection checks require
a checker-enforced QNT/action/projection contract before becoming an accepted
witness kind. Unit-profile and rules-kernel checks remain independent.

B is done when TS-current semantics have no transitional coverage gaps and the
checker can become mandatory for new reducer changes. Existing declared rows
and protocol inventories do not prove this completeness criterion by themselves.

## C acceptance

The [readiness contract](README.md#generator-readiness-source-of-truth) owns the
checked readiness target. The [role inventory](qnt-owner-roles.jsonl),
[readiness rows](generator-readiness.jsonl) and
[IR boundaries](kernel-ir-boundaries.jsonl) own the current classifications.

Classify roles before refactoring. Identify generation-blocking fixture
assumptions so bounded identities such as `Fighter | Goblin` cannot become a
Rust ABI. Identify command, fill, result, state, active-effect and profile
boundaries before choosing that ABI.

C also requires a role-separation refactor plan and one manual dry run showing
that the subset can express a small future Rust kernel slice. The
[historical dry runs](README.md#generator-readiness-source-of-truth) preserve
past evidence; they are not fresh proof that today's subset or semantics meet
this acceptance criterion.

C stops at reviewed readiness. It neither implements a generator nor replaces
TS reducers. Only after C should the project consider building and expanding
an actual Rust generator.

## Limits

Keep MBT focused on reducer behavior and risky composition. Do not enumerate
Surface catalog breadth across battle states through MBT. UI display payloads,
labels, descriptions, sort order and provenance strings remain outside QNT.
Historical RAW coverage is evidence rather than a required gate. Unrelated RAW
coverage drift is outside this work unless it blocks kernel closure.
