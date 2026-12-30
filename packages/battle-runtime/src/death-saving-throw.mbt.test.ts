import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.DEATH_SAVING_THROW_LIFECYCLE
import { describe, expect, it } from "vitest";
import { deathSaveCount } from "@dnd/shared/types";
import {
  deathSaveStateFailures,
  deathSaveStateIsDead,
  deathSaveStateIsStable,
  deathSaveStateSuccesses,
} from "@dnd/shared-algebras/death-saves-algebra";

import {
  booleanField,
  decodeWitnessProtocolState,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
  stringLiteralValue,
  type MbtWitnessLastResult,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  abilityCheckFill,
  characterSeed,
  deathSavingThrowFill,
  fighterId,
  findHole,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  battleId,
  characterId,
  combatantId,
  currentBattleCheckpointFrontierEnvelope,
  discoverBattleActs,
  KNOCKED_OUT_UNCONSCIOUS,
  resolveBattleRuntimeSubject,
  endBattleRuntimeTurn,
  type CharacterBattleCombatantInit,
  type BattleFill,
  type BattleHole,
  type BattleSubject,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

// Runtime path: the session fixture is created through `startBattleSessionRight`;
// the end-turn command and fills use `resolveBattleRuntimeSubject`, and the
// public checkpoint/frontier envelope supplies the ownership projection.

type DeathSavingThrowMbtHole = "DeathSavingThrow" | "FirstAidCheck";
/** What the battle asks about first aid, or null while it asks nothing of it. */
type FirstAidMbtQuestion = {
  readonly ability: string;
  readonly skill: string;
  readonly dc: number;
  readonly advantage: boolean;
  readonly helperWithinFeet: number;
} | null;
type DeathSavingThrowMbtLastResult = MbtWitnessLastResult;
const DEATH_SAVING_THROW_NO_INVALID_REASON = "";
const DEATH_SAVING_THROW_MBT_LAST_INVALID_REASONS = [
  DEATH_SAVING_THROW_NO_INVALID_REASON,
  "invalidFill",
  "staleSubject",
  "wrongActor",
] as const;
type DeathSavingThrowMbtLastInvalidReason =
  (typeof DEATH_SAVING_THROW_MBT_LAST_INVALID_REASONS)[number];
const DEATH_SAVING_THROW_MBT_TURN_ROLES = ["actor", "target"] as const;
type DeathSavingThrowMbtTurnRole =
  (typeof DEATH_SAVING_THROW_MBT_TURN_ROLES)[number];

type DeathSavingThrowMbtFrontier =
  | { readonly kind: "noHoleFrontier" }
  | {
      readonly kind: "ordinaryHoleFrontier";
      readonly replayRootOwner: DeathSavingThrowMbtTurnRole;
      readonly pendingProcedureOwner: DeathSavingThrowMbtTurnRole;
      readonly request: "startTurnDeathSavingThrow";
    };

type DeathSavingThrowMbtProjection = {
  readonly currentTurnRole: DeathSavingThrowMbtTurnRole;
  readonly currentTurnStarted: boolean;
  readonly frontier: DeathSavingThrowMbtFrontier;
  readonly targetHp: number;
  readonly targetUnconscious: boolean;
  readonly targetStable: boolean;
  readonly targetDead: boolean;
  readonly targetDeathSuccesses: number;
  readonly targetDeathFailures: number;
  readonly holes: readonly DeathSavingThrowMbtHole[];
  readonly lastResult: DeathSavingThrowMbtLastResult;
  readonly lastInvalidReason: DeathSavingThrowMbtLastInvalidReason;
  readonly actionSpent: boolean;
  readonly helpAdvantageLeft: boolean;
  readonly firstAidQuestion: FirstAidMbtQuestion;
};

const deathSavingThrowTargetId = combatantId("death-saving-throw-target");

const deathSavingThrowDriverSchema = {
  init: {},
  doDiscoverEndTurnDeathSavingThrow: {},
  doStartActorTurnAfterDeath: {},
  doEndTurnPastDeadTarget: {},
  doFillDeathSavingThrow: {
    roll: mbtPickSchemas.int,
  },
  doRejectStaleDeathSavingThrow: {},
  doRejectWrongActorEndTurnAfterResolved: {},
  doFillNextFace: {
    roll: mbtPickSchemas.int,
  },
  doStartNextBattle: {},
  doRetryDiscover: {},
  doRetryReject: {},
  doRetryAccept: {},
  doKnockOutTargetInstead: {},
  firstAidInit: {},
  doAskFirstAid: {},
  doRefuseFirstAidWithoutReach: {},
  doGiveFirstAid: {
    total: mbtPickSchemas.int,
  },
  doEndTurnBeforeDyingTarget: {},
  doEndTurnWithoutDeathSavingThrow: {},
  doStartNextFirstAidBattle: {},
} as const;

function createDeathSavingThrowDriver() {
  return defineDriver(deathSavingThrowDriverSchema, () => {
    const initialSession = deathSavingThrowBattle(DYING_TARGET);
    const subject = endTurnSubject();
    let session = initialSession;
    let envelope = currentBattleCheckpointFrontierEnvelope(session);
    let fills: readonly BattleFill[] = [];
    let lastResult: DeathSavingThrowMbtLastResult = "init";
    let lastInvalidReason: DeathSavingThrowMbtLastInvalidReason =
      DEATH_SAVING_THROW_NO_INVALID_REASON;

    function resetForFirstAid(target = DYING_TARGET): void {
      reset(withHelpOnMedicine(deathSavingThrowBattle(target)));
    }

    function reset(battle = deathSavingThrowBattle(DYING_TARGET)): void {
      session = battle;
      envelope = currentBattleCheckpointFrontierEnvelope(session);
      fills = [];
      lastResult = "init";
      lastInvalidReason = DEATH_SAVING_THROW_NO_INVALID_REASON;
    }

    function submit(nextFills: readonly BattleFill[]): void {
      fills = nextFills;
      const direct = endBattleRuntimeTurn({
        session,
        actorId: fighterId,
        fills,
      });
      const result = resolveBattleRuntimeSubject({ session, subject, fills });
      expect(direct.tag).toBe(result.tag);
      expect(direct.envelope).toEqual(result.envelope);
      record(result);
    }

    function record(
      result: ReturnType<typeof resolveBattleRuntimeSubject>,
    ): void {
      session = result.session;
      envelope = result.envelope;
      lastResult = result.tag;
      lastInvalidReason =
        result.tag === "invalid"
          ? deathSavingThrowInvalidReason(result.reason)
          : DEATH_SAVING_THROW_NO_INVALID_REASON;
    }

    function fillDeathSavingThrow(roll: number): void {
      const holes = battleRuntimeHoles(envelope);
      const deathSavingThrow = findHole(holes, "deathSavingThrow");
      submit([deathSavingThrowFill(deathSavingThrow, roll)]);
    }

    return {
      init: () => reset(),
      doDiscoverEndTurnDeathSavingThrow: () => {
        submit([]);
      },
      doStartActorTurnAfterDeath: () => {
        record(
          resolveBattleRuntimeSubject({
            session,
            subject: { ...subject, command: "startTurn" },
            fills: [],
          }),
        );
      },
      doEndTurnPastDeadTarget: () => {
        submit([]);
      },
      doFillDeathSavingThrow: ({ roll }) => {
        fillDeathSavingThrow(roll);
      },
      doRejectStaleDeathSavingThrow: () => {
        const hole = findHole(battleRuntimeHoles(envelope), "deathSavingThrow");
        submit([
          {
            ...deathSavingThrowFill(hole, 5),
            holeId: holeId("stale-death-save"),
          },
        ]);
      },
      doRejectWrongActorEndTurnAfterResolved: () => {
        submit(fills);
      },
      doFillNextFace: ({ roll }) => {
        fillDeathSavingThrow(roll);
      },
      doStartNextBattle: () => reset(),
      doRetryDiscover: () => submit([]),
      doRetryReject: () => {
        const hole = findHole(battleRuntimeHoles(envelope), "deathSavingThrow");
        submit([
          {
            ...deathSavingThrowFill(hole, 5),
            holeId: holeId("stale-death-save"),
          },
        ]);
      },
      doRetryAccept: () => fillDeathSavingThrow(5),
      firstAidInit: () => resetForFirstAid(),
      doKnockOutTargetInstead: () => resetForFirstAid(KNOCKED_OUT_TARGET),
      doAskFirstAid: () => record(firstAid(session)),
      // A total that would succeed, without the table's 5 feet.
      doRefuseFirstAidWithoutReach: () =>
        record(firstAid(session, { total: 20, isNear: false })),
      doGiveFirstAid: ({ total }) =>
        record(firstAid(session, { total, isNear: true })),
      doEndTurnBeforeDyingTarget: () => submit([]),
      doEndTurnWithoutDeathSavingThrow: () => submit([]),
      doStartNextFirstAidBattle: () => resetForFirstAid(),
      getState: () =>
        projectDeathSavingThrowMbtState({
          session,
          envelope,
          lastResult,
          lastInvalidReason,
        }),
    };
  });
}

/** The actor begins the offered act of first aid on the target, or answers its check. */
function firstAid(
  session: BattleRuntimeSession,
  answer?: { readonly total: number; readonly isNear: boolean },
) {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "action" &&
      subject.action === "tendFallenCreature" &&
      subject.targetId === deathSavingThrowTargetId,
  );
  if (act === undefined) throw new Error("Expected an offer of first aid.");
  const hole = findHole(act.initialHoles, "abilityCheck");
  const { helperReachRequest: reach, rollMode } = hole;
  const fills =
    answer === undefined
      ? []
      : [
          {
            ...abilityCheckFill(hole, {
              total: answer.total,
              ...(rollMode === undefined ? {} : { rollMode }),
            }),
            ...(answer.isNear && reach !== undefined
              ? { spatialFacts: [reach] }
              : {}),
          },
        ];
  return resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
}

