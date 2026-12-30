import type { CreatureType } from "@dnd/shared/game-facts";
import type {
  MovementFeet,
  ReadonlyNonEmptyArray,
  ResourceCount,
  Size,
  SpellSlotLevel,
  SpellSlotPool,
} from "@dnd/shared/types";
import type { Ability, DcSource } from "@dnd/surface/surface/types";
import type {
  BattleResourcePoolExecutionRef,
  StatBlockSpellInvocationRef,
  CombatantId,
} from "../identity.ts";
import type { SpellAnyNumberOfTargetsTargeting } from "./spell-execution-vocabulary.ts";

/** Authored-identity-free access facts retained for spell execution. */
export type StatBlockCantripSpellAccess = {
  readonly tag: "statBlockCantrip";
  readonly invocationRef: StatBlockSpellInvocationRef;
};
export type StatBlockLeveledSpellAccess = {
  readonly tag: "statBlockLeveled";
  readonly invocationRef: StatBlockSpellInvocationRef;
};
export type LeveledSpellAccess =
  | { readonly tag: "prepared" }
  | StatBlockLeveledSpellAccess;

export type ClassCantripSpellAccess = { readonly tag: "classCantrip" };
export type SpellAccessCantripSpellAccess = {
  readonly tag: "spellAccessCantrip";
};
export type CantripSpellAccess =
  | StatBlockCantripSpellAccess
  | ClassCantripSpellAccess
  | SpellAccessCantripSpellAccess;

export function cantripSpellAccessForCastingSource(
  source: import("./spell-rule-facts.ts").SpellCastingSource,
): CantripSpellAccess {
  if (source.tag === "statBlock")
    return { tag: "statBlockCantrip", invocationRef: source.invocationRef };
  return source.tag === "classSpellcasting"
    ? { tag: "classCantrip" }
    : { tag: "spellAccessCantrip" };
}

export function isCantripSpellAccess(
  access: SpellAccess,
): access is CantripSpellAccess {
  return (
    access.tag === "classCantrip" ||
    access.tag === "spellAccessCantrip" ||
    access.tag === "statBlockCantrip"
  );
}

export type ArmorOfShadowsSpellAccess = {
  readonly tag: "armorOfShadows";
};
export type SpellEffectSpellAccess = {
  readonly tag: "spellEffect";
  readonly sourceCombatantId: CombatantId;
};
export type SpellAccess =
  | CantripSpellAccess
  | LeveledSpellAccess
  | ArmorOfShadowsSpellAccess
  | SpellEffectSpellAccess;

export type StatBlockSpellInvocationResource<
  Level extends SpellSlotLevel | 0 = SpellSlotLevel | 0,
> =
  | { readonly tag: "statBlockAtWill"; readonly castLevel: Level }
  | {
      readonly tag: "statBlockLimited";
      readonly castLevel: Level;
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    };
export type NoSpellInvocationResource = { readonly tag: "none" };
export type CantripSpellInvocationResource =
  | NoSpellInvocationResource
  | StatBlockSpellInvocationResource<0>;
/** Authored-identity-free spell-slot spend retained for spell execution. */
export type SpellSlotInvocationResource = {
  readonly tag: "spellSlot";
  readonly slotPool: SpellSlotPool;
  readonly slotLevel: SpellSlotLevel;
};
export type SpellAccessFreeCastInvocationResource = {
  readonly tag: "spellAccessFreeCast";
  readonly castLevel: SpellSlotLevel;
  readonly resourcePoolRef: BattleResourcePoolExecutionRef;
};
/** Charges the item in the caster's hand expends to cast its spell. */
export type HeldItemChargesInvocationResource = {
  readonly tag: "heldItemCharges";
  readonly castLevel: SpellSlotLevel;
  readonly chargeCost: ResourceCount;
};
/** A spend that comes with the caster's access to one spell. */
export type SpellAccessInvocationResource =
  | SpellAccessFreeCastInvocationResource
  | HeldItemChargesInvocationResource;
export type LeveledSpellInvocationResource =
  | StatBlockSpellInvocationResource<SpellSlotLevel>
  | SpellSlotInvocationResource
  | SpellAccessInvocationResource;

export type SpellInvocationResource =
  | CantripSpellInvocationResource
  | LeveledSpellInvocationResource;

export type RollModifierSpellSaveGate = {
  readonly ability: Ability;
  readonly dc: DcSource;
};

/**
 * A wall at a point: straight, up to its length, or a ring, up to its
 * diameter. The area is the wall itself, not the space a ring encloses.
 * Nobody sees through it, and the side its caster chooses reaches creatures
 * that far from it; the other side reaches none.
 */
export type PointOriginWallTargeting = {
  readonly kind: "pointOriginWall";
  readonly maxLengthFeet: MovementFeet;
  readonly maxRingDiameterFeet: MovementFeet;
  readonly maxHeightFeet: MovementFeet;
  readonly thicknessFeet: MovementFeet;
  readonly opaque: true;
  readonly damagingSideReachFeet: MovementFeet;
};

