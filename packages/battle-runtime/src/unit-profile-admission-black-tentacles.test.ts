// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-BLACK-TENTACLES black_tentacles
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-restraining-area-save-damage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.RESTRAINING_AREA_SAVE_DAMAGE
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { statBlockId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import {
  battleResolutionHolesForTest,
  concentrationSavingThrowFill,
  statBlockCatalog,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { battleAreaId } from "./identity.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import {
  abilityCheckFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleObscurementZones,
  decodeSpellRecordForTest,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellBattle,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const blackTentaclesUnitId = "black_tentacles";
const tentaclesAreaId = battleAreaId("black-tentacles-area");
const TARGET_HP = 100;
const SPELL_SAVE_DC = 13;

type SaveTrigger = "appearsInArea" | "firstEntryOnTurn" | "turnEndInArea";
type AreaFillValue = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> = {},
) {
  return spellBattle({
    preparedSpells: [spellRecord(blackTentaclesUnitId)],
    spellSlots: [
      { spellLevel: 4, count: 1 },
      { spellLevel: 5, count: 1 },
    ],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    ...input,
  });
}

function resolved(result: BattleResolutionResult) {
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid"
        ? result.message
        : `Expected resolution, got ${JSON.stringify(battleResolutionHolesForTest(result))}.`,
    );
  }
  return result;
}

function visibleGround(
  casterSightFacts: ObserverSightSpatialFacts = POINT_IN_PLAIN_VIEW,
): AreaFillValue {
  return {
    kind: "unanchoredPointOriginGroundSquareArea",
    areaId: tentaclesAreaId,
    casterSightFacts,
  };
}

function tentaclesCast(
  session: BattleRuntimeSession,
  value: AreaFillValue = visibleGround(),
  slotLevel: 4 | 5 = 4,
) {
  const act = spellAct({ session, spellId: blackTentaclesUnitId, slotLevel });
  const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [{ kind: "spellAreaChoice", holeId, value }],
  });
}

/** The tentacles are up and it is still their caster's turn. */
function withTentacles(session: BattleRuntimeSession = battle()): BattleState {
  return resolved(tentaclesCast(session)).state;
}

function afterTurnOf(state: BattleState, actorId: CombatantId): BattleState {
  return resolved(endTurn({ state, actorId })).state;
}

function areaEffect(state: BattleState) {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaSaveDamage" }
    > => candidate.kind === "persistentAreaSaveDamage",
  );
  if (effect === undefined) throw new Error("Expected active tentacles.");
  return effect;
}

function areaSave(
  state: BattleState,
  kind: SaveTrigger,
  actorId: CombatantId = spellTargetId,
): BattleSubject {
  return {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: {
      kind,
      areaId: tentaclesAreaId,
      effectRef: areaEffect(state).effectRef,
    },
  };
}

/** The save's result with its outcome given, and nothing yet rolled. */
function savedAgainst(
  state: BattleState,
  kind: SaveTrigger,
  succeeded: boolean,
  actorId: CombatantId = spellTargetId,
) {
  const subject = areaSave(state, kind, actorId);
  const save = singleTargetSavingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    ),
    actorId,
    succeeded,
  );
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills: [save, ...fills] });
  return { resolve, result: resolve([]) };
}

/** A failed save whose three damage dice each roll 4. */
function failedSave(
  state: BattleState,
  kind: SaveTrigger,
  actorId: CombatantId = spellTargetId,
) {
  const { resolve, result } = savedAgainst(state, kind, false, actorId);
  const damage = damageRollFillWithGroups(
    requireResultHole(result, "rolledDice"),
    [[4, 4, 4]],
  );
  return {
    resolve: (fills: readonly BattleFill[]) => resolve([damage, ...fills]),
    result: resolve([damage]),
  };
}

function afterFailedSave(state: BattleState, kind: SaveTrigger): BattleState {
  return resolved(failedSave(state, kind).result).state;
}

function hp(state: BattleState, id: CombatantId = spellTargetId): number {
  return Number(requireCombatant(state, id).hp);
}

function isRestrained(
  state: BattleState,
  id: CombatantId = spellTargetId,
): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    "restrained",
  );
}

function restraints(state: BattleState) {
  return requireCombatant(state, spellTargetId).activeEffects.filter(
    ({ kind }) => kind === "condition",
  );
}

function escapeAct(state: BattleState) {
  return discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "escapeSpellRestraint",
  );
}

