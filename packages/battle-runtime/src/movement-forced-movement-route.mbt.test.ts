import {
  executeCompelledFleeMovementFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  resolveBattleSubject,
  targetFill as chosenTargetFill,
} from "./battle-runtime.test-support.ts";
import { describe, expect, it } from "vitest";
import {
  battleReducerStartRouteEvent,
  discoverBattleActCandidates,
  endTurn,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import {
  decodeReducerRoute,
  defineDriver,
  quintField,
  quintList,
  quintVariantMappedValue,
  quintVariantTag,
  quintStateRecord,
  reducerRouteDiscoverBattleActs,
  reducerRouteResolveBattleSubject,
  reducerRouteResolveBattleSubjectWithoutFill,
  reducerRouteStartBattle,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  movementCompelledMovementSpellBattle,
  spellRecord,
  actionSpellAct,
  requireHole,
  requireResultHole,
  savingThrowOutcomeFill,
  targetId,
  damageRollFillWithGroups,
  movementFill,
  casterId,
  executeCompelledFleeAct,
  bonusActionDashSpellAct,
  rovingBattle,
  moveAct,
  fastMovementBattle,
  monkUnarmoredMovementBattle,
  withReducerRouteEvents,
} from "./movement-forced-movement.test-support.ts";

type DashAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "dash" }
  >;
};

type MovementCompelledMovementRouteProjection = {
  readonly route: readonly ReducerRouteEvent[];
};

type MovementPresentationResourceFact =
  | "movementReplacementFixedBudgetSpend"
  | "movementReplacementDistanceProjection"
  | "forcedMovementNoOwnMovementResource"
  | "forcedMovementDistanceProjection";

type MovementPresentationTableFact =
  | "tableSuppliedMovementPathWitness"
  | "landingSpacePresentationWitness"
  | "directionAwayFromSourcePresentationWitness"
  | "areaGeometryPresentationWitness"
  | "audibleEffectPresentationWitness";

type MovementPresentationObjectBoundaryFact =
  | "objectUnsecuredBoundary"
  | "objectEntirelyWithinAreaBoundary"
  | "objectPushProjection";

type MovementReplacementLandingOutcomeFact =
  | "landingAcceptedNoCheck"
  | "landingAcceptedDifficultTerrainAcrobaticsPassed"
  | "landingAcceptedDifficultTerrainAcrobaticsFailedProne"
  | "landingRejectedIllegal";

type MovementPresentationRouteFact =
  | {
      readonly kind: "resource";
      readonly resource: MovementPresentationResourceFact;
    }
  | {
      readonly kind: "tablePresentation";
      readonly presentation: MovementPresentationTableFact;
    }
  | {
      readonly kind: "objectBoundary";
      readonly boundary: MovementPresentationObjectBoundaryFact;
    }
  | {
      readonly kind: "landingOutcome";
      readonly outcome: MovementReplacementLandingOutcomeFact;
    };

type MovementPresentationRouteProjection = {
  readonly route: readonly ReducerRouteEvent[];
  readonly facts: readonly MovementPresentationRouteFact[];
};

const movementCompelledMovementRouteDriverSchema = {
  init: {},
  doDissonantWhispersForcedReactionMovement: {},
  doCommandFleeTargetTurn: {},
  doExpeditiousRetreatImmediateDash: {},
  doRangerRovingClimbSwimMovement: {},
  doBarbarianFastMovementDash: {},
  doMonkUnarmoredMovementDash: {},
} as const;

const movementPresentationRouteDriverSchema = {
  init: {},
  doRouteMovementReplacementLandingAcceptedNoCheck: {},
  doRouteMovementReplacementLandingAcceptedDifficultTerrainAcrobaticsPassed: {},
  doRouteMovementReplacementLandingAcceptedDifficultTerrainAcrobaticsFailedProne:
    {},
  doRouteMovementReplacementLandingRejectedIllegal: {},
  doRouteForcedCreatureMovementPresentation: {},
  doRouteObjectPushPresentation: {},
} as const;

