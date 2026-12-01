// KERNEL-COVERAGE: runtime-owner CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION
import { Match, Option, Result } from "effect";
import type { HeldOwnedItem } from "@dnd/shared/types";
import {
  loadoutHandUse,
  loadoutHandUses,
} from "@dnd/shared-algebras/armor-class-algebra";
import type {
  ArmorTrainingCategory,
  MagicItemMechanics,
  ItemDestructionPolicy,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  characterBuildArmorTraining,
  characterCreationIssueMessage,
} from "./finalization.ts";
import {
  CHARACTER_EQUIPMENT_ITEM_SLOTS,
  characterEquipmentItemSourceFromId,
  nonEmptyReadonlyArray,
  type CharacterBuildEquipment,
  type CharacterBuildLoadout,
  type CharacterBuildOwnedItemInstance,
  type CharacterBuildProjection,
  type CharacterEquipmentItemId,
  type CharacterEquipmentItemSlot,
  type CharacterEquipmentItemUnitId,
  type NonEmptyReadonlyArray,
  type UnitCatalog,
} from "./types.ts";

export type CharacterBuildEquipmentLoadoutIssue =
  | ({ readonly tag: "heldItemNotOwned" } & HeldOwnedItem)
  | ({ readonly tag: "heldItemHandOccupied" } & HeldOwnedItem)
  | {
      readonly tag: "equipmentItemUnknown";
      readonly itemId: CharacterEquipmentItemId;
      readonly unitId: UnitRecord["id"];
    }
  | {
      readonly tag: "equipmentItemNotOwned";
      readonly itemId: CharacterEquipmentItemId;
      readonly nextAction: "useOwnedCatalogItemReference";
    }
  | {
      readonly tag: "equipmentItemWrongKind";
      readonly itemId: CharacterEquipmentItemId;
      readonly slot: CharacterEquipmentItemSlot;
      readonly expectedKind: "armor" | "shield" | "weapon";
      readonly actualKind: UnitRecord["kind"];
    }
  | {
      readonly tag: "armorTrainingRequired";
      readonly itemId: CharacterEquipmentItemId<"armor">;
      readonly category: "light" | "medium" | "heavy";
    }
  | {
      readonly tag: "shieldTrainingRequired";
      readonly itemId: CharacterEquipmentItemId<"shield">;
    }
  | {
      readonly tag: "twoHandedWeaponInOffHand";
      readonly itemId: CharacterEquipmentItemId;
    }
  | {
      readonly tag: "twoHandedGripHandConflict";
      readonly itemId: CharacterEquipmentItemId<"main">;
    }
  | {
      readonly tag: "shieldAndOffHandWeaponConflict";
    }
  | {
      readonly tag: "equipmentQuantityInsufficient";
      readonly itemId: CharacterEquipmentItemId;
      readonly required: number;
      readonly available: number;
    }
  | {
      readonly tag: "armorTrainingUnavailable";
      readonly message: string;
    };

type OwnedItemInstanceIssue =
  | {
      readonly tag: "duplicateOwnedItemInstance";
      readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
    }
  | ({
      readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
      readonly definitionId: CharacterBuildOwnedItemInstance["definitionId"];
    } & (
      | { readonly tag: "ownedItemDefinitionMissing" }
      | { readonly tag: "ownedItemDefinitionUnsupported" }
    ))
  | {
      readonly tag: "ownedItemBalanceAboveCap";
      readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
      readonly remaining: number;
      readonly cap: number;
    };

export type CharacterBuildEquipmentIssue =
  | CharacterBuildEquipmentLoadoutIssue
  | OwnedItemInstanceIssue;

