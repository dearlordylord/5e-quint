import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
} from "./battle-runtime.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { withMaximizedHealing } from "./beacon-of-hope.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.magic-action-area-save-damage-healing
import { describe, expect, test } from "vitest";

import { DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";
import type { CharacterBattleClassLevelInits } from "./character-class-level.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  magicActionAreaSaveDamageHealingDamageRollHoleId,
  magicActionAreaSaveDamageHealingHealingRollHoleId,
  diceExprLabel,
} from "./battle-reducer/unit-feature-discovery.ts";

import {
  type BattleFill,
  type BattleHole,
  type BattleProcedureExecutionRef,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  characterBattleFeatureInitForTest,
  characterSeed,
  rageResource,
  supportedBattleUnitRef,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  druidLandsAidUnitId,
  spellCasterId,
  spellTargetId,
  statBlockCatalog,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleId,
  battleMagicActionAreaSaveDamageHealingSupportForUnit,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActCandidates,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";

const druidWildShapeUnitId = "druid_wild_shape";
const landsAidUnit = unitLibrary.requireUnit(druidLandsAidUnitId);
const wildShapeUnit = unitLibrary.requireUnit(druidWildShapeUnitId);
const rageUnit = unitLibrary.requireUnit("barbarian_rage");
const secondTargetId = combatantId("lands-aid-second-target");
const healingTargetId = combatantId("lands-aid-healing-target");

describe("Druid Land's Aid area save damage and healing", () => {
  test("labels every supported dice expression modifier", () => {
    expect(diceExprLabel({ dice: 2, dieSize: 6 })).toBe("2d6");
    expect(diceExprLabel({ dice: 2, dieSize: 6, flat: 0 })).toBe("2d6");
    expect(diceExprLabel({ dice: 2, dieSize: 6, flat: 3 })).toBe("2d6+3");
    expect(diceExprLabel({ dice: 2, dieSize: 6, flat: -1 })).toBe("2d6-1");
    expect(
      diceExprLabel({
        dice: 1,
        dieSize: 8,
        spellcastingMod: true,
        abilityModifier: "wis",
      }),
    ).toBe("1d8+spellcasting+wis");
  });

  test("discovers Land's Aid from selected identity and support profile", () => {
    const state = landsAidBattle();
    const act = landsAidAct(state);

    expect(act.subject).toMatchObject({
      tag: "unitFeature",
      actorId: spellCasterId,
      procedureRef: landsAidProcedureRef(state),
    });
    expect(act.initialHoles.map(({ kind }) => kind)).toEqual([
      "targetSpatialFacts",
    ]);
    const asked = holesAfterSphere(state, act);
    expect(requireHole(asked, "savingThrowOutcome")).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: 13 },
      targetIds: expect.arrayContaining([spellTargetId, secondTargetId]),
    });
    expect(asked).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "rolledDice",
          label: "Magic Action damage (2d6)",
        }),
        expect.objectContaining({
          kind: "targetChoice",
          label: "Magic Action damage and healing target",
        }),
        expect.objectContaining({
          kind: "rolledDice",
          label: "Magic Action healing (2d6)",
        }),
      ]),
    );
  });

  test("requests and consumes an enemy relationship fact while Rage is active", () => {
    const initial = landsAidBattle({ includeRage: true });
    const rageProcedureRef = requireRageProcedureRef(initial);
    const raging = recordResolvedState(
      resolveBattleSubject({
        state: initial,
        subject: {
          tag: "unitFeature",
          actorId: spellCasterId,
          procedureRef: rageProcedureRef,
        },
        fills: [],
      }),
    );
    const act = landsAidAct(raging);
    const save = requireHole(
      holesAfterSphere(raging, act),
      "savingThrowOutcome",
    );
    if (!("relationshipFactRequest" in save)) {
      throw new Error("Expected Land's Aid relationship fact request.");
    }
    expect(save.relationshipFactRequest).toEqual({
      kind: "savingThrowTargetIsEnemy",
      actorId: spellCasterId,
    });
    const relationshipResult = resolveLandsAid(raging, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, healingTargetId],
      healingTargetId,
      damageRolls: [4, 4],
      healingRolls: [3, 3],
    });
    expect(relationshipResult).toMatchObject({ tag: "resolved" });
  });

  test("spends Wild Shape, resolves Constitution saves, damages, and heals one creature in the Sphere", () => {
    const state = landsAidBattle({ healingTargetHp: 5 });
    const resolved = recordResolvedState(
      resolveLandsAid(state, {
        outcomes: [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: secondTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ],
        areaTargetIds: [spellTargetId, secondTargetId, healingTargetId],
        healingTargetId,
        damageRolls: [4, 4],
        healingRolls: [3, 4],
      }),
    );

    expect(currentHp(resolved, spellTargetId)).toBe(12);
    expect(currentHp(resolved, secondTargetId)).toBe(16);
    expect(currentHp(resolved, healingTargetId)).toBe(12);
    expect(wildShapeUsesRemaining(resolved)).toBe(1);
    expect(resolved.currentTurnResources.actionResources).toHaveLength(0);
  });

  // spells.md, "Resistance": "When the creature takes damage of the chosen
  // type before the spell ends, the creature reduces the total damage taken by
  // 1d4." "Ray of Enfeeblement": "it also subtracts 1d8 from all its damage
  // rolls".
  test("asks for the Druid's Ray of Enfeeblement die once, and a Resistance die for each creature it protects", () => {
    const state = [spellTargetId, secondTargetId].reduce(
      (warded, ownerId) =>
        withEffect(warded, ownerId, {
          ...CAST_BY_HEALER,
          kind: "spellDamageReduction",
          amount: { dice: 1, dieSize: 4 },
          damageType: "necrotic",
          usedThisTurn: false,
        }),
      withEffect(landsAidBattle({ healingTargetHp: 5 }), spellCasterId, {
        ...CAST_BY_HEALER,
        kind: "sourceDamageRollPenalty",
        amount: { dice: 1, dieSize: 8 },
      }),
    );
    const play = {
      outcomes: [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
        { targetId: secondTargetId, succeeded: true, withoutRoll: true },
      ],
      areaTargetIds: [spellTargetId, secondTargetId, healingTargetId],
      healingTargetId,
      damageRolls: [4, 4],
      healingRolls: [3, 4],
    } as const;
    const asked = (dice: readonly BattleFill[]) => {
      const result = resolveLandsAid(state, play, dice);
      if (result.tag !== "needsHoles") throw new Error(result.tag);
      return battleResolutionHolesForTest(result).map((hole) => {
        if (hole.kind !== "rolledDice") throw new Error(hole.kind);
        return hole;
      });
    };

    const [penalty, ...others] = asked([]);
    if (penalty === undefined) throw new Error("Expected the Ray's die.");
    expect(others).toEqual([]);
    expect(penalty).toMatchObject({
      label: "Source damage roll penalty (1d8)",
    });
    const ray = rolledDiceFill(penalty, [3]);
    const reductions = asked([ray]);
    expect(reductions.map(({ label }) => label)).toEqual([
      "Resistance damage reduction (1d4)",
      "Resistance damage reduction (1d4)",
    ]);
    const [failed, saved] = reductions;
    if (failed === undefined || saved === undefined)
      throw new Error("Expected two Resistance dice.");
    const dice = [ray, rolledDiceFill(failed, [2]), rolledDiceFill(saved, [1])];

    for (const { fills, message } of [
      {
        fills: [...dice, ray],
        message: "A die that lowers the damage doesn't match its question.",
      },
      {
        fills: [...dice, rolledDiceFill(failed, [2])],
        message: "A die that lowers the damage doesn't match its question.",
      },
      {
        fills: [ray, rolledDiceFill(failed, [5]), rolledDiceFill(saved, [1])],
        message: "filled die roll 5 is outside d4",
      },
      {
        fills: [rolledDiceFill(penalty, [9]), ...dice.slice(1)],
        message: "filled die roll 9 is outside d8",
      },
    ]) {
      expect(resolveLandsAid(state, play, fills)).toMatchObject({
        tag: "invalid",
        message,
      });
    }
    // 8 less 3 is 5: the failed save takes 5 less 2, the successful one 2
    // less 1.
    const resolved = recordResolvedState(resolveLandsAid(state, play, dice));
    expect(currentHp(resolved, spellTargetId)).toBe(17);
    expect(currentHp(resolved, secondTargetId)).toBe(19);
    expect(currentHp(resolved, healingTargetId)).toBe(12);
    for (const ownerId of [spellTargetId, secondTargetId]) {
      expect(
        resolved.combatants
          .get(ownerId)
          ?.activeEffects.find(({ kind }) => kind === "spellDamageReduction"),
      ).toMatchObject({ usedThisTurn: true });
    }
  });

  test("heals the most its dice can roll when the creature's healing is maximized", () => {
    const state = withMaximizedHealing(
      landsAidBattle({ healingTargetHp: 1 }),
      healingTargetId,
    );
    const resolved = recordResolvedState(
      resolveLandsAid(state, {
        outcomes: [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ],
        areaTargetIds: [spellTargetId, healingTargetId],
        healingTargetId,
        damageRolls: [1, 1],
        healingRolls: [1, 1],
      }),
    );
    expect(currentHp(resolved, healingTargetId)).toBe(1 + 12);
    expect(currentHp(resolved, spellTargetId)).toBe(18);
  });

  test.each([
    {
      druidLevel: 3,
      damageRolls: [4, 4],
      healingRolls: [3, 4],
      expectedTargetHp: 12,
      expectedSecondTargetHp: 16,
      expectedHealingTargetHp: 12,
    },
    {
      druidLevel: 10,
      damageRolls: [4, 4, 4],
      healingRolls: [3, 4, 5],
      expectedTargetHp: 8,
      expectedSecondTargetHp: 14,
      expectedHealingTargetHp: 17,
    },
    {
      druidLevel: 14,
      damageRolls: [4, 4, 4, 4],
      healingRolls: [3, 4, 5, 6],
      expectedTargetHp: 4,
      expectedSecondTargetHp: 12,
      expectedHealingTargetHp: 20,
    },
  ])(
    "derives $druidLevel Land's Aid dice from the Druid class level",
    ({
      druidLevel,
      damageRolls,
      healingRolls,
      expectedTargetHp,
      expectedSecondTargetHp,
      expectedHealingTargetHp,
    }) => {
      const state = landsAidBattle({ druidLevel, healingTargetHp: 5 });
      const act = landsAidAct(state);

      expect(holesAfterSphere(state, act)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "rolledDice",
            label: `Magic Action damage (${damageRolls.length}d6)`,
          }),
          expect.objectContaining({
            kind: "rolledDice",
            label: `Magic Action healing (${healingRolls.length}d6)`,
          }),
        ]),
      );

      const resolved = recordResolvedState(
        resolveLandsAid(state, {
          outcomes: [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
            {
              targetId: secondTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ],
          areaTargetIds: [spellTargetId, secondTargetId, healingTargetId],
          healingTargetId,
          damageRolls,
          healingRolls,
        }),
      );

      expect(currentHp(resolved, spellTargetId)).toBe(expectedTargetHp);
      expect(currentHp(resolved, secondTargetId)).toBe(expectedSecondTargetHp);
      expect(currentHp(resolved, healingTargetId)).toBe(
        expectedHealingTargetHp,
      );
      expect(wildShapeUsesRemaining(resolved)).toBe(1);
      expect(resolved.currentTurnResources.actionResources).toHaveLength(0);
    },
  );

  test("returns holes when fills are missing", () => {
    const state = landsAidBattle();
    const result = resolveBattleSubject({
      state,
      subject: landsAidAct(state).subject,
      fills: [],
    });

    expect(result.tag).toBe("needsHoles");
    if (result.tag === "needsHoles") {
      expect(
        battleResolutionHolesForTest(result).map((hole) => hole.kind),
      ).toEqual(["targetSpatialFacts"]);
    }
  });

  // GH-1567: the saves and the healing are of creatures in the Sphere, so the
  // Sphere is asked first, and the next questions name only its creatures.
  test("asks who is in the Sphere first, then only of those creatures", () => {
    const state = landsAidBattle();
    const act = landsAidAct(state);
    const asked = holesAfterSphere(state, act, [
      spellTargetId,
      healingTargetId,
    ]);
    expect(asked.map(({ kind }) => kind)).toEqual([
      "savingThrowOutcome",
      "rolledDice",
      "targetChoice",
      "rolledDice",
    ]);
    const saves = requireHole(asked, "savingThrowOutcome");
    expect("targetIds" in saves ? saves.targetIds : undefined).toEqual([
      spellTargetId,
      healingTargetId,
    ]);
    expect(requireHole(asked, "targetChoice").choices).toEqual([
      spellTargetId,
      healingTargetId,
    ]);
  });

  test("returns only the remaining holes after each partial fill", () => {
    const state = landsAidBattle();
    const act = landsAidAct(state);
    const { savingThrow, healingTarget, damageRoll, healingRoll } =
      landsAidHoles(state, act);
    const sphere = landsAidSphereFill(act.initialHoles, [
      spellTargetId,
      healingTargetId,
    ]);
    const fills = [
      landsAidSavingThrowFill(savingThrow, [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ]),
      rolledDiceFill(damageRoll, [4, 4]),
      targetChoiceFill(healingTarget, healingTargetId),
      rolledDiceFill(healingRoll, [3, 4]),
    ] as const satisfies readonly BattleFill[];
    const afterSphere = [savingThrow, damageRoll, healingTarget, healingRoll];

    for (const fill of fills) {
      const result = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [sphere, fill],
      });
      if (result.tag !== "needsHoles") {
        throw new Error(`Expected partial Land's Aid holes: ${result.tag}.`);
      }
      expect(
        new Set(
          battleResolutionHolesForTest(result).map((hole) => hole.holeId),
        ),
      ).toEqual(
        new Set(
          afterSphere
            .filter((hole) => hole.holeId !== fill.holeId)
            .map((hole) => hole.holeId),
        ),
      );
    }
  });

  // GH-1567: a save sent before the Sphere was kept, the Sphere was then
  // refused, and the battle was stuck.
  test("refuses a save before the Sphere and a save for a creature outside it, and the question stays open", () => {
    const session = landsAidSession({ healingTargetHp: 1 });
    const act = landsAidAct(session.state);
    const { savingThrow, healingTarget, damageRoll, healingRoll } =
      landsAidHoles(session.state, act);
    const outsider = landsAidSavingThrowFill(savingThrow, [
      { targetId: secondTargetId, succeeded: false, withoutRoll: true },
    ]);
    // So is any other answer before the Sphere. No die is rolled then, so
    // cancel stays open.
    for (const early of [
      outsider,
      targetChoiceFill(healingTarget, healingTargetId),
      rolledDiceFill(damageRoll, [4, 4]),
      rolledDiceFill(healingRoll, [2, 5]),
    ]) {
      expect(
        settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: {
            kind: "ordinarySubject",
            subject: act.subject,
            fills: [early],
          },
        }),
      ).toMatchObject({
        tag: "invalid",
        resolution: {
          message:
            "Magic Action damage and healing needs to know who is in the Sphere before the Saving Throws, the healing target and the dice.",
        },
      });
    }

    const sphereAsked = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [
          landsAidSphereFill(act.initialHoles, [
            spellTargetId,
            healingTargetId,
          ]),
        ],
      },
    });
    if (sphereAsked.tag !== "needsHoles")
      throw new Error(`Expected the saves: ${sphereAsked.tag}`);
    const answer = (fills: readonly BattleFill[]) =>
      settleBattleRuntimeTransaction({
        session: sphereAsked.resolution.session,
        transaction: sphereAsked.transaction,
        operation: { kind: "ordinarySubject", subject: act.subject, fills },
      });
    expect(answer([outsider])).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "Magic Action damage and healing target must be in the supplied Sphere area.",
      },
    });

    const settled = answer([
      landsAidSavingThrowFill(savingThrow, [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
      ]),
      targetChoiceFill(healingTarget, healingTargetId),
      rolledDiceFill(damageRoll, [4, 4]),
      rolledDiceFill(healingRoll, [2, 5]),
    ]);
    if (settled.tag !== "settled")
      throw new Error(`Expected Land's Aid to settle: ${settled.tag}`);
    const resolved = settled.resolution.session.state;
    expect(currentHp(resolved, healingTargetId)).toBe(8);
    expect(currentHp(resolved, spellTargetId)).toBe(12);
    expect(currentHp(resolved, secondTargetId)).toBe(
      currentHp(session.state, secondTargetId),
    );
    expect(wildShapeUsesRemaining(resolved)).toBe(1);
  });

  test("rejects malformed membership and known contradictory selections before requesting rolls", () => {
    const state = landsAidBattle();
    const act = landsAidAct(state);
    const { savingThrow, healingTarget } = landsAidHoles(state, act);
    const sphere = landsAidSphereFill(act.initialHoles, [spellTargetId]);
    const save = landsAidSavingThrowFill(savingThrow, [
      { targetId: secondTargetId, succeeded: false, withoutRoll: true },
    ]);
    for (const fills of [
      [landsAidSphereFill(act.initialHoles, [])],
      [{ ...sphere, spatialFacts: [] }],
      [sphere, sphere],
      [landsAidSphereFill(act.initialHoles, [spellTargetId, spellTargetId])],
      [
        landsAidSphereFill(act.initialHoles, [
          combatantId("synthetic-absent-creature"),
        ]),
      ],
      [sphere, save],
      [sphere, targetChoiceFill(healingTarget, healingTargetId)],
      [save, sphere],
    ]) {
      expect(
        resolveBattleSubject({ state, subject: act.subject, fills }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test("allows a full-HP creature as the sole Sphere healing recipient", () => {
    const state = landsAidBattle();
    const resolved = recordResolvedState(
      resolveLandsAid(state, {
        outcomes: [],
        areaTargetIds: [spellTargetId],
        healingTargetId: spellTargetId,
        damageRolls: [4, 4],
        healingRolls: [2, 5],
      }),
    );
    expect(currentHp(resolved, spellTargetId)).toBe(20);
    expect(wildShapeUsesRemaining(resolved)).toBe(1);
  });

  test("rejects stale missing-fill resolution when Magic Action is unavailable", () => {
    const state = withoutActionResources(landsAidBattle());
    const result = resolveBattleSubject({
      state,
      subject: landsAidSubject(state),
      fills: [],
    });

    expect(landsAidActOrUndefined(state)).toBeUndefined();
    expect(result).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: expect.stringContaining("Magic Action"),
    });
  });

  test("rejects missing Wild Shape resource uses", () => {
    const state = landsAidBattle({ wildShapeUsesRemaining: 0 });
    const result = resolveBattleSubject({
      state,
      subject: landsAidSubject(state),
      fills: [],
    });

    expect(landsAidActOrUndefined(state)).toBeUndefined();
    expect(result).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: expect.stringContaining("resource"),
    });
  });

  test("rejects a selected Land's Aid subject after its spell save DC becomes unavailable", () => {
    const state = landsAidBattle();
    const subject = landsAidSubject(state);
    const actor = state.combatants.get(spellCasterId);
    if (actor?.origin.kind !== "character") {
      throw new Error("Expected Land Druid actor.");
    }
    const { spellcasting: _removedSpellcasting, ...originWithoutSpellcasting } =
      actor.origin;
    const staleState: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(spellCasterId, {
        ...actor,
        origin: originWithoutSpellcasting,
      }),
    };

    expect(
      resolveBattleSubject({ state: staleState, subject, fills: [] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: expect.stringContaining("spell save DC"),
    });
  });

  test("rejects missing area membership", () => {
    const state = landsAidBattle();
    const result = resolveLandsAid(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [],
      healingTargetId,
      damageRolls: [4, 4],
      healingRolls: [3, 4],
    });

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("Sphere area"),
    });
  });

  test("rejects invalid save fills and healing targets", () => {
    const state = landsAidBattle();
    const duplicateSave = resolveLandsAid(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
        {
          targetId: spellTargetId,
          succeeded: true,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, healingTargetId],
      healingTargetId,
      damageRolls: [4, 4],
      healingRolls: [3, 4],
    });
    const outsideHealing = resolveLandsAid(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId],
      healingTargetId,
      damageRolls: [4, 4],
      healingRolls: [3, 4],
    });

    expect(duplicateSave).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("filled twice"),
    });
    expect(outsideHealing).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("supplied Sphere"),
    });
  });

  test("rejects malformed damage and healing dice fills", () => {
    const state = landsAidBattle();
    const badDamageRoll = resolveLandsAid(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, healingTargetId],
      healingTargetId,
      damageRolls: [4],
      healingRolls: [3, 4],
    });
    const badHealingRoll = resolveLandsAid(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, healingTargetId],
      healingTargetId,
      damageRolls: [4, 4],
      healingRolls: [3, 7],
    });

    expect(badDamageRoll).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("dice count"),
    });
    expect(badHealingRoll).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("outside d6"),
    });
  });

  test("rejects level-10 fills that do not match the derived 3d6 dice", () => {
    const state = landsAidBattle({ druidLevel: 10 });
    const badDamageRoll = resolveLandsAid(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, healingTargetId],
      healingTargetId,
      damageRolls: [4, 4],
      healingRolls: [3, 4, 5],
    });
    const badHealingRoll = resolveLandsAid(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, healingTargetId],
      healingTargetId,
      damageRolls: [4, 4, 4],
      healingRolls: [3, 4],
    });

    expect(badDamageRoll).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("dice count"),
    });
    expect(badHealingRoll).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("dice count"),
    });
  });
});

