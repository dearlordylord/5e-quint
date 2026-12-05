# Illusory Script frontier decision

## Decision

Publish `illusory_script` as a catalog-only Spell Definition. The authored
[Surface record](../../../packages/surface/content/illusory_script.dhall)
defines the written illusion. The Bard, Warlock, and Wizard spell-list entries
share its catalog-only disposition.

The spell's effects belong to document and exploration adjudication. A runtime
owner would need to retain a document's message, the caster's reader
designations, and the presentation visible to each reader. The owner would also
need to apply Truesight to the hidden message and erase both the original writing
and the illusion on dispel. This decision assigns no runtime owner.

## Expected published state

The authored record and catalog membership are in source. The following
generated results are pending regeneration and the owner checks.

- The Surface publication contains the `illusory_script` Spell Definition.
- The [SRD Unit inventory](../srd-unit-inventory.json) reports the three spell
  pressure rows as `authored-record-present`, `installed`, and
  `catalog-only/dead-for-now`. Their Battle readiness remains
  `accepted-no-battle-effect`.
- The [Unit matrix](../unit-matrix.json) records the installed spell's
  `unsupported-profile` disposition from the [Unit claims](../unit-claims.jsonl).
  The [Level 1 support report](../level1-full-support.json) accounts for its
  `outside-runtime-presentation-exploration` closure as
  `closed-runtime-detached-table-adjudication`.

## Promotion gate

Revisit this disposition when a runtime owner takes responsibility for the
document effect. Any executable Spell Invocation or Spell Effect requires the
corresponding runtime profile and acceptance evidence.

## RAW sources

- `.references/srd-5.2.1/spells.md:3299` defines
  Illusory Script as a level 1 Illusion spell for Bard, Warlock, and Wizard.
- `.references/srd-5.2.1/spells.md:3303` through
  `.references/srd-5.2.1/spells.md:3306` define 1 minute or
  Ritual casting time, Touch range, Somatic/Material components, consumed
  10+ GP ink, and 10-day duration.
- `.references/srd-5.2.1/spells.md:3308` defines the writing
  illusion on parchment, paper, or another suitable material; designated
  readers; apparent normal writing in the caster's hand; intended meaning; the
  unintelligible unknown or magical script seen by others; and the alternate
  altered meaning, handwriting, and known-language mode.
- `.references/srd-5.2.1/spells.md:3310` says the original
  script and illusion both disappear if the spell is dispelled.
- `.references/srd-5.2.1/spells.md:3312` says a creature that
  has Truesight can read the hidden message.
- `.references/srd-5.2.1/classes.md:1094`,
  `.references/srd-5.2.1/classes.md:9340`, and
  `.references/srd-5.2.1/classes.md:10482` are the level-1 spell-list
  pressure rows.
- `.references/srd-5.2.1/rules-glossary.md:901` through
  `.references/srd-5.2.1/rules-glossary.md:905` define Illusions as effects
  whose source defines what the illusion does and what senses or mental
  faculties it deceives.
- `.references/srd-5.2.1/rules-glossary.md:1477` through
  `.references/srd-5.2.1/rules-glossary.md:1485` define Truesight's interaction
  with visual illusions.
- `UBIQUITOUS_LANGUAGE.md:262` through `UBIQUITOUS_LANGUAGE.md:265`
  distinguish Spell Definition, Spell Access, Spell Invocation, and Spell
  Effect ownership.
- `UBIQUITOUS_LANGUAGE.md:298` defines Illusion as deception magic.
- `UBIQUITOUS_LANGUAGE.md:316` defines Truesight as a special sense that can
  detect visual illusions.
