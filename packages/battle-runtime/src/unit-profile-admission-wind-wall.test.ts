// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-WIND-WALL wind_wall
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-wind-wall
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.WIND_WALL
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import {
  concentrationSavingThrowFill,
  requireNeedsHoles,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleObscurementZones,
  decodeSpellRecordForTest,
  elapsedTimeTicks,
  endTurn,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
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
import {
  WIND_WALL,
  windWallAreaId,
  windWallCast,
  windWallEffect,
  windWallUnitId,
} from "./wind-wall.test-support.ts";

const TARGET_HP = 100;
// 4d8 = 17: an odd total, so half rounds down.
const FOUR_DICE = [5, 4, 4, 4];
const FULL = 17;
const HALF = 8;

type AreaTrigger = "appearsInArea" | "firstEntryOnTurn" | "turnEndInArea";

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> = {},
) {
  return spellBattle({
    preparedSpells: [spellRecord(windWallUnitId)],
    spellSlots: [
      { spellLevel: 3, count: 1 },
      { spellLevel: 5, count: 1 },
    ],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    ...input,
  });
}

function withWall(session: BattleRuntimeSession = battle()): BattleState {
  return requireResolved(windWallCast(session)).state;
}

function areaTrigger(
  state: BattleState,
  kind: AreaTrigger,
  actorId: CombatantId = spellTargetId,
): BattleSubject {
  return {
    tag: "runtimeCommand",
    actorId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: {
      kind,
      areaId: windWallAreaId,
      effectRef: windWallEffect(state, spellCasterId).effectRef,
    },
  };
}

/** The appearance save with its outcome given, then the damage dice asked for. */
function appearance(
  state: BattleState,
  succeeded: boolean,
  actorId: CombatantId = spellTargetId,
) {
  const subject = areaTrigger(state, "appearsInArea", actorId);
  const saveHole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "savingThrowOutcome",
  );
  const save = singleTargetSavingThrowOutcomeFill(saveHole, actorId, succeeded);
  const damageHole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [save] }),
    "rolledDice",
  );
  return {
    saveHole,
    damageHole,
    dealt: (fills: readonly BattleFill[] = []) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          save,
          damageRollFillWithGroups(damageHole, [FOUR_DICE]),
          ...fills,
        ],
      }),
  };
}

function hp(state: BattleState, id: CombatantId = spellTargetId): number {
  return Number(requireCombatant(state, id).hp);
}

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;
type OngoingOperation = OngoingMechanics["operations"][number];

// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

function changedOperation(
  effect: OngoingOperation["effect"]["kind"],
  change: (operation: OngoingOperation) => readonly object[],
): MechanicsChange {
  return ({ operations }) => ({
    operations: operations.flatMap((operation) =>
      operation.effect.kind === effect ? change(operation) : [operation],
    ),
  });
}

function changedInitialPhase(change: object): MechanicsChange {
  return ({ initialPhase }) => ({
    initialPhase: { ...initialPhase, ...change },
  });
}

function changedWall(change: object): MechanicsChange {
  return ({ attachment }) => {
    if (attachment.kind !== "hole" || attachment.value.kind !== "area") {
      throw new Error("Expected Wind Wall's area.");
    }
    const { value } = attachment;
    return {
      attachment: {
        ...attachment,
        value: { ...value, shape: { ...value.shape, ...change } },
      },
    };
  };
}

