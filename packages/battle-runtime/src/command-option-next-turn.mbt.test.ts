// KERNEL-COVERAGE: parity-witness BATTLE.COMMAND.OPTION_AND_NEXT_TURN
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-command-halt-grovel spell.invocation-command-drop-held-object spell.invocation-command-approach-route spell.invocation-command-flee-route

import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { isDeepStrictEqual } from "node:util";
import { OwnedItemInstanceIdSchema } from "@dnd/shared/types";
import { battleStateWithSyntheticWeakeningEndTurnSave } from "./command-delegated-end-turn.test-support.ts";
import { heldItemBattleObjectId } from "./battle-reducer/character-effective-loadout.ts";
import { combatantHandUses } from "./battle-reducer/creature-state-leaves.ts";
import { battleGroundObjectState } from "./battle-reducer/object-custody-queries.ts";
import { battleTablePositionId } from "./identity.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, it } from "vitest";

import {
  MBT_TEST_TIMEOUT_MS,
  booleanValue,
  decodeReducerRoute,
  decodeWitnessProtocolState,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintVariantTag,
  quintVariantValue,
  quintVariantMappedValue,
  run,
  stateCheck,
  type MbtWitnessLastResult,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  commandUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  executeCompelledApproachMovementFill,
  executeCompelledFleeMovementFill,
  notTakenFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  resolveBattleSubject,
  difficultyClass,
  characterAttackSubjectForTest,
  attackExecutionSelectionForSubjectForTest,
  hasCondition,
  movementFeet,
} from "./battle-runtime.test-support.ts";
import {
  battleReducerStartRouteEvent,
  discoverBattleActCandidates,
  endTurn,
  resolveBattleInterrupt,
  snapshotBattle,
  type BattleActiveEffect,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { battleReducerRouteEventsForDiscoveredAct } from "./battle-reducer/reducer-route.ts";

const commandOptionNextTurnReplayScenarios = [
  "failed-save-records-pending",
  "follow-grovel",
  "follow-drop",
  "halt-suppresses",
  "halt-end-turn-cleanup",
  "approach-continues",
  "approach-within-five-ends-turn",
  "approach-movement-rejected",
  "approach-no-movement-cleanup",
  "approach-nowhere-to-go",
  "flee-full-movement-ends-turn",
  "flee-partial-movement-rejected",
  "flee-short-route-ends-turn",
  "flee-nowhere-to-go",
  "flee-no-movement-cleanup",
  "flee-opportunity-attack-window",
  "flee-opportunity-attack-declined-continuation",
] as const;

const commandOptionNextTurnScenarioNames = [
  "init",
  ...commandOptionNextTurnReplayScenarios,
] as const;

type CommandOptionNextTurnScenario =
  (typeof commandOptionNextTurnScenarioNames)[number];
type CommandOptionNextTurnReplayScenario =
  (typeof commandOptionNextTurnReplayScenarios)[number];

const commandOptionNextTurnScenarioByQuintTag = {
  CommandOptionNextTurnInit: "init",
  CommandFailedSaveRecordsPending: "failed-save-records-pending",
  CommandFollowGrovel: "follow-grovel",
  CommandFollowDrop: "follow-drop",
  CommandHaltSuppresses: "halt-suppresses",
  CommandHaltEndTurnCleanup: "halt-end-turn-cleanup",
  CommandApproachContinues: "approach-continues",
  CommandApproachWithinFiveEndsTurn: "approach-within-five-ends-turn",
  CommandApproachMovementRejected: "approach-movement-rejected",
  CommandApproachNoMovementCleanup: "approach-no-movement-cleanup",
  CommandApproachNowhereToGo: "approach-nowhere-to-go",
  CommandFleeFullMovementEndsTurn: "flee-full-movement-ends-turn",
  CommandFleePartialMovementRejected: "flee-partial-movement-rejected",
  CommandFleeShortRouteEndsTurn: "flee-short-route-ends-turn",
  CommandFleeNowhereToGo: "flee-nowhere-to-go",
  CommandFleeNoMovementCleanup: "flee-no-movement-cleanup",
  CommandFleeOpportunityAttackWindow: "flee-opportunity-attack-window",
  CommandFleeOpportunityAttackDeclinedContinuation:
    "flee-opportunity-attack-declined-continuation",
} as const satisfies Readonly<Record<string, CommandOptionNextTurnScenario>>;

const pendingCommandOptions = [
  "none",
  "grovel",
  "halt",
  "drop",
  "approach",
  "flee",
] as const;
type PendingCommandOption = (typeof pendingCommandOptions)[number];

type CommandOptionNextTurnProjection = {
  readonly scenario: CommandOptionNextTurnScenario;
  readonly lastResult: MbtWitnessLastResult;
  readonly targetProne: boolean;
  readonly targetEffectCount: number;
  readonly actionAvailable: boolean;
  readonly currentTurnBonusActionUnspent: boolean;
  readonly movementSpentFeet: number;
  readonly currentActor: "Fighter" | "Goblin";
  readonly pendingCommandOption: PendingCommandOption;
  readonly droppedObjectCount: number;
  readonly reactionWindowOpen: boolean;
  readonly haltSuppressed: boolean;
  readonly route: readonly ReducerRouteEvent[];
};

type RuntimeCommandSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand" }
>;
type RuntimeCommandCandidate = ReturnType<
  typeof discoverBattleActCandidates
>[number] & {
  readonly subject: RuntimeCommandSubject;
};
type RuntimeCommandAct = RuntimeCommandCandidate & {
  readonly routeEvents: readonly ReducerRouteEvent[];
};

const initialProjection: CommandOptionNextTurnProjection = {
  scenario: "init",
  lastResult: "init",
  targetProne: false,
  targetEffectCount: 0,
  actionAvailable: true,
  currentTurnBonusActionUnspent: true,
  movementSpentFeet: 0,
  currentActor: "Fighter",
  pendingCommandOption: "none",
  droppedObjectCount: 0,
  reactionWindowOpen: false,
  haltSuppressed: false,
  route: [battleReducerStartRouteEvent()],
};

const driverSchema = {
  init: {},
  doFailedSaveRecordsPending: {},
  doFollowGrovel: {},
  doFollowDrop: {},
  doHaltSuppresses: {},
  doHaltEndTurnCleanup: {},
  doApproachContinues: {},
  doApproachWithinFiveEndsTurn: {},
  doApproachMovementRejected: {},
  doApproachNoMovementCleanup: {},
  doApproachNowhereToGo: {},
  doFleeFullMovementEndsTurn: {},
  doFleePartialMovementRejected: {},
  doFleeShortRouteEndsTurn: {},
  doFleeNowhereToGo: {},
  doFleeNoMovementCleanup: {},
  doFleeOpportunityAttackWindow: {},
  doFleeOpportunityAttackDeclinedContinuation: {},
  doComplete: {},
  step: {},
} as const;

function createDriver() {
  return defineDriver(driverSchema, () => {
    let projection = initialProjection;

    function reset(): void {
      projection = initialProjection;
    }

    function replay(scenario: CommandOptionNextTurnReplayScenario): void {
      projection = applyScenario(scenario);
    }

    function replayNext(): void {
      const currentIndex = commandOptionNextTurnScenarioNames.indexOf(
        projection.scenario,
      );
      const nextScenario = commandOptionNextTurnScenarioNames[currentIndex + 1];
      if (nextScenario !== undefined && nextScenario !== "init") {
        replay(nextScenario);
      }
    }

    return {
      init: reset,
      doFailedSaveRecordsPending: () => replay("failed-save-records-pending"),
      doFollowGrovel: () => replay("follow-grovel"),
      doFollowDrop: () => replay("follow-drop"),
      doHaltSuppresses: () => replay("halt-suppresses"),
      doHaltEndTurnCleanup: () => replay("halt-end-turn-cleanup"),
      doApproachContinues: () => replay("approach-continues"),
      doApproachWithinFiveEndsTurn: () =>
        replay("approach-within-five-ends-turn"),
      doApproachMovementRejected: () => replay("approach-movement-rejected"),
      doApproachNoMovementCleanup: () => replay("approach-no-movement-cleanup"),
      doApproachNowhereToGo: () => replay("approach-nowhere-to-go"),
      doFleeFullMovementEndsTurn: () => replay("flee-full-movement-ends-turn"),
      doFleePartialMovementRejected: () =>
        replay("flee-partial-movement-rejected"),
      doFleeShortRouteEndsTurn: () => replay("flee-short-route-ends-turn"),
      doFleeNowhereToGo: () => replay("flee-nowhere-to-go"),
      doFleeNoMovementCleanup: () => replay("flee-no-movement-cleanup"),
      doFleeOpportunityAttackWindow: () =>
        replay("flee-opportunity-attack-window"),
      doFleeOpportunityAttackDeclinedContinuation: () =>
        replay("flee-opportunity-attack-declined-continuation"),
      doComplete: () => {},
      step: replayNext,
      getState: () => projection,
    };
  });
}

const commandOptionNextTurnStateCheck = stateCheck(
  normalizeQuintState,
  compareState,
);

describe("Command option and next-turn MBT", () => {
  it(
    "projects failed-save pending effects and RAW option consequences",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-command-option-next-turn.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(
          commandOptionNextTurnReplayScenarios.length + 1,
        ),
        stateCheck: commandOptionNextTurnStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

const physicalDropStatuses = [
  "init",
  "needsPosition",
  "invalidPosition",
  "needsEndTurnSave",
  "resolved",
] as const;
type PhysicalDropStatus = (typeof physicalDropStatuses)[number];

type PhysicalDropObservation = {
  readonly status: PhysicalDropStatus;
  readonly actor: CommandOptionNextTurnProjection["currentActor"];
  readonly pendingDrop: boolean;
  readonly custody:
    | { readonly kind: "held"; readonly copyId: string }
    | {
        readonly kind: "grounded";
        readonly copyId: string;
        readonly position: string;
      };
  readonly positionOffered: boolean;
  readonly commandOutcome: boolean;
};

function physicalDropFixture() {
  const heldItem = {
    instanceId: OwnedItemInstanceIdSchema.make("copy:command-mbt"),
    hand: "left",
  } as const;
  const state = commandTargetTurn("drop", {
    targetSelectedLoadout: { heldItem },
  });
  const target = requireCombatant(state, spellTargetId);
  const effect = target.activeEffects.find(
    (candidate) =>
      candidate.kind === "compelledNextTurnBehavior" &&
      candidate.option === "drop",
  );
  if (
    target.origin.kind !== "character" ||
    effect?.kind !== "compelledNextTurnBehavior"
  ) {
    throw new Error("Expected a Character target with pending Command Drop.");
  }
  const objectId = heldItemBattleObjectId(
    target.origin.execution.scopeRef,
    heldItem.instanceId,
  );
  const command = requireRuntimeCommand(state, "executeCompelledDrop");
  const offered = requireHole(command.initialHoles, "compelledDropPosition");
  expect(offered).toMatchObject({ actorId: spellTargetId, objectId });
  const source = {
    kind: "spell",
    sourceCombatantId: spellCasterId,
    sourceProcedureRef: effect.sourceProcedureRef,
  } as const;
  const withSave = battleStateWithSyntheticWeakeningEndTurnSave(
    state,
    spellCasterId,
    spellTargetId,
    effect.sourceProcedureRef,
  );
  function resolve(fills: readonly BattleFill[]) {
    return resolveBattleSubject({
      state: withSave,
      subject: command.subject,
      fills,
    });
  }
  function observe(
    state: BattleState,
    status: PhysicalDropStatus,
    positionOffered = false,
    commandOutcome = false,
  ): PhysicalDropObservation {
    const actor = requireCombatant(state, spellTargetId);
    if (
      actor.origin.kind !== "character" ||
      actor.origin.selectedLoadout.heldItem === undefined
    ) {
      throw new Error(
        "Expected the admitted physical copy on the target loadout.",
      );
    }
    const copyId = actor.origin.selectedLoadout.heldItem.instanceId;
    const hand = combatantHandUses(state, actor, state.grapples)[heldItem.hand];
    const ground = battleGroundObjectState(state, spellTargetId, objectId);
    if (ground === undefined) {
      expect(
        state.objectCustody.get(spellTargetId)?.has(objectId) ?? false,
      ).toBe(false);
      expect(hand).toBe("ownedItem");
    } else {
      expect(hand).toBe("free");
      expect(ground.source).toEqual(source);
    }
    return {
      status,
      actor: actorName(snapshotBattle(state).currentActorId),
      pendingDrop: pendingCommandOption(actor.activeEffects) === "drop",
      custody:
        ground === undefined
          ? { kind: "held", copyId }
          : { kind: "grounded", copyId, position: ground.positionId },
      positionOffered,
      commandOutcome,
    };
  }
  const position: BattleFill = {
    kind: "compelledDropPosition",
    holeId: offered.holeId,
    value: { positionId: battleTablePositionId("command-target-space") },
  };
  let continuation: ReturnType<typeof awaitEndTurnSave> | undefined;
  const initial = () => {
    continuation = undefined;
    return observe(withSave, "init");
  };
  const openPosition = () => {
    const result = resolve([]);
    if (result.tag !== "needsHoles")
      throw new Error("Expected Command Drop's position frontier.");
    expect(requireResultHole(result, "compelledDropPosition")).toEqual(offered);
    return observe(result.state, "needsPosition", true);
  };
  const rejectWrongPosition = () => {
    const result = resolve([
      { ...position, holeId: holeId("wrong-drop-position") },
    ]);
    if (result.tag !== "invalid")
      throw new Error("Expected an invalid Command Drop position.");
    expect(result.reason).toBe("invalidFill");
    expect(result.snapshot).toEqual(snapshotBattle(withSave));
    return observe(withSave, "invalidPosition");
  };
  function awaitEndTurnSave() {
    const result = resolve([position]);
    if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
      throw new Error("Expected Command Drop's delegated End Turn frontier.");
    }
    const { replaySubject } = result.frontier;
    expect(replaySubject).toEqual(command.subject);
    const save = requireHole(result.frontier.holes, "savingThrowOutcome");
    expect(result).not.toHaveProperty("droppedObjects");
    return { state: result.state, replaySubject, save };
  }
  const placeAndAwaitEndTurn = () => {
    continuation = awaitEndTurnSave();
    return observe(continuation.state, "needsEndTurnSave");
  };
  const finishEndTurn = () => {
    if (continuation === undefined) {
      throw new Error(
        "Expected the previously observed End Turn continuation.",
      );
    }
    const { replaySubject, save } = continuation;
    const result = requireResolved(
      resolveBattleSubject({
        state: withSave,
        subject: replaySubject,
        fills: [
          position,
          savingThrowOutcomeFill(save, [
            { targetId: spellTargetId, succeeded: true, withoutRoll: true },
          ]),
        ],
      }),
    );
    expect(result.droppedObjects).toEqual([
      {
        kind: "objectDropped",
        actorId: spellTargetId,
        objectId,
        source,
      },
    ]);
    return observe(result.state, "resolved", false, true);
  };
  return {
    initial,
    openPosition,
    rejectWrongPosition,
    placeAndAwaitEndTurn,
    finishEndTurn,
  };
}

const physicalDropDriverSchema = {
  init: {},
  openPosition: {},
  rejectWrongPosition: {},
  placeAndAwaitEndTurn: {},
  finishEndTurn: {},
  complete: {},
  step: {},
} as const;

function physicalDropDriver() {
  return defineDriver(physicalDropDriverSchema, () => {
    const fixture = physicalDropFixture();
    let observation = fixture.initial();
    const next = {
      init: fixture.openPosition,
      needsPosition: fixture.rejectWrongPosition,
      invalidPosition: fixture.placeAndAwaitEndTurn,
      needsEndTurnSave: fixture.finishEndTurn,
      resolved: () => observation,
    } satisfies Record<PhysicalDropStatus, () => PhysicalDropObservation>;
    return {
      init: () => {
        observation = fixture.initial();
      },
      openPosition: () => {
        observation = fixture.openPosition();
      },
      rejectWrongPosition: () => {
        observation = fixture.rejectWrongPosition();
      },
      placeAndAwaitEndTurn: () => {
        observation = fixture.placeAndAwaitEndTurn();
      },
      finishEndTurn: () => {
        observation = fixture.finishEndTurn();
      },
      complete: () => {},
      step: () => {
        observation = next[observation.status]();
      },
      getState: () => observation,
    };
  });
}

function physicalDropObservation(raw: unknown): PhysicalDropObservation {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Command physical-drop state.");
  }
  const fields = quintRecordField(
    Object.fromEntries(Object.entries(raw)),
    "qObservation",
  );
  const status = physicalDropStatuses.find(
    (value) => value === fields["status"],
  );
  if (status === undefined) {
    throw new Error("Expected Command physical-drop status.");
  }
  return {
    status,
    actor: currentActorField(fields["actor"]),
    pendingDrop: booleanValue(fields["pendingDrop"], "pendingDrop"),
    custody: physicalDropCustody(quintField(fields, "custody")),
    positionOffered: booleanValue(fields["positionOffered"], "positionOffered"),
    commandOutcome: booleanValue(fields["commandOutcome"], "commandOutcome"),
  };
}

function physicalDropCustody(raw: unknown): PhysicalDropObservation["custody"] {
  const tag = quintVariantTag(raw);
  const payload = quintVariantValue(raw, tag, "custody");
  if (tag === "HeldCopy" && typeof payload === "string") {
    return { kind: "held", copyId: payload };
  }
  if (
    tag === "GroundedCopy" &&
    payload !== null &&
    typeof payload === "object"
  ) {
    const { copyId, position } = Object.fromEntries(Object.entries(payload));
    if (typeof copyId === "string" && typeof position === "string") {
      return { kind: "grounded", copyId, position };
    }
  }
  throw new Error("Expected canonical Command physical-copy custody.");
}

describe("Command physical copy MBT", () => {
  it(
    "grounds the discovered held copy before the delegated End Turn save",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-command-physical-drop.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: physicalDropDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(physicalDropStatuses.length),
        stateCheck: stateCheck(physicalDropObservation, isDeepStrictEqual),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function applyScenario(
  scenario: CommandOptionNextTurnReplayScenario,
): CommandOptionNextTurnProjection {
  const scenarioIndex = commandOptionNextTurnReplayScenarios.indexOf(scenario);
  if (scenarioIndex < 0) {
    throw new Error(`Unknown Command option next-turn scenario ${scenario}.`);
  }
  return commandOptionNextTurnReplayScenarios
    .slice(0, scenarioIndex + 1)
    .reduce<CommandOptionNextTurnProjection>((projection, segmentScenario) => {
      const segment = applyScenarioSegment(segmentScenario);
      return { ...segment, route: [...projection.route, ...segment.route] };
    }, initialProjection);
}

function applyScenarioSegment(
  scenario: CommandOptionNextTurnReplayScenario,
): CommandOptionNextTurnProjection {
  const applicators = {
    "failed-save-records-pending": () =>
      commandCastScenario("grovel", scenario),
    "follow-grovel": executeCompelledGrovelScenario,
    "follow-drop": executeCompelledDropScenario,
    "halt-suppresses": compelledHaltScenario,
    "halt-end-turn-cleanup": compelledHaltEndTurnCleanupScenario,
    "approach-continues": executeCompelledApproachContinuesScenario,
    "approach-within-five-ends-turn":
      executeCompelledApproachWithinFiveScenario,
    "approach-movement-rejected":
      executeCompelledApproachMovementRejectedScenario,
    "approach-no-movement-cleanup": executeCompelledApproachNoMovementScenario,
    "approach-nowhere-to-go": () =>
      executeWithNowhereToGoScenario("approach", "approach-nowhere-to-go"),
    "flee-full-movement-ends-turn": () =>
      executeCompelledFleeScenario({
        scenario: "flee-full-movement-ends-turn",
        distanceFeet: 30,
      }),
    "flee-partial-movement-rejected":
      executeCompelledFleePartialRejectedScenario,
    "flee-short-route-ends-turn": () =>
      executeCompelledFleeScenario({
        scenario: "flee-short-route-ends-turn",
        distanceFeet: 10,
        canGoNoFarther: true,
      }),
    "flee-nowhere-to-go": () =>
      executeWithNowhereToGoScenario("flee", "flee-nowhere-to-go"),
    "flee-no-movement-cleanup": executeCompelledFleeNoMovementScenario,
    "flee-opportunity-attack-window":
      executeCompelledFleeOpportunityAttackScenario,
    "flee-opportunity-attack-declined-continuation":
      executeCompelledFleeOpportunityAttackDeclinedScenario,
  } satisfies Record<
    CommandOptionNextTurnReplayScenario,
    () => CommandOptionNextTurnProjection
  >;
  return applicators[scenario]();
}

function commandCastScenario(
  option: CommandOptionFillValue,
  scenario: CommandOptionNextTurnReplayScenario,
): CommandOptionNextTurnProjection {
  const cast = castCommand(option);
  return projectState({
    state: cast.result.state,
    scenario,
    targetId: spellTargetId,
    result: cast.result,
    route: cast.route,
  });
}

function executeCompelledGrovelScenario(): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("grovel");
  const command = requireRuntimeCommand(targetTurn, "executeCompelledGrovel");
  const grovelled = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [],
    }),
  );
  return projectState({
    state: grovelled.state,
    scenario: "follow-grovel",
    targetId: spellTargetId,
    result: grovelled,
    route: routeEventsOf(grovelled, "Command Grovel resolution"),
  });
}

function executeCompelledDropScenario(): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("drop", {
    targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
  });
  const command = requireRuntimeCommand(targetTurn, "executeCompelledDrop");
  const dropped = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [],
    }),
  );
  return projectState({
    state: dropped.state,
    scenario: "follow-drop",
    targetId: spellTargetId,
    result: dropped,
    droppedObjectCount: dropped.droppedObjects?.length ?? 0,
    route: routeEventsOf(dropped, "Command Drop resolution"),
  });
}

