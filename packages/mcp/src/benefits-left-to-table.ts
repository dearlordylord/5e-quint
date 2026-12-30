// The benefits a character chose that a Battle runs only in part, for the
// inspection of its sheet: a reader of the sheet learns there who applies the
// rest.
import type {
  CharacterBuild,
  UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { UnitId, unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { giantAncestryBenefitBattleRun } from "@dnd/surface/surface/mechanics-admission";
import { Option, Schema } from "effect";

const BenefitLeftToTableSchema = Schema.Struct({
  unitId: UnitId,
  name: Schema.String,
  benefit: Schema.String,
  instruction: Schema.String,
});
type BenefitLeftToTable = typeof BenefitLeftToTableSchema.Type;
export const BenefitsLeftToTableSchema = Schema.NonEmptyArray(
  BenefitLeftToTableSchema,
);

/** A Battle runs a benefit after a hit, but not on every hit (ASSUMPTIONS.md A199). */
const TABLE_APPLIES_BENEFIT_ON_OTHER_HITS =
  "A Battle offers this benefit on the character's hits on a creature with a weapon, an Unarmed Strike or True Strike, and counts those uses. The table applies it on a hit with any other spell attack or on an object, and counts those uses with the Battle's: together as many as the character's Proficiency Bonus, all of them back after a Long Rest.";

/** A Battle runs Stone's Endurance on some damage only (ASSUMPTIONS.md A201). */
const TABLE_APPLIES_BENEFIT_ON_OTHER_DAMAGE =
  "A Battle offers this benefit once the rolled damage of a weapon or stat block attack that hits the character is known, and counts those uses. The table applies it on any other damage, a character's spell attack included, and counts those uses with the Battle's: together as many as the character's Proficiency Bonus, all of them back after a Long Rest.";

/** A Battle runs Storm's Thunder on some damage only (ASSUMPTIONS.md A224). */
const TABLE_APPLIES_BENEFIT_ON_OTHER_DAMAGE_FROM_A_CREATURE =
  "A Battle offers this benefit when a creature within 60 feet damages the character with an attack, or with a spell as it is cast, and counts those uses. When a creature within 60 feet damages the character and the Battle offers no Reaction, as with an area that stays, damage at the start or end of a turn or a glyph, the table applies it and counts those uses with the Battle's: together as many as the character's Proficiency Bonus, all of them back after a Long Rest.";

/** The chosen benefit of a species trait that the table applies, or applies to some of its triggers. */
export function benefitsLeftToTableOutput(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
}): typeof BenefitsLeftToTableSchema.Type | undefined {
  const { build, unitLibrary } = input;
  const chosen = build.speciesChoiceFacts?.giantAncestry?.benefitId;
  if (chosen === undefined) return undefined;
  const species = Option.getOrUndefined(unitLibrary.getUnit(build.species));
  if (species?.kind !== "species") return undefined;
  const [first, ...rest] = Object.values(species.traits).flatMap((traitId) =>
    benefitOfTrait(unitLibrary, authoredUnitId(traitId), chosen),
  );
  return first === undefined ? undefined : [first, ...rest];
}

function benefitOfTrait(
  unitLibrary: UnitCatalog,
  unitId: BenefitLeftToTable["unitId"],
  chosen: string,
): readonly BenefitLeftToTable[] {
  const unit = Option.getOrUndefined(unitLibrary.getUnit(unitId));
  if (
    unit?.kind !== "species_trait" ||
    unit.mechanics.family !== "species_ancestry_benefit_choice"
  ) {
    return [];
  }
  return unit.mechanics.options.flatMap((option) => {
    const instruction =
      TABLE_INSTRUCTIONS[giantAncestryBenefitBattleRun(option)];
    return option.id === chosen && instruction !== null
      ? [
          {
            unitId: unit.id,
            name: unit.name,
            benefit: option.displayName,
            instruction,
          },
        ]
      : [];
  });
}

/** What the table applies of each benefit; a Battle and the sheet run all of Cloud's Jaunt. */
const TABLE_INSTRUCTIONS: Readonly<
  Record<ReturnType<typeof giantAncestryBenefitBattleRun>, string | null>
> = {
  afterHit: TABLE_APPLIES_BENEFIT_ON_OTHER_HITS,
  damageTaken: TABLE_APPLIES_BENEFIT_ON_OTHER_DAMAGE,
  retaliation: TABLE_APPLIES_BENEFIT_ON_OTHER_DAMAGE_FROM_A_CREATURE,
  teleport: null,
};
