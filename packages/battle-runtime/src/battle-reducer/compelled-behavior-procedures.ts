// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-command-approach-route spell.invocation-command-drop-held-object spell.invocation-command-flee-route unit-feature.magic-action-save-gated-condition
// KERNEL-COVERAGE: runtime-owner BATTLE.COMMAND.OPTION_AND_NEXT_TURN
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.TURN_UNDEAD
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-drop-held-and-dash-away
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DROP_HELD_AND_DASH_AWAY
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE

import { givesCondition } from "../active-effect/condition-ledger.ts";
import {
  type ReplayAddressableActiveEffect,
  spellActiveEffectExecutionRef,
} from "../effect-execution-ref.ts";
import { Match } from "effect";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleDroppedObjectOutcome,
  BattleDroppedObjectSource,
  BattleFill,
  BattleObjectOutcomeAccumulation,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleResolvedMovement,
  BattleState,
} from "../battle-state-execution.ts";
import {
  type BattleMovementSpeedKind,
  type BattleRuntimeCommand,
  type BattleSubject,
  sameBattleSubject,
} from "../battle-subjects.ts";
import type { BattleCompelledBehaviorOption } from "../active-effect/execution-vocabulary.ts";
import { CombatantId } from "../identity.ts";
import { MOVEMENT_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  currentInterruptCheckpoint,
  snapshotBattle,
} from "./battle-snapshot.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import { openOpportunityAttackWindow } from "./opportunity-attack-window.ts";
import { movementHole } from "./movement-holes.ts";
import {
  parseBattleMovement,
  resolveMovementEffectsAfterMovement,
  settledMoveResult,
} from "./movement-procedures.ts";
import {
  isEndTurnFillKind,
  resolveDelegatedEndTurnCommand,
} from "./turn-boundary-lifecycle.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveInState,
} from "./movement-speed.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { applyExecuteCompelledGrovelProneToTarget } from "./spells-active-effects.ts";
import {
  isDashAwayConditionEffect,
  subjectAnswersDashAwayCondition,
  stateAfterFlightDash,
  stateWithFlightStage,
  type DashAwayConditionEffect,
} from "./dash-away-condition.ts";
import type {
  CompelledNextTurnBehaviorEffect,
  MoveAwayAndEndTurnConditionEffect,
  MoveAwayConditionEffect,
} from "./compelled-behavior-discovery.ts";
import {
  canonicalHeldObjectIdsForActor,
  compelledDropPositionHole,
  executeCompelledDropHeldObjectFactsHole,
  executeCompelledDropHeldObjectFactsHoleId,
  compelledNextTurnBehaviorEffectsForActor,
  moveAwayConditionEffectsForActor,
  pendingMoveAwayConditionEffectsForActor,
} from "./compelled-behavior-discovery.ts";

import type { FrightenedRouteLimit } from "./frightened-approach.ts";
import { frightenedSourceIds } from "./frightened-source-sight.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";

const COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION = {
  approach: "executeCompelledApproach",
  drop: "executeCompelledDrop",
  flee: "executeCompelledFlee",
  grovel: "executeCompelledGrovel",
  halt: null,
} as const satisfies Record<
  BattleCompelledBehaviorOption,
  BattleRuntimeCommand | null
>;

type CompelledBehaviorFollowUpCommand = Exclude<
  (typeof COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION)[BattleCompelledBehaviorOption],
  null
>;

type CompelledBehaviorFollowUpSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: CompelledBehaviorFollowUpCommand;
  }
>;

type CompelledBehaviorReplayRoute = {
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
  readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
  readonly replayObjectOutcomes?: BattleObjectOutcomeAccumulation;
};

type CompelledApproachSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "executeCompelledApproach";
  }
>;

type CompelledFleeSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "executeCompelledFlee";
  }
>;

type CompelledApproachInput =
  BattleResolutionInputForSubject<CompelledApproachSubject> &
    CompelledBehaviorReplayRoute;

type CompelledFleeInput =
  BattleResolutionInputForSubject<CompelledFleeSubject> &
    CompelledBehaviorReplayRoute;

type CompelledMovementFill = Extract<BattleFill, { readonly kind: "movement" }>;
type NonEmptyCompelledMovementFills = readonly [
  CompelledMovementFill,
  ...CompelledMovementFill[],
];

function nonEmptyCompelledMovementFills(
  fills: readonly CompelledMovementFill[],
): NonEmptyCompelledMovementFills | null {
  const [first, ...remaining] = fills;
  return first === undefined ? null : [first, ...remaining];
}

type CompelledApproachMovementAdmission =
  | {
      readonly tag: "ok";
      readonly movement: BattleResolvedMovement;
      readonly movedWithinFiveFeetOfSource: boolean;
    }
  | {
      readonly tag: "invalid";
      readonly result: Extract<
        BattleResolutionResult,
        { readonly tag: "invalid" }
      >;
    };