describe("Movement and forced movement substrate route MBT", () => {
  it(
    "routes movement, compelled movement, and special-speed substrates",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-movement-forced-movement-selected-identity.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createMovementCompelledMovementRouteDriver(),
        maxSteps: 1,
        stateCheck: movementCompelledMovementRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes movement replacement, forced movement, and object-push presentation through generic facts",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-movement-presentation.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createMovementPresentationRouteDriver(),
        maxSteps: 1,
        stateCheck: movementPresentationRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

describe("Movement and compelled movement public reducer route replay", () => {
  it("observes copied movement substrate qRoute through public reducer entrypoints", () => {
    expect(replayDissonantWhispersForcedReactionMovementRoute()).toEqual(
      movementCompelledMovementRouteProjection(
        "doDissonantWhispersForcedReactionMovement",
      ),
    );
    expect(replayCommandFleeTargetTurnRoute()).toEqual(
      movementCompelledMovementRouteProjection("doCommandFleeTargetTurn"),
    );
    expect(replayExpeditiousRetreatImmediateDashRoute()).toEqual(
      movementCompelledMovementRouteProjection(
        "doExpeditiousRetreatImmediateDash",
      ),
    );
    expect(replayRangerRovingSpecialSpeedMovementRoute()).toEqual(
      movementCompelledMovementRouteProjection(
        "doRangerRovingClimbSwimMovement",
      ),
    );
    expect(replayBarbarianFastMovementDashRoute()).toEqual(
      movementCompelledMovementRouteProjection("doBarbarianFastMovementDash"),
    );
    expect(replayMonkUnarmoredMovementDashRoute()).toEqual(
      movementCompelledMovementRouteProjection("doMonkUnarmoredMovementDash"),
    );
  });
});

type MovementCompelledMovementRouteAction = Exclude<
  keyof typeof movementCompelledMovementRouteDriverSchema,
  "init" | "step"
>;

function movementCompelledMovementRouteProjection(
  actionName: MovementCompelledMovementRouteAction,
): readonly ReducerRouteEvent[] {
  const driver = createMovementCompelledMovementRouteDriver()();
  driver.actions.init.handler({});
  driver.actions[actionName].handler({});
  if (driver.getState === undefined) {
    throw new Error("Expected movement forced movement route driver state.");
  }
  return driver.getState().route;
}

function replayDissonantWhispersForcedReactionMovementRoute(): readonly BattleReducerRouteEvent[] {
  const state = movementCompelledMovementSpellBattle({
    sourceClassName: "bard",
    preparedSpells: [spellRecord("dissonant_whispers")],
    targetHp: 30,
    targetMaxHp: 30,
  });
  const act = actionSpellAct(state, "dissonant_whispers");
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetFill = chosenTargetFill(target, targetId);
  const savingThrow = requireResultHole(
    resolveBattleSubject({ state, subject: act.subject, fills: [targetFill] }),
    "savingThrowOutcome",
  );
  const saveFill = savingThrowOutcomeFill(savingThrow, [
    { targetId, succeeded: false, withoutRoll: true as const },
  ]);
  const damageRoll = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill, saveFill],
    }),
    "rolledDice",
  );
  const damageFill = damageRollFillWithGroups(damageRoll, [[3, 4, 5]]);
  const movement = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill, saveFill, damageFill],
    }),
    "movement",
  );
  const moved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetFill,
      saveFill,
      damageFill,
      movementFill(movement, {
        distanceFeet: 30,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  requireResolvedRouteResult(moved, "Dissonant Whispers forced movement");
  return [
    battleReducerStartRouteEvent(),
    ...routeEventsOfMovementSubstrate(act, "Dissonant Whispers discovery"),
    ...routeEventsOfMovementSubstrate(moved, "Dissonant Whispers movement"),
  ];
}

function replayCommandFleeTargetTurnRoute(): readonly BattleReducerRouteEvent[] {
  const state = movementCompelledMovementSpellBattle({
    sourceClassName: "cleric",
    preparedSpells: [spellRecord("command")],
  });
  const act = actionSpellAct(state, "command");
  const target = requireHole(act.initialHoles, "spellTargetList");
  const commandOption = requireHole(
    act.initialHoles,
    "compelledBehaviorOptionChoice",
  );
  const targetFill = spellTargetListFill(target, casterId, "command", [
    targetId,
  ]);
  const optionFill: Extract<
    BattleFill,
    { readonly kind: "compelledBehaviorOptionChoice" }
  > = {
    kind: "compelledBehaviorOptionChoice",
    holeId: commandOption.holeId,
    value: "flee",
  };
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill, optionFill],
  });
  const savingThrow = requireResultHole(awaitingSave, "savingThrowOutcome");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetFill,
      optionFill,
      savingThrowOutcomeFill(savingThrow, [
        { targetId, succeeded: false, withoutRoll: true as const },
      ]),
    ],
  });
  requireResolvedRouteResult(cast, "Command cast");
  const targetTurn = endTurn({ state: cast.state, actorId: casterId });
  requireResolvedRouteResult(targetTurn, "Command caster End Turn");
  const flee = executeCompelledFleeAct(targetTurn.state);
  const movement = requireHole(flee.initialHoles, "movement");
  const moved = resolveBattleSubject({
    state: targetTurn.state,
    subject: flee.subject,
    fills: [
      executeCompelledFleeMovementFill(movement, {
        distanceFeet: 30,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  requireResolvedRouteResult(moved, "Command Flee movement");
  return [
    battleReducerStartRouteEvent(),
    ...routeEventsOfMovementSubstrate(awaitingSave, "Command Flee discovery"),
    ...routeEventsOfMovementSubstrate(moved, "Command Flee movement"),
  ];
}

function replayExpeditiousRetreatImmediateDashRoute(): readonly BattleReducerRouteEvent[] {
  const state = movementCompelledMovementSpellBattle({
    sourceClassName: "wizard",
    preparedSpells: [spellRecord("expeditious_retreat")],
  });
  const act = bonusActionDashSpellAct(state, "expeditious_retreat");
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [],
  });
  requireResolvedRouteResult(resolved, "Expeditious Retreat Dash");
  return [
    battleReducerStartRouteEvent(),
    ...routeEventsOfMovementSubstrate(act, "Expeditious Retreat discovery"),
    ...routeEventsOfMovementSubstrate(
      resolved,
      "Expeditious Retreat resolution",
    ),
  ];
}

function replayRangerRovingSpecialSpeedMovementRoute(): readonly BattleReducerRouteEvent[] {
  const state = rovingBattle();
  const act = moveAct(state);
  const movement = requireHole(act.initialHoles, "movement");
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      movementFill(movement, {
        speedKind: "climb",
        distanceFeet: 15,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  requireResolvedRouteResult(resolved, "Roving special-speed movement");
  return [
    battleReducerStartRouteEvent(),
    ...routeEventsOfMovementSubstrate(act, "Roving movement discovery"),
    ...routeEventsOfMovementSubstrate(resolved, "Roving movement resolution"),
  ];
}

function replayBarbarianFastMovementDashRoute(): readonly BattleReducerRouteEvent[] {
  return replayPassiveSpeedDashRoute(fastMovementBattle(), "Barbarian Dash");
}

function replayMonkUnarmoredMovementDashRoute(): readonly BattleReducerRouteEvent[] {
  return replayPassiveSpeedDashRoute(
    monkUnarmoredMovementBattle(),
    "Monk Unarmored Movement Dash",
  );
}

function replayPassiveSpeedDashRoute(
  state: BattleState,
  label: string,
): readonly BattleReducerRouteEvent[] {
  const act = dashAct(state);
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [],
  });
  requireResolvedRouteResult(resolved, label);
  return [
    battleReducerStartRouteEvent(),
    ...routeEventsOfMovementSubstrate(act, `${label} discovery`),
    ...routeEventsOfMovementSubstrate(resolved, `${label} resolution`),
  ];
}

type BattleReducerRouteSubject = Exclude<
  BattleReducerRouteEvent,
  { readonly kind: "startBattle" }
>["subject"];

const MOVEMENT_SUBSTRATE_ROUTE_SUBJECTS = [
  "compelledMovement",
  "movementResource",
  "specialSpeedProjection",
] as const satisfies ReadonlyArray<BattleReducerRouteSubject>;

type MovementSubstrateRouteSubject =
  (typeof MOVEMENT_SUBSTRATE_ROUTE_SUBJECTS)[number];

function routeEventsOfMovementSubstrate(
  source: { readonly routeEvents?: readonly BattleReducerRouteEvent[] },
  label: string,
): readonly BattleReducerRouteEvent[] {
  const events = (source.routeEvents ?? []).filter(
    (
      event,
    ): event is BattleReducerRouteEvent & {
      readonly subject: MovementSubstrateRouteSubject;
    } =>
      event.kind !== "startBattle" &&
      isMovementSubstrateRouteSubject(event.subject),
  );
  if (events.length === 0) {
    throw new Error(`Expected movement substrate route events for ${label}.`);
  }
  return events;
}

function isMovementSubstrateRouteSubject(
  subject: BattleReducerRouteSubject,
): subject is MovementSubstrateRouteSubject {
  return MOVEMENT_SUBSTRATE_ROUTE_SUBJECTS.some(
    (candidate) => candidate === subject,
  );
}

function requireResolvedRouteResult(
  result: BattleResolutionResult,
  label: string,
): asserts result is BattleResolutionResult & {
  readonly tag: "resolved";
} {
  if (result.tag !== "resolved") {
    throw new Error(`Expected ${label} to resolve, got ${result.tag}.`);
  }
}

function createMovementCompelledMovementRouteDriver() {
  return defineDriver<
    typeof movementCompelledMovementRouteDriverSchema,
    MovementCompelledMovementRouteProjection
  >(movementCompelledMovementRouteDriverSchema, () => {
    let route: readonly ReducerRouteEvent[] = [];

    function reset(): void {
      route = [reducerRouteStartBattle("battleActionEconomy")];
    }

    reset();

    return {
      init: reset,
      doDissonantWhispersForcedReactionMovement: () => {
        route = appendCompelledMovementRoute(route, [
          { kind: "targetChoice" },
          { kind: "savingThrowOutcome" },
          { kind: "rolledDice" },
          { kind: "movement" },
        ]);
      },
      doCommandFleeTargetTurn: () => {
        route = [
          ...appendCompelledMovementRoute(route, [
            { kind: "spellTargetList" },
            { kind: "compelledBehaviorOptionChoice" },
            { kind: "savingThrowOutcome" },
            { kind: "movement" },
          ]),
          ...compelledMovementOwners(
            "battleActiveEffect",
            "battleTurnBoundary",
          ),
        ];
      },
      doExpeditiousRetreatImmediateDash: () => {
        route = appendSpellGrantedDashRoute(route);
      },
      doRangerRovingClimbSwimMovement: () => {
        route = appendSpecialSpeedMovementRoute(route);
      },
      doBarbarianFastMovementDash: () => {
        route = appendPassiveSpeedDashRoute(route);
      },
      doMonkUnarmoredMovementDash: () => {
        route = appendPassiveSpeedDashRoute(route);
      },
      getState: () => ({ route }),
    };
  });
}

function appendCompelledMovementRoute(
  route: readonly ReducerRouteEvent[],
  holes: readonly Pick<BattleHole, "kind">[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "compelledMovement",
      holes,
      owner: "battleSpellSlotAndActionEconomy",
    }),
    reducerRouteResolveBattleSubject({
      subject: "compelledMovement",
      fill: "movement",
      holes: [],
      owner: "battleMovementResource",
    }),
    ...compelledMovementOwners("battleActionEconomy", "battleInterruptStack"),
  ];
}

