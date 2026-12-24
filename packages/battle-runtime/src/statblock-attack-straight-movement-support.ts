// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
// RAW: .references/srd-5.2.1/animals.md, Elk, "Ram": "If the target is a Large
// or smaller creature and the elk moved 20+ feet straight toward it
// immediately before the hit, the target takes an extra 3 (1d6) Bludgeoning
// damage and has the Prone condition."
import { movementFeet } from "@dnd/shared/types";
import { StatBlockProcedureOrdinalSchema } from "@dnd/surface/surface/schema";
import type {
  CreatureAttackRollMechanics,
  DamageType,
} from "@dnd/surface/surface/types";
import { Schema } from "effect";
import type {
  FixedStatBlockDamageAmount,
  StatBlockAttackStraightMovementRider,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";
import { lastHitRiderAfterBaseDamage } from "./statblock-attack-last-hit-rider-support.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

type StraightMovementExtraDamage = {
  readonly damageType: DamageType;
  readonly amount: FixedStatBlockDamageAmount;
};

/** A straight-movement rider effect the battle applies. */
export type StatBlockAttackStraightMovementRiderEffect = Extract<
  CreatureAttackHitEffect,
  { readonly kind: "straight_movement_rider" }
> & {
  readonly condition: "prone";
  readonly extraDamage?: StraightMovementExtraDamage;
};

/**
 * A straight-movement rider the battle can apply. The Surface schema admits only
 * whole ordinals from 1, but a saved battle can hold others.
 */
export function statBlockAttackHitEffectIsStraightMovementRider(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackStraightMovementRiderEffect {
  return (
    effect.kind === "straight_movement_rider" &&
    effect.condition === "prone" &&
    (effect.grantedAttackProcedureOrdinal === undefined ||
      Schema.is(StatBlockProcedureOrdinalSchema)(
        effect.grantedAttackProcedureOrdinal,
      )) &&
    (effect.extraDamage === undefined ||
      (effect.extraDamage.amount.kind === "fixed" &&
        typeof effect.extraDamage.damageType === "string"))
  );
}

/** The straight-movement rider effect of an attack's hit, if it has one. */
export function supportedStatBlockAttackStraightMovementRiderEffects(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackStraightMovementRiderEffect[];
export function supportedStatBlockAttackStraightMovementRiderEffects(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackStraightMovementRiderEffect[] | null;
export function supportedStatBlockAttackStraightMovementRiderEffects(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackStraightMovementRiderEffect[] | null {
  return lastHitRiderAfterBaseDamage(
    attack.onHit,
    "straight_movement_rider",
    statBlockAttackHitEffectIsStraightMovementRider,
  );
}

/** The rider an attack option carries, less its extra damage. */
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
    ...optionalProperty(
      "grantedAttackProcedureOrdinal",
      effect.grantedAttackProcedureOrdinal === undefined
        ? undefined
        : StatBlockProcedureOrdinalSchema.make(
            effect.grantedAttackProcedureOrdinal,
          ),
    ),
  };
}
