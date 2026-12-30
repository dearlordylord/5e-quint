import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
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
  admittedWeaponMasteryUnitRef,
  attackTargetFill,
  testLibraryWeaponAttack,
  triggeredUseDecisionFill,
  findHole,
  interruptDecisionFill,
} from "../battle-runtime.test-support.ts";
import {
  A,
  B,
  battleOf,
  damageFacts,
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

export function rebukeAfterReadiedClub(
  saved: boolean,
  execution?: Parameters<typeof huntTable>[3],
) {
  const initial = battleOf(
    false,
    person(A, 40, 30, {
      attack: testLibraryWeaponAttack("weapon_club"),
      characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
      weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
    }),
    person(B, 30, 30, spells(["hellish_rebuke"])),
  );
  const table = huntTable(initial.session(), saved, false, execution);
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", { targetId: B, askTargetFacts: true });
  const target = table.hole("targetChoice");
  assert(damageFacts(target).length > 0);
  table.answer(
    attackTargetFill(
      target,
      A,
      B,
      undefined,
      damageFacts(target),
      movementFeet(5),
    ),
  );
  table.roll(14, 9);
  table.damage([2]);
  assert.equal(table.window().decisionHole.trigger, "afterDamage");
  assert.equal(table.hp(B), 25);
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  assert.equal(table.asks(), "rolledDice");
  return table;
}

export function produceColdSlow(): BattleRuntimeContinuation {
  let latest: BattleRuntimeTransactionResult | undefined;
  const table = rebukeAfterReadiedClub(false, {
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
  table.damage([5, 6]);
  assert.equal(table.asks(), "triggeredUseDecision");
  assert(latest !== undefined);
  const current = pending(latest);
  return Result.getOrThrow(
    retainBattleRuntimeContinuation(
      current.resolution.session,
      current.transaction,
    ),
  );
}

export function consumeColdSlow(
  saved: BattleRuntimeContinuation,
  use: boolean,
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
  assert(frontier.kind === "holes");
  const slow = findHole(frontier.holes, "triggeredUseDecision");
  const operation = {
    kind: "ordinarySubject" as const,
    subject: frontier.replaySubject,
    fills: [triggeredUseDecisionFill(slow, use ? "use" : "decline")],
  };
  const input = { ...restored, operation };
  const result = settleBattleRuntimeTransaction(input);
  assert(result.tag === "settled");
  const attacker = result.session.state.combatants.get(A);
  const defender = result.session.state.combatants.get(B);
  assert(
    attacker !== undefined &&
      defender !== undefined &&
      defender.origin.kind === "character",
  );
  assert.equal(attacker.hp, 19);
  assert.equal(defender.hp, 25);
  assert.equal(
    (defender.origin.spellcasting?.spellSlots ?? []).reduce(
      (n, slot) => n + slot.expended,
      0,
    ),
    1,
  );
  assert.equal(
    defender.activeEffects.filter(
      (effect) =>
        effect.kind === "speedModifier" && effect.sourceCombatantId === A,
    ).length,
    use ? 1 : 0,
  );
  assert.equal(result.session.state.readiedResponses.has(A), false);
  const again = settleBattleRuntimeTransaction(input);
  assert(again.tag === "defect");
  assert.equal(again.issue.tag, "foreignTransaction");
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
