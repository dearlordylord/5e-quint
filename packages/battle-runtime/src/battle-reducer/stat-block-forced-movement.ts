// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
// A stat block attack's push or pull of its target, and the Disadvantage it
// gives the target's next attack roll.
import { movementFeet } from "@dnd/shared/types";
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
import type { CombatantId } from "../identity.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { attackTargetDistanceFeet } from "./attack-spatial.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { battleWithNextAttackRollDisadvantage } from "./next-attack-roll-disadvantage.ts";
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

/**
 * A push out of a grapple's reach ends it; a pull brings the target closer. A
 * push straight away adds to the distance the table stated for the attack.
 * An attack with no stated distance is refused before it hits.
 */
function stateAfterForcedMovement(
  hit: StatBlockAttackHit,
  disposition: BattleForcedMovementDisposition,
): BattleState {
  if (disposition.kind !== "pushed") return hit.state;
  const { state, attackerId, target, attack, targetSpatialFacts } = hit;
  const distanceBeforeFeet =
    attackTargetDistanceFeet(
      targetSpatialFacts,
      attackerId,
      target.combatantId,
      attack,
    ) ?? 0;
  return endGrapplesAfterStraightAwayPush(
    state,
    attackerId,
    target.combatantId,
    movementFeet(distanceBeforeFeet + disposition.distanceFeet),
  );
}

/** The battle with the Disadvantage the hit gives its target's next attack roll. */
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
  return battleWithNextAttackRollDisadvantage({
    state,
    target,
    sourceProcedureRef: attack.procedureRef,
    sourceCombatantId: attackerId,
    expiresAt: endOfNextTurnExpiration(
      state,
      targetId,
      END_OF_NEXT_TURN_DURING_TURN,
    ),
  });
}
