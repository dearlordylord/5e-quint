// A spell target's prerequisites that don't depend on where it stands: no
// magical-effect interdiction, and whatever the spell's procedure requires
// of the target itself. Its imports stay below the spell routes, so the
// saving throw modifier collector can read it.
import { deathSaveStateIsDead } from "@dnd/shared-algebras/death-saves-algebra";
import { combatantOnBattlefield } from "./away-from-battlefield.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { SpellRevival } from "../procedure-execution/spell-execution-vocabulary.ts";
import { creatureDiedWithin } from "./creature-death.ts";
import { combatantWearingArmor } from "./creature-state-leaves.ts";
import { battleCreatureType } from "./domain-helpers.ts";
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
  const target = combatantOnBattlefield(state, targetId);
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
  if (invocation.procedure === "makeStable") {
    return combatantCanBeMadeStable(target);
  }
  if (invocation.procedure === "reviveDeadCreature") {
    return combatantCanBeRevived(state, target, invocation.revival);
  }
  const targetCreatureType = battleCreatureType(target);
  if (
    invocation.procedure === "saveGatedCondition" &&
    invocation.targetCreatureTypes !== null &&
    (targetCreatureType === null ||
      !invocation.targetCreatureTypes.includes(targetCreatureType))
  ) {
    return false;
  }
  return true;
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
