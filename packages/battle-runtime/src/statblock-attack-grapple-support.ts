// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
// RAW: .references/srd-5.2.1/animals.md, Giant Crocodile, "Bite": "If the
// target is a Large or smaller creature, it has the Grappled condition (escape
// DC 15). While Grappled, the target has the Restrained condition and can't be
// targeted by the crocodile's Tail."
import {
  PositiveInteger,
  difficultyClass,
  movementFeet,
} from "@dnd/shared/types";
import { StatBlockProcedureOrdinalSchema } from "@dnd/surface/surface/schema";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import {
  STAT_BLOCK_ATTACK_GRAPPLE_CONDITIONS,
  type StatBlockAttackGrappleEffect,
  type StatBlockAttackGrappleRider,
  type StatBlockAttackSmothering,
  type SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";
import { lastHitRiderAfterBaseDamage } from "./statblock-attack-last-hit-rider-support.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];

/**
 * A grapple the battle can apply. The Surface schema admits only positive whole
 * counts and ordinals, but a saved battle can hold others.
 */
export function statBlockAttackHitEffectIsGrapple(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackGrappleEffect {
  return (
    effect.kind === "grapple_target" &&
    PositiveInteger.is(effect.creatureLimit) &&
    (effect.barredProcedureOrdinal === undefined ||
      Schema.is(StatBlockProcedureOrdinalSchema)(
        effect.barredProcedureOrdinal,
      )) &&
    (effect.conditionWhileGrappled === undefined ||
      STAT_BLOCK_ATTACK_GRAPPLE_CONDITIONS.some(
        (condition) => condition === effect.conditionWhileGrappled,
      )) &&
    (effect.smothering === undefined ||
      effect.smothering.condition === "blinded")
  );
}

/**
 * The grapple an attack's hit starts, if it has one. Its reach is the melee
 * attack's own: the grapple ends when the target is farther away than that
 * (SRD Grappling, "Ending a Grapple").
 */
export function supportedStatBlockAttackGrappleRiders(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackGrappleRider[];
export function supportedStatBlockAttackGrappleRiders(
  attack: CreatureAttackRollMechanics,
): readonly StatBlockAttackGrappleRider[] | null;
export function supportedStatBlockAttackGrappleRiders(
  attack: CreatureAttackRollMechanics | SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackGrappleRider[] | null {
  const effects = lastHitRiderAfterBaseDamage(
    attack.onHit,
    "grapple_target",
    statBlockAttackHitEffectIsGrapple,
  );
  if (effects === null || effects.length === 0) {
    return effects === null ? null : [];
  }
  const { attackType, reachFeet } = attack;
  return attackType === "melee" && reachFeet !== undefined
    ? effects.map((effect) => statBlockAttackGrappleRider(effect, reachFeet))
    : null;
}

function statBlockAttackGrappleRider(
  effect: StatBlockAttackGrappleEffect,
  reachFeet: number,
): StatBlockAttackGrappleRider {
  return {
    escapeDc: difficultyClass(effect.escapeDc),
    reachFeet: movementFeet(reachFeet),
    creatureLimit: PositiveInteger(effect.creatureLimit),
    ...optionalProperty(
      "targetSizePredicate",
      effect.maxCreatureSize === undefined
        ? undefined
        : {
            kind: "targetCreatureSizeAtMost" as const,
            maxCreatureSize: effect.maxCreatureSize,
          },
    ),
    ...optionalProperty(
      "conditionWhileGrappled",
      effect.conditionWhileGrappled,
    ),
    ...optionalProperty(
      "barredProcedureOrdinal",
      effect.barredProcedureOrdinal === undefined
        ? undefined
        : StatBlockProcedureOrdinalSchema.make(effect.barredProcedureOrdinal),
    ),
    ...optionalProperty("escapeCheckRollMode", effect.escapeCheckRollMode),
    ...optionalProperty("preventsTeleportation", effect.preventsTeleportation),
    ...optionalProperty(
      "smothering",
      effect.smothering === undefined
        ? undefined
        : statBlockAttackSmothering(effect.smothering),
    ),
  };
}

function statBlockAttackSmothering({
  condition,
  turnStartDamage: { amount, damageType },
}: NonNullable<
  StatBlockAttackGrappleEffect["smothering"]
>): StatBlockAttackSmothering {
  return { condition, turnStartDamage: { expr: amount.expr, damageType } };
}
