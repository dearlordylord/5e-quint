// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ENCLOSING_BARRIER
//
// The barrier that a spell put around one creature: who is behind it, and which
// creatures it keeps apart.
// RAW: .references/srd-5.2.1/spells.md, "Resilient Sphere" ("Nothing—not
// physical objects, energy, or other spell effects—can pass through the
// barrier, in or out, though a creature in the sphere can breathe there. The
// sphere is immune to all damage, and a creature or object inside can't be
// damaged by attacks or effects originating from outside, nor can a creature
// inside the sphere damage anything outside it.").
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";

type CombatantsBattle = Pick<BattleState, "combatants">;

type EnclosingBarrierEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "enclosingBarrier" }
>;

export function isEnclosingBarrierEffect(
  effect: BattleActiveEffect,
): effect is EnclosingBarrierEffect {
  return effect.kind === "enclosingBarrier";
}

export function creatureIsEnclosed(
  creature: BattleCreatureState | undefined,
): boolean {
  return creature?.activeEffects.some(isEnclosingBarrierEffect) === true;
}

export function combatantIsEnclosed(
  state: CombatantsBattle,
  combatantId: CombatantId,
): boolean {
  return creatureIsEnclosed(state.combatants.get(combatantId));
}

/** Whether a barrier around either creature keeps the two apart. */
export function barrierSeparates(
  state: CombatantsBattle,
  oneId: CombatantId,
  otherId: CombatantId,
): boolean {
  return (
    oneId !== otherId &&
    (combatantIsEnclosed(state, oneId) || combatantIsEnclosed(state, otherId))
  );
}

/** The creatures on the battlefield that no barrier keeps from the actor. */
export function combatantsReachableBy(
  state: CombatantsBattle,
  actorId: CombatantId,
): readonly BattleCreatureState[] {
  return combatantsOnBattlefield(state).filter(
    ({ combatantId }) => !barrierSeparates(state, actorId, combatantId),
  );
}

export function combatantIdsReachableBy(
  state: CombatantsBattle,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantsReachableBy(state, actorId).map(
    ({ combatantId }) => combatantId,
  );
}

/** The creatures the actor can reach that aren't dead, itself too. */
export function livingCombatantIdsReachableBy(
  state: CombatantsBattle,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantsReachableBy(state, actorId)
    .filter((combatant) => !zeroHpLifecycleIsTerminal(combatant))
    .map(({ combatantId }) => combatantId);
}
