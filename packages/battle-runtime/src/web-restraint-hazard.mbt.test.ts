import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { testMovementPath } from "./battle-runtime.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-web-restraint-hazard
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeWitnessProtocolState,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintStateRecord,
  quintVariantMappedValue,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { describe, expect, it } from "vitest";

import {
  abilityCheckFill,
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  webAreaFill,
  persistentAreaSaveConditionEscapeAreaRemovedAct,
  webRestrainedNoLongerInAreaAct,
  persistentAreaSaveConditionEscapeSaveAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
  webAreaId,
  webUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  discoverBattleActs,
  endTurn,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./index.ts";
import type { PersistentAreaSaveConditionEscapeEffect } from "./battle-reducer/persistent-spatial-spell-discovery.ts";

const webMovementSpentFeet = 15;

type WebTurnRole = "caster" | "target";
type WebHole = "EntrySavingThrowOutcome" | "StartTurnSavingThrowOutcome";
type WebLastResult =
  | "init"
  | "needsHoles"
  | "resolved"
  | "restrained"
  | "saved"
  | "escapeFailed"
  | "escaped"
  | "leftArea"
  | "moved"
  | "removed";
const WEB_LAST_RESULT_BY_SCENARIO_OUTCOME_TAG = {
  Init: "init",
  NeedsHoles: "needsHoles",
  Resolved: "resolved",
  Restrained: "restrained",
  Saved: "saved",
  EscapeFailed: "escapeFailed",
  Escaped: "escaped",
  LeftArea: "leftArea",
  Moved: "moved",
  Removed: "removed",
} as const satisfies Readonly<Record<string, WebLastResult>>;

type WebRestraintHazardState = {
  readonly currentTurnRole: WebTurnRole;
  readonly actionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly hazardActive: boolean;
  readonly casterConcentrating: boolean;
  readonly targetRestrained: boolean;
  readonly entrySavedThisTurn: boolean;
  readonly startTurnSavedThisTurn: boolean;
  readonly movementSpentFeet: number;
  readonly holes: readonly WebHole[];
  readonly lastResult: WebLastResult;
};

type WebRuntimeState = {
  readonly battle: BattleRuntimeSession;
  readonly currentTurnRole: WebTurnRole;
  readonly holes: readonly BattleHole[];
  readonly lastResult: WebLastResult;
};

const driverSchema = {
  init: {},
  doCastWeb: {},
  doEndCasterTurn: {},
  doDiscoverEntrySave: {},
  doDiscoverStartTurnSave: {},
  doFillEntrySaveFailure: {},
  doFillEntrySaveSuccess: {},
  doFillStartTurnSaveFailure: {},
  doFillStartTurnSaveSuccess: {},
  doEscapeWebFailure: {},
  doEscapeWebSuccess: {},
  doNoLongerInArea: {},
  doMoveWithDifficultTerrain: {},
  doRemoveArea: {},
  step: {},
} as const;

function createWebRestraintHazardDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doCastWeb: () => {
        state = castWeb(state);
      },
      doEndCasterTurn: () => {
        state = endCasterTurn(state);
      },
      doDiscoverEntrySave: () => {
        state = discoverWebSave(state, "entersArea");
      },
      doDiscoverStartTurnSave: () => {
        state = discoverWebSave(state, "startsTurnInArea");
      },
      doFillEntrySaveFailure: () => {
        state = fillWebSave(state, "entersArea", false);
      },
      doFillEntrySaveSuccess: () => {
        state = fillWebSave(state, "entersArea", true);
      },
      doFillStartTurnSaveFailure: () => {
        state = fillWebSave(state, "startsTurnInArea", false);
      },
      doFillStartTurnSaveSuccess: () => {
        state = fillWebSave(state, "startsTurnInArea", true);
      },
      doEscapeWebFailure: () => {
        state = escapeWeb(state, false);
      },
      doEscapeWebSuccess: () => {
        state = escapeWeb(state, true);
      },
      doNoLongerInArea: () => {
        state = resolveNoLongerInArea(state);
      },
      doMoveWithDifficultTerrain: () => {
        state = moveWithDifficultTerrain(state);
      },
      doRemoveArea: () => {
        state = removeArea(state);
      },
      step: () => {},
      getState: () => webProjection(state),
    };
  });
}

