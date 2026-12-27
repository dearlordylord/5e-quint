# Unit Profile Coverage

This directory is the content/profile coverage layer for authored Surface Units.
It is intentionally separate from `plans/raw-coverage/`, which tracks coverage
of SRD rules text spans.

The Unit profile matrix answers which authored Units instantiate supported
mechanics profiles, which installed Units are explicitly unsupported or need
widening, which authored Surface Units are not yet admitted to the Unit catalog,
and which QNT/runtime/verification owners cover each supported profile.

Character level and spell level are separate axes: character levels 1-2 include cantrips and spell-level-1
spells; character level 3 is the first frontier that includes spell-level-2
spells; spell-level-3 spells belong to the later character-level-5 frontier.
[Configured artifacts](../../scripts/unit-profile-coverage-config.cjs) own report
paths. Closed inventory rows are planning dispositions, not SDK execution
witnesses. The [level-1–10 audit issue](https://github.com/dearlordylord/5e-quint/issues/554)
indexes bounded follow-ups without making them prerequisites for unrelated work.

This lane is the authored-content breadth layer. It does not by itself prove
that reducer-owned semantics are fully connected to the rules kernel. For any
supported profile whose `profileKind` carries reducer-owned behavior, the
profile must also be joined to `plans/rules-kernel-coverage/` through
`plans/rules-kernel-coverage/profile-obligations.jsonl`.

## Collection Boundaries

`srd-5.2.1` is the shipped SRD Surface Unit collection. Its records must carry
only SRD 5.2.1 provenance and Creative Commons SRD distribution policy.

`classic-2024-non-srd-mechanics` is the public renamed mechanics-only lane for
Classic 2024 mechanics that are not already covered by the SRD collection. SRD
5.2.1 is conceptually part of Classic, but it is stored separately because it
has clean SRD provenance and distribution terms. The combined Classic library is
a derived view:

```text
classic2024UnitLibrary =
  srd521UnitCollection
  + classic2024NonSrdMechanicsUnitCollection
```

The derived view is never authored directly.

## Claim Convention

[Marker scanning](../../scripts/unit-profile-coverage-claim-scan.cjs) ·
[Evidence validation](../../scripts/unit-profile-coverage-validation.cjs) ·
[Profile vocabulary](../../scripts/unit-profile-coverage-config.cjs) ·
[Witness kinds](../../scripts/evidence-witness-kind-config.cjs)

Selected identity evidence must execute the claimed actions, compare the
claimed projection, and bind the claimed Unit at a Unit-bearing production
boundary for each action. Marker/data/consumer joins are checked by the linked
validator; actual runtime binding is the replay test's responsibility. Static
agreement alone is not proof that those actions run correctly.

The deterministic replay consumer is an identity/wiring witness, not MBT
coverage for reusable reducer semantics.

[Evidence vocabulary](../../scripts/unit-profile-coverage-config.cjs) and the
validator own tag grammar. Deterministic admission must admit the authored Unit
through the production catalog/support boundary (or the Classic policy fixture
boundary); identity replay must use production entrypoints and compare
QCORE-observable projections. QNT parity remains a separate claim.

### Played by the table

A supported claim also needs a play, as
[CONTRIBUTING.md](../../CONTRIBUTING.md#when-a-capability-is-ready) defines it.
`plays/` holds what the tests in `packages/mcp` played. The tests write these
files, so don't edit them. Vitest compares them with each run.

- **An act** names its record in the tools' own answer. It counts once the act is
  over and `end_battle` has succeeded, in a battle that `start_battle` began. A
  spell that is only readied doesn't count.
- **A record without an act**, such as a Resistance or a Reaction that only
  changes a roll or damage, shows as a difference: the test plays the same thing
  with the record's effect and without it, and hands both outcomes to `shows`.
- **A game that a test prepared past the tools**, with a ready battle or sheet,
  counts for nothing. `Table.deal` tells the recorder so. A test with a client of
  its own has to call `prepared`, and the check asks for it where the test names
  the `sessionStore`.
- **An act that needed a volunteered fact** isn't played. The test says so with
  `volunteered`, which drops the record's plays in that battle so far.
- **Every profile of the claim needs a play** where it has its consequence: in
  battle, on the sheet, or in both when a battle reads it from the sheet.
  `placesOf` in `scripts/table-plays.cjs` decides which. Where a claim has several
  profiles in one place, the test names those that were played, with `actPlayed`
  for an act and `profileIds` for a difference.
- **Both tool surfaces** have to play it.

A review has to read what the recorder can't know:

- whether an act did what the rule says, and whether the table volunteered a
  fact: a spell that was countered counts too
- the record and the profiles that a test names by hand, and the two outcomes that
  it hands to `shows`: they have to come from the tools' answers
- the mechanics inside one profile: one use of Monk's Focus settles its profile,
  though the feature has three
- a played `profile-subset-supported` claim that grows to the whole record: the
  check asks for no new play

To put a test file's plays on record, end it with
`playsGoOnRecord(import.meta.filename)` and run
`pnpm exec vitest run src/<file>.test.ts -u` in `packages/mcp`. A file with a test
that is skipped or has to fail can't go on record.
[mcp-rest-choice-resistances.test.ts](../../packages/mcp/src/mcp-rest-choice-resistances.test.ts)
plays created characters, with an act and with records that show as a difference.

`plays-owed.json` has one line for each part of a claim that lacks a play. No play
on record doesn't mean that the part fails: a test may play it and not record it.
The list only shrinks, since the check compares it with the merge base, so fetch
master first. A profile
that joins a claim is new and needs a play, and so does an owed subset claim that
grows to the whole record. Authors of PRs that were open before
#1358 landed don't owe a play: whoever integrates such a PR adds it. After a play is on record,
`node scripts/unit-profile-coverage-check.cjs --write` takes its lines off.

Scenarios in `mcp-scenario-evidence.json` cover flows. They don't stand for a
record, so the ultra-golden gate counts both.

Profile-subset claims may also classify selected-identity expectations for
their deferred mechanics. Use the validator's deferred-mechanics not-applicable disposition only when the deferred mechanics are closed at a non-runtime,
table-owned, later-level, or other explicit boundary that has no production
entrypoint where selected Unit identity could be replayed. This classification
does not satisfy the replay witness for the supported runtime portion of the
Unit; it only prevents the closed deferred portion from being mistaken for a
missing witness.

A `selected-identity-replay` owner is an ordinary test that default `pnpm test`
runs. The [lane check](../../scripts/selected-identity-evidence-lane.cjs) asks
Vitest which files that is, and rejects a disabled test. The owner writes its
expected values out as literals, test constants or test helpers that return them,
because a value that comes from the function under test always matches. The
[expectation check](../../scripts/selected-identity-expectations.cjs) rejects an
expected or initial value that code computes, and a replay table whose expected
values no `toEqual` or `toStrictEqual` reads; its first comment states its limits.
An expected or initial value may use a constant imported from production code
only when the constant's name, or the member read from it, ends in `Id` or `Kind`;
write any other value as a literal, even when test support re-exports it.
Some owners are still
`.mbt.test.ts` files with a Quint replay. The check accepts them until
[#1440](https://github.com/dearlordylord/5e-quint/issues/1440) moves the last one.

## Classic Non-SRD Authoring Lane

The standing identity and expression policy is
[`docs/mushroom-playbook/AUTHORING.md`](../../docs/mushroom-playbook/AUTHORING.md).
This lane owns only the executable mechanics-fixture classifications, matrix
gaps, unsupported/widening dispositions, and evidence requirements described
below and enforced by the coverage checker.

[Coverage validation](../../scripts/unit-profile-coverage-validation.cjs) owns
collection separation, synthetic-label and expression-field checks. These finite
checks supply evidence for the publication policy; they do not replace its review
and approval decisions.

## Coverage Flows

A **promoted Unit tracer bullet** is the smallest end-to-end slice that proves
one authored Unit, or one supported part of a `profile-subset-supported` Unit,
is truly executable at its promoted runtime boundary. It is a per-Unit or
per-supported-subset vertical; it is not the same thing as the scope-level
ultra-golden aggregate gate. For battle-promoted behavior, the tracer bullet
includes QNT/parity because battle reducer semantics must be represented in
QNT. For table-only, exploration-only, character-creation-only, or
character-sheet-only dispositions, the tracer bullet stops at that explicit
owner boundary and does not require battle QNT. Whatever the runtime executes
there still needs its MCP scenario.

For promoted battle behavior, the promoted Unit tracer bullet is stricter than
the generic Unit evidence flow:

```text
RAW scope
  -> battle-supported profile decision
  -> QNT obligation / focused MBT expectation
  -> TypeScript battle reducer implementation
  -> deterministic admission/projection evidence
  -> selected Unit identity replay/wiring
  -> MCP scenario: the table plays it through the tools
```

The MCP scenario is always required, as
[When A Capability Is Ready](../../CONTRIBUTING.md#when-a-capability-is-ready)
says. A supported claim without one, whole or subset, is not ready. Claims that
predate this rule and lack the scenario are debt, not a precedent.

If behavior is implemented in the battle reducer, it must be represented by a
QNT obligation and a parity witness. In short: **in reducer means in QNT**. Do
not add battle-runtime reducer semantics and classify a Unit as battle-supported
with only catalog, character-sheet, or table-level evidence. Conversely,
table-only, exploration-only, character-creation-only, or character-sheet-only
Units do not need QNT merely because they are authored Units; they need an
explicit non-battle or non-reducer disposition and the relevant owner evidence.

Authored Unit sources currently include SRD-backed records in this repo and
public mechanics-only Classic fixtures. Non-SRD mechanics pressure must enter
this repo only through the public renamed Classic non-SRD lane, synthetic
labels, matrix gaps, or not-in-catalog admission gaps for records that are
present but not installed. Do not let non-SRD source identity leak into shipped
ids, labels, prose, or provenance.

TypeScript catalog/support admission is one executable boundary, not the only
way work starts. An authored Unit may exist in `packages/surface/content/` but
still be absent from the installed Unit catalog, unsupported by battle-runtime
support gates, or not yet mapped to a stable profile. A matrix gap may also
exist before the TypeScript implementation. The matrix must keep those states
distinct instead of treating them as the same kind of missing work.

Spell deterministic admission differs from feature deterministic admission.
Feature Units are admitted directly through battle-runtime feature support
profiles. Spell Units are first loaded as Spell Definitions from the production
Unit catalog, then installed as creature-owned Spell Access, and finally
projected by `discoverBattleActs` into runtime Spell Invocation subjects,
initial holes, and spell-act ids.

## Workflow

This matrix has two verification layers:

- **Procedure parity**: focused QMBT lanes prove structural QCORE profiles
  through production reducers. These are representative semantics tests for
  the profile, not a catalog loop over every authored Unit id.
- **Specific Unit parity**: Unit claims prove that each authored Unit id is
  classified into supported profiles or an explicit unsupported/widening
  disposition.

[Report metrics](../../scripts/unit-profile-coverage-report.cjs) own evidence-tag
counts and supported-claim denominators. Unsupported/widening rows are explicit
closure dispositions, not test omissions.

## Rules-Kernel Join

The coverage stack is intentionally layered:

```text
authored Surface Unit
  -> Unit catalog/support admission
  -> supported mechanics profile
  -> rules-kernel semantic obligation
  -> QNT owner
  -> executable TS parity witness
```

`profiles.jsonl` remains the Unit-profile source for profile definitions and
profile-local QNT/runtime evidence. `profile-obligations.jsonl` in the
rules-kernel lane is the only source for the profile-to-obligation join. Do not
copy that mapping into Unit claims, profile rows, or obligation rows.

The generated Unit reports include rules-kernel join metrics so authored-content
support and reducer-kernel coverage can be read together without merging their
denominators. A `supported-profile` Unit claim means the authored Unit is
admitted to a typed support profile; it counts as full rules-kernel chain
coverage only when every reducer-owned profile for that Unit maps to covered
rules-kernel obligations. Open profile-to-obligation gaps are reported with the
owning `followUpTaskIds` from `profile-obligations.jsonl`.

The generated ultra-golden gate is stricter than the full-support reports. It
is a conjunctive aggregate over support completeness, QNT/generator readiness,
MBT/parity evidence, and MCP scenario evidence. The checker does not publish a
blended ultra-golden percentage; every layer must pass explicitly before the
aggregate can pass.

Full-support reports deliberately separate gate facts from diagnostic
product-readiness accounting. A support-completeness claim blocks on open strict
rows, selected-identity blockers, and SRD-authored product-readiness blockers.
The broader product-readiness percentage is a source-row planning diagnostic;
it can be below 100% while the strict claim passes when those blocker counts are
zero. Turning a diagnostic status into a blocker requires an explicit checker
gate change and self-test coverage.

## Evidence consistency

Generated inventory and matrix artifacts agree with the current executable
coverage registries. Unit reports derive their rules-kernel join view from the
rules-kernel lane.

The checker-visible disposition is the source of truth for support status.
When a Unit supports only an executable subset of the SRD text, use
`profile-subset-supported` and list both `supportedMechanics` and
`deferredMechanics` with follow-up task ids. Do not hide omitted SRD clauses
behind a full `supported-profile` claim just because catalog admission passes.

The rules-kernel join includes profiles that have a rules-kernel profile kind
and either QNT owners or an explicit `profile-obligations.jsonl` mapping.
Projection-only Character Creation and Character Sheet profiles with runtime
tests but no QNT owner stay in the Unit/profile evidence lane until a task adds
an actual QNT-connected obligation.

`unit-matrix.json.metricSemantics` and its report renderer own metric questions,
measures and denominators. Installed inventory is report health rather than
independent expected-inventory coverage; passive runtime semantics still need
executable profile evidence.

For level-1 planning, the default progress metric is not the broad Unit profile
coverage percentage in `unit-matrix.json`. Use `srd-unit-inventory.json`'s
`Default Progress Metric: Level-1 Battle Readiness`: a row counts only when the
Unit/source fact is loaded, character-creation availability is covered where
applicable, and battle-relevant behavior is fully usable in battle. Rows with no
battle effect count as accepted only through explicit non-runtime or
catalog-only closure.

## SRDINV31 Attack-Rider Profile Policy

[Profile records](profiles.jsonl) own the existing weapon-damage rider,
marked-damage rider and after-hit damage shapes and their runtime/QNT/test
owners. Their concrete spell mechanics belong to those owners and local RAW,
not a second narrative registry here.

Future SRDINV31 tasks must introduce distinct profiles when the executable
procedure shape changes. Ensnaring Strike and Searing Smite are after-hit
ongoing lifecycles with start-turn and save/end procedures, and True Strike is a
spell-hosted weapon attack. Reusing existing rider profiles for those shapes
would conflate different SRD triggers.

## SRD Unit Inventory

The cumulative level-20 target includes every relevant SRD option through direct
creation, one-level advancement, legal multiclass paths, sheet projection, and
legal battle casting. Table-adjudicated effects need an explicit disposition;
casting costs and subsequent battle-state consequences belong to their runtimes.
Existing partial-frontier labels do not establish this target.

A frontier closes only after its class, spell-access, and linked cross-chapter
scope has been checked against local RAW. Semantic omissions, choices,
replacements, interactions, and owner decisions require source spans, an owner,
a reason, and any unresolved question in the accepted work item. A bounded
source-backed slice may proceed with the whole-frontier dependency open; that
dependency still blocks a frontier-completion claim. Class-derived inventory
rows reference cross-chapter rules rather than duplicating them.

`srd-unit-inventory.json` is the generated backlog artifact for SRD text-derived
Unit/catalog rows. Its rows are intentionally a separate denominator from RAW span coverage and from model-based tests: the
rows answer what class/class-feature/spell-access/equipment/mastery pressure
exists, whether current Surface can author it, whether authored Surface content
exists, whether it is installed in the SRD Unit catalog, and what explicit
disposition closes the row for planning.

The generated report also emits `Recommended Delivery Batches`. These become
tracker-authoritative `SRDINV*` issues only when the SRD inventory frontier is
active. This inventory is not QMBT unless a later issue deliberately promotes
battle-runtime behavior.

Installed SRD inventory rows distinguish catalog admission from operational
owner evidence. Battle-runtime owner evidence is derived from the durable Unit
profile matrix: `unit-claims.jsonl` must classify the Unit as an SRD
`supported-profile`, and `unit-evidence.jsonl` must carry deterministic
admission/projection evidence for the same Unit id. Character-creation rows
must not be promoted to owner-evidence-present until a checker-readable
character-creation evidence artifact maps SRD inventory row ids to discovery,
fill, finalization, and build projection coverage; executable tests alone are
not a row-level evidence manifest for this generator.

The generated scope inventories SRD class material under
`.references/srd-5.2.1/classes.md` through class level 20 and class-specific
spell access through spell level 9. Character-level and spell-level bands remain
separate. The level 7-20 mining reports are non-blocking denominators; they do
not become strict full-support or ultra-golden claims until the owning
implementation plan promotes those gates.

The [CLI](../../scripts/unit-profile-coverage-check.cjs),
[configuration](../../scripts/unit-profile-coverage-config.cjs),
[discovery](../../scripts/unit-profile-coverage-discovery.cjs),
[marker scanner](../../scripts/unit-profile-coverage-claim-scan.cjs),
[validation](../../scripts/unit-profile-coverage-validation.cjs), and
[reporter](../../scripts/unit-profile-coverage-report.cjs) own their boundaries.

[Discovery](../../scripts/unit-profile-coverage-discovery.cjs),
[report classification](../../scripts/unit-profile-coverage-report.cjs), and
[disposition vocabulary](../../scripts/unit-profile-coverage-config.cjs) own
not-installed authored records and their planning categories. Authored content,
installed catalog membership, and planning disposition remain distinct facts.

Generated Markdown is an on-demand view of the structured records.
`generated-reports.sha256` retains the exact rendering check, including report
membership. To render the ignored reports at their original paths:

```sh
node scripts/unit-profile-coverage-check.cjs --render-reports
```