function compelledMovementOwners(
  ...owners: readonly ReducerRouteEvent["owner"][]
): readonly ReducerRouteEvent[] {
  return owners.map((owner) =>
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "compelledMovement",
      holes: [],
      owner,
    }),
  );
}

function appendSpellGrantedDashRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "movementResource",
      holes: [],
      owner: "battleSpellSlotAndActionEconomy",
    }),
    ...movementResourceOwners(
      "battleSpellSlotAndActionEconomy",
      "battleActiveEffect",
      "battleMovementResource",
    ),
  ];
}

function appendPassiveSpeedDashRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "movementResource",
      holes: [],
      owner: "battleActionEconomy",
    }),
    ...movementResourceOwners(
      "battleActionEconomy",
      "battleCreatureState",
      "battleMovementResource",
    ),
  ];
}

function movementResourceOwners(
  ...owners: readonly ReducerRouteEvent["owner"][]
): readonly ReducerRouteEvent[] {
  return owners.map((owner) =>
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "movementResource",
      holes: [],
      owner,
    }),
  );
}

function appendSpecialSpeedMovementRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "specialSpeedProjection",
      holes: [],
      owner: "battleCreatureState",
    }),
    ...specialSpeedProjectionOwners(
      "battleCreatureState",
      "battleMovementResource",
    ),
    reducerRouteDiscoverBattleActs({
      subject: "movementResource",
      holes: [{ kind: "movement" }],
      owner: "battleMovementResource",
    }),
    reducerRouteResolveBattleSubject({
      subject: "movementResource",
      fill: "movement",
      holes: [],
      owner: "battleMovementResource",
    }),
  ];
}

