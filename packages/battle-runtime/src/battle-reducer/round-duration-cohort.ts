// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.TURN_BOUNDARY_EFFECT_LIFECYCLE_ORDERING
import type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  BattleInterruptFrame,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleState,
  BattleTurnStartStatus,
} from "../battle-state-execution.ts";

/** What counts down when a round ends: the effects and light that last rounds. */
type RoundDurationCohort =
  BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"];

const NO_ROUND_ENDED: RoundDurationCohort = {
  activeEffectRefs: [],
  lightEmitterRefs: [],
};

type DurationActiveEffect = Extract<
  Exclude<
    BattleActiveEffect,
    | Extract<
        BattleActiveEffect,
        { readonly kind: "spellBonusActionStandardAction" }
      >
    | Extract<
        BattleActiveEffect,
        { readonly kind: "compelledNextTurnBehavior" }
      >
  >,
  { readonly expiresAt: BattleActiveEffectExpiration }
> & {
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "duration" }
  >;
};

function activeEffectDurationTicks(
  effect: BattleActiveEffect,
): DurationActiveEffect["expiresAt"]["durationTicks"] | null {
  if (!("expiresAt" in effect)) {
    return null;
  }
  if (effect.expiresAt.kind === "duration") {
    return effect.expiresAt.durationTicks;
  }
  return effect.expiresAt.kind === "concentration" &&
    effect.expiresAt.durationTicks !== undefined
    ? effect.expiresAt.durationTicks
    : null;
}

type TickingDurationActiveEffect = BattleActiveEffect & {
  readonly expiresAt:
    | DurationActiveEffect["expiresAt"]
    | (Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & {
        readonly durationTicks: DurationActiveEffect["expiresAt"]["durationTicks"];
      });
};

export function isTickingDurationActiveEffect(
  effect: BattleActiveEffect,
): effect is TickingDurationActiveEffect {
  return activeEffectDurationTicks(effect) !== null;
}

/** Whether Initiative moves on to a new round. */
export function startsNewRound(
  { initiative }: Pick<BattleState, "initiative">,
  next: BattleState["initiative"],
): boolean {
  return Number(next.round) > Number(initiative.round);
}

/** What counts down once the turn that Initiative moves on to has started. */
export function roundDurationCohort(
  state: Pick<BattleState, "initiative" | "combatants" | "lightEmitters">,
  next: BattleState["initiative"],
): RoundDurationCohort {
  if (!startsNewRound(state, next)) return NO_ROUND_ENDED;
  return {
    activeEffectRefs: [...state.combatants].flatMap(([, combatant]) =>
      combatant.activeEffects
        .filter(isTickingDurationActiveEffect)
        .map((effect) => effect.effectRef),
    ),
    lightEmitterRefs: state.lightEmitters.flatMap((emitter) =>
      emitter.kind !== "objectInvisibleRevealLightEmitter" &&
      emitter.expiresAt.kind === "duration"
        ? [emitter.effectRef]
        : [],
    ),
  };
}

/**
 * What a turn whose start is pending still counts down. The opening turn counts
 * nothing down: no round ends before it.
 */
export function pendingRoundDurationCohort({
  currentTurnStart,
}: Pick<BattleState, "currentTurnStart">): RoundDurationCohort {
  return typeof currentTurnStart === "object"
    ? currentTurnStart.roundDurationCohort
    : NO_ROUND_ENDED;
}

/** The same, or what a turn's start that a Reaction interrupts has yet to count down. */
function uncountedRoundDurationCohort(
  state: Pick<BattleState, "currentTurnStart" | "interruptStack">,
): RoundDurationCohort {
  const [interrupted] = state.interruptStack.flatMap(interruptedTurnStarts);
  return state.currentTurnStart === "started" && interrupted !== undefined
    ? interrupted.roundDurationCohort
    : pendingRoundDurationCohort(state);
}

function interruptedTurnStarts(
  frame: BattleInterruptFrame,
): readonly BattleStartTurnOccurrenceSequenceCheckpoint[] {
  if (frame.kind !== "interruptCheckpoint") return [];
  const { continuation } = frame.frame;
  return "parentPosition" in continuation &&
    continuation.parentPosition !== undefined
    ? [continuation.parentPosition]
    : [];
}
/**
 * The start of the next turn, once the rest of the current turn has passed
 * without End Turn: its creature takes no more turns or has left the battle.
 * The next turn waits for Start Turn, which counts down the round that ends
 * here, and one that ended before a turn that never started: an effect that both
 * count down is in the cohort twice. The battle's opening turn is still that when
 * it passes to another creature of the same round.
 */
export function turnStartAfterPassedTurn(
  state: Pick<
    BattleState,
    | "initiative"
    | "combatants"
    | "lightEmitters"
    | "currentTurnStart"
    | "interruptStack"
  >,
  next: BattleState["initiative"],
): BattleTurnStartStatus {
  if (state.currentTurnStart === "pending" && !startsNewRound(state, next))
    return "pending";
  const uncounted = uncountedRoundDurationCohort(state);
  const ending = roundDurationCohort(state, next);
  return {
    kind: "pendingAfterPassedTurn",
    roundDurationCohort: {
      activeEffectRefs: [
        ...uncounted.activeEffectRefs,
        ...ending.activeEffectRefs,
      ],
      lightEmitterRefs: [
        ...uncounted.lightEmitterRefs,
        ...ending.lightEmitterRefs,
      ],
    },
  };
}
