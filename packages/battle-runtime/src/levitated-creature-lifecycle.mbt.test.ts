import { testMovementPath } from "./battle-runtime.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-levitated-creature
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.LEVITATED_CREATURE_LIFECYCLE
// RAW trace:
// - .references/srd-5.2.1/spells.md#Levitate:
//   Concentration up to 10 minutes; one visible creature rises up to 20 feet
//   and remains suspended; unwilling creatures that succeed on a Constitution
//   Saving Throw are unaffected; targets move only by pushing or pulling
//   against a fixed object or surface within reach; the caster can use a Magic
//   Action to move a non-self target that remains within range.
// - .references/srd-5.2.1/rules-glossary.md#Climbing:
//   climbing costs 1 extra foot per foot unless using a Climb Speed.
// - .references/srd-5.2.1/rules-glossary.md#Concentration:
//   effects end when their creator loses Concentration.
// - .references/srd-5.2.1/playing-the-game.md#Movement and Position:
//   Movement is deducted from the creature's movement budget.
// - UBIQUITOUS_LANGUAGE.md: Magic Action, Movement, Concentration,
//   Duration, and Spellcasting.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { movementFeet } from "@dnd/shared/types";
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
  movementFill,
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  maybeSpellAct,
  savingThrowOutcomeFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  levitateUnitId,
  spellCasterId,
  spellTargetId,
  type ActionSpellAct,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  breakBattleConcentration,
  discoverBattleActCandidates,
  discoverBattleActs,
  endTurn,
  settleBattleRuntimeTransaction,
  snapshotBattle,
  type BattleActiveEffect,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import type { BattleActDiscoveryCandidate } from "./battle-state-execution.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

const noAltitude = -1;

const LEVITATE_CREATURE_HOLES = [
  "LevitateAltitudeChange",
  "LevitateInitialRise",
  "Movement",
  "SavingThrowOutcome",
] as const;
type LevitateCreatureHole = (typeof LEVITATE_CREATURE_HOLES)[number];
const LEVITATE_CREATURE_HOLE_SET: ReadonlySet<string> = new Set(
  LEVITATE_CREATURE_HOLES,
);

type LastResult =
  | "init"
  | "needsSave"
  | "unwillingSaveSucceeded"
  | "unwillingSaveFailed"
  | "needsWillingInitialRise"
  | "willingLevitated"
  | "needsTargetMovement"
  | "missingWitnessRejected"
  | "targetMoved"
  | "needsCasterControl"
  | "outOfRangeRejected"
  | "casterControlled"
  | "concentrationBroken"
  | "durationExpired";
const LEVITATED_CREATURE_LIFECYCLE_SCENARIO_OUTCOME_BY_TAG: Readonly<
  Record<string, LastResult>
> = {
  Init: "init",
  NeedsSave: "needsSave",
  UnwillingSaveSucceeded: "unwillingSaveSucceeded",
  UnwillingSaveFailed: "unwillingSaveFailed",
  NeedsWillingInitialRise: "needsWillingInitialRise",
  WillingLevitated: "willingLevitated",
  NeedsTargetMovement: "needsTargetMovement",
  MissingWitnessRejected: "missingWitnessRejected",
  TargetMoved: "targetMoved",
  NeedsCasterControl: "needsCasterControl",
  OutOfRangeRejected: "outOfRangeRejected",
  CasterControlled: "casterControlled",
  ConcentrationBroken: "concentrationBroken",
  DurationExpired: "durationExpired",
};

type LevitateCreatureProjection = {
  readonly actionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly effectActive: boolean;
  readonly casterConcentrating: boolean;
  readonly altitudeFeet: number;
  readonly holes: readonly LevitateCreatureHole[];
  readonly lastResult: LastResult;
};

type LevitateCreatureRuntimeState = {
  readonly battle: BattleRuntimeSession;
  readonly holes: readonly BattleHole[];
  readonly lastResult: LastResult;
};

type LevitateAltitudeControlAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "controlledVerticalSuspensionAltitudeControl";
    }
  >;
};

type MoveAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "move";
    }
  >;
};

const driverSchema = {
  init: {},
  doDiscoverUnwillingSave: {},
  doCastUnwillingSaveSuccess: {},
  doCastUnwillingSaveFailureAt10Feet: {},
  doDiscoverWillingInitialRise: {},
  doCastWillingAt12Feet: {},
  doDiscoverTargetMovement: {},
  doRejectTargetMovementWithoutWitness: {},
  doMoveTargetWithWitnessUp5Feet: {},
  doDiscoverCasterControl: {},
  doRejectOutOfRangeCasterControl: {},
  doControlAltitudeDown10Feet: {},
  doBreakConcentration: {},
  doExpireDuration: {},
  doStutter: {},
} as const;

function createLevitatedCreatureLifecycleDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doDiscoverUnwillingSave: () => {
        state = discoverUnwillingSave(state);
      },
      doCastUnwillingSaveSuccess: () => {
        state = castUnwillingLevitate(
          state,
          true,
          10,
          "unwillingSaveSucceeded",
        );
      },
      doCastUnwillingSaveFailureAt10Feet: () => {
        state = castUnwillingLevitate(state, false, 10, "unwillingSaveFailed");
      },
      doDiscoverWillingInitialRise: () => {
        state = discoverWillingInitialRise(state);
      },
      doCastWillingAt12Feet: () => {
        state = castWillingLevitate(state, 12);
      },
      doDiscoverTargetMovement: () => {
        state = discoverTargetMovement(state);
      },
      doRejectTargetMovementWithoutWitness: () => {
        state = rejectTargetMovementWithoutWitness(state);
      },
      doMoveTargetWithWitnessUp5Feet: () => {
        state = moveTargetWithWitnessUp5Feet(state);
      },
      doDiscoverCasterControl: () => {
        state = discoverCasterControl(state);
      },
      doRejectOutOfRangeCasterControl: () => {
        state = rejectOutOfRangeCasterControl(state);
      },
      doControlAltitudeDown10Feet: () => {
        state = controlAltitudeDown10Feet(state);
      },
      doBreakConcentration: () => {
        state = breakLevitateConcentration(state);
      },
      doExpireDuration: () => {
        state = expireLevitateDuration(state);
      },
      doStutter: () => {},
      getState: () => levitateCreatureProjection(state),
    };
  });
}

const levitateCreatureStateCheck = stateCheck(
  normalizeLevitateCreatureQuintState,
  compareLevitateCreatureStates,
);

describe("Levitate creature lifecycle MBT parity", () => {
  it("projects save-gated suspension and caller-selected altitude", () => {
    const saveHole = discoverUnwillingSave(initialRuntimeState());
    const saved = castUnwillingLevitate(
      saveHole,
      true,
      10,
      "unwillingSaveSucceeded",
    );
    const failed = castUnwillingLevitate(
      saveHole,
      false,
      10,
      "unwillingSaveFailed",
    );
    const willingHole = discoverWillingInitialRise(initialRuntimeState());
    const willing = castWillingLevitate(willingHole, 12);

    expect(levitateCreatureProjection(saved)).toMatchObject({
      effectActive: false,
      casterConcentrating: false,
      altitudeFeet: noAltitude,
      lastResult: "unwillingSaveSucceeded",
    });
    expect(levitateCreatureProjection(failed)).toMatchObject({
      effectActive: true,
      casterConcentrating: true,
      altitudeFeet: 10,
      lastResult: "unwillingSaveFailed",
    });
    expect(levitateCreatureProjection(willing)).toMatchObject({
      effectActive: true,
      casterConcentrating: true,
      altitudeFeet: 12,
      lastResult: "willingLevitated",
    });
  });

  it("projects witnessed target movement and range-gated caster Magic Action control", () => {
    const cast = castWillingLevitate(
      discoverWillingInitialRise(initialRuntimeState()),
      12,
    );
    const moveHole = discoverTargetMovement(cast);
    const rejectedMove = rejectTargetMovementWithoutWitness(moveHole);
    const moved = moveTargetWithWitnessUp5Feet(moveHole);
    const controlHole = discoverCasterControl(moved);
    const outOfRange = rejectOutOfRangeCasterControl(controlHole);
    const controlled = controlAltitudeDown10Feet(controlHole);

    expect(levitateCreatureProjection(rejectedMove)).toMatchObject({
      actionAvailable: true,
      altitudeFeet: 12,
      lastResult: "missingWitnessRejected",
    });
    expect(levitateCreatureProjection(moved)).toMatchObject({
      actionAvailable: true,
      altitudeFeet: 17,
      lastResult: "targetMoved",
    });
    expect(levitateCreatureProjection(outOfRange)).toMatchObject({
      actionAvailable: true,
      altitudeFeet: 17,
      lastResult: "outOfRangeRejected",
    });
    expect(levitateCreatureProjection(controlled)).toMatchObject({
      actionAvailable: false,
      altitudeFeet: 7,
      lastResult: "casterControlled",
    });
  });

  it("cleans up the levitated creature projection on Concentration break and duration expiry", () => {
    const cast = castWillingLevitate(
      discoverWillingInitialRise(initialRuntimeState()),
      12,
    );
    const broken = breakLevitateConcentration(cast);
    const expired = expireLevitateDuration(cast);

    expect(levitateCreatureProjection(broken)).toMatchObject({
      effectActive: false,
      casterConcentrating: false,
      altitudeFeet: noAltitude,
      lastResult: "concentrationBroken",
    });
    expect(levitateCreatureProjection(expired)).toMatchObject({
      actionAvailable: true,
      effectActive: false,
      casterConcentrating: false,
      altitudeFeet: noAltitude,
      lastResult: "durationExpired",
    });
  });

  it(
    "matches the TS reducer slice against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-levitated-creature-lifecycle.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createLevitatedCreatureLifecycleDriver(),
        maxSteps: 6,
        stateCheck: levitateCreatureStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function initialRuntimeState(): LevitateCreatureRuntimeState {
  return {
    battle: spellBattle({
      preparedSpells: [spellRecord(levitateUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    }),
    holes: [],
    lastResult: "init",
  };
}

function discoverUnwillingSave(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const act = levitateActInState(state.battle);
  const target = requireHole(act.initialHoles, "targetChoice");
  const result = resolveBattleSubject({
    state: state.battle.state,
    subject: act.subject,
    fills: [
      spellTargetFill(target, levitateUnitId, spellCasterId, spellTargetId),
    ],
  });
  expect(result).toMatchObject({ tag: "needsHoles" });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected Levitate Constitution Saving Throw hole.");
  }
  return {
    ...state,
    holes: battleResolutionHolesForTest(result),
    lastResult: "needsSave",
  };
}

function castUnwillingLevitate(
  state: LevitateCreatureRuntimeState,
  saveSucceeded: boolean,
  initialRiseFeet: number,
  lastResult: Extract<
    LastResult,
    "unwillingSaveSucceeded" | "unwillingSaveFailed"
  >,
): LevitateCreatureRuntimeState {
  const act = levitateActInState(state.battle);
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetFill = spellTargetFill(
    target,
    levitateUnitId,
    spellCasterId,
    spellTargetId,
  );
  const save = requireHole(state.holes, "savingThrowOutcome");
  const saveFill = savingThrowOutcomeFill(save, [
    { targetId: spellTargetId, succeeded: saveSucceeded },
  ]);
  const resolved = saveSucceeded
    ? requireResolved(
        resolveBattleSubject({
          state: state.battle.state,
          subject: act.subject,
          fills: [targetFill, saveFill],
        }),
        "Expected successful Levitate save to resolve without suspension.",
      )
    : resolveUnwillingFailedSaveWithInitialRise(
        state.battle.state,
        act,
        targetFill,
        saveFill,
        initialRiseFeet,
      );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: resolved.state,
    }),
    holes: [],
    lastResult,
  };
}

function resolveUnwillingFailedSaveWithInitialRise(
  battle: BattleState,
  act: ActionSpellAct,
  targetFill: BattleFill,
  saveFill: BattleFill,
  initialRiseFeet: number,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  const needsInitialRise = resolveBattleSubject({
    state: battle,
    subject: act.subject,
    fills: [targetFill, saveFill],
  });
  expect(needsInitialRise).toMatchObject({ tag: "needsHoles" });
  if (needsInitialRise.tag !== "needsHoles") {
    throw new Error("Expected Levitate initial-rise hole after failed save.");
  }
  const initialRise = requireHole(
    battleResolutionHolesForTest(needsInitialRise),
    "controlledVerticalSuspensionInitialRise",
  );
  return requireResolved(
    resolveBattleSubject({
      state: battle,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        controlledVerticalSuspensionInitialRiseFill(
          initialRise,
          initialRiseFeet,
        ),
      ],
    }),
    "Expected failed Levitate save with selected initial rise to resolve.",
  );
}