/**
 * A wall of wind at a point, in any shape that follows one continuous path
 * along the ground, up to its length. The table keeps its shape and what it
 * stops there: gases, creatures in gaseous form, and flying creatures and
 * objects up to a size. It also rules which shots at a target behind the wall
 * are ordinary projectiles, which the wall deflects.
 */
export type PointOriginDeflectingWallTargeting = {
  readonly kind: "pointOriginDeflectingWall";
  readonly maxLengthFeet: MovementFeet;
  readonly maxHeightFeet: MovementFeet;
  readonly thicknessFeet: MovementFeet;
  readonly deflectsOrdinaryProjectiles: true;
  readonly stopsGasesAndGaseousCreatures: true;
  readonly stopsFlyersUpToSize: Extract<Size, "small">;
};

/** Authored-identity-free target shape retained for spell execution. */
export type SpellTargeting =
  | { readonly kind: "singleCombatant" }
  | { readonly kind: "singleCreatureOrObject" }
  | {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: number;
    }
  | { readonly kind: "pointOriginSphere"; readonly radiusFeet: MovementFeet }
  | {
      // A Sphere from a point, or an Emanation of the same size from an object.
      readonly kind: "pointOrObjectOriginSphere";
      readonly radiusFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginSphereDiameter";
      readonly diameterFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginCylinder";
      readonly radiusFeet: MovementFeet;
      readonly heightFeet: MovementFeet;
    }
  | {
      // A Cylinder that hampers the creature types its caster chooses.
      readonly kind: "creatureTypeWardedCylinder";
      readonly radiusFeet: MovementFeet;
      readonly heightFeet: MovementFeet;
      readonly creatureTypeChoices: ReadonlyNonEmptyArray<CreatureType>;
    }
  | {
      // A Cube at a spot the caster has to see.
      readonly kind: "visibleSpotCube";
      readonly sideFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginCubeExcludingCaster";
      readonly sideFeet: MovementFeet;
    }
  | { readonly kind: "pointOriginCube"; readonly sideFeet: MovementFeet }
  | {
      readonly kind: "pointOriginGroundSquare";
      readonly sideFeet: MovementFeet;
    }
  | PointOriginWallTargeting
  | PointOriginDeflectingWallTargeting
  | { readonly kind: "selfOriginCube"; readonly sideFeet: MovementFeet }
  | { readonly kind: "selfOriginCone"; readonly lengthFeet: MovementFeet }
  | {
      readonly kind: "selfOriginLine";
      readonly lengthFeet: MovementFeet;
      readonly widthFeet: MovementFeet;
    }
  | {
      readonly kind: "selfOriginEmanation";
      readonly radiusFeet: MovementFeet;
    }
  | {
      readonly kind: "primaryTargetOriginEmanation";
      readonly radiusFeet: MovementFeet;
    }
  | {
      // Around something the spell puts in an unoccupied space its caster can
      // see. A Large one fills that space (Guardian of Faith's guardian); the
      // rules may give it no size (Faithful Hound's hound).
      readonly kind: "unoccupiedSpaceOriginEmanation";
      readonly occupantSize?: "large";
      readonly radiusFeet: MovementFeet;
    };

type SpellTargetingByKind<Kind extends SpellTargeting["kind"]> = Extract<
  SpellTargeting,
  { readonly kind: Kind }
>;

type SaveGatedConditionAreaSpellTargeting =
  | SpellTargetingByKind<"pointOriginSphere">
  | SpellTargetingByKind<"pointOriginCubeExcludingCaster">
  | SpellTargetingByKind<"pointOriginCube">
  | SpellTargetingByKind<"selfOriginCone">;

type SaveGatedDamageAreaSpellTargeting =
  | SaveGatedConditionAreaSpellTargeting
  | SpellTargetingByKind<"pointOriginCylinder">
  | SpellTargetingByKind<"selfOriginCube">
  | SpellTargetingByKind<"selfOriginLine">;

export type SaveGatedConditionSpellTargeting =
  | SpellTargetingByKind<"targetList">
  | SpellAnyNumberOfTargetsTargeting
  | SaveGatedConditionAreaSpellTargeting;

export type SaveGatedDamageSpellTargeting =
  | SpellTargetingByKind<"singleCombatant">
  | SaveGatedDamageAreaSpellTargeting;

export function leveledSpellAccessForCastingSource(
  source: import("./spell-rule-facts.ts").SpellCastingSource,
): LeveledSpellAccess {
  return source.tag === "statBlock"
    ? { tag: "statBlockLeveled", invocationRef: source.invocationRef }
    : { tag: "prepared" };
}
export function isLeveledSpellAccess(
  access: SpellAccess,
): access is LeveledSpellAccess {
  return access.tag === "prepared" || access.tag === "statBlockLeveled";
}
