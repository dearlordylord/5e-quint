// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY
//
// A journaled action goes on after a Reaction window by running once more from
// the battle before it, with every answer it got (BattleActionJournal). A
// window is a nested call: the run gives it the answers that belong to it, the
// Reactions run on the battle as the action left it there, and the action goes
// on in the same call, with its own local values, on the battle they left.
// Nothing the action did before a window is ever marked as done.
import { Match } from "effect";
import type {
  BattleActionJournal,
  BattleActionJournalWindow,
  BattleActionJournalWindowAnswer,
  BattleActionJournalWindowDecisions,
  BattleFill,
  BattleInterruptedProcedure,
  BattleJournaledActionSubject,
  BattleJournaledTurnSubject,
  BattleObjectOutcomeAccumulation,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { BATTLE_JOURNALED_TURN_COMMANDS } from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { interruptDecisionFrontier, snapshotBattle } from "./battle-snapshot.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { appendObjectOutcomeAccumulation } from "./object-outcome-accumulation.ts";
import { continueWithObjectOutcomes } from "./retained-object-outcomes.ts";
import { reconstructReplayContinuationFills } from "./replay-continuation.ts";
import { recordedRollAnsweredAgain } from "./reaction-lowered-rolls.ts";

type NeedsHoles = Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>;
export type ActionJournalWindowContinuation = Extract<
  BattleInterruptedProcedure,
  { readonly kind: "actionJournal" }
>;

/** What answers a Reaction window: the engine's own ways, on the nested battle. */
export type ActionJournalHost = {
  readonly decide: (
    state: BattleState,
    fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
  ) => BattleResolutionResult;
  readonly react: (
    state: BattleState,
    subject: BattleSubject,
    fills: readonly BattleFill[],
  ) => BattleResolutionResult;
  /** The battle as the engine keeps it between two answers. */
  readonly commit: (
    before: BattleState,
    result: BattleResolutionResult,
    /** The answer it is the result of; none for the window's opening. */
    answer: BattleActionJournalWindowAnswer | undefined,
  ) => BattleResolutionResult;
};

/** A journal to run, with the battle it waits in when it waits in one. */
export type ActionJournalToRun = {
  readonly subject: BattleJournaledActionSubject;
  readonly journal: BattleActionJournal;
  readonly host: ActionJournalHost;
  /** The battle the newest answer was given in. */
  readonly answeredIn: BattleState;
  /**
   * Whether the latest run ended at a window. What wraps the action's own
   * result lets that one through: it asks for a Reaction, not for the action.
   */
  readonly atWindow: { stopped: boolean };
};

/** Where the action goes on after a window, or the result that stops it there. */
export type ActionJournalWindowOutcome =
  | { readonly tag: "stopped"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "passed";
      /** The battle the Reactions left. */
      readonly state: BattleState;
      readonly decided: BattleActionJournalWindowDecisions;
    };

export function journaledActionSubject(
  subject: BattleSubject,
): BattleJournaledActionSubject | null {
  return (subject.tag === "action" && subject.action === "attack") ||
    isJournaledTurnSubject(subject)
    ? subject
    : null;
}

export function isJournaledTurnSubject(
  subject: BattleSubject,
): subject is BattleJournaledTurnSubject {
  return (
    subject.tag === "runtimeCommand" &&
    BATTLE_JOURNALED_TURN_COMMANDS.some(
      (command) => command === subject.command,
    )
  );
}

/** The journaled action the battle waits in the middle of, if any. */
export function pendingActionJournal(state: BattleState): {
  readonly subject: BattleJournaledActionSubject;
  readonly journal: BattleActionJournal;
  /** Whether the newest question belongs to a Reaction window. */
  readonly inWindow: boolean;
} | null {
  for (const frame of state.interruptStack) {
    const held =
      frame.kind === "actionJournal"
        ? frame
        : frame.kind === "interruptCheckpoint"
          ? journalOfWindow(frame.frame.continuation)
          : null;
    if (held !== null) {
      return {
        subject: held.subject,
        journal: held.journal,
        inWindow: frame.kind !== "actionJournal",
      };
    }
  }
  return null;
}

function journalOfWindow(
  continuation: BattleInterruptedProcedure,
): Pick<ActionJournalWindowContinuation, "subject" | "journal"> | null {
  if (continuation.kind === "actionJournal") return continuation;
  return continuation.kind === "attackDamage"
    ? (continuation.actionJournal ?? null)
    : null;
}

export function journalWithWindowAnswer(
  journal: BattleActionJournal,
  answer: BattleActionJournalWindowAnswer,
): BattleActionJournal {
  const open = journal.windows.at(-1);
  if (open === undefined) throw new Error("No journaled window is open.");
  return {
    ...journal,
    windows: [
      ...journal.windows.slice(0, -1),
      { ...open, answers: [...open.answers, answer] },
    ],
  };
}

export function journalWithActionAnswers(
  journal: BattleActionJournal,
  submitted: readonly BattleFill[],
): BattleActionJournal {
  const standing = standingFills(journal.fills);
  const known = new Set(standing);
  const answered = reconstructReplayContinuationFills(standing, submitted);
  return {
    ...journal,
    fills: [...journal.fills, ...answered.filter((fill) => !known.has(fill))],
  };
}

/** The answers as they stand: a roll answered again in the place of its first answer. */
export function standingFills(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const standing: BattleFill[] = [];
  for (const fill of fills) {
    const earlier = standing.findIndex(
      (candidate) => recordedRollAnsweredAgain(candidate, fill) !== null,
    );
    if (earlier === -1) standing.push(fill);
    else standing[earlier] = fill;
  }
  return standing;
}

/** One run of a journaled action, from the battle before it. */
export class ActionJournalRun {
  private passedWindows = 0;
  private waiting = false;
  private asking = false;
  private objectOutcomes: BattleObjectOutcomeAccumulation | undefined;

  private readonly toRun: ActionJournalToRun;
  private battleNow: BattleState;

  constructor(toRun: ActionJournalToRun) {
    this.toRun = toRun;
    toRun.atWindow.stopped = false;
    this.battleNow = toRun.journal.before;
  }

  /**
   * The battle as the action has brought it so far. An action that reads its
   * battle only here can't go on with the one from before a window: a window
   * moves this on, and nothing else holds a battle.
   */
  get battle(): BattleState {
    return this.battleNow;
  }

  /** A step of the action is done and left this battle. */
  moveTo(state: BattleState): void {
    this.battleNow = state;
  }

  /**
   * Lets the Reactions answer here, when `open` finds that somebody can. The
   * battle they leave is `battle`; the call returns only what stops the action
   * at the window, or null when the action goes on.
   */
  reactionsTo(
    open: (
      battle: BattleState,
      continuation: ActionJournalWindowContinuation,
    ) => BattleResolutionResult | null,
  ): BattleResolutionResult | null {
    const opened = open(this.battleNow, this.windowContinuation());
    if (opened !== null && opened.tag !== "needsHoles") return opened;
    const window = this.passWindow(opened, this.battleNow);
    return window.tag === "stopped" ? window.result : null;
  }

  get battleBefore(): BattleState {
    return this.toRun.journal.before;
  }

  /** Whether the run ends at a window: its result is the window's, as it is. */
  get stoppedAtWindow(): boolean {
    return this.toRun.atWindow.stopped;
  }

  /** How many windows the run has gone through so far. */
  get windowsPassed(): number {
    return this.passedWindows;
  }

  /**
   * These answers as they stood when the next window opened: without the ones
   * given since, and a roll that hit without the decisions its miss after the
   * window brought. What runs before the window must not read later answers.
   */
  fillsAtNextWindow(fills: readonly BattleFill[]): readonly BattleFill[] {
    const { journal } = this.toRun;
    const next = journal.windows[this.passedWindows];
    if (next === undefined) return fills;
    const then = standingFills(journal.fills.slice(0, next.fillsBefore));
    const since = new Set(journal.fills.slice(next.fillsBefore));
    return fills.flatMap((fill) => {
      const earlier = then.find(
        (candidate) => recordedRollAnsweredAgain(candidate, fill) !== null,
      );
      if (earlier !== undefined) return [earlier];
      return since.has(fill) ? [] : [fill];
    });
  }

  /** A question the action waits on with its journal, window passed or not. */
  ask(question: NeedsHoles): NeedsHoles {
    this.asking = true;
    return question;
  }

  /** What an opener puts in the window it opens: the journal, back to here. */
  windowContinuation(): ActionJournalWindowContinuation {
    const { subject, journal } = this.toRun;
    return {
      kind: "actionJournal",
      subject,
      journal: {
        ...journal,
        windows: [
          ...journal.windows.slice(0, this.passedWindows),
          this.nextWindow(),
        ],
      },
    };
  }

  /**
   * Goes through a window an opener has opened (or null when nobody can react,
   * and the action goes on in `state`): gives it its answers in order, and
   * comes back with the battle the Reactions left once it closes.
   */
  passWindow(
    opened: NeedsHoles | null,
    state: BattleState,
  ): ActionJournalWindowOutcome {
    if (opened === null) {
      this.battleNow = state;
      return { tag: "passed", state, decided: {} };
    }
    const { host, answeredIn, journal } = this.toRun;
    const { answers } = this.nextWindow();
    const newest =
      this.passedWindows === journal.windows.length - 1 &&
      pendingActionJournal(answeredIn)?.inWindow === true;
    let result: BattleResolutionResult = opened;
    let before = state;
    for (const [index, answer] of answers.entries()) {
      const committed = host.commit(before, result, answers[index - 1]);
      if (committed.tag === "invalid") return this.stop(committed);
      before =
        newest && index === answers.length - 1
          ? withCheckpointIdentitiesOf(committed.state, answeredIn)
          : committed.state;
      result = answerWindow(host, before, answer);
      if (result.tag === "invalid") return this.stop(result);
      const closed =
        result.tag === "resolved"
          ? result.closedActionJournalWindow
          : undefined;
      if (result.tag === "resolved" && closed !== undefined) {
        if (index !== answers.length - 1)
          throw new Error("A journaled window closed before its last answer.");
        this.passedWindows += 1;
        this.battleNow = result.state;
        this.objectOutcomes = appendObjectOutcomeAccumulation(
          this.objectOutcomes,
          result,
        );
        return {
          tag: "passed",
          state: result.state,
          decided: closed,
        };
      }
    }
    this.waiting = true;
    return this.stop(result.tag === "resolved" ? stillOpen(result) : result);
  }

  /** The run's result, with the journal kept where the action waits. */
  finish(result: BattleResolutionResult): BattleResolutionResult {
    if (result.tag === "invalid" || this.waiting) return result;
    const { subject, journal } = this.toRun;
    if (
      result.tag === "resolved" &&
      this.passedWindows < journal.windows.length
    )
      throw new Error("A journaled window has answers and did not open again.");
    if (this.passedWindows === 0 && !this.asking && !this.waitedBefore())
      return result;
    const asksTheAction =
      result.tag === "needsHoles" &&
      result.frontier.kind === "holes" &&
      result.checkpointBoundary === undefined &&
      result.state.interruptStack.length ===
        journal.before.interruptStack.length;
    if (!asksTheAction)
      return continueWithObjectOutcomes(result, this.objectOutcomes);
    const state: BattleState = {
      ...result.state,
      interruptStack: [
        ...result.state.interruptStack,
        { kind: "actionJournal", subject, journal },
      ],
    };
    return { ...result, state, snapshot: snapshotBattle(state) };
  }

  /** Whether the battle already waited on the journal at an earlier question. */
  private waitedBefore(): boolean {
    return pendingActionJournal(this.toRun.answeredIn) !== null;
  }

  private nextWindow(): BattleActionJournalWindow {
    const { journal } = this.toRun;
    return (
      journal.windows[this.passedWindows] ?? {
        fillsBefore: journal.fills.length,
        answers: [],
      }
    );
  }

  private stop(result: BattleResolutionResult): ActionJournalWindowOutcome {
    this.toRun.atWindow.stopped = true;
    return { tag: "stopped", result };
  }
}

/**
 * Runs a journaled action. A window that opens takes with it only the answers
 * up to the one that opened it: a caller may have sent more ahead (a damage
 * roll with the attack roll), which were given for the battle before it.
 */
export function runActionJournal(
  journal: BattleActionJournal,
  run: (journal: BattleActionJournal) => BattleResolutionResult,
): BattleResolutionResult {
  const opensWindow = (result: BattleResolutionResult) =>
    result.tag === "needsHoles" &&
    pendingActionJournal(result.state)?.journal.windows.length ===
      journal.windows.length + 1;
  const asked = journal.windows.at(-1)?.fillsBefore ?? 0;
  let result = run(journal);
  if (!opensWindow(result)) return result;
  let { fills } = journal;
  while (fills.length > asked) {
    fills = fills.slice(0, -1);
    const earlier = run({ ...journal, fills });
    if (!opensWindow(earlier)) return result;
    result = earlier;
  }
  return result;
}

function answerWindow(
  host: ActionJournalHost,
  state: BattleState,
  answer: BattleActionJournalWindowAnswer,
): BattleResolutionResult {
  return Match.value(answer).pipe(
    Match.discriminatorsExhaustive("kind")({
      interruptDecision: ({ fill }) => host.decide(state, fill),
      reaction: ({ subject, fills }) => host.react(state, subject, fills),
    }),
  );
}

/**
 * A responder is done and the window waits for the next one. The engine says
 * "resolved" for that; inside the action's call it is a stop like any other.
 */
function stillOpen(
  result: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
): NeedsHoles {
  const frontier = interruptDecisionFrontier(result.state);
  if (frontier === null)
    throw new Error("A journaled window neither closed nor asks a responder.");
  return {
    tag: "needsHoles",
    state: result.state,
    snapshot: result.snapshot,
    frontier,
    checkpointBoundary: { kind: "durableInterruptCheckpoint" },
    actionJournalWindowStaysOpen: true,
  };
}

/** The result a caller sees for {@link stillOpen}. */
export function resultOutsideActionJournal(
  result: BattleResolutionResult,
): BattleResolutionResult {
  return result.tag === "needsHoles" &&
    result.actionJournalWindowStaysOpen === true
    ? { tag: "resolved", state: result.state, snapshot: result.snapshot }
    : result;
}

/**
 * The same battle with the checkpoints it had when the answer was given, so
 * the transaction that opened them finds them again.
 */
function withCheckpointIdentitiesOf(
  state: BattleState,
  answeredIn: BattleState,
): BattleState {
  for (const [index, frame] of state.interruptStack.entries()) {
    const known = answeredIn.interruptStack[index];
    if (
      frame.kind === "interruptCheckpoint" &&
      known?.kind === "interruptCheckpoint"
    )
      copyInterruptCheckpointIdentity(known.frame, frame.frame);
  }
  return state;
}

/** A window's nested call is over: the action goes on in the call that opened it. */
export function closedActionJournalWindow(
  state: BattleState,
  decided: BattleActionJournalWindowDecisions,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  return {
    tag: "resolved",
    state,
    snapshot: snapshotBattle(state),
    closedActionJournalWindow: decided,
  };
}
