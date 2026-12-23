// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Fire Elemental, "Burn": "If the
// target is a creature or a flammable object, it starts burning." Magmin,
// "Touch": "[...] a flammable object that isn't being worn or carried [...]".
// Barbed Devil and Horned Devil, "Hurl Flame": "If the target is a flammable
// object that isn't being worn or carried, it starts burning."
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import type {
  StatBlockAttackBurningRider,
  StatBlockAttackStartBurningEffect,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";
import { lastHitRiderAfterBaseDamage } from "./statblock-attack-last-hit-rider-support.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];

export function statBlockAttackHitEffectIsStartBurning(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackStartBurningEffect {
  return effect.kind === "start_burning";
}

/**
 * The fire an attack's hit starts, as its last effect and its only rider, after
 * base damage alone. An empty list is a hit without one; `null` is one the
 * battle can't place.
 */
export function supportedStatBlockAttackBurningRiders(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackBurningRider[];
export function supportedStatBlockAttackBurningRiders(
  attack: Pick<CreatureAttackRollMechanics, "onHit">,
): readonly StatBlockAttackBurningRider[] | null;
export function supportedStatBlockAttackBurningRiders({
  onHit,
}: Pick<CreatureAttackRollMechanics, "onHit">):
  | readonly StatBlockAttackBurningRider[]
  | null {
  return (
    lastHitRiderAfterBaseDamage(
      onHit,
      "start_burning",
      statBlockAttackHitEffectIsStartBurning,
    )?.map(({ creaturesAreUnaffected, flammableObjects }) => ({
      ...optionalProperty("creaturesAreUnaffected", creaturesAreUnaffected),
      flammableObjects,
    })) ?? null
  );
}
