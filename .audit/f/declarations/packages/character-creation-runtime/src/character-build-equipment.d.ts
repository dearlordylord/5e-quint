import { Result, Schema } from "effect";
import { type HeldOwnedItem } from "@dnd/shared/types";
import type {
  MagicItemMechanics,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import { type DawnOccurrenceId } from "./character-build-value-schemas.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  type CharacterBuildOwnedItemInstance,
  type CharacterBuildProjection,
  type CharacterEquipmentItemId,
  type CharacterEquipmentItemSlot,
  type NonEmptyReadonlyArray,
  type UnitCatalog,
} from "./types.ts";
export type CharacterBuildEquipmentLoadoutIssue =
  | ({
      readonly tag: "heldItemNotOwned";
    } & HeldOwnedItem)
  | ({
      readonly tag: "heldItemHandOccupied";
    } & HeldOwnedItem)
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
type OwnedItemInstanceId = CharacterBuildOwnedItemInstance["instanceId"];
type SharedChargePool = Extract<
  MagicItemMechanics,
  {
    readonly family: "shared_charge_pool";
  }
>["pool"];
type OwnedItemInstanceIssue =
  | {
      readonly tag: "duplicateOwnedItemInstance";
      readonly instanceId: OwnedItemInstanceId;
    }
  | ({
      readonly instanceId: OwnedItemInstanceId;
      readonly definitionId: CharacterBuildOwnedItemInstance["definitionId"];
    } & (
      | {
          readonly tag: "ownedItemDefinitionMissing";
        }
      | {
          readonly tag: "ownedItemDefinitionUnsupported";
        }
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
    };
export type CharacterBuildEquipmentIssue =
  | CharacterBuildEquipmentLoadoutIssue
  | OwnedItemInstanceIssue;
export declare function ownedItemInstanceIssues(
  owned: RetainedCharacterEquipment["owned"],
  unitLibrary: UnitCatalog,
): readonly OwnedItemInstanceIssue[];
export declare function ownedConsumableIsIntact(
  item: Pick<CharacterBuildOwnedItemInstance, "remaining" | "dawnRecharge">,
): boolean;
export declare function ownedConsumableHealingDefinition(unit: UnitRecord):
  | {
      readonly definitionId: UnitRecord["id"];
      readonly mechanics: Extract<
        MagicItemMechanics,
        {
          family: "consumable_healing";
        }
      >;
    }
  | undefined;
export declare function ownedItemChargePoolDefinition(unit: UnitRecord):
  | {
      readonly definitionId: UnitRecord["id"];
      readonly mechanics: Extract<
        MagicItemMechanics,
        {
          family: "shared_charge_pool";
        }
      >;
      readonly lastChargeDestruction?: typeof HELD_ITEM_LAST_CHARGE_DESTRUCTION;
    }
  | undefined;
declare const CheckedDawnOccurrenceSchema: Schema.Struct<{
  readonly occurrenceId: Schema.brand<Schema.Trimmed, "DawnOccurrenceId">;
  readonly origin: Schema.Literals<readonly ["localDawn", "gmSubstitute"]>;
}>;
/**
 * The calling table or time owner attests that this identified local dawn
 * occurred, or that the GM's substitute occurred where dawn does not.
 */
export type CheckedDawnOccurrence = typeof CheckedDawnOccurrenceSchema.Type;
type OwnedItemDawnRechargeInput = {
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
  readonly instanceId: OwnedItemInstanceId;
  readonly occurrence: CheckedDawnOccurrence;
};
type OwnedItemDawnRechargeDiscoveryIssue =
  | OwnedItemInstanceIssue
  | {
      readonly tag: "invalidOwnedItemDawnOccurrence";
    }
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
export declare function discoverOwnedItemDawnRecharge(
  input: OwnedItemDawnRechargeInput,
): Result.Result<OwnedItemDawnRoll, OwnedItemDawnRechargeDiscoveryIssue>;
export declare function applyOwnedItemDawnRecharge(
  input: OwnedItemDawnRechargeInput & {
    readonly poolId: SharedChargePool["poolId"];
    readonly rolls: readonly RolledDiceGroup[];
  },
): Result.Result<RetainedCharacterEquipment, OwnedItemDawnRechargeIssue>;
export declare function validateCharacterBuildEquipmentLoadout(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "progression" | "proficiencyChoices"
  >;
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  void,
  NonEmptyReadonlyArray<CharacterBuildEquipmentLoadoutIssue>
>;
export declare function characterBuildHeldItemLoadoutIssue(
  equipment: RetainedCharacterEquipment,
): CharacterBuildEquipmentLoadoutIssue | undefined;
export declare function characterBuildEquipmentIssueMessage(
  issue: CharacterBuildEquipmentIssue,
): string;
export declare const characterBuildEquipmentLoadoutIssueMessage: (
  issue: CharacterBuildEquipmentLoadoutIssue,
) => string;
export {};