function admitCompelledApproachMovement(
  input: CompelledApproachInput,
  movementFills: NonEmptyCompelledMovementFills,
): CompelledApproachMovementAdmission {
  /* v8 ignore start -- @preserve -- Malformed fill set: compelled approach behavior exposes exactly one Movement hole. */
  if (movementFills.length > 1) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "compelled approach behavior accepts one Movement fill.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const movementFill = movementFills[0];
  /* v8 ignore start -- @preserve -- Malformed fill: the Movement value must answer the sole canonical Movement hole exposed for compelled approach behavior. */
  if (movementFill.holeId !== MOVEMENT_HOLE_ID) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Movement fill does not match the requested compelled approach behavior hole.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const approachFact = movementFill.value.compelledApproach;
  /* v8 ignore start -- @preserve -- Malformed fill: a compelled approach behavior Movement value must carry the route/proximity facts required by that command. */
  if (approachFact === undefined) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "compelled approach behavior requires caller-supplied shortest/direct route and proximity facts.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const movement = parseBattleMovement(
    input.state,
    input.subject.actorId,
    movementFill,
    {
      kind: "compelledApproach",
      frightenedLimit: {
        kind:
          input.handledInterruptTrigger === undefined ? "check" : "answered",
      },
    },
  );
  /* v8 ignore start -- @preserve -- Malformed fill: parseBattleMovement rejects routes that contradict the actor's admitted position, speed, or compelled approach behavior constraints. */
  if (movement.tag === "invalid") {
    return {
      tag: "invalid",
      result: invalidResult(input.state, "invalidFill", movement.message),
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    movement: movement.movement,
    movedWithinFiveFeetOfSource: approachFact.movedWithinFiveFeetOfSource,
  };
}

type CompelledFleeMovementAdmission =
  | { readonly tag: "ok"; readonly movement: BattleResolvedMovement }
  | {
      readonly tag: "invalid";
      readonly result: Extract<
        BattleResolutionResult,
        { readonly tag: "invalid" }
      >;
    };

/**
 * How much of its remaining movement a compelled flee route spends: Command's
 * Flee spends the turn moving away by the fastest available means, while a
 * move-away condition (Turn Undead, Fear) moves as far from its source as it
 * can, which the table's route may show is less, down to not moving at all. A
 * creature under both follows Command's Flee only as far as its Frightened
 * condition lets it (ASSUMPTIONS.md A96), and an interrupted route replays as
 * it was admitted.
 */
type CompelledFleeRouteLength = "remainingMovement" | "asFarAsItCan";

function compelledFleeRouteLength(
  input: CompelledFleeInput,
  fleeEffect: CompelledFleeEffect | null,
): CompelledFleeRouteLength {
  return fleeEffect?.kind === "nextTurnFlee" &&
    input.handledInterruptTrigger === undefined &&
    !frightenedLimitsCompelledRoute(input.state, input.subject.actorId)
    ? "remainingMovement"
    : "asFarAsItCan";
}

/**
 * Whether the creature is Frightened of another in the battle, by Turn Undead
 * or anything else: any Command order's movement then takes only routes that
 * don't bring it closer to that creature, or none.
 */
function frightenedLimitsCompelledRoute(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  return (
    moveAwayConditionEffectsForActor(state, actorId).some((effect) =>
      givesCondition(effect, "frightened"),
    ) || frightenedSourceIds(state, actorId).length > 0
  );
}

/** An interrupted route replays as it was admitted, whatever is feared now. */
function compelledFleeFrightenedLimit(
  input: CompelledFleeInput,
  fleeEffect: CompelledFleeEffect | null,
): FrightenedRouteLimit {
  return fleeEffect === null || input.handledInterruptTrigger !== undefined
    ? { kind: "answered" }
    : { kind: "check", fleesFromId: fleeEffect.effect.sourceCombatantId };
}

