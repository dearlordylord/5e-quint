/**
 * Plays a battle the way a host does: take an offered act, then answer what the
 * battle asks. The module gives no answer of its own, so it can neither hide a
 * question nor decide a rule.
 */
import { findHole } from "./battle-runtime.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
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

/** The one place where a test hands the battle something to settle. */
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

export type BattleAnswer =
  | { readonly tag: "accepted"; readonly play: BattlePlay }
  | {
      readonly tag: "refused";
      /** The battle as the refusal returns it, with the question still open. */
      readonly play: BattlePlay;
      readonly reason: string;
      readonly message: string;
    };

export const openedPlay = (session: BattleRuntimeSession): BattlePlay => ({
  session,
  pending: null,
});

/** Takes an offered act, so that a test can't invent a subject. */
export function begun(
  play: BattlePlay,
  { subject }: AvailableBattleAct,
): BattlePlay {
  if (play.pending !== null)
    throw new Error(
      `Expected no open question before an act, got ${kinds(play.pending.holes)}.`,
    );
  return accepted(submitted(play.session, null, subject, []));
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
    : { ...answer, play: { ...play, session: answer.play.session } };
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
  return findHole(play.pending?.holes ?? [], kind);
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
    return { tag: "accepted", play: openedPlay(result.session) };
  if (result.tag === "invalid") {
    const { reason, message, session: refusing } = result.resolution;
    return {
      tag: "refused",
      play: openedPlay(refusing),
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
    play: {
      session: result.resolution.session,
      pending: {
        transaction: result.transaction,
        subject,
        holes: frontier.holes,
      },
    },
  };
}
