import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-object-contact-damage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.HEAT_METAL_OBJECT_CONTACT_LIFECYCLE
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, it } from "vitest";

import {
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeWitnessProtocolState,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { statBlockCatalog } from "./battle-runtime.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  maybeBonusSpellAct,
  maybeSpellAct,
  spellAct,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  heatMetalUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  battleObjectId,
  breakBattleConcentration,
  endTurn,
  type BattleRuntimeSession,
  type BattleResolutionResult,
} from "./index.ts";
import type { SpellObjectContactDamageActiveEffect } from "./active-effect/types.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

const heatMetalObjectId = battleObjectId("focused-heat-metal-object");
const heatMetalCastDamage = 7;
const heatMetalRepeatDamage = 5;
const initialTargetHp = 40;

type HeatMetalTurnRole = "caster" | "target";
type HeatMetalLastResult =
  | "init"
  | "targetWarded"
  | "castNoContact"
  | "castContactDamage"
  | "repeatBlocked"
  | "endCasterTurn"
  | "endTargetTurn"
  | "repeatContactDamage"
  | "concentrationBroken";
const HEAT_METAL_OBJECT_CONTACT_SCENARIO_OUTCOME_BY_TAG: Readonly<
  Record<string, HeatMetalLastResult>
> = {
  Init: "init",
  TargetWarded: "targetWarded",
  CastNoContact: "castNoContact",
  CastContactDamage: "castContactDamage",
  RepeatBlocked: "repeatBlocked",
  EndCasterTurn: "endCasterTurn",
  EndTargetTurn: "endTargetTurn",
  RepeatContactDamage: "repeatContactDamage",
  ConcentrationBroken: "concentrationBroken",
};

type HeatMetalObjectContactState = {
  readonly currentTurnRole: HeatMetalTurnRole;
  readonly actionAvailable: boolean;
  readonly bonusActionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly repeatAvailable: boolean;
  readonly objectContactEffectActive: boolean;
  readonly casterConcentrating: boolean;
  readonly targetHp: number;
  readonly targetWarded: boolean;
  readonly wardUsedThisTurn: boolean;
  readonly targetResistsFire: boolean;
  readonly targetVulnerableToFire: boolean;
  readonly lastResult: HeatMetalLastResult;
};

type HeatMetalRuntimeState = {
  readonly session: BattleRuntimeSession;
  readonly currentTurnRole: HeatMetalTurnRole;
  readonly lastResult: HeatMetalLastResult;
};

const driverSchema = {
  init: {},
  doWardTarget: {
    usedThisTurn: mbtPickSchemas.bool,
    resistsFire: mbtPickSchemas.bool,
    vulnerableToFire: mbtPickSchemas.bool,
  },
  doCastNoContact: {},
  doCastContactDamage: { resistanceDie: mbtPickSchemas.int },
  doTrySameTurnRepeatBlocked: {},
  doEndCasterTurn: {},
  doEndTargetTurn: {},
  doRepeatContactDamage: { resistanceDie: mbtPickSchemas.int },
  doBreakConcentration: {},
} as const;

function createHeatMetalObjectContactDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doWardTarget: (ward) => {
        state = wardedTarget(ward);
      },
      doCastNoContact: () => {
        state = castHeatMetal(state, { contactTarget: false });
      },
      doCastContactDamage: ({ resistanceDie }) => {
        state = castHeatMetal(state, { contactTarget: true, resistanceDie });
      },
      doTrySameTurnRepeatBlocked: () => {
        state = trySameTurnRepeat(state);
      },
      doEndCasterTurn: () => {
        state = endCasterTurn(state);
      },
      doEndTargetTurn: () => {
        state = endTargetTurn(state);
      },
      doRepeatContactDamage: ({ resistanceDie }) => {
        state = repeatHeatMetalDamage(state, resistanceDie);
      },
      doBreakConcentration: () => {
        state = breakHeatMetalConcentration(state);
      },
      getState: () => heatMetalProjection(state),
    };
  });
}

const heatMetalStateCheck = stateCheck(
  normalizeHeatMetalQuintState,
  compareHeatMetalStates,
);

const NEW_WARD: FireWard = {
  usedThisTurn: false,
  resistsFire: false,
  vulnerableToFire: false,
};

