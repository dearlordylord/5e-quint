import { Schema } from "effect";
export declare const FreshNonSpellcastingCharacterSheetProjectionSchema: Schema.Struct<{
  hitPointMaximumReduction: Schema.Literal<0>;
  exhaustionLevel: Schema.Literal<0>;
  hitPoints: Schema.Struct<{
    readonly tag: Schema.Literal<"positive">;
    readonly currentHp: Schema.Number;
    readonly tempHp: Schema.Literal<0>;
  }>;
  conditions: Schema.Tuple<readonly []>;
  spentHitDice: Schema.Tuple<readonly []>;
  restFeatureUses: Schema.Tuple<readonly []>;
  resourceExpenditures: Schema.Tuple<readonly []>;
  heroicInspiration: Schema.Struct<{
    readonly tag: Schema.Literal<"none">;
  }>;
  companion: Schema.Struct<{
    readonly tag: Schema.Literal<"none">;
  }>;
  druidWildShapeKnownForms: Schema.optionalKey<
    Schema.Struct<{
      readonly statBlockIds: Schema.$Array<Schema.Trimmed>;
    }>
  >;
  druidCircleLand: Schema.optionalKey<
    Schema.Struct<{
      readonly land: Schema.Literals<
        readonly ["arid", "polar", "temperate", "tropical"]
      >;
    }>
  >;
  fiendishResilience: Schema.optionalKey<
    Schema.Struct<{
      readonly damageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>
  >;
}>;
export declare const FreshSpellcastingCharacterSheetProjectionSchema: Schema.Struct<{
  readonly hitPointMaximumReduction: Schema.Literal<0>;
  readonly exhaustionLevel: Schema.Literal<0>;
  readonly hitPoints: Schema.Struct<{
    readonly tag: Schema.Literal<"positive">;
    readonly currentHp: Schema.Number;
    readonly tempHp: Schema.Literal<0>;
  }>;
  readonly conditions: Schema.Tuple<readonly []>;
  readonly spentHitDice: Schema.Tuple<readonly []>;
  readonly restFeatureUses: Schema.Tuple<readonly []>;
  readonly resourceExpenditures: Schema.Tuple<readonly []>;
  readonly heroicInspiration: Schema.Struct<{
    readonly tag: Schema.Literal<"none">;
  }>;
  readonly companion: Schema.Struct<{
    readonly tag: Schema.Literal<"none">;
  }>;
  readonly druidWildShapeKnownForms: Schema.optionalKey<
    Schema.Struct<{
      readonly statBlockIds: Schema.$Array<Schema.Trimmed>;
    }>
  >;
  readonly druidCircleLand: Schema.optionalKey<
    Schema.Struct<{
      readonly land: Schema.Literals<
        readonly ["arid", "polar", "temperate", "tropical"]
      >;
    }>
  >;
  readonly fiendishResilience: Schema.optionalKey<
    Schema.Struct<{
      readonly damageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>
  >;
  readonly bookOfShadowsPresence: Schema.optionalKey<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"onPerson">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"notOnPerson">;
        }>,
      ]
    >
  >;
  readonly spellSlotExpenditures: Schema.Tuple<readonly []>;
  readonly createdSpellSlots: Schema.Tuple<readonly []>;
}>;
export declare const FreshCharacterSheetProjectionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      hitPointMaximumReduction: Schema.Literal<0>;
      exhaustionLevel: Schema.Literal<0>;
      hitPoints: Schema.Struct<{
        readonly tag: Schema.Literal<"positive">;
        readonly currentHp: Schema.Number;
        readonly tempHp: Schema.Literal<0>;
      }>;
      conditions: Schema.Tuple<readonly []>;
      spentHitDice: Schema.Tuple<readonly []>;
      restFeatureUses: Schema.Tuple<readonly []>;
      resourceExpenditures: Schema.Tuple<readonly []>;
      heroicInspiration: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
      companion: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
      druidWildShapeKnownForms: Schema.optionalKey<
        Schema.Struct<{
          readonly statBlockIds: Schema.$Array<Schema.Trimmed>;
        }>
      >;
      druidCircleLand: Schema.optionalKey<
        Schema.Struct<{
          readonly land: Schema.Literals<
            readonly ["arid", "polar", "temperate", "tropical"]
          >;
        }>
      >;
      fiendishResilience: Schema.optionalKey<
        Schema.Struct<{
          readonly damageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
        }>
      >;
    }>,
    Schema.Struct<{
      readonly hitPointMaximumReduction: Schema.Literal<0>;
      readonly exhaustionLevel: Schema.Literal<0>;
      readonly hitPoints: Schema.Struct<{
        readonly tag: Schema.Literal<"positive">;
        readonly currentHp: Schema.Number;
        readonly tempHp: Schema.Literal<0>;
      }>;
      readonly conditions: Schema.Tuple<readonly []>;
      readonly spentHitDice: Schema.Tuple<readonly []>;
      readonly restFeatureUses: Schema.Tuple<readonly []>;
      readonly resourceExpenditures: Schema.Tuple<readonly []>;
      readonly heroicInspiration: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
      readonly companion: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
      readonly druidWildShapeKnownForms: Schema.optionalKey<
        Schema.Struct<{
          readonly statBlockIds: Schema.$Array<Schema.Trimmed>;
        }>
      >;
      readonly druidCircleLand: Schema.optionalKey<
        Schema.Struct<{
          readonly land: Schema.Literals<
            readonly ["arid", "polar", "temperate", "tropical"]
          >;
        }>
      >;
      readonly fiendishResilience: Schema.optionalKey<
        Schema.Struct<{
          readonly damageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
        }>
      >;
      readonly bookOfShadowsPresence: Schema.optionalKey<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"onPerson">;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"notOnPerson">;
            }>,
          ]
        >
      >;
      readonly spellSlotExpenditures: Schema.Tuple<readonly []>;
      readonly createdSpellSlots: Schema.Tuple<readonly []>;
    }>,
  ]
>;
export declare const CharacterSheetConstructionIssueSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly code: Schema.Literals<
        readonly [
          "hitPointStateInvalid",
          "temporaryHitPointsNotZero",
          "hitPointMaximumReductionNotZero",
          "exhaustionNotZero",
          "conditionsNotEmpty",
          "spentHitDiceNotEmpty",
          "restFeatureUsesNotEmpty",
          "resourceExpendituresNotEmpty",
          "heroicInspirationNotEmpty",
          "spellSlotStateUnexpected",
          "spellSlotStateInvalid",
          "pactSlotStateUnexpected",
          "pactSlotStateInvalid",
          "bookOfShadowsPresenceInvalid",
          "wildShapeKnownFormsUnexpected",
          "wildShapeKnownFormsRequired",
          "wildShapeKnownFormsInvalid",
          "druidCircleLandInvalid",
          "fiendishResilienceInvalid",
        ]
      >;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly code: Schema.Literals<
            readonly ["wildShapeKnownFormCountMismatch"]
          >;
        }>,
        Schema.Struct<{
          readonly code: Schema.Literals<
            readonly [
              "wildShapeKnownFormUnavailable",
              "wildShapeKnownFormWrongCreatureType",
              "wildShapeKnownFormChallengeRatingExceeded",
              "wildShapeKnownFormFlySpeedForbidden",
            ]
          >;
          readonly statBlockId: Schema.Trimmed;
        }>,
      ]
    >,
  ]
>;