const HELPER_DISTANCE_FEET = {
  fallenCreatureHelperWithin5Feet: 5,
} as const;

function projectFirstAidQuestion(
  holes: readonly BattleHole[],
): FirstAidMbtQuestion {
  const hole = holes.find((candidate) => candidate.kind === "abilityCheck");
  if (hole === undefined) return null;
  const reach = hole.helperReachRequest;
  if (
    reach?.kind !== "fallenCreatureHelperWithin5Feet" ||
    reach.actorId !== fighterId ||
    reach.targetId !== deathSavingThrowTargetId
  )
    throw new Error("Expected the check to ask how near the actor is.");
  return {
    ability: hole.ability,
    skill: String(hole.skill),
    dc: Number(hole.dc),
    advantage: hole.rollMode === "advantage",
    helperWithinFeet: HELPER_DISTANCE_FEET[reach.kind],
  };
}

function normalizeFirstAidQuestion(raw: unknown): FirstAidMbtQuestion {
  if (quintVariantTag(raw, "qState.firstAidQuestion") === "NoFirstAidQuestion")
    return null;
  const question = quintRecordField(
    {
      value: quintVariantValue(
        raw,
        "FirstAidQuestionAsked",
        "qState.firstAidQuestion",
      ),
    },
    "value",
  );
  return {
    ability: String(quintField(question, "ability")),
    skill: String(quintField(question, "skill")),
    dc: numberFromQuintInt(quintField(question, "dc"), "dc"),
    advantage: booleanField(question, "advantage"),
    helperWithinFeet: numberFromQuintInt(
      quintField(question, "helperWithinFeet"),
      "helperWithinFeet",
    ),
  };
}

