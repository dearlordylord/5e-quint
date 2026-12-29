// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-BONUS-ACTION-LIFECYCLE-001 RAW-STAT-BLOCK-LEGENDARY-ACTION-LIFECYCLE-001 RAW-STAT-BLOCK-MULTIATTACK-001 RAW-STAT-BLOCK-LIMITED-USAGE-001
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties stat-block.bonus-action-lifecycle stat-block.legendary-action-lifecycle stat-block.multiattack stat-block.resource-lifecycle
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.BONUS_ACTION_LIFECYCLE BATTLE.STAT_BLOCK.LEGENDARY_ACTION_LIFECYCLE BATTLE.STAT_BLOCK.MULTIATTACK BATTLE.STAT_BLOCK.RESOURCE_LIFECYCLE

import type {
  CharacterAttackExecutionSelection,
  StatBlockAttackExecutionSelection,
  BoundSupportedAttackActionOption,
  StatBlockAttackSection,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { attackExecutionSelectionForOption } from "../battle-action-options.ts";
import type {
  BattleStatBlockProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  type BattleState,
  type StatBlockBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  statBlockMultiattackListedProcedureRefs,
  statBlockMultiattackOccurrencesForHeads,
  statBlockProcedureBinding,
  spendStatBlockProcedureResources,
  spendStatBlockThrownWeapon,
  type StatBlockExecutionState,
  type StatBlockMultiattackDispatchResourceDemand,
  type StatBlockMultiattackProcedure,
  type StatBlockProcedureBindingFor,
} from "../stat-block-execution-state.ts";
export { statBlockAttackActionOptions } from "../stat-block-execution-state.ts";
import { mapActiveDruidWildShapeExecution } from "./druid-wild-shape.ts";
import { statBlockExecutionForActor } from "./stat-block-execution-for-actor.ts";
import { combatantHasSaveGatedTurnConstraintAttackCap } from "./save-gated-turn-constraint-turn-resources.ts";

export function statBlockMultiattackDispatchResourceDemandForActor(
  state: BattleState,
  actor: StatBlockBattleCreatureState,
  binding: StatBlockProcedureBindingFor<StatBlockMultiattackProcedure>,
): StatBlockMultiattackDispatchResourceDemand {
  return combatantHasSaveGatedTurnConstraintAttackCap(state, actor)
    ? {
        kind: "oneListedDispatch",
        procedureRefs: statBlockMultiattackListedProcedureRefs(
          binding.procedure,
        ),
      }
    : {
        kind: "allListedDispatches",
        occurrences: statBlockMultiattackOccurrencesForHeads(
          binding.procedure,
          Number(actor.origin.execution.multipleHeads?.livingHeads ?? 0),
        ),
      };
}

export function attackActionOptionIsOrdinaryAttackAction(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): boolean {
  return (
    attack.kind !== "statBlockAttack" ||
    statBlockAttackProcedureSection(state, actorId, attack.procedureRef) ===
      "actions"
  );
}

/**
 * The section of the actor's Stat Block, or of its Wild Shape form's, that has
 * the attack. A form's attack that has hit keeps it once the form has ended.
 */
export function statBlockAttackProcedureSection(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): StatBlockAttackSection | null {
  const origin = state.combatants.get(actorId)?.origin;
  if (origin === undefined) return null;
  const executions =
    origin.kind === "statBlock"
      ? [origin.execution]
      : (origin.druidWildShapeAvailableForms ?? []).map(
          ({ execution }) => execution,
        );
  const binding = executions
    .map((execution) => statBlockProcedureBinding(execution, procedureRef))
    .find((candidate) => candidate !== undefined);
  return statBlockAttackBindingSection(binding);
}

function statBlockAttackBindingSection(
  binding: ReturnType<typeof statBlockProcedureBinding>,
): StatBlockAttackSection | null {
  if (binding?.procedure.kind === "attack") return binding.procedure.section;
  if (binding?.procedure.kind === "unarmedStrike") {
    return binding.procedure.section;
  }
  return null;
}

export function spendStatBlockAttackResources(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): BattleState {
  const { attack } = input;
  if (attack.kind !== "statBlockAttack") return input.state;
  return mapStatBlockExecutionForActor(
    input.state,
    input.actorId,
    (execution) =>
      spendStatBlockProcedureResources(execution, attack.procedureRef),
  );
}

/** Uses up the weapon an accepted stat block throw sends away. */
export function spendStatBlockThrownWeaponForActor(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): BattleState {
  return mapStatBlockExecutionForActor(state, actorId, (execution) =>
    spendStatBlockThrownWeapon(execution, procedureRef),
  );
}

/** Updates the actor's own stat block execution, or its Wild Shape form's. */
export function mapStatBlockExecutionForActor(
  state: BattleState,
  actorId: CombatantId,
  update: (execution: StatBlockExecutionState) => StatBlockExecutionState,
): BattleState {
  const actor = state.combatants.get(actorId);
  const execution = statBlockExecutionForActor(state, actor);
  if (actor === undefined || execution === undefined) return state;
  const updated = update(execution);
  if (updated === execution) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      actorId,
      actor.origin.kind === "statBlock"
        ? { ...actor, origin: { ...actor.origin, execution: updated } }
        : mapActiveDruidWildShapeExecution(state, actor, () => updated),
    ),
  };
}

export function updateStatBlockActorResources(
  state: BattleState,
  actor: StatBlockBattleCreatureState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): BattleState {
  const currentActor = state.combatants.get(actor.combatantId);
  if (currentActor?.origin.kind !== "statBlock") return state;
  const execution = spendStatBlockProcedureResources(
    currentActor.origin.execution,
    procedureRef,
  );
  return {
    ...state,
    combatants: new Map(state.combatants).set(actor.combatantId, {
      ...currentActor,
      origin: { ...currentActor.origin, execution },
    }),
  };
}

export function attackSubjectPart(
  attack: BoundSupportedAttackActionOption,
): CharacterAttackExecutionSelection | StatBlockAttackExecutionSelection {
  return attackExecutionSelectionForOption(attack);
}
