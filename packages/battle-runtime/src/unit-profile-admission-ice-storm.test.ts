// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH970-ICE-STORM ice_storm
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-save-or-attack
import { describe, expect, test } from "vitest";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellHoleInvocation,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  type ActivationPhase,
  combatantId,
  inspectRegisteredSpellMechanicsForTest,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const iceStormUnitId = "ice_storm";
const secondTargetId = combatantId("unit-profile-ice-storm-target-2");

function iceStormBattle(slotLevel: 4 | 5) {
  return spellBattle({
    preparedSpells: [spellRecord(iceStormUnitId)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    targetHp: 60,
    targetMaxHp: 60,
    extraTargetIds: [secondTargetId],
    extraTargetHp: 60,
    extraTargetMaxHp: 60,
  });
}

describe("Ice Storm", () => {
  test("is admitted as Cylinder Dexterity save damage that leaves the ground Difficult Terrain", () => {
    const session = iceStormBattle(5);
    const act = spellAct({ session, spellId: iceStormUnitId, slotLevel: 5 });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(savingThrow).toMatchObject({
      ability: "dex",
      dc: { kind: "caster_spell_save_dc" },
    });
    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 5 },
        ability: "dex",
        targeting: {
          kind: "pointOriginCylinder",
          radiusFeet: 20,
          heightFeet: 40,
        },
        damage: { expr: { dice: 3, dieSize: 10 }, damageType: "bludgeoning" },
        additionalDamageComponents: [
          { expr: { dice: 4, dieSize: 6 }, damageType: "cold" },
        ],
        successDamage: "half",
        rangeFeet: 300,
        postSaveAreaEffect: {
          kind: "areaDifficultTerrain",
          until: "endOfCasterNextTurn",
        },
      }),
    );
  });

  test("deals full Bludgeoning and Cold damage on a failed save and half on a success", () => {
    const session = iceStormBattle(4);
    const act = spellAct({ session, spellId: iceStormUnitId, slotLevel: 4 });
    const saveFill = savingThrowOutcomeFill(
      requireHole(act.initialHoles, "savingThrowOutcome"),
      [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
        { targetId: secondTargetId, succeeded: true, withoutRoll: true },
      ],
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [
          [5, 5],
          [3, 3, 3, 3],
        ]),
      ],
    });

    if (resolved.tag !== "resolved") {
      throw new Error(
        `Expected Ice Storm to resolve: ${JSON.stringify(resolved)}`,
      );
    }
    // 10 Bludgeoning + 12 Cold; halved per component on a success: 5 + 6.
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(38);
    expect(Number(requireCombatant(resolved.state, secondTargetId).hp)).toBe(
      49,
    );
  });

  test("admits the Difficult Terrain phase only on the save's own area, alone", () => {
    const iceStorm = spellRecord(iceStormUnitId);
    if (iceStorm.mechanics.family !== "activation") {
      throw new Error("Expected Ice Storm activation fixture.");
    }
    const [savePhase, terrainPhase] = iceStorm.mechanics.phases;
    if (
      savePhase === undefined ||
      terrainPhase?.kind !== "direct" ||
      terrainPhase.attachment.kind !== "hole"
    ) {
      throw new Error("Expected Ice Storm save and terrain phases.");
    }
    const terrainEffect = { kind: "area_is_difficult_terrain" } as const;
    const withTerrainPhase = (phase: ActivationPhase) => ({
      ...iceStorm,
      mechanics: { ...iceStorm.mechanics, phases: [savePhase, phase] as const },
    });

    expect(
      inspectRegisteredSpellMechanicsForTest(withTerrainPhase(terrainPhase))
        .tag,
    ).toBe("admitted");
    expect(
      inspectRegisteredSpellMechanicsForTest(
        withTerrainPhase({
          kind: "direct",
          attachment: terrainPhase.attachment,
          effects: [terrainEffect, terrainEffect],
        }),
      ).tag,
    ).toBe("rejected");
    expect(
      inspectRegisteredSpellMechanicsForTest(
        withTerrainPhase({
          kind: "direct",
          attachment: { ...terrainPhase.attachment, holeId: "other_area" },
          effects: [terrainEffect],
        }),
      ).tag,
    ).toBe("rejected");
  });
});