const webStateCheck = stateCheck(normalizeWebQuintState, compareWebStates);

describe("Web restraint hazard MBT parity", () => {
  it("uses caller-supplied area facts for casting and Difficult Terrain movement", () => {
    const cast = castWeb(initialRuntimeState());
    const targetTurn = endCasterTurn(cast);
    const moved = moveWithDifficultTerrain(targetTurn);

    expect(webProjection(cast)).toMatchObject({
      hazardActive: true,
      casterConcentrating: true,
      actionAvailable: false,
    });
    expect(webProjection(moved)).toMatchObject({
      hazardActive: true,
      movementSpentFeet: webMovementSpentFeet,
      lastResult: "moved",
    });
  });

  it("applies and cleans up Web-owned Restrained without removing the active area", () => {
    const cast = castWeb(initialRuntimeState());
    const targetTurn = endCasterTurn(cast);
    const discovered = discoverWebSave(targetTurn, "entersArea");
    const restrained = fillWebSave(discovered, "entersArea", false);
    const leftArea = resolveNoLongerInArea(restrained);

    expect(webProjection(restrained)).toMatchObject({
      targetRestrained: true,
      entrySavedThisTurn: true,
      hazardActive: true,
    });
    expect(webProjection(leftArea)).toMatchObject({
      targetRestrained: false,
      hazardActive: true,
      lastResult: "leftArea",
    });
  });

  it("removes the active area, Concentration, and Web-owned restraint when the area is removed", () => {
    const cast = castWeb(initialRuntimeState());
    const targetTurn = endCasterTurn(cast);
    const discovered = discoverWebSave(targetTurn, "startsTurnInArea");
    const restrained = fillWebSave(discovered, "startsTurnInArea", false);
    const removed = removeArea(restrained);

    expect(webProjection(removed)).toMatchObject({
      hazardActive: false,
      casterConcentrating: false,
      targetRestrained: false,
      lastResult: "removed",
    });
  });

  it("matches the TS reducer slice against bounded random MBT traces", async () => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-web-restraint-hazard.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createWebRestraintHazardDriver(),
      backend: "typescript",
      nTraces: mbtTraceCount(),
      maxSteps: focusedMbtMaxSteps(6),
      stateCheck: webStateCheck,
    });
  }, 120_000);
});

function initialRuntimeState(): WebRuntimeState {
  return {
    battle: spellBattle({
      preparedSpells: [spellRecord(webUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    }),
    currentTurnRole: "caster",
    holes: [],
    lastResult: "init",
  };
}

function castWeb(state: WebRuntimeState): WebRuntimeState {
  const act = spellAct({
    session: state.battle,
    spellId: webUnitId,
    slotLevel: 2,
  });
  const area = requireHole(act.initialHoles, "spellAreaChoice");
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [webAreaFill(area)],
    }),
    "Expected Web cast to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    currentTurnRole: "caster",
    holes: [],
    lastResult: "resolved",
  };
}

function endCasterTurn(state: WebRuntimeState): WebRuntimeState {
  const result = requireResolved(
    endTurn({ state: state.battle.state, actorId: spellCasterId }),
    "Expected Web caster End Turn to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    currentTurnRole: "target",
    holes: [],
    lastResult: "resolved",
  };
}

function discoverWebSave(
  state: WebRuntimeState,
  trigger: "entersArea" | "startsTurnInArea",
): WebRuntimeState {
  const act = persistentAreaSaveConditionEscapeSaveAct(
    state.battle,
    spellTargetId,
    trigger,
  );
  const result = resolveBattleSubject({
    state: state.battle.state,
    subject: act.subject,
    fills: [],
  });
  expect(result).toMatchObject({ tag: "needsHoles" });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected Web restraint save hole.");
  }
  return {
    ...state,
    holes: battleResolutionHolesForTest(result),
    lastResult: "needsHoles",
  };
}

