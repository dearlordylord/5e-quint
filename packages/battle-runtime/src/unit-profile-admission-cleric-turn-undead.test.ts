import { combatantConditions } from "./active-effect/condition-ledger.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import { damageAmount, type ClassLevel } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { battleActUnitPresentation } from "./battle-act-composition.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { applyBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import { combatantCanSee } from "./battle-reducer/creature-state-leaves.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  characterBattleFeatureInitForTest,
  characterSeed,
  requireCharacterUnitProcedureRefForTest,
  savingThrowOutcomeFill,
  testCharacterD20Statistics,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleProcedureExecutionRef,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  clericChannelDivinityUnitId,
  spellCasterId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
  statBlockCreature,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleId,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActs,
  endTurn,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";
import { battleMagicActionSaveGatedConditionSupportForUnit } from "./unit-feature-support.ts";

const clericTurnUndeadUnitId = "cleric_turn_undead";
const turnUndeadUnit = unitLibrary.requireUnit(clericTurnUndeadUnitId);
const channelDivinityUnit = unitLibrary.requireUnit(
  clericChannelDivinityUnitId,
);
const zombieId = combatantId("turn-undead-zombie");
const unseenGhoulId = combatantId("turn-undead-unseen-ghoul");
const skeletonId = combatantId("turn-undead-skeleton");
const goblinId = combatantId("turn-undead-goblin");
const allyId = combatantId("turn-undead-ally");

type Outcome = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly withoutRoll: true;
};