function discoverWillingInitialRise(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const act = levitateActInState(state.battle);
  const target = requireHole(act.initialHoles, "targetChoice");
  const result = resolveBattleSubject({
    state: state.battle.state,
    subject: act.subject,
    fills: [
      knownWillingSpellTargetFill(
        target,
        levitateUnitId,
        spellCasterId,
        spellTargetId,
      ),
    ],
  });
  expect(result).toMatchObject({ tag: "needsHoles" });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected Levitate initial-rise hole.");
  }
  return {
    ...state,
    holes: battleResolutionHolesForTest(result),
    lastResult: "needsWillingInitialRise",
  };
}

function castWillingLevitate(
  state: LevitateCreatureRuntimeState,
  initialRiseFeet: number,
): LevitateCreatureRuntimeState {
  const act = levitateActInState(state.battle);
  const target = requireHole(act.initialHoles, "targetChoice");
  const initialRise = requireHole(
    state.holes,
    "controlledVerticalSuspensionInitialRise",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
        controlledVerticalSuspensionInitialRiseFill(
          initialRise,
          initialRiseFeet,
        ),
      ],
    }),
    "Expected willing Levitate with selected initial rise to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: resolved.state,
    }),
    holes: [],
    lastResult: "willingLevitated",
  };
}

function discoverTargetMovement(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const battle = advanceToTargetTurnForLevitate(state.battle.state);
  const act = moveActInState(battle);
  return {
    ...state,
    battle: battleRuntimeSessionForTest({ ...state.battle, state: battle }),
    holes: act.initialHoles,
    lastResult: "needsTargetMovement",
  };
}

