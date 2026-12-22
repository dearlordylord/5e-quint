// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH970-BLIGHT blight
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-save-or-attack
import { describe, expect, test } from "vitest";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellHoleInvocation,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  resolveBattleSubject,
  snapshotBattle,
} from "./unit-profile-admission.test-support.ts";
import type {
  BattleRuntimeSession,
  CombatantId,
} from "./unit-profile-admission.test-support.ts";

const blightUnitId = "blight";
const plantId = combatantId("unit-profile-blight-plant");

function blightBattle(slotLevel: 4 | 5 = 4): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(blightUnitId)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    casterClassLevels: [{ className: "druid", level: 7 }],
    statBlockTargets: [
      {
        combatantId: plantId,
        statBlock: statBlockWithCreatureType("plant"),
        initiative: 9,
      },
    ],
  });
}

function blightSaveHole(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  slotLevel: 4 | 5 = 4,
) {
  const act = spellAct({ session, spellId: blightUnitId, slotLevel });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    blightUnitId,
    spellCasterId,
    targetId,
  );
  const savingThrow = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill],
    }),
    "savingThrowOutcome",
  );
  return { act, targetFill, savingThrow };
}

describe("Blight", () => {
  test("is admitted as single-target Constitution save damage whose Plant targets fail", () => {
    const session = blightBattle(5);
    const { savingThrow } = blightSaveHole(session, spellTargetId, 5);

    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotLevel: 5 },
        ability: "con",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 9, dieSize: 8 },
          damageType: "necrotic",
        },
        successDamage: "half",
        rangeFeet: 30,
        saveRollModeRule: {
          kind: "creatureType",
          creatureType: "plant",
          mode: "automaticFailure",
        },
      }),
    );
    // The hole names every Plant in the battle, as it does every target
    // whose conditions fail a save; the chosen target isn't one.
    expect(savingThrow).toMatchObject({
      ability: "con",
      targetAutomaticFailures: [{ targetId: plantId, creatureType: "plant" }],
    });
  });

  test("makes a Plant target fail its save without rolling", () => {
    const session = blightBattle();
    const { act, targetFill, savingThrow } = blightSaveHole(session, plantId);

    expect(savingThrow).toMatchObject({
      targetAutomaticFailures: [{ targetId: plantId, creatureType: "plant" }],
      targetRollModes: [],
    });
    const checkpoint = snapshotBattle(session.state);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          targetFill,
          savingThrowOutcomeFill(savingThrow, [
            { targetId: plantId, succeeded: true, withoutRoll: true as const },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: `${plantId} automatically fails this saving throw; its outcome is a failure without a roll.`,
      snapshot: checkpoint,
    });

    const failedSave = savingThrowOutcomeFill(savingThrow, [
      { targetId: plantId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, failedSave],
      }),
      "rolledDice",
    );
    const initialHp = Number(requireCombatant(session.state, plantId).hp);
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        failedSave,
        damageRollFillWithGroups(damageRoll, [[1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    });
    expect(resolved.tag).toBe("resolved");
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Blight to resolve against the Plant.");
    }
    expect(Number(requireCombatant(resolved.state, plantId).hp)).toBe(
      Math.max(0, initialHp - 8),
    );
  });

  test("halves the damage of a creature that isn't a Plant and succeeds", () => {
    const session = blightBattle();
    const { act, targetFill, savingThrow } = blightSaveHole(
      session,
      spellTargetId,
    );
    const savedFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: true, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, savedFill],
      }),
      "rolledDice",
    );
    const initialHp = Number(requireCombatant(session.state, spellTargetId).hp);
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savedFill,
        damageRollFillWithGroups(damageRoll, [[1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    });
    expect(resolved.tag).toBe("resolved");
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Blight to resolve against the target.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(
      Math.max(0, initialHp - 4),
    );
  });
});
