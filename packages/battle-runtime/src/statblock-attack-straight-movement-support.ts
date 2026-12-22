// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
// RAW: .references/srd-5.2.1/animals.md, Elk, "Ram": "If the target is a Large
// or smaller creature and the elk moved 20+ feet straight toward it
// immediately before the hit, the target takes an extra 3 (1d6) Bludgeoning
// damage and has the Prone condition."
import { movementFeet } from "@dnd/shared/types";
import type {
  CreatureAttackRollMechanics,
  DamageType,
  DiceExpr,
} from "@dnd/surface/surface/types";
import type {
  StatBlockAttackStraightMovementRider,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

type StraightMovementExtraDamage = {
  readonly damageType: DamageType;
  readonly amount:
    | {
        readonly kind: "fixed";
        readonly expr: DiceExpr;
        readonly static?: number;
      }
    | { readonly kind: "fixed"; readonly static: number };
};

/** A straight-movement rider effect the battle applies. */
export type StatBlockAttackStraightMovementRiderEffect = Extract<
  CreatureAttackHitEffect,
  { readonly kind: "straight_movement_rider" }
> & {
  readonly condition: "prone";
  readonly extraDamage?: StraightMovementExtraDamage;
};

export function statBlockAttackHitEffectIsStraightMovementRider(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackStraightMovementRiderEffect {
  return (
    effect.kind === "straight_movement_rider" &&
    effect.condition === "prone" &&
    (effect.extraDamage === undefined ||
      (effect.extraDamage.amount.kind === "fixed" &&
        typeof effect.extraDamage.damageType === "string"))
  );
}

/**
 * The straight-movement rider effect of an attack's hit, as its last effect
 * and its only rider. An empty list is a hit without one; `null` is one the
 * battle can't place.
 */
export function supportedStatBlockAttackStraightMovementRiderEffects(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackStraightMovementRiderEffect[];
export function supportedStatBlockAttackStraightMovementRiderEffects(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackStraightMovementRiderEffect[] | null;
export function supportedStatBlockAttackStraightMovementRiderEffects(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackStraightMovementRiderEffect[] | null {
  if (!attack.onHit.some(({ kind }) => kind === "straight_movement_rider")) {
    return [];
  }
  const last = attack.onHit.at(-1);
  return last !== undefined &&
    statBlockAttackHitEffectIsStraightMovementRider(last) &&
    attack.onHit.slice(0, -1).every(({ kind }) => kind === "damage")
    ? [last]
    : null;
}

/** The rider an attack option carries: when it applies and its condition. */
export function statBlockAttackStraightMovementRider(
  effect: StatBlockAttackStraightMovementRiderEffect,
): StatBlockAttackStraightMovementRider {
  return {
    minimumMovementFeet: movementFeet(effect.minimumMovementFeet),
    targetSizePredicate: {
      kind: "targetCreatureSizeAtMost",
      maxCreatureSize: effect.maxCreatureSize,
    },
    condition: effect.condition,
  };
}
