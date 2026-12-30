// Readied release owns spell and movement continuation handling.
// KERNEL-COVERAGE: runtime-owner BATTLE.REACTION.OFFER_DECLINE_RESUME
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature

import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { mapReadonlyNonEmptyArray } from "../readonly-non-empty-array.ts";
import {
  battleSubjectForReplay,
  sameBattleSubject,
  type BattleSubject,
} from "../battle-subjects.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { resolveSpellRelease } from "./spells-resolve-release.ts";
import { openOpportunityAttackWindow } from "./opportunity-attack-window.ts";
import {
  parseBattleMovement,
  resolveMovementEffectsAfterMovement,
  settledMoveOutcomes,
} from "./movement-procedures.ts";
import {
  readiedMovementBudgetForActor,
  readiedMovementHole,
} from "./movement-holes.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import {
  currentInterruptCheckpoint,
  interruptCheckpointFrame,
} from "./interrupt-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type {
  BattleInterruptCheckpoint,
  BattleInterruptConsumerOptions,
  BattleInterruptedProcedure,
  BattleOrdinaryHole,
  BattleResolutionInput,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { MOVEMENT_HOLE_ID } from "./battle-runtime-protocol.ts";
import { INITIAL_TURN_RESOURCES } from "./battle-runtime-protocol.ts";
import { heldReadiedSpellInvocation } from "./readied-initial-holes.ts";
import {
  announcingReleaseEnd,
  readiedSpellTargetQuestions,
  releaseTargetIsOutOfReach,
} from "./readied-spell-out-of-reach.ts";

import {
  readiedReleaseFills,
  resolveReadiedReleaseWithWeaponChange,
} from "./readied-attack-weapon-change.ts";

/**
 * Whether the responder chose this release in the Reaction window that its
 * trigger opened. Nothing readied is released before then (SRD 5.2.1 Ready:
 * "When the trigger occurs, you can either take your Reaction right after the
 * trigger finishes or ignore the trigger").
 */
function releaseAnswersItsTrigger(
  state: BattleState,
  responderId: CombatantId,
  release: BattleSubject,
): boolean {
  const active = currentInterruptCheckpoint(state)?.activeInterrupt;
  return (
    active !== undefined &&
    active.responderId === responderId &&
    sameBattleSubject(active.subject, release)
  );
}

/**
 * The resources a released readied action resolves with: the action that
 * Ready held, and no free object interaction, because that belongs to the
 * creature's own turn (ASSUMPTIONS.md A60). A readied object interaction so
 * takes the Utilize action.
 */
const READIED_ACTION_RELEASE_RESOURCES: BattleTurnResources = {
  ...INITIAL_TURN_RESOURCES,
  objectInteraction: "spent",
};

export function resolveReleaseReadiedActionCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "releaseReadiedAction";
      }
    >
  >,
  resolveAction: (input: BattleResolutionInput) => BattleResolutionResult,
): BattleResolutionResult {
  if (
    !releaseAnswersItsTrigger(
      input.state,
      input.subject.reactorId,
      input.subject,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Readied Action release requires its active interrupt checkpoint.",
    );
  }
  const readied = input.state.readiedResponses.get(input.subject.reactorId);
  if (readied?.response.kind !== "action") {
    return invalidResult(
      input.state,
      "staleSubject",
      "No readied action is currently held by this responder.",
    );
  }
  const heldSubject = readied.response.subject;
  if (
    input.subject.weaponChange !== undefined &&
    !(
      heldSubject.tag === "action" &&
      (heldSubject.action === "grapple" || heldSubject.action === "shove")
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Only a readied Attack's attack can carry a weapon change.",
    );
  }
  return resolveReadiedReleaseWithWeaponChange(input, (releaseInput) => {
    const {
      currentTurnResources: interruptedTurnResources,
      subjectResolutionPhase: releasePhase,
    } = releaseInput.state;
    const actionResult = resolveAction({
      state: {
        ...releaseInput.state,
        currentTurnResources: READIED_ACTION_RELEASE_RESOURCES,
        // A Reaction that lowered the action's check is remembered with the
        // release, and the action reads its check.
        subjectResolutionPhase:
          releasePhase.kind === "subjectContinuation" &&
          sameBattleSubject(releasePhase.subject, releaseInput.subject)
            ? { ...releasePhase, subject: heldSubject }
            : releasePhase,
      },
      subject: heldSubject,
      fills: readiedReleaseFills(releaseInput.subject, releaseInput.fills),
    });
    if (actionResult.tag === "invalid") return actionResult;
    const readiedResponses = new Map(actionResult.state.readiedResponses);
    if (actionResult.tag === "resolved") {
      readiedResponses.delete(releaseInput.subject.reactorId);
    }
    const state = {
      ...actionResult.state,
      currentTurnResources: interruptedTurnResources,
      subjectResolutionPhase: releasePhase,
      readiedResponses,
    };
    return actionResult.tag === "needsHoles"
      ? {
          ...actionResult,
          state,
          frontier:
            actionResult.frontier.kind === "holes"
              ? {
                  ...actionResult.frontier,
                  replaySubject: battleSubjectForReplay(releaseInput.subject),
                }
              : actionResult.frontier,
          snapshot: snapshotBattle(state),
        }
      : { ...actionResult, state, snapshot: snapshotBattle(state) };
  });
}