export function ownedItemInstanceIssues(
  owned: RetainedCharacterEquipment["owned"],
  unitLibrary: UnitCatalog,
): readonly OwnedItemInstanceIssue[] {
  const seen = new Set<CharacterBuildOwnedItemInstance["instanceId"]>();
  const issues: OwnedItemInstanceIssue[] = [];
  for (const item of owned) {
    if (item.kind !== "itemInstance") continue;
    if (seen.has(item.instanceId)) {
      issues.push({
        tag: "duplicateOwnedItemInstance",
        instanceId: item.instanceId,
      });
    }
    seen.add(item.instanceId);
    const issue = ownedItemDefinitionIssue(item, unitLibrary);
    if (issue !== undefined) issues.push(issue);
  }
  return issues;
}

function ownedItemDefinitionIssue(
  item: CharacterBuildOwnedItemInstance,
  unitLibrary: UnitCatalog,
): OwnedItemInstanceIssue | undefined {
  const { instanceId, definitionId, remaining } = item;
  const definition = unitLibrary.getUnit(definitionId);
  if (Option.isNone(definition)) {
    return { tag: "ownedItemDefinitionMissing", instanceId, definitionId };
  }
  const admitted = ownedItemChargePoolDefinition(definition.value);
  if (admitted === undefined)
    return { tag: "ownedItemDefinitionUnsupported", instanceId, definitionId };
  const cap = admitted.mechanics.pool.cap.uses;
  return remaining > cap
    ? { tag: "ownedItemBalanceAboveCap", instanceId, remaining, cap }
    : undefined;
}

function rollsForHeldItemDestruction(policy: ItemDestructionPolicy): boolean {
  return (
    policy.kind === HELD_ITEM_LAST_CHARGE_DESTRUCTION.kind &&
    policy.die === HELD_ITEM_LAST_CHARGE_DESTRUCTION.die &&
    policy.destroyOn === HELD_ITEM_LAST_CHARGE_DESTRUCTION.destroyOn
  );
}

export function ownedItemChargePoolDefinition(unit: UnitRecord):
  | {
      readonly definitionId: UnitRecord["id"];
      readonly mechanics: Extract<
        MagicItemMechanics,
        { family: "shared_charge_pool" }
      >;
      readonly lastChargeDestruction?: typeof HELD_ITEM_LAST_CHARGE_DESTRUCTION;
    }
  | undefined {
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    unit.requiresAttunement ||
    unit.mechanics.family !== "shared_charge_pool"
  )
    return undefined;
  const definition = { definitionId: unit.id, mechanics: unit.mechanics };
  const policy = unit.destruction;
  if (policy.kind === "none") return definition;
  if (
    !rollsForHeldItemDestruction(policy) ||
    !unit.mechanics.activations.every(
      (activation) => activation.phase.effects.length === 1,
    )
  )
    return undefined;
  return {
    ...definition,
    lastChargeDestruction: HELD_ITEM_LAST_CHARGE_DESTRUCTION,
  };
}

