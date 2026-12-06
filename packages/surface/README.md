# @dnd/surface

## Authoring Evidence Boundary

Private mining inputs, Mechanical Correspondence, and non-public review evidence
live in the independent Private Authoring Repository. They are pre-publication
evidence, not package inputs. This package must compile, test, and run without a
private checkout or revision.

Only approved authored source records cross into this repository. Public JSON,
traces, catalogs, and manifests are derived from those public sources.

## RAW locator and publication prose boundary

`rulesExcerpt` is intentionally absent from canonical Dhall and content JSON.
It is readable publication output, not authored mechanics or runtime input;
reducers must continue to consume typed Surface facts. Nested prose remains
part of canonical records where the expression is itself authored input or
where an existing typed migration has not yet replaced prose-sensitive support
code.

Standalone Stat Block records preserve every Save modifier printed by their
source in `savingThrowModifiers`, including values equal to the corresponding
ability modifier. The field remains optional because a source may omit a Saves
section; a source that prints a six-ability Save table must retain all six
entries rather than treating the table as a derived shorthand.

A restricted Stat Block spell reference owns a
`StatBlockSpellInvocationRestriction`: its exact `authoredExpression` remains at
the authored/presentation boundary, while its non-empty `deltas` carry the
closed semantic vocabulary. Delta payloads use domain values rather than prose,
and one reference cannot repeat a delta kind. An absent restriction means an
unrestricted reference; there is no second empty-list spelling. Consumers must
select the reference at an identity-retaining boundary, then pass only its
narrowed deltas to semantic admission or execution.

## Why Surface Is Not Runtime Code

Surface must describe the rule in reusable domain language. Runtime packages may
decide whether they support a shape, and they own replay, state transitions,
holes, and parity tests. They must not recover missing rule facts from a concrete
Unit id, Spell id, feature name, or authored slug.

If a runtime needs a fact to execute a rule, that fact belongs either in the
authored Surface record or in table/runtime input. It must not be hidden in a
runtime branch such as "if this is Fireball, do Fireball things."

## Character-Creation Records

Authored Unit ids name the rules object, not the grant occurrence. Do not encode
trailing level text such as `_l1` or `_l4` in a `class_feature` Unit id when
`class.featureGrants[].level` and `class_feature.acquiredAtLevel` already
represent that level. Keep level or occurrence text in the id only when it
distinguishes a domain object that would otherwise collide, such as repeated
grants modeled as separate authored Units. `Ability Score Improvement` is a
repeated class feature, so its level text is occurrence identity when the
occurrence is authored as its own Unit.

Runtime choice keys are slot names, not authored Unit ids. A Unit-backed choice
source is identified by the source Unit id plus the choice key; the key should
name the fillable slot or choice family from the player's perspective. Reuse a
choice key across source Units only when the slot semantics are the same; split
keys when cardinality, eligibility, timing, or projection differs.

Spellcasting creation facts stay inside the class record when they are class
legality facts. A class `spellcasting` aggregate keeps Spell Access and runtime
projection separate: known cantrips, prepared Spell Access, Spell Slot or Pact
Slot projection, spellcasting ability, replacement timing/cardinality, and
allowed focuses are distinct fields. Wizard keeps spellbook Spell Access
separate from prepared Spell Access chosen from that spellbook. Bard, Cleric,
Druid, Paladin, Ranger, and Sorcerer use list-prepared Spell Access from their
class spell lists. Warlock uses the shared Pact Magic shape with Pact Slots that
recover on a Short or Long Rest. The decode boundary rejects prepared spells
that are absent from the Wizard spellbook, above available Spell Slot levels,
above a Warlock's Pact Slot level, duplicated, or paired with a class-mismatched
spellcasting ability/focus/source/replacement rule.

Runtime packages may narrow these records through package-private support gates,
but `@dnd/surface` exports only structural readers. Do not export `Supported*`
gates or re-author SRD legality tables outside authored Surface records.

## Authoring Loop

Authoring is evidence-driven: encode one record, regenerate its trace, review
the graph, and widen Surface only when a concrete SRD pressure case requires it.
No speculative atoms; the vocabulary grows one variant at a time.

## No Authored Names In Surface Taxonomy

Surface discriminators name reusable rules concepts, never individual authored
content. A `kind`, `family`, schema/type name, helper function name, or support
profile name must not contain a Unit name, Spell name, feature name, magic item
name, class-specific feature slug, or authored id.

Concrete authored ids may appear only as data in fields whose domain is
explicitly "reference another authored record" (`spellId`, `unitId`,
`resourceUnitId`, etc.). Such references are allowed only when the source rule
actually names that other content.

When an SRD rule necessarily references another SRD-authored record, use the SRD
id as data and add a nearby comment citing the RAW line that requires the
cross-record reference. When a licensed/private source requires such a reference,
do not copy the protected name into this repository; use the established
mushroom/fungi synthetic name policy and comment that the masked reference is
required by the source rule.