function specialSpeedProjectionOwners(
  ...owners: readonly ReducerRouteEvent["owner"][]
): readonly ReducerRouteEvent[] {
  return owners.map((owner) =>
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "specialSpeedProjection",
      holes: [],
      owner,
    }),
  );
}

const movementCompelledMovementRouteStateCheck = stateCheck(
  normalizeMovementCompelledMovementRouteQuintState,
  compareMovementCompelledMovementRouteStates,
);

function createMovementPresentationRouteDriver() {
  return defineDriver<
    typeof movementPresentationRouteDriverSchema,
    MovementPresentationRouteProjection
  >(movementPresentationRouteDriverSchema, () => {
    let route: readonly ReducerRouteEvent[] = [];
    let facts: readonly MovementPresentationRouteFact[] = [];

    function reset(): void {
      route = [reducerRouteStartBattle("battleActionEconomy")];
      facts = [];
    }

    reset();

    return {
      init: reset,
      doRouteMovementReplacementLandingAcceptedNoCheck: () => {
        route = appendMovementReplacementPresentationRoute(route);
        facts = movementReplacementAcceptedPresentationFacts(
          "landingAcceptedNoCheck",
        );
      },
      doRouteMovementReplacementLandingAcceptedDifficultTerrainAcrobaticsPassed:
        () => {
          route = appendMovementReplacementPresentationRoute(route);
          facts = movementReplacementAcceptedPresentationFacts(
            "landingAcceptedDifficultTerrainAcrobaticsPassed",
          );
        },
      doRouteMovementReplacementLandingAcceptedDifficultTerrainAcrobaticsFailedProne:
        () => {
          route = appendMovementReplacementFailedLandingProneRoute(route);
          facts = movementReplacementAcceptedPresentationFacts(
            "landingAcceptedDifficultTerrainAcrobaticsFailedProne",
          );
        },
      doRouteMovementReplacementLandingRejectedIllegal: () => {
        route = appendMovementReplacementIllegalLandingRejectedRoute(route);
        facts = movementReplacementLandingRejectedIllegalFacts;
      },
      doRouteForcedCreatureMovementPresentation: () => {
        route = appendForcedCreatureMovementPresentationRoute(route);
        facts = forcedCreatureMovementPresentationFacts;
      },
      doRouteObjectPushPresentation: () => {
        route = appendObjectPushPresentationRoute(route);
        facts = objectPushPresentationFacts;
      },
      getState: () => ({ route, facts }),
    };
  });
}

function appendMovementReplacementPresentationRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "movementPresentation",
      holes: [{ kind: "movement" }],
      owner: "battleMovementResource",
    }),
    reducerRouteResolveBattleSubject({
      subject: "movementPresentation",
      fill: "movement",
      holes: [],
      owner: "battleMovementResource",
    }),
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "movementPresentation",
      holes: [],
      owner: "battleTablePresentation",
    }),
  ];
}

function appendMovementReplacementFailedLandingProneRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...appendMovementReplacementPresentationRoute(route),
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "movementPresentation",
      holes: [],
      owner: "battleConditionLifecycle",
    }),
  ];
}

function appendMovementReplacementIllegalLandingRejectedRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "movementPresentation",
      holes: [],
      owner: "battleTablePresentation",
    }),
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "movementPresentation",
      holes: [],
      owner: "battleTablePresentation",
    }),
  ];
}

function appendForcedCreatureMovementPresentationRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "movementPresentation",
      holes: [{ kind: "savingThrowOutcome" }, { kind: "movement" }],
      owner: "battleSavingThrowOutcome",
    }),
    reducerRouteResolveBattleSubject({
      subject: "movementPresentation",
      fill: "savingThrowOutcome",
      holes: [{ kind: "movement" }],
      owner: "battleSavingThrowOutcome",
    }),
    reducerRouteResolveBattleSubject({
      subject: "movementPresentation",
      fill: "movement",
      holes: [],
      owner: "battleMovementResource",
    }),
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "movementPresentation",
      holes: [],
      owner: "battleTablePresentation",
    }),
  ];
}

