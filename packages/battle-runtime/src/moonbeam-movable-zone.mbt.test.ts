import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import { describe, expect, it } from "vitest";

import {
  booleanValue,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  beginMovablePersistentAreaLaterTurn,
  resolveMovablePersistentAreaCast,
  resolveMovablePersistentAreaCylinderExit,
  resolveMovablePersistentAreaReposition,
  resolveMovablePersistentAreaSave,
  resetMovablePersistentAreaSavedThisTurn,
  resolveMovablePersistentAreaSpellCleanup,
  type MovablePersistentAreaMovableZoneState,
  type MovablePersistentAreaSaveTrigger,
  type MovablePersistentAreaTargetShapeShiftState,
} from "./battle-reducer/moonbeam-movable-zone.test-support.ts";
import {
  battleSpellEffectOccurrenceId,
  combatantId,
  spellShapeShiftedRuntimeState,
  trueFormRuntimeState,
  type SpellShapeShiftedFormActiveEffect,
} from "./index.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

const syntheticShapeCasterId = combatantId("synthetic-shape-caster");
const syntheticShapeTargetId = combatantId("synthetic-shape-target");
const syntheticSpellShapeShiftEffect: SpellShapeShiftedFormActiveEffect = {
  kind: "spellShapeShiftedForm",
  sourceCombatantId: syntheticShapeCasterId,
  sourceProcedureRef: battleProcedureExecutionRefForTest(
    String("synthetic_shape_spell"),
  ),
  sourceEffectId: battleSpellEffectOccurrenceId("synthetic-shape-effect"),
  replacementForm: {
    kind: "runtimeCreatureForm",
    creatureSize: "large",
  },
  expiresAt: finiteConcentrationForTest(syntheticShapeCasterId, {
    unit: "hour",
    amount: 1,
  }),
};

function syntheticSpellEffectTargetShapeShift(): Extract<
  MovablePersistentAreaTargetShapeShiftState,
  { readonly tag: "unsuppressed" }
> {
  return {
    tag: "unsuppressed",
    shapeShift: spellShapeShiftedRuntimeState({
      targetCombatantId: syntheticShapeTargetId,
      effect: syntheticSpellShapeShiftEffect,
    }),
  };
}

function initialState(
  slotLedgerLevel: number,
): MovablePersistentAreaMovableZoneState {
  return {
    actionAvailable: true,
    zone: { tag: "absent" },
    slotLedger: { slotLevel: slotLedgerLevel, slotsRemaining: 1 },
    slotSpellCastThisTurn: false,
    targetVitals: {
      kind: "monsterCreature",
      hitPoints: 20,
      hitPointMaximum: 20,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    },
    targetShapeShift: {
      tag: "unsuppressed",
      shapeShift: trueFormRuntimeState(),
    },
  };
}

const driverSchema = {
  init: {
    slotLedgerLevel: mbtPickSchemas.int,
  },
  doCastMoonbeam: {
    slotLevel: mbtPickSchemas.int,
  },
  doMoonbeamSave: {
    savingThrowSucceeded: mbtPickSchemas.bool,
    rolledDamage: mbtPickSchemas.int,
    trigger: mbtPickSchemas.unknown,
  },
  doReposition: {
    moveFeet: mbtPickSchemas.int,
  },
  doBeginLaterTurn: {},
  doResetSavedThisTurn: {},
  doCylinderExit: {},
  doSpellCleanup: {},
  doShapeShift: {},
  step: {},
} as const;

function createMoonbeamMovableZoneDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialState(2);
    return {
      init: ({ slotLedgerLevel }) => {
        state = initialState(slotLedgerLevel);
      },
      doCastMoonbeam: ({ slotLevel }) => {
        state = resolveMovablePersistentAreaCast(state, slotLevel);
      },
      doMoonbeamSave: ({ savingThrowSucceeded, rolledDamage, trigger }) => {
        state = resolveMovablePersistentAreaSave(
          state,
          persistentAreaSaveDamageSaveTriggerFromQuint(trigger),
          {
            savingThrowSucceeded,
            rolledDamage,
            moveFeet: 0,
          },
        );
      },
      doReposition: ({ moveFeet }) => {
        state = resolveMovablePersistentAreaReposition(state, moveFeet);
      },
      doBeginLaterTurn: () => {
        state = beginMovablePersistentAreaLaterTurn(state);
      },
      doResetSavedThisTurn: () => {
        state = resetMovablePersistentAreaSavedThisTurn(state);
      },
      doCylinderExit: () => {
        state = resolveMovablePersistentAreaCylinderExit(state);
      },
      doSpellCleanup: () => {
        state = resolveMovablePersistentAreaSpellCleanup(state);
      },
      doShapeShift: () => {
        if (state.targetShapeShift.tag !== "suppressedTrueForm") {
          state = {
            ...state,
            targetShapeShift: syntheticSpellEffectTargetShapeShift(),
          };
        }
      },
      step: () => {},
      getState: () => state,
    };
  });
}

