// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.reaction-roll-or-damage-reduction
// The Reaction window an ability check's success opens. SRD 5.2.1, Cutting
// Words: "When a creature that you can see within 60 feet of yourself ...
// succeeds on an ability check ..., you can take a Reaction ... and subtract
// the number rolled from the creature's roll". Every battle ability check
// passes the after-roll fold in d20-test-reroll-fills.ts before its owner
// reads it, so the window opens there, once per check hole, after the
// roller's own decisions and before any owner judges the check. The replay
// hands the owners back the windows they had handled, since none of them
// read the check before this window.

import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleAbilityCheckSucceededContinuation,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleHole,
  BattleHoleId,
  BattleInterruptRouteOptions,
  BattleReactionReductionRangeFact,
  BattleReactionReductionRangeFactRequest,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { battleSubjectRollerId } from "./frightened-roll-qualification.ts";
import { maybeOpenSightReactionWindow } from "./interrupt-execution.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { abilityCheckReductionCandidates } from "./reaction-modifiers.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

/** An ability check whose after-roll decisions are decided, with the total that stands. */
export type StandingAbilityCheck = {
  readonly fillIndex: number;
  readonly fill: Extract<BattleFill, { readonly kind: "abilityCheck" }>;
  readonly hole: Extract<
    BattleHole,
    { readonly kind: "abilityCheck" | "spellcastingAbilityCheck" }
  >;
  /**
   * The holes the subject asked with the check, its own included. A later
   * fill that answers one of them doesn't depend on the check's result.
   */
  readonly askedWithHoleIds: readonly BattleHoleId[];
  /** The total after the check's rerolls, added dice and accepted reductions. */
  readonly total: number;
  /** The state before the check's own decisions spend anything. */
  readonly stateBefore: BattleState;
};

/** Where the subject's successful ability checks stand on their Reaction windows. */
export type AbilityCheckSuccessWindow =
  | { readonly tag: "none" }
  | {
      readonly tag: "windowOpened";
      readonly result: Extract<
        BattleResolutionResult,
        { readonly tag: "needsHoles" }
      >;
    }
  | {
      /** The check's fill reports a range no reactor of the check was asked for. */
      readonly tag: "invalidRangeFacts";
      readonly message: string;
    }
  | {
      /** The check's hole is asked again, for the range of each reactor it lists. */
      readonly tag: "rangeRequired";
      readonly check: StandingAbilityCheck;
      readonly requests: ReadonlyNonEmptyArray<BattleReactionReductionRangeFactRequest>;
    };

export const ABILITY_CHECK_REACTION_RANGE_FACT_UNREQUESTED_MESSAGE =
  "An ability check's Reaction range facts must answer the check hole's range requests for its roller.";

/** Each reported range answers one of the check's requests, about its roller. */
function rangeFactsAnswerRequests(
  facts: readonly BattleReactionReductionRangeFact[],
  requests: readonly BattleReactionReductionRangeFactRequest[],
  rollerId: CombatantId,
): boolean {
  return facts.every(
    (fact) =>
      fact.targetId === rollerId &&
      requests.some(
        (request) =>
          request.reactorId === fact.reactorId &&
          request.sourceProcedureRef === fact.sourceProcedureRef &&
          request.rangeFeet === fact.rangeFeet,
      ),
  );
}

type ResumedRouteOccurrence =
  | {
      readonly tag: "resumable";
      readonly occurrence?: BattleHandledInterruptOccurrence;
    }
  | { readonly tag: "unresumable" };

/**
 * The occurrence the replay after the window hands back to the subject's
 * owners: the one they had handled. A failed-save window handled outside a
 * replay names only its trigger, which no occurrence can carry, and no
 * subject asks an ability check after one, so no window opens then.
 */
function resumedRouteOccurrence(
  options: BattleInterruptRouteOptions,
): ResumedRouteOccurrence {
  if (options.replayingInterruptedProcedure === true) {
    return options.pendingAttackDamageReductions === undefined &&
      options.spatialMeleeSpellAttackProxyCommitCheckpoint === undefined &&
      options.attackHitOrderProgress === undefined
      ? {
          tag: "resumable",
          ...optionalProperty("occurrence", options.handledInterruptOccurrence),
        }
      : { tag: "unresumable" };
  }
  const trigger = options.handledInterruptTrigger;
  return trigger === undefined
    ? { tag: "resumable" }
    : triggerOnlyOccurrence(trigger);
}

function triggerOnlyOccurrence(
  trigger: BattleInterruptTrigger,
): ResumedRouteOccurrence {
  return trigger === "saveFailed"
    ? { tag: "unresumable" }
    : { tag: "resumable", occurrence: { trigger } };
}