SRD mechanic terms may appear as-is when authored Surface is projecting that SRD
mechanic and the term is not being used as reusable taxonomy. For example,
Deflect Attacks may author that its redirect damage uses the Martial Arts die,
but the battle-runtime support profile must project executable facts such as
the concrete die size, resource spend, saving throw DC formula, target gate, and
inherited damage type before reducers consume it.

## Relationship to private authoring evidence

Private survey proposals and verdicts may inform pre-publication review, but
they are not Surface inputs or rules authority. A widening enters this package
only as a typed public schema change backed by public-source tests and the
applicable RAW trace. Public authoring and verification must remain complete
when the Private Authoring Repository is unavailable.

As authored records land in this package, their outcomes should be reflected
back into the survey corpus as ground-truth verdicts before the corpus is used
for further widening work.

## Authoring format: Dhall + JSON

### Live SRD publication

Trace files are intentionally regenerable and ignored by Git. They are still
part of the local review loop: a new or changed authored content record should
have a fresh trace inspected before the JSON is treated as catalog-ready.

## Runtime Integration

Surface records are consumed by runtime packages through catalog/readers and
package-specific projection code. Current active consumers include
`@dnd/character-creation-runtime`, `@dnd/battle-runtime`, and the MCP Surface
runtime composition path. Future Quint or generator integrations must preserve
the same ownership boundary: Surface owns authored records and provenance;
runtime packages own executable semantics and parity tests.

## Coverage resource study (#591)

On 2026-10-08, two baseline runs used Surface sources at
`5a1a8e3d412d3fd5e65e6bd41d64e3fc195d4536` in an isolated Linux checkout
with frozen pnpm dependencies. Each run invoked the public
`pnpm coverage:diagnose --package surface` command, serially under its existing
broad lock. Baseline and candidate runs retained one threaded worker, all
56 files / 783 tests, coverage ownership, and all existing thresholds.

| Candidate                                            | Execution seconds (two runs) | Peak process-tree RSS (GiB) | User + system CPU seconds | Host busy fraction |
| ---------------------------------------------------- | ---------------------------- | --------------------------- | ------------------------- | ------------------ |
| Baseline                                             | 540.36, 559.36               | 4.90, 5.45                  | 740.76, 660.02            | 30.7%, 34.7%       |
| Shared module cache, isolated mocking test           | 535.08, 534.50               | 8.74, 9.55                  | 627.20, 621.87            | 24.5%, 25.6%       |
| Publication JSON Schema generation in its own module | 526.34, 533.98               | 8.81, 8.75                  | 617.65, 626.92            | 21.2%, 21.3%       |

Execution time excludes lock queue time: baseline queues were 1908.929 and
3.517 seconds; candidate queues were 0.015–0.019 seconds. CPU totals include
queue work, so the first baseline CPU total is not a clean execution comparison.
RSS is the maximum sum of resident sizes across the command's descendant
process tree, sampled from Linux `/proc` every 0.25 seconds; it includes shared
pages more than once and may miss shorter peaks. CPU totals use child resource
usage; host busy fraction uses `/proc/stat` over the admitted execution interval.
The host remained shared: its one-minute load ranged from 7.20–9.93 around the
second baseline, versus 4.51–8.06 around the module-separation runs. Lower
candidate contention prevents attributing these timing differences to code alone.
The local study artifacts (logs, measurements, rejected patches, and sampler)
are in `.artifacts/surface-coverage-profile/`.

Baseline variation was 19.00 seconds and 0.55 GiB. Cache sharing saved
5.28–24.85 seconds (0.98–4.44%) against the baseline range but added
3.29–4.65 GiB (60–95%). Module separation saved 6.38–33.02 seconds
(1.18–5.90%) but added 3.30–3.91 GiB (61–80%). Neither candidate demonstrated
a safe improvement under comparable contention; both were rejected. Original
file isolation and schema ownership remain in place. No concurrency, heap limit,
coverage exclusion, threshold, or required gate was changed.

The baseline Vitest breakdown attributed 500.07–515.46 seconds to test bodies
and 30.82–33.94 seconds to imports, with 2.04–2.25 seconds of transform work.
The public command finished only 1.59–1.93 seconds after Vitest's reported
complete duration; this bounds additional wrapper/reporting cost, but does not
separate remapping already included inside Vitest. The nested role-traversal
subprocess reported 11.31–17.40 seconds, within the parent test-body total.
Process observations put the largest CPU total in the main Vitest process;
threaded workers share that process, so this is not per-test attribution.
These observations identify test execution as the dominant measured wall cost;
repeated module initialization is a smaller contributor and was not established
as the cause of the memory peak.

The next focused study should collect Vitest's JSON per-file/test timings and a
CPU profile on the unchanged baseline, including the publication-schema and
Stat Block property-test bodies. Correlate process-tree memory peaks with test
phases and the nested subprocess before changing schema construction or fixture
lifetimes. Repeat the proposed change with baseline runs interleaved under
similar host contention, preserving the same test inventory and coverage gates.
