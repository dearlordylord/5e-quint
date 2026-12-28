import { describe, expect, test } from "vitest";

import {
  attackExecutionSelectionForSubjectForTest,
  battleProcedureExecutionRefForTest,
  characterAttackSubjectForTest,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import type { BattleState, BattleSubject, CombatantId } from "../index.ts";
import {
  sphereAllyId as allyId,
  sphereBattle,
  withEnclosingBarrier,
} from "../resilient-sphere.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "../unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  zeroAbilityWeaponAttack,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  enclosingBarrierFillIssue,
  enclosingBarrierSubjectIssue,
} from "./enclosing-barrier-acts.ts";
import {
  spellCastInterruptionReactionCapableReactors,
  spellCastReactionFactsHole,
} from "./spell-cast-interruption-reaction-discovery.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";

const { state: open } = sphereBattle({
  targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
});
const longsword = attackExecutionSelectionForSubjectForTest(
  characterAttackSubjectForTest(open, spellTargetId, "Longsword"),
);
const casterEnclosed = withEnclosingBarrier(open, spellCasterId);
const targetEnclosed = withEnclosingBarrier(open, spellTargetId);
const allyEnclosed = withEnclosingBarrier(open, allyId);

const command = { tag: "runtimeCommand", actorId: spellCasterId } as const;
const procedureRef = battleProcedureExecutionRefForTest("subject");

describe("which acts a barrier stops", () => {
  const stops = (state: BattleState, subject: BattleSubject) =>
    enclosingBarrierSubjectIssue(state, subject) !== null;

  test("a Reaction between its taker and its target, whoever's turn it is", () => {
    const subject: BattleSubject = {
      ...command,
      command: "retaliationAttack",
      reactorId: spellTargetId,
      targetId: allyId,
      ...longsword,
    };
    expect(stops(open, subject)).toBe(false);
    expect(stops(casterEnclosed, subject)).toBe(false);
    expect(stops(targetEnclosed, subject)).toBe(true);
    expect(stops(allyEnclosed, subject)).toBe(true);
  });

  test("not the acts a creature does by itself, or on its own turn", () => {
    const subjects: readonly BattleSubject[] = [
      { ...command, command: "endTurn" },
      { ...command, command: "endConcentration" },
      { ...command, command: "dropProne" },
      { tag: "action", actorId: spellCasterId, action: "dodge" },
      // Letting go of a creature needs no way to it.
      { ...command, command: "releaseGrapple", targetId: spellTargetId },
    ];
    for (const subject of subjects)
      expect(stops(casterEnclosed, subject)).toBe(false);
  });
});

describe("which creatures the fills may name", () => {
  const issue = (
    state: BattleState,
    subject: BattleSubject,
    value: CombatantId,
  ) =>
    enclosingBarrierFillIssue({
      state,
      subject,
      fills: [{ kind: "targetChoice", holeId: ATTACK_TARGET_HOLE_ID, value }],
    });
  const cast: BattleSubject = {
    tag: "actionSpell",
    actorId: spellCasterId,
    procedureRef,
    mode: { tag: "cast" },
  };

  test("those on the actor's side of every barrier", () => {
    expect(issue(targetEnclosed, cast, allyId)).toBeNull();
    expect(issue(targetEnclosed, cast, spellTargetId)).not.toBeNull();
    expect(issue(casterEnclosed, cast, allyId)).not.toBeNull();
    expect(issue(casterEnclosed, cast, spellCasterId)).toBeNull();
  });

  test("at the end of an enclosed creature's turn, any that isn't enclosed", () => {
    const endTurn: BattleSubject = { ...command, command: "endTurn" };
    expect(issue(casterEnclosed, endTurn, allyId)).toBeNull();
    expect(issue(targetEnclosed, endTurn, spellTargetId)).not.toBeNull();
  });
});

test("a barrier around either caster keeps Counterspell from the other", () => {
  const { state } = sphereBattle({
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord("counterspell")],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    }),
  });
  const [invocation] = supportedSpellActs(
    state,
    requireCombatant(state, spellCasterId),
  );
  if (invocation === undefined) throw new Error("Expected the caster's spell.");
  const canBeInterrupted = (battle: BattleState) =>
    spellCastReactionFactsHole({
      state: battle,
      casterId: spellCasterId,
      invocation,
      reactors: spellCastInterruptionReactionCapableReactors(battle),
    }) !== null;
  expect(canBeInterrupted(state)).toBe(true);
  expect(canBeInterrupted(withEnclosingBarrier(state, allyId))).toBe(true);
  expect(canBeInterrupted(withEnclosingBarrier(state, spellTargetId))).toBe(
    false,
  );
  expect(canBeInterrupted(withEnclosingBarrier(state, spellCasterId))).toBe(
    false,
  );
});
