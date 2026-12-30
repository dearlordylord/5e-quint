import type { WeaponGrip } from "@dnd/shared/types";
import { Option, Result } from "effect";
import {
  creationChoiceOptionId,
  loadoutEquipmentUnitId,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type LoadoutEquipmentUnitId,
  type LoadoutSlot,
  type UnitCatalog,
} from "./types.ts";
import type { UnitRecord } from "@dnd/surface/surface/types";

/** The option that leaves a loadout slot empty. */
export const LOADOUT_EMPTY_OPTION_ID = creationChoiceOptionId("none");

/** What a loadout option puts in its slot. */
export type LoadoutPick =
  | { readonly tag: "empty" }
  | { readonly tag: "worn"; readonly unitId: LoadoutEquipmentUnitId }
  | {
      readonly tag: "held";
      readonly unitId: LoadoutEquipmentUnitId;
      readonly grip: WeaponGrip;
    };

const EMPTY_LABELS: Record<LoadoutSlot, string> = {
  armor: "No armor",
  shield: "No Shield",
  weapon: "Empty hands",
};

const GRIP_LABELS: Record<WeaponGrip, string> = {
  one_handed: "one-handed",
  two_handed: "two-handed",
};

type WeaponProperties = Extract<
  UnitRecord,
  { readonly kind: "weapon" }
>["properties"];

function weaponGrips(properties: WeaponProperties): readonly WeaponGrip[] {
  const kinds = new Set((properties ?? []).map(({ kind }) => kind));
  if (kinds.has("two_handed")) return ["two_handed"];
  if (kinds.has("versatile")) return ["one_handed", "two_handed"];
  return ["one_handed"];
}

/** A weapon is offered once for each grip it allows. */
function itemOptions(
  slot: LoadoutSlot,
  unit: UnitRecord,
): readonly CreationChoiceOption[] {
  const unitRef = { unitId: unit.id };
  if (unit.kind === "weapon") {
    if (slot !== "weapon") return [];
    const grips = weaponGrips(unit.properties);
    return grips.map((grip) => ({
      optionId: creationChoiceOptionId(`${unit.id}:${grip}`),
      label:
        grips.length === 1 ? unit.name : `${unit.name}, ${GRIP_LABELS[grip]}`,
      unitRef,
    }));
  }
  return unit.kind === slot
    ? [{ optionId: creationChoiceOptionId(unit.id), label: unit.name, unitRef }]
    : [];
}

/**
 * The options of one loadout slot: each owned item that fits it, with each
 * grip a weapon can be held in, and an option to leave the slot empty.
 */
export function loadoutSlotOptions(input: {
  readonly slot: LoadoutSlot;
  readonly ownedUnitIds: Iterable<UnitRecord["id"]>;
  readonly unitLibrary: UnitCatalog;
}): readonly CreationChoiceOption[] {
  const items = [...new Set(input.ownedUnitIds)].flatMap((unitId) =>
    Option.match(input.unitLibrary.getUnit(unitId), {
      /* v8 ignore next -- @preserve -- Owned equipment ids come from the catalog. */
      onNone: () => [],
      onSome: (unit) => itemOptions(input.slot, unit),
    }),
  );
  return items.length === 0
    ? []
    : [
        ...items,
        { optionId: LOADOUT_EMPTY_OPTION_ID, label: EMPTY_LABELS[input.slot] },
      ];
}

/** Reads back what an option of this slot puts in it. */
export function loadoutPickForOption(
  slot: LoadoutSlot,
  optionId: CreationChoiceOptionId,
): LoadoutPick | undefined {
  if (optionId === LOADOUT_EMPTY_OPTION_ID) return { tag: "empty" };
  if (slot !== "weapon") {
    const unitId = loadoutEquipmentUnitId(optionId);
    return Result.isSuccess(unitId)
      ? { tag: "worn", unitId: unitId.success }
      : undefined;
  }
  const separator = optionId.lastIndexOf(":");
  const grip = optionId.slice(separator + 1);
  const unitId = loadoutEquipmentUnitId(optionId.slice(0, separator));
  return separator > 0 &&
    (grip === "one_handed" || grip === "two_handed") &&
    Result.isSuccess(unitId)
    ? { tag: "held", unitId: unitId.success, grip }
    : undefined;
}

/**
 * A weapon held two-handed leaves no hand for a Shield. Gives that weapon
 * when the answers put both in the loadout.
 */
export function twoHandedWeaponBesideShield(
  answers: readonly {
    readonly slot: LoadoutSlot;
    readonly optionId: CreationChoiceOptionId;
  }[],
): LoadoutEquipmentUnitId | undefined {
  const picks = answers.map(({ slot, optionId }) =>
    loadoutPickForOption(slot, optionId),
  );
  const hasShield = answers.some(
    ({ slot }, index) => slot === "shield" && picks[index]?.tag === "worn",
  );
  const weapon = picks.find(
    (pick): pick is Extract<LoadoutPick, { readonly tag: "held" }> =>
      pick?.tag === "held" && pick.grip === "two_handed",
  );
  return hasShield ? weapon?.unitId : undefined;
}
