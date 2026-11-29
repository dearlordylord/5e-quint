import {
  ABILITIES,
  AttackRollDefenseSelectionSchema,
  ALIGNMENT_MORALITIES,
  ALIGNMENT_ORDERS,
  UnitId,
} from "@dnd/shared/game-facts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { Schema } from "effect";
import { CharacterBuildClassLevelGainSchema } from "./character-build-class-level-gain-schema.ts";
import {
  AbilityScoreAssignmentSchema,
  CreationChoiceOptionIdSchema,
  LoadoutSourceSchema,
  OriginLanguagesSchema,
  RetainedCharacterEquipmentSchema,
  UnitChoiceSourceSchema,
} from "./character-build-value-schemas.ts";
import { CharacterProgressionSchema } from "./character-progression-types.ts";
import {
  CHARACTER_SPECIES_SIZE_SELECTIONS,
  SUPPORTED_ABILITY_SCORE_METHODS,
  type TwoAndOneBackgroundAbilityScoreIncreaseSelection,
} from "./types.ts";

const AbilitySchema = Schema.Literals(ABILITIES);
const FinalizedChoiceDecisionSchema = Schema.Union([
  Schema.Struct({
    source: UnitChoiceSourceSchema,
    optionIds: Schema.NonEmptyArray(CreationChoiceOptionIdSchema),
  }),
  Schema.Struct({
    source: LoadoutSourceSchema,
    optionIds: Schema.Tuple([CreationChoiceOptionIdSchema]),
  }),
]);

export const CharacterCreationDecisionsSchema = Schema.Struct({
  progression: CharacterProgressionSchema,
  background: UnitId,
  abilityScoreGeneration: Schema.Struct({
    method: Schema.Literals(SUPPORTED_ABILITY_SCORE_METHODS),
    assignedScores: AbilityScoreAssignmentSchema,
  }),
  backgroundAbilityScoreIncrease: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("oneEach") }),
    Schema.Struct({
      kind: Schema.Literal("twoAndOne"),
      plusTwo: AbilitySchema,
      plusOne: AbilitySchema,
    }).pipe(
      Schema.refine(
        (choice): choice is TwoAndOneBackgroundAbilityScoreIncreaseSelection =>
          choice.plusTwo !== choice.plusOne,
        {
          message:
            "Expected two different abilities for the background increases.",
        },
      ),
    ),
  ]),
  species: UnitId,
  speciesSize: Schema.optionalKey(
    Schema.Literals(CHARACTER_SPECIES_SIZE_SELECTIONS),
  ),
  draconicAncestry: Schema.optionalKey(
    Schema.String.pipe(Schema.brand("CharacterDraconicAncestrySelection")),
  ),
  languages: OriginLanguagesSchema,
  alignment: Schema.Struct({
    order: Schema.Literals(ALIGNMENT_ORDERS),
    morality: Schema.Literals(ALIGNMENT_MORALITIES),
  }),
  choices: Schema.Array(FinalizedChoiceDecisionSchema),
  equipment: Schema.Struct({ selectedUnitIds: Schema.Array(UnitId) }),
});

const PreparedSpellIdsSchema = Schema.Array(UnitId);
export const CharacterPreparedSpellSelectionsSchema = Schema.Array(
  Schema.Struct({
    sourceUnitId: UnitId,
    preparedSpellIds: PreparedSpellIdsSchema,
  }),
);

export const CharacterMutableFeatureSelectionsSchema = Schema.Array(
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("weaponMastery"),
      featureUnitId: UnitId,
      selectedWeaponUnitIds: Schema.Array(UnitId),
    }),
    Schema.Struct({
      kind: Schema.Literal("attackRollDefense"),
      featureUnitId: UnitId,
      selection: AttackRollDefenseSelectionSchema,
    }),
  ]),
);

export const StoredCharacterDevelopmentSchema = Schema.Struct({
  creation: CharacterCreationDecisionsSchema,
  levelGains: Schema.Array(
    Schema.Struct({
      gain: CharacterBuildClassLevelGainSchema,
      masteredWeaponIdsBeforeGain: Schema.optionalKey(Schema.Array(UnitId)),
      preparedSpellIdsBeforeGain: Schema.optionalKey(PreparedSpellIdsSchema),
    }),
  ),
});

export const StoredCharacterBuildSchema = Schema.Struct({
  development: StoredCharacterDevelopmentSchema,
  preparedSpells: CharacterPreparedSpellSelectionsSchema,
  equipment: RetainedCharacterEquipmentSchema,
  mutableFeatureSelections: CharacterMutableFeatureSelectionsSchema,
});

export const decodeStoredCharacterBuild = Schema.decodeUnknownResult(
  StoredCharacterBuildSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);
