import { PositiveInteger } from "@dnd/shared/types";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";

import type { SupportedCreatureAttackRollMechanics } from "./battle-action-options.ts";
import {
  statBlockAttackDamageEffectIsSupported,
  statBlockAttackHitEffectIsRider,
  supportedStatBlockAttackDamage,
} from "./statblock-attack-damage-support.ts";
import {
  supportedStatBlockAttackHitConditionRiderEffect,
  supportedStatBlockAttackHitConditionRiders,
} from "./statblock-attack-hit-condition-support.ts";
import { supportedStatBlockAttackHitPointMaximumDecreases } from "./statblock-attack-hit-point-maximum-support.ts";
import { supportedStatBlockAttackGrappleRiders } from "./statblock-attack-grapple-support.ts";
import { supportedStatBlockAttackAttachRiders } from "./statblock-attack-attachment-support.ts";
import { supportedStatBlockAttackBurningRiders } from "./statblock-attack-burning-support.ts";
import { supportedStatBlockAttackLimitRiders } from "./statblock-attack-limit-support.ts";
import { supportedStatBlockAttackMovementAndNextAttackRiders } from "./statblock-attack-forced-movement-support.ts";
import { supportedStatBlockAttackSavingThrowRiders } from "./statblock-attack-saving-throw-support.ts";
import { supportedStatBlockAttackTimedConditionRiders } from "./statblock-attack-timed-condition-support.ts";
import { supportedStatBlockAttackStraightMovementRiderEffects } from "./statblock-attack-straight-movement-support.ts";

export type StatBlockAttackMechanicsSupportIssue =
  | {
      readonly kind: "unsupportedEffect";
      readonly effectOrdinal: PositiveInteger;
    }
  | {
      readonly kind: "unsupportedMechanics";
    };

export type StatBlockAttackMechanicsSupport =
  | { readonly kind: "supported" }
  | {
      readonly kind: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<StatBlockAttackMechanicsSupportIssue>;
    };

export function statBlockProcedureEffectIsSupported(
  effect: CreatureAttackRollMechanics["onHit"][number],
): boolean {
  return (
    statBlockAttackDamageEffectIsSupported(effect) ||
    supportedStatBlockAttackHitConditionRiderEffect(effect) !== null
  );
}

/**
 * An attack roll's hit effect the battle applies: its damage or a rider after
 * it. A drain, a straight-movement rider, a grapple, a condition for a time,
 * a push or pull, Advantage or Disadvantage on a next attack roll, a limit on
 * Reactions or Speed, a fire and an attachment are hit riders only: no save or
 * support runtime applies one.
 */
function statBlockAttackHitEffectIsSupported(
  effect: CreatureAttackRollMechanics["onHit"][number],
): boolean {
  return (
    statBlockAttackDamageEffectIsSupported(effect) ||
    statBlockAttackHitEffectIsRider(effect)
  );
}

/**
 * The hit's riders after its damage: a size-gated condition, a drain, a
 * straight-movement rider, a grapple, conditions for a time, a push or pull,
 * Advantage or Disadvantage on a next attack roll, a saving throw, a limit on
 * Reactions or Speed, a fire it starts, or an attachment.
 */
function statBlockAttackHitRidersAreSupported(
  attack: CreatureAttackRollMechanics,
): boolean {
  return [
    supportedStatBlockAttackHitConditionRiders,
    supportedStatBlockAttackHitPointMaximumDecreases,
    supportedStatBlockAttackStraightMovementRiderEffects,
    supportedStatBlockAttackGrappleRiders,
    supportedStatBlockAttackTimedConditionRiders,
    supportedStatBlockAttackMovementAndNextAttackRiders,
    supportedStatBlockAttackSavingThrowRiders,
    supportedStatBlockAttackLimitRiders,
    supportedStatBlockAttackBurningRiders,
    supportedStatBlockAttackAttachRiders,
  ].every((supportedRiders) => supportedRiders(attack) !== null);
}

/** A melee attack states its reach, a ranged one its range, "Melee or Ranged" both. */
function attackStatesItsDistances(
  attack: CreatureAttackRollMechanics,
): boolean {
  return (
    (attack.attackType === "ranged" || attack.reachFeet !== undefined) &&
    (attack.attackType === "melee" || attack.rangeFeet !== undefined)
  );
}

/**
 * The single path-bearing attack support profile shared by authored admission
 * and runtime projection.  Callers translate effect ordinals into their own
 * graph paths; the support owner remains responsible for the effect rules.
 */
export function statBlockAttackMechanicsSupport(
  attack: CreatureAttackRollMechanics,
): StatBlockAttackMechanicsSupport {
  const issues: StatBlockAttackMechanicsSupportIssue[] = [];
  for (const [index, effect] of attack.onHit.entries()) {
    if (statBlockAttackHitEffectIsSupported(effect)) continue;
    issues.push({
      kind: "unsupportedEffect",
      effectOrdinal: PositiveInteger(index + 1),
    });
  }

  const mechanicsSupported =
    attack.multiattackCount === undefined &&
    attack.attackBonus.kind === "literal" &&
    supportedStatBlockAttackDamage(attack) !== null &&
    statBlockAttackHitRidersAreSupported(attack) &&
    attackStatesItsDistances(attack);
  if (!mechanicsSupported) issues.push({ kind: "unsupportedMechanics" });

  const [first, ...rest] = issues;
  return first === undefined
    ? { kind: "supported" }
    : { kind: "unsupported", issues: [first, ...rest] };
}

export function creatureAttackRollMechanicsAreSupported(
  attack: CreatureAttackRollMechanics,
): attack is SupportedCreatureAttackRollMechanics {
  return statBlockAttackMechanicsSupport(attack).kind === "supported";
}
