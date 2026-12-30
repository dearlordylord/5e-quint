import { METAMAGIC_IN_BATTLE_INSTRUCTION } from "./metamagic-in-battle-instruction.ts";
import {
  CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
  CharacterSheetIdSchema,
  CharacterSheetRetainedCompanionId,
  SPELL_SLOT_SOURCE_VALUES,
} from "@dnd/character-sheet-runtime";
import type { CharacterSheetId } from "@dnd/character-sheet-runtime";
import {
  CharacterBuildClassLevelGainSchema,
  DRUID_WILD_SHAPE_UNIT_ID,
} from "@dnd/character-creation-runtime";
import { TIME_SPAN_UNITS } from "@dnd/shared/elapsed-time";
import { StatBlockId, UnitId } from "@dnd/shared/game-facts";
import {
  DAMAGE_TYPES,
  HeldOwnedItemSchema,
  OwnedItemInstanceIdSchema,
  WeaponGripSchema,
} from "@dnd/shared/types";
import { DRUID_CIRCLE_LAND_CHOICES } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import {
  FindFamiliarRitualArgsSchema,
  RetainedCompanionFormSelectionArgsSchema,
} from "./character-session-companion-operation-input.ts";
import {
  AttunementFocusArgsSchema,
  GiveMagicItemOperationArgsSchema,
  PassDawnOperationArgsSchema,
  RolledDiceFillArgsSchema,
} from "./character-session-magic-item-operation-input.ts";

const NonNegativeIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
);
const PositiveIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
);

const RestRecoveryArgsFields = {
  spendHitDice: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        classUnitId: UnitId,
        roll: PositiveIntegerSchema,
      }),
    ),
  ),
  spellSlotRecoveries: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        featureUnitId: UnitId,
        refundSpellSlots: Schema.NonEmptyArray(
          Schema.Struct({
            spellLevel: Schema.Number.pipe(
              Schema.check(
                Schema.isInt(),
                Schema.isGreaterThanOrEqualTo(1),
                Schema.isLessThanOrEqualTo(9),
              ),
            ),
            count: PositiveIntegerSchema,
          }),
        ),
      }),
    ),
  ),
  sorcerousRestoration: Schema.optionalKey(
    Schema.Struct({
      recoverSorceryPoints: PositiveIntegerSchema,
    }),
  ),
} as const;

const LayOnHandsOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("applyLayOnHands"),
  targetCharacterId: CharacterSheetIdSchema,
  restoreHp: NonNegativeIntegerSchema,
  removePoisoned: Schema.Boolean,
});
const SpellRestBenefitRecipientArgsSchema = Schema.Struct({
  characterId: CharacterSheetIdSchema,
  eligibility: Schema.Struct({
    remainedWithinRangeForEntireCasting: Schema.Literal(true),
  }),
  healingRolls: Schema.Array(PositiveIntegerSchema),
  ...RestRecoveryArgsFields,
});
const SpellRestBenefitOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("applySpellRestBenefit"),
  spellId: UnitId,
  castLevel: PositiveIntegerSchema.pipe(
    Schema.check(Schema.isLessThanOrEqualTo(9)),
  ),
  spellSlotSource: Schema.optionalKey(
    Schema.Literals(SPELL_SLOT_SOURCE_VALUES),
  ),
  recipients: Schema.NonEmptyArray(SpellRestBenefitRecipientArgsSchema),
});

const RetainedCompanionSourceArgsSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("spellSlotSpellCast"),
    spellId: UnitId,
    spellLevel: Schema.Number.pipe(
      Schema.check(
        Schema.isInt(),
        Schema.isGreaterThanOrEqualTo(1),
        Schema.isLessThanOrEqualTo(9),
      ),
    ),
  }),
  Schema.Struct({
    tag: Schema.Literal("bookOfShadowsRitualSpell"),
    spellId: UnitId,
    spellcastingSourceUnitId: UnitId,
    tableCompletedRitual: Schema.Struct({
      readOnPersonBook: Schema.Literal(true),
      completedRequiredCastingTimeAndMagicActions: Schema.Literal(true),
      maintainedConcentration: Schema.Literal(true),
      suppliedComponentsAndConsumedRequiredMaterial: Schema.Literal(true),
      fulfilledEffectPlacement: Schema.Literal(true),
    }),
  }),
  Schema.Struct({
    tag: Schema.Literal("invocationSpellAccess"),
    spellId: UnitId,
  }),
  Schema.Struct({
    tag: Schema.Literal("classFeatureSpellCast"),
    featureUnitId: UnitId,
    spend: Schema.Union([
      Schema.Struct({
        tag: Schema.Literal("spellSlot"),
        spellLevel: Schema.Number.pipe(
          Schema.check(
            Schema.isInt(),
            Schema.isGreaterThanOrEqualTo(1),
            Schema.isLessThanOrEqualTo(9),
          ),
        ),
      }),
      Schema.Struct({
        tag: Schema.Literal("useCountResource"),
        resourceUnitId: UnitId,
      }),
    ]),
  }),
]);
const RetainOneAtATimeCompanionOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("retainOneAtATimeCompanion"),
  companionId: CharacterSheetRetainedCompanionId,
  source: RetainedCompanionSourceArgsSchema,
  selectedForm: RetainedCompanionFormSelectionArgsSchema,
  creatureTypeOverrideChoiceId: Schema.optionalKey(
    Schema.Trimmed.check(Schema.isNonEmpty()),
  ),
});
const AdvanceClassLevelOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("advanceClassLevel"),
  levelGain: CharacterBuildClassLevelGainSchema,
  druidCircleLandChoice: Schema.optionalKey(
    Schema.Literals(DRUID_CIRCLE_LAND_CHOICES),
  ),
  druidWildShapeKnownFormStatBlockIds: Schema.optionalKey(
    Schema.Array(StatBlockId),
  ),
  fiendishResilienceDamageType: Schema.optionalKey(
    Schema.Literals(DAMAGE_TYPES),
  ),
}).annotate({
  description: [
    "A gain refused for its gainedChoices lists the open ones in details.openChoices: finish each gainedChoice with as many of its options as its cardinality asks and submit it in levelGain.gainedChoices, until none is left.",
    "A Bard, Cleric, Druid or Sorcerer level that raises cantripCount must name the new cantrips in levelGain.preparedSpellcasting.gainedCantrips. inspect_catalog_unit on the class Unit returns cantripCount and preparedSpellCount for each level (spellcasting.spellcastingProgression) and the cantrip list (spellcasting.cantripAccess.spellIds).",
    "A Sorcerer level that gains Metamagic options names them in levelGain.metamagic.gainedOptions.",
    "At the level gain, choose druidCircleLandChoice when Circle of the Land is gained, fiendishResilienceDamageType other than Force when Fiendish Resilience is gained, and druidWildShapeKnownFormStatBlockIds when Wild Shape is gained or its known-form count increases. These choices do not complete a rest or restore spent resources.",
    `druidWildShapeKnownFormStatBlockIds is the complete list: the forms the Druid already knows and the new ones. inspect_catalog_unit on ${DRUID_WILD_SHAPE_UNIT_ID} returns their count, maximum Challenge Rating and Fly Speed rule for each Druid level. list_stat_blocks finds the forms, and inspect_stat_block shows their Challenge Rating and speeds.`,
    METAMAGIC_IN_BATTLE_INSTRUCTION,
  ].join(" "),
});
const ReplaceDruidWildShapeKnownFormOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("replaceDruidWildShapeKnownForm"),
  replacement: Schema.Struct({
    replaceStatBlockId: StatBlockId,
    selectedStatBlockId: StatBlockId,
  }),
});

const EquipmentItemReferenceSchema = Schema.Trimmed.check(Schema.isNonEmpty());
const EquipmentLoadoutPatchSchema = Schema.Struct({
  heldItem: Schema.optionalKey(Schema.NullOr(HeldOwnedItemSchema)),
  armor: Schema.optionalKey(Schema.NullOr(EquipmentItemReferenceSchema)),
  shield: Schema.optionalKey(Schema.NullOr(EquipmentItemReferenceSchema)),
  weapon: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({
        itemId: EquipmentItemReferenceSchema,
        grip: WeaponGripSchema,
      }),
    ),
  ),
  offHandWeapon: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({
        itemId: EquipmentItemReferenceSchema,
      }),
    ),
  ),
  wornItems: Schema.optionalKey(
    Schema.NullOr(Schema.NonEmptyArray(OwnedItemInstanceIdSchema)),
  ),
});
const SetEquipmentLoadoutOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("setEquipmentLoadout"),
  loadout: EquipmentLoadoutPatchSchema,
});

const LongRestTimingArgsSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("noPriorLongRest"),
  }),
  Schema.Struct({
    tag: Schema.Literal("elapsedSinceLastLongRest"),
    elapsedTicks: NonNegativeIntegerSchema,
  }),
]);

