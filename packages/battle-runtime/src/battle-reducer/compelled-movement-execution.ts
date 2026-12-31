import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  battleContinuationFillEquals,
  battleResubmittedFillKeepsAcceptedFill,
} from "./battle-fill-equality.ts";
import { resolveCompelledBehaviorFollowUp } from "./compelled-behavior-procedures.ts";
import { openOpportunityAttackWindow } from "./opportunity-attack-window.ts";
import {
  parseBattleMovement,
  resolveMovementEffectsAfterMovement,
} from "./movement-procedures.ts";
import { invalidResult } from "./result-helpers.ts";

type MovementCallerInputs = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
};

export class OwnedCompelledMovementCaller {
  readonly #inputs: MovementCallerInputs;
  private constructor(inputs: MovementCallerInputs) {
    this.#inputs = inputs;
  }
  static fromValidatedOwner(
    inputs: MovementCallerInputs,
  ): OwnedCompelledMovementCaller {
    return new OwnedCompelledMovementCaller(inputs);
  }
  static is(value: unknown): value is OwnedCompelledMovementCaller {
    return typeof value === "object" && value !== null && #inputs in value;
  }
  get state(): BattleState {
    return this.#inputs.state;
  }
  get subject(): BattleSubject {
    return this.#inputs.subject;
  }
  get fills(): readonly BattleFill[] {
    return this.#inputs.fills;
  }
}

export function executeCompelledBehavior(
  input: Parameters<typeof resolveCompelledBehaviorFollowUp>[0],
  endTurn: Parameters<typeof resolveCompelledBehaviorFollowUp>[1],
  caller: OwnedCompelledMovementCaller | undefined,
): BattleResolutionResult {
  if (caller !== undefined && !OwnedCompelledMovementCaller.is(caller))
    return invalidResult(
      input.state,
      "staleSubject",
      "The movement caller is not owned by Runtime.",
    );
  const owned =
    caller !== undefined && sameBattleSubject(caller.subject, input.subject);
  if (
    owned &&
    !caller.fills.every((accepted, index) => {
      const submitted = input.fills[index];
      return (
        submitted !== undefined &&
        battleResubmittedFillKeepsAcceptedFill(accepted, submitted)
      );
    })
  )
    return invalidResult(
      input.state,
      "invalidFill",
      "The movement caller's accepted answers cannot be replaced.",
    );
  const reconstruct = owned && input.replayParentPosition === undefined;
  const procedure = resolveCompelledBehaviorFollowUp(
    reconstruct ? { ...input, state: caller.state } : input,
    endTurn,
  );
  const call = procedure.next();
  if (call.done)
    return reconstruct
      ? invalidResult(
          input.state,
          "staleSubject",
          "The owning caller no longer reaches its accepted movement call.",
        )
      : call.value;
  if (!owned && input.handledInterruptTrigger !== undefined)
    return invalidResult(
      input.state,
      "staleSubject",
      "A movement return requires its owning public caller.",
    );
  let movement = call.value.movement;
  let state = call.value.state;
  if (owned) {
    state = input.state;
    const routes = caller.fills.filter((fill) => fill.kind === "movement");
    const fill = routes[0];
    if (
      routes.length !== 1 ||
      fill === undefined ||
      !battleContinuationFillEquals(fill, call.value.fill)
    )
      return invalidResult(
        state,
        "invalidFill",
        "The movement call does not match its owning caller's accepted route.",
      );
    const admitted = parseBattleMovement(state, movement.moverId, fill, {
      kind:
        call.value.subject.command === "executeCompelledApproach"
          ? "compelledApproach"
          : "compelledFlee",
      frightenedLimit: { kind: "answered" },
    });
    if (admitted.tag === "invalid")
      return finish(procedure.next({ tag: "unavailable", state }));
    movement = admitted.movement;
  } else {
    const window = openOpportunityAttackWindow({
      state,
      windowState: state,
      movement,
      handledInterruptTrigger: undefined,
      continuation: {
        kind: "replay",
        subject: input.subject,
        fills: input.fills,
      },
      battleObserverSenses: input.battleObserverSenses,
    });
    if (window !== null) return window;
  }
  const moved = resolveMovementEffectsAfterMovement({
    state,
    subject: call.value.subject,
    movement,
    extraFills: call.value.fills,
  });
  return moved.tag === "resolved"
    ? finish(procedure.next({ ...moved, beforeState: state, movement }))
    : moved;
}

function finish(
  result: IteratorResult<unknown, BattleResolutionResult>,
): BattleResolutionResult {
  if (!result.done)
    throw new Error("A compelled procedure yielded a second movement call.");
  return result.value;
}