function appendObjectPushPresentationRoute(
  route: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return [
    ...route,
    reducerRouteDiscoverBattleActs({
      subject: "movementPresentation",
      holes: [],
      owner: "battleObjectTargetBoundary",
    }),
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "movementPresentation",
      holes: [],
      owner: "battleObjectTargetBoundary",
    }),
    reducerRouteResolveBattleSubjectWithoutFill({
      subject: "movementPresentation",
      holes: [],
      owner: "battleTablePresentation",
    }),
  ];
}

function movementReplacementAcceptedPresentationFacts(
  outcome: MovementReplacementLandingOutcomeFact,
): readonly MovementPresentationRouteFact[] {
  return [
    {
      kind: "resource",
      resource: "movementReplacementFixedBudgetSpend",
    },
    {
      kind: "resource",
      resource: "movementReplacementDistanceProjection",
    },
    {
      kind: "tablePresentation",
      presentation: "tableSuppliedMovementPathWitness",
    },
    {
      kind: "tablePresentation",
      presentation: "landingSpacePresentationWitness",
    },
    {
      kind: "landingOutcome",
      outcome,
    },
  ] as const satisfies readonly MovementPresentationRouteFact[];
}

const movementReplacementLandingRejectedIllegalFacts = [
  {
    kind: "landingOutcome",
    outcome: "landingRejectedIllegal",
  },
] as const satisfies readonly MovementPresentationRouteFact[];

const forcedCreatureMovementPresentationFacts = [
  {
    kind: "resource",
    resource: "forcedMovementNoOwnMovementResource",
  },
  {
    kind: "resource",
    resource: "forcedMovementDistanceProjection",
  },
  {
    kind: "tablePresentation",
    presentation: "directionAwayFromSourcePresentationWitness",
  },
  {
    kind: "tablePresentation",
    presentation: "areaGeometryPresentationWitness",
  },
] as const satisfies readonly MovementPresentationRouteFact[];

const objectPushPresentationFacts = [
  {
    kind: "objectBoundary",
    boundary: "objectUnsecuredBoundary",
  },
  {
    kind: "objectBoundary",
    boundary: "objectEntirelyWithinAreaBoundary",
  },
  {
    kind: "objectBoundary",
    boundary: "objectPushProjection",
  },
  {
    kind: "tablePresentation",
    presentation: "directionAwayFromSourcePresentationWitness",
  },
  {
    kind: "tablePresentation",
    presentation: "audibleEffectPresentationWitness",
  },
] as const satisfies readonly MovementPresentationRouteFact[];

const movementPresentationRouteStateCheck = stateCheck(
  normalizeMovementPresentationRouteQuintState,
  compareMovementPresentationRouteStates,
);

function normalizeMovementPresentationRouteQuintState(
  raw: unknown,
): MovementPresentationRouteProjection {
  const state = quintStateRecord(raw);
  return {
    route: decodeReducerRoute(quintField(state, "qRoute")),
    facts: decodeMovementPresentationRouteFacts(quintField(state, "qFacts")),
  };
}

function compareMovementPresentationRouteStates(
  spec: MovementPresentationRouteProjection,
  impl: MovementPresentationRouteProjection,
): boolean {
  expect(impl).toEqual(spec);
  return true;
}

const MOVEMENT_PRESENTATION_RESOURCE_BY_VARIANT_TAG = {
  MovementReplacementFixedBudgetSpend: "movementReplacementFixedBudgetSpend",
  MovementReplacementDistanceProjection:
    "movementReplacementDistanceProjection",
  ForcedMovementNoOwnMovementResource: "forcedMovementNoOwnMovementResource",
  ForcedMovementDistanceProjection: "forcedMovementDistanceProjection",
} as const satisfies Readonly<Record<string, MovementPresentationResourceFact>>;

const MOVEMENT_PRESENTATION_TABLE_BY_VARIANT_TAG = {
  TableSuppliedMovementPathWitness: "tableSuppliedMovementPathWitness",
  LandingSpacePresentationWitness: "landingSpacePresentationWitness",
  DirectionAwayFromSourcePresentationWitness:
    "directionAwayFromSourcePresentationWitness",
  AreaGeometryPresentationWitness: "areaGeometryPresentationWitness",
  AudibleEffectPresentationWitness: "audibleEffectPresentationWitness",
} as const satisfies Readonly<Record<string, MovementPresentationTableFact>>;