function admitCompelledFleeMovement(
  input: CompelledFleeInput,
  movementFills: NonEmptyCompelledMovementFills,
  routeLength: CompelledFleeRouteLength,
  frightenedLimit: FrightenedRouteLimit,
): CompelledFleeMovementAdmission {
  /* v8 ignore start -- @preserve -- Malformed fill set: compelled flee behavior exposes exactly one Movement hole. */
  if (movementFills.length > 1) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "compelled flee behavior accepts one Movement fill.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const movementFill = movementFills[0];
  /* v8 ignore start -- @preserve -- Malformed fill: the Movement value must answer the sole canonical Movement hole exposed for compelled flee behavior. */
  if (movementFill.holeId !== MOVEMENT_HOLE_ID) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Movement fill does not match the requested compelled flee behavior hole.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed fill: a compelled flee behavior Movement value must carry the table's moving-away route facts. */
  if (movementFill.value.compelledFlee === undefined) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "compelled flee behavior requires caller-supplied moving-away route facts.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const movementBudgetFeet = battleMovementBudgetForActor(
    input.state,
    input.subject.actorId,
    movementFill.value.speedKind,
  ).remainingFeet;
  const movement = parseBattleMovement(
    input.state,
    input.subject.actorId,
    movementFill,
    { kind: "compelledFlee", frightenedLimit },
  );
  /* v8 ignore start -- @preserve -- Malformed fill: parseBattleMovement rejects routes that contradict the actor's admitted position, speed, or compelled flee behavior constraints. */
  if (movement.tag === "invalid") {
    return {
      tag: "invalid",
      result: invalidResult(input.state, "invalidFill", movement.message),
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed fill: Command's Flee requires the route to consume the selected remaining Movement budget exactly. */
  if (
    routeLength === "remainingMovement" &&
    movement.movement.movementCostFeet !== movementBudgetFeet
  ) {
    return {
      tag: "invalid",
      result: invalidResult(
        input.state,
        "invalidFill",
        "Command's Flee must spend the selected remaining Movement budget.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "ok", movement: movement.movement };
}

/** The Opportunity Attacks a compelled move provokes, before it is made. */
export function compelledMovementOpportunityReactionWindow(
  input: Pick<
    AdmittedBattleResolutionInput,
    "state" | "subject" | "fills" | "battleObserverSenses"
  > & {
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
  },
  movement: BattleResolvedMovement,
): BattleResolutionResult | null {
  return openOpportunityAttackWindow({
    state: input.state,
    windowState: input.state,
    movement,
    continuation: {
      kind: "replay",
      subject: input.subject,
      fills: input.fills,
    },
    battleObserverSenses: input.battleObserverSenses,
    handledInterruptTrigger: input.handledInterruptTrigger,
  });
}

type CompelledBehaviorReplayParentPositionFields =
  | { readonly replayParentPosition?: never }
  | {
      readonly replayParentPosition: BattleStartTurnOccurrenceSequenceCheckpoint;
    };

function compelledBehaviorReplayParentPositionFields(
  replayParentPosition: BattleStartTurnOccurrenceSequenceCheckpoint | undefined,
): CompelledBehaviorReplayParentPositionFields {
  return replayParentPosition === undefined ? {} : { replayParentPosition };
}

export function isCompelledBehaviorFollowUpSubject(
  subject: BattleSubject,
): subject is CompelledBehaviorFollowUpSubject {
  return (
    subject.tag === "runtimeCommand" &&
    Object.values(COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION).some(
      (command) => command === subject.command,
    )
  );
}

export function resolveCompelledBehaviorFollowUp(
  input: AdmittedBattleResolutionInput & {
    readonly subject: CompelledBehaviorFollowUpSubject;
  } & CompelledBehaviorReplayRoute,
): BattleResolutionResult {
  if (input.replayParentPosition !== undefined) {
    return resolveDelegatedEndTurnCommand(input, {
      state: input.state,
      subject: {
        tag: "runtimeCommand",
        actorId: input.subject.actorId,
        command: "endTurn",
      },
      fills: input.fills.filter((fill) => isEndTurnFillKind(fill.kind)),
    });
  }
  return Match.value(input.subject).pipe(
    Match.when({ command: "executeCompelledGrovel" }, (subject) =>
      resolveExecuteCompelledGrovelCommand({ ...input, subject }),
    ),
    Match.when({ command: "executeCompelledDrop" }, (subject) =>
      resolveExecuteCompelledDropCommand({ ...input, subject }),
    ),
    Match.when({ command: "executeCompelledApproach" }, (subject) =>
      resolveCompelledApproachCommand({ ...input, subject }),
    ),
    Match.when({ command: "executeCompelledFlee" }, (subject) =>
      resolveCompelledFleeCommand({ ...input, subject }),
    ),
    Match.exhaustive,
  );
}

export function pendingCompelledBehaviorObligationIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  if (compelledBehaviorObligationDoesNotBind(state, subject)) return null;
  const actorId = battleSubjectActorId(subject);
  const pendingEffects = compelledNextTurnBehaviorEffectsForActor(
    state,
    actorId,
  ).filter(
    (effect) => COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION[effect.option] !== null,
  );
  const moveAwayEffects = pendingMoveAwayConditionEffectsForActor(
    state,
    actorId,
  );
  if (pendingEffects.length === 0 && moveAwayEffects.length === 0) {
    return null;
  }
  return subjectFollowsPendingEffects(subject, pendingEffects, moveAwayEffects)
    ? null
    : "A pending compelled behavior effect must be resolved before other battle subjects.";
}

/**
 * Whether the subject answers a pending effect, or is the Stand from Prone that
 * a creature about to flee with a Dash (Fear) may take first.
 */
function subjectFollowsPendingEffects(
  subject: BattleSubject,
  pendingEffects: readonly CompelledNextTurnBehaviorEffect[],
  moveAwayEffects: readonly MoveAwayConditionEffect[],
): boolean {
  if (isCompelledBehaviorFollowUpSubject(subject)) {
    return followUpAnswersPendingEffect(
      subject,
      pendingEffects,
      moveAwayEffects,
    );
  }
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "standFromProne" &&
    pendingEffects.length === 0 &&
    moveAwayEffects.every(isDashAwayConditionEffect)
  );
}

/**
 * Subjects discovery offers beside a compelled turn's follow-up: the table's
 * report of another creature's readied trigger, and the creature's
 * start-of-turn save to escape a persistent area's condition.
 */
const COMPELLED_TURN_SIDE_COMMANDS = [
  "reportReadyTrigger",
  "persistentAreaSaveConditionEscapeSave",
  "rollHeldItemDestruction",
] as const;

/**
 * A compelled behavior binds only once its creature's turn has started (until
 * then Start Turn is the only subject), and it leaves the active interrupt and
 * the side subjects offered with the compelled follow-up free.
 */
function compelledBehaviorObligationDoesNotBind(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  return (
    state.currentTurnStart !== "started" ||
    isActiveInterruptSubject(state, subject) ||
    (subject.tag === "runtimeCommand" &&
      COMPELLED_TURN_SIDE_COMMANDS.some((side) => side === subject.command))
  );
}

function isActiveInterruptSubject(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  const activeInterruptSubject =
    currentInterruptCheckpoint(state)?.activeInterrupt?.subject;
  return (
    activeInterruptSubject !== undefined &&
    sameBattleSubject(subject, activeInterruptSubject)
  );
}

/**
 * Whether the follow-up answers a pending effect. Command's orders come first:
 * a move-away condition is answered only on a turn with no Command order
 * pending, as discovery offers it.
 */
function followUpAnswersPendingEffect(
  subject: CompelledBehaviorFollowUpSubject,
  pendingEffects: readonly CompelledNextTurnBehaviorEffect[],
  moveAwayEffects: readonly MoveAwayConditionEffect[],
): boolean {
  const answersEffect = (effect: ReplayAddressableActiveEffect) =>
    spellActiveEffectExecutionRef(effect) === subject.effectRef;
  return (
    pendingEffects.some(
      (effect) =>
        COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION[effect.option] ===
          subject.command && answersEffect(effect),
    ) ||
    (subject.command === "executeCompelledFlee" &&
      pendingEffects.length === 0 &&
      moveAwayEffects.some(answersEffect))
  );
}

/**
 * The effect a compelled flee subject answers: Command's one-turn Flee, which
 * the flee uses up, or a move-away condition, which lasts and compels the
 * creature again on each of its turns: as its whole turn (Turn Undead) or with
 * a Dash (Fear).
 */
type CompelledFleeEffect =
  | {
      readonly kind: "nextTurnFlee";
      readonly effect: CompelledNextTurnBehaviorEffect;
    }
  | {
      readonly kind: "moveAwayCondition";
      readonly effect: MoveAwayAndEndTurnConditionEffect;
    }
  | {
      readonly kind: "dashAwayCondition";
      readonly effect: DashAwayConditionEffect;
    };

function compelledFleeEffectForSubject(
  state: BattleState,
  subject: CompelledFleeSubject,
): CompelledFleeEffect | null {
  const nextTurnFlee = compelledNextTurnBehaviorEffectForSubject(
    state,
    subject,
    "flee",
  );
  if (nextTurnFlee !== null) {
    return { kind: "nextTurnFlee", effect: nextTurnFlee };
  }
  const moveAway = pendingMoveAwayConditionEffectsForActor(
    state,
    subject.actorId,
  ).find(
    (effect) => spellActiveEffectExecutionRef(effect) === subject.effectRef,
  );
  if (moveAway === undefined) return null;
  return isDashAwayConditionEffect(moveAway)
    ? { kind: "dashAwayCondition", effect: moveAway }
    : { kind: "moveAwayCondition", effect: moveAway };
}

/** The state once the flee is done: Command's Flee is used up, a condition stays. */
function stateAfterCompelledFlee(
  state: BattleState,
  actorId: CombatantId,
  fleeEffect: CompelledFleeEffect,
): BattleState {
  return Match.value(fleeEffect).pipe(
    Match.discriminatorsExhaustive("kind")({
      nextTurnFlee: ({ effect }) =>
        stateWithoutCompelledNextTurnBehaviorEffect(state, actorId, effect),
      moveAwayCondition: () => state,
      dashAwayCondition: () => state,
    }),
  );
}

function compelledNextTurnBehaviorEffectForSubject(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command:
        | "executeCompelledGrovel"
        | "executeCompelledDrop"
        | "executeCompelledApproach"
        | "executeCompelledFlee";
    }
  >,
  option: CompelledNextTurnBehaviorEffect["option"],
): CompelledNextTurnBehaviorEffect | null {
  return (
    compelledNextTurnBehaviorEffectsForActor(state, subject.actorId).find(
      (effect) =>
        effect.option === option &&
        spellActiveEffectExecutionRef(effect) === subject.effectRef,
    ) ?? null
  );
}

function stateWithoutCompelledNextTurnBehaviorEffect(
  state: BattleState,
  actorId: CombatantId,
  effect: CompelledNextTurnBehaviorEffect,
): BattleState {
  const target = state.combatants.get(actorId);
  /* v8 ignore start -- @preserve -- compelled behavior subjects are admitted from an actor present in the committed Battle state. */
  if (target === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, {
      ...target,
      activeEffects: target.activeEffects.filter(
        (candidate) => candidate !== effect,
      ),
    }),
  };
}

