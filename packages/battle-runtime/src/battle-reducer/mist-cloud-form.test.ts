import { describe, expect, test } from "vitest";

import {
  battleProcedureExecutionRefForTest,
  characterAttackSubjectForTest,
  readyTriggerDescriptionForTest,
} from "../battle-runtime.test-support.ts";
import {
  gaseousBattle,
  withMistCloudForm,
} from "../gaseous-form.test-support.ts";
import type { BattleState, BattleSubject } from "../index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "../unit-profile-admission-catalog.test-support.ts";
import { zeroAbilityWeaponAttack } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattleWithTargetReadiedRay } from "../unit-profile-admission-spell-battle.test-support.ts";
import { canonicalHeldObjectIdsForActor } from "./compelled-behavior-discovery.ts";
import { mistCloudFormSubjectIssue } from "./mist-cloud-form.ts";

const CANT_ATTACK = "A creature in the form of a misty cloud can't attack.";
const CANT_CAST = "A creature in the form of a misty cloud can't cast spells.";
const CANT_HANDLE =
  "A creature in the form of a misty cloud can't handle or use objects.";

const { state: solid } = gaseousBattle({
  attack: zeroAbilityWeaponAttack("weapon_longsword"),
});
const casterIsMist = withMistCloudForm(solid, spellCasterId);
const targetIsMist = withMistCloudForm(solid, spellTargetId);

const command = { tag: "runtimeCommand", actorId: spellCasterId } as const;
const procedureRef = battleProcedureExecutionRefForTest("subject");

describe("what a misty form keeps its creature from", () => {
  const forbidden: readonly (readonly [string, BattleSubject, string])[] = [
    [
      "an attack",
      characterAttackSubjectForTest(solid, spellCasterId, "Longsword"),
      CANT_ATTACK,
    ],
    [
      "changing its grip on a weapon",
      { ...command, command: "changeWeaponGrip", grip: "two_handed" },
      CANT_HANDLE,
    ],
  ];
  test.each(forbidden)("%s", (_label, subject, message) => {
    expect(mistCloudFormSubjectIssue(casterIsMist, subject)).toBe(message);
    expect(mistCloudFormSubjectIssue(targetIsMist, subject)).toBeNull();
    expect(mistCloudFormSubjectIssue(solid, subject)).toBeNull();
  });

  const allowed: readonly (readonly [string, BattleSubject])[] = [
    ["ending its turn", { ...command, command: "endTurn" }],
    ["ending its Concentration", { ...command, command: "endConcentration" }],
    [
      "letting go of a creature",
      { ...command, command: "releaseGrapple", targetId: spellTargetId },
    ],
    [
      "disengaging",
      { tag: "action", actorId: spellCasterId, action: "disengage" },
    ],
  ];
  test.each(allowed)("not from %s", (_label, subject) => {
    expect(mistCloudFormSubjectIssue(casterIsMist, subject)).toBeNull();
  });
});

describe("a Reaction depends on the form of the creature that takes it", () => {
  test("a triggered spell", () => {
    const subject: BattleSubject = {
      ...command,
      command: "castTriggeredReactionSpell",
      reactorId: spellTargetId,
      procedureRef,
    };
    expect(mistCloudFormSubjectIssue(targetIsMist, subject)).toBe(CANT_CAST);
    expect(mistCloudFormSubjectIssue(casterIsMist, subject)).toBeNull();
  });

  test("a readied action, by what it is", () => {
    const release: BattleSubject = {
      ...command,
      command: "releaseReadiedAction",
      reactorId: spellTargetId,
    };
    const withReadied = (action: "dodge" | "grapple"): BattleState => ({
      ...targetIsMist,
      readiedResponses: new Map([
        [
          spellTargetId,
          {
            trigger: readyTriggerDescriptionForTest("an enemy comes near"),
            response: {
              kind: "action",
              subject: { tag: "action", actorId: spellTargetId, action },
            },
            expiresAt: { kind: "startOfTurn", combatantId: spellTargetId },
          },
        ],
      ]),
    });
    expect(mistCloudFormSubjectIssue(withReadied("grapple"), release)).toBe(
      CANT_ATTACK,
    );
    expect(mistCloudFormSubjectIssue(withReadied("dodge"), release)).toBeNull();
  });

  test("a readied spell that makes an attack isn't released", () => {
    const { state } = spellBattleWithTargetReadiedRay();
    const readied = state.readiedSpells.get(spellTargetId);
    if (readied === undefined) throw new Error("Expected a readied spell.");
    const subject: BattleSubject = {
      ...command,
      command: "releaseReadiedSpell",
      readiedSpellCasterId: spellTargetId,
      procedureRef: readied.procedureRef,
    };
    expect(mistCloudFormSubjectIssue(state, subject)).toBeNull();
    expect(
      mistCloudFormSubjectIssue(
        withMistCloudForm(state, spellTargetId),
        subject,
      ),
    ).toBe(CANT_ATTACK);
  });
});

test("a misty creature has nothing in hand that it could drop", () => {
  expect(canonicalHeldObjectIdsForActor(solid, spellCasterId)).toHaveLength(1);
  expect(canonicalHeldObjectIdsForActor(casterIsMist, spellCasterId)).toEqual(
    [],
  );
});
