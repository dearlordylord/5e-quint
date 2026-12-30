// The table's answers to a question about distances and reach alone.
import type { BattleFill, BattleTargetSpatialFact } from "@dnd/battle-runtime";
import type { MovementFeet } from "@dnd/shared/types";
import {
  anything,
  beyond,
  NEAR_FEET,
  type Asked,
  world,
} from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";

type Spatial = Asked<"targetSpatialFacts">;

/** Nobody can react, or be reached, unless the question names the fact. */
function reported(question: Spatial): readonly BattleTargetSpatialFact[] {
  if ("noLeapTargetRequest" in question) return [question.noLeapTargetRequest];
  if ("linkedEffectSeparation" in question) {
    const { maxDistanceFeet, ...asked } = question.linkedEffectSeparation;
    return [{ ...asked, distanceFeet: beyond(maxDistanceFeet) }];
  }
  return requested(question);
}

function requested(question: Spatial): readonly BattleTargetSpatialFact[] {
  if ("attachedMonsterReachRequest" in question)
    return [question.attachedMonsterReachRequest];
  if ("mountReachRequest" in question) return [question.mountReachRequest];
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
  const report = (
    ...spatialFacts: readonly BattleTargetSpatialFact[]
  ): BattleFill => ({
    kind: "targetSpatialFacts",
    holeId: question.holeId,
    spatialFacts,
  });
  if ("phantasmReachRequest" in question) {
    const phantasm = (dangerous: boolean, distanceFeet: MovementFeet) =>
      report({ ...question.phantasmReachRequest, dangerous, distanceFeet });
    return world(
      [phantasm(true, NEAR_FEET)],
      [phantasm(false, NEAR_FEET), phantasm(true, beyond(NEAR_FEET))],
    );
  }
  if ("illusoryImageMoveRequest" in question)
    return anything([
      report({
        ...question.illusoryImageMoveRequest,
        imageDistanceFeet: NEAR_FEET,
        newSpotDistanceFeet: NEAR_FEET,
      }),
    ]);
  return anything([report(...reported(question))]);
}