function admissionOf(change: MechanicsChange) {
  const base = spellRecord(windWallUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected Wind Wall ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_wall_of_wind",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  ).tag;
}

describe("Wind Wall cast", () => {
  test("asks for a wall along the ground within 120 feet", () => {
    const session = battle();
    const act = spellAct({ session, spellId: windWallUnitId, slotLevel: 3 });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      {
        kind: "pointOriginDeflectingWall",
        maxLengthFeet: movementFeet(50),
        maxHeightFeet: movementFeet(15),
        thicknessFeet: movementFeet(1),
        deflectsOrdinaryProjectiles: true,
        stopsGasesAndGaseousCreatures: true,
        stopsFlyersUpToSize: "small",
      },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "persistentAreaSaveDamage",
      lifecycle: { kind: "stationary" },
      hazard: { kind: "deflectingWindAfterAppearance" },
      ability: "str",
      rangeFeet: movementFeet(120),
      durationTicks: elapsedTimeTicks(10),
      damage: { expr: { dice: 4, dieSize: 8 }, damageType: "bludgeoning" },
    });
  });

  test("its area answer survives being saved and read back", () => {
    const act = spellAct({ session: battle(), spellId: windWallUnitId });
    const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
    const fill: BattleFill = {
      kind: "spellAreaChoice",
      holeId,
      value: WIND_WALL,
    };
    const saved: unknown = JSON.parse(
      JSON.stringify(Schema.encodeSync(BattleFillSchema)(fill)),
    );
    expect(Schema.decodeUnknownSync(BattleFillSchema)(saved)).toEqual(fill);
  });

  test("takes the caster's Concentration, and is no zone of obscurement", () => {
    const cast = withWall();
    expect(requireCombatant(cast, spellCasterId).concentration).toMatchObject({
      effectKind: "spellEffect",
    });
    expect(battleObscurementZones(cast)).toEqual([]);
  });

  test("needs no sight of the ground: a Blinded caster can cast it", () => {
    expect(
      windWallCast(battle({ casterConditions: ["blinded"] })),
    ).toMatchObject({ tag: "resolved" });
  });

  test("refuses an area that isn't a wall", () => {
    expect(
      windWallCast(battle(), {
        value: {
          kind: "anchoredPointOriginSphereArea",
          areaId: windWallAreaId,
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });
});

describe("Wind Wall as it appears", () => {
  test.each([3, 5])(
    "asks for a Strength save, then 4d8 Bludgeoning damage, with a level %d slot",
    (slotLevel) => {
      const cast = requireResolved(windWallCast(battle(), { slotLevel })).state;
      const { saveHole, damageHole } = appearance(cast, false);
      expect(saveHole).toMatchObject({
        label: "appearance STR save",
        ability: "str",
      });
      expect(damageHole).toMatchObject({
        label: "appearance damage (4d8)",
        persistentAreaSaveDamage: { damage: { damageType: "bludgeoning" } },
      });
    },
  );

  test.each([
    { succeeded: false, damage: FULL },
    { succeeded: true, damage: HALF },
  ])(
    "deals $damage once when the save's success is $succeeded",
    ({ succeeded, damage }) => {
      const after = requireResolved(
        appearance(withWall(), succeeded).dealt(),
      ).state;
      expect(hp(after)).toBe(TARGET_HP - damage);
      expect(
        resolveBattleSubject({
          state: after,
          subject: areaTrigger(after, "appearsInArea"),
          fills: [],
        }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    },
  );

  test("can break its own caster's Concentration, which ends the wall", () => {
    const cast = withWall(battle({ casterHp: 50, casterMaxHp: 50 }));
    const own = appearance(cast, false, spellCasterId);
    const concentration = requireResultHole(
      requireNeedsHoles(own.dealt()),
      "concentrationSavingThrow",
    );
    const after = requireResolved(
      own.dealt([concentrationSavingThrowFill(concentration, false)]),
    ).state;
    expect(hp(after, spellCasterId)).toBe(50 - FULL);
    expect(requireCombatant(after, spellCasterId).activeEffects).toEqual([]);
  });
});

describe("Wind Wall after it appeared", () => {
  test.each(["firstEntryOnTurn", "turnEndInArea"] as const)(
    "harms nobody on %s",
    (kind) => {
      const state = requireResolved(
        endTurn({ state: withWall(), actorId: spellCasterId }),
      ).state;
      expect(
        resolveBattleSubject({
          state,
          subject: areaTrigger(state, kind),
          fills: [],
        }),
      ).toMatchObject({
        tag: "invalid",
        reason: "staleSubject",
        message: expect.stringMatching(/harms a creature only as it appears/),
      });
    },
  );
});

describe("wall of wind admission", () => {
  test("admits the shape whatever its record is called", () => {
    expect(admissionOf(() => ({}))).toBe("admitted");
  });

  test.each<[string, MechanicsChange]>([
    ["another level", () => ({ level: 4 })],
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
    ["a longer wall", changedWall({ maxLengthFeet: 60 })],
    ["a higher wall", changedWall({ maxHeightFeet: 20 })],
    ["a thicker wall", changedWall({ thicknessFeet: 5 })],
    ["a Dexterity save as it appears", changedInitialPhase({ ability: "dex" })],
    [
      "nothing on a success",
      changedInitialPhase({ onSuccess: { kind: "none" } }),
    ],
    [
      "one save a turn",
      changedInitialPhase({
        usageLimit: { kind: "once_per_turn", limitGroup: "wind_wall_save" },
      }),
    ],
    ["projectiles that pass", changedOperation("block_projectiles", () => [])],
    [
      "gases that pass",
      changedOperation("block_gases_and_gaseous_creatures", () => []),
    ],
    ["flyers that pass", changedOperation("block_flying_movement", () => [])],
    [
      "a second operation of the same kind",
      ({ operations }) => ({ operations: [...operations, ...operations] }),
    ],
  ])("rejects %s", (_name, change) => {
    expect(admissionOf(change)).toBe("rejected");
  });
});