const persistentAreaSaveDamageMovableZoneStateCheck = stateCheck(
  normalizeMoonbeamMovableZoneQuintState,
  compareMovablePersistentAreaMovableZoneState,
);

describe("Moonbeam movable zone MBT parity", () => {
  it("rejects a cast whose requested slot level does not match the ledger", () => {
    const state = initialState(2);

    expect(resolveMovablePersistentAreaCast(state, 3)).toEqual(state);
  });

  it("derives active zone damage dice from the matching expended slot level", () => {
    expect(resolveMovablePersistentAreaCast(initialState(4), 4)).toMatchObject({
      zone: {
        tag: "active",
        damageDice: 4,
        repositionMaxMoveFeet: 60,
      },
      slotLedger: {
        slotLevel: 4,
        slotsRemaining: 0,
      },
    });
  });

  it("limits Moonbeam damage to once per creature per turn", () => {
    const cast = resolveMovablePersistentAreaCast(initialState(2), 2);
    const first = resolveMovablePersistentAreaSave(cast, "appearsInArea", {
      savingThrowSucceeded: false,
      rolledDamage: 10,
      moveFeet: 0,
    });

    expect(
      resolveMovablePersistentAreaSave(first, "endsTurnInArea", {
        savingThrowSucceeded: false,
        rolledDamage: 10,
        moveFeet: 0,
      }),
    ).toEqual(first);
    expect(
      resolveMovablePersistentAreaSave(
        resetMovablePersistentAreaSavedThisTurn(first),
        "endsTurnInArea",
        {
          savingThrowSucceeded: true,
          rolledDamage: 10,
          moveFeet: 0,
        },
      ).targetVitals.hitPoints,
    ).toBe(5);
  });

  it("reverts admitted shape-shift on failed save and clears suppression on exit", () => {
    const cast = {
      ...resolveMovablePersistentAreaCast(initialState(2), 2),
      targetShapeShift: syntheticSpellEffectTargetShapeShift(),
    };
    const failed = resolveMovablePersistentAreaSave(cast, "entersArea", {
      savingThrowSucceeded: false,
      rolledDamage: 8,
      moveFeet: 0,
    });

    expect(failed.targetShapeShift.tag).toBe("suppressedTrueForm");
    expect(
      resolveMovablePersistentAreaCylinderExit(failed).targetShapeShift,
    ).toEqual({
      tag: "unsuppressed",
      shapeShift: trueFormRuntimeState(),
    });
  });

  it("repositions an active later-turn Moonbeam and consumes the Magic Action", () => {
    const cast = resolveMovablePersistentAreaCast(initialState(2), 2);
    const laterTurn = beginMovablePersistentAreaLaterTurn(cast);

    expect(laterTurn).toMatchObject({
      actionAvailable: true,
      slotSpellCastThisTurn: false,
      zone: { tag: "active", savedThisTurn: false },
    });
    expect(resolveMovablePersistentAreaReposition(laterTurn, 60)).toMatchObject(
      {
        actionAvailable: false,
      },
    );
    expect(resolveMovablePersistentAreaReposition(laterTurn, 61)).toEqual(
      laterTurn,
    );
  });

  it(
    "matches the TS reducer slice against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-moonbeam-movable-zone.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createMoonbeamMovableZoneDriver(),
        maxSteps: 6,
        stateCheck: persistentAreaSaveDamageMovableZoneStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeMoonbeamMovableZoneQuintState(
  raw: unknown,
): MovablePersistentAreaMovableZoneState {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Moonbeam movable-zone state.");
  }
  const state: Readonly<Record<string, unknown>> = Object.fromEntries(
    Object.entries(raw),
  );
  return {
    actionAvailable: booleanValue(
      state["qActionAvailable"],
      "qActionAvailable",
    ),
    zone: zoneFromQuintState(state),
    slotLedger: {
      slotLevel: numberFromQuintInt(
        state["qSlotLedgerLevel"],
        "qSlotLedgerLevel",
      ),
      slotsRemaining: numberFromQuintInt(
        state["qSlotsRemaining"],
        "qSlotsRemaining",
      ),
    },
    slotSpellCastThisTurn: booleanValue(
      state["qSlotSpellCastThisTurn"],
      "qSlotSpellCastThisTurn",
    ),
    targetVitals: {
      kind: "monsterCreature",
      hitPoints: numberFromQuintInt(
        state["qTargetHitPoints"],
        "qTargetHitPoints",
      ),
      hitPointMaximum: numberFromQuintInt(
        state["qTargetHitPointMaximum"],
        "qTargetHitPointMaximum",
      ),
      temporaryHitPoints: numberFromQuintInt(
        state["qTargetTemporaryHitPoints"],
        "qTargetTemporaryHitPoints",
      ),
      dead: booleanValue(state["qTargetDead"], "qTargetDead"),
      unconscious: booleanValue(
        state["qTargetUnconscious"],
        "qTargetUnconscious",
      ),
    },
    targetShapeShift: targetShapeShiftStateFromQuint(
      state["qTargetShapeShift"],
    ),
  };
}

function zoneFromQuintState(
  state: Readonly<Record<string, unknown>>,
): MovablePersistentAreaMovableZoneState["zone"] {
  const zoneActive = booleanValue(state["qZoneActive"], "qZoneActive");
  return zoneActive
    ? {
        tag: "active",
        damageDice: numberFromQuintInt(
          state["qZoneDamageDice"],
          "qZoneDamageDice",
        ),
        durationTicks: numberFromQuintInt(
          state["qZoneDurationTicks"],
          "qZoneDurationTicks",
        ),
        repositionMaxMoveFeet: numberFromQuintInt(
          state["qZoneRepositionMaxMoveFeet"],
          "qZoneRepositionMaxMoveFeet",
        ),
        savedThisTurn: booleanValue(
          state["qZoneSavedThisTurn"],
          "qZoneSavedThisTurn",
        ),
      }
    : { tag: "absent" };
}

function compareMovablePersistentAreaMovableZoneState(
  runtime: MovablePersistentAreaMovableZoneState,
  quint: MovablePersistentAreaMovableZoneState,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(error.message);
    }
    throw error;
  }
  return true;
}

