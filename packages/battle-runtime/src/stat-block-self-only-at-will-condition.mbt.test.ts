// RAW-COVERAGE: verification-owner:focused-mbt RAW-STAT-BLOCK-SPELL-INVOCATION-SELF-ONLY-AT-WILL-CONDITION-001
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SPELL_INVOCATION_RESTRICTED_SELF_ONLY_AT_WILL_CONDITION
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt stat-block.spell-invocation.restricted-self-only-at-will-condition
import { isConditionActiveEffectEndingBy } from "./active-effect/condition-ledger.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { isDeepStrictEqual } from "node:util";
import { statBlockId } from "@dnd/shared/game-facts";
import { CastingTimeSchema } from "@dnd/surface/surface/schema";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { expect, it } from "vitest";
import {
  discoverBattleActsWithStatBlockProjectionIssues,
  resolveBattleSubject,
  restoreAuthoredStatBlockExecutionAdmission,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./index.ts";
import {
  BattleSnapshotSchema,
  StatBlockExecutionSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
import { isStatBlockBattleCreatureState } from "./battle-reducer/battle-discovery.ts";
import {
  battleTurnSnapshot,
  snapshotBattle,
} from "./battle-reducer/battle-snapshot.ts";
import { spellTargetListHoleId } from "./battle-reducer/spells-targeting.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  booleanField,
  defineDriver,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  battleId,
  hasCondition,
  statBlockCatalog,
  statBlockCreatureInit,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { startBattle } from "./battle-start.ts";
import { combatantId } from "./identity.ts";
import { statBlockSpellInvocationAdmissionPlan } from "./stat-block-spell-invocation-admission-plan.ts";
import { admitStatBlockSpellInvocations } from "./stat-block-spell-invocation-admission.ts";
import {
  selectStatBlockSpellInvocation,
  statBlockSpellProcedure,
} from "./stat-block-spell-invocation-selection.ts";

const stages = [
  "Initial",
  "ReactionRejected",
  "TargetRejected",
  "Cast",
  "Resumed",
  "Ended",
] as const;
type Stage = (typeof stages)[number];

function mutateEncodedSnapshot(
  encoded: unknown,
  mutate: (node: object) => void,
): unknown {
  const snapshot: unknown = JSON.parse(JSON.stringify(encoded));
  const visit = (value: unknown): void => {
    if (typeof value !== "object" || value === null) return;
    mutate(value);
    for (const child of Object.values(value)) visit(child);
  };
  visit(snapshot);
  return snapshot;
}

function startReplay() {
  const actorId = combatantId("oni");
  const otherId = combatantId("other-creature");
  const oni = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_oni"),
  );
  let session = Result.getOrThrow(
    startBattle({
      battleId: battleId("oni-invisibility-mbt"),
      combatants: [
        statBlockCreatureInit({
          combatantId: actorId,
          statBlock: oni,
          initiative: 20,
        }),
        statBlockCreatureInit({ combatantId: otherId, initiative: 10 }),
      ],
    }),
  );
  const { state: initialState } = session;
  const combatant = initialState.combatants.get(actorId);
  if (!isStatBlockBattleCreatureState(combatant))
    throw new Error("Expected the canonical Oni combatant");
  const actor = combatant;

  const { acts } = discoverBattleActsWithStatBlockProjectionIssues(session);
  const casts = acts.filter(
    ({ subject }) =>
      subject.tag === "bonusActionSpell" && subject.actorId === actorId,
  );
  expect(casts).toHaveLength(1);
  const [cast] = casts;
  if (cast?.subject.tag !== "bonusActionSpell")
    throw new Error("Expected the Oni's Bonus Action cast");
  const { subject } = cast;
  const { procedureRef } = subject;
  expect(subject.mode).toEqual({ tag: "cast" });
  expect(cast.presentation).toMatchObject({
    kind: "spell",
    procedureRef,
    invocation: {
      tag: "statBlock",
      spellId: "invisibility",
      procedure: "directCondition",
    },
  });
  expect(cast.initialHoles).toEqual([]);
  const selectedProcedure = statBlockSpellProcedure(
    actor.origin.execution,
    procedureRef,
  );
  if (selectedProcedure?.access.tag !== "statBlockLeveled")
    throw new Error("Expected the selected Stat Block spell invocation");
  const invocation = selectedProcedure;
  expect(invocation).toMatchObject({
    procedure: "directCondition",
    actionCost: "bonusAction",
    resource: { tag: "statBlockAtWill", castLevel: 2 },
    targeting: { kind: "self" },
    spellRuleFacts: {
      components: { verbal: false, somatic: false, hasMaterial: false },
    },
  });
  const { invocationRef } = selectedProcedure.access;
  expect(cast.presentation).toMatchObject({
    invocation: { invocationRef },
  });
  const selection = selectStatBlockSpellInvocation(
    actor.origin.execution,
    invocationRef,
  );
  if (selection.kind !== "selected")
    throw new Error("Expected the admitted invocation's owning procedure.");
  const { procedureOrdinal } = selection.value.procedure;

  const encoded = Schema.encodeSync(StatBlockExecutionSnapshotSchema)(
    actor.origin.execution,
  );
  const decode = Schema.decodeUnknownResult(StatBlockExecutionSnapshotSchema);
  expect(Result.isSuccess(decode(JSON.parse(JSON.stringify(encoded))))).toBe(
    true,
  );

  function rejectReaction() {
    const reactionTime = Schema.decodeUnknownSync(CastingTimeSchema)({
      kind: "reaction",
      trigger: { kind: "hit_by_attack_roll" },
    });
    const reactionSnapshot = mutateEncodedSnapshot(encoded, (node) => {
      if (
        Reflect.get(node, "tag") === "statBlock" &&
        Reflect.get(node, "actionCost") === "bonusAction"
      ) {
        Reflect.set(node, "castingTime", reactionTime);
      }
    });
    expect(reactionSnapshot).not.toEqual(encoded);
    expect(Result.isFailure(decode(reactionSnapshot))).toBe(true);

    const plan = statBlockSpellInvocationAdmissionPlan(oni, unitLibrary);
    const reactionPlan = plan.map((candidate) => {
      const { definitionJoin } = candidate;
      if (
        candidate.procedureOrdinal !== procedureOrdinal ||
        candidate.groupOrdinal !== invocationRef.groupOrdinal ||
        candidate.invocationOrdinal !== invocationRef.invocationOrdinal ||
        definitionJoin.kind !== "joined" ||
        definitionJoin.value.continuation.kind !== "restricted"
      )
        return candidate;
      return {
        ...candidate,
        definitionJoin: {
          ...definitionJoin,
          value: { ...definitionJoin.value, castingTime: reactionTime },
        },
      };
    });
    expect(reactionPlan).not.toEqual(plan);
    const rejected = Result.getOrThrow(
      admitStatBlockSpellInvocations(actor, session.state, reactionPlan),
    );
    expect(rejected.creature.origin.execution.resourcePools).toEqual(
      actor.origin.execution.resourcePools,
    );
    expect(
      statBlockSpellProcedure(rejected.creature.origin.execution, procedureRef),
    ).toBeUndefined();
  }

  function rejectTarget() {
    const forged = mutateEncodedSnapshot(encoded, (node) => {
      if (Reflect.get(node, "procedure") === "directCondition") {
        Reflect.set(node, "targeting", {
          kind: "targetList",
          minTargets: 1,
          maxTargets: 1,
        });
      }
    });
    expect(forged).not.toEqual(encoded);
    expect(Result.isFailure(decode(forged))).toBe(true);

    const { state } = session;
    const before = snapshotBattle(state);
    const rejected = resolveBattleSubject({
      state,
      subject,
      fills: [
        {
          kind: "spellTargetList",
          holeId: spellTargetListHoleId(invocation),
          value: { targetIds: [otherId] },
          spatialFacts: [],
        },
      ],
    });
    if (rejected.tag !== "invalid")
      throw new Error(
        `Expected off-target fill rejection, received ${rejected.tag}.`,
      );
    expect(rejected.reason).toBe("invalidFill");
    expect(rejected.snapshot).toEqual(before);
  }

  function castSelf() {
    const { state } = session;
    const resolved = resolveBattleSubject({
      state,
      subject,
      fills: [],
    });
    if (resolved.tag !== "resolved")
      throw new Error("Expected the Oni's self-only cast to resolve");
    const caster = resolved.state.combatants.get(actorId);
    if (!isStatBlockBattleCreatureState(caster))
      throw new Error("Expected the Stat Block caster after the cast.");
    expect(resolved.state.currentTurnResources.actionResources).toEqual(
      state.currentTurnResources.actionResources,
    );
    expect(caster.origin.execution.resourcePools).toEqual(
      actor.origin.execution.resourcePools,
    );
    expect(resolved.state.currentTurnResources.spellSlotUsesThisTurn).toEqual(
      state.currentTurnResources.spellSlotUsesThisTurn,
    );
    session = battleRuntimeSessionWithState(session, resolved.state);
  }

  function resumeAndRejectRepeat() {
    const { state } = session;
    const caster = state.combatants.get(actorId);
    if (!isStatBlockBattleCreatureState(caster))
      throw new Error("Expected the Oni after casting Invisibility.");
    const encodedBattle = Schema.encodeSync(BattleSnapshotSchema)(
      snapshotBattle(state),
    );
    const decodedBattle = Schema.decodeUnknownSync(BattleSnapshotSchema)(
      JSON.parse(JSON.stringify(encodedBattle)),
    );
    expect(decodedBattle.turn.bonusActionQuotaAvailable).toBe(false);
    const savedCaster = decodedBattle.combatants.find(
      ({ combatantId }) => combatantId === actorId,
    );
    if (savedCaster?.origin.kind !== "statBlock")
      throw new Error("Expected the persisted Oni execution");
    expect(savedCaster.activeEffectOccurrences).toContainEqual(
      expect.objectContaining({
        activeEffectKind: "condition",
      }),
    );
    const readmitted = Result.getOrThrow(
      restoreAuthoredStatBlockExecutionAdmission({
        state,
        actorId,
        statBlock: oni,
        unitCatalog: unitLibrary,
        snapshot: savedCaster.origin.execution,
      }),
    );
    expect(statBlockSpellProcedure(readmitted.execution, procedureRef)).toEqual(
      invocation,
    );
    const retained = Result.getOrThrow(
      retainBattleRuntimeContinuation(
        battleRuntimeSessionWithState(session, {
          ...state,
          combatants: new Map(state.combatants).set(actorId, {
            ...caster,
            origin: { ...caster.origin, execution: readmitted.execution },
          }),
        }),
        null,
      ),
    );
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(retained),
    );
    const restoredState = restored.session.state;
    expect(restored.transaction).toBeNull();
    expect(restoredState.currentTurnResources).toEqual(
      state.currentTurnResources,
    );
    expect(restoredState.combatants.get(actorId)).toMatchObject({
      concentration: caster.concentration,
      activeEffects: caster.activeEffects,
    });
    const { acts } = discoverBattleActsWithStatBlockProjectionIssues(
      restored.session,
    );
    expect(
      acts.some(
        ({ subject: candidate }) =>
          candidate.tag === "bonusActionSpell" &&
          candidate.actorId === actorId &&
          candidate.procedureRef === procedureRef,
      ),
    ).toBe(false);
    const beforeRepeat = snapshotBattle(restoredState);
    const repeat = resolveBattleSubject({
      state: restoredState,
      subject,
      fills: [],
    });
    if (repeat.tag !== "invalid")
      throw new Error(`Expected spent cast rejection, received ${repeat.tag}.`);
    expect(repeat.reason).toBe("staleSubject");
    expect(repeat.snapshot).toEqual(beforeRepeat);

    expect(restoredState.combatants.get(actorId)).toMatchObject({
      origin: {
        execution: { resourcePools: actor.origin.execution.resourcePools },
      },
    });
    session = restored.session;
  }

  function endConcentration() {
    const { state } = session;
    const { acts } = discoverBattleActsWithStatBlockProjectionIssues(session);
    const end = acts.find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "endConcentration" &&
        subject.actorId === actorId,
    );
    if (end === undefined)
      throw new Error("Expected the discovered End Concentration act.");
    expect(end.initialHoles).toEqual([]);
    const ended = resolveBattleSubject({
      state,
      subject: end.subject,
      fills: [],
    });
    if (ended.tag !== "resolved")
      throw new Error("Expected the restored Oni to end Concentration.");
    const caster = state.combatants.get(actorId);
    const endedCaster = ended.state.combatants.get(actorId);
    if (caster === undefined || endedCaster === undefined)
      throw new Error(
        "Expected the Oni before and after ending Concentration.",
      );
    expect(endedCaster.activeEffects).toEqual(
      caster.activeEffects.filter(
        (effect) =>
          !isConditionActiveEffectEndingBy(effect, "targetAction") ||
          effect.sourceProcedureRef !== procedureRef,
      ),
    );
    expect(ended.state.currentTurnResources).toEqual(
      state.currentTurnResources,
    );
    session = battleRuntimeSessionWithState(session, ended.state);
  }

  function project(stage: Stage) {
    const { state } = session;
    const caster = state.combatants.get(actorId);
    const other = state.combatants.get(otherId);
    if (caster === undefined || other === undefined)
      throw new Error("Expected both replay combatants.");
    const effects = caster.activeEffects
      .filter((effect) =>
        isConditionActiveEffectEndingBy(effect, "targetAction"),
      )
      .filter((effect) =>
        effect.conditions.some((condition) => condition === "invisible"),
      );
    const active = stage === "Cast" || stage === "Resumed";
    expect(effects).toHaveLength(active ? 1 : 0);
    expect(
      other.activeEffects.some(
        (effect) =>
          isConditionActiveEffectEndingBy(effect, "targetAction") &&
          effect.sourceProcedureRef === procedureRef,
      ),
    ).toBe(false);
    if (!active) expect(caster.concentration).toBeNull();
    const turn = battleTurnSnapshot(state);
    return {
      stage,
      actionAvailable: turn.actionResources.some(
        (resource) => resource.source === "turn",
      ),
      bonusAvailable: turn.bonusActionQuotaAvailable,
      casterInvisible: hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, caster),
        "invisible",
      ),
      otherInvisible: hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, other),
        "invisible",
      ),
      sourceMatches:
        caster.concentration?.sourceProcedureRef === procedureRef &&
        effects.length === 1 &&
        effects.every(
          (effect) =>
            effect.sourceCombatantId === actorId &&
            effect.sourceProcedureRef === procedureRef,
        ),
    };
  }

  return {
    rejectReaction,
    rejectTarget,
    castSelf,
    resumeAndRejectRepeat,
    endConcentration,
    project,
  };
}

