// KERNEL-COVERAGE: runtime-owner SHEET.ITEM.WEAPON_DAWN_USE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.thrown-weapon-bolt
// A magic weapon whose property works once until the next dawn. SRD 5.2.1
// magic-items.md "Javelin of Lightning": "This property can't be used again
// until the next dawn." Copies of one weapon share an item reference, so the
// equipment says how many of them have spent their use.
import { resourceCount } from "@dnd/shared/types";
import { Match, Result, Schema } from "effect";

import {
  equipmentItemMagicVariant,
  ownedCopiesQuantity,
  sameEquipmentItemStock,
} from "./character-build-attunement.ts";
import {
  CheckedDawnOccurrenceSchema,
  type CheckedDawnOccurrence,
  type DawnOccurrenceId,
  type WeaponDawnUseSchema,
  type WeaponWithDawnUseSchema,
} from "./character-build-value-schemas.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import type { CharacterEquipmentItemId, UnitCatalog } from "./types.ts";

const isCheckedDawnOccurrence = Schema.is(CheckedDawnOccurrenceSchema);

type WeaponDawnUse = typeof WeaponDawnUseSchema.Type;
type EquipmentDawnUses = Pick<RetainedCharacterEquipment, "weaponDawnUses">;

export type WeaponWithDawnUse = typeof WeaponWithDawnUseSchema.Type;

type WeaponDawnUseOwnerIssue = {
  readonly tag: "weaponDawnUseNotOwned" | "weaponDawnUseUnsupported";
  readonly itemId: CharacterEquipmentItemId;
};

export type CharacterBuildWeaponDawnUseIssue =
  | WeaponDawnUseOwnerIssue
  | {
      readonly tag: "weaponDawnUseRepeated";
      readonly itemId: CharacterEquipmentItemId;
    }
  | {
      readonly tag: "weaponDawnUseAboveQuantity";
      readonly itemId: CharacterEquipmentItemId;
      readonly spentCopies: number;
      readonly quantity: number;
    };

/** Why the equipment can't have these spent uses: one record for each owned weapon. */
export function characterBuildWeaponDawnUseIssues(input: {
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): readonly CharacterBuildWeaponDawnUseIssue[] {
  const { equipment, unitLibrary } = input;
  const uses = equipment.weaponDawnUses ?? [];
  return uses.flatMap(
    ({ itemId, spentCopies }, index): CharacterBuildWeaponDawnUseIssue[] => {
      const owner = weaponDawnUseOwnerIssue(equipment, itemId, unitLibrary);
      if (owner !== undefined) return [owner];
      const quantity = ownedCopiesQuantity(equipment.owned, itemId);
      const repeated = uses
        .slice(0, index)
        .some((earlier) => sameEquipmentItemStock(earlier.itemId, itemId));
      return [
        ...(repeated
          ? [{ tag: "weaponDawnUseRepeated" as const, itemId }]
          : []),
        ...(spentCopies > quantity
          ? [
              {
                tag: "weaponDawnUseAboveQuantity" as const,
                itemId,
                spentCopies,
                quantity,
              },
            ]
          : []),
      ];
    },
  );
}

function weaponDawnUseOwnerIssue(
  { owned }: Pick<RetainedCharacterEquipment, "owned">,
  itemId: CharacterEquipmentItemId,
  unitLibrary: UnitCatalog,
): WeaponDawnUseOwnerIssue | undefined {
  if (ownedCopiesQuantity(owned, itemId) === 0)
    return { tag: "weaponDawnUseNotOwned", itemId };
  return hasDawnUse(itemId, unitLibrary)
    ? undefined
    : { tag: "weaponDawnUseUnsupported", itemId };
}

function hasDawnUse(
  itemId: CharacterEquipmentItemId,
  unitLibrary: UnitCatalog,
): boolean {
  const magic = equipmentItemMagicVariant(itemId, unitLibrary)?.variant.magic;
  return magic?.mechanics.family === "thrown_weapon_bolt";
}

export function characterBuildWeaponDawnUseIssueMessage(
  issue: CharacterBuildWeaponDawnUseIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      { tag: "weaponDawnUseNotOwned" },
      ({ itemId }) => `Weapon ${itemId} with a use until dawn is not owned.`,
    ),
    Match.when(
      { tag: "weaponDawnUseUnsupported" },
      ({ itemId }) => `Item ${itemId} has no use that returns at dawn.`,
    ),
    Match.when(
      { tag: "weaponDawnUseRepeated" },
      ({ itemId }) =>
        `Weapon ${itemId} has more than one record of its use until dawn.`,
    ),
    Match.when(
      { tag: "weaponDawnUseAboveQuantity" },
      ({ itemId, spentCopies, quantity }) =>
        `Weapon ${itemId} has ${spentCopies} spent copies and quantity ${quantity}.`,
    ),
    Match.exhaustive,
  );
}

