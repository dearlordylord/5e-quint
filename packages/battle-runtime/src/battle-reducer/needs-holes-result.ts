import { optionalProperty } from "../optional-property.ts";
import {
  battleSubjectForReplay,
  type BattleSubject,
} from "../battle-subjects.ts";
import type {
  BattleOrdinaryHole,
  BattleOrdinaryNeedsHolesResult,
  BattleResolutionCheckpointBoundary,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattlePendingProcedure } from "../battle-pending-procedure.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { invalidResult } from "./result-helpers.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";

const SUBJECT_RESOLUTION_PENDING_PROCEDURE = {
  kind: "subjectResolution",
} as const satisfies BattlePendingProcedure;

export function needsHolesResult<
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
> {
  return needsHolesResultWithProcedure(
    state,
    subject,
    holes,
    SUBJECT_RESOLUTION_PENDING_PROCEDURE,
    checkpointBoundary,
  );
}

export function needsHolesResultWithProcedure<
  const Holes extends ReadonlyNonEmptyArray<BattleOrdinaryHole>,
  const Subject extends BattleSubject,
  const Procedure extends BattlePendingProcedure,
>(
  state: BattleState,
  subject: Subject,
  holes: Holes,
  pendingProcedure: Procedure,
  checkpointBoundary?: BattleResolutionCheckpointBoundary,
): BattleOrdinaryNeedsHolesResult<Holes, Subject, Procedure> {
  return {
    tag: "needsHoles",
    state,
    frontier: {
      kind: "holes",
      replaySubject: battleSubjectForReplay(subject),
      holes,
      pendingProcedure,
    },
    snapshot: snapshotBattle(state),
    ...optionalProperty("checkpointBoundary", checkpointBoundary),
  };
}

/**
 * Whether the battle session commits a `needsHoles` result's state, outside an
 * interrupt decision: the result marks a checkpoint, or an interrupt frame is
 * open before or after the resolution. Otherwise the session keeps the state it
 * resolved from and asks the holes as a pure question.
 */
export function needsHolesResultCommitsState(
  resolvedFrom: BattleState,
  result: {
    readonly checkpointBoundary?:
      | BattleResolutionCheckpointBoundary
      | undefined;
    readonly state: BattleState;
  },
): boolean {
  return (
    result.checkpointBoundary !== undefined ||
    resolvedFrom.interruptStack.length > 0 ||
    result.state.interruptStack.length > 0
  );
}

type SpellSelection<Hole extends BattleOrdinaryHole> =
  | { readonly tag: "ok" }
  | { readonly tag: "needsHoles"; readonly hole: Hole }
  | { readonly tag: "invalid"; readonly message: string };

export function spellSelectionResolution<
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
      readonly selection: Extract<S, { readonly tag: "ok" }>;
    }
  | {
      readonly tag: "resolution";
      readonly result:
        | ReturnType<typeof invalidResult>
        | BattleOrdinaryNeedsHolesResult<readonly [Hole], Subject>;
    } {
  if (selection.tag === "needsHoles") {
    return {
      tag: "resolution",
      result: needsHolesResult(state, subject, [selection.hole]),
    };
  }
  if (selection.tag === "invalid") {
    return {
      tag: "resolution",
      result: invalidResult(state, "invalidFill", selection.message),
    };
  }
  return {
    tag: "ok",
    // Both other tags were handled above; TypeScript does not narrow the generic S itself.
    selection: selection as Extract<S, { readonly tag: "ok" }>,
  };
}