function escapeWith(state: BattleState, total: number): BattleState {
  const act = escapeAct(state);
  if (act === undefined) throw new Error("Expected the escape action.");
  const check = requireHole(act.initialHoles, "abilityCheck");
  return resolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [abilityCheckFill(check, total)],
    }),
  ).state;
}

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;
type OngoingOperation = OngoingMechanics["operations"][number];

// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

function changedOperations(
  trigger: OngoingOperation["trigger"]["kind"],
  change: (operation: OngoingOperation) => object | null,
): MechanicsChange {
  return ({ operations }) => ({
    operations: operations.flatMap((operation) => {
      if (operation.trigger.kind !== trigger) return [operation];
      const changed = change(operation);
      return changed === null ? [] : [changed];
    }),
  });
}

function changedInitialPhase(change: object): MechanicsChange {
  return ({ initialPhase }) => ({
    initialPhase: { ...initialPhase, ...change },
  });
}

const FALLS_PRONE_TOO = {
  kind: "composite",
  effects: [
    {
      kind: "damage",
      damageType: "bludgeoning",
      amount: { kind: "fixed", expr: { dice: 3, dieSize: 6 } },
    },
    { kind: "apply_condition", condition: "prone" },
  ],
};
const HARDER_CRUSH = {
  kind: "composite",
  effects: [
    {
      kind: "damage",
      damageType: "bludgeoning",
      amount: { kind: "fixed", expr: { dice: 4, dieSize: 6 } },
    },
    {
      kind: "apply_condition",
      condition: "restrained",
      duration: "spell_duration",
    },
  ],
};