type ReleaseReadiedSpellInput = BattleResolutionInputForSubject<
  Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "releaseReadiedSpell";
    }
  >
>;

/** The spell the caster holds, once its trigger lets it go. */
function spellHeldForRelease(
  { state, subject }: ReleaseReadiedSpellInput,
  options: BattleInterruptConsumerOptions,
):
  | {
      readonly tag: "held";
      readonly invocation: NonNullable<
        ReturnType<typeof heldReadiedSpellInvocation>
      >;
    }
  | ReturnType<typeof invalidResult> {
  const casterId = subject.readiedSpellCasterId;
  if (
    options.replayingInterruptedProcedure !== true &&
    !releaseAnswersItsTrigger(state, casterId, subject)
  ) {
    return invalidResult(
      state,
      "staleSubject",
      "A readied spell is released only when its trigger occurs.",
    );
  }
  const readied = state.readiedSpells.get(casterId);
  if (readied?.procedureRef !== subject.procedureRef) {
    return invalidResult(
      state,
      "staleSubject",
      "No matching readied spell is currently being held.",
    );
  }
  const invocation = heldReadiedSpellInvocation(state, casterId, readied);
  return invocation === undefined
    ? invalidResult(
        state,
        "staleSubject",
        "The readied spell procedure is no longer available.",
      )
    : { tag: "held", invocation };
}

export function resolveReleaseReadiedSpellCommand(
  input: ReleaseReadiedSpellInput,
  options: BattleInterruptConsumerOptions,
): BattleResolutionResult {
  const casterId = input.subject.readiedSpellCasterId;
  const held = spellHeldForRelease(input, options);
  if (held.tag === "invalid") return held;
  const { invocation } = held;

  const targetQuestions = readiedSpellTargetQuestions(
    input.state,
    casterId,
    invocation,
  );
  if (
    input.fills.some((fill) => releaseTargetIsOutOfReach(targetQuestions, fill))
  )
    return {
      ...invalidResult(
        input.state,
        "invalidFill",
        "The readied spell's target is out of its range or behind Total Cover.",
      ),
      reactionCannotReachTarget: true,
    };

  const releaseSubject: Extract<
    BattleSubject,
    { readonly tag: "actionSpell" }
  > = {
    tag: "actionSpell",
    actorId: casterId,
    procedureRef: input.subject.procedureRef,
    mode: { tag: "cast" },
  };
  const released = resolveSpellRelease(
    {
      state: input.state,
      subject: releaseSubject,
      fills: input.fills,
      ...options,
      ...optionalProperty("battleObserverSenses", input.battleObserverSenses),
      reactionContinuation: {
        subject: input.subject,
        fills: input.fills,
      },
    },
    { kind: "readiedSpell", invocation },
  );
  const releasedHoles = replayReadiedSpellHoles(
    withReleaseAsInterruptedWork(
      released,
      releaseSubject,
      input.subject,
      casterId,
    ),
    input.subject,
    (hole) => announcingReleaseEnd(hole, targetQuestions),
  );
  if (releasedHoles !== undefined) {
    return releasedHoles;
  }
  if (released.tag !== "resolved") {
    return released;
  }
  const withoutReadied = stateAfterReadiedSpellRelease(
    released.state,
    casterId,
  );
  return {
    tag: "resolved",
    state: withoutReadied,
    snapshot: snapshotBattle(withoutReadied),
    ...releasedReports(released),
  };
}

/**
 * A Reaction window that the released spell opens once its damage is dealt holds
 * the release as the work it interrupted, not the spell: the Reactions to that
 * damage, or an Opportunity Attack on a target that the spell sends away
 * (Dissonant Whispers). The release has ended by then: a spell being released
 * is no longer held (ASSUMPTIONS.md A190).
 */
function withReleaseAsInterruptedWork(
  result: BattleResolutionResult,
  spellSubject: BattleSubject,
  release: BattleSubject,
  casterId: CombatantId,
): BattleResolutionResult {
  if (result.tag !== "needsHoles") return result;
  const stack = result.state.interruptStack;
  const top = stack.at(-1);
  if (top?.kind !== "interruptCheckpoint") return result;
  const frame = releaseWindow(top.frame, spellSubject, release);
  if (frame === undefined) return result;
  const state = stateAfterReadiedSpellRelease(
    {
      ...result.state,
      interruptStack: [...stack.slice(0, -1), interruptCheckpointFrame(frame)],
    },
    casterId,
  );
  return { ...result, state, snapshot: snapshotBattle(state) };
}

/** The window that the spell opens after its damage, with the release as its work. */
function releaseWindow(
  frame: BattleInterruptCheckpoint,
  spellSubject: BattleSubject,
  release: BattleSubject,
): BattleInterruptCheckpoint | undefined {
  if (frame.trigger !== "afterDamage" && frame.trigger !== "opportunityAttack")
    return undefined;
  const continuation = releaseWork(frame.continuation, spellSubject, release);
  if (continuation === undefined) return undefined;
  const next = { ...frame, continuation };
  copyInterruptCheckpointIdentity(frame, next);
  return next;
}