export function validateCharacterBuildEquipmentLoadout(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "progression" | "proficiencyChoices"
  >;
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  void,
  NonEmptyReadonlyArray<CharacterBuildEquipmentLoadoutIssue>
> {
  const issues: CharacterBuildEquipmentLoadoutIssue[] = [];
  const armorTraining = characterBuildArmorTraining(
    input.build,
    input.unitLibrary,
  );
  const armorTrainingSet: ReadonlySet<ArmorTrainingCategory> = new Set(
    Result.isSuccess(armorTraining) ? armorTraining.success : [],
  );
  if (Result.isFailure(armorTraining)) {
    issues.push({
      tag: "armorTrainingUnavailable",
      message: armorTraining.failure
        .map(characterCreationIssueMessage)
        .join(" "),
    });
  }

  const ownedQuantityBySlot = ownedEquipmentQuantityBySlot(
    input.equipment.owned,
  );
  const selected = selectedLoadoutItems(input.equipment.loadout);
  const selectedQuantityBySlot = emptyEquipmentMapBySlot<number>();
  const selectedItemIdBySlot =
    emptyEquipmentMapBySlot<CharacterEquipmentItemId>();

  appendSelectedEquipmentIssues({
    selected,
    unitLibrary: input.unitLibrary,
    armorTrainingSet,
    selectedQuantityBySlot,
    selectedItemIdBySlot,
    issues,
  });
  appendEquipmentQuantityIssues({
    selectedQuantityBySlot,
    ownedQuantityBySlot,
    selectedItemIdBySlot,
    issues,
  });

  issues.push(
    ...equipmentLoadoutStructureIssues(
      input.equipment.loadout,
      input.unitLibrary,
    ),
  );

  const heldIssue = characterBuildHeldItemLoadoutIssue(input.equipment);
  if (heldIssue !== undefined) issues.push(heldIssue);

  const errors = nonEmptyReadonlyArray(issues);
  return errors === undefined ? Result.succeed(undefined) : Result.fail(errors);
}

export function characterBuildHeldItemLoadoutIssue(
  equipment: RetainedCharacterEquipment,
): CharacterBuildEquipmentLoadoutIssue | undefined {
  const { heldItem, shield, weapon, offHandWeapon } = equipment.loadout;
  if (heldItem === undefined) return undefined;
  if (
    !equipment.owned.some(
      (item) =>
        item.kind === "itemInstance" && item.instanceId === heldItem.instanceId,
    )
  ) {
    return { tag: "heldItemNotOwned", ...heldItem };
  }
  const hands = loadoutHandUses({
    holdsShield: shield !== undefined,
    holdsOffHandWeapon: offHandWeapon !== undefined,
    mainWeaponGrip: weapon?.grip,
  });
  return loadoutHandUse(hands, heldItem.hand) === "free"
    ? undefined
    : { tag: "heldItemHandOccupied", ...heldItem };
}

export function characterBuildEquipmentIssueMessage(
  issue: CharacterBuildEquipmentIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      { tag: "heldItemNotOwned" },
      ({ instanceId }) => `Held item instance ${instanceId} is not owned.`,
    ),
    Match.when(
      { tag: "heldItemHandOccupied" },
      ({ instanceId, hand }) =>
        `Held item instance ${instanceId} requires the ${hand} hand to be free.`,
    ),
    Match.when(
      { tag: "duplicateOwnedItemInstance" },
      ({ instanceId }) => `Owned item instance ${instanceId} is duplicated.`,
    ),
    Match.when(
      { tag: "ownedItemDefinitionMissing" },
      ({ instanceId, definitionId }) =>
        `Owned item instance ${instanceId} references unknown Unit ${definitionId}.`,
    ),
    Match.when(
      { tag: "ownedItemDefinitionUnsupported" },
      ({ instanceId, definitionId }) =>
        `Owned item instance ${instanceId} references unsupported Unit ${definitionId}.`,
    ),
    Match.when(
      { tag: "ownedItemBalanceAboveCap" },
      ({ instanceId, remaining, cap }) =>
        `Owned item instance ${instanceId} has ${remaining} charges and its cap is ${cap}.`,
    ),
    Match.when(
      { tag: "equipmentItemUnknown" },
      (matched) =>
        `Equipment item ${matched.itemId} references unknown Unit ${matched.unitId}.`,
    ),
    Match.when(
      { tag: "equipmentItemNotOwned" },
      (matched) =>
        `Equipment item ${matched.itemId} has no canonical owned item reference; use an item reference returned in build.equipment.owned.`,
    ),
    Match.when(
      { tag: "equipmentItemWrongKind" },
      (matched) =>
        `Equipment item ${matched.itemId} is a ${matched.actualKind} Unit and cannot fill the ${matched.slot} slot.`,
    ),
    Match.when(
      { tag: "armorTrainingRequired" },
      (matched) =>
        `Wearing armor ${matched.itemId} requires ${matched.category} armor training.`,
    ),
    Match.when(
      { tag: "shieldTrainingRequired" },
      (matched) =>
        `Wielding shield ${matched.itemId} requires shield training.`,
    ),
    Match.when(
      { tag: "twoHandedWeaponInOffHand" },
      equipmentLoadoutStructureIssueMessage,
    ),
    Match.when(
      { tag: "twoHandedGripHandConflict" },
      equipmentLoadoutStructureIssueMessage,
    ),
    Match.when(
      { tag: "shieldAndOffHandWeaponConflict" },
      equipmentLoadoutStructureIssueMessage,
    ),
    Match.when(
      { tag: "equipmentQuantityInsufficient" },
      (matched) =>
        `Equipment item ${matched.itemId} has quantity ${matched.available}, but this loadout requires ${matched.required}.`,
    ),
    Match.when(
      { tag: "armorTrainingUnavailable" },
      (matched) => matched.message,
    ),
    Match.exhaustive,
  );
}

