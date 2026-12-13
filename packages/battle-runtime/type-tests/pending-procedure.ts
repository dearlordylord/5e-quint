import type { BattlePendingProcedure } from "../src/battle-pending-procedure.ts";
import type { BattleDeathSavingThrowHole } from "../src/battle-state-execution.ts";
import type { CombatantId } from "../src/identity.ts";
import type { needsHolesResult } from "../src/battle-reducer/needs-holes-result.ts";
import type { turnBoundaryNeedsHolesResult } from "../src/battle-reducer/turn-boundary-hole-frontier.ts";

type EndTurnSubject = {
  readonly tag: "runtimeCommand";
  readonly actorId: CombatantId;
  readonly command: "endTurn";
};
type Holes = readonly [BattleDeathSavingThrowHole];
type RequireTurnProcedure<
  Procedure extends Exclude<
    BattlePendingProcedure,
    { readonly kind: "subjectResolution" }
  >,
> = Procedure;
type RequireSubjectResolution<Procedure extends "subjectResolution"> =
  Procedure;

export type TurnProcedurePrecision = RequireTurnProcedure<
  ReturnType<
    typeof turnBoundaryNeedsHolesResult<EndTurnSubject, Holes>
  >["frontier"]["pendingProcedure"]
>;
export type SubjectResolutionPrecision = RequireSubjectResolution<
  ReturnType<
    typeof needsHolesResult<Holes, EndTurnSubject>
  >["frontier"]["pendingProcedure"]["kind"]
>;
