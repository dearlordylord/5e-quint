// The table's answers to a question about distances and reach alone.
import type { BattleFill, BattleTargetSpatialFact } from "@dnd/battle-runtime";
import { anything, NEAR_FEET, type Asked } from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";

type Spatial = Asked<"targetSpatialFacts">;

/** Nobody can react, or be reached, unless the question names the fact. */
function reported(question: Spatial): readonly BattleTargetSpatialFact[] {
  if ("noLeapTargetRequest" in question) return [question.noLeapTargetRequest];
  if ("linkedEffectSeparation" in question) {
    const { sourceCombatantId, targetId, sourceProcedureRef, rangeFeet } =
      question.linkedEffectSeparation;
    return [
      {
        kind: "linkedEffectCreaturesDistance",
        casterId: sourceCombatantId,
        targetId,
        sourceProcedureRef,
        distanceFeet: rangeFeet,
      },
    ];
  }
  return requested(question);
}

function requested(question: Spatial): readonly BattleTargetSpatialFact[] {
  if ("attachedMonsterReachRequest" in question)
    return [question.attachedMonsterReachRequest];
  if ("sphereFactRequest" in question)
    return [{ ...question.sphereFactRequest, targetIds: [] }];
  if ("sizeChangeSpaceRequest" in question)
    return [{ ...question.sizeChangeSpaceRequest, bigEnough: true }];
  if ("meleeAttackerDistanceRequest" in question)
    return [
      { ...question.meleeAttackerDistanceRequest, distanceFeet: NEAR_FEET },
    ];
  return [];
}

export function targetSpatialFacts(question: Spatial): Handling {
  const fill: BattleFill = {
    kind: "targetSpatialFacts",
    holeId: question.holeId,
    spatialFacts: reported(question),
  };
  return anything([fill]);
}
