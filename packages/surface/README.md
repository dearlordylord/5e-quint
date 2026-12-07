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

[Restriction types](src/surface/stat-block-types.ts) and
[schemas](src/surface/schema-spell.ts) own the closed invocation-delta contract.
Consumers must select the reference at an identity-retaining boundary, then pass
only its narrowed deltas to semantic admission or execution; keep
`authoredExpression` at the authored/presentation boundary.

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

## Coverage resource study (#591)

The [archived study](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/packages/surface/README.md#coverage-resource-study-591)
records two rejected optimizations and their measurement limits. It is historical
evidence, not the current package cost or a standing profiling task.