function compelledHaltScenario(): CommandOptionNextTurnProjection {
  const targetTurn = compelledHaltTargetTurn();
  expect(
    discoverBattleActCandidates(targetTurn.state).some(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === "dropProne",
    ),
  ).toBe(false);
  const rejected = resolveBattleSubject({
    state: targetTurn.state,
    subject: {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "dropProne",
    },
    fills: [],
  });
  expect(rejected.tag).toBe("invalid");
  expect(rejected.snapshot).toEqual(snapshotBattle(targetTurn.state));
  return projectState({
    state: targetTurn.state,
    scenario: "halt-suppresses",
    targetId: spellTargetId,
    result: targetTurn.result,
    route: targetTurn.route,
  });
}

function compelledHaltEndTurnCleanupScenario(): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("halt");
  const ended = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: endTurnSubjectFor(spellTargetId),
      fills: [],
    }),
  );
  return projectState({
    state: ended.state,
    scenario: "halt-end-turn-cleanup",
    targetId: spellTargetId,
    result: ended,
    route: routeEventsOf(ended, "Command Halt cleanup"),
  });
}

function executeCompelledApproachContinuesScenario(): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("approach");
  const command = requireRuntimeCommand(targetTurn, "executeCompelledApproach");
  const movement = requireHole(command.initialHoles, "movement");
  const approached = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [
        executeCompelledApproachMovementFill(movement, {
          distanceFeet: 10,
          movedWithinFiveFeetOfCaster: false,
          provokedOpportunityAttacks: [],
        }),
      ],
    }),
  );
  return projectState({
    state: approached.state,
    scenario: "approach-continues",
    targetId: spellTargetId,
    result: approached,
    route: [
      ...routeEventsOf(command, "Command Approach discovery"),
      ...routeEventsOf(approached, "Command Approach movement"),
    ],
  });
}

