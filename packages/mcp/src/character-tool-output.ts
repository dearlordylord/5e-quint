import { JsonSerializableObjectSchema as JsonObjectSchema } from "./tool-content.ts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { EquippedWeaponBattleBlockersSchema } from "./equipped-weapon-battle-blockers.ts";
import { BenefitsLeftToTableSchema } from "./benefits-left-to-table.ts";
import { CharacterBattleSpellSupportSchema } from "./character-battle-spell-support-schema.ts";
import {
  CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
  SPELL_SLOT_SOURCE_VALUES,
  type CharacterSheetRetainedCompanionManifestation,
} from "@dnd/character-sheet-runtime";
import {
  RitualAttemptOrdinalSchema,
  FindFamiliarRitualProgressSchema,
  CharacterSheetRetainedCompanionId,
} from "@dnd/character-sheet-runtime";
import {
  CharacterItemAttunementSchema,
  WeaponWithDawnUseSchema,
} from "@dnd/character-creation-runtime";
import { UnitId } from "@dnd/shared/game-facts";
import { DRUID_CIRCLE_LAND_CHOICES } from "@dnd/surface/surface/types";
import {
  CONDITIONS,
  DAMAGE_TYPES,
  OwnedItemInstanceIdSchema,
} from "@dnd/shared/types";
import { Result, Schema } from "effect";

import { McpSessionSummarySchema } from "./session-snapshot-output.ts";
import {
  NonNegativeIntegerSchema,
  PositiveIntegerSchema,
} from "./integer-schemas.ts";

export {
  CreationDraftOutputSchema,
  CreationFinalizationSchema,
  FillCreationHolesOutputSchema,
  FinalizeCharacterOutputSchema,
} from "./character-creation-output-schema.ts";

const SpellSlotLevelSchema = PositiveIntegerSchema.pipe(
  Schema.check(Schema.isLessThanOrEqualTo(9)),
);
const ResourceExpenditureWithinCapacitySchemaBrand = Schema.brand(
  "ResourceExpenditureWithinCapacity",
);

function numericResourceField(
  input: unknown,
  field: string,
): number | undefined {
  if (typeof input !== "object" || input === null) return undefined;
  const value = Reflect.get(input, field);
  return typeof value === "number" ? value : undefined;
}

function resourceExpenditureWithinCapacity(input: unknown): boolean {
  if (typeof input !== "object" || input === null) return false;
  const count = numericResourceField(input, "count");
  const expended = numericResourceField(input, "expended");
  const total = numericResourceField(input, "total");
  const spent = numericResourceField(input, "spent");
  return (
    (count === undefined || expended === undefined || expended <= count) &&
    (total === undefined || spent === undefined || spent <= total)
  );
}

const ResourceExpenditureWithinCapacitySchemaCheck = <S extends Schema.Top>(
  schema: S,
) =>
  schema.pipe(
    Schema.check(
      Schema.makeFilter(resourceExpenditureWithinCapacity, {
        message: "Resource expenditure must not exceed its displayed capacity.",
      }),
    ),
    ResourceExpenditureWithinCapacitySchemaBrand,
  );
export const CHARACTER_SESSION_COMPANION_MANIFESTATION_TAGS = [
  "embodiedOutsideBattle",
  "temporarilyDismissed",
  "disappearedAtZeroHitPoints",
] as const satisfies ReadonlyArray<
  CharacterSheetRetainedCompanionManifestation["tag"]
>;
export type CharacterSessionCompanionManifestationTag =
  (typeof CHARACTER_SESSION_COMPANION_MANIFESTATION_TAGS)[number];
const CharacterSessionResourceOperationResultSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("spellAccessFreeCastSpent"),
    sourceUnitId: UnitId,
    spellId: UnitId,
  }),
  Schema.Struct({
    tag: Schema.Literal("limitedUseSpent"),
    unitId: UnitId,
  }),
  Schema.Struct({
    tag: Schema.Literal("monkUncannyMetabolismUsed"),
    martialArtsRoll: PositiveIntegerSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("fontOfMagicSpellSlotConvertedToSorceryPoints"),
    spellLevel: SpellSlotLevelSchema,
    spellSlotSource: Schema.optionalKey(
      Schema.Literals(SPELL_SLOT_SOURCE_VALUES),
    ),
  }),
  Schema.Struct({
    tag: Schema.Literal("fontOfMagicSorceryPointsConvertedToSpellSlot"),
    spellLevel: SpellSlotLevelSchema,
  }),
]);
export type CharacterSessionResourceOperationResult = Schema.Schema.Type<
  typeof CharacterSessionResourceOperationResultSchema
>;
const CharacterSheetSpellSlotDisplayRowSchema = Schema.Struct({
  spellLevel: PositiveIntegerSchema,
  count: NonNegativeIntegerSchema,
  expended: NonNegativeIntegerSchema,
}).pipe(ResourceExpenditureWithinCapacitySchemaCheck);
const CharacterSheetPactSlotDisplayRowSchema = Schema.Struct({
  slotLevel: PositiveIntegerSchema,
  count: NonNegativeIntegerSchema,
  expended: NonNegativeIntegerSchema,
}).pipe(ResourceExpenditureWithinCapacitySchemaCheck);
const CharacterSheetHitDieDisplayRowSchema = Schema.Struct({
  classUnitId: UnitId,
  dieSize: PositiveIntegerSchema,
  total: PositiveIntegerSchema,
  spent: NonNegativeIntegerSchema,
}).pipe(ResourceExpenditureWithinCapacitySchemaCheck);
const CharacterSheetUnitResourceDisplayRowSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("layOnHandsHealingPool"),
    unitId: UnitId,
    count: NonNegativeIntegerSchema,
    expended: NonNegativeIntegerSchema,
  }).pipe(ResourceExpenditureWithinCapacitySchemaCheck),
  Schema.Struct({
    tag: Schema.Literal("useCountResource"),
    unitId: UnitId,
    count: NonNegativeIntegerSchema,
    expended: NonNegativeIntegerSchema,
  }).pipe(ResourceExpenditureWithinCapacitySchemaCheck),
  Schema.Struct({
    tag: Schema.Literal("resourceRecovery"),
    unitId: UnitId,
    count: NonNegativeIntegerSchema,
    expended: NonNegativeIntegerSchema,
  }).pipe(ResourceExpenditureWithinCapacitySchemaCheck),
  Schema.Struct({
    tag: Schema.Literal("pointPoolResource"),
    unitId: UnitId,
    count: NonNegativeIntegerSchema,
    expended: NonNegativeIntegerSchema,
  }).pipe(ResourceExpenditureWithinCapacitySchemaCheck),
]);
const CharacterSheetSpellAccessFreeCastDisplayRowSchema = Schema.Struct({
  tag: Schema.Literal("spellAccessFreeCast"),
  sourceUnitId: UnitId,
  spellId: UnitId,
  count: NonNegativeIntegerSchema,
  expended: NonNegativeIntegerSchema,
}).pipe(ResourceExpenditureWithinCapacitySchemaCheck);
const CharacterSheetResourceDisplayRowSchema = Schema.Union([
  CharacterSheetUnitResourceDisplayRowSchema,
  CharacterSheetSpellAccessFreeCastDisplayRowSchema,
]);