/** Another creature has helped the actor with its next Medicine check. */
const withHelpOnMedicine = (
  session: BattleRuntimeSession,
): BattleRuntimeSession =>
  battleRuntimeSessionWithState(session, {
    ...session.state,
    helpAbilityChecks: [
      {
        helperId: deathSavingThrowTargetId,
        allyId: fighterId,
        skill: "medicine",
      },
    ],
  });

const deathSavingThrowStateCheck = stateCheck(
  normalizeDeathSavingThrowQuintState,
  (
    spec: DeathSavingThrowMbtProjection,
    impl: DeathSavingThrowMbtProjection,
  ) => {
    expect(impl).toEqual(spec);
    return true;
  },
);

describe("Death Saving Throw MBT parity", () => {
  it(
    "rolls both sides of each edge of a Death Saving Throw in every trace",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-death-saving-throw.mbt.qnt",
        ),
        init: "init",
        step: "everyFaceStep",
        driver: createDeathSavingThrowDriver(),
        // Discover and fill for each of six faces, a new battle between two, and
        // the two steps after the target's death.
        maxSteps: 19,
        needsAllSteps: true,
        stateCheck: deathSavingThrowStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "makes a dying target Stable, or wakes a knocked-out one, by first aid",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-death-saving-throw.mbt.qnt",
        ),
        init: "firstAidInit",
        step: "firstAidStep",
        driver: createDeathSavingThrowDriver(),
        // The question, a refusal, first aid and End Turn for each of four targets
        // and totals, a knock-out before two of them, and a new battle between two.
        maxSteps: 21,
        needsAllSteps: true,
        stateCheck: deathSavingThrowStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "retries a stale Death Saving Throw through direct and subject SDK paths",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-death-saving-throw.mbt.qnt",
        ),
        init: "init",
        step: "retryStep",
        driver: createDeathSavingThrowDriver(),
        maxSteps: 3,
        stateCheck: deathSavingThrowStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "replays start-turn Death Saving Throw holes for a Character Build combatant",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-death-saving-throw.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDeathSavingThrowDriver(),
        maxSteps: 5,
        stateCheck: deathSavingThrowStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeDeathSavingThrowQuintState(
  raw: unknown,
): DeathSavingThrowMbtProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: DEATH_SAVING_THROW_NO_INVALID_REASON,
    decodeHole: deathSavingThrowHoleName,
    compareHoles: (left, right) => left.localeCompare(right),
  });

  return {
    currentTurnRole: stringLiteralValue(
      quintField(state, "currentTurnRole"),
      "qState.currentTurnRole",
      DEATH_SAVING_THROW_MBT_TURN_ROLES,
    ),
    currentTurnStarted: booleanField(state, "currentTurnStarted"),
    frontier: normalizeDeathSavingThrowFrontier(quintField(state, "frontier")),
    targetHp: numberFromQuintInt(
      quintField(state, "targetHp"),
      "qState.targetHp",
    ),
    targetUnconscious: booleanField(state, "targetUnconscious"),
    targetStable: booleanField(state, "targetStable"),
    targetDead: booleanField(state, "targetDead"),
    targetDeathSuccesses: numberFromQuintInt(
      quintField(state, "targetDeathSuccesses"),
      "qState.targetDeathSuccesses",
    ),
    targetDeathFailures: numberFromQuintInt(
      quintField(state, "targetDeathFailures"),
      "qState.targetDeathFailures",
    ),
    holes: protocol.holes,
    lastResult: protocol.lastResult,
    lastInvalidReason: stringLiteralValue(
      protocol.lastInvalidReason,
      "qState.protocol.result",
      DEATH_SAVING_THROW_MBT_LAST_INVALID_REASONS,
    ),
    actionSpent: booleanField(state, "actionSpent"),
    helpAdvantageLeft: booleanField(state, "helpAdvantageLeft"),
    firstAidQuestion: normalizeFirstAidQuestion(
      quintField(state, "firstAidQuestion"),
    ),
  };
}