function executeCompelledApproachWithinFiveScenario(): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("approach");
  const command = requireRuntimeCommand(targetTurn, "executeCompelledApproach");
  const movement = requireHole(command.initialHoles, "movement");
  const approached = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [
        executeCompelledApproachMovementFill(movement, {
          distanceFeet: 10,
          movedWithinFiveFeetOfCaster: true,
          provokedOpportunityAttacks: [],
        }),
      ],
    }),
  );
  return projectState({
    state: approached.state,
    scenario: "approach-within-five-ends-turn",
    targetId: spellTargetId,
    result: approached,
    route: [
      ...routeEventsOf(command, "Command Approach discovery"),
      ...routeEventsOf(approached, "Command Approach movement"),
    ],
  });
}

function executeCompelledApproachMovementRejectedScenario(): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("approach");
  const command = requireRuntimeCommand(targetTurn, "executeCompelledApproach");
  const movement = requireHole(command.initialHoles, "movement");
  const rejected = resolveBattleSubject({
    state: targetTurn,
    subject: command.subject,
    fills: [
      executeCompelledApproachMovementFill(movement, {
        distanceFeet: 35,
        movedWithinFiveFeetOfCaster: false,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  if (rejected.tag !== "invalid" || rejected.reason !== "invalidFill") {
    throw new Error(
      "Expected over-budget Command Approach movement to be rejected.",
    );
  }
  return projectState({
    state: targetTurn,
    scenario: "approach-movement-rejected",
    targetId: spellTargetId,
    result: rejected,
    route: [
      ...routeEventsOf(command, "Command Approach discovery"),
      ...routeEventsOf(rejected, "Command Approach rejected movement"),
    ],
  });
}

function executeCompelledApproachNoMovementScenario(): CommandOptionNextTurnProjection {
  const targetTurn = grappledByCaster(commandTargetTurn("approach"));
  const command = requireRuntimeCommand(targetTurn, "executeCompelledApproach");
  const approached = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [],
    }),
  );
  return projectState({
    state: approached.state,
    scenario: "approach-no-movement-cleanup",
    targetId: spellTargetId,
    result: approached,
    route: routeEventsOf(approached, "Command Approach no-movement cleanup"),
  });
}

function executeCompelledFleeScenario({
  scenario,
  ...route
}: {
  readonly scenario: CommandOptionNextTurnReplayScenario;
  readonly distanceFeet: number;
  readonly canGoNoFarther?: true;
}): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("flee");
  const command = requireRuntimeCommand(targetTurn, "executeCompelledFlee");
  const movement = requireHole(command.initialHoles, "movement");
  const fled = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [
        executeCompelledFleeMovementFill(movement, {
          ...route,
          provokedOpportunityAttacks: [],
        }),
      ],
    }),
  );
  return projectState({
    state: fled.state,
    scenario,
    targetId: spellTargetId,
    result: fled,
    route: [
      ...routeEventsOf(command, "Command Flee discovery"),
      ...routeEventsOf(fled, "Command Flee movement"),
    ],
  });
}