export const CharacterSessionRowSchema = Schema.Union([
  Schema.Struct({
    characterId: Schema.String,
    status: Schema.Literal("available"),
    displayName: Schema.String,
    build: JsonObjectSchema,
    hitPoints: Schema.Struct({
      current: Schema.Finite,
      maximum: Schema.Finite,
      state: JsonObjectSchema,
    }),
    hitDice: Schema.Array(CharacterSheetHitDieDisplayRowSchema),
    spellSlots: Schema.optionalKey(
      Schema.Array(CharacterSheetSpellSlotDisplayRowSchema),
    ),
    pactSlots: Schema.optionalKey(CharacterSheetPactSlotDisplayRowSchema),
    resources: Schema.Array(CharacterSheetResourceDisplayRowSchema),
    companion: JsonObjectSchema,
  }),
  Schema.Struct({
    characterId: Schema.String,
    status: Schema.Literal("inBattle"),
    displayName: Schema.Null,
    build: JsonObjectSchema,
    battleId: Schema.String,
    companion: JsonObjectSchema,
  }),
]);
export const ListCharactersOutputSchema = Schema.Struct({
  characters: Schema.Array(CharacterSessionRowSchema),
  session: McpSessionSummarySchema,
});
const ShortRestInterruptionResultSchema = Schema.Literals([
  ...CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
]);
export const CharacterSessionOperationResultSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("shortRestCompleted"),
    restedTicks: NonNegativeIntegerSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("shortRestInterruptedNoBenefit"),
    interruption: ShortRestInterruptionResultSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("longRestCompleted"),
    restedTicks: NonNegativeIntegerSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("resolved"),
    elapsedTicks: NonNegativeIntegerSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("needsHoles"),
    holes: Schema.NonEmptyArray(JsonObjectSchema),
    elapsedTicks: NonNegativeIntegerSchema,
    remainingTicks: PositiveIntegerSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("invalid"),
    reason: Schema.Literal("invalidFill"),
    message: Schema.String,
  }),
  Schema.Struct({
    tag: Schema.Literal("magicItemGiven"),
    item: CharacterItemAttunementSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("dawnPassed"),
    recharged: Schema.Array(
      Schema.Union([
        Schema.Struct({
          instanceId: OwnedItemInstanceIdSchema,
          definitionId: UnitId,
          remaining: NonNegativeIntegerSchema,
        }),
        WeaponWithDawnUseSchema,
      ]),
    ),
  }),
  Schema.Struct({
    tag: Schema.Literal("dawnNeedsHoles"),
    holes: Schema.NonEmptyArray(JsonObjectSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("layOnHandsApplied"),
    sourceCharacterId: Schema.String,
    targetCharacterId: Schema.String,
  }),
  Schema.Struct({
    tag: Schema.Literal("spellRestBenefitApplied"),
    casterCharacterId: Schema.String,
    spellId: UnitId,
    castLevel: PositiveIntegerSchema,
    recipientCharacterIds: Schema.NonEmptyArray(Schema.String),
  }),
  CharacterSessionResourceOperationResultSchema,
]);
export const CharacterSessionSheetProjectionSchema = Schema.Struct({
  equippedWeaponBattleBlockers: EquippedWeaponBattleBlockersSchema,
  classSpellBattleSupport: CharacterBattleSpellSupportSchema,
  druidCircleLand: Schema.optionalKey(
    Schema.Struct({
      land: Schema.Literals(DRUID_CIRCLE_LAND_CHOICES),
      spellIds: Schema.Array(UnitId),
    }).annotate({
      description:
        "The Circle of the Land Druid's land and the Circle Spells it has prepared at its Druid level. The land can change when a Long Rest finishes.",
    }),
  ),
  benefitsLeftToTable: Schema.optionalKey(BenefitsLeftToTableSchema),
  currentHp: NonNegativeIntegerSchema,
  companion: Schema.Union([
    Schema.Struct({ tag: Schema.Literal("none") }),
    Schema.Struct({
      tag: Schema.Literal("retainedOneAtATime"),
      companion: Schema.Struct({
        companionId: Schema.String,
        manifestation: Schema.Struct({
          tag: Schema.Literals([
            ...CHARACTER_SESSION_COMPANION_MANIFESTATION_TAGS,
          ]),
          resolvedStatBlockId: Schema.String,
        }),
      }),
    }),
  ]),
  hitPointMaximum: NonNegativeIntegerSchema,
  hitDice: Schema.Array(CharacterSheetHitDieDisplayRowSchema),
  spellSlots: Schema.optionalKey(
    Schema.Array(CharacterSheetSpellSlotDisplayRowSchema),
  ),
  pactSlots: Schema.optionalKey(CharacterSheetPactSlotDisplayRowSchema),
  resources: Schema.Array(CharacterSheetResourceDisplayRowSchema),
  passiveDefenses: Schema.Struct({
    damageResistances: Schema.Array(Schema.Literals(DAMAGE_TYPES)),
    damageImmunities: Schema.Array(Schema.Literals(DAMAGE_TYPES)),
    conditionImmunities: Schema.Array(Schema.Literals(CONDITIONS)).annotate({
      description:
        "A Paladin's Charmed (Aura of Devotion) and Frightened (Aura of Courage) stop while the Paladin is Incapacitated. Allies in the Aura of Protection share them.",
    }),
  }),
});

