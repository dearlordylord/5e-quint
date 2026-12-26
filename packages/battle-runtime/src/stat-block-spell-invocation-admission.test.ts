// RAW-COVERAGE: verification-owner:runtime-test RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
import { isConditionActiveEffectEndingBy } from "./active-effect/condition-ledger.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { statBlockSpellInvocationAdmissionPlan } from "./stat-block-spell-invocation-admission-plan.ts";
import { statBlockSpellcastingGroupOrdinal } from "./identity.ts";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { admitStatBlockSpellInvocations } from "./stat-block-spell-invocation-admission.ts";
import { PositiveInteger } from "@dnd/shared/types";
import {
  CastingTimeSchema,
  StatBlockProcedureResourceOrdinalSchema,
} from "@dnd/surface/surface/schema";
import { Option, Result, Schema } from "effect";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { describe, expect, it } from "vitest";
import { isStatBlockBattleCreatureState } from "./battle-reducer/battle-discovery.ts";
import {
  BattleSnapshotSchema,
  StatBlockExecutionSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
import {
  discoverBattleActsWithStatBlockProjectionIssues,
  resolveBattleSubject,
  restoreAuthoredStatBlockExecutionAdmission,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./index.ts";
import {
  battleRuntimeSessionWithState,
  restoreBattleRuntimeSession,
} from "./battle-runtime-context.ts";
import { restoreStatBlockExecutionAdmission } from "./stat-block-execution.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { spellTargetListHoleId } from "./battle-reducer/spells-targeting.ts";
import { startBattle } from "./battle-start.ts";
import {
  battleId,
  hasCondition,
  admittedStatBlockSource,
  statBlockCatalog,
  statBlockCreatureInit,
  statBlockRecord,
  unitLibrary,
  spellRecord,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  battleProcedureExecutionRefBelongsToCombatant,
  battleProcedureExecutionRefBelongsToScope,
} from "./identity.ts";
import { syntheticSpellcastingProcedureEntry } from "./stat-block-spellcasting-procedure.test-support.ts";
import {
  selectStatBlockSpellInvocation,
  statBlockSpellProcedureInvocations,
  statBlockSpellProcedure,
} from "./stat-block-spell-invocation-selection.ts";

function casterRecord() {
  const record = statBlockRecord();
  const entry = syntheticSpellcastingProcedureEntry({
    unrestrictedSpellId: "magic_missile",
    restrictedSpellId: "cure_wounds",
  });
  return {
    ...record,
    statBlock: {
      ...record.statBlock,
      actions: [entry] as const,
      resources: [
        {
          ordinal: Schema.decodeSync(StatBlockProcedureResourceOrdinalSchema)(
            1,
          ),
          ownership: "each" as const,
          limit: { kind: "daily" as const, uses: PositiveInteger(2) },
        },
      ] as const,
    },
  };
}

describe("Stat Block created substance continuation", () => {
  const substitution = {
    kind: "created_substance_substitution",
    replaces: "water",
    substitute: "wine",
  } as const;
  const targetLimit = { kind: "target_limit", target: "self" } as const;

  it.each(["Djinni", "Synthetic Mixed Invocation"] as const)(
    "keeps %s outside Battle casting with precise continuation evidence",
    (recordName) => {
      const actorId = combatantId("table-world-caster");
      const isCanonical = recordName === "Djinni";
      const sourceSpell = spellRecord("create_food_and_water");
      const syntheticSpell = {
        ...sourceSpell,
        id: unitId("synthetic_table_world_substitution"),
        name: "Synthetic Provisioning",
        provenance: {
          kind: "synthetic-test" as const,
          section: "created substance continuation",
        },
      };
      const catalog: UnitCatalog = {
        getUnit: (id) =>
          id === syntheticSpell.id
            ? Option.some(syntheticSpell)
            : unitLibrary.getUnit(id),
        listUnits: () => [...unitLibrary.listUnits(), syntheticSpell],
        requireUnit: (id) =>
          id === syntheticSpell.id
            ? syntheticSpell
            : unitLibrary.requireUnit(id),
      };
      const base = statBlockRecord();
      const entry = syntheticSpellcastingProcedureEntry();
      const syntheticRecord = {
        ...base,
        id: statBlockId("stat_block_synthetic_provisioner"),
        name: "Synthetic Provisioner",
        provenance: {
          kind: "synthetic-test" as const,
          section: "created substance continuation",
        },
        statBlock: {
          ...base.statBlock,
          actions: [
            {
              ...entry,
              procedure: {
                ...entry.procedure,
                groups: [
                  {
                    kind: "at_will",
                    resourceRefs: { kind: "none" },
                    spells: [
                      {
                        spellId: syntheticSpell.id,
                        restriction: {
                          authoredExpression: "Synthetic mixed restriction.",
                          deltas: [targetLimit, substitution, substitution],
                        },
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
      } as const;
      const session = Result.getOrThrow(
        startBattle({
          battleId: battleId("table-world-spell-continuation"),
          combatants: [
            statBlockCreatureInit({
              combatantId: actorId,
              statBlock: isCanonical
                ? assertStatBlockForTest(
                    statBlockCatalog,
                    statBlockId("stat_block_djinni"),
                  )
                : syntheticRecord,
              unitCatalog: isCanonical ? unitLibrary : catalog,
              initiative: 20,
            }),
          ],
        }),
      );
      const discovery =
        discoverBattleActsWithStatBlockProjectionIssues(session);
      const actor = session.state.combatants.get(actorId);
      if (!isStatBlockBattleCreatureState(actor))
        throw new Error("Expected the admitted Stat Block actor");
      const issues = discovery.statBlockProjectionIssues
        .find(({ combatantId }) => combatantId === actorId)
        ?.issues.flatMap(({ source }) =>
          source.kind === "spellInvocation" ? [source] : [],
        );
      expect(issues).toHaveLength(1);
      const [issue] = issues ?? [];
      if (issue === undefined)
        throw new Error("Expected a created substance continuation");
      const contextlessSession = restoreBattleRuntimeSession({
        state: session.state,
        characters: new Map(),
        statBlocks: new Map(),
      });
      expect(
        discoverBattleActsWithStatBlockProjectionIssues(contextlessSession)
          .statBlockProjectionIssues,
      ).toEqual([
        {
          combatantId: actorId,
          issues: [{ tag: "statBlockProjectionIssue", source: issue }],
        },
      ]);
      expect(issue).toMatchObject({
        nonExecutableReason: "unsupportedRestriction",
        invocationRef: {
          groupOrdinal: isCanonical ? 1 : 0,
          invocationOrdinal: 0,
        },
        tableWorldContinuation: {
          ordinal: isCanonical ? 1 : 2,
          delta: substitution,
        },
        unsupportedDeltas: isCanonical
          ? []
          : [
              { ordinal: 1, delta: targetLimit },
              { ordinal: 3, delta: substitution },
            ],
      });
      const selection = selectStatBlockSpellInvocation(
        actor.origin.execution,
        issue.invocationRef,
      );
      expect(selection).toMatchObject({
        kind: "selected",
        value: {
          procedure: {
            section: "actions",
            procedureOrdinal: isCanonical ? 5 : 99,
          },
          invocation: {
            dispatch: {
              kind: "unsupported",
              reason: "unsupportedRestriction",
            },
          },
        },
      });
      expect(
        discovery.acts.some(
          ({ presentation }) =>
            presentation.kind === "spell" &&
            presentation.invocation.tag === "statBlock" &&
            presentation.invocation.invocationRef.procedureRef ===
              issue.invocationRef.procedureRef &&
            presentation.invocation.invocationRef.groupOrdinal ===
              issue.invocationRef.groupOrdinal &&
            presentation.invocation.invocationRef.invocationOrdinal ===
              issue.invocationRef.invocationOrdinal,
        ),
      ).toBe(false);
    },
  );
});

describe("Stat Block invocation production admission", () => {
  it("discovers the Oni’s self-only Invisibility and casts it as a Bonus Action", () => {
    const actorId = combatantId("oni");
    const otherId = combatantId("other-creature");
    const oni = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_oni"),
    );
    const session = Result.getOrThrow(
      startBattle({
        battleId: battleId("oni-invisibility-admission"),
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
    const { state } = session;
    const actor = state.combatants.get(actorId);
    if (!isStatBlockBattleCreatureState(actor))
      throw new Error("Expected the canonical Oni combatant");

    const { acts } = discoverBattleActsWithStatBlockProjectionIssues(session);
    const casts = acts.filter(
      ({ subject }) =>
        subject.tag === "bonusActionSpell" && subject.actorId === actorId,
    );
    expect(casts).toHaveLength(1);
    const [cast] = casts;
    if (cast?.subject.tag !== "bonusActionSpell")
      throw new Error("Expected the Oni's Bonus Action cast");
    expect(cast.subject.mode).toEqual({ tag: "cast" });
    expect(cast.presentation).toMatchObject({
      kind: "spell",
      procedureRef: cast.subject.procedureRef,
      invocation: {
        tag: "statBlock",
        spellId: "invisibility",
        procedure: "directCondition",
      },
    });
    expect(cast.initialHoles).toEqual([]);
    const invocation = statBlockSpellProcedure(
      actor.origin.execution,
      cast.subject.procedureRef,
    );
    expect(invocation).toMatchObject({
      procedure: "directCondition",
      actionCost: "bonusAction",
      resource: { tag: "statBlockAtWill", castLevel: 2 },
      targeting: { kind: "self" },
      spellRuleFacts: {
        components: { verbal: false, somatic: false, hasMaterial: false },
      },
    });
    if (invocation?.access.tag !== "statBlockLeveled")
      throw new Error("Expected the selected Stat Block spell invocation");
    expect(cast.presentation).toMatchObject({
      invocation: { invocationRef: invocation.access.invocationRef },
    });

    const encoded = Schema.encodeSync(StatBlockExecutionSnapshotSchema)(
      actor.origin.execution,
    );
    const decode = Schema.decodeUnknownResult(StatBlockExecutionSnapshotSchema);
    const decoded = Result.getOrThrow(
      decode(JSON.parse(JSON.stringify(encoded))),
    );
    const restoredExecution = Result.getOrThrow(
      restoreAuthoredStatBlockExecutionAdmission({
        state,
        actorId,
        statBlock: oni,
        unitCatalog: unitLibrary,
        snapshot: decoded,
      }),
    );
    expect(
      statBlockSpellProcedure(
        restoredExecution.execution,
        cast.subject.procedureRef,
      ),
    ).toEqual(invocation);
    const forged = mutateEncodedSnapshot(encoded, (node) => {
      if (Reflect.get(node, "procedure") === "directCondition") {
        Reflect.set(node, "targeting", {
          kind: "targetList",
          minTargets: 1,
          maxTargets: 1,
        });
      }
    });
    expect(Result.isFailure(decode(forged))).toBe(true);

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

    const reactionPlan = statBlockSpellInvocationAdmissionPlan(
      oni,
      unitLibrary,
    ).map((candidate) => {
      const { definitionJoin } = candidate;
      if (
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
    const rejected = Result.getOrThrow(
      admitStatBlockSpellInvocations(actor, state, reactionPlan),
    );
    expect(
      statBlockSpellProcedure(
        rejected.creature.origin.execution,
        cast.subject.procedureRef,
      ),
    ).toBeUndefined();

    expect(
      resolveBattleSubject({
        state,
        subject: cast.subject,
        fills: [
          {
            kind: "spellTargetList",
            holeId: spellTargetListHoleId(invocation),
            value: { targetIds: [otherId] },
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const resolved = resolveBattleSubject({
      state,
      subject: cast.subject,
      fills: [],
    });
    if (resolved.tag !== "resolved")
      throw new Error("Expected the Oni's self-only cast to resolve");
    const caster = resolved.state.combatants.get(actorId);
    const other = resolved.state.combatants.get(otherId);
    if (caster?.origin.kind !== "statBlock" || other === undefined)
      throw new Error("Expected both combatants after the cast");
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, caster),
        "invisible",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, other),
        "invisible",
      ),
    ).toBe(false);
    expect(caster.concentration).toMatchObject({
      sourceProcedureRef: cast.subject.procedureRef,
    });
    expect(resolved.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
    expect(resolved.state.currentTurnResources.actionResources).toEqual(
      state.currentTurnResources.actionResources,
    );
    const after = discoverBattleActsWithStatBlockProjectionIssues(
      battleRuntimeSessionWithState(session, resolved.state),
    ).acts;
    expect(
      after.some(
        ({ subject }) =>
          subject.tag === "bonusActionSpell" && subject.actorId === actorId,
      ),
    ).toBe(false);
    const isClawAttack = ({ presentation }: (typeof acts)[number]) =>
      presentation.kind === "attack" && presentation.name === "Claw";
    const claw = acts.find(isClawAttack);
    expect(claw).toBeDefined();
    expect(after.find(isClawAttack)?.subject).toEqual(claw?.subject);

    const encodedBattle = Schema.encodeSync(BattleSnapshotSchema)(
      resolved.snapshot,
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
        state: resolved.state,
        actorId,
        statBlock: oni,
        unitCatalog: unitLibrary,
        snapshot: savedCaster.origin.execution,
      }),
    );
    expect(
      statBlockSpellProcedure(readmitted.execution, cast.subject.procedureRef),
    ).toEqual(invocation);
    const retained = Result.getOrThrow(
      retainBattleRuntimeContinuation(
        battleRuntimeSessionWithState(session, {
          ...resolved.state,
          combatants: new Map(resolved.state.combatants).set(actorId, {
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
      resolved.state.currentTurnResources,
    );
    expect(restoredState.combatants.get(actorId)).toMatchObject({
      concentration: caster.concentration,
      activeEffects: caster.activeEffects,
    });
    expect(
      resolveBattleSubject({
        state: restoredState,
        subject: cast.subject,
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });

    const ended = resolveBattleSubject({
      state: restoredState,
      subject: { tag: "runtimeCommand", command: "endConcentration", actorId },
      fills: [],
    });
    if (ended.tag !== "resolved")
      throw new Error("Expected the restored Oni to end Concentration");
    const endedCaster = ended.state.combatants.get(actorId);
    if (endedCaster === undefined) throw new Error("Expected the restored Oni");
    expect(endedCaster.concentration).toBeNull();
    expect(endedCaster.activeEffects).toEqual(
      caster.activeEffects.filter(
        (effect) => !isConditionActiveEffectEndingBy(effect, "targetAction"),
      ),
    );
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, endedCaster),
        "invisible",
      ),
    ).toBe(false);
  });

  it("discovers and casts a synthetic self-only spell on the caster", () => {
    const spell = {
      ...spellRecord("invisibility"),
      id: unitId("synthetic_veil_spell"),
      name: "Synthetic Veil Spell",
      provenance: {
        kind: "synthetic-test" as const,
        section: "synthetic self-target restriction witness",
      },
    };
    const unitCatalog: UnitCatalog = {
      getUnit: (id) =>
        id === spell.id ? Option.some(spell) : unitLibrary.getUnit(id),
      listUnits: () => [...unitLibrary.listUnits(), spell],
      requireUnit: (id) =>
        id === spell.id ? spell : unitLibrary.requireUnit(id),
    };
    const template = statBlockRecord();
    const entry = syntheticSpellcastingProcedureEntry({
      name: "Synthetic Veil",
    });
    const selfCastEntry: typeof entry = {
      ...entry,
      procedure: {
        ...entry.procedure,
        components: { v: false, s: false, m: false },
        groups: [
          {
            kind: "at_will",
            resourceRefs: { kind: "none" },
            spells: [
              {
                spellId: spell.id,
                restriction: {
                  authoredExpression: "Synthetic target constraint.",
                  deltas: [{ kind: "target_limit", target: "self" }],
                },
              },
            ],
          },
        ],
      },
    };
    const actorId = combatantId("synthetic-veil-warden");
    const otherId = combatantId("synthetic-bystander");
    const session = Result.getOrThrow(
      startBattle({
        battleId: battleId("synthetic-self-restriction"),
        combatants: [
          statBlockCreatureInit({
            combatantId: actorId,
            unitCatalog,
            initiative: 20,
            statBlock: {
              ...template,
              id: statBlockId("stat_block_synthetic_veil_warden"),
              name: "Synthetic Veil Warden",
              provenance: spell.provenance,
              statBlock: {
                ...template.statBlock,
                bonusActions: [selfCastEntry],
              },
            },
          }),
          statBlockCreatureInit({ combatantId: otherId, initiative: 10 }),
        ],
      }),
    );
    const { acts } = discoverBattleActsWithStatBlockProjectionIssues(session);
    const cast = acts.find(
      ({ subject }) =>
        subject.tag === "bonusActionSpell" && subject.actorId === actorId,
    );
    if (cast?.subject.tag !== "bonusActionSpell")
      throw new Error("Expected the synthetic Bonus Action cast");
    expect(cast.presentation).toMatchObject({
      kind: "spell",
      invocation: {
        tag: "statBlock",
        spellId: spell.id,
        procedure: "directCondition",
      },
    });
    expect(cast.initialHoles).toEqual([]);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: cast.subject,
        fills: [
          {
            kind: "spellTargetList",
            holeId: spellTargetListHoleId({ procedure: "directCondition" }),
            value: { targetIds: [otherId] },
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: cast.subject,
      fills: [],
    });
    if (resolved.tag !== "resolved")
      throw new Error("Expected the synthetic self-only cast to resolve");
    const caster = resolved.state.combatants.get(actorId);
    const other = resolved.state.combatants.get(otherId);
    if (caster === undefined || other === undefined)
      throw new Error("Expected both synthetic combatants after the cast");
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, caster),
        "invisible",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, other),
        "invisible",
      ),
    ).toBe(false);
    expect(resolved.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
  });

  it("consumes the caller catalog once and retains only executable mechanical facts", () => {
    const casterId = combatantId("synthetic-spellcaster");
    const started = startBattle({
      battleId: battleId("stat-block-invocation-admission"),
      combatants: [
        statBlockCreatureInit({
          combatantId: casterId,
          statBlock: casterRecord(),
          initiative: 20,
        }),
      ],
    });
    expect(Result.isSuccess(started)).toBe(true);
    if (Result.isFailure(started)) throw new Error("Expected admitted caster");
    const actor = started.success.state.combatants.get(casterId);
    if (actor?.origin.kind !== "statBlock")
      throw new Error("Expected Stat Block actor");
    const invocations = statBlockSpellProcedureInvocations(
      actor.origin.execution,
    );
    expect(invocations).toHaveLength(1);
    const presentation = started.success.context.statBlocks.get(casterId);
    expect(presentation?.spellPresentationSources).toHaveLength(1);
    expect(presentation?.spellPresentationSources[0]?.invocation.spell.id).toBe(
      "magic_missile",
    );

    const invocation = invocations[0];
    if (invocation === undefined)
      throw new Error("Expected executable invocation");
    expect(invocation.access.tag).toBe("statBlockLeveled");
    expect(invocation.resource).toEqual({
      tag: "statBlockAtWill",
      castLevel: 1,
    });
    expect(invocation.spellRuleFacts.castingSource.tag).toBe("statBlock");
    expect(JSON.stringify(invocation)).not.toContain("magic_missile");
    expect(JSON.stringify(actor.origin)).not.toContain(
      "spellInvocationAdmissionPlan",
    );
    expect(
      battleProcedureExecutionRefBelongsToCombatant(
        invocation.sourceProcedureRef,
        casterId,
      ),
    ).toBe(true);
    expect(
      battleProcedureExecutionRefBelongsToScope(
        invocation.sourceProcedureRef,
        actor.origin.execution.scopeRef,
      ),
    ).toBe(true);
    expect(
      statBlockSpellProcedure(
        actor.origin.execution,
        invocation.sourceProcedureRef,
      ),
    ).toEqual(invocation);
    const binding = actor.origin.execution.procedureBindings.find(
      (candidate) => candidate.procedure.kind === "spellcasting",
    );
    if (binding?.procedure.kind !== "spellcasting")
      throw new Error("Expected spellcasting binding");
    const encoded = Schema.encodeSync(StatBlockExecutionSnapshotSchema)(
      actor.origin.execution,
    );
    const source = invocation.spellRuleFacts.castingSource;
    if (source.tag !== "statBlock")
      throw new Error("Expected Stat Block caster source");
    const wrongCoordinates: unknown = JSON.parse(
      JSON.stringify(encoded).replace(
        JSON.stringify(source.invocationRef),
        JSON.stringify({ ...source.invocationRef, groupOrdinal: 999 }),
      ),
    );
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(StatBlockExecutionSnapshotSchema)(
          wrongCoordinates,
        ),
      ),
    ).toBe(true);
    const decoded = Schema.decodeUnknownResult(
      StatBlockExecutionSnapshotSchema,
    )(JSON.parse(JSON.stringify(encoded)));
    expect(Result.isSuccess(decoded)).toBe(true);
    if (Result.isFailure(decoded))
      throw new Error("Expected valid execution snapshot");
    const restoreInput = {
      state: started.success.state,
      actorId: casterId,
      statBlock: casterRecord(),
      unitCatalog: unitLibrary,
      snapshot: decoded.success,
    };
    expect(
      Result.isFailure(
        restoreStatBlockExecutionAdmission(
          started.success.state.battleId,
          casterId,
          admittedStatBlockSource(casterRecord()),
          decoded.success,
        ),
      ),
    ).toBe(true);
    const restored = restoreAuthoredStatBlockExecutionAdmission(restoreInput);
    expect(Result.isSuccess(restored)).toBe(true);
    if (Result.isSuccess(restored))
      expect(
        statBlockSpellProcedureInvocations(restored.success.execution),
      ).toEqual(invocations);
    const changedMechanics = Schema.decodeUnknownResult(
      StatBlockExecutionSnapshotSchema,
    )(
      Schema.encodeUnknownSync(StatBlockExecutionSnapshotSchema)({
        ...decoded.success,
        procedureBindings: decoded.success.procedureBindings.map((binding) =>
          binding.procedure.kind !== "spellcasting"
            ? binding
            : {
                ...binding,
                procedure: {
                  ...binding.procedure,
                  groups: binding.procedure.groups.map((group) => ({
                    ...group,
                    invocations: group.invocations.map((candidate) =>
                      candidate.dispatch.kind !== "executable"
                        ? candidate
                        : {
                            ...candidate,
                            dispatch: {
                              ...candidate.dispatch,
                              executions: candidate.dispatch.executions.map(
                                (execution) => ({
                                  ...execution,
                                  spellRuleFacts: {
                                    ...execution.spellRuleFacts,
                                    components: {
                                      ...execution.spellRuleFacts.components,
                                      verbal:
                                        !execution.spellRuleFacts.components
                                          .verbal,
                                    },
                                  },
                                }),
                              ),
                            },
                          },
                    ),
                  })),
                },
              },
        ),
      }),
    );
    expect(Result.isSuccess(changedMechanics)).toBe(true);
    if (Result.isFailure(changedMechanics))
      throw new Error("Expected structurally valid altered mechanics");
    const changedRestore = restoreAuthoredStatBlockExecutionAdmission({
      ...restoreInput,
      snapshot: changedMechanics.success,
    });
    expect(Result.isFailure(changedRestore)).toBe(true);
    if (Result.isFailure(changedRestore))
      expect(changedRestore.failure).toMatchObject({
        reason: "procedureBindingsMismatch",
      });
    const missingDefinitionEntry = syntheticSpellcastingProcedureEntry({
      unrestrictedSpellId: "synthetic_missing_definition",
      restrictedSpellId: "cure_wounds",
    });
    const missingDefinitionRecord = {
      ...casterRecord(),
      statBlock: {
        ...casterRecord().statBlock,
        actions: [missingDefinitionEntry] as const,
      },
    };
    expect(
      Result.isFailure(
        restoreAuthoredStatBlockExecutionAdmission({
          ...restoreInput,
          statBlock: missingDefinitionRecord,
        }),
      ),
    ).toBe(true);
    expect(binding.procedure.groups[0].invocations[1]?.dispatch).toEqual({
      kind: "unsupported",
      reason: "unsupportedRestriction",
    });
    expect(binding.procedure.groups[1]?.invocations[0].dispatch).toEqual({
      kind: "unsupported",
      reason: "missingDefinition",
    });
  });
  it.each([
    ["ray_of_frost", "missingCasterAttackBonus"],
    ["hold_person", "missingCasterSaveDc"],
    ["magic_missile", "executable"],
  ] as const)(
    "reports exact absent caster facts for %s",
    (spellId, expected) => {
      const record = casterRecord();
      const entry = syntheticSpellcastingProcedureEntry({
        unrestrictedSpellId: spellId,
      });
      const {
        spellSaveDc: _dc,
        spellAttackBonus: _attack,
        ...procedure
      } = entry.procedure;
      const casterId = combatantId("synthetic-missing-caster-facts");
      const started = startBattle({
        battleId: battleId("missing-caster-facts"),
        combatants: [
          statBlockCreatureInit({
            combatantId: casterId,
            statBlock: {
              ...record,
              statBlock: {
                ...record.statBlock,
                actions: [{ ...entry, procedure }],
              },
            },
            initiative: 20,
          }),
        ],
      });
      expect(Result.isSuccess(started)).toBe(true);
      if (Result.isFailure(started)) throw new Error("Expected admitted actor");
      const actor = started.success.state.combatants.get(casterId);
      if (actor?.origin.kind !== "statBlock")
        throw new Error("Expected Stat Block actor");
      const binding = actor.origin.execution.procedureBindings.find(
        (candidate) => candidate.procedure.kind === "spellcasting",
      );
      if (binding?.procedure.kind !== "spellcasting")
        throw new Error("Expected spellcasting binding");
      const dispatch = binding.procedure.groups[0].invocations[0].dispatch;
      if (expected === "executable") expect(dispatch.kind).toBe("executable");
      else expect(dispatch).toEqual({ kind: "unsupported", reason: expected });
    },
  );
  it("reports both absent caster facts for a synthetic attack-and-save spell", () => {
    const spell = {
      ...spellRecord("ice_knife"),
      id: unitId("synthetic_attack_and_save_probe"),
      name: "Synthetic Attack and Save Probe",
      provenance: {
        kind: "synthetic-test" as const,
        section: "synthetic caster requirements",
      },
    };
    const unitCatalog: UnitCatalog = {
      getUnit: (id) =>
        id === spell.id ? Option.some(spell) : unitLibrary.getUnit(id),
      listUnits: () => [...unitLibrary.listUnits(), spell],
      requireUnit: (id) =>
        id === spell.id ? spell : unitLibrary.requireUnit(id),
    };
    const entry = syntheticSpellcastingProcedureEntry({
      unrestrictedSpellId: spell.id,
    });
    const {
      spellSaveDc: _dc,
      spellAttackBonus: _attack,
      ...procedure
    } = entry.procedure;
    const record = casterRecord();
    const casterId = combatantId("synthetic-both-missing-caster-facts");
    const started = startBattle({
      battleId: battleId("both-missing-caster-facts"),
      combatants: [
        {
          ...statBlockCreatureInit({
            combatantId: casterId,
            statBlock: {
              ...record,
              statBlock: {
                ...record.statBlock,
                actions: [{ ...entry, procedure }],
              },
            },
            initiative: 20,
          }),
          unitCatalog,
        },
      ],
    });
    if (Result.isFailure(started)) throw new Error("Expected admitted actor");
    const actor = started.success.state.combatants.get(casterId);
    if (actor?.origin.kind !== "statBlock")
      throw new Error("Expected Stat Block actor");
    const binding = actor.origin.execution.procedureBindings.find(
      (candidate) => candidate.procedure.kind === "spellcasting",
    );
    if (binding?.procedure.kind !== "spellcasting")
      throw new Error("Expected spellcasting binding");
    expect(binding.procedure.groups[0].invocations[0].dispatch).toEqual({
      kind: "unsupported",
      reason: "missingCasterAttackBonusAndSaveDc",
    });
    expect(statBlockSpellProcedureInvocations(actor.origin.execution)).toEqual(
      [],
    );
  });

  it.each(["produce_flame", "hunters_mark"] as const)(
    "rejects %s without a Stat Block continuation owner",
    (spellId) => {
      const record = casterRecord();
      const entry = syntheticSpellcastingProcedureEntry({
        unrestrictedSpellId: spellId,
      });
      const casterId = combatantId("synthetic-missing-continuation");
      const started = startBattle({
        battleId: battleId("missing-continuation-owner"),
        combatants: [
          statBlockCreatureInit({
            combatantId: casterId,
            statBlock: {
              ...record,
              statBlock: { ...record.statBlock, actions: [entry] },
            },
            initiative: 20,
          }),
        ],
      });
      if (Result.isFailure(started))
        throw new Error("Expected admitted parent actor.");
      const actor = started.success.state.combatants.get(casterId);
      if (actor?.origin.kind !== "statBlock")
        throw new Error("Expected Stat Block actor.");
      const binding = actor.origin.execution.procedureBindings.find(
        (candidate) => candidate.procedure.kind === "spellcasting",
      );
      if (binding?.procedure.kind !== "spellcasting")
        throw new Error("Expected spellcasting binding.");
      expect(binding.procedure.groups[0].invocations[0].dispatch).toEqual({
        kind: "unsupported",
        reason: "missingChildProcedureOwner",
      });
    },
  );
  it("rejects a mismatched transient plan before replacing actor execution", () => {
    const casterId = combatantId("synthetic-plan-mismatch");
    const started = startBattle({
      battleId: battleId("stat-block-plan-mismatch"),
      combatants: [
        statBlockCreatureInit({
          combatantId: casterId,
          statBlock: casterRecord(),
          initiative: 20,
        }),
      ],
    });
    if (Result.isFailure(started)) throw new Error("Expected admitted caster");
    const actor = started.success.state.combatants.get(casterId);
    if (actor?.origin.kind !== "statBlock")
      throw new Error("Expected Stat Block actor");
    const execution = actor.origin.execution;
    const admitted = admitStatBlockSpellInvocations(
      { ...actor, origin: actor.origin },
      started.success.state,
      [],
    );
    expect(admitted).toEqual(Result.fail("admissionPlanMismatch"));
    expect(actor.origin.execution).toBe(execution);
  });
});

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

it.each(["actionCost", "spellSaveDc", "spellAttackBonus"] as const)(
  "rejects a persisted child whose %s contradicts its owning procedure",
  (field) => {
    const casterId = combatantId("synthetic-header-corruption");
    const started = startBattle({
      battleId: battleId("header-corruption"),
      combatants: [
        statBlockCreatureInit({
          combatantId: casterId,
          statBlock: casterRecord(),
          initiative: 20,
        }),
      ],
    });
    if (Result.isFailure(started)) throw new Error("Expected admitted caster");
    const actor = started.success.state.combatants.get(casterId);
    if (actor?.origin.kind !== "statBlock")
      throw new Error("Expected Stat Block actor");
    let changed = 0;
    const forged = mutateEncodedSnapshot(
      Schema.encodeSync(StatBlockExecutionSnapshotSchema)(
        actor.origin.execution,
      ),
      (node) => {
        if (
          field === "actionCost" &&
          Reflect.get(node, field) === "magicAction" &&
          (Reflect.get(node, "tag") === "statBlock" ||
            Reflect.has(node, "spellRuleFacts"))
        ) {
          Reflect.set(node, field, "bonusAction");
          changed += 1;
        } else if (
          field !== "actionCost" &&
          Reflect.get(node, "tag") === "statBlock"
        ) {
          const value = Reflect.get(node, field);
          if (typeof value === "number") {
            Reflect.set(node, field, value + 1);
            changed += 1;
          }
        }
      },
    );
    expect(changed).toBe(field === "actionCost" ? 2 : 1);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(StatBlockExecutionSnapshotSchema)(forged),
      ),
    ).toBe(true);
  },
);

it("rejects a limited child transplanted onto a sibling invocation's pool", () => {
  const record = casterRecord();
  const entry = record.statBlock.actions[0];
  const atWill = entry.procedure.groups[0];
  const limited = entry.procedure.groups[1];
  if (atWill?.kind !== "at_will" || limited?.kind !== "limited")
    throw new Error("Expected canonical groups");
  const casterId = combatantId("synthetic-pool-corruption");
  const started = startBattle({
    battleId: battleId("pool-corruption"),
    combatants: [
      statBlockCreatureInit({
        combatantId: casterId,
        statBlock: {
          ...record,
          statBlock: {
            ...record.statBlock,
            actions: [
              {
                ...entry,
                procedure: {
                  ...entry.procedure,
                  groups: [
                    atWill,
                    {
                      ...limited,
                      spells: [
                        { spellId: unitId("magic_missile") },
                        { spellId: unitId("false_life") },
                      ],
                    },
                  ],
                },
              },
            ],
          },
        },
        initiative: 20,
      }),
    ],
  });
  if (Result.isFailure(started)) throw new Error("Expected admitted caster");
  const actor = started.success.state.combatants.get(casterId);
  if (actor?.origin.kind !== "statBlock")
    throw new Error("Expected Stat Block actor");
  const resources = statBlockSpellProcedureInvocations(actor.origin.execution)
    .map((invocation) => invocation.resource)
    .filter((resource) => resource.tag === "statBlockLimited");
  const first = resources[0],
    sibling = resources[1];
  if (first === undefined || sibling === undefined)
    throw new Error("Expected two independently owned pools");
  expect(first.resourcePoolRef).not.toBe(sibling.resourcePoolRef);
  let changed = 0;
  const forged = mutateEncodedSnapshot(
    Schema.encodeSync(StatBlockExecutionSnapshotSchema)(actor.origin.execution),
    (node) => {
      if (
        Reflect.get(node, "tag") === "statBlockLimited" &&
        Reflect.get(node, "resourcePoolRef") === first.resourcePoolRef
      ) {
        Reflect.set(node, "resourcePoolRef", sibling.resourcePoolRef);
        changed += 1;
      }
    },
  );
  expect(changed).toBe(1);
  expect(
    Result.isFailure(
      Schema.decodeUnknownResult(StatBlockExecutionSnapshotSchema)(forged),
    ),
  ).toBe(true);
});

it.each(["coordinate", "continuation"] as const)(
  "rejects a catalog plan with a mismatched %s atomically",
  (mismatch) => {
    const record = casterRecord();
    const casterId = combatantId("synthetic-corrupted-plan");
    const started = startBattle({
      battleId: battleId("corrupted-plan"),
      combatants: [
        statBlockCreatureInit({
          combatantId: casterId,
          statBlock: record,
          initiative: 20,
        }),
      ],
    });
    if (Result.isFailure(started)) throw new Error("Expected admitted caster");
    const actor = started.success.state.combatants.get(casterId);
    if (actor?.origin.kind !== "statBlock")
      throw new Error("Expected Stat Block actor");
    const plan = statBlockSpellInvocationAdmissionPlan(record, unitLibrary);
    const restricted = plan.find(
      (candidate) =>
        candidate.definitionJoin.kind === "joined" &&
        candidate.definitionJoin.value.continuation.kind === "restricted",
    );
    if (restricted === undefined)
      throw new Error("Expected restricted authored alternative");
    const forged = plan.map((candidate, index) =>
      index !== 0
        ? candidate
        : mismatch === "coordinate"
          ? {
              ...candidate,
              groupOrdinal: statBlockSpellcastingGroupOrdinal(999),
            }
          : { ...candidate, definitionJoin: restricted.definitionJoin },
    );
    const before = actor.origin.execution;
    expect(
      admitStatBlockSpellInvocations(
        { ...actor, origin: actor.origin },
        started.success.state,
        forged,
      ),
    ).toEqual(Result.fail("admissionPlanMismatch"));
    expect(actor.origin.execution).toBe(before);
  },
);

it("reports an unowned fixed condition duration as unsupported for a stat block", async () => {
  const { default: sunburstInput } =
    await import("../../surface/content/sunburst.json");
  const { decodeSpellRecordSync } = await import("@dnd/surface/surface/schema");
  const spell = decodeSpellRecordSync(sunburstInput);
  const unitCatalog: UnitCatalog = {
    getUnit: (id) =>
      id === spell.id ? Option.some(spell) : unitLibrary.getUnit(id),
    listUnits: () => [...unitLibrary.listUnits(), spell],
    requireUnit: (id) =>
      id === spell.id ? spell : unitLibrary.requireUnit(id),
  };
  const entry = syntheticSpellcastingProcedureEntry({
    unrestrictedSpellId: spell.id,
  });
  const record = casterRecord();
  const casterId = combatantId("fixed-condition-duration-caster");
  const started = startBattle({
    battleId: battleId("fixed-condition-duration"),
    combatants: [
      {
        ...statBlockCreatureInit({
          combatantId: casterId,
          statBlock: {
            ...record,
            statBlock: { ...record.statBlock, actions: [entry] },
          },
          initiative: 20,
        }),
        unitCatalog,
      },
    ],
  });
  if (Result.isFailure(started)) throw new Error("Expected admitted actor");
  const actor = started.success.state.combatants.get(casterId);
  if (actor?.origin.kind !== "statBlock")
    throw new Error("Expected Stat Block actor");
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) => candidate.procedure.kind === "spellcasting",
  );
  if (binding?.procedure.kind !== "spellcasting")
    throw new Error("Expected spellcasting binding");
  expect(binding.procedure.groups[0].invocations[0].dispatch).toEqual({
    kind: "unsupported",
    reason: "unsupportedProfile",
  });
});