export function resolveCompelledHaltEndTurn(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "runtimeCommand"; readonly command: "endTurn" }
    >
  > &
    CompelledBehaviorReplayRoute,
): BattleResolutionResult {
  return resolveDelegatedEndTurnCommand(input, input);
}

function resolveExecuteCompelledGrovelCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "executeCompelledGrovel";
      }
    >
  > &
    CompelledBehaviorReplayRoute,
): BattleResolutionResult {
  const effect = compelledNextTurnBehaviorEffectForSubject(
    input.state,
    input.subject,
    "grovel",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution request: discovery creates compelled grovel behavior subjects only from the pending effect retained in this same battle state. */
  if (effect === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "compelled grovel behavior is no longer pending for this actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const unsupportedFill = input.fills.find(
    (fill) => !isEndTurnFillKind(fill.kind),
  );
  /* v8 ignore start -- @preserve -- Malformed fill set: the discovered compelled grovel behavior subject exposes only the holes belonging to the delegated End Turn resolution. */
  if (unsupportedFill !== undefined) {
    return invalidResult(
      input.state,
      "invalidFill",
      "compelled grovel behavior only accepts End Turn fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const proned = applyExecuteCompelledGrovelProneToTarget(
    input.state,
    input.subject.actorId,
    effect,
  );
  return resolveDelegatedEndTurnCommand(input, {
    state: proned,
    subject: {
      tag: "runtimeCommand",
      actorId: input.subject.actorId,
      command: "endTurn",
    },
    fills: input.fills,
  });
}

type CompelledDropInput = BattleResolutionInputForSubject<
  Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "executeCompelledDrop";
    }
  >
> &
  CompelledBehaviorReplayRoute;

function resolveExecuteCompelledDropCommand(
  input: CompelledDropInput,
): BattleResolutionResult {
  const effect = compelledNextTurnBehaviorEffectForSubject(
    input.state,
    input.subject,
    "drop",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution request: discovery creates compelled drop behavior subjects only from the pending effect retained in this same battle state. */
  if (effect === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "compelled drop behavior is no longer pending for this actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const heldObjectFactFills = input.fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "heldObjectFacts" }> =>
      fill.kind === "heldObjectFacts",
  );
  /* v8 ignore start -- @preserve -- Malformed fill set: one compelled drop behavior held-object-facts hole cannot be filled more than once. */
  if (heldObjectFactFills.length > 1) {
    return invalidResult(
      input.state,
      "invalidFill",
      "compelled drop behavior held-object facts were filled twice.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const unsupportedFill = input.fills.find(
    (fill) =>
      fill.kind !== "heldObjectFacts" &&
      fill.kind !== "compelledDropPosition" &&
      !isEndTurnFillKind(fill.kind),
  );
  /* v8 ignore start -- @preserve -- Malformed fill set: compelled drop behavior exposes only its held-object-facts hole and the delegated End Turn holes. */
  if (unsupportedFill !== undefined) {
    return invalidResult(
      input.state,
      "invalidFill",
      "compelled drop behavior only accepts held-object facts, the held item drop position, and End Turn fills.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const canonicalObjectIds = canonicalHeldObjectIdsForActor(
    input.state,
    input.subject.actorId,
  );
  /* v8 ignore start -- @preserve -- Malformed fill set: a character actor's admitted loadout is the canonical held-object source, so an external held-object fill would contradict it. */
  if (canonicalObjectIds !== null && heldObjectFactFills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "compelled drop behavior uses canonical character loadout facts for this actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const heldObjectFactFill = heldObjectFactFills[0];
  if (canonicalObjectIds === null && heldObjectFactFill === undefined) {
    return needsHolesResult(input.state, input.subject, [
      executeCompelledDropHeldObjectFactsHole(input.subject),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed fill: the supplied held-object facts must answer the exact hole derived from this discovered compelled drop behavior subject. */
  if (
    heldObjectFactFill !== undefined &&
    heldObjectFactFill.holeId !==
      executeCompelledDropHeldObjectFactsHoleId(input.subject)
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "compelled drop behavior held-object facts must use the selected compelled drop behavior hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const objectIds = canonicalObjectIds ?? heldObjectFactFill?.value.objectIds;
  /* v8 ignore start -- @preserve -- Internal protocol invariant: the preceding needsHoles return guarantees either canonical loadout facts or a supplied held-object fill. */
  if (objectIds === undefined) {
    return invalidResult(
      input.state,
      "invalidFill",
      "compelled drop behavior requires known held-object facts.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const uniqueObjectIds = new Set(objectIds);
  /* v8 ignore start -- @preserve -- Malformed fill: held-object facts represent a set of object identities and therefore cannot repeat an identity. */
  if (uniqueObjectIds.size !== objectIds.length) {
    return invalidResult(
      input.state,
      "invalidFill",
      "compelled drop behavior held-object facts must not duplicate objects.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return finishCompelledDrop(input, effect, objectIds);
}

function finishCompelledDrop(
  input: CompelledDropInput,
  effect: CompelledNextTurnBehaviorEffect,
  objectIds: readonly BattleDroppedObjectOutcome["objectId"][],
): BattleResolutionResult {
  const source = {
    kind: "spell",
    sourceCombatantId: effect.sourceCombatantId,
    sourceProcedureRef: effect.sourceProcedureRef,
  } satisfies BattleDroppedObjectSource;
  const placed = placeCompelledHeldItem(input, source);
  if (placed.tag !== "applied") return placed.resolution;
  const droppedObjects: readonly BattleDroppedObjectOutcome[] = objectIds.map(
    (objectId) => ({
      kind: "objectDropped",
      actorId: input.subject.actorId,
      objectId,
      source,
    }),
  );
  const replayObjectOutcomes: BattleObjectOutcomeAccumulation = {
    droppedObjects,
  };

  const withoutPending = stateWithoutCompelledNextTurnBehaviorEffect(
    placed.state,
    input.subject.actorId,
    effect,
  );
  const endTurnResult = resolveDelegatedEndTurnCommand(
    {
      ...input,
      replayObjectOutcomes,
    },
    {
      state: withoutPending,
      subject: {
        tag: "runtimeCommand",
        actorId: input.subject.actorId,
        command: "endTurn",
      },
      fills: input.fills.filter((fill) => isEndTurnFillKind(fill.kind)),
    },
  );
  return Match.value(endTurnResult).pipe(
    Match.when({ tag: "needsHoles" }, (result) => result),
    Match.when({ tag: "invalid" }, (result) => result),
    Match.when({ tag: "resolved" }, (result) =>
      droppedObjects.length === 0 ? { ...result, droppedObjects } : result,
    ),
    Match.exhaustive,
  );
}

function placeCompelledHeldItem(
  input: CompelledDropInput,
  source: Extract<BattleDroppedObjectSource, { readonly kind: "spell" }>,
):
  | { readonly tag: "applied"; readonly state: BattleState }
  | {
      readonly tag: "unresolved";
      readonly resolution: BattleResolutionResult;
    } {
  const hole = compelledDropPositionHole(input.state, input.subject);
  const fills = input.fills.filter(
    (fill) => fill.kind === "compelledDropPosition",
  );
  const fill = fills[0];
  if (fill === undefined) {
    return hole === undefined
      ? { tag: "applied", state: input.state }
      : {
          tag: "unresolved",
          resolution: needsHolesResult(input.state, input.subject, [hole]),
        };
  }
  if (hole === undefined || fill.holeId !== hole.holeId || fills.length !== 1) {
    return {
      tag: "unresolved",
      resolution: invalidResult(
        input.state,
        "invalidFill",
        "Compelled Drop requires one position for the discovered held item.",
      ),
    };
  }
  const placement = battleStateWithGroundObjects(input.state, [
    {
      actorId: hole.actorId,
      objectId: hole.objectId,
      positionId: fill.value.positionId,
      source,
    },
  ]);
  return placement.tag === "applied"
    ? placement
    : {
        tag: "unresolved",
        resolution: invalidResult(
          input.state,
          "invalidFill",
          placement.message,
        ),
      };
}

function resolveCompelledApproachCommand(
  input: CompelledApproachInput,
): BattleResolutionResult {
  const effect = compelledNextTurnBehaviorEffectForSubject(
    input.state,
    input.subject,
    "approach",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution request: discovery creates compelled approach behavior subjects only from the pending effect retained in this same battle state. */
  if (effect === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "compelled approach behavior is no longer pending for this actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movementFills = input.fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "movement" }> =>
      fill.kind === "movement",
  );
  const nonEmptyMovementFills = nonEmptyCompelledMovementFills(movementFills);
  if (nonEmptyMovementFills === null) {
    // A Frightened creature submitted without a route is the table's ruling
    // that it can't approach without moving closer to what frightens it.
    if (
      !combatantCanMoveInState(input.state, input.subject.actorId) ||
      frightenedLimitsCompelledRoute(input.state, input.subject.actorId)
    ) {
      if (input.fills.length > 0) {
        return invalidResult(
          input.state,
          "invalidFill",
          "compelled approach behavior without a route accepts no other fills.",
        );
      }
      const withoutPending = stateWithoutCompelledNextTurnBehaviorEffect(
        input.state,
        input.subject.actorId,
        effect,
      );
      return {
        tag: "resolved",
        state: withoutPending,
        snapshot: snapshotBattle(withoutPending),
      };
    }
    return needsHolesResult(input.state, input.subject, [
      movementHole(input.state, input.subject.actorId),
    ]);
  }
  const movementAdmission = admitCompelledApproachMovement(
    input,
    nonEmptyMovementFills,
  );
  if (movementAdmission.tag === "invalid") {
    // An Opportunity Attack left it unable to follow the route it declared, so
    // it stays where it is and is asked again how it approaches.
    return input.handledInterruptTrigger !== undefined
      ? resolvedResult(input.state)
      : movementAdmission.result;
  }
  const extraFills = input.fills.filter((fill) => fill.kind !== "movement");
  const reactionWindow = compelledMovementOpportunityReactionWindow(
    input,
    movementAdmission.movement,
  );
  if (reactionWindow !== null) return reactionWindow;
  return resolveCompelledApproachAfterMovement({
    state: input.state,
    subject: input.subject,
    movement: movementAdmission.movement,
    movedWithinFiveFeetOfSource: movementAdmission.movedWithinFiveFeetOfSource,
    parentFills: input.fills,
    endTurnFills: extraFills,
    ...compelledBehaviorReplayParentPositionFields(input.replayParentPosition),
  });
}

function resolveCompelledApproachAfterMovement(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "executeCompelledApproach";
    }
  >;
  readonly movement: BattleResolvedMovement;
  readonly movedWithinFiveFeetOfSource: boolean;
  readonly parentFills: readonly BattleFill[];
  readonly endTurnFills: readonly BattleFill[];
  readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
}): BattleResolutionResult {
  const effect = compelledNextTurnBehaviorEffectForSubject(
    input.state,
    input.subject,
    "approach",
  );
  /* v8 ignore start -- @preserve -- Malformed continuation: an interrupted compelled approach behavior continuation retains the pending effect from the state that opened its interrupt window. */
  if (effect === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "compelled approach behavior is no longer pending for this actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const movementEffects = resolveMovementEffectsAfterMovement({
    state: input.state,
    subject: input.subject,
    movement: input.movement,
    extraFills: input.endTurnFills,
  });
  if (movementEffects.tag !== "resolved") {
    return movementEffects;
  }
  const withoutPending = stateWithoutCompelledNextTurnBehaviorEffect(
    movementEffects.state,
    input.subject.actorId,
    effect,
  );
  if (!input.movedWithinFiveFeetOfSource) {
    /* v8 ignore start -- @preserve -- Malformed continuation fills: compelled approach behavior delegates End Turn holes only when the admitted route reached within five feet of the caster. */
    if (movementEffects.remainingFills.length > 0) {
      return invalidResult(
        input.state,
        "invalidFill",
        "compelled approach behavior did not end the turn, so End Turn fills do not apply.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "resolved",
      state: withoutPending,
      snapshot: snapshotBattle(withoutPending),
    };
  }
  return resolveDelegatedEndTurnCommand(
    {
      state: input.state,
      subject: input.subject,
      fills: input.parentFills,
      ...compelledBehaviorReplayParentPositionFields(
        input.replayParentPosition,
      ),
    },
    {
      state: withoutPending,
      subject: {
        tag: "runtimeCommand",
        actorId: input.subject.actorId,
        command: "endTurn",
      },
      fills: movementEffects.remainingFills,
    },
  );
}

function staleCompelledFleeResult(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "staleSubject",
    "compelled flee behavior is no longer pending for this actor.",
  );
}

function resolveCompelledFleeWithoutRoute(
  input: CompelledFleeInput,
  fleeEffect: CompelledFleeEffect | null,
): BattleResolutionResult {
  if (fleeEffect === null) return staleCompelledFleeResult(input.state);
  if (fleeEffect.kind === "dashAwayCondition") {
    return resolveDashAwayWithoutRoute(input);
  }
  // A move-away condition submitted without a route is the table's ruling
  // that the creature can get no farther from its source.
  if (
    compelledFleeRouteLength(input, fleeEffect) === "asFarAsItCan" ||
    !combatantCanMoveInState(input.state, input.subject.actorId)
  ) {
    return resolveDelegatedEndTurnCommand(input, {
      state: stateAfterCompelledFlee(
        input.state,
        input.subject.actorId,
        fleeEffect,
      ),
      subject: {
        tag: "runtimeCommand",
        actorId: input.subject.actorId,
        command: "endTurn",
      },
      fills: input.fills,
    });
  }
  return needsHolesResult(input.state, input.subject, [
    movementHole(
      input.state,
      input.subject.actorId,
      fleeEffect.effect.sourceCombatantId,
    ),
  ]);
}

function resolveCompelledFleeCommand(
  input: CompelledFleeInput,
): BattleResolutionResult {
  const fleeEffect = compelledFleeEffectForSubject(input.state, input.subject);
  const movementFills = input.fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "movement" }> =>
      fill.kind === "movement",
  );
  const nonEmptyMovementFills = nonEmptyCompelledMovementFills(movementFills);
  if (nonEmptyMovementFills === null) {
    return resolveCompelledFleeWithoutRoute(input, fleeEffect);
  }
  const stopped =
    fleeEffect === null ? compelledFleeWithNothingPending(input) : null;
  if (stopped !== null) return stopped;
  const fleeing = compelledFleeInputWithDash(
    input,
    fleeEffect,
    nonEmptyMovementFills[0].value.speedKind,
  );
  // An Opportunity Attack's damage can end a move-away condition before the
  // interrupted route replays: the declared route still completes. A replay
  // whose route no longer fits has nothing left pending.
  const movementAdmission = admitCompelledFleeMovement(
    fleeing,
    nonEmptyMovementFills,
    compelledFleeRouteLength(input, fleeEffect),
    compelledFleeFrightenedLimit(input, fleeEffect),
  );
  if (movementAdmission.tag === "invalid") {
    return compelledFleeWithUnfitRoute(
      input,
      fleeEffect,
      movementAdmission.result,
    );
  }
  if (flightGoesNowhere(fleeEffect, movementAdmission.movement)) {
    return invalidResult(
      input.state,
      "invalidFill",
      "A creature with nowhere to move is answered without a route.",
    );
  }
  const extraFills = input.fills.filter((fill) => fill.kind !== "movement");
  const reactionWindow = compelledMovementOpportunityReactionWindow(
    fleeing,
    movementAdmission.movement,
  );
  if (reactionWindow !== null) return reactionWindow;
  return resolveCompelledFleeAfterMovement({
    state: fleeing.state,
    subject: input.subject,
    movement: movementAdmission.movement,
    parentFills: input.fills,
    endTurnFills: extraFills,
    ...compelledBehaviorReplayParentPositionFields(input.replayParentPosition),
  });
}

/**
 * How a route ends when nothing on the creature makes it flee, or null when the
 * route goes on because the effect ended during an Opportunity Attack. Fear
 * still on the creature then means that the attack left it unable to move, so
 * it stays where it is.
 */
function compelledFleeWithNothingPending(
  input: CompelledFleeInput,
): BattleResolutionResult | null {
  if (input.handledInterruptTrigger === undefined) {
    return staleCompelledFleeResult(input.state);
  }
  return subjectAnswersDashAwayCondition(input.state, input.subject)
    ? resolvedResult(input.state)
    : null;
}

/**
 * Fear's flight takes the Dash before the route, so an Opportunity Attack's
 * window already holds the battle with it.
 */
function compelledFleeInputWithDash(
  input: CompelledFleeInput,
  fleeEffect: CompelledFleeEffect | null,
  speedKind: BattleMovementSpeedKind,
): CompelledFleeInput {
  return fleeEffect?.kind === "dashAwayCondition"
    ? {
        ...input,
        state: stateAfterFlightDash(
          input.state,
          input.subject.actorId,
          speedKind,
        ),
      }
    : input;
}

function flightGoesNowhere(
  fleeEffect: CompelledFleeEffect | null,
  movement: BattleResolvedMovement,
): boolean {
  return (
    fleeEffect?.kind === "dashAwayCondition" &&
    Number(movement.movementCostFeet) <= 0
  );
}

/**
 * A route the creature can't take. When an Opportunity Attack left a creature
 * unable to follow the route it had declared, it stays where it is, and is
 * asked again where it flees.
 */
function compelledFleeWithUnfitRoute(
  input: CompelledFleeInput,
  fleeEffect: CompelledFleeEffect | null,
  { reason, message }: Extract<BattleResolutionResult, { tag: "invalid" }>,
): BattleResolutionResult {
  if (fleeEffect === null) return staleCompelledFleeResult(input.state);
  return input.handledInterruptTrigger !== undefined
    ? resolvedResult(input.state)
    : invalidResult(input.state, reason, message);
}

/**
 * Without a route the table rules that the creature has nowhere to move: it
 * doesn't take the Dash action, and the rest of its turn is its own.
 */
function resolveDashAwayWithoutRoute(
  input: CompelledFleeInput,
): BattleResolutionResult {
  return input.fills.length > 0
    ? invalidResult(
        input.state,
        "invalidFill",
        "A flight without a route accepts no fills.",
      )
    : resolvedResult(
        stateWithFlightStage(input.state, input.subject.actorId, "done"),
      );
}

function resolveCompelledFleeAfterMovement(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "executeCompelledFlee" }
  >;
  readonly movement: BattleResolvedMovement;
  readonly parentFills: readonly BattleFill[];
  readonly endTurnFills: readonly BattleFill[];
  readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
}): BattleResolutionResult {
  const movementEffects = resolveMovementEffectsAfterMovement({
    state: input.state,
    subject: input.subject,
    movement: input.movement,
    extraFills: input.endTurnFills,
  });
  if (movementEffects.tag !== "resolved") {
    return movementEffects;
  }
  if (subjectAnswersDashAwayCondition(input.state, input.subject)) {
    return settledMoveResult({
      state: input.state,
      movement: input.movement,
      movementEffects: {
        ...movementEffects,
        state: stateWithFlightStage(
          movementEffects.state,
          input.subject.actorId,
          "done",
        ),
      },
    });
  }
  const fleeEffect = compelledFleeEffectForSubject(
    movementEffects.state,
    input.subject,
  );
  // Damage can end a move-away condition before or during the route (an
  // Opportunity Attack, a damaging area): the creature finishes its move and,
  // no longer compelled, keeps the rest of its turn.
  if (fleeEffect === null) {
    return settledMoveResult({
      state: input.state,
      movement: input.movement,
      movementEffects,
    });
  }
  const withoutPending = stateAfterCompelledFlee(
    movementEffects.state,
    input.subject.actorId,
    fleeEffect,
  );
  return resolveDelegatedEndTurnCommand(
    {
      state: input.state,
      subject: input.subject,
      fills: input.parentFills,
      ...compelledBehaviorReplayParentPositionFields(
        input.replayParentPosition,
      ),
    },
    {
      state: withoutPending,
      subject: {
        tag: "runtimeCommand",
        actorId: input.subject.actorId,
        command: "endTurn",
      },
      fills: movementEffects.remainingFills,
    },
  );
}