function inspectionOf(change: MechanicsChange) {
  const base = spellRecord(blackTentaclesUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected Black Tentacles ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_restraining_area",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  );
}

function admissionOf(change: MechanicsChange) {
  return inspectionOf(change).tag;
}

describe("Black Tentacles cast", () => {
  test("asks for a 20-foot square of ground within 90 feet", () => {
    const session = battle();
    const act = spellAct({
      session,
      spellId: blackTentaclesUnitId,
      slotLevel: 4,
    });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      { kind: "pointOriginGroundSquare", sideFeet: movementFeet(20) },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "persistentAreaSaveDamage",
      lifecycle: { kind: "stationary" },
      hazard: { kind: "damageAndRestrained" },
      ability: "str",
      rangeFeet: movementFeet(90),
      durationTicks: elapsedTimeTicks(10),
      damage: { expr: { dice: 3, dieSize: 6 }, damageType: "bludgeoning" },
    });
  });

  test("takes the caster's Concentration and obscures nothing", () => {
    const cast = withTentacles();
    expect(requireCombatant(cast, spellCasterId).concentration).toMatchObject({
      effectKind: "spellEffect",
    });
    expect(battleObscurementZones(cast)).toEqual([]);
  });

  test.each<[string, AreaFillValue]>([
    [
      "ground in darkness",
      visibleGround({ ...POINT_IN_PLAIN_VIEW, illumination: "darkness" }),
    ],
    [
      "ground with no sight line to it",
      visibleGround({ ...POINT_IN_PLAIN_VIEW, hasSightLine: false }),
    ],
    [
      "a square without the caster's view of it",
      {
        kind: "anchoredPointOriginGroundSquareArea",
        areaId: tentaclesAreaId,
        originAnchor: { kind: "tableSelectedPoint" },
      },
    ],
    [
      "a Sphere",
      {
        kind: "anchoredPointOriginSphereArea",
        areaId: tentaclesAreaId,
        originAnchor: { kind: "tableSelectedPoint" },
      },
    ],
  ])("refuses %s", (_name, area) => {
    expect(tentaclesCast(battle(), area)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("a Blinded caster sees no ground to fill", () => {
    expect(
      tentaclesCast(battle({ casterConditions: ["blinded"] })),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a higher-level slot deals no more damage", () => {
    const cast = resolved(tentaclesCast(battle(), visibleGround(), 5)).state;
    expect(hp(afterFailedSave(cast, "appearsInArea"))).toBe(TARGET_HP - 12);
  });

  test("its ground is Difficult Terrain", () => {
    const state = afterTurnOf(withTentacles(), spellCasterId);
    const move: BattleSubject = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "move",
    };
    const { effectRef, sourceProcedureRef } = areaEffect(state);
    const moved = resolved(
      resolveBattleSubject({
        state,
        subject: move,
        fills: [
          movementFill(
            requireResultHole(
              resolveBattleSubject({ state, subject: move, fills: [] }),
              "movement",
            ),
            {
              path: testMovementPath({
                distanceFeet: 5,
                difficultTerrain: "areaDifficultTerrain",
              }),
              provokedOpportunityAttacks: [],
              areaDifficultTerrain: {
                kind: "areaDifficultTerrain",
                sources: [
                  {
                    kind: "persistentAreaSaveDamage",
                    effectRef,
                    sourceCombatantId: spellCasterId,
                    sourceProcedureRef,
                    areaId: tentaclesAreaId,
                  },
                ],
              },
            },
          ),
        ],
      }),
    ).state;
    expect(requireCombatant(moved, spellTargetId).movementSpentFeet).toBe(
      movementFeet(10),
    );
  });
});

describe("Black Tentacles save", () => {
  test("is a Strength save, then 3d6 Bludgeoning damage", () => {
    const state = withTentacles();
    const subject = areaSave(state, "appearsInArea");
    expect(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "savingThrowOutcome",
      ),
    ).toMatchObject({ label: "appearance STR save", ability: "str" });
    expect(
      requireResultHole(
        savedAgainst(state, "appearsInArea", false).result,
        "rolledDice",
      ),
    ).toMatchObject({
      label: "appearance damage (3d6)",
      persistentAreaSaveDamage: { damage: { damageType: "bludgeoning" } },
    });
  });

  test("failing it as the tentacles appear hurts and restrains", () => {
    const failed = afterFailedSave(withTentacles(), "appearsInArea");
    expect(hp(failed)).toBe(TARGET_HP - 12);
    expect(isRestrained(failed)).toBe(true);
  });

  test.each<SaveTrigger>(["firstEntryOnTurn", "turnEndInArea"])(
    "failing it on %s hurts and restrains",
    (kind) => {
      const failed = afterFailedSave(
        afterTurnOf(withTentacles(), spellCasterId),
        kind,
      );
      expect(hp(failed)).toBe(TARGET_HP - 12);
      expect(isRestrained(failed)).toBe(true);
    },
  );

  test("succeeding rolls no damage, but is the turn's one save", () => {
    const { resolve, result } = savedAgainst(
      withTentacles(),
      "appearsInArea",
      true,
    );
    const saved = resolved(result).state;
    expect(hp(saved)).toBe(TARGET_HP);
    expect(isRestrained(saved)).toBe(false);
    expect(
      resolveBattleSubject({
        state: saved,
        subject: areaSave(saved, "firstEntryOnTurn"),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });

    const damage = requireResultHole(
      savedAgainst(withTentacles(), "appearsInArea", false).result,
      "rolledDice",
    );
    expect(
      resolve([damageRollFillWithGroups(damage, [[4, 4, 4]])]),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a held creature saves again each turn: a failure hurts without a second hold, a success frees nothing", () => {
    const held = afterTurnOf(
      afterFailedSave(withTentacles(), "appearsInArea"),
      spellCasterId,
    );
    const again = afterFailedSave(held, "turnEndInArea");
    expect(hp(again)).toBe(TARGET_HP - 24);
    expect(restraints(again)).toHaveLength(1);

    const saved = resolved(
      savedAgainst(held, "turnEndInArea", true).result,
    ).state;
    expect(hp(saved)).toBe(TARGET_HP - 12);
    expect(isRestrained(saved)).toBe(true);
  });

  test("a creature immune to the Restrained condition only takes the damage", () => {
    const cast = withTentacles(
      battle({
        targetStatBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_water_elemental"),
        ),
      }),
    );
    const failed = afterFailedSave(cast, "appearsInArea");
    expect(hp(failed)).toBe(hp(cast) - 12);
    expect(isRestrained(failed)).toBe(false);
  });
});

describe("Black Tentacles hold", () => {
  /** The target is held and its own turn has begun. */
  function heldOnItsTurn(): BattleState {
    return afterTurnOf(
      afterFailedSave(withTentacles(), "appearsInArea"),
      spellCasterId,
    );
  }

  test("the held creature takes an action to escape it, and the spell goes on", () => {
    const held = heldOnItsTurn();
    const act = escapeAct(held);
    expect(act?.subject).toMatchObject({
      actorId: spellTargetId,
      targetId: spellTargetId,
    });
    expect(requireHole(act?.initialHoles ?? [], "abilityCheck")).toMatchObject({
      ability: "str",
      skill: "athletics",
    });

    const escaped = escapeWith(held, SPELL_SAVE_DC);
    expect(isRestrained(escaped)).toBe(false);
    expect(escapeAct(escaped)).toBeUndefined();
    expect(areaEffect(escaped).areaId).toBe(tentaclesAreaId);
  });

  test("a check below the spell save DC spends the action and holds", () => {
    const stuck = escapeWith(heldOnItsTurn(), SPELL_SAVE_DC - 1);
    expect(isRestrained(stuck)).toBe(true);
    expect(escapeAct(stuck)).toBeUndefined();
  });

  test("nobody else can end it", () => {
    const held = afterFailedSave(withTentacles(), "appearsInArea");
    expect(escapeAct(held)).toBeUndefined();
  });

  test("it ends with the spell", () => {
    const held = afterFailedSave(withTentacles(), "appearsInArea");
    const ended = resolved(
      resolveBattleSubject({
        state: held,
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "endConcentration",
        },
        fills: [],
      }),
    ).state;
    expect(isRestrained(ended)).toBe(false);
  });

  test.each([
    { keeps: true, held: true },
    { keeps: false, held: false },
  ])(
    "a caster caught by its own tentacles is held only if it keeps Concentration ($keeps)",
    ({ keeps, held }) => {
      const cast = withTentacles(battle({ casterHp: 50, casterMaxHp: 50 }));
      const { resolve, result } = failedSave(
        cast,
        "appearsInArea",
        spellCasterId,
      );
      const after = resolved(
        resolve([
          concentrationSavingThrowFill(
            requireResultHole(result, "concentrationSavingThrow"),
            keeps,
          ),
        ]),
      ).state;
      expect(hp(after, spellCasterId)).toBe(38);
      expect(isRestrained(after, spellCasterId)).toBe(held);
    },
  );
});

describe("restraining area admission", () => {
  test("admits the shape whatever its record is called", () => {
    expect(admissionOf(() => ({}))).toBe("admitted");
  });

  test("a record that only hurts on later saves is still this procedure's alone, not Grease's", () => {
    const inspection = inspectionOf(
      changedInitialPhase({
        onFail: { kind: "apply_condition", condition: "prone" },
      }),
    );
    if (inspection.tag !== "rejected") throw new Error(inspection.tag);
    expect(
      new Set(inspection.issues.map(({ procedure }) => procedure)),
    ).toEqual(new Set(["persistentAreaSaveDamage"]));
  });

  test.each<[string, MechanicsChange]>([
    ["another level", () => ({ level: 5 })],
    ["another casting time", () => ({ castingTime: { kind: "bonus_action" } })],
    ["another range", () => ({ range: { kind: "point", feet: 60 } })],
    [
      "a longer duration",
      () => ({
        duration: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 10 },
        },
      }),
    ],
    [
      "a Cube",
      ({ attachment }) =>
        attachment.kind === "hole" && attachment.value.kind === "area"
          ? {
              attachment: {
                ...attachment,
                value: {
                  ...attachment.value,
                  shape: { kind: "cube", sideFeet: 20 },
                },
              },
            }
          : {},
    ],
    ["a Dexterity save as it appears", changedInitialPhase({ ability: "dex" })],
    [
      "half damage on a success",
      changedInitialPhase({ onSuccess: { kind: "half_damage" } }),
    ],
    [
      "another condition on a failure",
      changedInitialPhase({ onFail: FALLS_PRONE_TOO }),
    ],
    ["more damage", changedInitialPhase({ onFail: HARDER_CRUSH })],
    [
      "saves that don't share their turn limit",
      changedInitialPhase({ usageLimit: { kind: "once_per_turn" } }),
    ],
    ["no Difficult Terrain", changedOperations("passive", () => null)],
    [
      "no save on entry",
      changedOperations("on_creature_enters_area", () => null),
    ],
    [
      "no save on ending a turn",
      changedOperations("on_creature_ends_turn_in_area", () => null),
    ],
    [
      "no escape",
      changedOperations("on_affected_creature_spends_action", () => null),
    ],
    [
      "an escape anyone can try",
      changedOperations("on_affected_creature_spends_action", (operation) => {
        const { predicate: _predicate, ...rest } = operation;
        return rest;
      }),
    ],
    [
      "a second operation of the same kind",
      ({ operations }) => ({ operations: [...operations, ...operations] }),
    ],
  ])("rejects %s", (_name, change) => {
    expect(admissionOf(change)).toBe("rejected");
  });
});