function rejectTargetMovementWithoutWitness(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const movement = requireHole(state.holes, "movement");
  const result = resolveBattleSubject({
    state: state.battle.state,
    subject: moveActInState(state.battle.state).subject,
    fills: [
      movementFill(movement, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  expect(result).toMatchObject({ tag: "invalid" });
  return {
    ...state,
    holes: [],
    lastResult: "missingWitnessRejected",
  };
}

function moveTargetWithWitnessUp5Feet(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const movement = requireHole(state.holes, "movement");
  const effect = requireLevitateCreatureEffect(state.battle.state);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: moveActInState(state.battle.state).subject,
      fills: [
        movementFill(movement, {
          // SRD 5.2.1 Levitate: the target moves as if climbing, so rising 5
          // feet costs 10.
          path: testMovementPath({ distanceFeet: 5, activity: "climbing" }),
          provokedOpportunityAttacks: [],
          controlledVerticalSuspensionMovement: {
            kind: "controlledVerticalSuspensionMovement",
            effectRef: effect.effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: effect.sourceProcedureRef,
            fixedObjectOrSurfaceWithinReach: true,
            altitudeChange: {
              direction: "up",
              distanceFeet: movementFeet(5),
            },
          },
        }),
      ],
    }),
    "Expected witnessed Levitate target movement to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: resolved.state,
    }),
    holes: [],
    lastResult: "targetMoved",
  };
}

function discoverCasterControl(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const battle = advanceToCasterControlTurn(state.battle.state);
  const act = controlledVerticalSuspensionAltitudeControlActInState(battle);
  return {
    ...state,
    battle: battleRuntimeSessionForTest({ ...state.battle, state: battle }),
    holes: act.initialHoles,
    lastResult: "needsCasterControl",
  };
}

function rejectOutOfRangeCasterControl(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const hole = requireHole(
    state.holes,
    "controlledVerticalSuspensionAltitudeChange",
  );
  const result = resolveBattleSubject({
    state: state.battle.state,
    subject: controlledVerticalSuspensionAltitudeControlActInState(
      state.battle.state,
    ).subject,
    fills: [controlledVerticalSuspensionAltitudeChangeFill(hole, "up", 10, [])],
  });
  expect(result).toMatchObject({ tag: "invalid" });
  return {
    ...state,
    holes: [],
    lastResult: "outOfRangeRejected",
  };
}

function controlAltitudeDown10Feet(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const hole = requireHole(
    state.holes,
    "controlledVerticalSuspensionAltitudeChange",
  );
  const effect = requireLevitateCreatureEffect(state.battle.state);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: controlledVerticalSuspensionAltitudeControlActInState(
        state.battle.state,
      ).subject,
      fills: [
        controlledVerticalSuspensionAltitudeChangeFill(hole, "down", 10, [
          {
            kind: "controlledVerticalSuspensionTargetWithinRange",
            effectRef: effect.effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: effect.sourceProcedureRef,
            targetId: spellTargetId,
            rangeFeet: movementFeet(60),
          },
        ]),
      ],
    }),
    "Expected range-witnessed Levitate caster altitude control to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: resolved.state,
    }),
    holes: [],
    lastResult: "casterControlled",
  };
}

function requireLevitateCreatureEffect(
  state: BattleState,
): Extract<
  BattleActiveEffect,
  { readonly kind: "controlledVerticalSuspension" }
> {
  const effect = requireCombatant(state, spellTargetId).activeEffects.find(
    (candidate) => candidate.kind === "controlledVerticalSuspension",
  );
  if (effect === undefined) {
    throw new Error("Expected active Levitate creature effect.");
  }
  return effect;
}

function breakLevitateConcentration(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: breakBattleConcentration(state.battle.state, spellCasterId),
    }),
    holes: [],
    lastResult: "concentrationBroken",
  };
}

function expireLevitateDuration(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureRuntimeState {
  const target = requireCombatant(state.battle.state, spellTargetId);
  const nearlyExpired: BattleState = {
    ...state.battle.state,
    combatants: new Map(state.battle.state.combatants).set(spellTargetId, {
      ...target,
      activeEffects: target.activeEffects.map((effect) =>
        effect.kind === "controlledVerticalSuspension" &&
        effect.expiresAt.kind === "concentration"
          ? {
              ...effect,
              expiresAt: {
                ...effect.expiresAt,
                durationTicks: elapsedTimeTicks(1),
              },
            }
          : effect,
      ),
    }),
  };
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: advanceToNextCasterTurn(nearlyExpired),
    }),
    holes: [],
    lastResult: "durationExpired",
  };
}

function levitateActInState(session: BattleRuntimeSession): ActionSpellAct {
  const act = maybeSpellAct({
    session,
    spellId: levitateUnitId,
    slotLevel: 2,
  });
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error("Expected Levitate spell act.");
  }
  return act;
}