/** What is left of the spell once its damage is dealt, as the release's work. */
function releaseWork(
  continuation: BattleInterruptedProcedure,
  spellSubject: BattleSubject,
  release: BattleSubject,
): BattleInterruptedProcedure | undefined {
  if (
    continuation.kind !== "afterDamageSequence" &&
    continuation.kind !== "movementThenAfterDamageSequence" &&
    continuation.kind !== "resolved"
  )
    return undefined;
  return sameBattleSubject(continuation.subject, spellSubject)
    ? { ...continuation, subject: release }
    : undefined;
}

/**
 * Once released, nothing is left of the readied spell (ASSUMPTIONS.md A190):
 * the caster no longer holds it, and its Concentration on it ends.
 */
function stateAfterReadiedSpellRelease(
  state: BattleState,
  casterId: CombatantId,
): BattleState {
  const readiedSpells = new Map(state.readiedSpells);
  readiedSpells.delete(casterId);
  return breakBattleConcentration({ ...state, readiedSpells }, casterId);
}

/** What the release reports beside its state: objects hit, and pushes. */
function releasedReports(
  released: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
) {
  return {
    ...nonEmptyArrayProperty("objectDamages", released.objectDamages ?? []),
    ...nonEmptyArrayProperty("objectIgnitions", released.objectIgnitions ?? []),
    ...optionalProperty("shovePushes", released.shovePushes),
  };
}

function replayReadiedSpellHoles(
  result: BattleResolutionResult,
  subject: BattleSubject,
  askedHole: (hole: BattleOrdinaryHole) => BattleOrdinaryHole,
): BattleResolutionResult | undefined {
  if (result.tag !== "needsHoles") return undefined;
  return {
    ...result,
    frontier:
      result.frontier.kind === "holes"
        ? {
            ...result.frontier,
            holes: mapReadonlyNonEmptyArray(result.frontier.holes, askedHole),
            replaySubject: battleSubjectForReplay(subject),
          }
        : result.frontier,
  };
}

export function resolveReleaseReadiedMovementCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "releaseReadiedMovement";
      }
    >
  >,
): BattleResolutionResult {
  const readiedMovementActorId = input.subject.readiedMovementActorId;
  if (
    !releaseAnswersItsTrigger(
      input.state,
      readiedMovementActorId,
      input.subject,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Readied Movement release requires an active interrupt checkpoint.",
    );
  }
  const readied = input.state.readiedResponses.get(readiedMovementActorId);
  if (readied === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "No readied movement is currently being held.",
    );
  }
  if (input.fills.length === 0) {
    return needsHolesResult(input.state, input.subject, [
      readiedMovementHole(
        input.state,
        readiedMovementActorId,
        input.battleObserverSenses,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills[0]?.kind !== "movement") {
    return invalidResult(
      input.state,
      "invalidFill",
      "Release Readied Movement requires a Movement fill first.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.filter((candidate) => candidate.kind === "movement").length !==
    1
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Release Readied Movement requires exactly one Movement fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const fill = input.fills[0];
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fill.holeId !== MOVEMENT_HOLE_ID) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Readied Movement fill does not match the requested hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movement = parseBattleMovement(
    input.state,
    readiedMovementActorId,
    fill,
    {
      kind: "budgetedMovement",
      movementBudgetFeet: readiedMovementBudgetForActor(
        input.state,
        readiedMovementActorId,
        fill.value.speedKind,
      ),
      spendsTurnMovement: false,
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movement.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", movement.message);
  }
  /* v8 ignore stop -- @preserve */
  const reactionWindow = openOpportunityAttackWindow({
    state: input.state,
    windowState: withoutReadiedResponse(input.state, readiedMovementActorId),
    movement: movement.movement,
    continuation: {
      kind: "movement",
      subject: input.subject,
      movement: movement.movement,
    },
    battleObserverSenses: input.battleObserverSenses,
    handledInterruptTrigger: undefined,
  });
  if (reactionWindow !== null) return reactionWindow;
  const movementEffects = resolveMovementEffectsAfterMovement({
    state: input.state,
    subject: input.subject,
    movement: movement.movement,
    extraFills: input.fills.slice(1),
  });
  if (movementEffects.tag !== "resolved") {
    return movementEffects;
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movementEffects.remainingFills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Release Readied Movement only accepts Movement, ground-piercing movement effect damage, Concentration, and damage disposition fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movements = settledMoveOutcomes(
    input.state,
    movementEffects.state,
    movement.movement,
  );
  const stateWithoutReadied = withoutReadiedResponse(
    movementEffects.state,
    readiedMovementActorId,
  );
  return {
    tag: "resolved",
    state: stateWithoutReadied,
    snapshot: snapshotBattle(stateWithoutReadied),
    ...optionalProperty("movements", movements),
  };
}

function withoutReadiedResponse(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const readiedResponses = new Map(state.readiedResponses);
  readiedResponses.delete(actorId);
  return { ...state, readiedResponses };
}
