// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ALTERNATIVE_DAMAGE
import { Match } from "effect";
import type {
  BoundSupportedAttackActionOption,
  StatBlockAttackAlternativeDamageCondition,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { targetIsGrappledBy } from "./creature-state-leaves.ts";
import { attackerMovedStraightTowardTarget } from "./stat-block-straight-movement-rider.ts";
import { combatantIsBloodied } from "./unit-feature-discovery.ts";

type AttackCircumstances = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  /** The creature attacked, or `null` for an object. */
  readonly target: BattleCreatureState | null;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};

/**
 * The attack once its target is known, marked when a hit deals the alternative
 * to its first damage component. Whether a creature is Bloodied or Grappled is
 * judged before the hit's own damage and grapple.
 */
export function attackWithSettledAlternativeDamage<
  Attack extends BoundSupportedAttackActionOption,
>(input: AttackCircumstances & { readonly attack: Attack }): Attack {
  const { attack } = input;
  if (attack.kind !== "statBlockAttack") return attack;
  const { alternative } = attack.attack.onHit.damage;
  return alternative !== undefined &&
    alternativeDamageApplies(input, alternative.when)
    ? { ...attack, alternativeDamageApplies: true }
    : attack;
}

function alternativeDamageApplies(
  input: AttackCircumstances,
  when: StatBlockAttackAlternativeDamageCondition,
): boolean {
  const { target } = input;
  return Match.value(when).pipe(
    Match.discriminatorsExhaustive("kind")({
      sourceIsBloodied: () => {
        const attacker = input.state.combatants.get(input.attackerId);
        return attacker !== undefined && combatantIsBloodied(attacker);
      },
      // Only a creature can be Bloodied (rules-glossary.md, "Bloodied").
      targetIsBloodied: () => target !== null && combatantIsBloodied(target),
      targetIsGrappledBySource: () =>
        target !== null &&
        targetIsGrappledBy(input.state, target.combatantId, input.attackerId),
      sourceMovedStraightTowardTarget: ({ minimumMovementFeet }) =>
        target !== null &&
        attackerMovedStraightTowardTarget(
          { ...input, targetId: target.combatantId },
          minimumMovementFeet,
        ),
    }),
  );
}