export const characterBuildEquipmentLoadoutIssueMessage: (
  issue: CharacterBuildEquipmentLoadoutIssue,
) => string = characterBuildEquipmentIssueMessage;

type SelectedLoadoutItem =
  | {
      readonly itemId: CharacterEquipmentItemId<"armor">;
      readonly slot: "armor";
    }
  | {
      readonly itemId: CharacterEquipmentItemId<"shield">;
      readonly slot: "shield";
    }
  | {
      readonly itemId: CharacterEquipmentItemId<"main">;
      readonly slot: "main";
    }
  | {
      readonly itemId: CharacterEquipmentItemId<"off">;
      readonly slot: "off";
    };

function selectedLoadoutItems(
  loadout: CharacterBuildLoadout,
): readonly SelectedLoadoutItem[] {
  return [
    ...(loadout.armor === undefined
      ? []
      : [{ itemId: loadout.armor, slot: "armor" as const }]),
    ...(loadout.shield === undefined
      ? []
      : [{ itemId: loadout.shield, slot: "shield" as const }]),
    ...(loadout.weapon === undefined
      ? []
      : [{ itemId: loadout.weapon.itemId, slot: "main" as const }]),
    ...(loadout.offHandWeapon === undefined
      ? []
      : [{ itemId: loadout.offHandWeapon.itemId, slot: "off" as const }]),
  ];
}

function appendSelectedEquipmentIssues(input: {
  readonly selected: readonly SelectedLoadoutItem[];
  readonly unitLibrary: UnitCatalog;
  readonly armorTrainingSet: ReadonlySet<ArmorTrainingCategory>;
  readonly selectedQuantityBySlot: EquipmentMapBySlot<number>;
  readonly selectedItemIdBySlot: EquipmentMapBySlot<CharacterEquipmentItemId>;
  readonly issues: CharacterBuildEquipmentLoadoutIssue[];
}): void {
  for (const selectedItem of input.selected) {
    const source = characterEquipmentItemSourceFromId(selectedItem.itemId);
    const unit = input.unitLibrary.getUnit(source.unitId);
    if (Option.isNone(unit)) {
      input.issues.push({
        tag: "equipmentItemUnknown",
        itemId: selectedItem.itemId,
        unitId: source.unitId,
      });
      continue;
    }

    const selectedQuantity = equipmentMapForSlot(
      input.selectedQuantityBySlot,
      selectedItem.slot,
    );
    const selectedItemIds = equipmentMapForSlot(
      input.selectedItemIdBySlot,
      selectedItem.slot,
    );
    selectedQuantity.set(
      source.unitId,
      (selectedQuantity.get(source.unitId) ?? 0) + 1,
    );
    selectedItemIds.set(source.unitId, selectedItem.itemId);
    validateSelectedEquipmentItem({
      selectedItem,
      unit: unit.value,
      armorTrainingSet: input.armorTrainingSet,
      issues: input.issues,
    });
  }
}