function projectDeathSavingThrowMbtState(input: {
  readonly session: BattleRuntimeSession;
  readonly envelope: ReturnType<typeof currentBattleCheckpointFrontierEnvelope>;
  readonly lastResult: DeathSavingThrowMbtLastResult;
  readonly lastInvalidReason: DeathSavingThrowMbtLastInvalidReason;
}): DeathSavingThrowMbtProjection {
  const snapshot = input.envelope.checkpoint;
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === deathSavingThrowTargetId,
  );
  if (target == null) {
    throw new Error("Expected Death Saving Throw target in battle snapshot.");
  }
  if (target.zeroHpLifecycle.policy !== "usesDeathSavingThrows") {
    throw new Error("Expected target to use Death Saving Throws.");
  }

  return {
    currentTurnRole:
      snapshot.currentActorId === deathSavingThrowTargetId ? "target" : "actor",
    currentTurnStarted: input.session.state.currentTurnStart === "started",
    frontier: projectDeathSavingThrowFrontier(input.envelope),
    targetHp: target.hp,
    targetUnconscious: target.conditions.includes("unconscious"),
    targetStable: deathSaveStateIsStable(target.zeroHpLifecycle.deathSaves),
    targetDead: deathSaveStateIsDead(target.zeroHpLifecycle.deathSaves),
    targetDeathSuccesses: deathSaveStateSuccesses(
      target.zeroHpLifecycle.deathSaves,
    ),
    targetDeathFailures: deathSaveStateFailures(
      target.zeroHpLifecycle.deathSaves,
    ),
    holes: projectDeathSavingThrowHoles(battleRuntimeHoles(input.envelope)),
    lastResult: input.lastResult,
    lastInvalidReason: stringLiteralValue(
      input.lastInvalidReason,
      "lastInvalidReason",
      DEATH_SAVING_THROW_MBT_LAST_INVALID_REASONS,
    ),
    actionSpent: input.session.state.currentTurnResources.actionTakenThisTurn,
    helpAdvantageLeft: input.session.state.helpAbilityChecks.length > 0,
    firstAidQuestion: projectFirstAidQuestion(
      battleRuntimeHoles(input.envelope),
    ),
  };
}

