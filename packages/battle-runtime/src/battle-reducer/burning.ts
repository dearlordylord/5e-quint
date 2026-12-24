// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT
// The Burning hazard: who burns, and what starts and ends it.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Burning [Hazard]": "A burning
// creature or object takes 1d4 Fire damage at the start of each of its turns. As
// an action, you can extinguish fire on yourself by giving yourself the Prone
// condition and rolling on the ground. The fire also goes out if it is doused,
// submerged, or suffocated."
import type {
  BattleActiveEffect,
  BurningActiveEffect,
  SpellTurnStartDamage,
} from "../active-effect/types.ts";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import type {
  StatBlockAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleObjectFlammability,
  BattleState,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { battleWithCreature } from "./battle-with-creature.ts";

/** The damage a burning creature takes at the start of each of its turns. */
export const BURNING_TURN_START_DAMAGE = {
  expr: { dice: 1, dieSize: 4 },
  damageType: "fire",
} as const satisfies SpellTurnStartDamage;

export function isBurningEffect(
  effect: BattleActiveEffect,
): effect is BurningActiveEffect & BattleActiveEffect {
  return effect.kind === "burning";
}

export function creatureIsBurning(
  creature: BattleCreatureState | undefined,
): boolean {
  return creature?.activeEffects.some(isBurningEffect) ?? false;
}

/**
 * The battle once the creature burns. One that already burns keeps the fire it
 * has: Burning is a state, not a stack of fires (ASSUMPTIONS A144).
 */
export function battleWithCreatureBurning(
  state: BattleState,
  creatureId: CombatantId,
  source: BattleActiveEffectSource,
): BattleState {
  const creature = state.combatants.get(creatureId);
  if (creature === undefined || creatureIsBurning(creature)) return state;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: creature,
    effect: {
      kind: "burning",
      ...source,
      outlivesSource: true,
      expiresAt: { kind: "untilExtinguished" },
    },
  });
  return battleWithCreature(state, {
    ...owner,
    activeEffects: [...owner.activeEffects, effect],
  });
}

/** The creature once the fire on it is out. */
export function creatureWithFireOut(
  creature: BattleCreatureState,
): BattleCreatureState {
  return {
    ...creature,
    activeEffects: creature.activeEffects.filter(
      (effect) => !isBurningEffect(effect),
    ),
  };
}

/** The battle once a stat block attack has hit a creature it may set on fire. */
export function battleWithStatBlockAttackBurning(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: StatBlockAttackActionOption;
}): BattleState {
  const { state, attackerId, targetId, attack } = input;
  const rider = attack.attack.onHit.burningRider;
  return rider === undefined || rider.creaturesAreUnaffected === true
    ? state
    : battleWithCreatureBurning(state, targetId, {
        sourceProcedureRef: attack.procedureRef,
        sourceCombatantId: attackerId,
      });
}

/** Whether the table must say if an object the attack targets can burn. */
export function attackRequiresObjectFlammability(
  attack: SupportedAttackActionOption,
): boolean {
  return (
    attack.kind === "statBlockAttack" &&
    attack.attack.onHit.burningRider !== undefined
  );
}

/** Whether the attack's hit sets an object like this one on fire. */
export function attackSetsObjectOnFire(
  attack: SupportedAttackActionOption,
  flammability: BattleObjectFlammability | undefined,
): boolean {
  const rider =
    attack.kind === "statBlockAttack"
      ? attack.attack.onHit.burningRider
      : undefined;
  return (
    rider !== undefined &&
    (flammability?.kind === "flammableUnattended" ||
      (flammability?.kind === "flammableWornOrCarried" &&
        rider.flammableObjects === "any"))
  );
}
