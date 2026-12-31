// What a refused message leaves open at a hit (#1805). The Fighter uses Brutal
// Strike, the target casts Shield, and the attack still hits. One message then has
// the right order of the things at the hit, and a Concentration save that nothing
// asks for. The refusal keeps the order, so it must show the question after it.
import { DieRollResult } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { submitToBattle } from "./battle-play.test-support.ts";
import {
  attackRollFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  fighterAttackSubject,
  findHole,
  goblinId,
  interruptDecisionFill,
  recklessAttackFeature,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeTransactionResult,
  BattleState,
} from "./index.ts";
import { castReactionSpell } from "./spell-cast-reactions.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Open = Exclude<BattleRuntimeTransactionResult, { tag: "settled" }>;
type Operation = Parameters<typeof submitToBattle>[2];

function openHoles(result: Open): readonly BattleHole[] {
  const { frontier } = result.resolution.envelope;
  if (frontier.kind !== "holes")
    throw new Error(`Expected questions, got ${frontier.kind}.`);
  return frontier.holes;
}

function expectOpen(
  result: BattleRuntimeTransactionResult,
  tag: "needsHoles" | "invalid",
) {
  if (result.tag !== tag)
    throw new Error(`Expected ${tag}, got ${result.tag}.`);
  return result;
}

const targetOf = (state: BattleState) => {
  const target = state.combatants.get(goblinId);
  if (target?.origin.kind !== "character")
    throw new Error("Expected the target.");
  return {
    hp: Number(target.hp),
    slotsExpended: target.origin.spellcasting?.spellSlots.map(
      ({ expended }) => expended,
    ),
  };
};

/** The attack up to the order of the things at its hit, Shield already cast. */
function hitThroughShield() {
  const session = startBattleSessionRight({
    battleId: battleId("refused-answer-after-hit-order"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "barbarian", level: 9 }],
        unitFeatures: [recklessAttackFeature()],
        characterUnitRefs: [
          supportedBattleUnitRef(
            unitLibrary.requireUnit("barbarian_brutal_strike"),
          ),
        ],
      }),
      characterSeed({
        combatantId: goblinId,
        displayName: "Target",
        initiative: 10,
        currentHp: 30,
        maxHp: 30,
        attack: null,
        classLevels: [{ className: "wizard", level: 3 }],
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("shield")],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
    ],
  });
  const subject = fighterAttackSubject(session.state);
  const submit = (from: Open | null, operation: Operation) =>
    submitToBattle(
      from?.resolution.session ?? session,
      from === null || from.tag === "defect" ? null : from.transaction,
      operation,
    );
  const send = (from: Open | null, ...fills: readonly BattleFill[]) =>
    submit(from, { kind: "ordinarySubject", subject, fills });
  const answered = (from: Open | null, ...fills: readonly BattleFill[]) =>
    expectOpen(send(from, ...fills), "needsHoles");

  const begun = answered(null);
  const aimed = answered(
    begun,
    targetFill(findHole(openHoles(begun), "targetChoice"), goblinId),
  );
  const decided = answered(
    aimed,
    unitFeatureDecisionFill(
      findHole(openHoles(aimed), "unitFeatureDecision"),
      "use",
    ),
  );
  const roll = findHole(openHoles(decided), "attackRoll");
  const reckless = roll.ongoingFeatureActivations?.[0]?.procedureRef;
  if (reckless === undefined) throw new Error("Expected Reckless Attack.");
  // 15 hits Armor Class 10, and 15 with Shield.
  const window = answered(
    decided,
    attackRollFill(roll, {
      total: 15,
      naturalD20: 10,
      activatedOngoingFeatureProcedureRef: reckless,
    }),
  );
  const { frontier } = window.resolution.envelope;
  if (frontier.kind !== "interruptDecision")
    throw new Error("Expected Shield's window.");
  const hit = expectOpen(
    submit(window, {
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        frontier.decisionHole,
        castReactionSpell(goblinId, window.resolution.session.state),
      ),
    }),
    "needsHoles",
  );
  const orderHole = findHole(openHoles(hit), "simultaneousEffectOrder");
  const unasked: BattleFill = {
    kind: "concentrationSavingThrow",
    holeId: orderHole.holeId,
    value: {
      succeeded: true,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(10) },
    },
  };
  return {
    before: targetOf(session.state),
    hit,
    order: simultaneousEffectOrderFill(orderHole, [
      "Brutal Strike",
      "The attack's damage",
    ]),
    unasked,
    send,
    answered,
  };
}

test.each([
  { messages: "one message", split: false },
  { messages: "two messages", split: true },
])(
  "the order and an unasked save in $messages: the refusal asks for Brutal Strike's choice, and the attack ends",
  ({ split }) => {
    const { before, hit, order, unasked, send, answered } = hitThroughShield();
    const refusal = expectOpen(
      split ? send(answered(hit, order), unasked) : send(hit, order, unasked),
      "invalid",
    );
    expect(refusal.resolution).toMatchObject({ reason: "invalidFill" });
    // The response itself, before any other answer.
    expect(openHoles(refusal)).toMatchObject([
      { kind: "triggeredUseDecision", label: "Brutal Strike" },
    ]);

    const damaged = answered(
      refusal,
      triggeredUseDecisionFill(
        findHole(openHoles(refusal), "triggeredUseDecision"),
        "decline",
      ),
    );
    const settled = send(
      damaged,
      damageRollFillWithGroups(findHole(openHoles(damaged), "rolledDice"), [
        [1],
        [1],
      ]),
    );
    if (settled.tag !== "settled")
      throw new Error(`Expected the attack to end, got ${settled.tag}.`);
    const after = targetOf(settled.session.state);
    expect(before.slotsExpended).toEqual([0]);
    expect(after.slotsExpended).toEqual([1]);
    // 1 on the weapon's die, 1 on Brutal Strike's, and 3 for Strength.
    expect(before.hp - after.hp).toBe(5);
  },
);
