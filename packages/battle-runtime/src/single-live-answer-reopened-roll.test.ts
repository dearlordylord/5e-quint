import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  ANSWER_AHEAD_OF_ROLL_MESSAGE,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleId,
  characterSeed,
  damageRollFill,
  fighterAttackSubject,
  goblinId,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
} from "./battle-runtime.test-support.ts";
import {
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleFill,
  type BattleHole,
} from "./battle-state-execution.ts";
import type { BattleRuntimeSession, BattleSubject } from "./index.ts";

const inspiredId = combatantId("inspired-ally");

function pending(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected a question, got ${result.tag}.`);
  return result;
}
type Pending = ReturnType<typeof pending>;

function holesOf({
  resolution,
}: Pick<Pending, "resolution">): readonly BattleHole[] {
  const { frontier } = resolution.envelope;
  if (frontier.kind !== "holes") throw new Error("Expected a question.");
  return frontier.holes;
}

function questionOf<Kind extends BattleHole["kind"]>(
  open: Pick<Pending, "resolution">,
  kind: Kind,
) {
  const hole = holesOf(open).find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) throw new Error(`Expected a ${kind} question.`);
  return hole;
}

const select = (session: BattleRuntimeSession, subject: BattleSubject) =>
  pending(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, answer: null },
    }),
  );

const sender =
  (subject: BattleSubject) =>
  (open: Pick<Pending, "resolution" | "transaction">, answer: BattleFill) =>
    settleBattleRuntimeTransaction({
      session: open.resolution.session,
      transaction: open.transaction,
      operation: { kind: "ordinarySubject", subject, answer },
    });

const AHEAD_OF_ROLL = {
  tag: "invalid",
  resolution: { message: ANSWER_AHEAD_OF_ROLL_MESSAGE },
};

const KEEPS_ROLL = {
  kind: "decline",
  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
} as const;

describe("an answer after a roll that is asked again", () => {
  // .references/srd-5.2.1/rules-glossary.md, "Heroic Inspiration": "you can
  // expend it to reroll any die immediately after rolling it".
  test("refuses one damage answer while the accepted attack roll is asked again", () => {
    const session = startBattleSessionRight({
      battleId: battleId("damage-ahead-of-roll"),
      combatants: [
        characterSeed({
          initiative: 20,
          heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(session.state);
    const send = sender(subject);
    const selected = select(session, subject);
    const aimed = pending(
      send(
        selected,
        targetFill(questionOf(selected, "targetChoice"), goblinId),
      ),
    );
    const roll = questionOf(aimed, "attackRoll");
    const kept = (
      rolled: Extract<BattleFill, { kind: "attackRoll" }>,
    ): BattleFill => ({
      ...rolled,
      value: { ...rolled.value, d20TestRerolls: [KEEPS_ROLL] },
    });
    const hit = pending(
      send(aimed, kept(attackRollFill(roll, { total: 25, naturalD20: 15 }))),
    );
    const damage = damageRollFill(questionOf(hit, "rolledDice"), 3);
    const miss = attackRollFill(roll, { total: 3, naturalD20: 2 });

    const askedAgain = pending(send(aimed, miss));
    expect(questionOf(askedAgain, "attackRoll")).toHaveProperty(
      "heroicInspirationRerolls",
    );
    expect(send(askedAgain, damage)).toMatchObject(AHEAD_OF_ROLL);

    expect(send(askedAgain, kept(miss)).tag).toBe("settled");
  });
});
