// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
// A stat block attack's push or pull of its target, and the Disadvantage it
// gives the target's next attack roll.
import type {
  StatBlockAttackActionOption,
  StatBlockAttackForcedMovementRider,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleForcedMovementDisposition,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";

type StatBlockAttackHit = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly attack: StatBlockAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};

export type StatBlockAttackForcedMovementResult =
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    }
  | { readonly tag: "invalid"; readonly message: string };

/**
 * The hit's push or pull, where the table places the target (ASSUMPTIONS
 * A115). A target the attack can't move, or no stated movement, leaves the
 * target where it is.
 */
export function resolveStatBlockAttackForcedMovement(
  hit: StatBlockAttackHit,
): StatBlockAttackForcedMovementResult {
  const rider = hit.attack.attack.onHit.forcedMovementRider;
  const disposition = statedForcedMovement(hit);
  if (
    rider === undefined ||
    disposition === undefined ||
    !forcedMovementCanMoveTarget(hit, rider)
  ) {
    return { tag: "ok", state: hit.state, shovePushes: [] };
  }
  const issue = forcedMovementIssue(rider, disposition);
  return issue === null
    ? {
        tag: "ok",
        state: stateAfterForcedMovement(hit, disposition),
        shovePushes: [{ targetId: hit.target.combatantId, disposition }],
      }
    : { tag: "invalid", message: issue };
}

function statedForcedMovement(
  hit: StatBlockAttackHit,
): BattleForcedMovementDisposition | undefined {
  for (const fact of hit.targetSpatialFacts) {
    if (
      fact.kind === "attackForcedMovement" &&
      fact.attackerId === hit.attackerId &&
      fact.targetId === hit.target.combatantId
    ) {
      return fact.disposition;
    }
  }
  return undefined;
}

function forcedMovementCanMoveTarget(
  { state, target }: StatBlockAttackHit,
  { targetSizePredicate }: StatBlockAttackForcedMovementRider,
): boolean {
  return (
    targetSizePredicate === undefined ||
    creatureSizeIsAtMost(
      combatantEffectiveSize(state, target),
      targetSizePredicate.maxCreatureSize,
    )
  );
}

const MOVED_BY_DIRECTION = {
  awayFromAttacker: "pushed",
  towardAttacker: "pulled",
} as const;

function forcedMovementIssue(
  { direction, distance }: StatBlockAttackForcedMovementRider,
  disposition: BattleForcedMovementDisposition,
): string | null {
  if (disposition.distanceFeet > distance.feet) {
    return `The attack moves its target at most ${distance.feet} feet.`;
  }
  if (disposition.kind === "blocked") return null;
  if (disposition.kind !== MOVED_BY_DIRECTION[direction]) {
    return `The attack's target can only be ${MOVED_BY_DIRECTION[direction]}.`;
  }
  return distance.kind === "exactly" &&
    disposition.distanceFeet !== distance.feet
    ? `The attack moves its target exactly ${distance.feet} feet.`
    : null;
}

/** A push out of a grapple's reach ends it; a pull brings the target closer. */
function stateAfterForcedMovement(
  hit: StatBlockAttackHit,
  disposition: BattleForcedMovementDisposition,
): BattleState {
  return disposition.kind === "pushed"
    ? endGrapplesAfterStraightAwayPush(
        hit.state,
        hit.attackerId,
        hit.target.combatantId,
        disposition.distanceFeet,
      )
    : hit.state;
}

/**
 * The battle once the target has Disadvantage on its next attack roll, in place
 * of the same attack's earlier hit.
 */
export function battleWithStatBlockAttackNextAttackRollRider(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: StatBlockAttackActionOption;
}): BattleState {
  const { state, attackerId, targetId, attack } = input;
  const rider = attack.attack.onHit.nextAttackRollRider;
  const target = state.combatants.get(targetId);
  if (rider === undefined || target === undefined) return state;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "nextAttackRollBySelf",
      sourceProcedureRef: attack.procedureRef,
      sourceCombatantId: attackerId,
      mode: rider.mode,
      expiresAt: endOfNextTurnExpiration(
        state,
        targetId,
        END_OF_NEXT_TURN_DURING_TURN,
      ),
    },
  });
  const activeEffects = [
    ...owner.activeEffects.filter(
      (earlier) =>
        !(
          earlier.kind === "nextAttackRollBySelf" &&
          "sourceProcedureRef" in earlier &&
          earlier.sourceProcedureRef === attack.procedureRef &&
          earlier.sourceCombatantId === attackerId
        ),
    ),
    effect,
  ];
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...owner,
      activeEffects,
    }),
  };
}
