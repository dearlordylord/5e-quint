import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { ATTACK_ROLL_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  duplicateHitInterceptionCheck,
  type DuplicateHitInterceptionResult,
} from "./duplicate-hit-interception.ts";
import { combatantSenses } from "./observer-senses.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import type { SpellFillSet } from "./spells-resolve-fill-set.ts";
import { triggeredUseFillsOutsidePoint } from "./triggered-use-stage.ts";

type SpellFills = Extract<SpellFillSet, { readonly tag: "ok" }>;

type SpellAttack = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly hit: boolean;
  /** Whether the attack goes on after the Reactions to its hit. */
  readonly hitReactionsAreDone: boolean;
  readonly fillSet: SpellFills;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

/**
 * Whether Mirror Image's duplicates take the hit of a spell's one attack,
 * whether the spell is cast now or was readied and is released now. They come
 * before the Reactions to the hit.
 */
export function spellAttackDuplicateHit(
  attack: SpellAttack,
): DuplicateHitInterceptionResult {
  // The window at the hit opens only if no duplicate took the hit. That roll
  // stands, though a Reaction since then can have destroyed a duplicate.
  if (attack.hitReactionsAreDone) return { tag: "hitCaster" };
  if (attack.hit) return duplicatesAtHit(attack);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (attack.fillSet.duplicateHitInterceptionRoll !== undefined) {
    return {
      tag: "invalid",
      message:
        "duplicate-hit interception duplicate roll is only valid after an attack-roll hit.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "notAvailable" };
}

function duplicatesAtHit({
  state,
  attackerId,
  target,
  fillSet,
  battleObserverSenses,
}: SpellAttack): DuplicateHitInterceptionResult {
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined) return { tag: "notAvailable" };
  const interception = duplicateHitInterceptionCheck({
    state,
    attacker,
    target: state.combatants.get(target.combatantId) ?? target,
    attackerSenses: combatantSenses(state, attackerId, battleObserverSenses),
    triggeringAttackRollHoleId: ATTACK_ROLL_HOLE_ID,
    fill: fillSet.duplicateHitInterceptionRoll,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    interception.tag === "hitDuplicate" &&
    fillsAfterDuplicatesArePresent(fillSet)
  ) {
    return {
      tag: "invalid",
      message:
        "Spell attack damage and after-hit fills are not valid when duplicate-hit interception redirects the hit to a duplicate.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return interception;
}

function fillsAfterDuplicatesArePresent(fillSet: SpellFills): boolean {
  return (
    triggeredUseFillsOutsidePoint(fillSet.triggeredUseFills, {
      attackRollHoleId: ATTACK_ROLL_HOLE_ID,
      outcome: "attackHit",
    }) ||
    fillSet.damageRoll !== undefined ||
    fillSet.damageDispositions.length > 0 ||
    fillSet.spellDamageReductionRolls.length > 0 ||
    fillSet.concentrationSavingThrows.length > 0 ||
    fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.length > 0 ||
    fillSet.attackBurstDamageRoll !== undefined
  );
}