type CastEffect = Parameters<
  typeof battleStateWithAllocatedEffectForTest
>[0]["effect"];
/** An effect the healed creature's spell put on a creature. */
const CAST_BY_HEALER = {
  sourceProcedureRef: battleProcedureExecutionRefForTest("ally-spell"),
  sourceCombatantId: healingTargetId,
  expiresAt: { kind: "concentration", combatantId: healingTargetId },
} as const;

function withEffect(
  state: BattleState,
  ownerId: CombatantId,
  effect: CastEffect,
): BattleState {
  return battleStateWithAllocatedEffectForTest({ state, ownerId, effect });
}

function landsAidBattle(
  input: Parameters<typeof landsAidSession>[0] = {},
): BattleState {
  return landsAidSession(input).state;
}

function landsAidSession(
  input: {
    readonly targetHp?: number;
    readonly secondTargetHp?: number;
    readonly healingTargetHp?: number;
    readonly wildShapeUsesRemaining?: number;
    readonly druidLevel?: number;
    readonly includeRage?: boolean;
  } = {},
): BattleRuntimeSession {
  const druidLevel = input.druidLevel ?? 3;
  const classLevels: CharacterBattleClassLevelInits =
    input.includeRage === true
      ? [
          { className: "druid" as const, level: classLevel(druidLevel) },
          { className: "barbarian" as const, level: classLevel(1) },
        ]
      : [{ className: "druid" as const, level: classLevel(druidLevel) }];
  const result = startBattle({
    battleId: battleId("druid-lands-aid"),
    combatants: [
      characterSeed({
        combatantId: spellCasterId,
        displayName: "Land Druid",
        initiative: 20,
        classLevels,
        characterUnitRefs: [
          requireLandsAidUnitRef(druidLevel),
          ...(input.includeRage === true
            ? [supportedBattleUnitRef(rageUnit)]
            : []),
        ],
        unitFeatures: [
          characterBattleFeatureInitForTest(landsAidUnit, [
            { className: "druid", level: classLevel(druidLevel) },
          ]),
        ],
        resources: [
          {
            unit: wildShapeUnit,
            usesRemaining: input.wildShapeUsesRemaining ?? 2,
          },
          ...(input.includeRage === true ? [rageResource()] : []),
        ],
        spellcasting: {
          ...wizardSpellcasting(),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "druid",
            abilityModifier: 3,
          },
        },
        attack: null,
        druidWildShapeAvailableForms: druidWildShapeAvailableForms(druidLevel),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Failed Save Target",
        initiative: 10,
        currentHp: input.targetHp ?? 20,
        maxHp: 20,
      }),
      characterCreature({
        combatantId: secondTargetId,
        displayName: "Successful Save Target",
        initiative: 9,
        currentHp: input.secondTargetHp ?? 20,
        maxHp: 20,
      }),
      characterCreature({
        combatantId: healingTargetId,
        displayName: "Healing Target",
        initiative: 8,
        currentHp: input.healingTargetHp ?? 12,
        maxHp: 20,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function requireRageProcedureRef(
  state: BattleState,
): BattleProcedureExecutionRef {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Land Druid character actor.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    ({ procedure }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "ongoingFeature" &&
      procedure.execution.lifecycle.kind === "roundExtended" &&
      procedure.execution.lifecycle.extensionTriggers.includes(
        "enemySavingThrow",
      ),
  );
  if (binding === undefined) {
    throw new Error("Expected Rage procedure binding.");
  }
  return binding.procedureRef;
}

function withoutActionResources(state: BattleState): BattleState {
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      actionResources: [],
    },
  };
}

function resolveLandsAid(
  state: BattleState,
  input: {
    readonly outcomes: readonly {
      readonly targetId: CombatantId;
      readonly succeeded: boolean;
      readonly withoutRoll: true;
    }[];
    readonly areaTargetIds: readonly CombatantId[];
    readonly healingTargetId: CombatantId;
    readonly damageRolls: readonly number[];
    readonly healingRolls: readonly number[];
  },
  dice: readonly BattleFill[] = [],
): BattleResolutionResult {
  const act = landsAidAct(state);
  const {
    savingThrow: save,
    healingTarget: target,
    damageRoll: damage,
    healingRoll: healing,
  } = landsAidHoles(state, act);
  return resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      landsAidSphereFill(act.initialHoles, input.areaTargetIds),
      landsAidSavingThrowFill(save, input.outcomes),
      rolledDiceFill(damage, input.damageRolls),
      targetChoiceFill(target, input.healingTargetId),
      rolledDiceFill(healing, input.healingRolls),
      ...dice,
    ],
  });
}