function moveActInState(state: BattleState): MoveAct {
  const act = discoverBattleActCandidates(state).find(isTargetMoveAct);
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error("Expected movement act.");
  }
  return act;
}

function controlledVerticalSuspensionAltitudeControlActInState(
  state: BattleState,
): LevitateAltitudeControlAct {
  const act = discoverBattleActCandidates(state).find(
    isLevitateAltitudeControlAct,
  );
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error("Expected Levitate altitude-control act.");
  }
  return act;
}

function isTargetMoveAct(
  candidate: BattleActDiscoveryCandidate,
): candidate is MoveAct {
  return (
    candidate.subject.tag === "runtimeCommand" &&
    candidate.subject.command === "move" &&
    candidate.subject.actorId === spellTargetId
  );
}

function isLevitateAltitudeControlAct(
  candidate: BattleActDiscoveryCandidate,
): candidate is LevitateAltitudeControlAct {
  return (
    candidate.subject.tag === "runtimeCommand" &&
    candidate.subject.command === "controlledVerticalSuspensionAltitudeControl"
  );
}

function controlledVerticalSuspensionAltitudeChangeFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "controlledVerticalSuspensionAltitudeChange" }
  >,
  direction: "up" | "down",
  distanceFeet: number,
  spatialFacts: Extract<
    BattleFill,
    { readonly kind: "controlledVerticalSuspensionAltitudeChange" }
  >["spatialFacts"],
): Extract<
  BattleFill,
  { readonly kind: "controlledVerticalSuspensionAltitudeChange" }
> {
  return {
    kind: "controlledVerticalSuspensionAltitudeChange",
    holeId: hole.holeId,
    value: { direction, distanceFeet: movementFeet(distanceFeet) },
    spatialFacts,
  };
}

function controlledVerticalSuspensionInitialRiseFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "controlledVerticalSuspensionInitialRise" }
  >,
  distanceFeet: number,
): Extract<
  BattleFill,
  { readonly kind: "controlledVerticalSuspensionInitialRise" }
> {
  return {
    kind: "controlledVerticalSuspensionInitialRise",
    holeId: hole.holeId,
    value: { distanceFeet: movementFeet(distanceFeet) },
  };
}

function advanceToTargetTurnForLevitate(state: BattleState): BattleState {
  if (discoverBattleActCandidates(state).some(isTargetMoveAct)) {
    return state;
  }
  return requireResolved(
    endTurn({ state, actorId: spellCasterId }),
    "Expected caster turn to end before target movement.",
  ).state;
}

function advanceToCasterControlTurn(state: BattleState): BattleState {
  if (discoverBattleActCandidates(state).some(isLevitateAltitudeControlAct)) {
    return state;
  }
  if (discoverBattleActCandidates(state).some(isTargetMoveAct)) {
    return requireResolved(
      endTurn({ state, actorId: spellTargetId }),
      "Expected target turn to end before caster control.",
    ).state;
  }
  return advanceToNextCasterTurn(state);
}

function advanceToNextCasterTurn(state: BattleState): BattleState {
  const targetTurn = requireResolved(
    endTurn({ state, actorId: spellCasterId }),
    "Expected caster turn to end.",
  );
  return requireResolved(
    endTurn({ state: targetTurn.state, actorId: spellTargetId }),
    "Expected target turn to end.",
  ).state;
}

function levitateCreatureProjection(
  state: LevitateCreatureRuntimeState,
): LevitateCreatureProjection {
  const target = requireCombatant(state.battle.state, spellTargetId);
  const effect = target.activeEffects.find(
    (candidate) => candidate.kind === "controlledVerticalSuspension",
  );
  return {
    actionAvailable: canSpendAction(
      state.battle.state.currentTurnResources,
      "magic",
    ),
    spellAvailable:
      maybeSpellAct({
        session: state.battle,
        spellId: levitateUnitId,
        slotLevel: 2,
      }) !== undefined,
    effectActive: effect !== undefined,
    casterConcentrating:
      requireCombatant(state.battle.state, spellCasterId).concentration !==
      null,
    altitudeFeet:
      effect === undefined ? noAltitude : Number(effect.altitudeFeet),
    holes: battleHolesToLevitateCreatureHoles(state.holes),
    lastResult: state.lastResult,
  };
}

function battleHolesToLevitateCreatureHoles(
  holes: readonly BattleHole[],
): readonly LevitateCreatureHole[] {
  return holes
    .map((hole) => {
      if (hole.kind === "savingThrowOutcome") {
        return "SavingThrowOutcome";
      }
      if (hole.kind === "controlledVerticalSuspensionInitialRise") {
        return "LevitateInitialRise";
      }
      if (hole.kind === "movement") {
        return "Movement";
      }
      if (hole.kind === "controlledVerticalSuspensionAltitudeChange") {
        return "LevitateAltitudeChange";
      }
      throw new Error(`Unexpected Levitate creature hole ${hole.kind}.`);
    })
    .sort();
}

