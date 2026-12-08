# Creation → battle admission reachability

[Historical plan and verification log](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/plans/CREATION_BATTLE_ADMISSION_REACHABILITY_PLAN.md)
records #528 implementation and the then-current failures. Its counts, species
failures, source line numbers and verification results are historical.

## Executable owners

- [Admission census](../packages/battle-runtime/src/unit-support-admission-census.test.ts).
- [Creation/battle join](../packages/character-battle-runtime/src/creation-battle-admission-reachability.test.ts).
- [Shared creation fill support](../packages/character-creation-runtime/src/supported-progression-fill.test-support.ts).

Read the census allowlist for current expected failures. Do not maintain a second
ledger of blocking status.

These are existing tests in package Vitest lanes, not new gates. This document
cleanup inspects their assertions; it does not record a fresh successful run.

## Limits and open requirements

The census uses maximally supplied context. It does not establish behavior with
missing source facts or selections, and fail-fast admission exposes only the
first unsupported hook per Unit. The species join is a Fighter 1 witness, not
all classes, levels, lineages or full battle initialization. The per-ref census
does not separately enumerate the resource-admission leg; the original suggestion
to extend it remains a consideration, not a completed guarantee.

The following original requirements remain open here; removing the implementation
narrative does not establish or cancel them:

- Distinguish typed `supported`, `noop` and `unsupportedBattleRelevant`
  dispositions. An unmatched detector alone must not establish that a mechanic
  is safely irrelevant to battle. Any such decision needs local RAW evidence.
- Join machine-readable admission evidence to coverage claims, deriving blocking
  status from the census rather than another manually maintained closure kind.
- Exercise `battleCreatureInitFromCharacterBuild` with a targeted species/lineage
  smoke matrix. The existing admission join alone does not prove this path.

The [coverage owner](unit-profile-coverage/README.md) owns claim/evidence contracts.
Modeling missing mechanics and Quint/MBT work retain their independent scope;
this historical plan does not qualify them.
