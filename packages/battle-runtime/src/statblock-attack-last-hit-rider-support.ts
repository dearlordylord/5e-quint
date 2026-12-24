import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];

/**
 * The hit's effect of `kind`, as its last effect and its only rider, after
 * base damage alone. An empty list is a hit without one; `null` is one the
 * battle can't place.
 */
export function lastHitRiderAfterBaseDamage<
  Effect extends CreatureAttackHitEffect,
>(
  onHit: readonly CreatureAttackHitEffect[],
  kind: Effect["kind"],
  isSupported: (effect: CreatureAttackHitEffect) => effect is Effect,
): readonly Effect[] | null {
  if (!onHit.some((effect) => effect.kind === kind)) return [];
  const last = onHit.at(-1);
  return last !== undefined &&
    isSupported(last) &&
    onHit.slice(0, -1).every((effect) => effect.kind === "damage")
    ? [last]
    : null;
}
