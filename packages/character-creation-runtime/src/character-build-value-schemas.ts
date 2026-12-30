import {
  CharacterClassLevelSchema,
  STANDARD_LANGUAGES,
  UnitId as UnitIdSchema,
  type CharacterStartingLanguages,
} from "@dnd/shared/game-facts";
import {
  AbilityScore,
  DAMAGE_TYPES,
  HeldOwnedItemSchema,
  OwnedItemInstanceIdSchema,
  ResourceCount,
  WeaponGripSchema,
} from "@dnd/shared/types";
import { hasDuplicateStructuralValues } from "@dnd/shared/structural-value";
import { Schema } from "effect";
import {
  CHARACTER_BUILD_TOOL_PROFICIENCY_IDS,
  CHARACTER_EQUIPMENT_ITEM_SLOTS,
  CHARACTER_SPELLCASTING_FOCUS_KINDS,
  LOADOUT_SLOTS,
  UNIT_CHOICE_KEYS,
  type CharacterEquipmentItemIdText,
  type CharacterEquipmentItemSlot,
} from "./types.ts";

export { CreationChoiceOptionIdSchema } from "./types.ts";
export const PositiveIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("PositiveInteger"),
);
export const AbilityScoreAssignmentSchema = Schema.Struct({
  str: AbilityScore,
  dex: AbilityScore,
  con: AbilityScore,
  int: AbilityScore,
  wis: AbilityScore,
  cha: AbilityScore,
});
export const OriginLanguagesSchema = Schema.Tuple([
  Schema.Literal("Common").annotate({
    message: "origin languages must contain Common and two others",
  }),
  Schema.Literals(STANDARD_LANGUAGES),
  Schema.Literals(STANDARD_LANGUAGES),
]).pipe(
  Schema.refine(
    (languages): languages is CharacterStartingLanguages =>
      !hasDuplicateStructuralValues(languages),
    {
      message: "origin languages must contain Common and two others",
      toJsonSchema: () => ({ minItems: 3, maxItems: 3, uniqueItems: true }),
    },
  ),
);
export const UnitChoiceSourceSchema = Schema.Struct({
  tag: Schema.Literal("unitChoice"),
  unitId: UnitIdSchema.pipe(Schema.brand("UnitChoiceSourceUnitId")),
  choiceKey: Schema.Literals(UNIT_CHOICE_KEYS),
  grantLevel: Schema.optionalKey(CharacterClassLevelSchema),
});
export const LoadoutSourceSchema = Schema.Struct({
  tag: Schema.Literal("loadout"),
  equipmentUnitId: UnitIdSchema.pipe(Schema.brand("LoadoutEquipmentUnitId")),
  slot: Schema.Literals(LOADOUT_SLOTS),
});
const nonBlankText = Schema.NonEmptyString.pipe(
  Schema.check(Schema.isPattern(/\S/)),
);

function characterEquipmentItemIdSchema<
  const Slot extends CharacterEquipmentItemSlot,
>(...slots: readonly Slot[]) {
  // Accepts what parseCharacterEquipmentItemId parses: a Unit id without "+",
  // then an optional "+" and magic variant id, neither blank nor padded.
  const itemIdPattern = new RegExp(
    `^(?:${slots.join("|")}):(?=\\S)[^+]*[^\\s+](?:\\+(?=\\S)[\\s\\S]*\\S)?$`,
  );
  return Schema.String.pipe(
    Schema.refine(
      (value): value is CharacterEquipmentItemIdText<Slot> =>
        itemIdPattern.test(value),
      {
        message: "invalid Character Equipment Item id",
        toJsonSchema: () => ({ pattern: itemIdPattern.source }),
      },
    ),
    Schema.brand("CharacterEquipmentItemId"),
  );
}
const anyEquipmentItemId = characterEquipmentItemIdSchema(
  ...CHARACTER_EQUIPMENT_ITEM_SLOTS,
);

export const DawnOccurrenceIdSchema = Schema.Trimmed.check(
  Schema.isNonEmpty(),
).pipe(Schema.brand("DawnOccurrenceId"));
export type DawnOccurrenceId = typeof DawnOccurrenceIdSchema.Type;

const DAWN_OCCURRENCE_ORIGINS = ["localDawn", "gmSubstitute"] as const;
export const CheckedDawnOccurrenceSchema = Schema.Struct({
  occurrenceId: DawnOccurrenceIdSchema,
  origin: Schema.Literals(DAWN_OCCURRENCE_ORIGINS),
});

/**
 * The calling table or time owner attests that this identified local dawn
 * occurred, or that the GM's substitute occurred where dawn does not.
 */
