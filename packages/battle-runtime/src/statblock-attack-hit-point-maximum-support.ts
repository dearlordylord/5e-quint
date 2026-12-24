// RAW: .references/srd-5.2.1/monsters-A-Z.md, Wraith and Specter, "Life
// Drain": "Hit: ... Necrotic damage. If the target is a creature, its Hit
// Point maximum decreases by an amount equal to the damage taken." Clay Golem,
// "Slam": "[...] plus 6 (1d12) Acid damage, and the target's Hit Point maximum
// decreases by an amount equal to the Acid damage taken."
// playing-the-game.md, "Hit Point Maximum of 0": "A creature dies if its Hit
// Point maximum reaches 0."
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import type {
  StatBlockAttackHitPointMaximumDecrease,
  SupportedAttackActionOption,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;
type HitPointMaximumDecreaseEffect = Extract<
  CreatureAttackHitEffect,
  { readonly kind: "decrease_hit_point_maximum_by_damage_taken" }
>;

/**
 * A hit's drain has no floor of its own: the maximum may reach 0, and the
 * creature dies.
 */
const statBlockAttackHitPointMaximumDecrease = ({
  damageType,
}: HitPointMaximumDecreaseEffect): StatBlockAttackHitPointMaximumDecrease => ({
  amount: "damageTaken",
  floor: 0,
  ...optionalProperty("damageType", damageType),
});

/** A drain of one damage type measures damage the hit deals. */
const hitDealsDrainedDamage = (
  attack: CreatureAttackHitEffects,
  { damageType }: HitPointMaximumDecreaseEffect,
): boolean =>
  damageType === undefined ||
  attack.onHit.some(
    (effect) => effect.kind === "damage" && effect.damageType === damageType,
  );

export function statBlockAttackHitEffectIsHitPointMaximumDecrease(
  effect: CreatureAttackHitEffect,
): effect is HitPointMaximumDecreaseEffect {
  return effect.kind === "decrease_hit_point_maximum_by_damage_taken";
}

/**
 * The drain an attack's hit carries, as its last effect and at most once,
 * after the damage it measures. An empty list is a hit with no drain; `null`
 * is a drain the battle can't place.
 */
export function supportedStatBlockAttackHitPointMaximumDecreases(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackHitPointMaximumDecrease[];
export function supportedStatBlockAttackHitPointMaximumDecreases(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackHitPointMaximumDecrease[] | null;
export function supportedStatBlockAttackHitPointMaximumDecreases(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackHitPointMaximumDecrease[] | null {
  const drains = attack.onHit.filter(
    statBlockAttackHitEffectIsHitPointMaximumDecrease,
  );
  if (drains.length === 0) return [];
  const last = attack.onHit.at(-1);
  return drains.length === 1 &&
    last !== undefined &&
    statBlockAttackHitEffectIsHitPointMaximumDecrease(last) &&
    hitDealsDrainedDamage(attack, last)
    ? [statBlockAttackHitPointMaximumDecrease(last)]
    : null;
}

/** The drain the attack's hit deals with its damage, if it has one. */
export function attackHitPointMaximumDecrease(
  attack: SupportedAttackActionOption,
): StatBlockAttackHitPointMaximumDecrease | undefined {
  return attack.kind === "statBlockAttack"
    ? attack.attack.onHit.hitPointMaximumDecrease
    : undefined;
}