function normalizeDeathSavingThrowFrontier(
  raw: unknown,
): DeathSavingThrowMbtFrontier {
  const tag = quintVariantTag(raw, "qState.frontier");
  if (tag === "NoHoleFrontier") {
    return { kind: "noHoleFrontier" };
  }
  if (tag !== "OrdinaryHoleFrontier") {
    throw new Error(`Unexpected qState.frontier variant ${tag}.`);
  }
  const value = quintRecordField(
    {
      value: quintVariantValue(raw, "OrdinaryHoleFrontier", "qState.frontier"),
    },
    "value",
  );
  const request = quintVariantTag(
    quintField(value, "request"),
    "qState.frontier.request",
  );
  if (request !== "StartTurnDeathSavingThrow") {
    throw new Error(`Unexpected qState.frontier.request variant ${request}.`);
  }
  return {
    kind: "ordinaryHoleFrontier",
    replayRootOwner: stringLiteralValue(
      quintField(value, "replayRootOwner"),
      "qState.frontier.replayRootOwner",
      DEATH_SAVING_THROW_MBT_TURN_ROLES,
    ),
    pendingProcedureOwner: stringLiteralValue(
      quintField(value, "pendingProcedureOwner"),
      "qState.frontier.pendingProcedureOwner",
      DEATH_SAVING_THROW_MBT_TURN_ROLES,
    ),
    request: "startTurnDeathSavingThrow",
  };
}

function deathSavingThrowInvalidReason(
  reason: string,
): DeathSavingThrowMbtLastInvalidReason {
  if (
    reason === "" ||
    reason === "invalidFill" ||
    reason === "staleSubject" ||
    reason === "wrongActor"
  ) {
    return reason;
  }
  throw new Error(`Unexpected Death Saving Throw invalid reason ${reason}.`);
}

function projectDeathSavingThrowFrontier(
  envelope: ReturnType<typeof currentBattleCheckpointFrontierEnvelope>,
): DeathSavingThrowMbtFrontier {
  if (envelope.frontier.kind !== "holes") {
    return { kind: "noHoleFrontier" };
  }
  const replaySubject = envelope.frontier.replaySubject;
  if (
    replaySubject.tag === "action" &&
    replaySubject.action === "tendFallenCreature"
  )
    return { kind: "noHoleFrontier" };
  if (
    replaySubject.tag !== "runtimeCommand" ||
    replaySubject.command !== "endTurn"
  ) {
    throw new Error(
      "Expected Death Saving Throw replay subject to be End Turn.",
    );
  }
  const pendingProcedure = envelope.frontier.pendingProcedure;
  if (
    pendingProcedure.kind !== "turnBoundary" ||
    pendingProcedure.request.kind !== "startTurnOccurrence" ||
    pendingProcedure.request.occurrence.kind !== "deathSavingThrow"
  ) {
    throw new Error(
      "Expected Death Saving Throw frontier to expose its start-turn occurrence procedure.",
    );
  }
  return {
    kind: "ordinaryHoleFrontier",
    replayRootOwner: roleForCombatant(replaySubject.actorId),
    pendingProcedureOwner: roleForCombatant(
      pendingProcedure.sourceTurn.actorId,
    ),
    request: "startTurnDeathSavingThrow",
  };
}