function weaponDawnUse(
  equipment: EquipmentDawnUses,
  itemId: CharacterEquipmentItemId,
): WeaponDawnUse | undefined {
  return equipment.weaponDawnUses?.find((use) =>
    sameEquipmentItemStock(use.itemId, itemId),
  );
}

/** How many copies of this weapon have spent their use since the last dawn. */
export function spentWeaponDawnUses(
  equipment: EquipmentDawnUses,
  itemId: CharacterEquipmentItemId,
): number {
  return weaponDawnUse(equipment, itemId)?.spentCopies ?? 0;
}

/**
 * The owned magic weapons with a use that returns at dawn, and how many copies of
 * each still have it. Copies owned under their main-hand and off-hand ids are one
 * weapon.
 */
export function weaponsWithDawnUse(input: {
  readonly equipment: Pick<
    RetainedCharacterEquipment,
    "owned" | "weaponDawnUses"
  >;
  readonly unitLibrary: UnitCatalog;
}): readonly WeaponWithDawnUse[] {
  const { equipment, unitLibrary } = input;
  return equipment.owned
    .flatMap((item) =>
      item.kind === "catalogItem" && hasDawnUse(item.itemId, unitLibrary)
        ? [item.itemId]
        : [],
    )
    .filter(
      (itemId, index, itemIds) =>
        itemIds.findIndex((other) => sameEquipmentItemStock(other, itemId)) ===
        index,
    )
    .map((itemId) => ({
      itemId,
      readyCopies: resourceCount(
        ownedCopiesQuantity(equipment.owned, itemId) -
          spentWeaponDawnUses(equipment, itemId),
      ),
    }));
}

/** The equipment once this many copies of the weapon have spent their use. */
export function equipmentWithSpentWeaponDawnUses<
  Equipment extends RetainedCharacterEquipment,
>(
  equipment: Equipment,
  itemId: CharacterEquipmentItemId,
  spentCopies: number,
): Equipment {
  return spentCopies === spentWeaponDawnUses(equipment, itemId)
    ? equipment
    : equipmentWithWeaponDawnUse(equipment, {
        itemId,
        consumedOccurrenceIds: [],
        ...weaponDawnUse(equipment, itemId),
        spentCopies: resourceCount(spentCopies),
      });
}

function equipmentWithWeaponDawnUse<
  Equipment extends RetainedCharacterEquipment,
>(equipment: Equipment, use: WeaponDawnUse): Equipment {
  const others = (equipment.weaponDawnUses ?? []).filter(
    ({ itemId }) => !sameEquipmentItemStock(itemId, use.itemId),
  );
  return { ...equipment, weaponDawnUses: [use, ...others] };
}

export type WeaponDawnResetIssue =
  | { readonly tag: "invalidWeaponDawnOccurrence" }
  | {
      readonly tag: "weaponDawnOccurrenceConsumed";
      readonly itemId: CharacterEquipmentItemId;
      readonly occurrenceId: DawnOccurrenceId;
    }
  | CharacterBuildWeaponDawnUseIssue;

/**
 * Every copy of the weapon gets its use back at an identified dawn. The dawn is
 * remembered even when no copy had spent its use, so that the same dawn can't
 * give back a use spent after it.
 */
export function equipmentAfterWeaponDawn<
  Equipment extends RetainedCharacterEquipment,
>(input: {
  readonly equipment: Equipment;
  readonly unitLibrary: UnitCatalog;
  readonly itemId: CharacterEquipmentItemId;
  readonly occurrence: CheckedDawnOccurrence;
}): Result.Result<Equipment, WeaponDawnResetIssue> {
  const { equipment, unitLibrary, itemId, occurrence } = input;
  if (!isCheckedDawnOccurrence(occurrence))
    return Result.fail({ tag: "invalidWeaponDawnOccurrence" });
  const { occurrenceId } = occurrence;
  const owner = weaponDawnUseOwnerIssue(equipment, itemId, unitLibrary);
  if (owner !== undefined) return Result.fail(owner);
  const prior = weaponDawnUse(equipment, itemId);
  const consumedOccurrenceIds = prior?.consumedOccurrenceIds ?? [];
  return consumedOccurrenceIds.includes(occurrenceId)
    ? Result.fail({
        tag: "weaponDawnOccurrenceConsumed",
        itemId,
        occurrenceId,
      })
    : Result.succeed(
        equipmentWithWeaponDawnUse(equipment, {
          itemId: prior?.itemId ?? itemId,
          spentCopies: resourceCount(0),
          consumedOccurrenceIds: [occurrenceId, ...consumedOccurrenceIds],
        }),
      );
}