/** The table rules that the ordered move has nowhere to go. */
function executeWithNowhereToGoScenario(
  option: "approach" | "flee",
  scenario: CommandOptionNextTurnReplayScenario,
): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn(option);
  const command = requireRuntimeCommand(
    targetTurn,
    option === "flee" ? "executeCompelledFlee" : "executeCompelledApproach",
  );
  const stayed = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [notTakenFill(requireHole(command.initialHoles, "movement"))],
    }),
  );
  return projectState({
    state: stayed.state,
    scenario,
    targetId: spellTargetId,
    result: stayed,
    route: routeEventsOf(stayed, "Command with nowhere to go"),
  });
}

function executeCompelledFleePartialRejectedScenario(): CommandOptionNextTurnProjection {
  const targetTurn = commandTargetTurn("flee");
  const command = requireRuntimeCommand(targetTurn, "executeCompelledFlee");
  const movement = requireHole(command.initialHoles, "movement");
  const rejected = resolveBattleSubject({
    state: targetTurn,
    subject: command.subject,
    fills: [
      executeCompelledFleeMovementFill(movement, {
        distanceFeet: 10,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  if (rejected.tag !== "invalid" || rejected.reason !== "invalidFill") {
    throw new Error("Expected partial Command Flee movement to be rejected.");
  }
  return projectState({
    state: targetTurn,
    scenario: "flee-partial-movement-rejected",
    targetId: spellTargetId,
    result: rejected,
    route: [
      ...routeEventsOf(command, "Command Flee discovery"),
      ...routeEventsOf(rejected, "Command Flee rejected movement"),
    ],
  });
}

function executeCompelledFleeNoMovementScenario(): CommandOptionNextTurnProjection {
  const targetTurn = grappledByCaster(commandTargetTurn("flee"));
  const command = requireRuntimeCommand(targetTurn, "executeCompelledFlee");
  const fled = requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: command.subject,
      fills: [],
    }),
  );
  return projectState({
    state: fled.state,
    scenario: "flee-no-movement-cleanup",
    targetId: spellTargetId,
    result: fled,
    route: routeEventsOf(fled, "Command Flee no-movement cleanup"),
  });
}

function executeCompelledFleeOpportunityAttackScenario(): CommandOptionNextTurnProjection {
  const fled = executeCompelledFleeOpportunityAttackWindow();
  return projectState({
    state: fled.state,
    scenario: "flee-opportunity-attack-window",
    targetId: spellTargetId,
    result: fled,
    route: fled.route,
  });
}

function executeCompelledFleeOpportunityAttackDeclinedScenario(): CommandOptionNextTurnProjection {
  const fled = executeCompelledFleeOpportunityAttackWindow();
  const reaction = requireResultHole(fled, "interruptDecision");
  const declined = requireResolved(
    resolveBattleInterrupt({
      state: fled.state,
      fill: interruptDecisionFill(reaction, {
        kind: "decline",
        responderId: spellCasterId,
      }),
    }),
  );
  return projectState({
    state: declined.state,
    scenario: "flee-opportunity-attack-declined-continuation",
    targetId: spellTargetId,
    result: declined,
    route: routeEventsOf(declined, "Command Flee interrupt decline"),
  });
}

function executeCompelledFleeOpportunityAttackWindow(): Extract<
  BattleResolutionResult,
  { readonly tag: "needsHoles" }
> & { readonly route: readonly ReducerRouteEvent[] } {
  const targetTurn = commandTargetTurn("flee");
  const command = requireRuntimeCommand(targetTurn, "executeCompelledFlee");
  const movement = requireHole(command.initialHoles, "movement");
  const fled = resolveBattleSubject({
    state: targetTurn,
    subject: command.subject,
    fills: [
      executeCompelledFleeMovementFill(movement, {
        distanceFeet: 30,
        provokedOpportunityAttacks: [
          {
            reactorId: spellCasterId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              characterAttackSubjectForTest(
                targetTurn,
                spellCasterId,
                "Unarmed Strike",
              ),
            ),
          },
        ],
      }),
    ],
  });
  const reaction = requireResultHole(fled, "interruptDecision");
  if (reaction.trigger !== "opportunityAttack" || fled.tag !== "needsHoles") {
    throw new Error("Expected Command Flee to open an opportunity attack.");
  }
  return {
    ...fled,
    route: [
      ...routeEventsOf(command, "Command Flee discovery"),
      ...routeEventsOf(fled, "Command Flee opportunity attack window"),
    ],
  };
}

type CommandOptionFillValue = Extract<
  BattleFill,
  { readonly kind: "compelledBehaviorOptionChoice" }
>["value"];

function commandTargetTurn(
  option: CommandOptionFillValue,
  battleInput: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleState {
  const cast = castCommand(option, battleInput);
  return requireResolved(
    endTurn({ state: cast.result.state, actorId: spellCasterId }),
  ).state;
}

function compelledHaltTargetTurn(): {
  readonly state: BattleState;
  readonly result: Extract<
    BattleResolutionResult,
    { readonly tag: "resolved" }
  >;
  readonly route: readonly ReducerRouteEvent[];
} {
  const state = commandTargetTurn("halt");
  const result = requireResolved(
    resolveBattleSubject({
      state,
      subject: endTurnSubjectFor(spellTargetId),
      fills: [],
    }),
  );
  return {
    state,
    result,
    route: routeEventsOf(result, "Command Halt suppression"),
  };
}

function castCommand(
  option: CommandOptionFillValue,
  battleInput: Partial<Parameters<typeof spellBattle>[0]> = {},
): {
  readonly result: Extract<
    BattleResolutionResult,
    { readonly tag: "resolved" }
  >;
  readonly route: readonly ReducerRouteEvent[];
} {
  const state = spellBattle({
    ...battleInput,
    preparedSpells: [spellRecord(commandUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
  });
  const act = spellAct({
    session: state,
    spellId: commandUnitId,
    slotLevel: 1,
  });
  const target = requireHole(act.initialHoles, "spellTargetList");
  const commandOption = requireHole(
    act.initialHoles,
    "compelledBehaviorOptionChoice",
  );
  const targetSelection = spellTargetListFill(
    target,
    spellCasterId,
    commandUnitId,
    [spellTargetId],
  );
  const optionSelection: Extract<
    BattleFill,
    { readonly kind: "compelledBehaviorOptionChoice" }
  > = {
    kind: "compelledBehaviorOptionChoice",
    holeId: commandOption.holeId,
    value: option,
  };
  const awaitingSave = resolveBattleSubject({
    state: state.state,
    subject: act.subject,
    fills: [targetSelection, optionSelection],
  });
  const savingThrow = requireResultHole(awaitingSave, "savingThrowOutcome");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetSelection,
        optionSelection,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
  );
  return {
    result: resolved,
    route: [
      ...routeEventsOf(act, "Command spell discovery"),
      ...routeEventsOf(awaitingSave, "Command option selection"),
      ...routeEventsOf(resolved, "Command failed save"),
    ],
  };
}

function grappledByCaster(state: BattleState): BattleState {
  return {
    ...state,
    grapples: [
      {
        grapplerId: spellCasterId,
        targetId: spellTargetId,
        escapeDc: difficultyClass(12),
        reachFeet: movementFeet(5),
        hand: "left",
      },
    ],
  };
}

function requireRuntimeCommand(
  state: BattleState,
  command: RuntimeCommandSubject["command"],
): RuntimeCommandAct {
  const candidate = discoverBattleActCandidates(state).find(
    (candidate): candidate is RuntimeCommandCandidate =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === command,
  );
  if (candidate === undefined) {
    throw new Error(`Expected runtime command ${command}.`);
  }
  const routeEvents = battleReducerRouteEventsForDiscoveredAct(
    state,
    candidate,
  );
  if (routeEvents === undefined) {
    throw new Error(`Expected reducer route for runtime command ${command}.`);
  }
  return { ...candidate, routeEvents };
}

function endTurnSubjectFor(
  actorId: CombatantId,
): Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "endTurn" }
> {
  return { tag: "runtimeCommand", actorId, command: "endTurn" };
}

function interruptDecisionFill(
  hole: Extract<BattleHole, { readonly kind: "interruptDecision" }>,
  value: Extract<BattleFill, { readonly kind: "interruptDecision" }>["value"],
): Extract<BattleFill, { readonly kind: "interruptDecision" }> {
  return { kind: "interruptDecision", holeId: hole.holeId, value };
}

function projectState(input: {
  readonly state: BattleState;
  readonly scenario: CommandOptionNextTurnReplayScenario;
  readonly targetId: CombatantId;
  readonly result: Pick<BattleResolutionResult, "tag">;
  readonly droppedObjectCount?: number;
  readonly route: readonly ReducerRouteEvent[];
}): CommandOptionNextTurnProjection {
  const target = requireCombatant(input.state, input.targetId);
  const snapshot = snapshotBattle(input.state);
  const targetSnapshot = snapshot.combatants.find(
    (combatant) => combatant.combatantId === input.targetId,
  );
  if (targetSnapshot === undefined) {
    throw new Error(`Expected target snapshot ${input.targetId}.`);
  }
  return {
    scenario: input.scenario,
    lastResult: lastResult(input.result),
    targetProne: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "prone",
    ),
    targetEffectCount: target.activeEffects.length,
    actionAvailable: snapshot.turn.actionResources.length > 0,
    currentTurnBonusActionUnspent:
      input.state.currentTurnResources.currentHasBonusAction,
    movementSpentFeet: Number(targetSnapshot.movement.spentFeet),
    currentActor: actorName(snapshot.currentActorId),
    pendingCommandOption: pendingCommandOption(target.activeEffects),
    droppedObjectCount: input.droppedObjectCount ?? 0,
    reactionWindowOpen: input.state.interruptStack.length > 0,
    haltSuppressed: input.state.currentTurnResources.compelledHalt !== null,
    route: input.route,
  };
}

function routeEventsOf(
  source: { readonly routeEvents?: readonly ReducerRouteEvent[] },
  label: string,
): readonly ReducerRouteEvent[] {
  if (source.routeEvents === undefined) {
    throw new Error(`Expected public route events for ${label}.`);
  }
  return source.routeEvents;
}

function lastResult(
  result: Pick<BattleResolutionResult, "tag">,
): MbtWitnessLastResult {
  if (result.tag === "needsHoles") return "needsHoles";
  if (result.tag === "invalid") return "invalid";
  return "resolved";
}

function actorName(
  actorId: CombatantId,
): CommandOptionNextTurnProjection["currentActor"] {
  if (actorId === spellCasterId) return "Fighter";
  if (actorId === spellTargetId) return "Goblin";
  throw new Error(`Unexpected actor id ${actorId}.`);
}

function pendingCommandOption(
  effects: readonly BattleActiveEffect[],
): PendingCommandOption {
  const effect = effects.find(
    (candidate) => candidate.kind === "compelledNextTurnBehavior",
  );
  return effect?.kind === "compelledNextTurnBehavior" ? effect.option : "none";
}

function requireResolved(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved result, got ${result.tag}.`);
  }
  return result;
}

function normalizeQuintState(raw: unknown): CommandOptionNextTurnProjection {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Command option state object.");
  }
  const state: Readonly<Record<string, unknown>> = Object.fromEntries(
    Object.entries(raw),
  );
  const protocol = decodeWitnessProtocolState({
    state,
    noInvalidReason: "none",
    protocolField: "qProtocol",
    decodeHole: commandOptionNextTurnProtocolHole,
  });
  return {
    scenario: quintVariantMappedValue(
      state["qScenario"],
      "qScenario",
      commandOptionNextTurnScenarioByQuintTag,
      "Command option next-turn scenario",
    ),
    lastResult: protocol.lastResult,
    targetProne: booleanValue(state["qTargetProne"], "qTargetProne"),
    targetEffectCount: numberFromQuintInt(
      state["qTargetEffectCount"],
      "qTargetEffectCount",
    ),
    actionAvailable: booleanValue(
      state["qActionAvailable"],
      "qActionAvailable",
    ),
    currentTurnBonusActionUnspent: booleanValue(
      state["qCurrentTurnBonusActionUnspent"],
      "qCurrentTurnBonusActionUnspent",
    ),
    movementSpentFeet: numberFromQuintInt(
      state["qMovementSpentFeet"],
      "qMovementSpentFeet",
    ),
    currentActor: currentActorField(state["qCurrentActor"]),
    pendingCommandOption: pendingCommandOptionField(
      state["qPendingCommandOption"],
    ),
    droppedObjectCount: numberFromQuintInt(
      state["qDroppedObjectCount"],
      "qDroppedObjectCount",
    ),
    reactionWindowOpen: booleanValue(
      state["qReactionWindowOpen"],
      "qReactionWindowOpen",
    ),
    haltSuppressed: booleanValue(state["qHaltSuppressed"], "qHaltSuppressed"),
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareState(
  spec: CommandOptionNextTurnProjection,
  impl: CommandOptionNextTurnProjection,
): boolean {
  return isDeepStrictEqual(spec, impl);
}

function currentActorField(
  raw: unknown,
): CommandOptionNextTurnProjection["currentActor"] {
  if (raw === "Fighter" || raw === "Goblin") return raw;
  throw new Error(`Unknown current actor ${String(raw)}.`);
}

function pendingCommandOptionField(raw: unknown): PendingCommandOption {
  if (typeof raw === "string" && isPendingCommandOption(raw)) {
    return raw;
  }
  throw new Error(`Unknown pending Command option ${String(raw)}.`);
}

function isPendingCommandOption(raw: string): raw is PendingCommandOption {
  return pendingCommandOptions.some((option) => option === raw);
}

function commandOptionNextTurnProtocolHole(raw: unknown): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Unknown Command option protocol hole ${String(raw)}.`);
}