function roleForCombatant(
  combatantId: CombatantId,
): DeathSavingThrowMbtTurnRole {
  return combatantId === deathSavingThrowTargetId ? "target" : "actor";
}

function battleRuntimeHoles(
  envelope: ReturnType<typeof currentBattleCheckpointFrontierEnvelope>,
): readonly BattleHole[] {
  return envelope.frontier.kind === "holes" ? envelope.frontier.holes : [];
}

type TargetCondition = Pick<
  Parameters<typeof deathSavingThrowCharacterSeed>[0],
  "currentHp" | "zeroHpLifecycle" | "conditions" | "positiveHpUnconscious"
>;
const DYING_TARGET: TargetCondition = {
  currentHp: 0,
  zeroHpLifecycle: {
    policy: "usesDeathSavingThrows",
    deathSaves: {
      tag: "dying",
      deathSaves: {
        successes: deathSaveCount(2),
        failures: deathSaveCount(1),
      },
    },
  },
};
const KNOCKED_OUT_TARGET: TargetCondition = {
  currentHp: 1,
  conditions: ["unconscious"],
  positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
};

function deathSavingThrowBattle(target: TargetCondition): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle-runtime-mbt-death-saving-throw"),
    combatants: [
      deathSavingThrowCharacterSeed({
        combatantId: fighterId,
        characterId: "death-saving-throw-actor-character",
        displayName: "Actor",
        initiative: 20,
        currentHp: 12,
      }),
      deathSavingThrowCharacterSeed({
        combatantId: deathSavingThrowTargetId,
        characterId: "death-saving-throw-target-character",
        displayName: "Target",
        initiative: 10,
        ...target,
      }),
    ],
  });
}

function deathSavingThrowCharacterSeed(input: {
  readonly combatantId: CombatantId;
  readonly characterId: string;
  readonly displayName: string;
  readonly initiative: number;
  readonly currentHp: number;
  readonly zeroHpLifecycle?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["zeroHpLifecycle"];
  readonly conditions?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["conditions"];
  readonly positiveHpUnconscious?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["positiveHpUnconscious"];
}): ReturnType<typeof characterSeed> {
  const seed = characterSeed({
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: input.initiative,
    currentHp: input.currentHp,
    zeroHpLifecycle: input.zeroHpLifecycle,
    conditions: input.conditions,
    positiveHpUnconscious: input.positiveHpUnconscious,
    selectedLoadout: {},
    attack: null,
  });
  if (seed.creatureInit.kind !== "character") {
    throw new Error("Expected Death Saving Throw fixture to be a character.");
  }

  return {
    ...seed,
    creatureInit: {
      ...seed.creatureInit,
      characterId: characterId(input.characterId),
    },
  };
}

function endTurnSubject(): Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "endTurn" }
> {
  return { tag: "runtimeCommand", actorId: fighterId, command: "endTurn" };
}

function projectDeathSavingThrowHoles(
  holes: readonly BattleHole[],
): readonly DeathSavingThrowMbtHole[] {
  return holes.map(projectDeathSavingThrowHole).sort();
}

function projectDeathSavingThrowHole(
  hole: BattleHole,
): DeathSavingThrowMbtHole {
  if (hole.kind === "deathSavingThrow") {
    return "DeathSavingThrow";
  }
  if (hole.kind === "abilityCheck") return "FirstAidCheck";

  throw new Error(`Unexpected Death Saving Throw MBT hole: ${hole.kind}`);
}

function deathSavingThrowHoleName(raw: unknown): DeathSavingThrowMbtHole {
  const tag = quintVariantTag(raw);
  if (tag === "DeathSavingThrow" || tag === "FirstAidCheck") {
    return tag;
  }

  throw new Error(`Unknown Quint Death Saving Throw hole variant: ${tag}`);
}