export type CharacterSessionSheetProjection = Schema.Schema.Type<
  typeof CharacterSessionSheetProjectionSchema
>;

export function parseCharacterSessionSheetProjection(
  candidate: Schema.Codec.Encoded<typeof CharacterSessionSheetProjectionSchema>,
): Result.Result<CharacterSessionSheetProjection, Schema.SchemaError> {
  return Schema.decodeResult(
    CharacterSessionSheetProjectionSchema,
    STRICT_OBJECT_PARSE_OPTIONS,
  )(candidate);
}

const ritualContractFields = {
  spellId: UnitId,
  spellcastingSourceUnitId: UnitId,
};
export const FindFamiliarRitualStateSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("idle"),
    ...ritualContractFields,
    requiredElapsedTicks:
      FindFamiliarRitualProgressSchema.fields.requiredElapsedTicks,
    expectedGeneration: RitualAttemptOrdinalSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("casting"),
    ...ritualContractFields,
    progress: FindFamiliarRitualProgressSchema,
    companionId: CharacterSheetRetainedCompanionId,
  }),
]);
export const FindFamiliarRitualOutcomeSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("casting"),
    progress: FindFamiliarRitualProgressSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("settled"),
    expectedGeneration: RitualAttemptOrdinalSchema,
    companionId: CharacterSheetRetainedCompanionId,
  }),
  Schema.Struct({
    tag: Schema.Literal("interrupted"),
    expectedGeneration: RitualAttemptOrdinalSchema,
    cause: Schema.Literals([
      "casterIncapacitated",
      "stoppedCasting",
      "stoppedReadingSpellbook",
      "concentrationBroken",
    ]),
  }),
]);
const CharacterSessionDetailSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("available"),
    characterId: Schema.String,
    displayName: Schema.String,
    build: JsonObjectSchema,
    sheetProjection: CharacterSessionSheetProjectionSchema,
    findFamiliarRitual: Schema.optionalKey(FindFamiliarRitualStateSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("inBattle"),
    characterId: Schema.String,
    displayName: Schema.String,
    battleId: Schema.String,
    build: JsonObjectSchema,
  }),
]);

export const CharacterSessionOperationOutputSchema = Schema.Union([
  Schema.Struct({
    result: FindFamiliarRitualOutcomeSchema,
    session: McpSessionSummarySchema,
  }),
  Schema.Struct({
    character: JsonObjectSchema,
    result: Schema.optionalKey(CharacterSessionOperationResultSchema),
    session: McpSessionSummarySchema,
  }),
  Schema.Struct({
    detail: CharacterSessionDetailSchema,
    session: McpSessionSummarySchema,
  }),
]);

export const CharacterSessionDetailOutputSchema = Schema.Struct({
  detail: CharacterSessionDetailSchema,
  session: McpSessionSummarySchema,
});

export {
  CharacterSessionQueryOutputSchema,
  type CharacterSessionQueryOutput,
} from "./character-session-query-tool-output.ts";

export type CharacterSessionRow = typeof CharacterSessionRowSchema.Type;
