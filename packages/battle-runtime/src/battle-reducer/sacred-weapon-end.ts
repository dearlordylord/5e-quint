import type { BattleActiveEffect } from "../active-effect/types.ts";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";

type SacredWeaponEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "paladinSacredWeapon" }
>;

/** Whether the effect is the Sacred Weapon that the creature itself used. */
export function isOwnSacredWeapon(
  creature: BattleCreatureState,
  effect: BattleActiveEffect,
): effect is SacredWeaponEffect {
  return (
    effect.kind === "paladinSacredWeapon" &&
    effect.sourceCombatantId === creature.combatantId
  );
}

/**
 * The Sacred Weapons the creature can end now, by the procedure that used each.
 * It can while one lasts, even when it can take no actions: "You can end this
 * effect early (no action required)" (SRD 5.2.1 classes.md:6049).
 */
export function endableSacredWeapons(
  creature: BattleCreatureState | undefined,
): ReadonlySet<BattleProcedureExecutionRef> {
  return new Set(
    creature?.activeEffects.flatMap((effect) =>
      isOwnSacredWeapon(creature, effect) ? [effect.sourceProcedureRef] : [],
    ),
  );
}
