// KERNEL-COVERAGE: runtime-owner CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION BATTLE.ITEM.HELD_ITEM_RESISTANCE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-damage-resistance
import { Match, Option, Result, Schema } from "effect";
import {
  resourceCount,
  type DamageType,
  type HeldOwnedItem,
  type OwnedItemInstanceId,
} from "@dnd/shared/types";
import {
  loadoutHandUse,
  loadoutHandUses,
} from "@dnd/shared-algebras/armor-class-algebra";
import type {
  ArmorTrainingCategory,
  ConsumableMagicItemMechanics,
  MagicItemMechanics,
  ItemDestructionPolicy,
  UnitRecord,
} from "@dnd/surface/surface/types";
import {
  HELD_ITEM_LAST_CHARGE_DESTRUCTION,
  chargedItemHolderResistances,
  isConsumableMagicItemMechanics,
  itemChargePhaseHasOneEffect,
} from "@dnd/surface/surface/schema";
import {
  rolledDiceTotal,
  validateRolledDiceForDiceExpr,
} from "@dnd/shared-algebras/runtime-dice-algebra";
import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  CheckedDawnOccurrenceSchema,
  type CheckedDawnOccurrence,
  type DawnOccurrenceId,
} from "./character-build-value-schemas.ts";
import {
  characterBuildAttunementIssueMessage,
  itemInstanceLacksAttunement,
  type CharacterBuildAttunementIssue,
} from "./character-build-attunement.ts";
import {
  characterBuildWeaponDawnUseIssueMessage,
  type CharacterBuildWeaponDawnUseIssue,
} from "./character-build-weapon-dawn-use.ts";
import {
  characterBuildWornItemIssueMessage,
  characterBuildWornItems,
  wornItemDamageTypeOptions,
  wornItemDefinitionBenefits,
  type CharacterBuildWornItemIssue,
} from "./character-build-worn-items.ts";
import { wornThrownDetonationDefinition } from "./character-build-worn-detonation.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  characterBuildArmorTraining,
  characterCreationIssueMessage,
} from "./finalization.ts";
import { resolveMagicTemplateVariant } from "@dnd/surface/surface/unit-catalog-core";
import {
  CHARACTER_EQUIPMENT_ITEM_SLOTS,
  characterEquipmentItemSourceFromId,
  characterEquipmentItemStockKey,
  nonEmptyReadonlyArray,
  type CharacterBuildEquipment,
  type CharacterBuildLoadout,
  type CharacterBuildOwnedItemInstance,
  type CharacterBuildProjection,
  type CharacterEquipmentItemId,
  type CharacterEquipmentItemSlot,
  type CharacterEquipmentMagicVariantId,
  type NonEmptyReadonlyArray,
  type UnitCatalog,
} from "./types.ts";

export type CharacterBuildEquipmentLoadoutIssue =
  | CharacterBuildWornItemIssue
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
    }
  | {
      readonly tag: "equipmentMagicVariantUnknown";
      readonly itemId: CharacterEquipmentItemId;
      readonly magicVariantId: CharacterEquipmentMagicVariantId;
    }
  | {
      readonly tag: "equipmentMagicVariantNotApplicable";
      readonly itemId: CharacterEquipmentItemId;
      readonly magicVariantId: CharacterEquipmentMagicVariantId;
      readonly templateUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "equipmentMagicVariantOnUnsupportedItem";
      readonly itemId: CharacterEquipmentItemId;
      readonly magicVariantId: CharacterEquipmentMagicVariantId;
    };

type ChargePoolMagicItemMechanics = Extract<
  MagicItemMechanics,
  { readonly family: "shared_charge_pool" | "spellcasting_charge_pool" }
>;
type SharedChargePool = ChargePoolMagicItemMechanics["pool"];

type OwnedItemInstanceIssue =
  | {
      readonly tag: "duplicateOwnedItemInstance";
      readonly instanceId: OwnedItemInstanceId;
    }
  | ({
      readonly instanceId: OwnedItemInstanceId;
      readonly definitionId: CharacterBuildOwnedItemInstance["definitionId"];
    } & (
      | { readonly tag: "ownedItemDefinitionMissing" }
      | { readonly tag: "ownedItemDefinitionUnsupported" }
    ))
  | {
      readonly tag: "ownedItemBalanceAboveCap";
      readonly instanceId: OwnedItemInstanceId;
      readonly remaining: number;
      readonly cap: number;
    }
  | {
      readonly tag: "ownedConsumableUnavailable";
      readonly instanceId: OwnedItemInstanceId;
    }
  | {
      readonly tag: "ownedItemDawnHistoryIncompatible";
      readonly instanceId: OwnedItemInstanceId;
      readonly poolId: SharedChargePool["poolId"];
    }
  | {
      readonly tag: "ownedItemDamageTypeInvalid";
      readonly instanceId: OwnedItemInstanceId;
      /** The types to choose from: none when the item takes no damage type. */
      readonly damageTypes: readonly DamageType[];
    };

