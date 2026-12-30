// A spell target's prerequisites that don't depend on where it stands: no
// magical-effect interdiction, and whatever the spell's procedure requires
// of the target itself. Its imports stay below the spell routes, so the
// saving throw modifier collector can read it.
import { deathSaveStateIsDead } from "@dnd/shared-algebras/death-saves-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { SpellRevival } from "../procedure-execution/spell-execution-vocabulary.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { creatureDiedWithin } from "./creature-death.ts";
import { combatantWearingArmor } from "./creature-state-leaves.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { combatantIsEnclosed } from "./enclosing-barrier.ts";
import { effectiveHitPointMaximum } from "./hit-point-maximum.ts";
import {
  SPELL_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";

type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;

export function spellTargetHasNonSpatialPrerequisites(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: RuntimeSpellProcedure,
): boolean {
  const target = targetNoBarrierKeeps(state, actorId, targetId);
  if (target === undefined) return false;
  if (
    magicalEffectTargetsInterdictionMessage({
      state,
      source: SPELL_MAGICAL_EFFECT_SOURCE,
      targetIds: [targetId],
    }) !== null
  ) {
    return false;
  }
  if (
    invocation.procedure === "persistentArmorEffect" &&
    combatantWearingArmor(state, target)
  ) {
    return false;
  }
  if (
    invocation.procedure === "markedDamageRider" &&
    invocation.action === "transfer" &&
    targetId === invocation.activeEffect.targetCombatantId
  ) {
    return false;
  }
  if (
    invocation.procedure === "linkedDefenseResistanceDamageShare" &&
    targetId === actorId
  ) {
    return false;
  }
  if (invocation.procedure === "enclosingBarrier") {
    return creatureSizeIsAtMost(
      combatantEffectiveSize(state, target),
      invocation.maxTargetSize,
    );
  }
  if (invocation.procedure === "makeStable") {
    return combatantCanBeMadeStable(target);
  }
  if (invocation.procedure === "reviveDeadCreature") {
    return combatantCanBeRevived(state, target, invocation.revival);
  }
  return (
    invocation.procedure !== "saveGatedCondition" ||
    targetSuitsTheSpellsCondition(state, target, invocation)
  );
}

type SaveGatedConditionProcedure = Extract<
  RuntimeSpellProcedure,
  { readonly procedure: "saveGatedCondition" }
>;

function targetSuitsTheSpellsCondition(
  state: BattleState,
  target: BattleCreatureState,
  invocation: SaveGatedConditionProcedure,
): boolean {
  return (
    targetMayHearTheSpell(state, target, invocation) &&
    targetHasTheSpellsCreatureType(target, invocation)
  );
}

/** A Deafened creature "can't hear" (SRD 5.2.1 rules glossary). */
function targetMayHearTheSpell(
  state: BattleState,
  target: BattleCreatureState,
  invocation: SaveGatedConditionProcedure,
): boolean {
  return (
    !spellSpeaksToItsTarget(invocation) ||
    !hasCondition(combatantConditions(state, target), "deafened")
  );
}

function targetHasTheSpellsCreatureType(
  target: BattleCreatureState,
  { targetCreatureTypes }: SaveGatedConditionProcedure,
): boolean {
  const creatureType = battleCreatureType(target);
  return (
    targetCreatureTypes === null ||
    (creatureType !== null && targetCreatureTypes.includes(creatureType))
  );
}

/** Whether the target must hear and understand what the caster says to it. */
export function spellSpeaksToItsTarget(
  invocation: RuntimeSpellProcedure,
): boolean {
  return (
    invocation.procedure === "saveGatedCondition" &&
    invocation.addressee !== undefined
  );
}

/**
 * The target, unless a barrier around it is in the way. A barrier around the
 * caster doesn't count here, because a glyph releases its stored spell from
 * where it is: the target choices and enclosing-barrier-acts.ts stop the spells
 * that the caster casts itself. In the same way the target choices and
 * away-from-battlefield.ts keep an answer from naming a creature off the
 * battlefield, and one named before it left stays the target.
 */
function targetNoBarrierKeeps(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
): BattleCreatureState | undefined {
  const target = state.combatants.get(targetId);
  return target === undefined ||
    (targetId !== actorId && combatantIsEnclosed(state, targetId))
    ? undefined
    : target;
}

function combatantCanBeRevived(
  state: BattleState,
  combatant: BattleCreatureState,
  revival: SpellRevival,
): boolean {
  return (
    Number(effectiveHitPointMaximum(combatant)) > 0 &&
    creatureDiedWithin(state, combatant, revival.deathWindowTicks)
  );
}

function combatantCanBeMadeStable(combatant: BattleCreatureState): boolean {
  return (
    Number(combatant.hp) === 0 &&
    combatant.zeroHpLifecycle.policy === "usesDeathSavingThrows" &&
    !deathSaveStateIsDead(combatant.zeroHpLifecycle.deathSaves)
  );
}
