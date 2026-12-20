// RAW: .references/srd-5.2.1/monsters-A-Z.md, Wraith and Specter, "Life
// Drain": "Hit: ... Necrotic damage. If the target is a creature, its Hit
// Point maximum decreases by an amount equal to the damage taken."
// playing-the-game.md, "Hit Point Maximum of 0": "A creature dies if its Hit
// Point maximum reaches 0."
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import type {
  SupportedAttackActionOption,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import type { HitPointMaximumDecrease } from "./procedure-execution/spell-execution-vocabulary.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

/**
 * A hit's drain has no floor of its own: the maximum may reach 0, and the
 * creature dies.
 */
const STAT_BLOCK_ATTACK_HIT_POINT_MAXIMUM_DECREASE: HitPointMaximumDecrease = {
  amount: "damageTaken",
  floor: 0,
};

export function statBlockAttackHitEffectIsHitPointMaximumDecrease(
  effect: CreatureAttackHitEffect,
): boolean {
  return effect.kind === "decrease_hit_point_maximum_by_damage_taken";
}

/**
 * The drain an attack's hit carries, as its last effect and at most once,
 * after the damage it measures. An empty list is a hit with no drain; `null`
 * is a drain the battle can't place.
 */
export function supportedStatBlockAttackHitPointMaximumDecreases(
  attack: SupportedCreatureAttackRollMechanics,
): readonly HitPointMaximumDecrease[];
export function supportedStatBlockAttackHitPointMaximumDecreases(
  attack: CreatureAttackHitEffects,
): readonly HitPointMaximumDecrease[] | null;
export function supportedStatBlockAttackHitPointMaximumDecreases(
  attack: CreatureAttackHitEffects,
): readonly HitPointMaximumDecrease[] | null {
  const drains = attack.onHit.filter(
    statBlockAttackHitEffectIsHitPointMaximumDecrease,
  );
  if (drains.length === 0) return [];
  const last = attack.onHit.at(-1);
  return drains.length === 1 &&
    last !== undefined &&
    statBlockAttackHitEffectIsHitPointMaximumDecrease(last)
    ? [STAT_BLOCK_ATTACK_HIT_POINT_MAXIMUM_DECREASE]
    : null;
}

/** The drain the attack's hit deals with its damage, if it has one. */
export function attackHitPointMaximumDecrease(
  attack: SupportedAttackActionOption,
): HitPointMaximumDecrease | undefined {
  return attack.kind === "statBlockAttack"
    ? attack.attack.onHit.hitPointMaximumDecrease
    : undefined;
}
