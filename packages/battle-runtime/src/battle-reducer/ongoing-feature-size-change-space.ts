// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-size-change
// SRD 5.2.1 character-origins.md:275 (Large Form: "if you're in a big enough space").
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";
import type {
  BattleFill,
  BattleHoleId,
  BattleOngoingFeatureSizeChangeSpaceFactsHole,
  BattleTargetSpatialFact,
  UnitFeatureBattleResolutionInput,
} from "../battle-state-execution.ts";
import type { Size } from "@dnd/surface/surface/types";

/**
 * What a size-setting ongoing feature's activation knows about the space
 * around its bearer: the table still has to answer, or it answered.
 */
export type OngoingFeatureSizeChangeSpace =
  | {
      readonly kind: "needsTableFact";
      readonly hole: BattleOngoingFeatureSizeChangeSpaceFactsHole;
    }
  | {
      readonly kind: "answered";
      readonly bigEnough: boolean;
      /** The activation's fills other than the space answer. */
      readonly otherFills: readonly BattleFill[];
    };

function sizeChangeSpaceProtocolId(
  input: UnitFeatureBattleResolutionInput,
): string {
  return `battle:ongoing-feature:${input.subject.procedureRef}:size-change-space`;
}

function sizeChangeSpaceHoleId(
  input: UnitFeatureBattleResolutionInput,
): BattleHoleId {
  return holeId(sizeChangeSpaceProtocolId(input));
}

/**
 * Reads the table's answer whether the bearer has a big enough space for
 * `size`, the size the feature would give it, or asks for it. The answer must
 * name this actor, procedure and size.
 */
export function ongoingFeatureSizeChangeSpace(
  input: UnitFeatureBattleResolutionInput,
  size: Size,
): Result.Result<OngoingFeatureSizeChangeSpace, string> {
  const spaceHoleId = sizeChangeSpaceHoleId(input);
  const spaceFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "targetSpatialFacts" }> =>
      fill.kind === "targetSpatialFacts" && fill.holeId === spaceHoleId,
  );
  const otherFills = input.fills.filter(
    (fill) =>
      !(fill.kind === "targetSpatialFacts" && fill.holeId === spaceHoleId),
  );
  const [spaceFill, ...extraSpaceFills] = spaceFills;
  if (spaceFill === undefined) {
    return Result.succeed({
      kind: "needsTableFact",
      hole: {
        kind: "targetSpatialFacts",
        holeId: spaceHoleId,
        holeInstanceKey: holeInstanceKey(sizeChangeSpaceProtocolId(input)),
        label: `Is the space big enough for ${size} size`,
        requiresTableSpatialFact: true,
        sizeChangeSpaceRequest: {
          kind: "ongoingFeatureSizeChangeSpace",
          actorId: input.subject.actorId,
          sourceProcedureRef: input.subject.procedureRef,
          size,
        },
      },
    });
  }
  if (extraSpaceFills.length > 0) {
    return Result.fail("The size change space was answered more than once.");
  }
  const answers = spaceFill.spatialFacts.filter(
    (
      fact,
    ): fact is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "ongoingFeatureSizeChangeSpace" }
    > =>
      fact.kind === "ongoingFeatureSizeChangeSpace" &&
      fact.actorId === input.subject.actorId &&
      fact.sourceProcedureRef === input.subject.procedureRef &&
      fact.size === size,
  );
  const [answer, ...extraAnswers] = answers;
  if (
    answer === undefined ||
    extraAnswers.length > 0 ||
    answers.length !== spaceFill.spatialFacts.length
  ) {
    return Result.fail(
      "The size change space fill must hold exactly one answer for this creature, feature and size.",
    );
  }
  return Result.succeed({
    kind: "answered",
    bigEnough: answer.bigEnough,
    otherFills,
  });
}