function normalizeLevitateCreatureQuintState(
  raw: unknown,
): LevitateCreatureProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: levitateCreatureHole,
    compareHoles: (left, right) => left.localeCompare(right),
  });
  const scenarioResult = lastResult(state["qScenarioOutcome"]);
  assertWitnessProtocolConsistentWithScenario({
    label: "Levitate creature lifecycle",
    scenarioOutcome: scenarioResult,
    protocol,
  });
  return {
    actionAvailable: booleanField(state, "qActionAvailable"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    effectActive: booleanField(state, "qEffectActive"),
    casterConcentrating: booleanField(state, "qCasterConcentrating"),
    altitudeFeet: numberFromQuintInt(state["qAltitudeFeet"], "qAltitudeFeet"),
    holes: protocol.holes,
    lastResult: scenarioResult,
  };
}

function compareLevitateCreatureStates(
  runtime: LevitateCreatureProjection,
  quint: LevitateCreatureProjection,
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

function levitateCreatureHole(raw: unknown): LevitateCreatureHole {
  if (typeof raw === "string" && LEVITATE_CREATURE_HOLE_SET.has(raw)) {
    return raw as LevitateCreatureHole;
  }
  throw new Error(`Unknown Levitate creature hole: ${String(raw)}.`);
}

function lastResult(raw: unknown): LastResult {
  const tag = quintVariantTag(raw, "qScenarioOutcome");
  const value = LEVITATED_CREATURE_LIFECYCLE_SCENARIO_OUTCOME_BY_TAG[tag];
  if (value !== undefined) {
    return value;
  }
  throw new Error(`Unknown Levitate creature result: ${tag}.`);
}

type SelfMovementResult =
  | "init"
  | "accepted"
  | "refused"
  | "climbed"
  | "turn"
  | "recast";

type SelfMovementState = {
  readonly battle: BattleRuntimeSession;
  readonly lastResult: SelfMovementResult;
};

type SelfMovementProjection = {
  readonly altitudeFeet: number;
  readonly verticalPathFeet: number;
  readonly ordinaryMovementFeet: number;
  readonly actionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly lastResult: string;
};

function selfEffect(state: BattleState) {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (candidate) => candidate.kind === "controlledVerticalSuspension",
  );
  if (effect === undefined) throw new Error("Expected self Levitate effect.");
  return effect;
}

function selfCast(battle: BattleRuntimeSession): BattleRuntimeSession {
  const act = levitateActInState(battle);
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetFill = knownWillingSpellTargetFill(
    target,
    levitateUnitId,
    spellCasterId,
    spellCasterId,
  );
  const needsRise = settleBattleRuntimeTransaction({
    session: battle,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [targetFill],
    },
  });
  expect(needsRise).toMatchObject({ tag: "needsHoles" });
  if (
    needsRise.tag !== "needsHoles" ||
    needsRise.resolution.envelope.frontier.kind !== "holes"
  ) {
    throw new Error("Expected self Levitate initial-rise question.");
  }
  const initialRise = requireHole(
    needsRise.resolution.envelope.frontier.holes,
    "controlledVerticalSuspensionInitialRise",
  );
  const result = settleBattleRuntimeTransaction({
    session: needsRise.resolution.session,
    transaction: needsRise.transaction,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [controlledVerticalSuspensionInitialRiseFill(initialRise, 20)],
    },
  });
  expect(result).toMatchObject({ tag: "settled" });
  if (result.tag !== "settled")
    throw new Error("Expected self Levitate initial rise to settle.");
  return result.session;
}

function initialSelfMovementState(): SelfMovementState {
  return {
    battle: selfCast(
      spellBattle({
        preparedSpells: [spellRecord(levitateUnitId)],
        spellSlots: [{ spellLevel: 2, count: 2 }],
      }),
    ),
    lastResult: "init",
  };
}