const MOVEMENT_PRESENTATION_OBJECT_BOUNDARY_BY_VARIANT_TAG = {
  ObjectUnsecuredBoundary: "objectUnsecuredBoundary",
  ObjectEntirelyWithinAreaBoundary: "objectEntirelyWithinAreaBoundary",
  ObjectPushProjection: "objectPushProjection",
} as const satisfies Readonly<
  Record<string, MovementPresentationObjectBoundaryFact>
>;

const MOVEMENT_REPLACEMENT_LANDING_OUTCOME_BY_VARIANT_TAG = {
  LandingAcceptedNoCheck: "landingAcceptedNoCheck",
  LandingAcceptedDifficultTerrainAcrobaticsPassed:
    "landingAcceptedDifficultTerrainAcrobaticsPassed",
  LandingAcceptedDifficultTerrainAcrobaticsFailedProne:
    "landingAcceptedDifficultTerrainAcrobaticsFailedProne",
  LandingRejectedIllegal: "landingRejectedIllegal",
} as const satisfies Readonly<
  Record<string, MovementReplacementLandingOutcomeFact>
>;

function decodeMovementPresentationRouteFacts(
  raw: unknown,
): readonly MovementPresentationRouteFact[] {
  return quintList(raw, "qFacts").map(decodeMovementPresentationRouteFact);
}

function decodeMovementPresentationRouteFact(
  raw: unknown,
): MovementPresentationRouteFact {
  const tag = quintVariantTag(raw, "qFacts[]");
  if (tag === "RouteMovementPresentationResource") {
    const payload = movementPresentationFactPayload(raw);
    return {
      kind: "resource",
      resource: quintVariantMappedValue(
        quintField(payload, "resource"),
        "qFacts[].resource",
        MOVEMENT_PRESENTATION_RESOURCE_BY_VARIANT_TAG,
        "movement/presentation resource fact",
      ),
    };
  }
  if (tag === "RouteMovementPresentationTable") {
    const payload = movementPresentationFactPayload(raw);
    return {
      kind: "tablePresentation",
      presentation: quintVariantMappedValue(
        quintField(payload, "presentation"),
        "qFacts[].presentation",
        MOVEMENT_PRESENTATION_TABLE_BY_VARIANT_TAG,
        "movement/presentation table fact",
      ),
    };
  }
  if (tag === "RouteMovementPresentationObjectBoundary") {
    const payload = movementPresentationFactPayload(raw);
    return {
      kind: "objectBoundary",
      boundary: quintVariantMappedValue(
        quintField(payload, "boundary"),
        "qFacts[].boundary",
        MOVEMENT_PRESENTATION_OBJECT_BOUNDARY_BY_VARIANT_TAG,
        "movement/presentation object-boundary fact",
      ),
    };
  }
  if (tag === "RouteMovementPresentationLandingOutcome") {
    const payload = movementPresentationFactPayload(raw);
    return {
      kind: "landingOutcome",
      outcome: quintVariantMappedValue(
        quintField(payload, "outcome"),
        "qFacts[].outcome",
        MOVEMENT_REPLACEMENT_LANDING_OUTCOME_BY_VARIANT_TAG,
        "movement replacement landing outcome fact",
      ),
    };
  }

  throw new Error(`Unknown movement/presentation route fact: ${tag}.`);
}

function movementPresentationFactPayload(
  raw: unknown,
): Readonly<Record<string, unknown>> {
  const value = quintField(quintStateRecord(raw), "value");
  return quintStateRecord(value);
}

function normalizeMovementCompelledMovementRouteQuintState(
  raw: unknown,
): MovementCompelledMovementRouteProjection {
  const state = quintStateRecord(raw);
  return {
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareMovementCompelledMovementRouteStates(
  spec: MovementCompelledMovementRouteProjection,
  impl: MovementCompelledMovementRouteProjection,
): boolean {
  expect(impl).toEqual(spec);
  return true;
}

function dashAct(state: BattleState): DashAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is DashAct =>
      candidate.subject.tag === "action" &&
      candidate.subject.actorId === casterId &&
      candidate.subject.action === "dash",
  );
  if (act === undefined) {
    throw new Error("Expected Dash action.");
  }
  return withReducerRouteEvents(state, act);
}