describe("Heat Metal object-contact MBT parity", () => {
  it("records an object-contact effect without damage when no creature is in contact", () => {
    const cast = castHeatMetal(initialRuntimeState(), { contactTarget: false });

    expect(heatMetalProjection(cast)).toMatchObject({
      objectContactEffectActive: true,
      casterConcentrating: true,
      targetHp: initialTargetHp,
      repeatAvailable: false,
    });
  });

  it("damages contact creatures and gates repeat damage to a later caster turn", () => {
    const cast = castHeatMetal(initialRuntimeState(), { contactTarget: true });
    const blocked = trySameTurnRepeat(cast);
    const targetTurn = endCasterTurn(blocked);
    const casterTurn = endTargetTurn(targetTurn);
    const repeated = repeatHeatMetalDamage(casterTurn);

    expect(heatMetalProjection(blocked)).toMatchObject({
      targetHp: initialTargetHp - heatMetalCastDamage,
      repeatAvailable: false,
      lastResult: "repeatBlocked",
    });
    expect(heatMetalProjection(casterTurn)).toMatchObject({
      repeatAvailable: true,
    });
    expect(heatMetalProjection(repeated)).toMatchObject({
      bonusActionAvailable: false,
      repeatAvailable: false,
      targetHp: initialTargetHp - heatMetalCastDamage - heatMetalRepeatDamage,
    });
  });

  it("lowers the damage by the ward's die once per turn", () => {
    const warded = wardedTarget(NEW_WARD);
    const cast = castHeatMetal(warded, {
      contactTarget: true,
      resistanceDie: 3,
    });
    expect(heatMetalProjection(cast)).toMatchObject({
      targetHp: initialTargetHp - heatMetalCastDamage + 3,
      wardUsedThisTurn: true,
    });
    const nextTurn = endTargetTurn(endCasterTurn(cast));
    expect(heatMetalProjection(nextTurn).wardUsedThisTurn).toBe(false);
    expect(
      heatMetalProjection(repeatHeatMetalDamage(nextTurn, 2)).targetHp,
    ).toBe(
      initialTargetHp - heatMetalCastDamage + 3 - heatMetalRepeatDamage + 2,
    );
    const usedEarlier = castHeatMetal(
      wardedTarget({ ...NEW_WARD, usedThisTurn: true }),
      {
        contactTarget: true,
      },
    );
    expect(heatMetalProjection(usedEarlier).targetHp).toBe(
      initialTargetHp - heatMetalCastDamage,
    );
  });

  it.each([
    { resistsFire: true, vulnerableToFire: false, taken: 3 },
    { resistsFire: false, vulnerableToFire: true, taken: 12 },
    { resistsFire: true, vulnerableToFire: true, taken: 6 },
  ])(
    "takes the ward's die off before the target's own defenses: $taken",
    ({ taken, ...defenses }) => {
      // 7 less 1, then the target's defenses. The other order takes 2, 13 and 5.
      const cast = castHeatMetal(wardedTarget({ ...NEW_WARD, ...defenses }), {
        contactTarget: true,
        resistanceDie: 1,
      });
      expect(heatMetalProjection(cast).targetHp).toBe(initialTargetHp - taken);
    },
  );

  it("cleans up the object-contact effect when Concentration breaks", () => {
    const cast = castHeatMetal(initialRuntimeState(), { contactTarget: false });
    const broken = breakHeatMetalConcentration(cast);

    expect(heatMetalProjection(broken)).toMatchObject({
      objectContactEffectActive: false,
      casterConcentrating: false,
      repeatAvailable: false,
      lastResult: "concentrationBroken",
    });
  });

  it(
    "takes a ward's die off both damages of a warded target in every trace",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-heat-metal-object-contact.mbt.qnt",
        ),
        init: "init",
        step: "wardedDamageStep",
        driver: createHeatMetalObjectContactDriver(),
        // The ward, the cast, the end of two turns, and the Bonus Action.
        maxSteps: 5,
        needsAllSteps: true,
        stateCheck: heatMetalStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "matches the TS reducer slice against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-heat-metal-object-contact.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createHeatMetalObjectContactDriver(),
        maxSteps: 6,
        stateCheck: heatMetalStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

const heatMetalBattle = (target: Parameters<typeof spellBattle>[0]) =>
  spellBattle({
    preparedSpells: [spellRecord(heatMetalUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    ...target,
  });

function initialRuntimeState(): HeatMetalRuntimeState {
  return {
    session: heatMetalBattle({
      targetHp: initialTargetHp,
      targetMaxHp: initialTargetHp,
    }),
    currentTurnRole: "caster",
    lastResult: "init",
  };
}

type FireWard = {
  readonly usedThisTurn: boolean;
  readonly resistsFire: boolean;
  readonly vulnerableToFire: boolean;
};

/** An Ogre has neither of these defenses of its own. */
function ogreWithFireDefenses({ resistsFire, vulnerableToFire }: FireWard) {
  const ogre = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_ogre"),
  );
  const fire = { kind: "fixed", damageTypes: ["fire"] } as const;
  return {
    ...ogre,
    statBlock: {
      ...ogre.statBlock,
      ...(resistsFire ? { resistances: fire } : {}),
      ...(vulnerableToFire ? { vulnerabilities: fire } : {}),
    },
  };
}

/** The battle from its start, before the cast, with a target like this. */
function wardedTarget(ward: FireWard): HeatMetalRuntimeState {
  const session = heatMetalBattle({
    targetStatBlock: ogreWithFireDefenses(ward),
  });
  const { state } = session;
  const target = requireCombatant(state, spellTargetId);
  return {
    session: battleRuntimeSessionForTest({
      ...session,
      state: withResistanceEffect(
        {
          ...state,
          combatants: new Map(state.combatants).set(
            spellTargetId,
            Object.assign({ ...target }, { hp: Hp(initialTargetHp) }),
          ),
        },
        spellTargetId,
        "fire",
        ward.usedThisTurn,
      ),
    }),
    currentTurnRole: "caster",
    lastResult: "targetWarded",
  };
}

/** The object's damage, and the Resistance die only where the battle asks it. */
function damaged(
  asked: BattlePlay,
  damage: readonly number[],
  resistanceDie: number | undefined,
): BattlePlay {
  const rolled = answered(
    asked,
    damageRollFillWithGroups(askedHole(asked, "rolledDice"), [damage]),
  );
  if (rolled.pending === null) return rolled;
  const die = askedHole(rolled, "rolledDice");
  if (!("spellDamageReduction" in die) || resistanceDie === undefined)
    throw new Error(`Unexpected question ${die.label}.`);
  return answered(rolled, damageRollFillWithGroups(die, [[resistanceDie]]));
}

/** The session once the act has asked everything. */
function settledSession({ session, pending }: BattlePlay) {
  expect(pending).toBeNull();
  return session;
}

function castHeatMetal(
  state: HeatMetalRuntimeState,
  input: {
    readonly contactTarget: boolean;
    readonly resistanceDie?: number;
  },
): HeatMetalRuntimeState {
  const act = spellAct({
    session: state.session,
    spellId: heatMetalUnitId,
    slotLevel: 2,
  });
  const cast = begun(openedPlay(state.session), act);
  const heated = answered(
    cast,
    spellManufacturedMetalObjectTargetFill({
      hole: askedHole(cast, "objectTargetChoice"),
      objectId: heatMetalObjectId,
      spellId: heatMetalUnitId,
      casterId: spellCasterId,
    }),
  );
  const touched = answered(
    heated,
    spellObjectContactTargetsFill({
      hole: askedHole(heated, "objectContactTargets"),
      targetIds: input.contactTarget ? [spellTargetId] : [],
    }),
  );
  return {
    session: settledSession(
      input.contactTarget
        ? damaged(touched, [3, 4], input.resistanceDie)
        : touched,
    ),
    currentTurnRole: "caster",
    lastResult: input.contactTarget ? "castContactDamage" : "castNoContact",
  };
}

function trySameTurnRepeat(
  state: HeatMetalRuntimeState,
): HeatMetalRuntimeState {
  expect(
    maybeBonusSpellAct({ session: state.session, spellId: heatMetalUnitId }),
  ).toBeUndefined();
  return { ...state, lastResult: "repeatBlocked" };
}

function endCasterTurn(state: HeatMetalRuntimeState): HeatMetalRuntimeState {
  const result = requireResolved(
    endTurn({ state: state.session.state, actorId: spellCasterId }),
    "Expected Heat Metal caster End Turn to resolve.",
  );
  return {
    session: battleRuntimeSessionForTest({
      ...state.session,
      state: result.state,
    }),
    currentTurnRole: "target",
    lastResult: "endCasterTurn",
  };
}

function endTargetTurn(state: HeatMetalRuntimeState): HeatMetalRuntimeState {
  const result = requireResolved(
    endTurn({ state: state.session.state, actorId: spellTargetId }),
    "Expected Heat Metal target End Turn to resolve.",
  );
  return {
    session: battleRuntimeSessionForTest({
      ...state.session,
      state: result.state,
    }),
    currentTurnRole: "caster",
    lastResult: "endTargetTurn",
  };
}

function repeatHeatMetalDamage(
  state: HeatMetalRuntimeState,
  resistanceDie?: number,
): HeatMetalRuntimeState {
  const act = bonusSpellAct({
    session: state.session,
    spellId: heatMetalUnitId,
  });
  const repeated = begun(openedPlay(state.session), act);
  const touched = answered(
    repeated,
    spellObjectContactTargetsFill({
      hole: askedHole(repeated, "objectContactTargets"),
      targetIds: [spellTargetId],
    }),
  );
  return {
    session: settledSession(damaged(touched, [2, 3], resistanceDie)),
    currentTurnRole: "caster",
    lastResult: "repeatContactDamage",
  };
}

function breakHeatMetalConcentration(
  state: HeatMetalRuntimeState,
): HeatMetalRuntimeState {
  return {
    session: battleRuntimeSessionForTest({
      ...state.session,
      state: breakBattleConcentration(state.session.state, spellCasterId),
    }),
    currentTurnRole: state.currentTurnRole,
    lastResult: "concentrationBroken",
  };
}

function heatMetalProjection(
  state: HeatMetalRuntimeState,
): HeatMetalObjectContactState {
  const caster = requireCombatant(state.session.state, spellCasterId);
  const target = requireCombatant(state.session.state, spellTargetId);
  const effect = caster.activeEffects.find(
    (candidate): candidate is SpellObjectContactDamageActiveEffect =>
      candidate.kind === "spellObjectContactDamage" &&
      candidate.sourceCombatantId === spellCasterId &&
      candidate.objectId === heatMetalObjectId,
  );
  const wards = target.activeEffects.filter(
    (candidate) => candidate.kind === "spellDamageReduction",
  );
  const hasFire = (defense: "resistances" | "vulnerabilities") =>
    target.origin.kind === "statBlock" &&
    target.origin.mechanics[defense].includes("fire");
  const projection = {
    currentTurnRole: state.currentTurnRole,
    actionAvailable: canSpendAction(
      state.session.state.currentTurnResources,
      "magic",
    ),
    bonusActionAvailable:
      state.session.state.currentTurnResources.currentHasBonusAction,
    spellAvailable:
      maybeSpellAct({
        session: state.session,
        spellId: heatMetalUnitId,
        slotLevel: 2,
      }) !== undefined,
    repeatAvailable:
      maybeBonusSpellAct({
        session: state.session,
        spellId: heatMetalUnitId,
      }) !== undefined,
    objectContactEffectActive: effect !== undefined,
    casterConcentrating:
      effect !== undefined &&
      caster.concentration?.sourceProcedureRef === effect.sourceProcedureRef &&
      caster.concentration.effectKind === "spellEffect",
    targetHp: Number(target.hp),
    targetWarded: wards.length > 0,
    wardUsedThisTurn: wards.some(({ usedThisTurn }) => usedThisTurn),
    targetResistsFire: hasFire("resistances"),
    targetVulnerableToFire: hasFire("vulnerabilities"),
    lastResult: state.lastResult,
  };
  expect(projection.casterConcentrating).toBe(
    projection.objectContactEffectActive,
  );
  return projection;
}

function normalizeHeatMetalQuintState(
  raw: unknown,
): HeatMetalObjectContactState {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: heatMetalUnexpectedHole,
  });
  if (protocol.holes.length !== 0) {
    throw new Error("Expected Heat Metal witness holes to be empty.");
  }
  const scenarioResult = heatMetalLastResult(state["qScenarioOutcome"]);
  assertWitnessProtocolConsistentWithScenario({
    label: "Heat Metal object-contact lifecycle",
    scenarioOutcome: scenarioResult,
    protocol,
  });
  return {
    currentTurnRole: heatMetalTurnRole(state["qCurrentTurnRole"]),
    actionAvailable: booleanField(state, "qActionAvailable"),
    bonusActionAvailable: booleanField(state, "qBonusActionAvailable"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    repeatAvailable: booleanField(state, "qRepeatAvailable"),
    objectContactEffectActive: booleanField(
      state,
      "qObjectContactEffectActive",
    ),
    casterConcentrating: booleanField(state, "qCasterConcentrating"),
    targetHp: numberFromQuintInt(state["qTargetHp"], "qTargetHp"),
    targetWarded: booleanField(state, "qTargetWarded"),
    wardUsedThisTurn: booleanField(state, "qWardUsedThisTurn"),
    targetResistsFire: booleanField(state, "qTargetResistsFire"),
    targetVulnerableToFire: booleanField(state, "qTargetVulnerableToFire"),
    lastResult: scenarioResult,
  };
}

function heatMetalUnexpectedHole(raw: unknown): never {
  throw new Error(`Unexpected Heat Metal witness hole ${String(raw)}.`);
}

function compareHeatMetalStates(
  runtime: HeatMetalObjectContactState,
  quint: HeatMetalObjectContactState,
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

function heatMetalTurnRole(raw: unknown): HeatMetalTurnRole {
  if (raw === "caster" || raw === "target") return raw;
  throw new Error(`Unknown Heat Metal turn role: ${String(raw)}.`);
}

function heatMetalLastResult(raw: unknown): HeatMetalLastResult {
  const tag = quintVariantTag(raw, "qScenarioOutcome");
  const value = HEAT_METAL_OBJECT_CONTACT_SCENARIO_OUTCOME_BY_TAG[tag];
  if (value !== undefined) {
    return value;
  }
  throw new Error(`Unknown Heat Metal result: ${tag}.`);
}
