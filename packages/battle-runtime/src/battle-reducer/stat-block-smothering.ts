// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SMOTHERING_GRAPPLE
// A hit that can smother its target instead of dealing damage (ASSUMPTIONS
// A158).
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Animated Rug of Smothering,
// "Smother": "If the target is a Medium or smaller creature, the rug can give
// it the Grappled condition (escape DC 13) instead of dealing damage. Until the
// grapple ends, the target has the Blinded and Restrained conditions, is
// suffocating, and takes 10 (2d6 + 3) Bludgeoning damage at the start of each
// of its turns."
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattleState,
  BattleUnitFeatureDecisionHole,
} from "../battle-state-execution.ts";
import {
  SMOTHERING_DECISION_HOLE_ID,
  SMOTHERING_DECISION_HOLE_INSTANCE,
} from "./domain-constants.ts";
import { attackGrappleTakesHold } from "./stat-block-grapple.ts";

export type SmotheringDecisionFill = Extract<
  BattleFill,
  { readonly kind: "unitFeatureDecision" }
>;

/**
 * The attack once its hit has settled whether it smothers its target. The
 * attacker is asked after the hit and before the damage, and only when the
 * grapple would take hold: otherwise the hit deals its damage.
 */
export function attackWithSmotheringDecision<
  Attack extends SupportedAttackActionOption,
>(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState | undefined;
  readonly attack: Attack;
  readonly hit: boolean;
  readonly fill: SmotheringDecisionFill | undefined;
}):
  | { readonly tag: "decided"; readonly attack: Attack }
  | { readonly tag: "needsHole"; readonly hole: BattleUnitFeatureDecisionHole }
  | { readonly tag: "invalid"; readonly message: string } {
  const { state, target, attack, fill } = input;
  if (!input.hit || !attackCanSmother(state, target, attack)) {
    return fill === undefined
      ? { tag: "decided", attack }
      : {
          tag: "invalid",
          message: "This attack can't smother its target.",
        };
  }
  if (fill === undefined) {
    return {
      tag: "needsHole",
      hole: {
        kind: "unitFeatureDecision",
        holeId: SMOTHERING_DECISION_HOLE_ID,
        holeInstanceKey: SMOTHERING_DECISION_HOLE_INSTANCE,
        label: "Grapple and smother the target instead of dealing damage",
        choices: ["use", "decline"],
      },
    };
  }
  if (fill.value === "use") {
    return {
      tag: "decided",
      attack: { ...attack, smothersInsteadOfDamage: true },
    };
  }
  return fill.value === "decline"
    ? { tag: "decided", attack }
    : {
        tag: "invalid",
        message: "The smothering decision must be use or decline.",
      };
}

function attackCanSmother(
  state: BattleState,
  target: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): boolean {
  if (attack.kind !== "statBlockAttack" || target === undefined) return false;
  const { grappleRider } = attack.attack.onHit;
  return (
    grappleRider?.smothering !== undefined &&
    attackGrappleTakesHold(state, target, grappleRider)
  );
}

/** Whether the hit smothers its target, so it deals no damage at all. */
export function attackSmothersInsteadOfDamage(
  attack: SupportedAttackActionOption,
): boolean {
  return (
    attack.kind === "statBlockAttack" && attack.smothersInsteadOfDamage === true
  );
}