describe("Cleric Turn Undead Magic Action save-gated conditions", () => {
  test("offers every Undead, seen or not, and asks only for range evidence", () => {
    const session = turnUndeadBattle();
    const save = requireHole(
      turnUndeadAct(session).initialHoles,
      "savingThrowOutcome",
    );

    expect(combatantCanSee(session.state, spellCasterId, unseenGhoulId)).toBe(
      false,
    );
    expect(save).toMatchObject({
      targetIds: [zombieId, unseenGhoulId, skeletonId],
      ability: "wis",
      dc: { kind: "fixed", dc: 13 },
      targetSpatialFactRequest: {
        kind: "unitFeatureTargetWithinRange",
        actorId: spellCasterId,
        rangeFeet: 30,
      },
    });
  });

  test("doesn't offer a destroyed Undead", () => {
    const session = turnUndeadBattle();
    const destroyed = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: session.state,
      target: requireCombatant(session.state, skeletonId),
      damageAmount: damageAmount(100),
      deathFailuresAtZeroHp: 1,
      damageSourceId: allyId,
    });
    const save = requireHole(
      turnUndeadAct(
        battleRuntimeSessionForTest({ ...session, state: destroyed }),
      ).initialHoles,
      "savingThrowOutcome",
    );

    expect(save).toMatchObject({ targetIds: [zombieId, unseenGhoulId] });
  });

  test("gives each Undead that fails Frightened and Incapacitated for 1 minute", () => {
    const session = turnUndeadBattle();
    const procedureRef = turnUndeadProcedureRef(session);
    const resolved = turnUndead(session, [
      failed(zombieId),
      failed(unseenGhoulId),
      { targetId: skeletonId, succeeded: true, withoutRoll: true },
    ]);

    expect(channelDivinityUsesRemaining(resolved, session)).toBe(1);
    expect(resolved.currentTurnResources.actionResources).toHaveLength(0);
    for (const targetId of [zombieId, unseenGhoulId]) {
      const conditions = combatantConditions(
        requireCombatant(resolved, targetId),
      );
      expect(hasCondition(conditions, "frightened")).toBe(true);
      expect(hasCondition(conditions, "incapacitated")).toBe(true);
    }
    expect(requireCombatant(resolved, zombieId).activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        sourceProcedureRef: procedureRef,
        sourceCombatantId: spellCasterId,
        conditions: ["frightened", "incapacitated"],
        end: { kind: "anyDamageOrSourceIncapacitatedOrDead" },
        turnRestriction: null,
        expiresAt: { kind: "duration", durationTicks: 10 },
      }),
    );
    expect(
      hasCondition(
        combatantConditions(requireCombatant(resolved, skeletonId)),
        "frightened",
      ),
    ).toBe(false);
  });

  test("ends on an Undead that takes damage and keeps it on the others", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [
      failed(zombieId),
      failed(skeletonId),
    ]);
    const damaged = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: resolved,
      target: requireCombatant(resolved, zombieId),
      damageAmount: damageAmount(1),
      deathFailuresAtZeroHp: 1,
      damageSourceId: allyId,
    });

    expect(turned(damaged, zombieId)).toBe(false);
    expect(turned(damaged, skeletonId)).toBe(true);
  });

  test("lasts while the Cleric can act", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [failed(zombieId)]);
    const nextTurn = recordResolvedState(
      endTurn({ state: resolved, actorId: spellCasterId }),
    );

    expect(turned(nextTurn, zombieId)).toBe(true);
  });

  test("ends when the Cleric has the Incapacitated condition", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [failed(zombieId)]);
    const cleric = requireCombatant(resolved, spellCasterId);
    const incapacitated: BattleState = {
      ...resolved,
      combatants: new Map(resolved.combatants).set(
        spellCasterId,
        battleCreatureStateWithKnockOutPreservedConditions(
          cleric,
          applyCondition(cleric.standaloneConditions, "incapacitated"),
        ),
      ),
    };
    const nextTurn = recordResolvedState(
      endTurn({ state: incapacitated, actorId: spellCasterId }),
    );

    expect(turned(nextTurn, zombieId)).toBe(false);
  });

  test("ends when the Cleric drops to 0 Hit Points", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [failed(zombieId)]);
    const knockedOut = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: resolved,
      target: requireCombatant(resolved, spellCasterId),
      damageAmount: damageAmount(30),
      deathFailuresAtZeroHp: 1,
      damageSourceId: goblinId,
    });
    const nextTurn = recordResolvedState(
      endTurn({ state: knockedOut, actorId: spellCasterId }),
    );

    expect(turned(nextTurn, zombieId)).toBe(false);
  });

  test("rejects a creature that isn't Undead", () => {
    const session = turnUndeadBattle();
    const act = turnUndeadAct(session);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          turnUndeadSavingThrowFill(turnUndeadProcedureRef(session), save, [
            failed(goblinId),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("one of the creatures it can target"),
    });
  });

  test("rejects an Undead without the within-30-feet evidence", () => {
    const session = turnUndeadBattle();
    const act = turnUndeadAct(session);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            ...savingThrowOutcomeFill(save, [failed(zombieId)]),
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("target evidence its hole asks for"),
    });
  });

  test("isn't offered before Cleric level 2", () => {
    expect(
      battleMagicActionSaveGatedConditionSupportForUnit(turnUndeadUnit, [
        { className: "cleric", level: classLevel(1) },
      ]),
    ).toBe("unsupported");
  });
});

function failed(targetId: CombatantId): Outcome {
  return { targetId, succeeded: false, withoutRoll: true };
}

function turned(state: BattleState, targetId: CombatantId): boolean {
  return hasCondition(
    combatantConditions(requireCombatant(state, targetId)),
    "incapacitated",
  );
}