function persistentAreaSaveDamageSaveTriggerFromQuint(
  raw: unknown,
): MovablePersistentAreaSaveTrigger {
  const tag = quintVariantTag(raw);
  if (tag === "MoonbeamAppearsInArea") return "appearsInArea";
  if (tag === "MoonbeamAreaMovesIntoSpace") return "areaMovesIntoSpace";
  if (tag === "MoonbeamEntersArea") return "entersArea";
  if (tag === "MoonbeamEndsTurnInArea") return "endsTurnInArea";
  throw new Error(`Unknown Quint Moonbeam save trigger: ${tag}`);
}

function targetShapeShiftStateFromQuint(
  raw: unknown,
): MovablePersistentAreaTargetShapeShiftState {
  const tag = quintVariantTag(raw);
  if (tag === "MoonbeamTargetSuppressedTrueForm") {
    return { tag: "suppressedTrueForm" };
  }
  if (tag === "MoonbeamTargetUnsuppressed") {
    const value = quintVariantValue(raw, "MoonbeamTargetUnsuppressed");
    if (
      value === null ||
      typeof value !== "object" ||
      !("shapeShift" in value)
    ) {
      throw new Error(
        "Expected Quint Moonbeam unsuppressed shape-shift value.",
      );
    }
    const shapeShiftTag = quintVariantTag(value.shapeShift);
    if (shapeShiftTag === "TrueForm") {
      return { tag: "unsuppressed", shapeShift: trueFormRuntimeState() };
    }
    if (shapeShiftTag === "SpellEffectShapeShifted") {
      return syntheticSpellEffectTargetShapeShift();
    }
    throw new Error(`Unknown Quint shared shape-shift state: ${shapeShiftTag}`);
  }
  throw new Error(`Unknown Quint Moonbeam shape-shift state: ${tag}`);
}
