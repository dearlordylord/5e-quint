# Level 1-5 SDK RAW Integration Test Plan

Product acceptance remains open. This plan owns the requirements below; source
cleanup does not establish coverage or cancel missing SDK/runtime work.

This plan covers the large follow-up from the initial level-5 SDK tracer bullets:
build the rest of the character-level 1 through 5 SDK integration tests against
local RAW. The intent is broad confidence through the real repo SDK path, not a
new orchestration lane and not a replacement for focused runtime, QNT, or MBT
parity.

Executable owners: [inventory generator](../scripts/sdk-raw-integration-inventory.cjs),
[canonical inventory](sdk-raw-integration/level1-5-sdk-raw-inventory.json),
[package-local harness](../packages/character-battle-runtime/src/sdk-integration.test-support.ts),
[level-1 suite](../packages/character-battle-runtime/src/level1-sdk-raw-integration.test.ts),
and [level-5 tracers](../packages/character-battle-runtime/src/level5-sdk-tracer-bullets.test.ts).
These links identify existing code, not completed coverage.

## Scope

Add deterministic SDK integration coverage for SRD-authored character levels 1
through 5. A row counts only when the test or closure goes through the domain
owner that a real user would exercise:

- character build/finalization for authored choices and derived build facts;
- character sheet runtime for persistent sheet state, rests, resources,
  spellbooks, prepared spells, and recovery;
- character-battle runtime for build/sheet to battle projection;
- battle runtime for act discovery, fill protocol, resolution, and battle
  snapshots when the rule is battle-executable.

This is big work. Do not attempt it as one monolithic change. Split it into
small vertical slices, keep each slice mergeable, and treat the level matrix as
the control surface for progress.

## Non-Goals

- Do not add PHB+ authored ids, names, slugs, prose, examples, source headings,
  or catalog identity.
- Do not browse external rules sources.
- Do not widen runtime behavior just to make an integration test pass. If a
  tracer exposes a real gap, update the owning Surface/runtime/QNT layer first.
- Do not use direct battle test seeds as a substitute for SDK projection. Direct
  seeds remain valid only for lower-level focused runtime tests.
- Do not run battle MBT for inventory or exploration. Use MBT only after actual
  runtime/spec changes and only as the focused final validation lane.

## Durable Decisions

- **RAW source**: SRD 5.2.1 under `.references/srd-5.2.1/` is the source of
  truth. `UBIQUITOUS_LANGUAGE.md` supplies project terminology.
- **Coverage unit**: a scenario covers one or more RAW obligations only when it
  asserts a RAW-facing effect, resource, projection, or closure. Merely touching
  a unit id is not coverage.
- **Integration boundary**: battle-executable rules should start from
  `CharacterBuild` or `CharacterSheet`, project through character-battle, then
  use battle act discovery and resolution. Sheet-only rules stop at the sheet
  owner. Build-only rules stop at character creation/finalization.
- **Harness style**: start with file-local builders. Promote helpers only after
  repeated setup makes local duplication harmful. Helper promotion must encode
  domain invariants, not hide projection failures.
- **Evidence shape**: if a matrix/status artifact is added, it must become an
  executable or reviewer-used boundary. Do not add inert status labels.
- **Synthetic fixtures**: synthetic monsters, damage sources, and character ids
  are allowed when needed to stimulate SRD mechanics. They must be visibly
  synthetic and must not claim SRD provenance.

## Inventory evidence

[Canonical inventory](sdk-raw-integration/level1-5-sdk-raw-inventory.json) and
[generator](../scripts/sdk-raw-integration-inventory.cjs) own schema, row counts,
scenario groups, seed dispositions, owner boundaries and unresolved-review
buckets. Read the generator's input paths rather than maintaining a second
source-artifact list here. Their records distinguish lower-owner evidence from SDK scenario
coverage; a planning group is not an executable witness.

