# PRD: Unit Profile Coverage and Selected identity replay

Date: 2026-05-06

Status: Draft

Owner: Rule-core / battle-runtime architecture

## Problem Statement

The project now has promoted QCORE proofs and focused QMBT runtime parity for
core procedure families, but that does not answer a separate product question:
which authored Surface Units are covered by those procedure shapes?

QNT intentionally models reusable rule procedures, not a catalog of authored
Unit ids. That keeps the state space tractable, but it leaves a gap unless the
TypeScript side owns a second coverage layer:

- every shipped Unit must be classified as supported, unsupported, needing
  Surface widening, needing an assumption, or closed by assumption;
- supported Units must point to stable mechanics profiles;
- supported profiles must point to QNT owners, runtime owners, and verification
  owners;
- runtime parity must not accidentally mean "we tested one fixture and forgot
  the rest of the authored catalog";
- future feature work needs a red/green way to choose the next missing profile.

Without this layer, the project risks two bad outcomes:

- QNT grows into catalog enumeration and state-space explosion;
- authored Units stay trackable in a planning matrix but never prove they are
  actually admitted by production runtime paths.

## Solution

Keep the architecture split into two verification layers.

**Procedure Parity MBT** proves behavior shapes. Existing focused QMBT lanes
compare QCORE-observable projections against production reducers for bounded
procedure profiles. They do not enumerate authored Units.

**Selected identity replay** proves selected authored identities. It binds
concrete Unit ids from the Unit profile matrix into production runtime fixtures
and compares the same scalar projections used by Procedure Parity MBT. It is
selective wiring evidence, not QNT or MBT by itself.

Every executable Unit should receive deterministic matrix/projection/admission
coverage. Deterministic QNT replay or MBT by concrete Unit id is separate and
is not required for every Unit.

The source artifacts for implementation detail are:

- [Unit profile coverage](../plans/unit-profile-coverage/README.md)
- [Generated Unit report](../plans/unit-profile-coverage/unit-matrix.json)
- [Coverage matrix plan](../plans/UNIT_PROFILE_COVERAGE_MATRIX_PLAN.md)

Authored Unit sources are not all the same boundary. SRD-backed Unit records
live in this repo. Private PHB/XPHB pressure lives outside this repo and must
only surface here through public mechanics-only Classic non-SRD records,
synthetic labels, matrix gaps, or not-in-catalog admission gaps for records
that exist in this repo but are not installed. Provenance, structured input,
and runtime projection remain separate throughout the flow.

## Implementation Decisions

- Procedure Parity MBT and Selected identity replay are distinct concepts.
- Existing focused QMBT lanes are Procedure Parity MBT.
- The Unit profile matrix owns concrete authored Unit identity coverage.
- QNT must not enumerate all Units or import authored Surface records.
- Supported profiles must be narrow, domain-named mechanics profiles rather
  than vague buckets.
- A supported executable profile must have QNT owner evidence when it claims
  rule-core semantics.
- A completed runtime parity claim must have focused MBT or runtime-test owner
  evidence.
- Every executable Unit must have deterministic matrix/projection/admission
  coverage before it is considered covered as authored content.
- Selected identity replay should be chosen from risk, profile pressure, and
  representative identity value.
- Matrix-only edits must not require broad battle MBT.
- Matrix gaps can lead implementation for not-yet-implemented mechanics; the
  matrix is not only a retrospective report over TypeScript support.
- Classic non-SRD mechanics-only Units remain separate from SRD Units at the
  collection boundary; the combined Classic library is a derived view.
- Provenance, structured input, and runtime projection remain separate concepts.
- The unit-profile checker/report pipeline must stay modular enough to add all
  authored Units without turning one script or one generated report section into
  the only place where every matrix concern changes.
- Broad SRD content survey coverage is not the same as catalog admission.
  Class and class-feature coverage need a generated class/catalog backlog that
  preserves missing class containers, not-in-catalog authored features,
  unsupported installed Units, `needs-surface-widening` rows, and level-priority
  ordering.

## Testing Decisions

- The Unit profile checker is the fast gate for matrix shape, owner claims,
  profile references, collection boundaries, expression gates, and generated
  reports.
- Deterministic runtime tests should cover broad Unit admission and projection
  from authored Surface records into supported runtime profiles.
- Focused MBT should cover behavior through production reducer entrypoints and
  compare scalar QCORE-observable projections, not full runtime state.
- Selected identity replay should reuse focused projection vocabulary where it
  naturally matches existing QMBT lanes.
- MBT runs are reserved for completed behavior changes or selected identity
  parity slices. They are not used for exploratory matrix edits.
- Existing Procedure Parity prior art is the set of focused QMBT lanes.

## Out of Scope

- Enumerating every authored Unit in QNT.
- Running MBT for every shipped Unit id.
- Duplicating Surface Unit mechanics into QNT fixtures.
- Making the Unit profile matrix a runtime registry.
- Treating unsupported profile rows as runtime behavior.
- Mixing SRD and Classic non-SRD provenance in one authored collection.
- Solving every unsupported Unit profile in the first selected identity replay
  slice.
- Broad battle MBT as a matrix verification gate.

## Evidence owners

[Current matrix](../plans/unit-profile-coverage/unit-matrix.json) ·
[Coverage checker](../scripts/unit-profile-coverage-check.cjs) ·
[Historical QMBT planning snapshot](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/prd/01_UNIT_PROFILE_PARITY_MBT.md#further-notes).
