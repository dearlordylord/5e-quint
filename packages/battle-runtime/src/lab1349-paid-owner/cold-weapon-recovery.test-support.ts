import assert from "node:assert/strict";
import { Result } from "effect";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeContinuation,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import {
  damageRollFillWithGroups,
  findHole,
  interruptDecisionFill,
} from "../battle-runtime.test-support.ts";
import {
  A,
  B,
  battleOf,
  huntTable,
  longsword,
  person,
  spells,
} from "../hunt-reactions-table.test-support.ts";
import { readiedWeaponDeployment } from "./readied-weapon-deployment.ts";

type Pending = Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>;
function pending(result: BattleRuntimeTransactionResult): Pending {
  assert.equal(result.tag, "needsHoles");
  assert(result.tag === "needsHoles");
  return result;
}

export function produceColdWeapon(): BattleRuntimeContinuation {
  let latest: BattleRuntimeTransactionResult | undefined;
  const initial = battleOf(
    false,
    person(A, 40, 30, longsword),
    person(B, 30, 30, spells(["shield"], 1)),
  );
  const table = huntTable(initial.session(), false, false, {
    settle: (input) => {
      latest = settleBattleRuntimeTransaction({
        ...input,
        interruptProcedureDeployment: readiedWeaponDeployment,
      });
      return latest;
    },
    reopen: () => {
      throw new Error("The producer does not reopen.");
    },
  });
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", { targetId: B });
  table.roll(14, 9);
  assert(latest !== undefined);
  const current = pending(latest);
  assert.equal(current.frontier.kind, "interruptDecision");
  return Result.getOrThrow(
    retainBattleRuntimeContinuation(
      current.resolution.session,
      current.transaction,
    ),
  );
}

export function consumeColdWeapon(
  saved: BattleRuntimeContinuation,
  shield: boolean,
): void {
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      saved,
      undefined,
      readiedWeaponDeployment.dependencies,
    ),
  );
  assert(restored.transaction !== null);
  const envelope = battlePendingTransactionEnvelopeForSession(
    restored.transaction,
    restored.session,
  );
  assert(envelope.tag === "valid");
  const frontier = envelope.envelope.frontier;
  assert(frontier.kind === "interruptDecision");
  assert.equal(frontier.decisionHole.trigger, "attackHit");
  // The wrong actor is refused on the actual restored pair before a legal answer.
  const wrong = settleBattleRuntimeTransaction({
    ...restored,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(frontier.decisionHole, {
        kind: "decline",
        responderId: A,
      }),
    },
  });
  assert.equal(wrong.tag, "invalid");
  const choice = frontier.choices.find(
    (candidate) =>
      candidate.kind !== "reactionModifier" &&
      candidate.subject.command === "castTriggeredReactionSpell",
  );
  assert(choice !== undefined && choice.kind !== "reactionModifier");
  assert.equal(choice.subject.command, "castTriggeredReactionSpell");
  assert(choice.subject.command === "castTriggeredReactionSpell");
  let result = settleBattleRuntimeTransaction({
    ...restored,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        frontier.decisionHole,
        shield
          ? {
              kind: "resolve",
              responderId: B,
              choice: {
                kind: "castTriggeredReactionSpell",
                procedureRef: choice.subject.procedureRef,
                fills: [],
              },
            }
          : { kind: "decline", responderId: B },
      ),
    },
  });
  if (!shield) {
    const current = pending(result);
    const question = current.resolution.envelope.frontier;
    assert(question.kind === "holes");
    result = settleBattleRuntimeTransaction({
      session: current.resolution.session,
      transaction: current.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: question.replaySubject,
        fills: [
          damageRollFillWithGroups(findHole(question.holes, "rolledDice"), [
            [4],
          ]),
        ],
      },
    });
  }
  assert(result.tag === "settled");
  const defender = result.session.state.combatants.get(B);
  assert(defender !== undefined && defender.origin.kind === "character");
  assert.equal(defender.hp, shield ? 30 : 23);
  assert.equal(
    (defender.origin.spellcasting?.spellSlots ?? []).reduce(
      (sum, slot) => sum + slot.expended,
      0,
    ),
    shield ? 1 : 0,
  );
  assert.equal(defender.reactionAvailable, !shield);
  assert.equal(result.session.state.readiedResponses.has(A), false);
  const ended = settleBattleRuntimeTransaction({
    session: result.session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", actorId: B, command: "endTurn" },
      fills: [],
    },
  });
  assert.equal(ended.tag, "settled");
}