export type CheckedDawnOccurrence = typeof CheckedDawnOccurrenceSchema.Type;

export const OwnedItemInstanceSchema = Schema.Struct({
  kind: Schema.Literal("itemInstance"),
  instanceId: OwnedItemInstanceIdSchema,
  definitionId: UnitIdSchema,
  remaining: ResourceCount.check(
    Schema.isLessThanOrEqualTo(Number.MAX_SAFE_INTEGER),
  ),
  dawnRecharge: Schema.optionalKey(
    Schema.Struct({
      poolId: Schema.Trimmed.check(Schema.isNonEmpty()).pipe(
        Schema.brand("ItemChargePoolId"),
      ),
      consumedOccurrenceIds: Schema.NonEmptyArray(DawnOccurrenceIdSchema).check(
        Schema.isUnique(),
      ),
    }),
  ),
  // The damage type the GM gave this copy of an item whose record leaves it
  // open: SRD 5.2.1 magic-items.md "Ring of Resistance", "The gemstone in the
  // ring indicates the type, which the GM chooses or determines randomly".
  damageType: Schema.optionalKey(Schema.Literals(DAMAGE_TYPES)),
});

export const CharacterItemAttunementSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("itemInstance"),
    instanceId: OwnedItemInstanceIdSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("catalogItem"),
    itemId: anyEquipmentItemId,
  }),
]);

/**
 * An owned weapon with a use that returns at dawn, how many of its copies have
 * spent it, and the dawns that already gave it back.
 */
export const WeaponDawnUseSchema = Schema.Struct({
  itemId: anyEquipmentItemId,
  spentCopies: ResourceCount.check(
    Schema.isLessThanOrEqualTo(Number.MAX_SAFE_INTEGER),
  ),
  consumedOccurrenceIds: Schema.Array(DawnOccurrenceIdSchema).check(
    Schema.isUnique(),
  ),
});

/** Such a weapon, and how many of its copies have their use. */
export const WeaponWithDawnUseSchema = Schema.Struct({
  itemId: anyEquipmentItemId,
  readyCopies: ResourceCount,
});

export const RetainedCharacterEquipmentSchema = Schema.Struct({
  owned: Schema.Array(
    Schema.Union([
      OwnedItemInstanceSchema,
      Schema.Struct({
        kind: Schema.Literal("catalogItem"),
        itemId: anyEquipmentItemId,
        quantity: PositiveIntegerSchema,
      }),
      Schema.Struct({
        kind: Schema.Literal("authoredCatalogItem"),
        itemId: anyEquipmentItemId,
        authoredItemId: nonBlankText,
        spellcastingFocusKind: Schema.Literals(
          CHARACTER_SPELLCASTING_FOCUS_KINDS,
        ),
        quantity: PositiveIntegerSchema,
      }),
      Schema.Struct({
        kind: Schema.Literal("authoredStartingItem"),
        itemName: nonBlankText,
        quantity: PositiveIntegerSchema,
      }),
      Schema.Struct({
        kind: Schema.Literal("selectedToolItem"),
        toolProficiencyId: Schema.Literals(
          CHARACTER_BUILD_TOOL_PROFICIENCY_IDS,
        ).pipe(Schema.brand("ToolProficiencyId")),
        quantity: PositiveIntegerSchema,
      }),
    ]),
  ),
  loadout: Schema.Struct({
    heldItem: Schema.optionalKey(HeldOwnedItemSchema),
    armor: Schema.optionalKey(characterEquipmentItemIdSchema("armor")),
    shield: Schema.optionalKey(characterEquipmentItemIdSchema("shield")),
    weapon: Schema.optionalKey(
      Schema.Struct({
        itemId: characterEquipmentItemIdSchema("main"),
        grip: WeaponGripSchema,
      }),
    ),
    offHandWeapon: Schema.optionalKey(
      Schema.Struct({ itemId: characterEquipmentItemIdSchema("off") }),
    ),
    /** The owned magic items the character wears. Omission means none. */
    wornItems: Schema.optionalKey(
      Schema.NonEmptyArray(OwnedItemInstanceIdSchema),
    ),
  }),
  /** The owned items the character is attuned to. Omission means none. */
  attunements: Schema.optionalKey(
    Schema.NonEmptyArray(CharacterItemAttunementSchema),
  ),
  /** The weapons whose use returns at dawn. Omission means none is spent. */
  weaponDawnUses: Schema.optionalKey(Schema.NonEmptyArray(WeaponDawnUseSchema)),
});