function selfMove(
  state: SelfMovementState,
  directionUp: boolean,
  distanceFeet: number,
  climbing = false,
): SelfMovementState {
  const before = snapshotBattle(state.battle.state);
  const act = discoverBattleActs(state.battle).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "move" &&
      candidate.subject.actorId === spellCasterId,
  );
  if (act === undefined) {
    expect(snapshotBattle(state.battle.state)).toEqual(before);
    return { ...state, lastResult: "refused" };
  }
  const movement = requireHole(act.initialHoles, "movement");
  const request = movement.factRequests.find(
    (candidate) => candidate.kind === "controlledVerticalSuspensionMovement",
  );
  if (request === undefined)
    throw new Error("Expected the movement question's suspension request.");
  const binding = {
    kind: request.kind,
    effectRef: request.effectRef,
    sourceCombatantId: request.sourceCombatantId,
    sourceProcedureRef: request.sourceProcedureRef,
  };
  const result = settleBattleRuntimeTransaction({
    session: state.battle,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [
        movementFill(movement, {
          path: testMovementPath({
            distanceFeet,
            ...(climbing ? { activity: "climbing" as const } : {}),
          }),
          provokedOpportunityAttacks: [],
          controlledVerticalSuspensionMovement: climbing
            ? { ...binding, fixedObjectOrSurfaceWithinReach: true }
            : {
                ...binding,
                movementMode: "selfAltitude",
                altitudeChange: {
                  direction: directionUp ? "up" : "down",
                  distanceFeet: movementFeet(distanceFeet),
                },
              },
        }),
      ],
    },
  });
  if (result.tag === "invalid") {
    expect(result.resolution.envelope.checkpoint).toEqual(before);
    expect(result.resolution.session).toBe(state.battle);
    expect(snapshotBattle(state.battle.state)).toEqual(before);
    return { ...state, lastResult: "refused" };
  }
  expect(result).toMatchObject({ tag: "settled" });
  if (result.tag !== "settled")
    throw new Error("Expected completed self movement or atomic refusal.");
  return {
    battle: result.session,
    lastResult: climbing ? "climbed" : "accepted",
  };
}

function selfNextTurn(state: SelfMovementState): SelfMovementState {
  let battle = state.battle;
  for (const actorId of [spellCasterId, spellTargetId]) {
    const result = settleBattleRuntimeTransaction({
      session: battle,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: { tag: "runtimeCommand", command: "endTurn", actorId },
        fills: [],
      },
    });
    if (result.tag !== "settled")
      throw new Error("Expected own turn to renew after both turns end.");
    battle = result.session;
  }
  return { battle, lastResult: "turn" };
}

function selfRecast(state: SelfMovementState): SelfMovementState {
  const previous = selfEffect(state.battle.state).effectRef;
  const battle = selfCast(state.battle);
  expect(selfEffect(battle.state).effectRef).not.toBe(previous);
  return { battle, lastResult: "recast" };
}

function selfMovementProjection(
  state: SelfMovementState,
): SelfMovementProjection {
  return {
    altitudeFeet: Number(selfEffect(state.battle.state).altitudeFeet),
    verticalPathFeet: Number(
      state.battle.state.currentTurnResources.selfAltitudeMovementSpentFeet ??
        0,
    ),
    ordinaryMovementFeet: Number(
      requireCombatant(state.battle.state, spellCasterId).movementSpentFeet,
    ),
    actionAvailable: canSpendAction(
      state.battle.state.currentTurnResources,
      "magic",
    ),
    spellAvailable:
      maybeSpellAct({
        session: state.battle,
        spellId: levitateUnitId,
        slotLevel: 2,
      }) !== undefined,
    lastResult: state.lastResult,
  };
}

function selfQuintProjection(raw: unknown): SelfMovementProjection {
  const scenario = quintRecordField(
    quintRecordField(quintStateRecord(raw), "qState"),
    "selfScenario",
  );
  const movement = quintRecordField(scenario, "movement");
  const actionAvailable = booleanField(scenario, "actionAvailable");
  const outcome = scenario["lastResult"];
  if (typeof outcome !== "string")
    throw new Error("Expected self movement result.");
  return {
    altitudeFeet: numberFromQuintInt(movement["altitudeFeet"], "altitudeFeet"),
    verticalPathFeet: numberFromQuintInt(
      movement["verticalPathFeet"],
      "verticalPathFeet",
    ),
    ordinaryMovementFeet: numberFromQuintInt(
      movement["ordinaryMovementFeet"],
      "ordinaryMovementFeet",
    ),
    actionAvailable,
    spellAvailable:
      actionAvailable &&
      numberFromQuintInt(scenario["recasts"], "recasts") === 0,
    lastResult: outcome,
  };
}

const selfDriverSchema = {
  initSelf: {},
  doSelfMove: {
    directionUp: mbtPickSchemas.bool,
    distanceFeet: mbtPickSchemas.int,
  },
  doSelfClimb: { distanceFeet: mbtPickSchemas.int },
  doSelfNextTurn: {},
  doSelfRecast: {},
} as const;

function createSelfMovementDriver() {
  return defineDriver(selfDriverSchema, () => {
    let state = initialSelfMovementState();
    return {
      initSelf: () => {
        state = initialSelfMovementState();
      },
      doSelfMove: ({ directionUp, distanceFeet }) => {
        state = selfMove(state, directionUp, distanceFeet);
      },
      doSelfClimb: ({ distanceFeet }) => {
        state = selfMove(state, true, distanceFeet, true);
      },
      doSelfNextTurn: () => {
        state = selfNextTurn(state);
      },
      doSelfRecast: () => {
        state = selfRecast(state);
      },
      getState: () => selfMovementProjection(state),
    };
  });
}