const driver = defineDriver(
  {
    init: {},
    rejectReaction: {},
    rejectTarget: {},
    castSelf: {},
    resumeAndRejectRepeat: {},
    endConcentration: {},
  },
  () => {
    let replay: ReturnType<typeof startReplay>;
    let stage: Stage;
    return {
      init: () => {
        replay = startReplay();
        stage = "Initial";
      },
      rejectReaction: () => {
        replay.rejectReaction();
        stage = "ReactionRejected";
      },
      rejectTarget: () => {
        replay.rejectTarget();
        stage = "TargetRejected";
      },
      castSelf: () => {
        replay.castSelf();
        stage = "Cast";
      },
      resumeAndRejectRepeat: () => {
        replay.resumeAndRejectRepeat();
        stage = "Resumed";
      },
      endConcentration: () => {
        replay.endConcentration();
        stage = "Ended";
      },
      getState: () => replay.project(stage),
    };
  },
);

function normalize(raw: unknown) {
  const state = quintStateRecord(raw);
  const tag = quintVariantTag(quintField(state, "qStage"), "qStage");
  const stage = stages.find((candidate) => candidate === tag);
  if (stage === undefined) throw new Error(`Unknown replay stage ${tag}.`);
  const projection = quintRecordField(state, "qProjection");
  return {
    stage,
    actionAvailable: booleanField(projection, "actionAvailable"),
    bonusAvailable: booleanField(projection, "bonusAvailable"),
    casterInvisible: booleanField(projection, "casterInvisible"),
    otherInvisible: booleanField(projection, "otherInvisible"),
    sourceMatches: booleanField(projection, "sourceMatches"),
  };
}

it(
  "replays the Oni's self-only at-will Bonus Action through restore and Concentration end",
  async () => {
    const traces: Stage[][] = [];
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "stat-block-self-only-at-will-condition.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver,
      maxSteps: 5,
      needsAllSteps: true,
      stateCheck: stateCheck(normalize, (quint, runtime) => {
        if (!isDeepStrictEqual(quint, runtime)) return false;
        if (quint.stage === "Initial") traces.push([]);
        traces.at(-1)?.push(quint.stage);
        return true;
      }),
    });
    expect(traces).not.toEqual([]);
    for (const comparedStages of traces) expect(comparedStages).toEqual(stages);
  },
  MBT_TEST_TIMEOUT_MS,
);