function appendEquipmentQuantityIssues(input: {
  readonly selectedQuantityBySlot: EquipmentMapBySlot<number>;
  readonly ownedQuantityBySlot: EquipmentMapBySlot<number>;
  readonly selectedItemIdBySlot: EquipmentMapBySlot<CharacterEquipmentItemId>;
  readonly issues: CharacterBuildEquipmentLoadoutIssue[];
}): void {
  for (const slot of CHARACTER_EQUIPMENT_ITEM_SLOTS) {
    const selectedQuantity = equipmentMapForSlot(
      input.selectedQuantityBySlot,
      slot,
    );
    const ownedQuantity = equipmentMapForSlot(input.ownedQuantityBySlot, slot);
    const selectedItemIds = equipmentMapForSlot(
      input.selectedItemIdBySlot,
      slot,
    );
    for (const [unitId, required] of selectedQuantity) {
      const available = ownedQuantity.get(unitId) ?? 0;
      const itemId = selectedItemIds.get(unitId);
      if (itemId === undefined) continue;
      if (available === 0) {
        input.issues.push({
          tag: "equipmentItemNotOwned",
          itemId,
          nextAction: "useOwnedCatalogItemReference",
        });
      } else if (required > available) {
        input.issues.push({
          tag: "equipmentQuantityInsufficient",
          itemId,
          required,
          available,
        });
      }
    }
  }
}

function validateSelectedEquipmentItem(input: {
  readonly selectedItem: SelectedLoadoutItem;
  readonly unit: UnitRecord;
  readonly armorTrainingSet: ReadonlySet<ArmorTrainingCategory>;
  readonly issues: CharacterBuildEquipmentLoadoutIssue[];
}): void {
  const expectedKind = expectedEquipmentKindForLoadoutSlot(
    input.selectedItem.slot,
  );
  if (input.unit.kind !== expectedKind) {
    input.issues.push({
      tag: "equipmentItemWrongKind",
      itemId: input.selectedItem.itemId,
      slot: input.selectedItem.slot,
      expectedKind,
      actualKind: input.unit.kind,
    });
    return;
  }
  if (input.selectedItem.slot === "armor") {
    if (input.unit.kind !== "armor") return;
    if (!input.armorTrainingSet.has(input.unit.category)) {
      input.issues.push({
        tag: "armorTrainingRequired",
        itemId: input.selectedItem.itemId,
        category: input.unit.category,
      });
    }
    return;
  }
  if (input.selectedItem.slot === "shield") {
    if (input.unit.kind !== "shield") return;
    if (!input.armorTrainingSet.has("shield")) {
      input.issues.push({
        tag: "shieldTrainingRequired",
        itemId: input.selectedItem.itemId,
      });
    }
    return;
  }
}

type EquipmentMapBySlot<Value> = {
  readonly armor: Map<CharacterEquipmentItemUnitId, Value>;
  readonly shield: Map<CharacterEquipmentItemUnitId, Value>;
  readonly weapon: Map<CharacterEquipmentItemUnitId, Value>;
};

function emptyEquipmentMapBySlot<Value>(): EquipmentMapBySlot<Value> {
  return {
    armor: new Map<CharacterEquipmentItemUnitId, Value>(),
    shield: new Map<CharacterEquipmentItemUnitId, Value>(),
    weapon: new Map<CharacterEquipmentItemUnitId, Value>(),
  };
}

function equipmentMapForSlot<Value>(
  maps: EquipmentMapBySlot<Value>,
  slot: CharacterEquipmentItemSlot,
): Map<CharacterEquipmentItemUnitId, Value> {
  return Match.value(slot).pipe(
    Match.when("armor", () => maps.armor),
    Match.when("shield", () => maps.shield),
    Match.when("main", () => maps.weapon),
    Match.when("off", () => maps.weapon),
    Match.exhaustive,
  );
}

