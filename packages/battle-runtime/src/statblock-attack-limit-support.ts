// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SHORT_LIVED_EFFECT_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Balor, "Lightning Blade": "the
// target can't take Reactions until the start of the balor's next turn." Frost
// Giant, "Great Bow": "and the target's Speed decreases by 10 feet until the end
// of its next turn." Merfolk Skirmisher, "Ocean Spear": "If the target is a
// creature, its Speed decreases by 10 feet until the end of its next turn."
import { movementFeet } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import type {
  StatBlockAttackLimit,
  StatBlockAttackLimitEffect,
  StatBlockAttackLimitRider,
  SupportedAttackActionOption,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

export function statBlockAttackHitEffectIsLimit(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackLimitEffect {
  return (
    effect.kind === "prevent_reactions" || effect.kind === "decrease_speed"
  );
}

/**
 * The limit an attack's hit puts on its target, as its last effect and its
 * only rider, after base damage alone. An empty list is a hit without one;
 * `null` is one the battle can't place.
 */
export function supportedStatBlockAttackLimitRiders(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackLimitRider[];
export function supportedStatBlockAttackLimitRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackLimitRider[] | null;
export function supportedStatBlockAttackLimitRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackLimitRider[] | null {
  const effects: readonly CreatureAttackHitEffect[] = attack.onHit;
  if (!effects.some(statBlockAttackHitEffectIsLimit)) return [];
  const last = effects.at(-1);
  return last !== undefined &&
    statBlockAttackHitEffectIsLimit(last) &&
    effects.slice(0, -1).every((effect) => effect.kind === "damage")
    ? [limitRider(last)]
    : null;
}

function limitRider(
  effect: StatBlockAttackLimitEffect,
): StatBlockAttackLimitRider {
  return effect.kind === "prevent_reactions"
    ? { kind: "reactionsPrevented", expiresAt: effect.expiresAt.kind }
    : {
        kind: "speedDecreased",
        feet: movementFeet(effect.feet),
        expiresAt: effect.expiresAt.kind,
      };
}

/** The limit the attack's hit puts on its target, if it has one. */
export function attackLimit(
  attack: SupportedAttackActionOption,
): StatBlockAttackLimit | undefined {
  if (attack.kind !== "statBlockAttack") return undefined;
  const rider = attack.attack.onHit.limitRider;
  return rider === undefined
    ? undefined
    : { procedureRef: attack.procedureRef, rider };
}
