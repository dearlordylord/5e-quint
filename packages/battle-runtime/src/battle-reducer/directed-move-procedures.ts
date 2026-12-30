// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-directed-movement
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECTED_MOVEMENT

// SRD 5.2.1 Spells, Compulsion: the caster's Bonus Action designates a
// direction, and each Charmed target then moves that way on its next turn and
// repeats its save.

import { Match, Result } from "effect";
import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";

import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import type { DesignatedDirectedMove } from "../active-effect/types.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleConditionDirectedMoveSavingThrowOutcomeHole,
  BattleFill,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleEffectExecutionRef, CombatantId } from "../identity.ts";
import { MoveDamageRoute } from "../move-damage-deployment.ts";
import { MOVEMENT_HOLE_ID } from "./battle-runtime-protocol.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { compelledMovementOpportunityReactionWindow } from "./compelled-behavior-procedures.ts";
import { savingThrowOutcomeFillThatStands } from "./d20-test-rolls-that-stand.ts";
import {
  conditionDirectedMoveSavingThrowOutcomeHole,
  designateDirectedMoveHole,
  designatedDirectedMovesThisTurn,
  directedMoveTargetsOf,
  type DirectedMoveSaveEffect,
} from "./directed-move-discovery.ts";
import { directedMovementHole } from "./movement-holes.ts";
import {
  type AfterWalk,
  parseBattleMovement,
  resolveMoveAfterMovement,
  settledMoveResult,
} from "./movement-procedures.ts";
import { combatantCanMoveInState } from "./movement-speed.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { removeConditionEffectFromTarget } from "./spell-condition-effects-helpers.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";

export type DirectedMoveSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "designateDirectedMove" | "executeDirectedMove";
  }
>;
type DesignateDirectedMoveSubject = Extract<
  DirectedMoveSubject,
  { readonly command: "designateDirectedMove" }
>;
type ExecuteDirectedMoveSubject = Extract<
  DirectedMoveSubject,
  { readonly command: "executeDirectedMove" }
>;
type DirectedMoveReplayRoute = {
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
};
type ExecuteDirectedMoveInput =
  BattleResolutionInputForSubject<ExecuteDirectedMoveSubject> &
    DirectedMoveReplayRoute;

export function isDirectedMoveSubject(
  subject: BattleSubject,
): subject is DirectedMoveSubject {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "designateDirectedMove" ||
      subject.command === "executeDirectedMove")
  );
}

export function resolveDirectedMoveSubject(
  input: AdmittedBattleResolutionInput & {
    readonly subject: DirectedMoveSubject;
  } & DirectedMoveReplayRoute,
): BattleResolutionResult {
  return Match.value(input.subject).pipe(
    Match.when({ command: "designateDirectedMove" }, (subject) =>
      resolveDirectedMoveDesignation({ ...input, subject }),
    ),
    Match.when(
      { command: "executeDirectedMove", route: "nowhereToGo" },
      (subject) => resolveDirectedMoveWithNowhereToGo({ ...input, subject }),
    ),
    Match.when({ command: "executeDirectedMove" }, (subject) =>
      resolveDirectedMoveExecution({ ...input, subject }),
    ),
    Match.exhaustive,
  );
}

function resolveDirectedMoveDesignation(
  input: BattleResolutionInputForSubject<DesignateDirectedMoveSubject>,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const casterId = subject.actorId;
  const hole = designateDirectedMoveHole(state, casterId);
  const spent = spendActivationResource(state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (hole === null || Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "Directing movement requires an available Bonus Action and a creature under the caster's spell.",
    );
  }
  const [fill, ...otherFills] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  /* v8 ignore start -- @preserve -- Malformed fill set: the designation exposes exactly one direction-choice hole. */
  if (
    fill.kind !== "directedMoveDirectionChoice" ||
    fill.holeId !== hole.holeId ||
    otherFills.length > 0
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "Directing movement takes one direction choice for the offered hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const nextState = directedMoveTargetsOf(state, casterId).reduce(
    (current, { targetId, effect }) => {
      const { round } = endOfNextTurnExpiration(
        state,
        targetId,
        END_OF_NEXT_TURN_DURING_TURN,
      );
      return stateWithDesignatedMove(current, targetId, effect.effectRef, {
        directionId: fill.value.directionId,
        onTurn: { combatantId: targetId, round },
      });
    },
    { ...state, currentTurnResources: spent.success },
  );
  return resolvedResult(nextState);
}

