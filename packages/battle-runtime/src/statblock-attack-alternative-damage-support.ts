// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ALTERNATIVE_DAMAGE
// RAW: .references/srd-5.2.1/animals.md, Swarm of Bats, "Bites": "Hit: 5 (2d4)
// Piercing damage, or 2 (1d4) Piercing damage if the swarm is Bloodied."
import { movementFeet } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { Match } from "effect";
import type {
  FixedStatBlockDamageAmount,
  StatBlockAttackAlternativeDamageCondition,
} from "./battle-action-options.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type DamageWithAlternativeEffect = Extract<
  CreatureAttackHitEffect,
  { readonly kind: "damage_with_alternative" }
>;

/**
 * What the hit's first damage is instead, and when. `undefined` is a hit with
 * no alternative; `null` is one the battle can't place: a second one, one after
 * other damage, or one beside bonus damage.
 */
export function supportedStatBlockAttackAlternativeDamage(
  onHit: readonly CreatureAttackHitEffect[],
):
  | {
      readonly when: StatBlockAttackAlternativeDamageCondition;
      readonly amount: FixedStatBlockDamageAmount;
    }
  | null
  | undefined {
  const [effect, ...others] = onHit.filter(
    (candidate): candidate is DamageWithAlternativeEffect =>
      candidate.kind === "damage_with_alternative",
  );
  if (effect === undefined) return undefined;
  return others.length === 0 &&
    onHit[0] === effect &&
    onHit.every(({ kind }) => kind !== "conditional_bonus_damage")
    ? {
        when: alternativeDamageCondition(effect.alternative.when),
        amount: effect.alternative.amount,
      }
    : null;
}

function alternativeDamageCondition(
  when: DamageWithAlternativeEffect["alternative"]["when"],
): StatBlockAttackAlternativeDamageCondition {
  return Match.value(when).pipe(
    Match.discriminatorsExhaustive("kind")({
      source_is_bloodied: () => ({ kind: "sourceIsBloodied" as const }),
      target_is_bloodied: () => ({ kind: "targetIsBloodied" as const }),
      target_is_grappled_by_source: () => ({
        kind: "targetIsGrappledBySource" as const,
      }),
      source_moved_straight_toward_target: ({ minimumMovementFeet }) => ({
        kind: "sourceMovedStraightTowardTarget" as const,
        minimumMovementFeet: movementFeet(minimumMovementFeet),
      }),
    }),
  );
}