const ShortRestInterruptionArgsSchema = Schema.Literals([
  ...CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
]);
const LongRestInterruptionArgsSchema = Schema.Union([
  ShortRestInterruptionArgsSchema,
  Schema.Struct({
    tag: Schema.Literal("physicalExertion"),
    durationTicks: NonNegativeIntegerSchema,
  }),
]);

const WeaponMasteryReselectionArgsSchema = Schema.Struct({
  featureUnitId: UnitId,
  selectedWeaponUnitIds: Schema.NonEmptyArray(UnitId),
});

const CalendarTimeDurationArgsSchema = Schema.Struct({
  kind: Schema.Literal("timeSpan"),
  unit: Schema.Literals(TIME_SPAN_UNITS),
  amount: PositiveIntegerSchema,
});

const FiendishResilienceDamageTypeArgsSchema = Schema.optionalKey(
  Schema.Literals(DAMAGE_TYPES).annotate({
    description:
      "The damage type, other than Force, that Fiendish Resilience resists from this rest on. Required when the character has the feature and no type yet; without it the current type stays.",
  }),
);
const CompleteShortRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("completeShortRest"),
  preparedSpellReplacement: Schema.optionalKey(
    Schema.Struct({
      spellcastingSourceUnitId: UnitId,
      removedSpellUnitId: UnitId,
      addedSpellUnitId: UnitId,
    }),
  ),
  restedTicks: NonNegativeIntegerSchema,
  fiendishResilienceDamageType: FiendishResilienceDamageTypeArgsSchema,
  attunementFocus: Schema.optionalKey(AttunementFocusArgsSchema),
  ...RestRecoveryArgsFields,
});
const InterruptShortRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("interruptShortRest"),
  interruption: ShortRestInterruptionArgsSchema,
});
const LongRestCompletionChoiceFields = {
  preparedSpellReplacements: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        spellcastingSourceUnitId: UnitId,
        replacements: Schema.NonEmptyArray(
          Schema.Struct({
            removedSpellUnitId: UnitId,
            addedSpellUnitId: UnitId,
          }),
        ),
      }),
    ),
  ),
  weaponMasteryReselections: Schema.optionalKey(
    Schema.NonEmptyArray(WeaponMasteryReselectionArgsSchema),
  ),
  druidWildShapeKnownFormReplacement: Schema.optionalKey(
    Schema.Struct({
      replaceStatBlockId: StatBlockId,
      selectedStatBlockId: StatBlockId,
    }),
  ),
  druidCircleLandChoice: Schema.optionalKey(
    Schema.Literals(DRUID_CIRCLE_LAND_CHOICES),
  ),
  fiendishResilienceDamageType: FiendishResilienceDamageTypeArgsSchema,
} as const;
const LongRestCompletionArgsFields = {
  restedTicks: NonNegativeIntegerSchema,
  ...LongRestCompletionChoiceFields,
} as const;
const LongRestResumptionCompletionArgsFields = {
  cumulativeRestedTicks: NonNegativeIntegerSchema,
  ...LongRestCompletionChoiceFields,
} as const;
const LongRestStartArgsFields = {
  timing: LongRestTimingArgsSchema,
  method: Schema.optionalKey(
    Schema.Literal("trancelikeMeditation").annotate({
      description:
        "The character spends the rested time in Trance granted by an earned species trait.",
    }),
  ),
} as const;
const CompleteLongRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("completeLongRest"),
  ...LongRestStartArgsFields,
  ...LongRestCompletionArgsFields,
});
const LongRestInterruptionSegmentArgsSchema = Schema.Struct({
  cumulativeRestedTicks: NonNegativeIntegerSchema,
  interruption: LongRestInterruptionArgsSchema,
  ...RestRecoveryArgsFields,
});
const InterruptLongRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("interruptLongRest"),
  ...LongRestStartArgsFields,
  interruptionSegments: Schema.NonEmptyArray(
    LongRestInterruptionSegmentArgsSchema,
  ),
  completion: Schema.Struct(LongRestResumptionCompletionArgsFields),
});
const PassCalendarTimeOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("passCalendarTime"),
  duration: CalendarTimeDurationArgsSchema,
  fills: Schema.Array(RolledDiceFillArgsSchema),
});
const SpellSlotLevelSchema = PositiveIntegerSchema.pipe(
  Schema.check(Schema.isLessThanOrEqualTo(9)),
);
const SpendSpellAccessFreeCastOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("spendSpellAccessFreeCast"),
  sourceUnitId: UnitId,
  spellId: UnitId,
});
const SpendLimitedUseOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("spendLimitedUse"),
  unitId: UnitId.annotate({
    description:
      "The feature whose use to spend outside a Battle: barbarian_rage, sorcerer_innate_sorcery, orc_adrenaline_rush, species_dragonborn_draconic_flight, species_goliath_large_form, species_goliath_giant_ancestry (Cloud's Jaunt only) or species_dwarf_stonecunning. The sheet keeps Temporary Hit Points it grants; the table tracks its other benefits. They don't carry into a Battle: to have them there, start the Battle first and use the feature in it.",
  }),
});
const UseMonkUncannyMetabolismWhenRollingInitiativeOperationArgsSchema =
  Schema.Struct({
    kind: Schema.Literal("useMonkUncannyMetabolismWhenRollingInitiative"),
    martialArtsRoll: PositiveIntegerSchema,
  });