function createSelfBoundaryDriver() {
  return defineDriver(
    {
      initSelf: {},
      doSelfBoundaryUp15: {},
      doSelfBoundaryReject10: {},
      doSelfBoundaryDown5: {},
      doSelfBoundaryNextTurn: {},
      doSelfBoundaryUp20: {},
      doSelfBoundaryStutter: {},
    } as const,
    () => {
      let state = initialSelfMovementState();
      return {
        initSelf: () => {
          state = initialSelfMovementState();
        },
        doSelfBoundaryUp15: () => {
          state = selfMove(state, true, 15);
        },
        doSelfBoundaryReject10: () => {
          state = selfMove(state, false, 10);
        },
        doSelfBoundaryDown5: () => {
          state = selfMove(state, false, 5);
        },
        doSelfBoundaryNextTurn: () => {
          state = selfNextTurn(state);
        },
        doSelfBoundaryUp20: () => {
          state = selfMove(state, true, 20);
        },
        doSelfBoundaryStutter: () => {},
        getState: () => selfMovementProjection(state),
      };
    },
  );
}

const selfMovementStateCheck = stateCheck(
  selfQuintProjection,
  (spec, implementation) => {
    expect(implementation).toEqual(spec);
    return true;
  },
);

describe("self Levitate turn allowance MBT parity", () => {
  it("refuses 15 up plus 10 down atomically, permits 15 plus 5 and resets next turn", () => {
    const up = selfMove(initialSelfMovementState(), true, 15);
    expect(selfMovementProjection(up)).toMatchObject({
      altitudeFeet: 35,
      verticalPathFeet: 15,
      ordinaryMovementFeet: 15,
      lastResult: "accepted",
    });
    const refused = selfMove(up, false, 10);
    expect(selfMovementProjection(refused)).toMatchObject({
      altitudeFeet: 35,
      verticalPathFeet: 15,
      ordinaryMovementFeet: 15,
      lastResult: "refused",
    });
    const down = selfMove(refused, false, 5);
    expect(selfMovementProjection(down)).toMatchObject({
      altitudeFeet: 30,
      verticalPathFeet: 20,
      ordinaryMovementFeet: 20,
      lastResult: "accepted",
    });
    const next = selfNextTurn(down);
    expect(selfMovementProjection(next)).toMatchObject({
      altitudeFeet: 30,
      verticalPathFeet: 0,
      ordinaryMovementFeet: 0,
      lastResult: "turn",
    });
    expect(selfMovementProjection(selfMove(next, true, 20))).toMatchObject({
      altitudeFeet: 50,
      verticalPathFeet: 20,
      ordinaryMovementFeet: 20,
      lastResult: "accepted",
    });
  });

  it("replacement casting keeps the spent absolute vertical allowance", () => {
    const up = selfMove(selfNextTurn(initialSelfMovementState()), true, 15);
    const recast = selfRecast(up);
    expect(selfMovementProjection(recast)).toMatchObject({
      altitudeFeet: 20,
      verticalPathFeet: 15,
      ordinaryMovementFeet: 15,
      lastResult: "recast",
    });
    expect(selfMovementProjection(selfMove(recast, false, 10))).toMatchObject({
      altitudeFeet: 20,
      verticalPathFeet: 15,
      ordinaryMovementFeet: 15,
      lastResult: "refused",
    });
    expect(selfMovementProjection(selfMove(recast, false, 5))).toMatchObject({
      altitudeFeet: 15,
      verticalPathFeet: 20,
      ordinaryMovementFeet: 20,
      lastResult: "accepted",
    });
  });

  it("keeps ordinary Speed separate from the vertical allowance", () => {
    const climbed = selfMove(initialSelfMovementState(), true, 10, true);
    expect(selfMovementProjection(climbed)).toMatchObject({
      altitudeFeet: 20,
      verticalPathFeet: 0,
      ordinaryMovementFeet: 20,
      lastResult: "climbed",
    });
    expect(selfMovementProjection(selfMove(climbed, true, 15))).toMatchObject({
      altitudeFeet: 20,
      verticalPathFeet: 0,
      ordinaryMovementFeet: 20,
      lastResult: "refused",
    });
    expect(selfMovementProjection(selfMove(climbed, true, 10))).toMatchObject({
      altitudeFeet: 30,
      verticalPathFeet: 10,
      ordinaryMovementFeet: 30,
      lastResult: "accepted",
    });
  });

  it(
    "replays the independent 15 plus 10 refusal and next-turn boundary",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-levitated-creature-lifecycle.mbt.qnt",
        ),
        init: "initSelf",
        step: "stepSelfBoundary",
        driver: createSelfBoundaryDriver(),
        maxSteps: 5,
        stateCheck: selfMovementStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "matches independent absolute-distance semantics at bounded random seeds",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-levitated-creature-lifecycle.mbt.qnt",
        ),
        init: "initSelf",
        step: "stepSelf",
        driver: createSelfMovementDriver(),
        maxSteps: 8,
        stateCheck: selfMovementStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