/** What Land's Aid asks once the table has said who is in the Sphere. */
function holesAfterSphere(
  state: BattleState,
  act: ReturnType<typeof landsAidAct>,
  targetIds: readonly CombatantId[] = [...state.combatants.keys()],
): readonly BattleHole[] {
  const result = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [landsAidSphereFill(act.initialHoles, targetIds)],
  });
  if (result.tag !== "needsHoles")
    throw new Error(`Expected the questions after the Sphere: ${result.tag}.`);
  return battleResolutionHolesForTest(result);
}

function landsAidHoles(
  state: BattleState,
  act: ReturnType<typeof landsAidAct>,
) {
  const procedureRef = act.subject.procedureRef;
  const asked = holesAfterSphere(state, act);
  const savingThrow = requireHole(asked, "savingThrowOutcome");
  const healingTarget = requireHole(asked, "targetChoice");
  const rolls = asked.filter(
    (hole): hole is Extract<BattleHole, { readonly kind: "rolledDice" }> =>
      hole.kind === "rolledDice",
  );
  const damage = rolls.find(
    (hole) =>
      hole.holeId ===
      magicActionAreaSaveDamageHealingDamageRollHoleId(procedureRef),
  );
  const healing = rolls.find(
    (hole) =>
      hole.holeId ===
      magicActionAreaSaveDamageHealingHealingRollHoleId(procedureRef),
  );
  if (damage === undefined || healing === undefined) {
    throw new Error("Expected Land's Aid damage and healing roll holes.");
  }
  return {
    savingThrow,
    healingTarget,
    damageRoll: damage,
    healingRoll: healing,
  };
}