function turnUndeadBattle(): BattleRuntimeSession {
  const clericLevel = classLevel(2);
  const undead = statBlockWithCreatureType("undead");
  const unseenGhoul = statBlockCreature({
    combatantId: unseenGhoulId,
    statBlock: undead,
    initiative: 7,
  });
  const result = startBattle({
    battleId: battleId("cleric-turn-undead"),
    combatants: [
      characterSeed({
        combatantId: spellCasterId,
        displayName: "Cleric",
        initiative: 20,
        classLevels: [{ className: "cleric" as const, level: clericLevel }],
        d20Statistics: testCharacterD20Statistics({ wis: 16 }),
        characterUnitRefs: [requireTurnUndeadUnitRef(clericLevel)],
        unitFeatures: [
          characterBattleFeatureInitForTest(turnUndeadUnit, [
            { className: "cleric", level: clericLevel },
          ]),
        ],
        resources: [{ unit: channelDivinityUnit, usesRemaining: 2 }],
        spellcasting: {
          ...wizardSpellcasting(),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: 3,
          },
        },
        attack: null,
      }),
      statBlockCreature({
        combatantId: zombieId,
        statBlock: undead,
        initiative: 9,
      }),
      unseenGhoul,
      statBlockCreature({
        combatantId: skeletonId,
        statBlock: undead,
        initiative: 6,
      }),
      statBlockCreature({
        combatantId: goblinId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 5,
      }),
      characterCreature({
        combatantId: allyId,
        displayName: "Ally",
        initiative: 4,
        currentHp: 20,
        maxHp: 20,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  const ghoul = requireCombatant(result.success.state, unseenGhoulId);
  return battleRuntimeSessionForTest({
    ...result.success,
    state: {
      ...result.success.state,
      combatants: new Map(result.success.state.combatants).set(
        unseenGhoulId,
        battleCreatureStateWithKnockOutPreservedConditions(
          ghoul,
          applyCondition(ghoul.standaloneConditions, "invisible"),
        ),
      ),
    },
  });
}

function turnUndeadAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId &&
      battleActUnitPresentation(candidate)?.unitId === clericTurnUndeadUnitId,
  );
  if (act === undefined) {
    throw new Error("Expected Turn Undead act.");
  }
  return act;
}

function turnUndeadProcedureRef(
  session: BattleRuntimeSession,
): BattleProcedureExecutionRef {
  return requireCharacterUnitProcedureRefForTest(
    session,
    spellCasterId,
    clericTurnUndeadUnitId,
  );
}

function turnUndead(
  session: BattleRuntimeSession,
  outcomes: readonly Outcome[],
): BattleState {
  const act = turnUndeadAct(session);
  const save = requireHole(act.initialHoles, "savingThrowOutcome");
  return recordResolvedState(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        turnUndeadSavingThrowFill(
          turnUndeadProcedureRef(session),
          save,
          outcomes,
        ),
      ],
    }),
  );
}

function turnUndeadSavingThrowFill(
  sourceProcedureRef: BattleProcedureExecutionRef,
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly Outcome[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  if (
    !("targetSpatialFactRequest" in hole) ||
    hole.targetSpatialFactRequest === undefined
  )
    throw new Error("Expected advertised range request.");
  expect(hole.targetSpatialFactRequest.sourceProcedureRef).toBe(
    sourceProcedureRef,
  );
  const request = hole.targetSpatialFactRequest;
  return {
    ...savingThrowOutcomeFill(hole, outcomes),
    spatialFacts: outcomes.map(({ targetId }) => ({ ...request, targetId })),
  };
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Turn Undead result to resolve: ${result.tag}`);
  }
  return result.state;
}

function requireCombatant(state: BattleState, id: CombatantId) {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${id}.`);
  }
  return combatant;
}

function channelDivinityUsesRemaining(
  state: BattleState,
  session: BattleRuntimeSession,
): number {
  const actor = state.combatants.get(spellCasterId);
  const resourcePoolRef = session.context.characters
    .get(spellCasterId)
    ?.resourceOwnership.find(
      (ownership) => ownership.unit.id === clericChannelDivinityUnitId,
    )?.resourcePoolRef;
  if (actor?.origin.kind !== "character" || resourcePoolRef === undefined) {
    throw new Error("Expected the Cleric's Channel Divinity.");
  }
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected a Channel Divinity use count.");
  }
  return Number(resource.usesRemaining);
}

function requireTurnUndeadUnitRef(clericLevel: ClassLevel) {
  const classLevels = [{ className: "cleric" as const, level: clericLevel }];
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(clericTurnUndeadUnitId) },
    unit: turnUndeadUnit,
    classLevels,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}
