/**
 * A table for hunting counterexamples: it plays one act through the host
 * transaction, records every question in order, and can save and restore the
 * battle at each pause.
 */
import { discoverBattleActs } from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  interruptDecisionFill,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { Result } from "effect";

export type Ask<Kind extends BattleHole["kind"] = BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;

/** What the players say to each kind of question. `nth` counts from 0. */
export type Answers = {
  readonly [Kind in BattleHole["kind"]]?: (
    hole: Ask<Kind>,
    nth: number,
    state: BattleState,
  ) => BattleFill;
};

type Frontier = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
type Window = Extract<Frontier, { readonly kind: "interruptDecision" }>;

export type Played = {
  readonly session: BattleRuntimeSession;
  readonly asked: readonly BattleHole[];
  /** The kinds of the questions, with a Reaction window as `window:trigger`. */
  readonly log: readonly string[];
};

export const roll = (natural: number, bonus = 5) => ({
  total: natural + bonus,
  naturalD20: natural,
});

/** An attack roll in the mode that the question names, on two equal dice. */
export const attack = (hole: BattleHole, natural: number, bonus = 5) =>
  attackRollFill(hole, {
    ...roll(natural, bonus),
    ...(hole.kind !== "attackRoll" || hole.rollMode === undefined
      ? {}
      : { rollMode: hole.rollMode }),
  });

export const dice = (hole: BattleHole, ...groups: readonly number[][]) => {
  if (hole.kind !== "rolledDice") throw new Error("Expected damage dice.");
  return damageRollFillWithGroups(hole, groups);
};

export const keeps = (hole: BattleHole) =>
  concentrationSavingThrowFill(hole, true);
export const loses = (hole: BattleHole) =>
  concentrationSavingThrowFill(hole, false);
export const deathSave = deathSavingThrowFill;
export const saves = savingThrowOutcomeFill;

const restored = (
  session: BattleRuntimeSession,
  transaction: Parameters<typeof retainBattleRuntimeContinuation>[1],
) =>
  Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        ),
      ),
    ),
  );

/** Plays `subject` until it settles. `restore` saves and restores each pause. */
export function play(
  initial: BattleRuntimeSession,
  subject: BattleSubject,
  answers: Answers,
  options: {
    readonly restore?: boolean;
    /** Fills that come with the act, such as who can react to the casting. */
    readonly opening?: readonly BattleFill[];
    readonly onWindow?: (
      window: Window,
      state: BattleState,
    ) => Parameters<typeof interruptDecisionFill>[1] | undefined;
  } = {},
): Played {
  const asked: BattleHole[] = [];
  const log: string[] = [];
  const counts = new Map<string, number>();
  let session = initial;
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  let operation: BattleRuntimeTransactionOperation = {
    kind: "ordinarySubject",
    subject,
    fills: options.opening ?? [],
  };
  for (let step = 0; step < 80; step += 1) {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag === "settled")
      return { session: result.session, asked, log };
    if (result.tag !== "needsHoles")
      throw new Error(
        `${result.tag} after ${log.join(" > ")}: ${JSON.stringify(
          result.tag === "invalid"
            ? [result.resolution.reason, result.resolution.message]
            : result,
        ).slice(0, 1500)}\nanswer: ${JSON.stringify(operation).slice(0, 1500)}`,
      );
    session = result.resolution.session;
    transaction = result.transaction;
    if (options.restore === true)
      ({ session, transaction } = restored(session, transaction));
    const { frontier } = result.resolution.envelope;
    if (frontier.kind === "interruptDecision") {
      log.push(`window:${frontier.trigger}`);
      const decision = options.onWindow?.(frontier, session.state) ?? {
        kind: "decline" as const,
        responderId: frontier.decisionHole.eligibleResponders[0]!,
      };
      operation = {
        kind: "interruptDecision",
        fill: interruptDecisionFill(frontier.decisionHole, decision),
      };
      continue;
    }
    if (frontier.kind !== "holes")
      throw new Error(`Unexpected frontier ${JSON.stringify(frontier)}`);
    const hole = frontier.holes[0];
    const nth = counts.get(hole.kind) ?? 0;
    counts.set(hole.kind, nth + 1);
    asked.push(hole);
    log.push(hole.kind);
    const answer = answers[hole.kind] as
      | ((hole: BattleHole, nth: number, state: BattleState) => BattleFill)
      | undefined;
    if (answer === undefined)
      throw new Error(
        `No answer after ${log.join(" > ")}: ${JSON.stringify(hole).slice(0, 2500)}`,
      );
    operation = {
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills: [answer(hole, nth, session.state)],
    };
  }
  throw new Error(`The questions don't end: ${log.join(" > ")}`);
}

export function endTurnSubject(session: BattleRuntimeSession): BattleSubject {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected End Turn to be offered.");
  return act.subject;
}

export const endTurn = (
  session: BattleRuntimeSession,
  answers: Answers = {},
  options?: Parameters<typeof play>[3],
) => play(session, endTurnSubject(session), answers, options);

export const askedOf = <Kind extends BattleHole["kind"]>(
  { asked }: Played,
  kind: Kind,
) => asked.filter((hole): hole is Ask<Kind> => hole.kind === kind);

export const hp = (session: BattleRuntimeSession, id: CombatantId) =>
  Number(requireCombatant(session.state, id).hp);
export const tempHp = (session: BattleRuntimeSession, id: CombatantId) =>
  Number(requireCombatant(session.state, id).tempHp);
export const concentrates = (session: BattleRuntimeSession, id: CombatantId) =>
  requireCombatant(session.state, id).concentration !== null;
export const effectKinds = (session: BattleRuntimeSession, id: CombatantId) =>
  requireCombatant(session.state, id).activeEffects.map(({ kind }) => kind);
