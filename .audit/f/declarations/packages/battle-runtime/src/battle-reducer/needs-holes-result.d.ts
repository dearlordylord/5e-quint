import { type BattleSubject } from "../battle-subjects.ts";
import type {
  BattleOrdinaryHole,
  BattleOrdinaryNeedsHolesResult,
  BattleResolutionCheckpointBoundary,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattlePendingProcedure } from "../battle-pending-procedure.ts";
import { invalidResult } from "./result-helpers.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
declare const SUBJECT_RESOLUTION_PENDING_PROCEDURE: {
  readonly kind: "subjectResolution";
};
export declare function needsHolesResult<
  const Holes extends ReadonlyNonEmptyArray<BattleOrdinaryHole>,
  const Subject extends BattleSubject,
>(
  state: BattleState,
  subject: Subject,
  holes: Holes,
  checkpointBoundary?: BattleResolutionCheckpointBoundary,
): BattleOrdinaryNeedsHolesResult<
  Holes,
  Subject,
  typeof SUBJECT_RESOLUTION_PENDING_PROCEDURE
>;
export declare function needsHolesResultWithProcedure<
  const Holes extends ReadonlyNonEmptyArray<BattleOrdinaryHole>,
  const Subject extends BattleSubject,
  const Procedure extends BattlePendingProcedure,
>(
  state: BattleState,
  subject: Subject,
  holes: Holes,
  pendingProcedure: Procedure,
  checkpointBoundary?: BattleResolutionCheckpointBoundary,
): BattleOrdinaryNeedsHolesResult<Holes, Subject, Procedure>;
/**
 * Whether the battle session commits a `needsHoles` result's state, outside an
 * interrupt decision: the result marks a checkpoint, or an interrupt frame is
 * open before or after the resolution. Otherwise the session keeps the state it
 * resolved from and asks the holes as a pure question.
 */
export declare function needsHolesResultCommitsState(
  resolvedFrom: BattleState,
  result: {
    readonly checkpointBoundary?:
      | BattleResolutionCheckpointBoundary
      | undefined;
    readonly state: BattleState;
  },
): boolean;
type SpellSelection<Hole extends BattleOrdinaryHole> =
  | {
      readonly tag: "ok";
    }
  | {
      readonly tag: "needsHoles";
      readonly hole: Hole;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function spellSelectionResolution<
  const Hole extends BattleOrdinaryHole,
  S extends SpellSelection<Hole>,
  const Subject extends BattleSubject,
>(
  state: BattleState,
  subject: Subject,
  selection: S & SpellSelection<Hole>,
):
  | {
      readonly tag: "ok";
      readonly selection: Extract<
        S,
        {
          readonly tag: "ok";
        }
      >;
    }
  | {
      readonly tag: "resolution";
      readonly result:
        | ReturnType<typeof invalidResult>
        | BattleOrdinaryNeedsHolesResult<readonly [Hole], Subject>;
    };
export {};
