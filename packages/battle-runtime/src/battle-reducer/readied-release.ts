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
} from "./movement-procedures.ts";
import {
  releasedMovementBudgetForActor,
  readiedMovementHole,
} from "./movement-holes.ts";
import {
  breakBattleConcentration,
  combatantIsIncapacitated,
} from "./damage-apply.ts";
import {
  currentInterruptCheckpoint,
  interruptCheckpointFrame,
  spendReaction,
} from "./interrupt-execution.ts";
import {
  stateWithEvidenceOwner,
  stateWithPartsEvidence,
  windowWithWorkOwner,
} from "./interrupted-work-owner.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type {
  BattleInterruptCheckpoint,
  BattleInterruptConsumerOptions,
  BattleOrdinaryHole,
  BattleReadiedSpell,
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

function readiedActionCheckpointMatches(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "releaseReadiedAction";
      }
    >
  >,
): boolean {
  const activeInterrupt = currentInterruptCheckpoint(
    input.state,
  )?.activeInterrupt;
  return (
    activeInterrupt !== undefined &&
    activeInterrupt.responderId === input.subject.reactorId &&
    sameBattleSubject(activeInterrupt.subject, input.subject)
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
  if (!readiedActionCheckpointMatches(input)) {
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

export function resolveReleaseReadiedSpellCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "releaseReadiedSpell";
      }
    >
  >,
  options: BattleInterruptConsumerOptions,
): BattleResolutionResult {
  const subject = input.subject;
  const casterId = subject.readiedSpellCasterId;
  const readied = input.state.readiedSpells.get(casterId);
  if (readied === undefined || readied.procedureRef !== subject.procedureRef) {
    return invalidResult(
      input.state,
      "staleSubject",
      "No matching readied spell is currently being held.",
    );
  }
  const invocation = heldReadiedSpellInvocation(input.state, casterId, readied);
  if (invocation === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The readied spell procedure is no longer available.",
    );
  }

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
    procedureRef: readied.procedureRef,
    mode: { tag: "cast" },
  };
  const spellResult = resolveSpellRelease(
    {
      // The release is the caster's Reaction, whatever started it. It is spent
      // before the spell can open a window, which so can't offer it again.
      state: stateWithEvidenceOwner(
        spendReaction(input.state, casterId),
        input.subject,
        releaseSubject,
      ),
      subject: releaseSubject,
      fills: input.fills,
      ...optionalProperty("battleObserverSenses", input.battleObserverSenses),
      ...options,
      reactionContinuation: {
        subject: input.subject,
        fills: input.fills,
      },
    },
    { kind: "readiedSpell", invocation },
  );
  const result = releaseStillHolding(casterId, readied, spellResult);
  const released =
    result.tag === "invalid"
      ? result
      : {
          ...result,
          state: stateWithPartsEvidence(
            result.state,
            releaseSubject,
            input.subject,
          ),
        };
  const releasedHoles = replayReadiedSpellHoles(
    withReleaseAsInterruptedWork(
      input.state,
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
    input.state,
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
  before: BattleState,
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
    before,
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
  return windowWithWorkOwner(frame, spellSubject, release);
}

/**
 * Once released, nothing is left of the readied spell (ASSUMPTIONS.md A190):
 * the caster no longer holds it, and the Concentration that held it ends. A
 * spell with its own Concentration, such as Mind Spike, has started it instead.
 * A caster that lost its Concentration in a window of the release, or can't
 * concentrate now, doesn't get it back, and what lasts with it ends (A230).
 */
function stateAfterReadiedSpellRelease(
  before: BattleState,
  after: BattleState,
  casterId: CombatantId,
): BattleState {
  const readiedSpells = new Map(after.readiedSpells);
  readiedSpells.delete(casterId);
  const released = { ...after, readiedSpells };
  const spellTakesOver =
    concentratesOnReadiedSpell(before, casterId) &&
    !concentratesOnReadiedSpell(after, casterId) &&
    !combatantIsIncapacitated(after, casterId);
  return spellTakesOver
    ? released
    : breakBattleConcentration(released, casterId);
}

const concentratesOnReadiedSpell = (
  state: BattleState,
  casterId: CombatantId,
): boolean =>
  state.combatants.get(casterId)?.concentration?.effectKind === "readiedSpell";

/**
 * The release with its spell still held while it asks something. The spell can
 * hurt its own caster in the middle, as an orb that leaps can, and that ends the
 * Concentration on the hold. The release goes on without it (ASSUMPTIONS.md A190),
 * so the next answer still has to find the spell.
 */
function releaseStillHolding(
  casterId: CombatantId,
  readied: BattleReadiedSpell,
  release: BattleResolutionResult,
): BattleResolutionResult {
  if (release.tag !== "needsHoles" || release.state.readiedSpells.has(casterId))
    return release;
  const state = {
    ...release.state,
    readiedSpells: new Map(release.state.readiedSpells).set(casterId, readied),
  };
  return { ...release, state, snapshot: snapshotBattle(state) };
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
  const activeInterrupt = currentInterruptCheckpoint(
    input.state,
  )?.activeInterrupt;
  if (
    activeInterrupt === undefined ||
    activeInterrupt.responderId !== readiedMovementActorId ||
    !sameBattleSubject(activeInterrupt.subject, input.subject)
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
      movementBudgetFeet: releasedMovementBudgetForActor(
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
  const stateWithoutReadied = withoutReadiedResponse(
    movementEffects.state,
    readiedMovementActorId,
  );
  return {
    tag: "resolved",
    state: stateWithoutReadied,
    snapshot: snapshotBattle(stateWithoutReadied),
  };
}

export function withoutReadiedResponse(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const readiedResponses = new Map(state.readiedResponses);
  readiedResponses.delete(actorId);
  return { ...state, readiedResponses };
}
