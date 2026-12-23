// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH970-BLIGHT blight
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-save-or-attack
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { CAREFUL_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic-support.ts";
import {
  spellCasterId,
  spellTargetId,
  unitLibrary,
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
  Hp,
  resolveBattleSubject,
  snapshotBattle,
} from "./unit-profile-admission.test-support.ts";
import type {
  ActionSpellAct,
  BattleRuntimeSession,
  CombatantId,
} from "./unit-profile-admission.test-support.ts";

const blightUnitId = "blight";
const plantId = combatantId("unit-profile-blight-plant");

type BlightCaster = Pick<
  Parameters<typeof spellBattle>[0],
  "casterClassLevels" | "casterResources" | "casterMetamagic"
>;

function blightBattle(
  slotLevel: 4 | 5 = 4,
  caster: BlightCaster = {
    casterClassLevels: [{ className: "druid", level: 7 }],
  },
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(blightUnitId)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    ...caster,
    targetHp: 60,
    targetMaxHp: 60,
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
  act: ActionSpellAct = spellAct({ session, spellId: blightUnitId }),
) {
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
    const { savingThrow } = blightSaveHole(session, spellTargetId);

    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 5 },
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
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        failedSave,
        damageRollFillWithGroups(damageRoll, [[1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Blight to resolve against the Plant.");
    }
    // The test Plant has the Goblin Warrior's 10 Hit Points.
    expect(requireCombatant(resolved.state, plantId).hp).toBe(Hp(2));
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
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savedFill,
        damageRollFillWithGroups(damageRoll, [[1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Blight to resolve against the target.");
    }
    expect(requireCombatant(resolved.state, spellTargetId).hp).toBe(Hp(56));
  });

  test("lets Careful Spell make a protected Plant succeed", () => {
    const session = blightBattle(4, {
      casterClassLevels: [{ className: "sorcerer", level: 7 }],
      casterResources: [
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(7),
        },
      ],
      casterMetamagic: {
        sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
        spellUseLimit: "one_per_spell_unless_option_allows_stacking",
        knownOptions: [
          {
            effectKind: CAREFUL_METAMAGIC_EFFECT_KIND,
            stackingMode: "one_per_spell",
            sorceryPointCost: resourceCount(1),
          },
        ],
      },
    });
    const carefulAct = discoverBattleActs(session).find(
      (candidate): candidate is ActionSpellAct =>
        candidate.subject.tag === "actionSpell" &&
        candidate.subject.metamagic?.some(
          ({ effectKind }) => effectKind === CAREFUL_METAMAGIC_EFFECT_KIND,
        ) === true,
    );
    if (carefulAct === undefined) {
      throw new Error("Expected a Careful Blight act.");
    }
    const { act, targetFill, savingThrow } = blightSaveHole(
      session,
      plantId,
      carefulAct,
    );
    expect(savingThrow).toMatchObject({ targetAutomaticFailures: [] });

    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(savingThrow, [
          { targetId: plantId, succeeded: true, withoutRoll: true as const },
        ]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error(
        `Expected Careful Blight to resolve: ${JSON.stringify(resolved)}`,
      );
    }
    // Careful Spell's protected target takes no damage on its success.
    expect(requireCombatant(resolved.state, plantId).hp).toBe(Hp(10));
  });
});