[Historical findings](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/plans/LEVEL1_5_SDK_RAW_INTEGRATION_TEST_PLAN.md#current-inventory-findings)
retain the prior schema/count snapshot and each seed's asserted scope and
exclusions. These are historical observations, not current support claims.
Removing that snapshot does not close unresolved owners, missing SDK scenarios,
RAW fidelity or the task acceptance requirements below.

## Lane Rules

- Each task starts with local RAW and ubiquitous-language reading for the exact
  rule rows it touches.
- Make invalid states irrepresentable before adding data shape. Search for
  existing state before adding any field, test fixture fact, or matrix column.
- Preserve provenance, structured input, and runtime projection as distinct
  concepts.
- Runtime behavior must not dispatch on authored identity. SRD identity may
  appear in catalog, selection, and test fixture boundaries, but executable
  behavior must flow through typed facts and support profiles.
- Prefer vertical SDK scenarios over horizontal per-package assertions. If a
  scenario cannot reach a lower owner through the SDK path, that is either a
  gap to fix or a documented non-executable closure.
- Keep deterministic tests cheap. Use focused package tests and typechecks as
  the normal gate.
- If a task is split into parallel worktrees later, include the declared-base
  ancestry check in every spawned task prompt.

## Task dependencies

Task numbers below retain the original `L15-SDK-RAW-01` through `-09` identities.
The dependency order is 1 → 2; 3 depends on both; 4 → 5 → 6 → 7 follow 3;
8 depends on 3 through 7; 9 depends on 8. This is an implementation queue, not
current completion evidence. Merge small vertical slices: inventory/harness,
then each level, then the gate and final convergence; adjust the split after
inventory without creating cross-lane generated-artifact conflicts.

## Task Details

### Task 1 - L15-SDK-RAW-01 - Build the level 1-5 SDK RAW inventory

Input:

- Generated unit-profile and RAW-coverage inputs named by the linked generator.
- Current level-5 tracer test file.
- Local SRD 5.2.1 class, spell, equipment, feat, origin, glossary, and playing
  rules.

Output:

- A level 1-5 integration inventory that maps every reachable SRD row to:
  - character level and, where applicable, spell level;
  - local RAW anchor;
  - ubiquitous-language terms involved;
  - owner boundary: build, sheet, battle, lower-level focused runtime, or
    non-runtime closure;
  - existing focused coverage;
  - proposed SDK integration scenario or explicit reason no SDK scenario is
    appropriate.
- A first-pass split list for rows that need runtime/spec work before SDK
  integration can be written.
- Current generated outputs:
  - `plans/sdk-raw-integration/level1-5-sdk-raw-inventory.json`
- Render its Markdown projection locally with
  `pnpm sdk-raw-integration-inventory:check --render-reports`.
- Current JSON inventory also includes scenario groups for implementation
  planning; these groups are not coverage evidence until backed by tests or
  explicit closures.
- Rows with `ownerBoundaryStatus: "unresolved-review"` must be resolved to a
  real owner boundary or explicit closure before their task can claim coverage.

Acceptance:

- No row is left in an unclassified "maybe" state.
- Inventory distinguishes battle-executable, sheet-only, build-only,
  table-only, and unsupported/future-runtime obligations.
- The inventory does not duplicate generated coverage facts unless it is going
  to be used by a checker or reviewer workflow.

### Task 2 - L15-SDK-RAW-02 - Harden the shared SDK scenario harness

Output:

- Use the linked package-local harness for catalog/build/sheet projection and
  typed fill/assertion helpers. Synthetic stimuli remain visibly non-SRD.
- Keep helpers in the owning package test support only when multiple suites use
  them. Otherwise keep them file-local.

Acceptance:

- The harness does not become a second SDK or adapter layer.
- Builders encode required domain facts in types or required fields rather than
  optional convention.
- Existing level-5 tracer bullets either continue to pass unchanged or migrate
  to the shared helpers with no behavior change.

### Task 3 - L15-SDK-RAW-03 - Level 1 baseline integration suite

Output:

- Deterministic SDK integration scenarios for character-level-1 obligations:
  - class/species/background creation facts that affect sheet or battle state;
  - starting equipment, armor class, weapon attacks, damage type, and
    proficiency projection;
  - basic spellcasting and slot/cantrip access for classes that have level-1
    spell paths;
  - battle-executable level-1 features that can be asserted through act
    discovery/resolution;
  - sheet-only or build-only rows closed at the correct owner.

Acceptance:

- Every level-1 inventory row is covered by a scenario, a lower-owner focused
  test with SDK-relevant assertion, or an explicit non-runtime closure.
- The suite uses real character build/sheet setup for user-reachable behavior.
- RAW-facing assertions cover effects, resources, slots, action availability,
  damage, conditions, movement, AC, or derived sheet facts as applicable.

First implementation slice:

- Add a package-local level-1 battle-feature SDK suite for Fighter Second Wind,
  Barbarian Rage, Bardic Inspiration, Rogue Sneak Attack, Sorcerer Innate
  Sorcery, and Monk Martial Arts.
- Add level-1 spell SDK seeds for Acid Splash, Poison Spray, Chill Touch, Fire
  Bolt, Ray of Frost, Shocking Grasp, Burning Hands, Mage Armor, False Life,
  Chromatic Orb, Ray of Sickness, Thunderwave, and Magic Missile from Sorcerer
  and Wizard sheets, plus class-specific rows when SRD access differs such as
  Bard Dissonant Whispers, Bard Vicious Mockery, Druid/Warlock Poison Spray,
  Druid Produce Flame, Druid Shillelagh, Cleric Sacred Flame, Cleric
  Thaumaturgy, Cleric Guiding Bolt, Cleric Inflict Wounds, Cleric Sanctuary,
  Sorcerer Sorcerous Burst, Warlock Chill Touch, Warlock Eldritch Blast,
  Warlock Hex, Ranger Favored Enemy, Ranger Hunter's Mark, plus
  Bard/Cleric/Druid/Paladin/Ranger Cure Wounds, Bard/Cleric/Druid Healing
  Word, Bard/Druid/Ranger Animal Friendship, Cleric/Paladin Bless, and
  Cleric/Paladin Shield of Faith.
- Keep Warlock Dark One's Blessing in the level-3 task; its SRD feature anchor
  is Warlock level 3, not character level 1.

### Task 4 - L15-SDK-RAW-04 - Level 2 resource and rest integration suite

Output:

- SDK scenarios for level-2 class resources and rest behavior, including
  battle projection where resources are battle-executable and sheet lifecycle
  where recovery is sheet-owned.
- Coverage should include representative action, bonus action, reaction,
  short-rest, long-rest, spell-slot, pact-slot, and point-pool patterns as the
  inventory requires.

Acceptance:

- Level-2 resources are asserted at both their source owner and their projected
  battle shape when battle-executable.
- Rest recovery tests assert RAW reset cadence and do not duplicate resource
  state.
- Any unsupported runtime behavior is split into owner tasks rather than hidden
  behind skipped SDK tests.

### Task 5 - L15-SDK-RAW-05 - Level 3 subclass and spell-level-2 integration suite

Output:

- SDK scenarios for character-level-3 obligations:
  - subclass and class-choice projection that affects build, sheet, or battle;
  - spell-level-2 access for characters that reach it at level 3;
  - concentration, condition, movement, object, area, companion, and repeated
    save patterns only where current runtime support can execute them through
    the SDK path;
  - explicit closures for table-only or non-runtime rows.

Acceptance:

- Subclass/authored choice identity remains at selection/catalog boundaries.
- Runtime assertions use typed procedure facts and support profiles rather than
  authored identity dispatch.
- Any spell or subclass row that needs deeper runtime work is split into a
  precise owner backlog item with RAW anchor and expected SDK assertion.

### Task 6 - L15-SDK-RAW-06 - Level 4 ASI/feat/progression integration suite

Output:

- SDK scenarios for character-level-4 progression:
  - Ability Score Improvement effects on derived sheet and battle projections;
  - feat and feature-choice selection facts;
  - level-4 class/species/background progression rows from generated reports;
  - regression assertions that level-4 does not accidentally widen spell-level
    or class-feature availability beyond RAW.

Acceptance:

- Ability score and feat changes are asserted through canonical build/sheet
  state, not copied derived facts.
- Selection identity is retained only where selection identity is the domain.
- No inert support status is added for rows whose behavior is already owned by
  build or sheet projection.

### Task 7 - L15-SDK-RAW-07 - Level 5 class feature and spell-level-3 completion suite

Output:

- Extend the level-5 suite from representative tracer bullets to inventory
  closure:
  - remaining level-5 class-feature rows;
  - remaining spell-level-3 rows reachable by level-5 characters;
  - sheet/rest rows such as spell preparation, recovery, and resource refresh;
  - battle-executable rows including action economy, concentration,
    resistance, condition, movement, damage, companion, and stored-spell
    patterns where supported.

Acceptance:

- Existing tracer bullets remain green.
- Glyph of Warding stored-spell behavior is either covered through SDK
  integration or split into a precise deeper owner task if the SDK path is not
  ready.
- Every remaining level-5 inventory row has an executable scenario, lower-owner
  focused coverage, or explicit non-runtime closure.

### Task 8 - L15-SDK-RAW-08 - Matrix-backed generated gate and CI wiring

Output:

- A stable coverage gate that connects the level 1-5 inventory to the new SDK
  integration tests.
- The gate should fail if:
  - a reachable SRD row lacks a scenario or explicit closure;
  - a RAW anchor disappears;
  - an SDK scenario is removed without updating the owning inventory row;
  - a closure claims battle support without executable owner evidence.

Acceptance:

- The gate is deterministic and cheap enough for normal quality runs.
- Generated artifacts, if any, are refreshed by one owner task and reviewed as
  generated output.
- The gate does not require battle MBT or QNT proof lanes.

### Task 9 - L15-SDK-RAW-09 - Final convergence and split-backlog audit

Output:

- Final audit report for level 1-5 SDK RAW integration coverage.
- Explicit list of rows intentionally closed as non-runtime/table-only.
- Explicit backlog for rows that require future runtime/spec work before SDK
  integration can be written.
- Confirmation that no PHB+ authored identity entered publishable source,
  tests, fixtures, docs, or generated artifacts.

Acceptance:

- All level 1-5 inventory rows are accounted for.
- All deterministic SDK integration suites and coverage gates pass.
- Any rejected reviewer finding has a concrete documented reason.
- The final work can be split into reviewable PRs without cross-lane generated
  artifact conflicts.

## Shared Verification Requirements

Every implementation task in this plan must include:

- **RAW/ubiquitous-language check**: before implementing any rule, read the
  relevant SRD passage in `.references/srd-5.2.1/` and check
  `UBIQUITOUS_LANGUAGE.md`. The test or inventory row must trace modeled rules
  to concrete local RAW anchors.
- **Reviewer-loop convergence**: after implementation, run RAW traceability,
  ubiquitous-language/domain-language, architecture/connascence, and code-review
  passes. Fix every reasonable finding, reject only with a concrete reason, and
  repeat until no reasonable findings remain.

For every task, run focused SDK tests for its touched level and retain the
existing level-5 tracer regression. Typecheck packages whose implementation or
fixtures change: creation for builds, sheet for rests/state, character-battle
for handoff/SDK tests, and battle-runtime for changed battle behavior. Run the
inventory generator's existing check after generator/artifact changes; run
`pnpm unit-profile-coverage:check` or `pnpm rules-kernel-coverage:check` only when
the corresponding artifacts/evidence change. Include formatting and
`git diff --check`. Package manifests own executable test/typecheck commands.

Harness review includes shared literals, fill order, helper sequencing and
export scope; level-2 review explicitly includes rest/resource connascence.
Task 8 must qualify its focused gate command. Task 9 runs all level 1-5 suites,
relevant typechecks and added/touched gates. Historical successful runs do not
qualify a new candidate.

Battle MBT is not an inventory/exploration or normal plan gate. Run it only
after actual runtime/spec behavior changes, focused on the changed behavior
under the shared verification resource policy. This plan adds no QNT/MBT lane.