const ConvertFontOfMagicSpellSlotToSorceryPointsOperationArgsSchema =
  Schema.Struct({
    kind: Schema.Literal("convertFontOfMagicSpellSlotToSorceryPoints"),
    spellLevel: SpellSlotLevelSchema,
    spellSlotSource: Schema.optionalKey(
      Schema.Literals(SPELL_SLOT_SOURCE_VALUES),
    ),
  });
const ConvertFontOfMagicSorceryPointsToSpellSlotOperationArgsSchema =
  Schema.Struct({
    kind: Schema.Literal("convertFontOfMagicSorceryPointsToSpellSlot"),
    spellLevel: SpellSlotLevelSchema,
  });
export const CHARACTER_SESSION_OPERATION_SCHEMAS = {
  findFamiliarRitual: FindFamiliarRitualArgsSchema,
  retainOneAtATimeCompanion: RetainOneAtATimeCompanionOperationArgsSchema,
  applyLayOnHands: LayOnHandsOperationArgsSchema,
  applySpellRestBenefit: SpellRestBenefitOperationArgsSchema,
  advanceClassLevel: AdvanceClassLevelOperationArgsSchema,
  replaceDruidWildShapeKnownForm:
    ReplaceDruidWildShapeKnownFormOperationArgsSchema,
  setEquipmentLoadout: SetEquipmentLoadoutOperationArgsSchema,
  giveMagicItem: GiveMagicItemOperationArgsSchema,
  completeShortRest: CompleteShortRestOperationArgsSchema,
  interruptShortRest: InterruptShortRestOperationArgsSchema,
  completeLongRest: CompleteLongRestOperationArgsSchema,
  interruptLongRest: InterruptLongRestOperationArgsSchema,
  passCalendarTime: PassCalendarTimeOperationArgsSchema,
  passDawn: PassDawnOperationArgsSchema,
  spendSpellAccessFreeCast: SpendSpellAccessFreeCastOperationArgsSchema,
  spendLimitedUse: SpendLimitedUseOperationArgsSchema,
  useMonkUncannyMetabolismWhenRollingInitiative:
    UseMonkUncannyMetabolismWhenRollingInitiativeOperationArgsSchema,
  convertFontOfMagicSpellSlotToSorceryPoints:
    ConvertFontOfMagicSpellSlotToSorceryPointsOperationArgsSchema,
  convertFontOfMagicSorceryPointsToSpellSlot:
    ConvertFontOfMagicSorceryPointsToSpellSlotOperationArgsSchema,
} as const;
const CharacterSessionOperationArgsSchema = Schema.Union(
  Object.values(CHARACTER_SESSION_OPERATION_SCHEMAS),
);
export const ApplyCharacterSessionOperationArgsSchema = Schema.Struct({
  characterId: CharacterSheetIdSchema.annotate({
    description:
      "Character Session id from finalize_character or list_characters in this Play Session. The character must be available outside Battle; for healing operations this is the source character.",
  }),
  operation: CharacterSessionOperationArgsSchema.annotate({
    description:
      "For an interrupted Long Rest, submit every interruption segment and the final completion together with strictly increasing cumulativeRestedTicks; no intermediate rest is retained. All referenced characters must belong to this Play Session and be available outside Battle.",
  }),
});

type ApplyCharacterSessionOperationArgs = Schema.Schema.Type<
  typeof ApplyCharacterSessionOperationArgsSchema
>;
type CharacterSessionOperationArgs =
  ApplyCharacterSessionOperationArgs["operation"];

export type ApplyCharacterSessionOperationToolInput = {
  readonly characterId: CharacterSheetId;
  readonly operation: CharacterSessionOperationArgs;
};
