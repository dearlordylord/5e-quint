import type { BattleObjectId, BattleTablePositionId } from "../identity.ts";
export declare const WILD_SHAPE_EQUIPMENT_DISPOSITIONS: readonly [
  "falls",
  "merges",
  "worn",
];
export type WildShapeEquipmentDisposition =
  (typeof WILD_SHAPE_EQUIPMENT_DISPOSITIONS)[number];
export type WildShapeLoadoutObjectRef =
  | {
      readonly kind: "armor";
      readonly objectId: BattleObjectId;
    }
  | {
      readonly kind: "shield";
      readonly objectId: BattleObjectId;
    }
  | {
      readonly kind: "mainWeapon";
      readonly objectId: BattleObjectId;
    }
  | {
      readonly kind: "offHandWeapon";
      readonly objectId: BattleObjectId;
    };
/** Equipment keeps its identity even when it is carried outside the loadout. */
export type WildShapeEquipmentObjectRef =
  | WildShapeLoadoutObjectRef
  | {
      readonly kind: "carriedWeapon";
      readonly objectId: BattleObjectId;
    }
  | {
      readonly kind: "ownedItem";
      readonly objectId: BattleObjectId;
    };
export declare const WILD_SHAPE_FORM_LIMB_OBJECT_HANDLING_WITNESSES: readonly [
  "canHandleObjects",
  "cannotHandleObjects",
];
export type WildShapeFormLimbObjectHandlingWitness = {
  readonly kind: (typeof WILD_SHAPE_FORM_LIMB_OBJECT_HANDLING_WITNESSES)[number];
};
export declare const WILD_SHAPE_EFFECTIVE_LOADOUT_WORN_KINDS: readonly [
  "armor",
  "shield",
  "mainWeapon",
  "offHandWeapon",
];
export type WildShapeEffectiveLoadoutWornKind =
  (typeof WILD_SHAPE_EFFECTIVE_LOADOUT_WORN_KINDS)[number];
export type WildShapeWornLoadoutObjectRef = Extract<
  WildShapeLoadoutObjectRef,
  {
    readonly kind: WildShapeEffectiveLoadoutWornKind;
  }
>;
export declare const WILD_SHAPE_ARMOR_CLASS_WORN_KINDS: readonly [
  "armor",
  "shield",
];
export type WildShapeArmorClassWornKind =
  (typeof WILD_SHAPE_ARMOR_CLASS_WORN_KINDS)[number];
export type WildShapeWearPracticalityWitness =
  | {
      readonly kind: "practicalToWear";
    }
  | {
      readonly kind: "notPracticalToWear";
      readonly fallback:
        | {
            readonly disposition: "falls";
            readonly fallInActorSpace: WildShapeFallInActorSpaceWitness;
          }
        | {
            readonly disposition: "merges";
          };
    };
export type WildShapeFallInActorSpaceWitness = {
  readonly kind: "actorSpace";
  readonly positionId: BattleTablePositionId;
};
export type WildShapeEquipmentDispositionChoice =
  | {
      readonly item: WildShapeEquipmentObjectRef;
      readonly disposition: "falls";
      readonly fallInActorSpace: WildShapeFallInActorSpaceWitness;
    }
  | {
      readonly item: WildShapeEquipmentObjectRef;
      readonly disposition: "merges";
    }
  | {
      readonly item: WildShapeEquipmentObjectRef;
      readonly disposition: "worn";
      readonly practicality: WildShapeWearPracticalityWitness;
    };
export type ActiveWildShapeEquipmentDisposition =
  | {
      readonly item: WildShapeEquipmentObjectRef;
      readonly disposition: "merges";
    }
  | {
      readonly item: WildShapeEquipmentObjectRef;
      readonly disposition: "worn";
    };
export type ResolvedWildShapeEquipmentDisposition =
  | ActiveWildShapeEquipmentDisposition
  | {
      readonly item: WildShapeEquipmentObjectRef;
      readonly disposition: "falls";
      readonly fallInActorSpace: WildShapeFallInActorSpaceWitness;
    };