function abilityCheckSucceededContinuation(
  input: AdmittedBattleResolutionInput,
  options: BattleInterruptRouteOptions,
): BattleAbilityCheckSucceededContinuation {
  if (options.replayingInterruptedProcedure !== true) {
    return { kind: "replay", subject: input.subject, fills: input.fills };
  }
  const replay = {
    kind: "replay" as const,
    subject: input.subject,
    fills: input.fills,
    ...optionalProperty("objectOutcomes", options.objectOutcomes),
  };
  return options.replayParentPosition === undefined
    ? replay
    : { ...replay, parentPosition: options.replayParentPosition };
}

/**
 * Opens the Reaction window of the first ability check in the fills that
 * stands successful, has not opened its window yet, and has a reactor who
 * could lower it. A check whose reactors the table has not placed yet asks
 * for their range first.
 */
export function abilityCheckSuccessWindow(input: {
  readonly resolutionInput: AdmittedBattleResolutionInput;
  readonly abilityChecks: readonly StandingAbilityCheck[];
  readonly interruptRouteOptions: BattleInterruptRouteOptions;
}): AbilityCheckSuccessWindow {
  const resumed = resumedRouteOccurrence(input.interruptRouteOptions);
  if (resumed.tag === "unresumable") return { tag: "none" };
  for (const check of input.abilityChecks) {
    const window = checkSuccessWindow({ ...input, check, resumed });
    if (window.tag !== "none") return window;
  }
  return { tag: "none" };
}

function abilityCheckReactionRange(
  state: BattleState,
  rollerId: CombatantId,
  check: StandingAbilityCheck,
  battleObserverSenses: BattleObserverSenses | undefined,
):
  | Exclude<AbilityCheckSuccessWindow, { readonly tag: "windowOpened" }>
  | {
      readonly tag: "placed";
      readonly facts: readonly BattleReactionReductionRangeFact[];
    } {
  const candidates = abilityCheckReductionCandidates(
    state,
    rollerId,
    battleObserverSenses,
  );
  if (candidates.length === 0) return { tag: "none" };
  const requests = candidates.filter(({ reactorId }) => reactorId !== rollerId);
  const [firstRequest, ...otherRequests] = requests;
  if (
    firstRequest !== undefined &&
    check.fill.reactionReductionRangeFacts === undefined
  ) {
    return {
      tag: "rangeRequired",
      check,
      requests: [firstRequest, ...otherRequests],
    };
  }
  const rangeFacts = check.fill.reactionReductionRangeFacts ?? [];
  if (!rangeFactsAnswerRequests(rangeFacts, requests, rollerId)) {
    return {
      tag: "invalidRangeFacts",
      message: ABILITY_CHECK_REACTION_RANGE_FACT_UNREQUESTED_MESSAGE,
    };
  }
  return { tag: "placed", facts: rangeFacts };
}

/** The window one check opens, or none when it fails, has opened one, or no reactor could lower it. */
function checkSuccessWindow(input: {
  readonly resolutionInput: AdmittedBattleResolutionInput;
  readonly interruptRouteOptions: BattleInterruptRouteOptions;
  readonly check: StandingAbilityCheck;
  readonly resumed: Extract<
    ResumedRouteOccurrence,
    { readonly tag: "resumable" }
  >;
}): AbilityCheckSuccessWindow {
  const { state, subject, fills } = input.resolutionInput;
  const { check } = input;
  const phase = subjectContinuationPhaseFor(state, subject);
  const opened: readonly BattleHoleId[] =
    phase.acceptedAbilityCheckSuccessWindows ?? [];
  if (check.total < check.hole.dc || opened.includes(check.fill.holeId)) {
    return { tag: "none" };
  }
  const rollerId = battleSubjectRollerId(subject);
  const range = abilityCheckReactionRange(
    state,
    rollerId,
    check,
    input.resolutionInput.battleObserverSenses,
  );
  if (range.tag !== "placed") return range;
  const windowState: BattleState = {
    ...state,
    subjectResolutionPhase: {
      ...phase,
      acceptedAbilityCheckSuccessWindows: [check.fill.holeId, ...opened],
    },
  };
  const result = maybeOpenSightReactionWindow(
    windowState,
    {
      trigger: "abilityCheckSucceeded",
      abilityCheck: {
        rollerId,
        holeId: check.fill.holeId,
        total: check.total,
        dc: check.hole.dc,
      },
      abilityCheckDependentFillHoleIds: fills
        .slice(check.fillIndex + 1)
        .map((fill) => fill.holeId)
        .filter((holeId) => !check.askedWithHoleIds.includes(holeId)),
      reactionReductionRangeFacts: range.facts,
      continuation: abilityCheckSucceededContinuation(
        input.resolutionInput,
        input.interruptRouteOptions,
      ),
      ...optionalProperty(
        "resumeHandledInterruptOccurrence",
        input.resumed.occurrence,
      ),
    },
    undefined,
    input.resolutionInput.battleObserverSenses,
  );
  return result === null ? { tag: "none" } : { tag: "windowOpened", result };
}