export type CharacterBuildEquipmentIssue =
  | CharacterBuildEquipmentLoadoutIssue
  | OwnedItemInstanceIssue
  | CharacterBuildAttunementIssue
  | CharacterBuildWeaponDawnUseIssue;

export function ownedItemInstanceIssues(
  owned: RetainedCharacterEquipment["owned"],
  unitLibrary: UnitCatalog,
): readonly OwnedItemInstanceIssue[] {
  const seen = new Set<OwnedItemInstanceId>();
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
    const definition = unitLibrary.getUnit(item.definitionId);
    issues.push(
      ...ownedItemStateIssues(item, definition, unitLibrary),
      ...ownedItemDamageTypeIssues(item, definition),
    );
  }
  return issues;
}

/** The damage types the GM chooses from for a copy of this item, if it has any. */
function ownedItemDamageTypeOptions(unit: UnitRecord): readonly DamageType[] {
  const mechanics = ownedConsumableDefinition(unit)?.mechanics;
  return mechanics?.family === "consumable_effects"
    ? mechanics.effects.flatMap((effect) =>
        effect.kind === "grant_resistance" && effect.damageType.kind === "hole"
          ? effect.damageType.value.options
          : [],
      )
    : wornItemDamageTypeOptions(unit);
}

/** A copy has a damage type exactly when its record leaves one to the GM. */
function ownedItemDamageTypeIssues(
  { instanceId, damageType }: CharacterBuildOwnedItemInstance,
  definition: Option.Option<UnitRecord>,
): readonly OwnedItemInstanceIssue[] {
  if (Option.isNone(definition)) return [];
  const damageTypes = ownedItemDamageTypeOptions(definition.value);
  const valid =
    damageType === undefined
      ? damageTypes.length === 0
      : damageTypes.includes(damageType);
  return valid
    ? []
    : [{ tag: "ownedItemDamageTypeInvalid", instanceId, damageTypes }];
}

/** What is wrong with the charges or uses this item instance has left. */
function ownedItemStateIssues(
  item: CharacterBuildOwnedItemInstance,
  definition: Option.Option<UnitRecord>,
  unitLibrary: UnitCatalog,
): readonly OwnedItemInstanceIssue[] {
  if (Option.isSome(definition)) {
    if (ownedConsumableDefinition(definition.value) !== undefined)
      return ownedConsumableIsIntact(item)
        ? []
        : [
            {
              tag: "ownedConsumableUnavailable",
              instanceId: item.instanceId,
            },
          ];
    if (wornItemDefinitionBenefits(definition.value) !== undefined)
      return ownedItemWithoutRechargeIssues(item, 0);
    const thrown = wornThrownDetonationDefinition(
      definition.value,
      unitLibrary,
    );
    if (thrown !== undefined)
      return ownedItemWithoutRechargeIssues(item, thrown.cap);
  }
  const pool = ownedItemChargePool(item, definition);
  return Result.isFailure(pool) ? [pool.failure] : [];
}

/** An item that recharges none of its charges, and holds up to `cap`. */
function ownedItemWithoutRechargeIssues(
  { instanceId, remaining, dawnRecharge }: CharacterBuildOwnedItemInstance,
  cap: number,
): readonly OwnedItemInstanceIssue[] {
  return [
    ...(remaining <= cap
      ? []
      : [
          {
            tag: "ownedItemBalanceAboveCap" as const,
            instanceId,
            remaining,
            cap,
          },
        ]),
    ...(dawnRecharge === undefined
      ? []
      : [
          {
            tag: "ownedItemDawnHistoryIncompatible" as const,
            instanceId,
            poolId: dawnRecharge.poolId,
          },
        ]),
  ];
}