function ownedEquipmentQuantityBySlot(
  owned: readonly CharacterBuildEquipment["owned"][number][],
): EquipmentMapBySlot<number> {
  const quantities = emptyEquipmentMapBySlot<number>();
  for (const item of owned) {
    if (item.kind !== "catalogItem" && item.kind !== "authoredCatalogItem") {
      continue;
    }
    const source = characterEquipmentItemSourceFromId(item.itemId);
    const quantity = equipmentMapForSlot(quantities, source.slot);
    quantity.set(
      source.unitId,
      (quantity.get(source.unitId) ?? 0) + item.quantity,
    );
  }
  return quantities;
}

function expectedEquipmentKindForLoadoutSlot(
  slot: CharacterEquipmentItemSlot,
): "armor" | "shield" | "weapon" {
  return Match.value(slot).pipe(
    Match.when("armor", () => "armor" as const),
    Match.when("shield", () => "shield" as const),
    Match.when("main", () => "weapon" as const),
    Match.when("off", () => "weapon" as const),
    Match.exhaustive,
  );
}

type EquipmentLoadoutStructureIssue =
  | {
      readonly tag: "twoHandedWeaponInOffHand";
      readonly itemId: CharacterEquipmentItemId;
    }
  | {
      readonly tag: "twoHandedGripHandConflict";
      readonly itemId: CharacterEquipmentItemId<"main">;
    }
  | {
      readonly tag: "shieldAndOffHandWeaponConflict";
    };

/**
 * A Two-Handed weapon may be held in one hand but remains unsupported in
 * the off-hand slot. A `two_handed` grip
 * uses both hands, so it leaves none for a shield or an off-hand weapon. Any
 * weapon may take the `two_handed` grip (ASSUMPTIONS.md A58).
 */
function equipmentLoadoutStructureIssues(
  loadout: CharacterBuildLoadout,
  unitLibrary: UnitCatalog,
): readonly EquipmentLoadoutStructureIssue[] {
  const issues: EquipmentLoadoutStructureIssue[] = [];
  if (loadout.shield !== undefined && loadout.offHandWeapon !== undefined) {
    issues.push({ tag: "shieldAndOffHandWeaponConflict" });
  }

  const weapon = loadout.weapon;
  if (weapon !== undefined) {
    issues.push(
      ...Match.value(weapon.grip).pipe(
        Match.when("one_handed", () => []),
        Match.when("two_handed", () =>
          loadout.shield !== undefined || loadout.offHandWeapon !== undefined
            ? [
                {
                  tag: "twoHandedGripHandConflict" as const,
                  itemId: weapon.itemId,
                },
              ]
            : [],
        ),
        Match.exhaustive,
      ),
    );
  }

  const offHandWeapon = loadout.offHandWeapon;
  if (
    offHandWeapon !== undefined &&
    weaponRequiresTwoHands(offHandWeapon.itemId, unitLibrary)
  ) {
    issues.push({
      tag: "twoHandedWeaponInOffHand",
      itemId: offHandWeapon.itemId,
    });
  }

  return issues;
}

function weaponRequiresTwoHands(
  itemId: CharacterEquipmentItemId,
  unitLibrary: UnitCatalog,
): boolean {
  const source = characterEquipmentItemSourceFromId(itemId);
  const unit = unitLibrary.getUnit(source.unitId);
  return (
    Option.isSome(unit) &&
    unit.value.kind === "weapon" &&
    unit.value.properties?.some(({ kind }) => kind === "two_handed") === true
  );
}

function equipmentLoadoutStructureIssueMessage(
  issue: EquipmentLoadoutStructureIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      { tag: "twoHandedWeaponInOffHand" },
      ({ itemId }) => `Weapon ${itemId} cannot be held in the off-hand slot.`,
    ),
    Match.when(
      { tag: "twoHandedGripHandConflict" },
      ({ itemId }) =>
        `Weapon ${itemId} is held two-handed, which leaves no hand for a shield or an off-hand weapon.`,
    ),
    Match.when(
      { tag: "shieldAndOffHandWeaponConflict" },
      () => "A shield and an off-hand weapon cannot occupy the same loadout.",
    ),
    Match.exhaustive,
  );
}
