// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-saving-throw-bonus
import {
  WORN_ITEM_BONUSES,
  type WornItem,
  type WornItemBenefit,
} from "@dnd/shared-algebras/worn-item-algebra";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Match, Option, Result, Schema } from "effect";

import { itemInstanceLacksAttunement } from "./character-build-attunement.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  nonEmptyReadonlyArray,
  type CharacterBuildOwnedItemInstance,
  type NonEmptyReadonlyArray,
  type UnitCatalog,
} from "./types.ts";

export type CharacterBuildWornItemIssue = {
  readonly tag:
    | "wornItemHeld"
    | "wornItemNotOwned"
    | "wornItemRepeated"
    | "wornItemUnsupported";
  readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
};

const WornItemBonusDeltaSchema = Schema.Struct({
  kind: Schema.Literal("fixed_dice"),
  dice: Schema.Literals(WORN_ITEM_BONUSES),
  dieSize: Schema.Literal(1),
  sign: Schema.Literal("+"),
});
const WornArmorClassGrantSchema = Schema.Struct({
  kind: Schema.Literal("modify_ac"),
  delta: WornItemBonusDeltaSchema,
});
const WornSavingThrowGrantSchema = Schema.Struct({
  kind: Schema.Literal("modify_roll_numeric"),
  delta: WornItemBonusDeltaSchema,
  on: Schema.Tuple([Schema.Literal("saving_throw")]),
});
const WornItemMechanicsSchema = Schema.Union([
  Schema.Struct({
    family: Schema.Literal("passive"),
    condition: Schema.Struct({ kind: Schema.Literal("wearing_item") }),
    grants: Schema.NonEmptyArray(
      Schema.Union([WornArmorClassGrantSchema, WornSavingThrowGrantSchema]),
    ),
  }),
  Schema.Struct({
    family: Schema.Literal("passive"),
    condition: Schema.Struct({
      kind: Schema.Literal("all_of"),
      predicates: Schema.Tuple([
        Schema.Struct({ kind: Schema.Literal("wearing_item") }),
        Schema.Struct({ kind: Schema.Literal("unarmored") }),
        Schema.Struct({ kind: Schema.Literal("not_wielding_shield") }),
      ]),
    }),
    grants: Schema.NonEmptyArray(WornArmorClassGrantSchema),
  }),
]);
const decodeWornItemMechanics = Schema.decodeUnknownOption(
  WornItemMechanicsSchema,
  { onExcessProperty: "error" },
);

/**
 * The benefits of a magic item that works while it is worn, or undefined for
 * any other Unit and for one with a mechanic that doesn't run.
 */
export function wornItemDefinitionBenefits(
  unit: UnitRecord,
): ReadonlyNonEmptyArray<WornItemBenefit> | undefined {
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    unit.destruction.kind !== "none"
  )
    return undefined;
  const mechanics = Option.getOrUndefined(
    decodeWornItemMechanics(unit.mechanics),
  );
  if (mechanics === undefined) return undefined;
  const requires =
    mechanics.condition.kind === "all_of"
      ? { requires: "noArmorOrShield" as const }
      : {};
  const benefit = (grant: (typeof mechanics.grants)[number]): WornItemBenefit =>
    Match.value(grant).pipe(
      Match.when({ kind: "modify_ac" }, ({ delta }) => ({
        kind: "armorClassBonus" as const,
        bonus: delta.dice,
        ...requires,
      })),
      Match.when({ kind: "modify_roll_numeric" }, ({ delta }) => ({
        kind: "savingThrowBonus" as const,
        bonus: delta.dice,
      })),
      Match.exhaustive,
    );
  const [first, ...rest] = mechanics.grants;
  return [benefit(first), ...rest.map(benefit)];
}

/**
 * The magic items the character wears, or what is wrong with the loadout's
 * list of them. How many rings, cloaks or bracers fit at once is the table's
 * call: SRD 5.2.1 equipment.md "Multiple Items of the Same Kind" says what a
 * creature "can't normally wear" and that the "GM might make exceptions".
 */
export function characterBuildWornItems(input: {
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly WornItem[],
  NonEmptyReadonlyArray<CharacterBuildWornItemIssue>
> {
  const { heldItem, wornItems = [] } = input.equipment.loadout;
  const worn: WornItem[] = [];
  const issues: CharacterBuildWornItemIssue[] = [];
  for (const instanceId of new Set(wornItems)) {
    if (wornItems.filter((listed) => listed === instanceId).length > 1)
      issues.push({ tag: "wornItemRepeated", instanceId });
    if (instanceId === heldItem?.instanceId)
      issues.push({ tag: "wornItemHeld", instanceId });
    const item = wornItem({ ...input, instanceId });
    if (Result.isFailure(item)) issues.push(item.failure);
    else worn.push(item.success);
  }
  const failures = nonEmptyReadonlyArray(issues);
  return failures === undefined ? Result.succeed(worn) : Result.fail(failures);
}

function wornItem(input: {
  readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<WornItem, CharacterBuildWornItemIssue> {
  const { instanceId, equipment, unitLibrary } = input;
  const copy = equipment.owned.find(
    (item): item is CharacterBuildOwnedItemInstance =>
      item.kind === "itemInstance" && item.instanceId === instanceId,
  );
  if (copy === undefined)
    return Result.fail({ tag: "wornItemNotOwned", instanceId });
  const unit = Option.getOrUndefined(unitLibrary.getUnit(copy.definitionId));
  const benefits =
    unit === undefined ? undefined : wornItemDefinitionBenefits(unit);
  if (unit === undefined || benefits === undefined)
    return Result.fail({ tag: "wornItemUnsupported", instanceId });
  return Result.succeed({
    instanceId,
    unitId: copy.definitionId,
    benefits,
    ...(itemInstanceLacksAttunement({ unit, instanceId, equipment })
      ? { unattuned: true }
      : {}),
  });
}

export function characterBuildWornItemIssueMessage({
  tag,
  instanceId,
}: CharacterBuildWornItemIssue): string {
  return Match.value(tag).pipe(
    Match.when(
      "wornItemHeld",
      () => `Worn item instance ${instanceId} is also held in a hand.`,
    ),
    Match.when(
      "wornItemNotOwned",
      () => `Worn item instance ${instanceId} is not owned.`,
    ),
    Match.when(
      "wornItemRepeated",
      () => `Worn item instance ${instanceId} is worn twice.`,
    ),
    Match.when(
      "wornItemUnsupported",
      () =>
        `Owned item instance ${instanceId} has no supported benefits while worn.`,
    ),
    Match.exhaustive,
  );
}