function landsAidAct(state: BattleState) {
  const act = landsAidActOrUndefined(state);
  if (act === undefined || act.subject.tag !== "unitFeature") {
    throw new Error("Expected Land's Aid act.");
  }
  return { ...act, subject: act.subject };
}

function landsAidActOrUndefined(state: BattleState) {
  const subject = landsAidSubject(state);
  return discoverBattleActCandidates(state).find(
    (act) =>
      act.subject.tag === "unitFeature" &&
      act.subject.actorId === spellCasterId &&
      act.subject.procedureRef === subject.procedureRef,
  );
}

function landsAidSubject(state: BattleState) {
  return {
    tag: "unitFeature" as const,
    actorId: spellCasterId,
    procedureRef: landsAidProcedureRef(state),
  };
}

function landsAidProcedureRef(state: BattleState): BattleProcedureExecutionRef {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Land Druid actor.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    ({ procedure }) => {
      if (procedure.kind === "unitFeature") {
        return procedure.execution.kind === "magicActionAreaSaveDamageHealing";
      }
      return (
        procedure.kind === "unitSupportProfile" &&
        typeof procedure.execution !== "string" &&
        procedure.execution.kind === "magicActionAreaSaveDamageHealing"
      );
    },
  );
  if (binding === undefined) {
    throw new Error("Expected Land's Aid mechanical procedure.");
  }
  return binding.procedureRef;
}

function landsAidSavingThrowFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const relationshipFactRequest =
    "relationshipFactRequest" in hole
      ? hole.relationshipFactRequest
      : undefined;
  const [firstOutcome, ...restOutcomes] = outcomes;
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes },
    ...(relationshipFactRequest?.kind === "savingThrowTargetIsEnemy" &&
    firstOutcome !== undefined
      ? {
          relationshipFacts: [
            {
              kind: "savingThrowTargetIsEnemy" as const,
              actorId: relationshipFactRequest.actorId,
              targetId: firstOutcome.targetId,
              targetIsEnemy: true,
            },
            ...restOutcomes.map((outcome) => ({
              kind: "savingThrowTargetIsEnemy" as const,
              actorId: relationshipFactRequest.actorId,
              targetId: outcome.targetId,
              targetIsEnemy: true,
            })),
          ],
        }
      : {}),
  };
}

function landsAidSphereFill(
  holes: readonly BattleHole[],
  targetIds: readonly CombatantId[],
): Extract<BattleFill, { readonly kind: "targetSpatialFacts" }> {
  const hole = holes.find((hole) => "sphereFactRequest" in hole);
  if (hole === undefined || !("sphereFactRequest" in hole))
    throw new Error("Expected advertised Sphere membership request.");
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: [{ ...hole.sphereFactRequest, targetIds }],
  };
}

function targetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
  };
}

function rolledDiceFill(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  rolls: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [first, ...rest] = rolls;
  if (first === undefined) {
    throw new Error("Expected at least one die roll.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      {
        results: [DieRollResult(first), ...rest.map(DieRollResult)],
      },
    ],
  };
}

function druidWildShapeAvailableForms(druidLevel: number) {
  const forms = [
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_rat")),
    assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_riding_horse"),
    ),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_lizard")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_cat")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_bat")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_frog")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_hawk")),
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_owl")),
  ];
  const knownFormCount = druidLevel >= 8 ? 8 : druidLevel >= 4 ? 6 : 4;
  return forms.slice(0, knownFormCount);
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Land's Aid to resolve: ${result.tag}`);
  }
  return result.state;
}

function currentHp(state: BattleState, combatantId: CombatantId): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return Number(combatant.hp);
}

function wildShapeUsesRemaining(state: BattleState): number {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Druid actor.");
  }
  const resource = actor.origin.resources.find(
    (candidate) => "usesRemaining" in candidate,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected Druid Wild Shape use-count resource.");
  }
  return Number(resource.usesRemaining);
}

function requireLandsAidUnitRef(druidLevel = 3) {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(druidLandsAidUnitId) },
    unit: landsAidUnit,
    classLevels: [{ className: "druid", level: classLevel(druidLevel) }],
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const support = battleMagicActionAreaSaveDamageHealingSupportForUnit(
    landsAidUnit,
    [{ className: "druid", level: classLevel(druidLevel) }],
  );
  if (support === null || support === "unsupported") {
    throw new Error("Expected Land's Aid damage/healing support.");
  }
  expect(unitRef.success.supportProfiles).toContainEqual(support);
  return unitRef.success;
}
