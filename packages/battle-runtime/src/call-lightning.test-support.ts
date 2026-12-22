// Shared helpers for the Call Lightning tests: the cloud's area fill, the
// bolts' area save fills, the turns between bolts and the caster's granted
// bolt action.
import { movementFeet } from "@dnd/shared/types";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import type { BattleAreaId, CombatantId } from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  discoverBattleActCandidates,
  endTurn,
} from "./unit-profile-admission.test-support.ts";

export type CallLightningSaveOutcome = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly withoutRoll: true;
};

export const CALL_LIGHTNING_TARGET_FAILS: readonly CallLightningSaveOutcome[] =
  [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }];

/** A point 30 feet from the caster, in the open and in Bright Light. */
export const POINT_IN_PLAIN_VIEW: ObserverSightSpatialFacts = {
  distanceFeet: movementFeet(30),
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

/** The storm cloud the table places, and the caster's view of its point. */
export function callLightningCloudFill(
  hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>,
  areaId: BattleAreaId,
  casterSightFacts: ObserverSightSpatialFacts = POINT_IN_PLAIN_VIEW,
): BattleFill {
  return {
    kind: "spellAreaChoice",
    holeId: hole.holeId,
    value: {
      kind: "unanchoredPointOriginCylinderArea",
      areaId,
      casterSightFacts,
    },
  };
}

/**
 * A bolt's Dexterity saves, for the creatures within 5 feet of its point, and
 * the caster's view of the point.
 */
export function callLightningSaveFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly CallLightningSaveOutcome[],
  casterSightFacts: ObserverSightSpatialFacts = POINT_IN_PLAIN_VIEW,
): BattleFill {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        kind: "visiblePointSphereArea",
        originAnchorId: spellCasterId,
        casterSightFacts,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
    },
  };
}

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

/** Ends turns until the caster is next to act again. */
export function callLightningCasterTurnAfter(state: BattleState): BattleState {
  let next = endedTurn(state);
  while (currentActorId(next) !== spellCasterId) next = endedTurn(next);
  return next;
}

/** The caster's granted Magic action that calls another bolt, if offered. */
export function callLightningBoltAct(state: BattleState) {
  return discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "grantedAreaSaveDamageAction" &&
      candidate.subject.actorId === spellCasterId,
  );
}
