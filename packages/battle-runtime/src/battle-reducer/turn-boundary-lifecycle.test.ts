import { optionalCombatantConditions } from "../condition-ledger.test-support.ts";
import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./combatant-conditions.ts";
import { SpellCombiningKeySchema } from "../procedure-execution/spell-combining-key.ts";
import { battleResolutionHolesForTest } from "../battle-runtime.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { classLevel, movementDeltaFeet, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleEffectExecutionRefForTest,
  battleId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterSeed,
  damageRollFillWithGroups,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  KNOCKED_OUT_UNCONSCIOUS,
  requireOrdinaryFrontier,
  savingThrowOutcomeFill,
  Result,
  Schema,
  startBattleRight,
  wizardId,
} from "../battle-runtime.test-support.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  BattleSnapshotSchema,
} from "../index.ts";
import {
  acidArrowUnitId,
  orcRelentlessEnduranceUnitId,
  sleepUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "../unit-profile-admission-catalog.test-support.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  requireHole,
  requireResultHole,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "../unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "../unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "../unit-profile-admission.test-support.ts";
import type { BattleState } from "../battle-state-execution.ts";
import {
  afterActiveEffectOccurrenceUpdate,
  isEndTurnFillKind,
  resolveEndTurnCommand,
  tickDurationEffects,
  updateCombatantWithActiveEffectOccurrence,
} from "./turn-boundary-lifecycle.ts";

describe("turn-boundary active-effect occurrence updates", () => {
  test("a non-owned occurrence cannot trigger effect teardown", () => {
    const state = fighterVsGoblinBattle();
    const source = state.combatants.get(fighterId);
    const target = state.combatants.get(goblinId);
    if (source === undefined || target === undefined) {
      throw new Error("Expected the fighter and goblin combatants.");
    }

    const sourceProcedureRef =
      battleProcedureExecutionRefForTest("stale-occurrence");
    const concentration = {
      sourceProcedureRef,
      effectKind: "spellEffect" as const,
    };
    const ownedEffectTemplate = {
      kind: "nextAttackRollBySelf",
      sourceProcedureRef,
      sourceCombatantId: fighterId,
      mode: "advantage",
      expiresAt: {
        kind: "duration",
        durationTicks: elapsedTimeTicks(1),
      },
    } as const;
    const stateWithConcentration: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(fighterId, {
        ...source,
        concentration,
      }),
    };
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state: stateWithConcentration,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: goblinId,
          effect: ownedEffectTemplate,
        },
      ],
    });
    const allocatedOccurrence = allocated.occurrences[0];
    if (
      allocatedOccurrence?.kind !== "activeEffect" ||
      allocatedOccurrence.effect.kind !== "nextAttackRollBySelf"
    ) {
      throw new Error("Expected the owned active-effect occurrence.");
    }
    const ownedEffect = allocatedOccurrence.effect;
    const combatants = allocated.state.combatants;
    const staleOccurrence = {
      ...ownedEffect,
      effectRef: battleEffectExecutionRefForTest("stale-occurrence"),
    };

    const update = updateCombatantWithActiveEffectOccurrence(
      combatants,
      goblinId,
      staleOccurrence,
      () => {
        throw new Error("A stale occurrence must not update its target.");
      },
    );
    const afterTeardown = afterActiveEffectOccurrenceUpdate(
      update,
      (updatedCombatants) =>
        new Map(updatedCombatants).set(fighterId, {
          ...source,
          concentration: null,
        }),
    );

    expect(update.tag).toBe("unchanged");
    expect(afterTeardown.get(fighterId)?.concentration).toEqual(concentration);
    expect(afterTeardown.get(goblinId)?.activeEffects).toEqual([ownedEffect]);
  });

  test("a same-reference clone can update its active effect occurrence", () => {
    const state = fighterVsGoblinBattle();
    const target = state.combatants.get(goblinId);
    if (target === undefined) {
      throw new Error("Expected the goblin combatant.");
    }
    const ownedEffectTemplate = {
      kind: "nextAttackRollBySelf" as const,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "same-reference-occurrence",
      ),
      sourceCombatantId: fighterId,
      mode: "advantage" as const,
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(1),
      },
    } as const;
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: goblinId,
          effect: ownedEffectTemplate,
        },
      ],
    });
    const allocatedOccurrence = allocated.occurrences[0];
    if (
      allocatedOccurrence?.kind !== "activeEffect" ||
      allocatedOccurrence.effect.kind !== "nextAttackRollBySelf"
    ) {
      throw new Error("Expected the cloned active-effect occurrence.");
    }
    const ownedEffect = allocatedOccurrence.effect;
    const combatants = allocated.state.combatants;
    const clonedOccurrence = { ...ownedEffect };

    const update = updateCombatantWithActiveEffectOccurrence(
      combatants,
      goblinId,
      clonedOccurrence,
      (current) => ({
        ...current,
        activeEffects: current.activeEffects.map((effect) =>
          effect.effectRef === clonedOccurrence.effectRef
            ? { ...clonedOccurrence, mode: "disadvantage" }
            : effect,
        ),
      }),
    );

    expect(update).toMatchObject({ tag: "updated" });
    expect(update.combatants.get(goblinId)?.activeEffects).toEqual([
      { ...ownedEffect, mode: "disadvantage" },
    ]);
  });

  test("ticks duration effects and tears down an expired concentration source", () => {
    const state = fighterVsGoblinBattle();
    const fighter = state.combatants.get(fighterId);
    const goblin = state.combatants.get(goblinId);
    if (fighter === undefined || goblin === undefined) {
      throw new Error("Expected the fighter and goblin combatants.");
    }
    const tickingSourceProcedureRef = battleProcedureExecutionRefForTest(
      "ticking-duration-source",
    );
    const concentrationSourceProcedureRef = battleProcedureExecutionRefForTest(
      "expiring-concentration-source",
    );
    const tickingEffect = {
      kind: "nextAttackRollBySelf" as const,
      sourceProcedureRef: tickingSourceProcedureRef,
      sourceCombatantId: fighterId,
      mode: "advantage" as const,
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(2),
      },
    } as const;
    const expiringConcentrationEffect = {
      kind: "speedModifier" as const,
      change: { kind: "delta" as const, deltaFeet: movementDeltaFeet(10) },
      overlap: {
        kind: "sameSpell" as const,
        spellCombiningKey: SpellCombiningKeySchema.make("longstrider"),
      },
      sourceProcedureRef: concentrationSourceProcedureRef,
      sourceCombatantId: fighterId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: fighterId,
        durationTicks: elapsedTimeTicks(1),
      },
    } as const;
    const stateWithConcentration: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(fighterId, {
        ...fighter,
        concentration: {
          sourceProcedureRef: concentrationSourceProcedureRef,
          effectKind: "spellEffect",
        },
      }),
    };
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state: stateWithConcentration,
      occurrences: [tickingEffect, expiringConcentrationEffect].map(
        (effect) => ({
          kind: "activeEffect" as const,
          ownerId: goblinId,
          effect,
        }),
      ),
    });
    const [allocatedTicking] = allocated.occurrences;
    if (allocatedTicking?.kind !== "activeEffect") {
      throw new Error("Expected the allocated ticking occurrence.");
    }
    const ticked = tickDurationEffects(allocated.state.combatants);
    expect(ticked.value.get(goblinId)?.activeEffects).toEqual([
      {
        ...allocatedTicking.effect,
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(1),
        },
      },
    ]);
    expect(ticked.value.get(fighterId)?.concentration).toBeNull();
    expect(ticked.grantedFlightEndFallCleanupFrames).toEqual([]);
  });

  test("duration expiry preserves a knocked-out target while ending its caster's concentration", () => {
    const state = startBattleRight({
      battleId: battleId("battle-knockout-duration-expiry"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Synthetic Caster",
          initiative: 20,
          attack: null,
        }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Knocked-Out Target",
          initiative: 10,
          currentHp: 1,
          conditions: ["unconscious"],
          positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
          attack: null,
        }),
      ],
    });
    const caster = state.combatants.get(wizardId);
    const target = state.combatants.get(fighterId);
    if (caster === undefined || target === undefined) {
      throw new Error("Expected the caster and knocked-out target.");
    }
    const sourceProcedureRef = battleProcedureExecutionRefForTest(
      "knockout-duration-expiry",
    );
    const effect = {
      kind: "speedModifier" as const,
      change: { kind: "delta" as const, deltaFeet: movementDeltaFeet(10) },
      overlap: {
        kind: "sameSpell" as const,
        spellCombiningKey: SpellCombiningKeySchema.make("longstrider"),
      },
      sourceProcedureRef,
      sourceCombatantId: wizardId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: wizardId,
        durationTicks: elapsedTimeTicks(1),
      },
    } as const;
    const stateWithConcentration: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(wizardId, {
        ...caster,
        concentration: { sourceProcedureRef, effectKind: "spellEffect" },
      }),
    };
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state: stateWithConcentration,
      occurrences: [{ kind: "activeEffect", ownerId: fighterId, effect }],
    });

    const expired = tickDurationEffects(allocated.state.combatants).value;

    expect(expired.get(wizardId)?.concentration).toBeNull();
    expect(expired.get(fighterId)).toMatchObject({
      hp: 1,
      positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
      activeEffects: [],
    });
    expect(optionalCombatantConditions(expired.get(fighterId))).toEqual(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
    );
  });

  test("starting a new turn refreshes spell reduction and jump use markers", () => {
    const state = startBattleRight({
      battleId: battleId("battle-turn-start-spell-use-refresh"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Synthetic Caster",
          initiative: 20,
          attack: null,
        }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Allied Target",
          initiative: 10,
          attack: null,
        }),
      ],
    });
    const caster = state.combatants.get(wizardId);
    const target = state.combatants.get(fighterId);
    if (caster === undefined || target === undefined) {
      throw new Error("Expected the caster and incoming allied target.");
    }
    const resistanceProcedureRef = battleProcedureExecutionRefForTest(
      "turn-start-marker-refresh",
    );
    const jumpProcedureRef = battleProcedureExecutionRefForTest(
      "turn-start-jump-refresh",
    );
    const activeEffects = [
      {
        kind: "spellDamageReduction" as const,
        sourceProcedureRef: resistanceProcedureRef,
        sourceCombatantId: wizardId,
        damageType: "slashing" as const,
        amount: { dice: 1 as const, dieSize: 4 as const },
        usedThisTurn: true,
        expiresAt: {
          kind: "concentration" as const,
          combatantId: wizardId,
        },
      },
      {
        kind: "fixedCostMovementReplacement" as const,
        sourceProcedureRef: jumpProcedureRef,
        sourceCombatantId: wizardId,
        movementCostFeet: movementFeet(10),
        maxJumpDistanceFeet: movementFeet(30),
        usedThisTurn: true,
        expiresAt: {
          kind: "duration" as const,
          durationTicks: elapsedTimeTicks(10),
        },
      },
    ] as const;
    const stateWithConcentration: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(wizardId, {
        ...caster,
        concentration: {
          sourceProcedureRef: resistanceProcedureRef,
          effectKind: "spellEffect",
        },
      }),
    };
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state: stateWithConcentration,
      occurrences: activeEffects.map((effect) => ({
        kind: "activeEffect" as const,
        ownerId: fighterId,
        effect,
      })),
    });
    const allocatedEffects = allocated.occurrences.flatMap((occurrence) =>
      occurrence.kind === "activeEffect" ? [occurrence.effect] : [],
    );

    const result = resolveEndTurnCommand({
      state: allocated.state,
      subject: {
        tag: "runtimeCommand",
        actorId: wizardId,
        command: "endTurn",
      },
      fills: [],
    });

    expect(result.tag).toBe("resolved");
    if (result.tag !== "resolved") return;
    expect(result.state.combatants.get(fighterId)?.activeEffects).toEqual([
      { ...allocatedEffects[0], usedThisTurn: false },
      { ...allocatedEffects[1], usedThisTurn: false },
    ]);
  });

  test("resolves a reachable sleep repeat-save frontier at turn end", () => {
    const spell = spellRecord(sleepUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: sleepUnitId,
      slotLevel: 1,
    });
    const initialSaveHole = requireHole(act.initialHoles, "savingThrowOutcome");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        {
          kind: "savingThrowOutcome",
          holeId: initialSaveHole.holeId,
          value: {
            area: {
              originAnchorId: spellCasterId,
              affectedTargetIds: [spellTargetId],
            },
            outcomes: [
              {
                targetId: spellTargetId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error(
        `Expected the admitted Sleep cast: ${cast.tag === "invalid" ? cast.message : cast.tag}`,
      );
    }
    expect(cast.tag).toBe("resolved");
    const targetTurn = endTurn({
      state: cast.state,
      actorId: spellCasterId,
    });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;
    const sleepingState = targetTurn.state;
    const pendingSleepOccurrence = sleepingState.combatants
      .get(spellTargetId)
      ?.activeEffects.find(
        (effect) =>
          isConditionActiveEffectEndingBy(effect, "shake") &&
          effect.end.followUpSave !== null,
      );
    if (pendingSleepOccurrence === undefined) {
      throw new Error("Expected the admitted pending Sleep occurrence.");
    }
    const subject = {
      tag: "runtimeCommand" as const,
      actorId: spellTargetId,
      command: "endTurn" as const,
    };
    const frontier = resolveEndTurnCommand({
      state: sleepingState,
      subject,
      fills: [],
    });
    expect(frontier.tag).toBe("needsHoles");
    if (frontier.tag !== "needsHoles") return;
    const saveHole = battleResolutionHolesForTest(frontier).find(
      (hole) =>
        hole.kind === "savingThrowOutcome" &&
        "stagedConditionRepeatSave" in hole,
    );
    if (saveHole === undefined) {
      throw new Error("Expected the sleep repeat-save hole.");
    }
    const succeeded = resolveEndTurnCommand({
      state: sleepingState,
      subject,
      fills: [
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(succeeded.tag).toBe("resolved");
    if (succeeded.tag !== "resolved") return;
    expect(
      succeeded.state.combatants.get(spellTargetId)?.activeEffects,
    ).toEqual([]);

    const failed = resolveEndTurnCommand({
      state: sleepingState,
      subject,
      fills: [
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(failed.tag).toBe("resolved");
    if (failed.tag !== "resolved") return;
    expect(failed.state.combatants.get(spellTargetId)?.activeEffects).toEqual([
      expect.objectContaining({
        kind: "condition",
        conditions: ["unconscious"],
        end: { kind: "shake", shakerReach: "within5Feet", followUpSave: null },
        effectRef: pendingSleepOccurrence.effectRef,
      }),
    ]);
  });

  test("requests a damage disposition when turn-end damage drops the actor to zero HP", () => {
    const acidArrow = spellRecord(acidArrowUnitId);
    const enduranceUnit = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
    const session = spellBattle({
      preparedSpells: [acidArrow],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: classLevel(3) }],
      targetHp: 5,
      targetMaxHp: 12,
      targetResources: [{ unit: enduranceUnit }],
      targetUnitRefs: [
        {
          unit: enduranceUnit,
          supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
        },
      ],
    });
    const act = spellAct({
      session,
      spellId: acidArrowUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      targetHole,
      acidArrowUnitId,
      spellCasterId,
      spellTargetId,
    );
    const attackHole = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const attackFill = attackRollFill(attackHole, {
      total: 18,
      naturalD20: 12,
    });
    const initialDamageHole = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, attackFill],
      }),
      "rolledDice",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(initialDamageHole, [[1, 1, 1, 1]]),
      ],
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;

    const casterTurn = endTurn({
      state: cast.state,
      actorId: spellCasterId,
    });
    expect(casterTurn.tag).toBe("resolved");
    if (casterTurn.tag !== "resolved") return;
    const targetTurn = endTurn({
      state: casterTurn.state,
      actorId: spellTargetId,
    });
    expect(targetTurn.tag).toBe("needsHoles");
    if (targetTurn.tag !== "needsHoles") return;
    expect(requireOrdinaryFrontier(targetTurn).pendingProcedure).toMatchObject({
      kind: "turnBoundary",
      endingActorId: spellTargetId,
      sourceTurn: {
        actorId: expect.any(String),
        round: expect.any(Number),
      },
      request: { kind: "outgoingEndTurn" },
    });
    const laterDamageHole = requireResultHole(targetTurn, "rolledDice");
    expect(laterDamageHole).toMatchObject({
      spellTurnEndDamage: {
        targetId: spellTargetId,
        sourceProcedureRef: act.subject.procedureRef,
        damage: { expr: { dice: 2, dieSize: 4 }, damageType: "acid" },
      },
    });
    const laterDamageFill = damageRollFillWithGroups(laterDamageHole, [[1, 1]]);

    const target = casterTurn.state.combatants.get(spellTargetId);
    const checkpointEffect = target?.activeEffects.find(
      (effect) => effect.kind === "spellTurnEndDamage",
    );
    if (
      target === undefined ||
      checkpointEffect?.kind !== "spellTurnEndDamage"
    ) {
      throw new Error("Expected the exact turn-end damage occurrence.");
    }
    const { effectRef: checkpointEffectRef, ...replacementTemplate } =
      checkpointEffect;
    const withoutCheckpoint: BattleState = {
      ...casterTurn.state,
      combatants: new Map(casterTurn.state.combatants).set(spellTargetId, {
        ...target,
        activeEffects: target.activeEffects.filter(
          (effect) => effect.effectRef !== checkpointEffectRef,
        ),
      }),
    };
    const replacement = battleStateWithAllocatedEffectOccurrencesForTest({
      state: withoutCheckpoint,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: replacementTemplate,
        },
      ],
    });
    const replacementEffect = replacement.occurrences[0];
    if (replacementEffect?.kind !== "activeEffect") {
      throw new Error("Expected a replacement turn-end damage occurrence.");
    }
    // The roll for the replaced occurrence answers no open question, so it
    // is refused when it is sent (GH-1568).
    expect(
      endTurn({
        state: replacement.state,
        actorId: spellTargetId,
        fills: [laterDamageFill],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "End Turn received a fill unrelated to its current turn-boundary holes.",
    });
    const replacementAsked = endTurn({
      state: replacement.state,
      actorId: spellTargetId,
    });
    expect(replacementAsked).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "rolledDice",
            spellTurnEndDamage: {
              effectRef: replacementEffect.effect.effectRef,
            },
          },
        ],
      },
    });
    if (replacementAsked.tag !== "needsHoles") {
      throw new Error("Expected the replacement occurrence's exact roll hole.");
    }
    expect(replacementEffect.effect.effectRef).not.toBe(checkpointEffectRef);
    expect(replacementAsked.state.combatants.get(spellTargetId)?.hp).toBe(
      target.hp,
    );

    const sameReferenceCloneState: BattleState = {
      ...casterTurn.state,
      combatants: new Map(casterTurn.state.combatants).set(spellTargetId, {
        ...target,
        activeEffects: target.activeEffects.map((effect) =>
          effect.effectRef === checkpointEffectRef ? { ...effect } : effect,
        ),
      }),
    };

    const awaitingDisposition = endTurn({
      state: sameReferenceCloneState,
      actorId: spellTargetId,
      fills: [laterDamageFill],
    });
    expect(awaitingDisposition.tag).toBe("needsHoles");
    if (awaitingDisposition.tag !== "needsHoles") return;
    expect(battleResolutionHolesForTest(awaitingDisposition)).toEqual([
      expect.objectContaining({
        kind: "attackDamageDisposition",
        attackerId: spellCasterId,
        targetId: spellTargetId,
        choices: expect.arrayContaining([
          { kind: "ordinaryDamage" },
          expect.objectContaining({ kind: "zeroHitPointReplacement" }),
        ]),
      }),
    ]);
    const checkpointDispositionHole = requireResultHole(
      awaitingDisposition,
      "attackDamageDisposition",
    );
    expect(checkpointDispositionHole.damageOccurrence).toEqual({
      kind: "spellTurnEndDamage",
      effectRef: checkpointEffectRef,
    });
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: awaitingDisposition.snapshot,
      subject: requireOrdinaryFrontier(awaitingDisposition).replaySubject,
      holes: battleResolutionHolesForTest(awaitingDisposition),
    });
    const otherOwnerAllocation =
      battleStateWithAllocatedEffectOccurrencesForTest({
        state: sameReferenceCloneState,
        occurrences: [
          {
            kind: "activeEffect",
            ownerId: spellCasterId,
            effect: replacementTemplate,
          },
        ],
      });
    const otherOwnerOccurrence = otherOwnerAllocation.occurrences[0];
    if (otherOwnerOccurrence?.kind !== "activeEffect") {
      throw new Error("Expected another owner's live occurrence.");
    }
    const twoOwnerAwaitingDisposition = endTurn({
      state: otherOwnerAllocation.state,
      actorId: spellTargetId,
      fills: [laterDamageFill],
    });
    if (twoOwnerAwaitingDisposition.tag !== "needsHoles") {
      throw new Error("Expected the exact downstream disposition hole.");
    }
    const encodedDownstreamSnapshot = Schema.encodeSync(BattleSnapshotSchema)(
      twoOwnerAwaitingDisposition.snapshot,
    );
    const deferredDownstreamEnvelope = {
      checkpoint: encodedDownstreamSnapshot,
      frontier: {
        kind: "acts" as const,
        acts: [
          {
            subject: requireOrdinaryFrontier(twoOwnerAwaitingDisposition)
              .replaySubject,
            initialHoles: battleResolutionHolesForTest(
              twoOwnerAwaitingDisposition,
            ),
          },
        ],
      },
    };
    const mutateDownstreamOccurrence = (
      mutation: "missing" | "forged" | "wrongOwner",
    ) => ({
      ...deferredDownstreamEnvelope,
      frontier: {
        ...deferredDownstreamEnvelope.frontier,
        acts: deferredDownstreamEnvelope.frontier.acts.map((candidate) => ({
          ...candidate,
          initialHoles: candidate.initialHoles.map((hole) => {
            if (hole.kind !== "attackDamageDisposition") return hole;
            if (mutation === "missing") {
              const { damageOccurrence: _damageOccurrence, ...withoutSource } =
                hole;
              return withoutSource;
            }
            return {
              ...hole,
              damageOccurrence: {
                kind: "spellTurnEndDamage" as const,
                effectRef:
                  mutation === "forged"
                    ? battleEffectExecutionRefForTest(
                        "forged-turn-end-downstream",
                      )
                    : otherOwnerOccurrence.effect.effectRef,
              },
            };
          }),
        })),
      },
    });
    for (const mutation of ["missing", "forged", "wrongOwner"] as const) {
      expect(
        Result.isFailure(
          Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
            mutateDownstreamOccurrence(mutation),
          ),
        ),
      ).toBe(true);
    }
    const replacementDamageHole = requireResultHole(
      replacementAsked,
      "rolledDice",
    );
    const replacementDamageFill = damageRollFillWithGroups(
      replacementDamageHole,
      [[1, 1]],
    );
    const replacementAwaitingDisposition = endTurn({
      state: replacement.state,
      actorId: spellTargetId,
      fills: [replacementDamageFill],
    });
    const replacementDispositionHole = requireResultHole(
      replacementAwaitingDisposition,
      "attackDamageDisposition",
    );
    expect(replacementDispositionHole.holeId).not.toBe(
      checkpointDispositionHole.holeId,
    );
    // The disposition for the replaced damage answers no open question
    // either, so it is refused when it is sent (GH-1568).
    const staleDownstreamFillResult = endTurn({
      state: replacement.state,
      actorId: spellTargetId,
      fills: [
        replacementDamageFill,
        attackDamageDispositionFill(checkpointDispositionHole, {
          kind: "ordinaryDamage",
        }),
      ],
    });
    expect(staleDownstreamFillResult).toMatchObject({
      tag: "invalid",
      message:
        "End Turn received a fill unrelated to its current turn-boundary holes.",
    });
  });

  test("recognizes the turn-boundary fill vocabulary", () => {
    expect(isEndTurnFillKind("savingThrowOutcome")).toBe(true);
    expect(isEndTurnFillKind("targetChoice")).toBe(false);
  });
});