function fillWebSave(
  state: WebRuntimeState,
  trigger: "entersArea" | "startsTurnInArea",
  succeeded: boolean,
): WebRuntimeState {
  const save = requireWebSaveHole(state.holes, trigger);
  const act = persistentAreaSaveConditionEscapeSaveAct(
    state.battle,
    spellTargetId,
    trigger,
  );
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        singleTargetSavingThrowOutcomeFill(save, spellTargetId, succeeded),
      ],
    }),
    "Expected Web restraint save to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    holes: [],
    lastResult: succeeded ? "saved" : "restrained",
  };
}

function escapeWeb(
  state: WebRuntimeState,
  succeeded: boolean,
): WebRuntimeState {
  const act = discoverBattleActs(state.battle).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "escapeSpellRestraint" &&
      candidate.subject.actorId === spellTargetId &&
      candidate.subject.targetId === spellTargetId,
  );
  if (
    act?.subject.tag !== "action" ||
    act.subject.action !== "escapeSpellRestraint"
  ) {
    throw new Error("Expected Web escape action.");
  }
  const abilityCheck = requireHole(act.initialHoles, "abilityCheck");
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [abilityCheckFill(abilityCheck, succeeded ? 13 : 12)],
    }),
    "Expected Web escape action to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    holes: [],
    lastResult: succeeded ? "escaped" : "escapeFailed",
  };
}

function resolveNoLongerInArea(state: WebRuntimeState): WebRuntimeState {
  const act = webRestrainedNoLongerInAreaAct(state.battle, spellTargetId);
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [],
    }),
    "Expected Web no-longer-in-area cleanup to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    holes: [],
    lastResult: "leftArea",
  };
}

function moveWithDifficultTerrain(state: WebRuntimeState): WebRuntimeState {
  const hazard = requireCombatant(
    state.battle.state,
    spellCasterId,
  ).activeEffects.find(
    (effect): effect is PersistentAreaSaveConditionEscapeEffect =>
      effect.kind === "persistentAreaSaveConditionEscape" &&
      effect.areaId === webAreaId,
  );
  if (hazard === undefined) {
    throw new Error("Expected active Web hazard.");
  }
  const moveSubject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "move",
  };
  const moveHole = requireResultHole(
    resolveBattleSubject({
      state: state.battle.state,
      subject: moveSubject,
      fills: [],
    }),
    "movement",
  );
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: moveSubject,
      fills: [
        movementFill(moveHole, {
          path: testMovementPath(
            { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
            { distanceFeet: 5 },
          ),
          provokedOpportunityAttacks: [],
          areaDifficultTerrain: {
            kind: "areaDifficultTerrain",
            sources: [
              {
                kind: "persistentAreaSaveConditionEscape",
                effectRef: hazard.effectRef,
                sourceCombatantId: spellCasterId,
                sourceProcedureRef: hazard.sourceProcedureRef,
                areaId: webAreaId,
              },
            ],
          },
        }),
      ],
    }),
    "Expected Web Difficult Terrain movement to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    holes: [],
    lastResult: "moved",
  };
}

function removeArea(state: WebRuntimeState): WebRuntimeState {
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: persistentAreaSaveConditionEscapeAreaRemovedAct(state.battle)
        .subject,
      fills: [],
    }),
    "Expected Web area removal to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    holes: [],
    lastResult: "removed",
  };
}

function webProjection(state: WebRuntimeState): WebRestraintHazardState {
  const caster = requireCombatant(state.battle.state, spellCasterId);
  const target = requireCombatant(state.battle.state, spellTargetId);
  const hazard = caster.activeEffects.find(
    (effect): effect is PersistentAreaSaveConditionEscapeEffect =>
      effect.kind === "persistentAreaSaveConditionEscape" &&
      effect.sourceCombatantId === spellCasterId &&
      effect.areaId === webAreaId,
  );
  const projection = {
    currentTurnRole: state.currentTurnRole,
    actionAvailable: canSpendAction(
      state.battle.state.currentTurnResources,
      "magic",
    ),
    spellAvailable:
      maybeSpellAct({
        session: state.battle,
        spellId: webUnitId,
        slotLevel: 2,
      }) !== undefined,
    hazardActive: hazard !== undefined,
    casterConcentrating:
      hazard !== undefined &&
      caster.concentration?.sourceProcedureRef === hazard.sourceProcedureRef &&
      caster.concentration.effectKind === "spellEffect",
    targetRestrained: combatantConditions(BATTLE_WITHOUT_AURAS, target)
      .restrained,
    entrySavedThisTurn:
      hazard?.entrySavedThisTurn.includes(spellTargetId) ?? false,
    startTurnSavedThisTurn:
      hazard?.startTurnSavedThisTurn.includes(spellTargetId) ?? false,
    movementSpentFeet: Number(target.movementSpentFeet),
    holes: battleHolesToWebHoles(state.holes),
    lastResult: state.lastResult,
  };
  expect(projection.casterConcentrating).toBe(projection.hazardActive);
  return projection;
}