function resolveDirectedMoveExecution(
  input: ExecuteDirectedMoveInput,
): BattleResolutionResult {
  const { state, subject } = input;
  const replaying = input.handledInterruptTrigger !== undefined;
  // An Opportunity Attack can end the spell before the interrupted move
  // resumes: the declared move still completes.
  if (!replaying && !directedMoveIsDue(state, subject)) {
    return noDirectedMoveResult(state);
  }
  const [movementFill, ...otherFills] = movementFillsFirst(input.fills);
  if (movementFill === undefined) {
    return needsHolesResult(state, subject, [
      directedMovementHole(
        state,
        subject.actorId,
        subject.directionId,
        input.battleObserverSenses,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed fill set: the directed move exposes exactly one Movement hole. */
  if (!isOfferedMovementFill(movementFill)) {
    return invalidResult(
      state,
      "invalidFill",
      "A directed move takes one Movement fill for the offered hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const parsed = parseBattleMovement(state, subject.actorId, movementFill, {
    kind: "directedMove",
    directionId: subject.directionId,
  });
  if (parsed.tag === "invalid") {
    // An Opportunity Attack can leave the creature unable to follow its
    // route: it hasn't moved yet, and still must if it can.
    return replaying
      ? resolvedResult(state)
      : invalidResult(state, "invalidFill", parsed.message);
  }
  return (
    compelledMovementOpportunityReactionWindow(input, parsed.movement) ??
    resolveMoveAfterMovement({
      state,
      subject,
      movement: parsed.movement,
      remainingFills: otherFills,
      moveDamageRoute: MoveDamageRoute.native,
      afterWalk: afterDirectedMove(subject),
    })
  );
}

/**
 * The table's ruling that the creature has nowhere to go in the direction
 * (ASSUMPTIONS.md A134).
 */
function resolveDirectedMoveWithNowhereToGo({
  state,
  subject,
  fills,
}: BattleResolutionInputForSubject<ExecuteDirectedMoveSubject>): BattleResolutionResult {
  if (!directedMoveIsDue(state, subject)) return noDirectedMoveResult(state);
  return fills.length > 0
    ? invalidResult(
        state,
        "invalidFill",
        "A creature with nowhere to go takes no fills for its directed move.",
      )
    : resolvedResult(stateAfterDirectedMove(state, subject));
}

function noDirectedMoveResult(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "staleSubject",
    "This creature has no directed move to make.",
  );
}

function directedMoveIsDue(
  state: BattleState,
  subject: ExecuteDirectedMoveSubject,
): boolean {
  return designatedDirectedMovesThisTurn(state, subject.actorId).some(
    ({ effect, designatedMove }) =>
      effect.effectRef === subject.effectRef &&
      designatedMove.directionId === subject.directionId,
  );
}

function isOfferedMovementFill(
  fill: BattleFill,
): fill is Extract<BattleFill, { readonly kind: "movement" }> {
  return fill.kind === "movement" && fill.holeId === MOVEMENT_HOLE_ID;
}

function movementFillsFirst(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  return [
    ...fills.filter(({ kind }) => kind === "movement"),
    ...fills.filter(({ kind }) => kind !== "movement"),
  ];
}

/**
 * What follows a directed move: the save. A creature that a Reaction stopped on
 * the way has not finished it yet, and goes on from there if it still can.
 */
export function afterDirectedMove(
  subject: ExecuteDirectedMoveSubject,
): AfterWalk {
  return ({ before, state, movement, remainingFills }) => {
    if (
      movement.legs.length > 0 &&
      directedMoveIsDue(state, subject) &&
      combatantCanMoveInState(state, subject.actorId)
    )
      return settledMoveResult({
        state: before,
        movementEffects: { state, movement, remainingFills },
      });
    const save = resolveSaveAfterDirectedMove(
      stateAfterDirectedMove(state, subject),
      subject,
      remainingFills,
    );
    return Match.value(save).pipe(
      Match.when({ tag: "needsHoles" }, ({ hole }) =>
        needsHolesResult(before, subject, [hole]),
      ),
      Match.when({ tag: "invalid" }, ({ message }) =>
        invalidResult(before, "invalidFill", message),
      ),
      Match.when({ tag: "resolved" }, (settled) =>
        settledMoveResult({
          state: before,
          movementEffects: { ...settled, movement },
        }),
      ),
      Match.exhaustive,
    );
  };
}

type DirectedMoveSaveResolution =
  | {
      readonly tag: "needsHoles";
      readonly hole: BattleConditionDirectedMoveSavingThrowOutcomeHole;
    }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
      readonly remainingFills: readonly BattleFill[];
    };

/** The save repeated where the directed move ended. */
function resolveSaveAfterDirectedMove(
  state: BattleState,
  subject: ExecuteDirectedMoveSubject,
  fills: readonly BattleFill[],
): DirectedMoveSaveResolution {
  const effect = directedMoveEffectToSaveAgainst(state, subject);
  // Damage on the way can end the spell or drop the creature: it repeats no
  // save then.
  if (effect === undefined) {
    return { tag: "resolved", state, remainingFills: fills };
  }
  const hole = conditionDirectedMoveSavingThrowOutcomeHole(
    state,
    subject.actorId,
    effect,
  );
  const saveFill = fills.find(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome" && fill.holeId === hole.holeId,
  );
  if (saveFill === undefined) return { tag: "needsHoles", hole };
  const { value } = savingThrowOutcomeFillThatStands(saveFill);
  const [outcome, ...otherOutcomes] = value.outcomes;
  /* v8 ignore start -- @preserve -- Malformed fill: the save after a directed move is made by the creature that moved, without area facts. */
  if (
    "area" in value ||
    outcome?.targetId !== subject.actorId ||
    otherOutcomes.length > 0
  ) {
    return {
      tag: "invalid",
      message:
        "The save after a directed move is made by the creature that moved.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "resolved",
    state: outcome.succeeded
      ? removeConditionEffectFromTarget(
          state,
          subject.actorId,
          effect.effectRef,
        )
      : state,
    remainingFills: fills.filter((fill) => fill !== saveFill),
  };
}

function directedMoveEffectToSaveAgainst(
  state: BattleState,
  subject: ExecuteDirectedMoveSubject,
): DirectedMoveSaveEffect | undefined {
  const target = state.combatants.get(subject.actorId);
  return target === undefined || zeroHpLifecycleIsTerminal(target)
    ? undefined
    : target.activeEffects.find(
        (effect): effect is DirectedMoveSaveEffect =>
          isConditionActiveEffectEndingBy(effect, "directedMoveSave") &&
          effect.effectRef === subject.effectRef,
      );
}

/** The state once this creature has made the move it was directed to make. */
function stateAfterDirectedMove(
  state: BattleState,
  subject: ExecuteDirectedMoveSubject,
): BattleState {
  return stateWithDesignatedMove(
    state,
    subject.actorId,
    subject.effectRef,
    null,
  );
}

function stateWithDesignatedMove(
  state: BattleState,
  targetId: CombatantId,
  effectRef: BattleEffectExecutionRef,
  designatedMove: DesignatedDirectedMove | null,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      activeEffects: target.activeEffects.map((effect) =>
        isConditionActiveEffectEndingBy(effect, "directedMoveSave") &&
        effect.effectRef === effectRef
          ? { ...effect, end: { ...effect.end, designatedMove } }
          : effect,
      ),
    }),
  };
}

function resolvedResult(state: BattleState): BattleResolutionResult {
  return { tag: "resolved", state, snapshot: snapshotBattle(state) };
}
