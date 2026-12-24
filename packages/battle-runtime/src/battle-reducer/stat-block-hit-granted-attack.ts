// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
// RAW: .references/srd-5.2.1/animals.md, Allosaurus, "Claws": "the target has
// the Prone condition, and the allosaurus can make one Bite attack against it."
import {
  canSpendAction,
  type RuntimeActionResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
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
  type StatBlockExecutionSnapshot,
} from "../stat-block-execution-state.ts";
import { supportedStatBlockAttackStraightMovementRiderEffects } from "../statblock-attack-straight-movement-support.ts";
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
 * The battle once an attack that hit is over and lets its attacker make another
 * of its attacks against the target, on the attacker's own turn (ASSUMPTIONS
 * A145). A creature that can make only one attack (Slow) gets none, and a
 * target that has left the battle can't be attacked.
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
    attackerId !== currentActorId(state) ||
    !state.combatants.has(targetId)
  ) {
    return state;
  }
  const attacker = state.combatants.get(attackerId);
  const execution = statBlockExecutionForActor(state, attacker);
  const attackProcedureRef =
    execution && grantedAttackProcedureRef(execution, attack.procedureRef);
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

/** The attack that a hit with the procedure grants, if its rider names one. */
export function grantedAttackProcedureRef(
  execution: Pick<StatBlockExecutionSnapshot, "procedureBindings">,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): BattleStatBlockProcedureExecutionRef | undefined {
  const hitting = statBlockProcedureBinding(execution, procedureRef)?.procedure;
  if (hitting?.kind !== "attack") return undefined;
  const [rider] = supportedStatBlockAttackStraightMovementRiderEffects(
    hitting.attack,
  );
  // A stat block numbers each section's procedures on their own.
  return execution.procedureBindings.find(
    ({ procedure }) =>
      procedure.kind === "attack" &&
      procedure.section === hitting.section &&
      procedure.procedureOrdinal === rider?.grantedAttackProcedureOrdinal,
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
