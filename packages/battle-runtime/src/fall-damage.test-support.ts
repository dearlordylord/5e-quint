/** A fall the way a table plays it: it is reported, and the landing offered then is resolved. */
import { damageAmount } from "@dnd/shared/types";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  interruptDecisionFill,
  reactionModifierChoice,
} from "./battle-runtime.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  settleCreatureFallsRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  CombatantId,
} from "./index.ts";

type Settlement = ReturnType<typeof settleCreatureFallsRuntimeTransaction>;
type AskingSettlement = Extract<Settlement, { readonly tag: "needsHoles" }>;

/** The table reports the fall of a creature that nobody could slow with a spell. */
export function reportsFall(
  session: BattleRuntimeSession,
  fallingCreatureId: CombatantId,
): Settlement {
  return settleCreatureFallsRuntimeTransaction({
    session,
    transaction: null,
    fallingCreatureId,
    reactionSpellTargetFacts: [],
  });
}

/** The battle after a reported fall that no creature has a Reaction to. */
export function fallen(
  session: BattleRuntimeSession,
  fallingCreatureId: CombatantId,
): BattlePlay {
  return playAfter(reportsFall(session, fallingCreatureId));
}

/** The battle after a reported fall, waiting for the Reactions to it. */
export function fallingInSight(
  session: BattleRuntimeSession,
  fallingCreatureId: CombatantId,
): AskingSettlement {
  const reported = reportsFall(session, fallingCreatureId);
  if (reported.tag !== "needsHoles")
    throw new Error(`Expected a Reaction window, got ${reported.tag}.`);
  return reported;
}

/** The open Reaction window, and the Slow Fall it offers. */
export function slowFallOffered({ resolution }: AskingSettlement) {
  const { frontier } = resolution.envelope;
  if (frontier.kind !== "interruptDecision")
    throw new Error(`Expected a Reaction window, got ${frontier.kind}.`);
  return {
    decisionHole: frontier.decisionHole,
    choice: reactionModifierChoice(
      frontier.choices,
      "monk_slow_fall",
      "fallDamageReduction",
    ),
  };
}

/** The Monk takes the offered Slow Fall, or declines it. */
export function answersFall(
  falling: AskingSettlement,
  answer: "slows" | "declines",
): BattlePlay {
  const { decisionHole, choice } = slowFallOffered(falling);
  const { modifier, responderId } = choice;
  const fill = interruptDecisionFill(
    decisionHole,
    answer === "declines"
      ? { kind: "decline", responderId }
      : {
          kind: "resolve",
          responderId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: modifier.procedureRef,
            modifierKind: "fallDamageReduction",
            fills: [],
          },
        },
  );
  return playAfter(
    settleBattleRuntimeTransaction({
      session: falling.resolution.session,
      transaction: falling.transaction,
      operation: { kind: "interruptDecision", fill },
    }),
  );
}

function playAfter(result: Settlement): BattlePlay {
  if (result.tag !== "settled")
    throw new Error(`Expected the fall to settle, got ${result.tag}.`);
  return openedPlay(result.session);
}

/** The offered landing, waiting for the table to say what the fall deals. */
export function landing(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "resolveFallDamageLanding");
  if (act === undefined) throw new Error("Expected the battle to offer it.");
  return begun(play, act);
}

/** The table's answer: the fall's damage before anything lowers it. */
export function rawFallDamageFill(
  hole: Extract<BattleHole, { readonly kind: "fallDamageLanding" }>,
  amount: number,
): Extract<BattleFill, { readonly kind: "fallDamageLanding" }> {
  const { kind, holeId } = hole;
  return {
    kind,
    holeId,
    value: { kind: "rawFallDamage", amount: damageAmount(amount) },
  };
}

/** The creature lands. The battle may then ask what the damage leads to. */
export function lands(play: BattlePlay, amount: number): BattlePlay {
  const open = landing(play);
  const hole = askedHole(open, "fallDamageLanding");
  return answered(open, rawFallDamageFill(hole, amount));
}

/** The state after a landing that asks nothing further. */
export function landed(play: BattlePlay, amount: number) {
  const { session, pending } = lands(play, amount);
  if (pending !== null) throw new Error("Expected no further question.");
  return session.state;
}
