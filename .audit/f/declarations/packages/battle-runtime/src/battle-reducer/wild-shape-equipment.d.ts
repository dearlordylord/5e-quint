import {
  type CharacterBattleLoadoutRef,
  type HeldWeaponLoadoutSlot,
} from "../character-creature-execution-facts.ts";
import type {
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleObjectId } from "../identity.ts";
import {
  type ActiveWildShapeEquipmentDisposition,
  type ResolvedWildShapeEquipmentDisposition,
  type WildShapeEffectiveLoadoutWornKind,
  type WildShapeEquipmentDispositionChoice,
  type WildShapeFormLimbObjectHandlingWitness,
  type WildShapeLoadoutObjectRef,
  type WildShapeEquipmentObjectRef,
  type WildShapeWornLoadoutObjectRef,
} from "../procedure-execution/wild-shape-equipment.ts";
export {
  WILD_SHAPE_ARMOR_CLASS_WORN_KINDS,
  WILD_SHAPE_EFFECTIVE_LOADOUT_WORN_KINDS,
  WILD_SHAPE_EQUIPMENT_DISPOSITIONS,
  WILD_SHAPE_FORM_LIMB_OBJECT_HANDLING_WITNESSES,
  type ActiveWildShapeEquipmentDisposition,
  type ResolvedWildShapeEquipmentDisposition,
  type WildShapeArmorClassWornKind,
  type WildShapeEffectiveLoadoutWornKind,
  type WildShapeEquipmentDisposition,
  type WildShapeEquipmentDispositionChoice,
  type WildShapeFormLimbObjectHandlingWitness,
  type WildShapeLoadoutObjectRef,
  type WildShapeEquipmentObjectRef,
  type WildShapeWearPracticalityWitness,
  type WildShapeWornLoadoutObjectRef,
} from "../procedure-execution/wild-shape-equipment.ts";
export type WildShapeEquipmentDispositionFillValue = {
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly choices: readonly WildShapeEquipmentDispositionChoice[];
};
export declare function wildShapeLoadoutObjectRefs(
  loadout: CharacterBattleLoadoutRef,
): readonly WildShapeLoadoutObjectRef[];
/** The effective loadout and carried weapons that still accompany this character. */
export declare function wildShapeEquipmentObjectRefs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly WildShapeEquipmentObjectRef[];
export type WildShapeEquipmentDispositionValidation =
  | {
      readonly tag: "valid";
      readonly dispositions: readonly ResolvedWildShapeEquipmentDisposition[];
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function validateWildShapeEquipmentDispositionFill(input: {
  readonly candidates: readonly WildShapeEquipmentObjectRef[];
  readonly value: WildShapeEquipmentDispositionFillValue;
}): WildShapeEquipmentDispositionValidation;
export declare function wildShapeActiveEquipmentDispositions(
  dispositions: readonly ResolvedWildShapeEquipmentDisposition[],
): readonly ActiveWildShapeEquipmentDisposition[];
export declare function wildShapeEquipmentDispositionWearsKind(
  dispositions: readonly ActiveWildShapeEquipmentDisposition[],
  kind: WildShapeEffectiveLoadoutWornKind,
): boolean;
export declare function wildShapeEquipmentDispositionWearsObject(
  dispositions: readonly ActiveWildShapeEquipmentDisposition[],
  item: WildShapeEquipmentObjectRef,
): boolean;
export declare function wildShapeCanUseWornLoadoutObject(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  readonly objectKind: WildShapeEffectiveLoadoutWornKind;
  readonly objectId: BattleObjectId;
}): boolean;
export declare function loadoutHasUsableHeldWeaponItem(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly activeWildShape: {
    readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
    readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  } | null;
  readonly itemId: BattleObjectId;
}): boolean;
export declare function loadoutHeldWeaponSlotIsUsable(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly activeWildShape: {
    readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
    readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  } | null;
  readonly objectKind: HeldWeaponLoadoutSlot;
  readonly itemId: BattleObjectId;
}): boolean;
export declare function wildShapeWornLoadoutObjectForUse(input: {
  readonly loadout: CharacterBattleLoadoutRef;
  readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
  readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
  readonly objectKind: WildShapeEffectiveLoadoutWornKind;
  readonly objectId: BattleObjectId;
}): WildShapeWornLoadoutObjectRef | undefined;
export declare function wildShapeFormLimbsCanHandleObjects(
  witness: WildShapeFormLimbObjectHandlingWitness,
): boolean;
