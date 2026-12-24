import { UnitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { HigherLevelClassHitPointRuleSchema } from "./character-progression-types.ts";
import { UNIT_CHOICE_KEYS } from "./types.ts";

const ChoiceGainsSchema = Schema.NonEmptyArray(
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("feat"),
      featureUnitId: UnitId,
      grantLevel: Schema.Number.pipe(
        Schema.check(
          Schema.isInt(),
          Schema.isBetween({ minimum: 1, maximum: 20 }),
        ),
      ),
      selectedFeatUnitId: UnitId,
      abilityScoreIncreaseOptionId: Schema.optionalKey(Schema.String),
    }),
    Schema.Struct({
      kind: Schema.Literal("unitChoice"),
      featureUnitId: UnitId,
      choiceKey: Schema.Literals(UNIT_CHOICE_KEYS),
      optionIds: Schema.Array(Schema.String),
    }),
    Schema.Struct({
      kind: Schema.Literal("preparedSpellAccess"),
      featureUnitId: UnitId,
      spellIds: Schema.Array(UnitId),
    }),
  ]),
);
const PreparedSpellReplacementSchema = Schema.Struct({
  replaceSpellId: UnitId,
  selectedSpellId: UnitId,
});
const NonEmptyTrimmedStringSchema = Schema.Trimmed.pipe(
  Schema.check(Schema.isNonEmpty()),
);
const ListPreparedSpellcastingGainSchema = Schema.Struct({
  gainedCantrips: Schema.optionalKey(Schema.Array(UnitId)),
  gainedPreparedSpells: Schema.Array(UnitId),
  preparedSpellReplacement: Schema.optionalKey(PreparedSpellReplacementSchema),
});
const CharacterBuildPlainClassLevelGainSchema = Schema.Struct({
  tag: Schema.Literal("classLevelGain"),
  classUnitId: UnitId,
  hitPointRule: HigherLevelClassHitPointRuleSchema,
  gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
});
const CharacterBuildListPreparedSpellcastingLevelGainSchema = Schema.Struct({
  tag: Schema.Literal("classLevelGainWithListPreparedSpellcasting"),
  classUnitId: UnitId,
  hitPointRule: HigherLevelClassHitPointRuleSchema,
  gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
  preparedSpellcasting: ListPreparedSpellcastingGainSchema,
});
const CharacterBuildFighterFightingStyleReplacementLevelGainSchema =
  Schema.Struct({
    tag: Schema.Literal("fighterLevelGainWithFightingStyleReplacement"),
    classUnitId: UnitId,
    hitPointRule: HigherLevelClassHitPointRuleSchema,
    gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
    replacement: Schema.Struct({
      selectedFeatUnitId: UnitId,
    }),
  });
const CharacterBuildFightingStyleCantripReplacementLevelGainSchema =
  Schema.Struct({
    tag: Schema.Literal("classLevelGainWithFightingStyleCantripReplacement"),
    classUnitId: UnitId,
    hitPointRule: HigherLevelClassHitPointRuleSchema,
    gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
    replacement: Schema.Struct({
      replaceCantripId: UnitId,
      selectedCantripId: UnitId,
    }),
    preparedSpellcasting: ListPreparedSpellcastingGainSchema,
  });
const CharacterBuildWeaponMasteryLevelGainSchema = Schema.Struct({
  tag: Schema.Literal("classLevelGainWithWeaponMasterySelection"),
  classUnitId: UnitId,
  hitPointRule: HigherLevelClassHitPointRuleSchema,
  gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
  weaponMastery: Schema.Struct({
    featureUnitId: UnitId,
    selectedWeaponUnitIds: Schema.Array(UnitId),
  }),
});
const CharacterBuildFighterWeaponMasteryAndFightingStyleReplacementLevelGainSchema =
  Schema.Struct({
    tag: Schema.Literals([
      "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement",
    ]),
    classUnitId: UnitId,
    hitPointRule: HigherLevelClassHitPointRuleSchema,
    gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
    weaponMastery: Schema.Struct({
      featureUnitId: UnitId,
      selectedWeaponUnitIds: Schema.Array(UnitId),
    }),
    fightingStyleReplacement: Schema.Struct({
      selectedFeatUnitId: UnitId,
    }),
  });
const CharacterBuildSorcererMetamagicLevelGainSchema = Schema.Struct({
  tag: Schema.Literal("sorcererLevelGain"),
  classUnitId: UnitId,
  hitPointRule: HigherLevelClassHitPointRuleSchema,
  gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
  preparedSpellcasting: Schema.optionalKey(ListPreparedSpellcastingGainSchema),
  metamagic: Schema.Struct({
    gainedOptions: Schema.Array(NonEmptyTrimmedStringSchema),
    replacement: Schema.optionalKey(
      Schema.Struct({
        replaceOptionId: NonEmptyTrimmedStringSchema,
        selectedOptionId: NonEmptyTrimmedStringSchema,
      }),
    ),
  }),
});
const EldritchInvocationSelectionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("nonRepeatable"),
    invocationId: NonEmptyTrimmedStringSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("repeatable"),
    invocationId: NonEmptyTrimmedStringSchema,
    repeatableChoice: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("knownWarlockCantrip"),
        cantripId: UnitId,
      }),
      Schema.Struct({
        kind: Schema.Literal("originFeat"),
        featUnitId: UnitId,
      }),
    ]),
  }),
]);
const CharacterBuildWarlockLevelGainSchema = Schema.Struct({
  tag: Schema.Literal("warlockLevelGain"),
  classUnitId: UnitId,
  hitPointRule: HigherLevelClassHitPointRuleSchema,
  gainedChoices: Schema.optionalKey(ChoiceGainsSchema),
  pactMagic: Schema.Struct({
    gainedCantrips: Schema.Array(UnitId),
    cantripReplacement: Schema.optionalKey(
      Schema.Struct({
        replaceCantripId: UnitId,
        selectedCantripId: UnitId,
      }),
    ),
    gainedPreparedSpells: Schema.Array(UnitId),
    preparedSpellReplacement: Schema.optionalKey(
      PreparedSpellReplacementSchema,
    ),
  }),
  eldritchInvocations: Schema.Struct({
    gainedInvocations: Schema.Array(EldritchInvocationSelectionSchema),
    replacement: Schema.optionalKey(
      Schema.Struct({
        replaceInvocation: EldritchInvocationSelectionSchema,
        selectedInvocation: EldritchInvocationSelectionSchema,
      }),
    ),
  }),
});

export const CharacterBuildClassLevelGainSchema = Schema.Union([
  CharacterBuildPlainClassLevelGainSchema,
  CharacterBuildListPreparedSpellcastingLevelGainSchema,
  CharacterBuildFighterFightingStyleReplacementLevelGainSchema,
  CharacterBuildFightingStyleCantripReplacementLevelGainSchema,
  CharacterBuildWeaponMasteryLevelGainSchema,
  CharacterBuildFighterWeaponMasteryAndFightingStyleReplacementLevelGainSchema,
  CharacterBuildSorcererMetamagicLevelGainSchema,
  CharacterBuildWarlockLevelGainSchema,
]);

export type CharacterBuildClassLevelGainSchemaInput = Schema.Schema.Type<
  typeof CharacterBuildClassLevelGainSchema
>;