function ownedItemChargePool(
  item: CharacterBuildOwnedItemInstance,
  definition: Option.Option<UnitRecord>,
): Result.Result<SharedChargePool, OwnedItemInstanceIssue> {
  const { instanceId, definitionId, remaining } = item;
  if (Option.isNone(definition)) {
    return Result.fail({
      tag: "ownedItemDefinitionMissing",
      instanceId,
      definitionId,
    });
  }
  const admitted = ownedItemChargePoolDefinition(definition.value);
  if (admitted === undefined) {
    return Result.fail({
      tag: "ownedItemDefinitionUnsupported",
      instanceId,
      definitionId,
    });
  }
  const pool = admitted.mechanics.pool;
  const cap = pool.cap.uses;
  if (remaining > cap) {
    return Result.fail({
      tag: "ownedItemBalanceAboveCap",
      instanceId,
      remaining,
      cap,
    });
  }
  return validateOwnedItemDawnHistory(item, pool);
}

function validateOwnedItemDawnHistory(
  item: CharacterBuildOwnedItemInstance,
  pool: SharedChargePool,
): Result.Result<SharedChargePool, OwnedItemInstanceIssue> {
  const { dawnRecharge, instanceId } = item;
  if (
    dawnRecharge !== undefined &&
    (pool.recharge?.kind !== "dawn" || dawnRecharge.poolId !== pool.poolId)
  ) {
    return Result.fail({
      tag: "ownedItemDawnHistoryIncompatible",
      instanceId,
      poolId: dawnRecharge.poolId,
    });
  }
  return Result.succeed(pool);
}

function rollsForHeldItemDestruction(policy: ItemDestructionPolicy): boolean {
  return (
    policy.kind === HELD_ITEM_LAST_CHARGE_DESTRUCTION.kind &&
    policy.die === HELD_ITEM_LAST_CHARGE_DESTRUCTION.die &&
    policy.destroyOn === HELD_ITEM_LAST_CHARGE_DESTRUCTION.destroyOn
  );
}

export function ownedConsumableIsIntact(
  item: Pick<CharacterBuildOwnedItemInstance, "remaining" | "dawnRecharge">,
): boolean {
  return item.remaining === 1 && item.dawnRecharge === undefined;
}

export function ownedConsumableDefinition(unit: UnitRecord):
  | {
      readonly definitionId: UnitRecord["id"];
      readonly mechanics: ConsumableMagicItemMechanics;
    }
  | undefined {
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    unit.requiresAttunement ||
    !isConsumableMagicItemMechanics(unit.mechanics) ||
    unit.destruction.kind !== "permanent_on_empty"
  )
    return undefined;
  return { definitionId: unit.id, mechanics: unit.mechanics };
}

function isChargePoolMechanics(
  mechanics: MagicItemMechanics,
): mechanics is ChargePoolMagicItemMechanics {
  return (
    mechanics.family === "shared_charge_pool" ||
    mechanics.family === "spellcasting_charge_pool"
  );
}

/**
 * Whether the last-charge roll can follow each way to spend a charge. After a
 * spell it is a step of its own; an activation asks for it after the one roll or
 * save that settles it.
 */
function lastChargeRollFollowsEverySpend(
  mechanics: ChargePoolMagicItemMechanics,
): boolean {
  return (
    mechanics.family === "spellcasting_charge_pool" ||
    mechanics.activations.every(({ phase }) =>
      itemChargePhaseHasOneEffect(phase),
    )
  );
}

/**
 * The charge pool Battle and the Character Sheet run. An item that requires
 * Attunement has one too; only an attuned holder can use its activations.
 */
export function ownedItemChargePoolDefinition(unit: UnitRecord):
  | {
      readonly definitionId: UnitRecord["id"];
      readonly mechanics: ChargePoolMagicItemMechanics;
      readonly lastChargeDestruction?: typeof HELD_ITEM_LAST_CHARGE_DESTRUCTION;
    }
  | undefined {
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    !isChargePoolMechanics(unit.mechanics)
  )
    return undefined;
  const definition = { definitionId: unit.id, mechanics: unit.mechanics };
  const policy = unit.destruction;
  if (policy.kind === "none") return definition;
  if (
    !rollsForHeldItemDestruction(policy) ||
    !lastChargeRollFollowsEverySpend(unit.mechanics)
  )
    return undefined;
  return {
    ...definition,
    lastChargeDestruction: HELD_ITEM_LAST_CHARGE_DESTRUCTION,
  };
}

/**
 * The charge pool an owned item brings into its holder's hand, marked when the
 * item requires Attunement the holder lacks.
 */
