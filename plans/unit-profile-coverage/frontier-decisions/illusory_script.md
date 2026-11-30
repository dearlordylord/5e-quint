# Illusory Script frontier decision

## Decision

Publish `illusory_script` as a catalog-only Spell Definition. The authored
[Surface record](../../../packages/surface/content/illusory_script.dhall)
defines the written illusion. The Bard, Warlock, and Wizard spell-list entries
remain SRD pressure outside the strict executable denominator.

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
- The [Level 1 support report](../LEVEL1_FULL_SUPPORT.md) lists the spell under
  No Matrix SRD Pressure. The [Unit matrix](../unit-matrix.json) has no row for
  this Spell Definition. The spell has no Unit claim, runtime profile, or
  runtime support evidence.

## Promotion gate

Revisit the no-matrix decision if a runtime owner takes responsibility for the
document effect described above. Use the existing acceptance requirements for
any Unit claim, runtime profile, or strict support change.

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
- `.references/srd-5.2.1/classes.md:178`,
  `.references/srd-5.2.1/classes.md:9357`, and
  `.references/srd-5.2.1/classes.md:180` are the level-1 spell-list
  pressure rows.
- `.references/srd-5.2.1/rules-glossary.md:901` through
  `.references/srd-5.2.1/rules-glossary.md:905` define Illusions as effects
  whose source defines what the illusion does and what senses or mental
  faculties it deceives.
- `.references/srd-5.2.1/rules-glossary.md:1477` through
  `.references/srd-5.2.1/rules-glossary.md:1485` define Truesight's interaction
  with visual illusions.
- `UBIQUITOUS_LANGUAGE.md:234` through `UBIQUITOUS_LANGUAGE.md:244`
  distinguish Spell Definition, Spell Access, Spell Invocation, and Spell
  Effect ownership.
- `UBIQUITOUS_LANGUAGE.md:270` defines Illusion as deception magic.
- `UBIQUITOUS_LANGUAGE.md:288` defines Truesight as a special sense that can
  detect visual illusions.
