import type { BattleHole, BattleTargetSpatialFact } from "./index.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "./identity.ts";

type LeapRequest = NonNullable<
  Extract<
    BattleHole,
    { readonly kind: "targetChoice" }
  >["spellLeapTargetSpatialFactRequest"]
>;

/** The table's answer that this creature is within the leap a spell asks about. */
export const spellLeapTargetFact = (
  request: LeapRequest,
  targetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleTargetSpatialFact => ({
  kind: "spellLeapTargetWithinRange",
  ...request,
  targetId,
  sourceProcedureRef,
});
