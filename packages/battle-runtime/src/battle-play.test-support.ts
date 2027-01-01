/**
 * Plays a battle the way a host does: take an offered act, then answer what the
 * battle asks. The module gives no answer of its own. As long as the driver goes on
 * from the latest play, an open question goes away only when the battle accepts an
 * answer or a cancellation.
 *
 * For a driver or a test whose acts ask only questions: it throws on a Reaction
 * window. `battleTable` returns the window and takes the interrupt decision.
 */
import { findHole } from "./battle-runtime.test-support.ts";
import {
  battlePendingActionCancellationForSession,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import {
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleRuntimeSession,
  type BattleRuntimeTransactionResult,
  type BattleSubject,
} from "./index.ts";

type SettlementInput = Parameters<typeof settleBattleRuntimeTransaction>[0];
type PendingTransaction = SettlementInput["transaction"];

/** What this module and `battleTable` give the battle to settle goes through here. */
export function submitToBattle(
  session: BattleRuntimeSession,
  transaction: PendingTransaction,
  operation: SettlementInput["operation"],
): BattleRuntimeTransactionResult {
  return settleBattleRuntimeTransaction({ session, transaction, operation });
}

/** The battle, and what it waits for. A value: a driver keeps the latest one. */
export type BattlePlay = {
  readonly session: BattleRuntimeSession;
  readonly pending: {
    readonly transaction: PendingTransaction;
    readonly subject: BattleSubject;
    readonly holes: readonly BattleHole[];
  } | null;
};

type BattleAnswer =
  | { readonly tag: "accepted"; readonly play: BattlePlay }
  | {
      readonly tag: "refused";
      /** The battle as the refusal returns it, with the question still open. */
      readonly play: BattlePlay;
      readonly reason: string;
      readonly message: string;
    };

/** The battles in which this module opened a question. */
const askingSessions = new WeakSet<BattleRuntimeSession>();

/** Only for a battle that waits for nothing: `cancelled` drops an open act. */
export function openedPlay(session: BattleRuntimeSession): BattlePlay {
  if (askingSessions.has(session))
    throw new Error(
      "Expected a battle without an open question. Go on from its play, or use cancelled.",
    );
  return settledPlay(session);
}

/** Refuses an act that the battle does not offer now: an invented or a stale one. */
export function begun(
  play: BattlePlay,
  { subject }: AvailableBattleAct,
): BattlePlay {
  if (play.pending !== null)
    throw new Error(
      `Expected no open question before an act, got ${kinds(play.pending.holes)}.`,
    );
  if (!offers(play.session, subject))
    throw new Error(
      `Expected an act that the battle offers, got ${JSON.stringify(subject)}.`,
    );
  return accepted(submitted(play.session, null, subject, []));
}

/** Drops the open act the way a host does, where the battle allows it. */
export function cancelled({ session, pending }: BattlePlay): BattlePlay {
  if (pending === null) throw new Error("Expected an open act to cancel.");
  const cancellation = battlePendingActionCancellationForSession(
    pending.transaction,
    session,
  );
  if (cancellation.kind === "unavailable")
    throw new Error(`Can't cancel the open act: ${cancellation.reason}.`);
  if (!offers(session, pending.subject))
    throw new Error("Expected the battle to offer the cancelled act again.");
  askingSessions.delete(session);
  return settledPlay(session);
}

export function answered(play: BattlePlay, fill: BattleFill): BattlePlay {
  return accepted(tryAnswer(play, fill));
}

/** For a rule that refuses an answer. The caller compares reason and message. */
export function tryAnswer(play: BattlePlay, fill: BattleFill): BattleAnswer {
  if (play.pending === null)
    throw new Error("Expected the battle to ask something.");
  const { transaction, subject } = play.pending;
  const answer = submitted(play.session, transaction, subject, [fill]);
  return answer.tag === "accepted"
    ? answer
    : { ...answer, play: askingPlay(answer.play.session, play.pending) };
}

/** Answers one question at a time until the act settles. */
export function playedThrough(
  play: BattlePlay,
  act: AvailableBattleAct,
  answer: (hole: BattleHole) => BattleFill,
): BattlePlay {
  let current = begun(play, act);
  while (current.pending !== null)
    current = answered(current, answer(onlyHole(current)));
  return current;
}

/** The first open question of the kind, where the battle may ask several. */
export function askedHole<Kind extends BattleHole["kind"]>(
  play: BattlePlay,
  kind: Kind,
): Extract<BattleHole, { readonly kind: Kind }> {
  const holes = play.pending?.holes ?? [];
  if (!holes.some((hole) => hole.kind === kind))
    throw new Error(`Expected the question ${kind}, got ${kinds(holes)}.`);
  return findHole(holes, kind);
}

export function onlyHole({ pending }: BattlePlay): BattleHole {
  const [hole, ...others] = pending?.holes ?? [];
  if (hole === undefined || others.length > 0)
    throw new Error(
      `Expected one question, got ${kinds(pending?.holes ?? [])}.`,
    );
  return hole;
}

/** Undefined when the battle does not offer the command. */
export function commandAct(
  { session }: BattlePlay,
  command: BattleRuntimeCommand,
): AvailableBattleAct | undefined {
  return discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
}

/** The act that starts a turn left pending, with what its start asks. */
export function turnStarting(play: BattlePlay): BattlePlay {
  const start = commandAct(play, "startTurn");
  if (start === undefined) throw new Error("Expected to start the turn.");
  return begun(play, start);
}

/** The acting creature ends its turn. A question at the turn's end stays open. */
export function turnEnded(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn");
  if (act === undefined) throw new Error("Expected to end the turn.");
  return begun(play, act);
}

const settledPlay = (session: BattleRuntimeSession): BattlePlay => ({
  session,
  pending: null,
});

function askingPlay(
  session: BattleRuntimeSession,
  pending: NonNullable<BattlePlay["pending"]>,
): BattlePlay {
  askingSessions.add(session);
  return { session, pending };
}

const offers = (session: BattleRuntimeSession, subject: BattleSubject) =>
  discoverBattleActs(session).some((act) =>
    sameBattleSubject(act.subject, subject),
  );

const kinds = (holes: readonly BattleHole[]) =>
  holes.map(({ kind }) => kind).join(", ") || "none";

function accepted(answer: BattleAnswer): BattlePlay {
  if (answer.tag === "accepted") return answer.play;
  throw new Error(`Refused (${answer.reason}): ${answer.message}`);
}

function submitted(
  session: BattleRuntimeSession,
  transaction: PendingTransaction,
  subject: BattleSubject,
  fills: readonly BattleFill[],
): BattleAnswer {
  const result = submitToBattle(session, transaction, {
    kind: "ordinarySubject",
    subject,
    fills,
  });
  if (result.tag === "settled")
    return { tag: "accepted", play: settledPlay(result.session) };
  if (result.tag === "invalid") {
    const { reason, message, session: refusing } = result.resolution;
    return {
      tag: "refused",
      play: settledPlay(refusing),
      reason,
      message,
    };
  }
  if (result.tag === "defect")
    throw new Error(`Defect: ${JSON.stringify(result.issue)}`);
  const { frontier } = result.resolution.envelope;
  if (frontier.kind !== "holes")
    throw new Error(`Unexpected Reaction window: ${JSON.stringify(frontier)}.`);
  return {
    tag: "accepted",
    play: askingPlay(result.resolution.session, {
      transaction: result.transaction,
      subject,
      holes: frontier.holes,
    }),
  };
}
