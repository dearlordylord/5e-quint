// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
// RAW: .references/srd-5.2.1/animals.md, Allosaurus, "Claws": "the target has
// the Prone condition, and the allosaurus can make one Bite attack against it."
import {
  canSpendAction,
  type RuntimeActionResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import type {
  StatBlockAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import {
  combatantId,
  type BattleProcedureExecutionRef,
  type BattleStatBlockProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import {
  statBlockProcedureBinding,
  type StatBlockExecutionState,
} from "../stat-block-execution-state.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { combatantHasSaveGatedTurnConstraintAttackCap } from "./save-gated-turn-constraint-turn-resources.ts";
import { statBlockExecutionForActor } from "./stat-block-execution-for-actor.ts";

type HitGrantedAttackResource = Extract<
  RuntimeActionResource,
  { readonly source: "statBlockHitGrantedAttack" }
>;

type AttackProcedure = { readonly procedureRef: BattleProcedureExecutionRef };

/**
 * The battle once a hit lets its attacker make another of its attacks against
 * the target, on the attacker's own turn (ASSUMPTIONS A141). A creature that
 * can make only one attack (Slow) gets none.
 */
export function battleWithHitGrantedAttack(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): BattleState {
  const { state, attackerId, targetId, attack } = input;
  if (
    attack.kind !== "statBlockAttack" ||
    attack.straightMovementRiderApplies !== true ||
    attackerId !== currentActorId(state)
  ) {
    return state;
  }
  const attacker = state.combatants.get(attackerId);
  const attackProcedureRef = grantedAttackProcedureRef(
    statBlockExecutionForActor(state, attacker),
    attack,
  );
  if (
    attackProcedureRef === undefined ||
    combatantHasSaveGatedTurnConstraintAttackCap(state, attacker)
  ) {
    return state;
  }
  const resource: HitGrantedAttackResource = {
    kind: "action",
    source: "statBlockHitGrantedAttack",
    sourceOwnerId: attackerId,
    sourceProcedureRef: attack.procedureRef,
    attackProcedureRef,
    targetId,
  };
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      actionResources: [
        ...state.currentTurnResources.actionResources,
        resource,
      ],
    },
  };
}

function grantedAttackProcedureRef(
  execution: StatBlockExecutionState | undefined,
  { procedureRef, attack }: StatBlockAttackActionOption,
): BattleStatBlockProcedureExecutionRef | undefined {
  if (execution === undefined) return undefined;
  const hitting = statBlockProcedureBinding(execution, procedureRef)?.procedure;
  const ordinal =
    attack.onHit.straightMovementRider?.grantedAttackProcedureOrdinal;
  // A stat block numbers each section's procedures on their own.
  return execution.procedureBindings.find(
    ({ procedure }) =>
      hitting?.kind === "attack" &&
      procedure.kind === "attack" &&
      procedure.section === hitting.section &&
      procedure.procedureOrdinal === ordinal,
  )?.procedureRef;
}

/** The living creatures an earlier hit lets this attack be made against. */
export function hitGrantedAttackTargets(
  state: BattleState,
  actorId: CombatantId,
  attack: AttackProcedure,
): readonly CombatantId[] {
  return state.currentTurnResources.actionResources.flatMap((resource) => {
    if (!isHitGrantedAttackOf(resource, actorId, attack)) return [];
    const target = state.combatants.get(combatantId(resource.targetId));
    return target === undefined || zeroHpLifecycleIsTerminal(target)
      ? []
      : [target.combatantId];
  });
}

/**
 * The only creatures this attack can target, because no action is left for it
 * and an earlier hit lets it be made; `undefined` when nothing limits it so.
 */
export function hitGrantedAttackTargetLimit(
  state: BattleState,
  actorId: CombatantId,
  attack: AttackProcedure,
): readonly CombatantId[] | undefined {
  if (canSpendAction(state.currentTurnResources, "attack")) return undefined;
  const targets = hitGrantedAttackTargets(state, actorId, attack);
  return targets.length === 0 ? undefined : targets;
}

/** The turn's resources less the granted attack, or `null` if none was. */
export function spendHitGrantedAttack(
  resources: BattleTurnResources,
  actorId: CombatantId,
  attack: AttackProcedure,
  targetId: CombatantId | undefined,
): BattleTurnResources | null {
  const spent = resources.actionResources.find(
    (resource) =>
      isHitGrantedAttackOf(resource, actorId, attack) &&
      resource.targetId === targetId,
  );
  return spent === undefined
    ? null
    : {
        ...resources,
        actionResources: resources.actionResources.filter(
          (resource) => resource !== spent,
        ),
      };
}

function isHitGrantedAttackOf(
  resource: RuntimeActionResource,
  actorId: CombatantId,
  attack: AttackProcedure,
): resource is HitGrantedAttackResource {
  return (
    resource.source === "statBlockHitGrantedAttack" &&
    resource.sourceOwnerId === actorId &&
    resource.attackProcedureRef === attack.procedureRef
  );
}
