// The benefits a character chose that no Battle runs yet, or runs only in part,
// for the inspection of its sheet: a reader of the sheet learns there who
// applies them.
import type {
  CharacterBuild,
  UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { UnitId, unitId as authoredUnitId } from "@dnd/shared/game-facts";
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

const TABLE_APPLIES_BENEFIT =
  "No Battle runs this benefit yet. The table applies it and counts its uses: as many as the character's Proficiency Bonus, all of them back after a Long Rest.";

/** A Battle runs a benefit after a hit, but not on every hit (ASSUMPTIONS.md A199). */
const TABLE_APPLIES_BENEFIT_ON_OTHER_HITS =
  "A Battle offers this benefit on the character's hits on a creature with a weapon, an Unarmed Strike or True Strike, and counts those uses. The table applies it on a hit with any other spell attack or on an object, and counts those uses with the Battle's: together as many as the character's Proficiency Bonus, all of them back after a Long Rest.";

/** The chosen benefit of a species trait that the table applies, or applies on some hits. */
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
  return unit.mechanics.options
    .filter(({ id }) => id === chosen)
    .map((option) => ({
      unitId: unit.id,
      name: unit.name,
      benefit: option.displayName,
      instruction:
        "afterHit" in option
          ? TABLE_APPLIES_BENEFIT_ON_OTHER_HITS
          : TABLE_APPLIES_BENEFIT,
    }));
}
