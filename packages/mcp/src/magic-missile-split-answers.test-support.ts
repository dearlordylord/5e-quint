// How the table splits Magic Missile's darts between two creatures.
import { Schema } from "effect";
import { AllocationHoleSchema } from "./damage-reaction-answers.test-support.ts";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

/**
 * Sends one of Magic Missile's darts at the first creature and the rest at the
 * second. Reports what `reports` says.
 */
export const sendsOneDartAt =
  (
    targetId: string,
    restAtId: string,
    reports: (hole: Json) => readonly Json[] = () => [],
  ): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetAllocation") return undefined;
    const { allocationCount: count, spellTargetSpatialFactRequest: asked } =
      Schema.decodeUnknownSync(AllocationHoleSchema)(hole);
    const { casterId, sourceProcedureRef } = asked;
    const at = (id: string) => ({
      kind: "spellTarget",
      casterId,
      targetId: id,
      sourceProcedureRef,
    });
    return {
      value: {
        allocations: [
          { targetId, count: 1 },
          { targetId: restAtId, count: count - 1 },
        ],
      },
      spatialFacts: [at(targetId), at(restAtId), ...reports(hole)],
    };
  };