export function ownedItemChargePoolInHand(input: {
  readonly unit: UnitRecord;
  readonly instanceId: OwnedItemInstanceId;
  readonly equipment: Pick<RetainedCharacterEquipment, "attunements">;
}) {
  const { unit, instanceId, equipment } = input;
  const definition = ownedItemChargePoolDefinition(unit);
  if (definition === undefined) return undefined;
  return itemInstanceLacksAttunement({ unit, instanceId, equipment })
    ? { ...definition, unattuned: true as const }
    : definition;
}

/**
 * The damage types the magic item in the character's hand gives Resistance to.
 * An item that asks for Attunement gives none without it.
 */
export function characterBuildHeldItemResistances({
  equipment,
  unitLibrary,
}: {
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): readonly DamageType[] {
  const { heldItem } = equipment.loadout;
  return equipment.owned.flatMap((item) => {
    if (
      item.kind !== "itemInstance" ||
      item.instanceId !== heldItem?.instanceId
    )
      return [];
    const { definitionId, instanceId } = item;
    const pool = unitLibrary.getUnit(definitionId).pipe(
      Option.map((unit) =>
        ownedItemChargePoolInHand({ unit, instanceId, equipment }),
      ),
      Option.getOrUndefined,
    );
    return pool === undefined || "unattuned" in pool
      ? []
      : chargedItemHolderResistances(pool.mechanics);
  });
}

const isCheckedDawnOccurrence = Schema.is(CheckedDawnOccurrenceSchema);

type OwnedItemDawnRechargeInput = {
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
  readonly instanceId: OwnedItemInstanceId;
  readonly occurrence: CheckedDawnOccurrence;
};

type OwnedItemDawnRechargeDiscoveryIssue =
  | OwnedItemInstanceIssue
  | { readonly tag: "invalidOwnedItemDawnOccurrence" }
  | {
      readonly tag:
        | "ownedItemInstanceMissing"
        | "ownedItemDawnRechargeUnsupported";
      readonly instanceId: OwnedItemInstanceId;
    }
  | {
      readonly tag: "ownedItemDawnOccurrenceConsumed";
      readonly instanceId: OwnedItemInstanceId;
      readonly occurrenceId: DawnOccurrenceId;
    };

type OwnedItemDawnRechargeIssue =
  | OwnedItemDawnRechargeDiscoveryIssue
  | {
      readonly tag: "ownedItemDawnPoolMismatch";
      readonly instanceId: OwnedItemInstanceId;
      readonly poolId: SharedChargePool["poolId"];
    }
  | {
      readonly tag: "invalidOwnedItemDawnRechargeRoll";
      readonly reason: string;
    };

type OwnedItemDawnRoll = {
  readonly poolId: SharedChargePool["poolId"];
  readonly expr: NonNullable<SharedChargePool["recharge"]>["regain"]["expr"];
};

type ResolvedOwnedItemDawnRoll = OwnedItemDawnRoll & {
  readonly item: CharacterBuildOwnedItemInstance;
  readonly cap: number;
};

function resolveOwnedItemDawnRecharge(
  input: OwnedItemDawnRechargeInput,
): Result.Result<
  ResolvedOwnedItemDawnRoll,
  OwnedItemDawnRechargeDiscoveryIssue
> {
  const { equipment, unitLibrary, instanceId, occurrence } = input;
  if (!isCheckedDawnOccurrence(occurrence))
    return Result.fail({ tag: "invalidOwnedItemDawnOccurrence" });
  const { occurrenceId } = occurrence;
  const copies = equipment.owned.filter(
    (item): item is CharacterBuildOwnedItemInstance =>
      item.kind === "itemInstance" && item.instanceId === instanceId,
  );
  const [item] = copies;
  if (item === undefined) {
    return Result.fail({ tag: "ownedItemInstanceMissing", instanceId });
  }
  if (copies.length > 1) {
    return Result.fail({ tag: "duplicateOwnedItemInstance", instanceId });
  }
  return Result.flatMap(
    ownedItemChargePool(item, unitLibrary.getUnit(item.definitionId)),
    (pool) => resolveOwnedItemDawnRoll(item, pool, occurrenceId),
  );
}

function resolveOwnedItemDawnRoll(
  item: CharacterBuildOwnedItemInstance,
  pool: SharedChargePool,
  occurrenceId: DawnOccurrenceId,
): Result.Result<
  ResolvedOwnedItemDawnRoll,
  OwnedItemDawnRechargeDiscoveryIssue
> {
  const { instanceId } = item;
  const { poolId, cap, recharge } = pool;
  if (recharge?.kind !== "dawn") {
    return Result.fail({ tag: "ownedItemDawnRechargeUnsupported", instanceId });
  }
  if (item.dawnRecharge?.consumedOccurrenceIds.includes(occurrenceId)) {
    return Result.fail({
      tag: "ownedItemDawnOccurrenceConsumed",
      instanceId,
      occurrenceId,
    });
  }
  return Result.succeed({
    item,
    poolId,
    cap: cap.uses,
    expr: recharge.regain.expr,
  });
}

export function discoverOwnedItemDawnRecharge(
  input: OwnedItemDawnRechargeInput,
) {
  return Result.map(
    resolveOwnedItemDawnRecharge(input),
    ({ poolId, expr }): OwnedItemDawnRoll => ({
      poolId,
      expr,
    }),
  );
}

export function applyOwnedItemDawnRecharge(
  input: OwnedItemDawnRechargeInput & {
    readonly poolId: SharedChargePool["poolId"];
    readonly rolls: readonly RolledDiceGroup[];
  },
): Result.Result<RetainedCharacterEquipment, OwnedItemDawnRechargeIssue> {
  const result = resolveOwnedItemDawnRecharge(input);
  if (Result.isFailure(result)) return Result.fail(result.failure);
  const { item, poolId, cap, expr } = result.success;
  if (poolId !== input.poolId) {
    return Result.fail({
      tag: "ownedItemDawnPoolMismatch",
      instanceId: item.instanceId,
      poolId: input.poolId,
    });
  }
  const invalidRoll = validateRolledDiceForDiceExpr(input.rolls, expr);
  if (invalidRoll !== null) {
    return Result.fail({
      tag: "invalidOwnedItemDawnRechargeRoll",
      reason: invalidRoll.reason,
    });
  }
  const updated: CharacterBuildOwnedItemInstance = {
    ...item,
    remaining: resourceCount(
      item.remaining +
        Math.min(
          cap - item.remaining,
          rolledDiceTotal(input.rolls) + (expr.flat ?? 0),
        ),
    ),
    dawnRecharge: {
      poolId,
      consumedOccurrenceIds: [
        input.occurrence.occurrenceId,
        ...(item.dawnRecharge?.consumedOccurrenceIds ?? []),
      ],
    },
  };
  return Result.succeed({
    ...input.equipment,
    owned: input.equipment.owned.map((owned) =>
      owned === item ? updated : owned,
    ),
  });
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

  issues.push(
    ...ownedEquipmentMagicVariantIssues(
      input.equipment.owned,
      input.unitLibrary,
    ),
  );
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

  const wornItems = characterBuildWornItems(input);
  if (Result.isFailure(wornItems)) issues.push(...wornItems.failure);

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
      { tag: "ownedConsumableUnavailable" },
      ({ instanceId }) =>
        `Owned consumable ${instanceId} must be intact and has no dawn recharge.`,
    ),
    Match.when(
      { tag: "ownedItemDawnHistoryIncompatible" },
      ({ instanceId, poolId }) =>
        `Owned item instance ${instanceId} cannot retain dawn recharge history for pool ${poolId}.`,
    ),
    Match.when(
      { tag: "ownedItemDamageTypeInvalid" },
      ({ instanceId, damageTypes }) =>
        damageTypes.length === 0
          ? `Owned item instance ${instanceId} takes no damage type.`
          : `Owned item instance ${instanceId} needs one of these damage types: ${damageTypes.join(", ")}.`,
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
    Match.whenOr(
      { tag: "twoHandedWeaponInOffHand" },
      { tag: "twoHandedGripHandConflict" },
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
    Match.whenOr(
      { tag: "wornItemDamageTypeUnsettled" },
      { tag: "wornItemHeld" },
      { tag: "wornItemNotOwned" },
      { tag: "wornItemRepeated" },
      { tag: "wornItemUnsupported" },
      characterBuildWornItemIssueMessage,
    ),
    Match.whenOr(
      { tag: "weaponDawnUseNotOwned" },
      { tag: "weaponDawnUseUnsupported" },
      { tag: "weaponDawnUseRepeated" },
      { tag: "weaponDawnUseAboveQuantity" },
      characterBuildWeaponDawnUseIssueMessage,
    ),
    Match.orElse((matched) =>
      "itemId" in matched
        ? equipmentMagicVariantIssueMessage(matched)
        : characterBuildAttunementIssueMessage(matched),
    ),
  );
}

type EquipmentMagicVariantIssue = Extract<
  CharacterBuildEquipmentLoadoutIssue,
  {
    readonly tag:
      | "equipmentMagicVariantUnknown"
      | "equipmentMagicVariantNotApplicable"
      | "equipmentMagicVariantOnUnsupportedItem";
  }
>;

function equipmentMagicVariantIssueMessage(
  issue: EquipmentMagicVariantIssue,
): string {
  const named = `Equipment item ${issue.itemId} names magic variant ${issue.magicVariantId}`;
  return Match.value(issue).pipe(
    Match.when(
      { tag: "equipmentMagicVariantUnknown" },
      () => `${named}, which no single magic template defines.`,
    ),
    Match.when(
      { tag: "equipmentMagicVariantNotApplicable" },
      ({ templateUnitId }) =>
        `${named}, but template ${templateUnitId} doesn't apply to that item.`,
    ),
    Match.when(
      { tag: "equipmentMagicVariantOnUnsupportedItem" },
      () =>
        `${named}, but only a weapon, a suit of armor or a Shield takes a magic variant.`,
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
    const stockKey = characterEquipmentItemStockKey(source);
    selectedQuantity.set(stockKey, (selectedQuantity.get(stockKey) ?? 0) + 1);
    selectedItemIds.set(stockKey, selectedItem.itemId);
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
    for (const [stockKey, required] of selectedQuantity) {
      const available = ownedQuantity.get(stockKey) ?? 0;
      const itemId = selectedItemIds.get(stockKey);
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

/** Keyed by `characterEquipmentItemStockKey`. */
type EquipmentMapBySlot<Value> = {
  readonly armor: Map<string, Value>;
  readonly shield: Map<string, Value>;
  readonly weapon: Map<string, Value>;
};

function emptyEquipmentMapBySlot<Value>(): EquipmentMapBySlot<Value> {
  return {
    armor: new Map<string, Value>(),
    shield: new Map<string, Value>(),
    weapon: new Map<string, Value>(),
  };
}

function equipmentMapForSlot<Value>(
  maps: EquipmentMapBySlot<Value>,
  slot: CharacterEquipmentItemSlot,
): Map<string, Value> {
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
    const stockKey = characterEquipmentItemStockKey(source);
    quantity.set(stockKey, (quantity.get(stockKey) ?? 0) + item.quantity);
  }
  return quantities;
}

/**
 * The owned items whose magic template variant the catalog can't place on
 * them. Only a weapon, a suit of armor or a Shield takes a variant; an owned
 * item whose base Unit is unknown is left to the loadout checks that select it.
 */
function ownedEquipmentMagicVariantIssues(
  owned: readonly CharacterBuildEquipment["owned"][number][],
  unitLibrary: UnitCatalog,
): readonly CharacterBuildEquipmentLoadoutIssue[] {
  const itemIds = new Set(
    owned.flatMap((item) =>
      item.kind === "catalogItem" || item.kind === "authoredCatalogItem"
        ? [item.itemId]
        : [],
    ),
  );
  return [...itemIds].flatMap((itemId): EquipmentMagicVariantIssue[] => {
    const { unitId, magicVariantId } =
      characterEquipmentItemSourceFromId(itemId);
    if (magicVariantId === undefined) return [];
    const unit = unitLibrary.getUnit(unitId);
    if (Option.isNone(unit)) return [];
    const variant = { itemId, magicVariantId };
    const item = unit.value;
    if (
      item.kind !== "weapon" &&
      item.kind !== "armor" &&
      item.kind !== "shield"
    )
      return [
        { tag: "equipmentMagicVariantOnUnsupportedItem" as const, ...variant },
      ];
    const resolved = resolveMagicTemplateVariant({
      item,
      variantId: magicVariantId,
      unitCatalog: unitLibrary,
    });
    if (Result.isSuccess(resolved)) return [];
    return [
      resolved.failure.tag === "notApplicable"
        ? {
            tag: "equipmentMagicVariantNotApplicable" as const,
            ...variant,
            templateUnitId: resolved.failure.templateUnitId,
          }
        : { tag: "equipmentMagicVariantUnknown" as const, ...variant },
    ];
  });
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

export type EquipmentLoadoutStructureIssue =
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

export function equipmentLoadoutStructureIssueMessage(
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