function requireWebSaveHole(
  holes: readonly BattleHole[],
  trigger: "entersArea" | "startsTurnInArea",
): Extract<BattleHole, { readonly kind: "savingThrowOutcome" }> {
  const hole = holes.find(
    (
      candidate,
    ): candidate is Extract<
      BattleHole,
      { readonly kind: "savingThrowOutcome" }
    > =>
      candidate.kind === "savingThrowOutcome" &&
      "persistentAreaSaveConditionEscape" in candidate &&
      candidate.persistentAreaSaveConditionEscape.trigger === trigger,
  );
  if (hole === undefined) {
    throw new Error(`Expected Web ${trigger} Saving Throw outcome hole.`);
  }
  return hole;
}

function battleHolesToWebHoles(
  holes: readonly BattleHole[],
): readonly WebHole[] {
  return holes
    .map((hole) => {
      if (
        hole.kind === "savingThrowOutcome" &&
        "persistentAreaSaveConditionEscape" in hole
      ) {
        return hole.persistentAreaSaveConditionEscape.trigger === "entersArea"
          ? "EntrySavingThrowOutcome"
          : "StartTurnSavingThrowOutcome";
      }
      throw new Error(`Unexpected Web hole ${hole.kind}.`);
    })
    .sort();
}

function normalizeWebQuintState(raw: unknown): WebRestraintHazardState {
  const state = quintStateRecord(raw);
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "qProtocol",
    noInvalidReason: "",
    decodeHole: webHole,
    compareHoles: (left, right) => left.localeCompare(right),
  });
  const scenarioResult = webLastResult(state["qScenarioOutcome"]);
  assertWitnessProtocolConsistentWithScenario({
    label: "Web restraint hazard",
    scenarioOutcome: scenarioResult,
    protocol,
  });
  return {
    currentTurnRole: webTurnRole(state["qCurrentTurnRole"]),
    actionAvailable: booleanField(state, "qActionAvailable"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    hazardActive: booleanField(state, "qHazardActive"),
    casterConcentrating: booleanField(state, "qCasterConcentrating"),
    targetRestrained: booleanField(state, "qTargetRestrained"),
    entrySavedThisTurn: booleanField(state, "qEntrySavedThisTurn"),
    startTurnSavedThisTurn: booleanField(state, "qStartTurnSavedThisTurn"),
    movementSpentFeet: numberFromQuintInt(
      state["qMovementSpentFeet"],
      "qMovementSpentFeet",
    ),
    holes: protocol.holes,
    lastResult: scenarioResult,
  };
}

function compareWebStates(
  runtime: WebRestraintHazardState,
  quint: WebRestraintHazardState,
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

function requireResolved(
  result: BattleResolutionResult,
  message: string,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  expect(result).toMatchObject({ tag: "resolved" });
  if (result.tag !== "resolved") {
    throw new Error(message);
  }
  return result;
}

function webTurnRole(raw: unknown): WebTurnRole {
  if (raw === "caster" || raw === "target") return raw;
  throw new Error(`Unknown Web turn role: ${String(raw)}.`);
}

function webHole(raw: unknown): WebHole {
  if (
    raw === "EntrySavingThrowOutcome" ||
    raw === "StartTurnSavingThrowOutcome"
  ) {
    return raw;
  }
  throw new Error(`Unknown Web hole: ${String(raw)}.`);
}

function webLastResult(raw: unknown): WebLastResult {
  return quintVariantMappedValue(
    raw,
    "qScenarioOutcome",
    WEB_LAST_RESULT_BY_SCENARIO_OUTCOME_TAG,
    "Web result",
  );
}
