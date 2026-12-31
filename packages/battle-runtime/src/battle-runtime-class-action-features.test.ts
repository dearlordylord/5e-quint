// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.activation-alternate-cost
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH584-SORCERY-INCARNATE-ALTERNATE-COST sorcerer_sorcery_incarnate
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE BATTLE.FEATURE.ACTIVATION_ALTERNATE_COST
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.bonus-action-healing-movement-rider
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection FACTORY-549 fighter_tactical_shift
import {
  expectRouteKeepsFromFrightenedSource,
  frightenedState,
  NEEDS_APPROACH_FACTS,
  resolveWithFearOutOfSightForTest,
} from "./frightened.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  battleObjectId,
  BattleStatBlockProcedureExecutionRef,
  combatantId,
} from "./identity.ts";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { resolveBattleRuntimeSubjectWithTableD20TestCircumstances } from "./battle-session-execution.ts";
import {
  admitTableD20TestCircumstanceDecisions,
  battleHolesWithTableD20TestCircumstances,
  d20TestResolutionId,
  type TableD20TestCircumstanceDecision,
  type TableD20TestCircumstanceSource,
} from "./d20-test-circumstance.ts";
import { withMaximizedHealing } from "./beacon-of-hope.test-support.ts";
import { castFlyAndAdvanceToCasterTurnForTest } from "./spell-effect-fixture.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.rogue-steady-aim
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.brutal-strike
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19D-01-BRUTAL-STRIKE-RECKLESS-DAMAGE barbarian_brutal_strike
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19D-02-BRUTAL-STRIKE-FORCEFUL-BLOW barbarian_brutal_strike
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19D-03-BRUTAL-STRIKE-HAMSTRING barbarian_brutal_strike
import { classLevel } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import {
  FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
  type CreatureNamedAttackRoll,
} from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";
import {
  battleActUnitPresentation,
  battleActSpellPresentation,
} from "./battle-act-composition.ts";
import {
  isFeatureSpeedModifierForTest,
  startBattleRight,
  testBattleCreatureStateWithConditions,
  requireResolved,
  fighterAttackSubject,
  grapplerUnitRefs,
  attackExecutionSelectionForSubjectForTest,
  attackTargetDistanceSpatialFact,
  goblinAttackSubject,
  attackInitialTargetHole,
  attackRollHoleAfterTarget,
  attackDamageHoleAfterHit,
  requireHole,
  findHole,
  targetFill,
  attackTargetFill,
  attackRollFill,
  grappleOutcomeFill,
  damageRollFill,
  damageRollFillWithGroups,
  attackDamageDispositionHoleAfterFills,
  attackDamageDispositionFill,
  unitFeatureDecisionFill,
  triggeredUseDecisionFill,
  simultaneousEffectOrderFill,
  characterSeed,
  heavyArmorClassState,
  statBlockCreatureInit,
  actionSurgeResource,
  resource,
  supportedBattleUnitRef,
  rageResource,
  innateSorceryResource,
  recklessAttackFeature,
  testDaggerAttack,
  testSlingAttack,
  testSlingUnitRef,
  testUnarmedStrikeDamageAttack,
  testUnarmedStrikeDieAttack,
  actionSurgeWithAdditionalDirectEffect,
  secondWindWithAdditionalDirectEffect,
  wizardSpellcasting,
  spellRecord,
  statBlockCatalog,
  fighterId,
  goblinId,
  wizardId,
  unitLibrary,
  SURFACE_UNIT_RECORD_SCHEMA_NEGATIVE_TEST_TIMEOUT_MILLISECONDS,
  applyCondition,
  battleId,
  cantripSpellInvocationRef,
  characterBattleResourceUsage,
  characterBattleFeatureInitForTest,
  difficultyClass,
  battleCheckpointFrontierEnvelope,
  discoverBattleActCandidates,
  discoverBattleActs,
  endTurn,
  movementFill,
  testMovementPath,
  movementFeet,
  movementDeltaFeet,
  readyTriggerDescriptionForTest,
  resolveBattleSubject,
  resourceCount,
  spellSaveDcForCaster,
  startBattle,
  startBattleSessionRight,
  battleStateWithAllocatedEffectOccurrencesForTest,
} from "./battle-runtime.test-support.ts";
import { projectAuthoredStatBlock } from "./stat-block-authored-projection.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  BRUTAL_STRIKE_SUPPORT_PROFILE,
  battleUnitRefWithSupportProfiles,
  battleUnitSupportProfilesForUnit,
} from "./unit-feature-support.ts";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { activeRageDamageBonusForFrenzy } from "./battle-reducer/barbarian-frenzy.ts";
import {
  damageAmountAfterTargetAdjustments,
  ongoingFeatureDamageModifier,
} from "./battle-reducer/damage-helpers.ts";
import { resolveSelectedAttackProcedure } from "./battle-reducer/attack-main.ts";
import { BattleHoleSchema } from "./battle-reducer/battle-codecs.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import { attackFillsForAttackHitReplay } from "./battle-reducer/attack-damage-events.ts";
import { FRENZY_DAMAGE_TYPE_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { attackTargetHole } from "./battle-reducer/hole-helpers.ts";
import { resetBattleTurnResources } from "./battle-reducer/turn-resource-reset.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state-queries.ts";
import { activeFeatureSpellSaveDcRouteEvents } from "./battle-reducer/active-feature-spell-routes.ts";
import {
  eligibleAttackDamageRiders,
  frenzyDamageTypeDecision,
  frenzyDamageTypeSelection,
} from "./battle-reducer/statblock-attacks.ts";
import { creatureNamedAttackRollIsSupported } from "./statblock-action-support.ts";
import type {
  BattleState,
  BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./index.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  resolveBattleRuntimeSubject as publishBattleSubject,
} from "./index.ts";
import { triggeredUseDecisionHoleId } from "./battle-reducer/triggered-use-stage.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import { describe, expect, test } from "vitest";
import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { selectedStatBlockAttackRollOptions } from "./statblock-attack-damage-support.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  battleProcedureExecutionRefForTest,
  requireCharacterSpellProcedureRefForTest,
  requireCharacterUnitProcedureRefForTest,
} from "./battle-runtime.test-support.ts";
import { outOfSightForTest } from "./target-out-of-sight.test-support.ts";

function requireRecklessAttackProcedureRef(state: BattleState) {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected the fighter fixture to be a character.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitFeature" &&
      candidate.procedure.execution.kind === "ongoingFeature" &&
      candidate.procedure.execution.activationTrigger === "firstAttackRoll" &&
      candidate.procedure.execution.spendsUse === false &&
      candidate.procedure.execution.rollModifiers.some(
        (modifier) =>
          modifier.mode === "advantage" &&
          modifier.affects === "selfRoll" &&
          modifier.on === "attackRoll" &&
          modifier.abilityFilter?.length === 1 &&
          modifier.abilityFilter[0] === "str",
      ) &&
      candidate.procedure.execution.rollModifiers.some(
        (modifier) =>
          modifier.mode === "advantage" &&
          modifier.affects === "rollsAgainstSelf" &&
          modifier.on === "attackRoll",
      ),
  );
  if (binding === undefined) {
    throw new Error("Expected the Reckless Attack mechanical procedure.");
  }
  return binding.procedureRef;
}

function requireOwnedCharacterResource(
  session: BattleRuntimeSession,
  unitId: string,
) {
  const ownership = session.context.characters
    .get(fighterId)
    ?.resourceOwnership.find((candidate) => candidate.unit.id === unitId);
  if (ownership === undefined) {
    throw new Error(`Expected resource ownership for ${unitId}.`);
  }
  const actor = session.state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected the fighter fixture to be a character.");
  }
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === ownership.resourcePoolRef,
  );
  if (resource === undefined) {
    throw new Error(`Expected runtime resource pool for ${unitId}.`);
  }
  return resource;
}

describe("battle runtime: class action features", () => {
  test("Action Surge grants one additional non-Magic action and cannot be used twice in one turn", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-action-surge"),
      combatants: [
        characterSeed({
          initiative: 20,
          resources: [actionSurgeResource(), resource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = {
      ...session.state,
      currentTurnResources: {
        actionResources: [],
        actionTakenThisTurn: false,
        currentHasBonusAction: true,
        bonusActionsBarred: false,
        actionAndBonusActionBarred: false,
        actionOrBonusActionExclusion: { kind: "notRestricted" },
        movementActionBonusActionExclusion: { kind: "notRestricted" },
        objectInteraction: "available",
        compelledHalt: null,
        rolledTurnBehavior: null,
        jumpDistanceMultiplier: null,
        heightenedStepOfTheWindCarriedCreatures: [],
        spellSlotUsesThisTurn: [],
        levelOnePlusSpellCastsThisTurn: [],
        quickenedLevelOnePlusSpellCastsThisTurn: [],
        attackRollMadeThisTurn: false,
        weaponChangeAfterAttack: "unavailable",
        brutalStrike: { kind: "available" },
        attackDamageRidersUsedThisTurn: [],
        stunningStrikesUsedThisTurn: [],
        recklessAttackWhileRagingUsedThisTurn: [],
        weaponDamageDiceRollChoicesUsedThisTurn: [],
        weaponMasteryCleaveAttackersUsedThisTurn: [],
        attackRollDefensesTriggeredThisTurn: [],
        huntersPreyHordeBreakerUsedThisTurn: [],
        grapplerPunchAndGrabUsedThisTurn: [],
        dashMovementBonusFeet: movementFeet(0),
        disengaged: false,
      },
    } satisfies BattleState;

    expect(
      discoverBattleActCandidates(state).map((act) => act.subject),
    ).toEqual([
      expect.objectContaining({
        tag: "unitFeature",
        actorId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "fighter_action_surge",
        ),
      }),
      expect.objectContaining({
        tag: "unitFeature",
        actorId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "fighter_second_wind",
        ),
      }),
      { tag: "runtimeCommand", actorId: fighterId, command: "move" },
      { tag: "runtimeCommand", actorId: fighterId, command: "dropProne" },
      {
        tag: "runtimeCommand",
        actorId: fighterId,
        command: "interactWithObject",
      },
      {
        tag: "runtimeCommand",
        actorId: fighterId,
        command: "changeWeaponGrip",
        grip: "two_handed",
      },
      { tag: "runtimeCommand", actorId: fighterId, command: "endTurn" },
    ]);

    const surged = resolveBattleSubject({
      state,
      subject: {
        tag: "unitFeature",
        actorId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "fighter_action_surge",
        ),
      },
      fills: [],
    });

    expect(surged).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: {
          actionResources: [
            {
              kind: "action",
              source: "unit",
              sourceOwnerId: fighterId,
              sourceProcedureRef: requireCharacterUnitProcedureRefForTest(
                session,
                fighterId,
                "fighter_action_surge",
              ),
              restriction: { kind: "exclude", actions: ["magic"] },
            },
          ],
        },
      },
    });

    if (surged.tag !== "resolved") {
      throw new Error(`Expected resolved Action Surge, got ${surged.tag}.`);
    }
    expect(battleCheckpointFrontierEnvelope(surged.state).frontier).toEqual(
      expect.objectContaining({
        kind: "acts",
        acts: expect.arrayContaining([
          expect.objectContaining({
            subject: expect.objectContaining({ action: "attack" }),
          }),
          expect.objectContaining({
            subject: expect.objectContaining({ action: "grapple" }),
          }),
          expect.objectContaining({
            subject: {
              tag: "runtimeCommand",
              actorId: fighterId,
              command: "move",
            },
          }),
          expect.objectContaining({
            subject: {
              tag: "runtimeCommand",
              actorId: fighterId,
              command: "endTurn",
            },
          }),
        ]),
      }),
    );
    expect(
      discoverBattleActCandidates(surged.state).some(
        (act) => act.subject.tag === "actionSpell",
      ),
    ).toBe(false);
    expect(
      resolveBattleSubject({
        state: surged.state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "fighter_action_surge",
          ),
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });

    const afterFighter = requireResolved(
      endTurn({ state: surged.state, actorId: fighterId }),
    );
    expect(
      requireOwnedCharacterResource(
        battleRuntimeSessionForTest({ ...session, state: afterFighter.state }),
        "fighter_action_surge",
      ),
    ).toEqual(expect.objectContaining({ usedThisTurn: true }));

    const afterGoblin = requireResolved(
      endTurn({ state: afterFighter.state, actorId: goblinId }),
    );
    expect(
      requireOwnedCharacterResource(
        battleRuntimeSessionForTest({ ...session, state: afterGoblin.state }),
        "fighter_action_surge",
      ),
    ).toEqual(expect.objectContaining({ usedThisTurn: false }));

    const zeroHpActorSession = startBattleSessionRight({
      battleId: battleId("battle-action-surge-atZeroHitPoints-actor"),
      combatants: [
        characterSeed({
          initiative: 20,
          currentHp: 0,
          resources: [actionSurgeResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const zeroHpActorState = {
      ...zeroHpActorSession.state,
      currentTurnResources: {
        actionResources: [],
        actionTakenThisTurn: false,
        currentHasBonusAction: true,
        bonusActionsBarred: false,
        actionAndBonusActionBarred: false,
        actionOrBonusActionExclusion: { kind: "notRestricted" },
        movementActionBonusActionExclusion: { kind: "notRestricted" },
        objectInteraction: "available",
        compelledHalt: null,
        rolledTurnBehavior: null,
        jumpDistanceMultiplier: null,
        heightenedStepOfTheWindCarriedCreatures: [],
        spellSlotUsesThisTurn: [],
        levelOnePlusSpellCastsThisTurn: [],
        quickenedLevelOnePlusSpellCastsThisTurn: [],
        attackRollMadeThisTurn: false,
        weaponChangeAfterAttack: "unavailable",
        brutalStrike: { kind: "available" },
        attackDamageRidersUsedThisTurn: [],
        stunningStrikesUsedThisTurn: [],
        recklessAttackWhileRagingUsedThisTurn: [],
        weaponDamageDiceRollChoicesUsedThisTurn: [],
        weaponMasteryCleaveAttackersUsedThisTurn: [],
        attackRollDefensesTriggeredThisTurn: [],
        huntersPreyHordeBreakerUsedThisTurn: [],
        grapplerPunchAndGrabUsedThisTurn: [],
        dashMovementBonusFeet: movementFeet(0),
        disengaged: false,
      },
    } satisfies BattleState;
    expect(
      resolveBattleSubject({
        state: zeroHpActorState,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            zeroHpActorSession,
            fighterId,
            "fighter_action_surge",
          ),
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("Action Surge discovery and resolution share the supported Unit feature shape", () => {
    const state = {
      ...startBattleRight({
        battleId: battleId("battle-action-surge-unsupported-shape"),
        combatants: [
          characterSeed({
            initiative: 20,
            resources: [
              actionSurgeResource({
                unit: actionSurgeWithAdditionalDirectEffect(),
              }),
            ],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
      currentTurnResources: {
        actionResources: [],
        actionTakenThisTurn: false,
        currentHasBonusAction: true,
        bonusActionsBarred: false,
        actionAndBonusActionBarred: false,
        actionOrBonusActionExclusion: { kind: "notRestricted" },
        movementActionBonusActionExclusion: { kind: "notRestricted" },
        objectInteraction: "available",
        compelledHalt: null,
        rolledTurnBehavior: null,
        jumpDistanceMultiplier: null,
        heightenedStepOfTheWindCarriedCreatures: [],
        spellSlotUsesThisTurn: [],
        levelOnePlusSpellCastsThisTurn: [],
        quickenedLevelOnePlusSpellCastsThisTurn: [],
        attackRollMadeThisTurn: false,
        weaponChangeAfterAttack: "unavailable",
        brutalStrike: { kind: "available" },
        attackDamageRidersUsedThisTurn: [],
        stunningStrikesUsedThisTurn: [],
        recklessAttackWhileRagingUsedThisTurn: [],
        weaponDamageDiceRollChoicesUsedThisTurn: [],
        weaponMasteryCleaveAttackersUsedThisTurn: [],
        attackRollDefensesTriggeredThisTurn: [],
        huntersPreyHordeBreakerUsedThisTurn: [],
        grapplerPunchAndGrabUsedThisTurn: [],
        dashMovementBonusFeet: movementFeet(0),
        disengaged: false,
      },
    } satisfies BattleState;

    expect(
      discoverBattleActCandidates(state).map((act) => act.subject),
    ).toEqual([
      { tag: "runtimeCommand", actorId: fighterId, command: "move" },
      { tag: "runtimeCommand", actorId: fighterId, command: "dropProne" },
      {
        tag: "runtimeCommand",
        actorId: fighterId,
        command: "interactWithObject",
      },
      {
        tag: "runtimeCommand",
        actorId: fighterId,
        command: "changeWeaponGrip",
        grip: "two_handed",
      },
      { tag: "runtimeCommand", actorId: fighterId, command: "endTurn" },
    ]);
    expect(
      discoverBattleActCandidates(state).some(
        (act) => act.subject.tag === "unitFeature",
      ),
    ).toBe(false);
  });

  test("Second Wind spends a Bonus Action and feature use to heal through the HP boundary", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-second-wind"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevel: 2,
          currentHp: 4,
          resources: [resource(), actionSurgeResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });

    const secondWindAct = discoverBattleActs(session).find(
      (act) =>
        act.subject.tag === "unitFeature" &&
        battleActUnitPresentation(act)?.unitId === "fighter_second_wind",
    );
    expect(secondWindAct).toMatchObject({
      subject: {
        tag: "unitFeature",
        actorId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "fighter_second_wind",
        ),
      },
      label: "Second Wind",
      initialHoles: [{ kind: "rolledDice", label: "Self-healing (1d10)" }],
    });

    if (secondWindAct === undefined) {
      throw new Error("Expected Second Wind act.");
    }
    const replay = resolveBattleSubject({
      state: session.state,
      subject: secondWindAct.subject,
      fills: [],
    });
    expect(replay).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [findHole(secondWindAct.initialHoles, "rolledDice")],
      },
    });
    const healingHole = findHole(secondWindAct.initialHoles, "rolledDice");
    const result = resolveBattleSubject({
      state: session.state,
      subject: secondWindAct.subject,
      fills: [damageRollFill(healingHole, 8)],
    });

    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: {
          bonusActionQuotaAvailable: false,
        },
        combatants: [
          {
            combatantId: fighterId,
            hp: 12,
          },
          { combatantId: goblinId },
        ],
      },
    });
    if (result.tag !== "resolved") {
      throw new Error(`Expected resolved Second Wind, got ${result.tag}.`);
    }
    expect(
      requireOwnedCharacterResource(
        battleRuntimeSessionForTest({ ...session, state: result.state }),
        "fighter_second_wind",
      ),
    ).toEqual(expect.objectContaining({ usesRemaining: 1 }));
    expect(
      discoverBattleActs(
        battleRuntimeSessionForTest({ ...session, state: result.state }),
      ).some(
        (act) =>
          act.subject.tag === "unitFeature" &&
          battleActUnitPresentation(act)?.unitId === "fighter_second_wind",
      ),
    ).toBe(false);
  });

  test("Second Wind heals the most its die can roll, with no reroll to offer, while the Fighter's healing is maximized", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-second-wind-maximized-healing"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevel: 2,
          currentHp: 4,
          maxHp: 30,
          resources: [resource()],
          heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = withMaximizedHealing(session.state, fighterId);
    const act = discoverBattleActs(
      battleRuntimeSessionForTest({ ...session, state }),
    ).find((candidate) => candidate.label === "Second Wind");
    if (act === undefined) throw new Error("Expected Second Wind act.");
    const healed = requireResolved(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [damageRollFill(findHole(act.initialHoles, "rolledDice"), 1)],
      }),
    );
    expect(healed.state.combatants.get(fighterId)).toMatchObject({
      hp: 4 + 10 + 2,
      origin: { heroicInspiration: { tag: "available" } },
    });
  });

  test.each([
    { decision: "use", expectedHp: 8, inspiration: "none" },
    { decision: "decline", expectedHp: 15, inspiration: "available" },
  ] as const)(
    "Second Wind Heroic Inspiration $decision spends the feature once",
    ({ decision, expectedHp, inspiration }) => {
      const session = startBattleSessionRight({
        battleId: battleId("battle-second-wind-heroic-inspiration"),
        combatants: [
          characterSeed({
            initiative: 20,
            classLevel: 2,
            currentHp: 4,
            maxHp: 30,
            resources: [resource()],
            heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const act = discoverBattleActs(session).find(
        (candidate) =>
          candidate.subject.tag === "unitFeature" &&
          battleActUnitPresentation(candidate)?.unitId ===
            "fighter_second_wind",
      );
      if (act === undefined) throw new Error("Expected Second Wind act.");
      const resolve = (...fills: readonly BattleFill[]) =>
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills,
        });
      const original = damageRollFill(
        findHole(act.initialHoles, "rolledDice"),
        9,
      );
      const offered = requireHole(resolve(original), "unitFeatureDecision");
      expect(offered.choices).toEqual(["use", "decline"]);
      const choice = unitFeatureDecisionFill(offered, decision);

      let settled = resolve(original, choice);
      if (decision === "use") {
        const replacement = requireHole(settled, "rolledDice");
        const rolled = damageRollFillWithGroups(replacement, [[2]]);
        for (const invalid of [
          resolve(choice, original),
          resolve(original, rolled),
          resolve(original, unitFeatureDecisionFill(offered, "healFirst")),
          resolve(original, choice, {
            ...rolled,
            holeId: holeId("battle:test:unrelated-self-healing-replacement"),
          }),
          resolve(original, choice, damageRollFill(replacement, 11)),
        ]) {
          expect(invalid).toMatchObject({
            tag: "invalid",
            reason: "invalidFill",
            snapshot: { turn: { bonusActionQuotaAvailable: true } },
          });
        }
        settled = resolve(original, choice, rolled);
      }

      const resolved = requireResolved(settled);
      expect(resolved.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
      const fighter = resolved.state.combatants.get(fighterId);
      expect(fighter).toMatchObject({
        hp: expectedHp,
        origin: { heroicInspiration: { tag: inspiration } },
      });
      const updated = battleRuntimeSessionForTest({
        ...session,
        state: resolved.state,
      });
      expect(
        requireOwnedCharacterResource(updated, "fighter_second_wind"),
      ).toMatchObject({ usesRemaining: 1 });
    },
  );

  test("Tactical Shift moves on Second Wind without spending ordinary movement or provoking", () => {
    const tacticalShift = supportedBattleUnitRef(
      unitLibrary.requireUnit("fighter_tactical_shift"),
    );
    const session = startBattleSessionRight({
      battleId: battleId("battle-tactical-shift"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevel: 5,
          currentHp: 4,
          maxHp: 30,
          resources: [resource()],
          characterUnitRefs: [tacticalShift],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const act = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "unitFeature" &&
        battleActUnitPresentation(candidate)?.unitId === "fighter_second_wind",
    );
    if (act === undefined) throw new Error("Expected Second Wind act.");
    const healingRoll = damageRollFill(
      findHole(act.initialHoles, "rolledDice"),
      3,
    );
    const decision = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [healingRoll],
      }),
      "unitFeatureDecision",
    );
    const decline = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [healingRoll, unitFeatureDecisionFill(decision, "decline")],
      }),
    );
    expect(decline.state.combatants.get(fighterId)?.hp).toBe(12);
    const use = unitFeatureDecisionFill(decision, "use");
    const orderHole = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [healingRoll, use],
      }),
      "unitFeatureDecision",
    );
    expect(orderHole.choices).toEqual(["healFirst", "moveFirst"]);
    const order = unitFeatureDecisionFill(orderHole, "healFirst");
    const grappledState = {
      ...session.state,
      grapples: [
        ...session.state.grapples,
        {
          grapplerId: goblinId,
          targetId: fighterId,
          escapeDc: difficultyClass(10),
          reachFeet: movementFeet(5),
          hand: "left" as const,
        },
      ],
    } satisfies BattleState;
    expect(
      resolveBattleSubject({
        state: grappledState,
        subject: act.subject,
        fills: [healingRoll, use, order],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Current Speed grants no healing movement.",
    });
    const movement = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [healingRoll, use, order],
      }),
      "movement",
    );
    expect(movement).toMatchObject({ movementBudgetFeet: movementFeet(15) });
    const shortMove = movementFill(movement, {
      distanceFeet: 5,
      provokedOpportunityAttacks: [],
    });
    expectRouteKeepsFromFrightenedSource({
      state: session.state,
      subject: act.subject,
      fills: [healingRoll, use, order, shortMove],
      moverId: fighterId,
      sourceId: goblinId,
    });
    for (const { fills, message } of [
      {
        fills: [healingRoll, shortMove],
        message: "Healing movement requires a decision first.",
      },
      {
        fills: [
          healingRoll,
          unitFeatureDecisionFill(decision, "decline"),
          shortMove,
        ],
        message: "Declined healing movement cannot include a movement fill.",
      },
      {
        fills: [healingRoll, use, use],
        message: "Invalid healing movement fill.",
      },
      {
        fills: [healingRoll, use, shortMove, shortMove],
        message: "Invalid healing movement fill.",
      },
      {
        fills: [
          healingRoll,
          use,
          order,
          movementFill(movement, {
            speedKind: "fly",
            distanceFeet: 5,
            provokedOpportunityAttacks: [],
          }),
        ],
        message: "Movement speed kind is not represented by this combatant.",
      },
    ]) {
      expect(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills,
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill", message });
    }
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          healingRoll,
          use,
          order,
          movementFill(movement, {
            distanceFeet: 20,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          healingRoll,
          use,
          order,
          movementFill(movement, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: goblinId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  goblinAttackSubject(session.state, "Scimitar"),
                ),
              },
            ],
          }),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          healingRoll,
          use,
          order,
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    );
    expect(resolved.state.combatants.get(fighterId)?.hp).toBe(12);
    expect(resolved.state.combatants.get(fighterId)?.movementSpentFeet).toBe(
      movementFeet(0),
    );
    expect(resolved.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
    const ordinaryMoveSubject = {
      tag: "runtimeCommand" as const,
      actorId: fighterId,
      command: "move" as const,
    };
    const ordinaryMoveHole = requireHole(
      resolveBattleSubject({
        state: resolved.state,
        subject: ordinaryMoveSubject,
        fills: [],
      }),
      "movement",
    );
    expect(ordinaryMoveHole.movementBudgetFeet).toBe(movementFeet(30));
    expect(
      resolveBattleSubject({
        state: resolved.state,
        subject: ordinaryMoveSubject,
        fills: [
          movementFill(ordinaryMoveHole, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: goblinId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  goblinAttackSubject(resolved.state, "Scimitar"),
                ),
              },
            ],
          }),
        ],
      }),
    ).toMatchObject({ tag: "needsHoles" });
    expect(
      requireOwnedCharacterResource(
        battleRuntimeSessionForTest({ ...session, state: resolved.state }),
        "fighter_second_wind",
      ),
    ).toEqual(expect.objectContaining({ usesRemaining: 2 }));

    const unqualified = startBattle({
      battleId: battleId("battle-tactical-shift-unqualified"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevel: 4,
          resources: [resource()],
          characterUnitRefs: [tacticalShift],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(Result.isFailure(unqualified)).toBe(true);

    const noRiderSession = startBattleSessionRight({
      battleId: battleId("battle-tactical-shift-missing-feature"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevel: 4,
          resources: [resource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const noRiderAct = discoverBattleActs(noRiderSession).find(
      (candidate) =>
        candidate.subject.tag === "unitFeature" &&
        battleActUnitPresentation(candidate)?.unitId === "fighter_second_wind",
    );
    if (noRiderAct === undefined)
      throw new Error("Expected Fighter 4 Second Wind act.");
    expect(
      resolveBattleSubject({
        state: noRiderSession.state,
        subject: noRiderAct.subject,
        fills: [
          damageRollFill(findHole(noRiderAct.initialHoles, "rolledDice"), 3),
          unitFeatureDecisionFill(decision, "use"),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("Second Wind rejects an unrelated healing hole and an out-of-range d10 result", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-second-wind-invalid-healing-roll"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevel: 2,
          currentHp: 4,
          resources: [resource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const act = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "unitFeature" &&
        battleActUnitPresentation(candidate)?.unitId === "fighter_second_wind",
    );
    if (act === undefined) {
      throw new Error("Expected Second Wind act.");
    }
    const healingHole = findHole(act.initialHoles, "rolledDice");

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            ...damageRollFill(healingHole, 8),
            holeId: holeId("battle:test:unrelated-self-healing-roll"),
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Second Wind healing roll fill does not match its hole.",
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [damageRollFill(healingHole, 11)],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("Second Wind is rejected without action capacity, resource uses, or the supported Unit shape", () => {
    const noBonusActionSession = startBattleSessionRight({
      battleId: battleId("battle-second-wind-no-bonus-action"),
      combatants: [
        characterSeed({
          initiative: 20,
          currentHp: 4,
          resources: [resource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const noBonusActionState = {
      ...noBonusActionSession.state,
      currentTurnResources: {
        actionResources: [{ kind: "action", source: "turn" }],
        actionTakenThisTurn: false,
        currentHasBonusAction: false,
        bonusActionsBarred: false,
        actionAndBonusActionBarred: false,
        actionOrBonusActionExclusion: { kind: "notRestricted" },
        movementActionBonusActionExclusion: { kind: "notRestricted" },
        objectInteraction: "available",
        compelledHalt: null,
        rolledTurnBehavior: null,
        jumpDistanceMultiplier: null,
        heightenedStepOfTheWindCarriedCreatures: [],
        spellSlotUsesThisTurn: [],
        levelOnePlusSpellCastsThisTurn: [],
        quickenedLevelOnePlusSpellCastsThisTurn: [],
        attackRollMadeThisTurn: false,
        weaponChangeAfterAttack: "unavailable",
        brutalStrike: { kind: "available" },
        attackDamageRidersUsedThisTurn: [],
        stunningStrikesUsedThisTurn: [],
        recklessAttackWhileRagingUsedThisTurn: [],
        weaponDamageDiceRollChoicesUsedThisTurn: [],
        weaponMasteryCleaveAttackersUsedThisTurn: [],
        attackRollDefensesTriggeredThisTurn: [],
        huntersPreyHordeBreakerUsedThisTurn: [],
        grapplerPunchAndGrabUsedThisTurn: [],
        dashMovementBonusFeet: movementFeet(0),
        disengaged: false,
      },
    } satisfies BattleState;
    expect(
      resolveBattleSubject({
        state: noBonusActionState,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            noBonusActionSession,
            fighterId,
            "fighter_second_wind",
          ),
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });

    const depletedState = startBattleRight({
      battleId: battleId("battle-second-wind-depleted"),
      combatants: [
        characterSeed({
          initiative: 20,
          currentHp: 4,
          resources: [resource({ usesRemaining: 0 })],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(
      discoverBattleActCandidates(depletedState).map((act) => act.subject),
    ).toEqual(
      expect.arrayContaining([
        fighterAttackSubject(depletedState, "Longsword"),
        { tag: "action", actorId: fighterId, action: "grapple" },
        { tag: "runtimeCommand", actorId: fighterId, command: "move" },
        { tag: "runtimeCommand", actorId: fighterId, command: "endTurn" },
      ]),
    );

    const unsupportedState = startBattleRight({
      battleId: battleId("battle-second-wind-unsupported-shape"),
      combatants: [
        characterSeed({
          initiative: 20,
          currentHp: 4,
          resources: [
            resource({
              unit: secondWindWithAdditionalDirectEffect(),
            }),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(
      discoverBattleActCandidates(unsupportedState).some(
        (act) => act.subject.tag === "unitFeature",
      ),
    ).toBe(false);

    const zeroHpActorSession = startBattleSessionRight({
      battleId: battleId("battle-second-wind-atZeroHitPoints-actor"),
      combatants: [
        characterSeed({
          initiative: 20,
          currentHp: 0,
          resources: [resource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const zeroHpActorState = zeroHpActorSession.state;
    expect(
      resolveBattleSubject({
        state: zeroHpActorState,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            zeroHpActorSession,
            fighterId,
            "fighter_second_wind",
          ),
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("Steady Aim spends a Bonus Action, grants next-attack Advantage, and sets Speed to 0 until turn end", () => {
    const steadyAimUnit = unitLibrary.requireUnit("rogue_steady_aim");
    if (steadyAimUnit.kind !== "class_feature") {
      throw new Error("Expected Steady Aim class feature Unit.");
    }
    const session = startBattleSessionRight({
      battleId: battleId("battle-rogue-steady-aim"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 3 }],
          unitFeatures: [
            characterBattleFeatureInitForTest(steadyAimUnit, [
              { className: "rogue", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [supportedBattleUnitRef(steadyAimUnit)],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });

    const state = session.state;
    const act = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "unitFeature" &&
        battleActUnitPresentation(candidate)?.unitId === "rogue_steady_aim",
    );
    expect(act).toMatchObject({
      subject: {
        tag: "unitFeature",
        actorId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "rogue_steady_aim",
        ),
      },
      label: "Steady Aim",
      initialHoles: [],
    });
    if (act === undefined) {
      throw new Error("Expected Steady Aim act.");
    }
    const steadyAimProcedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      "rogue_steady_aim",
    );

    const aimed = requireResolved(
      resolveBattleSubject({ state, subject: act.subject, fills: [] }),
    );
    const actorBeforeAim = state.combatants.get(fighterId);
    const actorAfterAim = aimed.state.combatants.get(fighterId);
    const steadyAimRefs =
      actorAfterAim?.activeEffects.flatMap((effect) =>
        (effect.kind === "nextAttackRollBySelf" ||
          isFeatureSpeedModifierForTest(effect, "steadyAim")) &&
        "effectRef" in effect
          ? [effect.effectRef]
          : [],
      ) ?? [];
    expect(new Set(steadyAimRefs).size).toBe(2);
    expect(Number(actorAfterAim?.nextEffectOrdinal)).toBe(
      Number(actorBeforeAim?.nextEffectOrdinal) + 2,
    );
    expect(aimed.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
    expect(
      aimed.snapshot.combatants.find(
        (combatant) => combatant.combatantId === fighterId,
      )?.movement,
    ).toMatchObject({ speedFeet: 0, remainingFeet: 0 });
    expect(aimed.state.combatants.get(fighterId)?.activeEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "nextAttackRollBySelf",
          sourceProcedureRef: steadyAimProcedureRef,
          mode: "advantage",
        }),
        expect.objectContaining({
          kind: "speedModifier",
          sourceProcedureRef: steadyAimProcedureRef,
          change: { kind: "zero" },
          overlap: { kind: "mostRecentOnly", feature: "steadyAim" },
        }),
      ]),
    );

    const targetHole = attackInitialTargetHole(aimed.state);
    const rollHole = attackRollHoleAfterTarget(aimed.state, targetHole);
    expect(rollHole).toMatchObject({
      kind: "attackRoll",
      rollMode: "advantage",
    });
    const attackRoll = attackRollFill(rollHole, {
      total: 16,
      naturalD20: 11,
      rollMode: "advantage",
    });
    const needsDamage = resolveBattleSubject({
      state: aimed.state,
      subject: fighterAttackSubject(state),
      fills: [targetFill(targetHole, goblinId), attackRoll],
    });
    const damageHole = requireHole(needsDamage, "rolledDice");
    const attacked = requireResolved(
      resolveBattleSubject({
        state: aimed.state,
        subject: fighterAttackSubject(state),
        fills: [
          targetFill(targetHole, goblinId),
          attackRoll,
          damageRollFill(damageHole, 4),
        ],
      }),
    );
    expect(
      attacked.state.combatants
        .get(fighterId)
        ?.activeEffects.some(
          (effect) => effect.kind === "nextAttackRollBySelf",
        ),
    ).toBe(false);
    expect(
      attacked.state.combatants
        .get(fighterId)
        ?.activeEffects.some((effect) =>
          isFeatureSpeedModifierForTest(effect, "steadyAim"),
        ),
    ).toBe(true);
    expect(
      attacked.snapshot.combatants.find(
        (combatant) => combatant.combatantId === fighterId,
      )?.movement.speedFeet,
    ).toBe(0);

    const ended = endTurn({ state: attacked.state, actorId: fighterId });
    expect(ended).toMatchObject({ tag: "resolved" });
    if (ended.tag !== "resolved") {
      throw new Error("Expected Steady Aim turn end to resolve.");
    }
    expect(
      ended.state.combatants
        .get(fighterId)
        ?.activeEffects.some(
          (effect) =>
            effect.kind === "nextAttackRollBySelf" ||
            isFeatureSpeedModifierForTest(effect, "steadyAim"),
        ),
    ).toBe(false);
    expect(
      ended.snapshot.combatants.find(
        (combatant) => combatant.combatantId === fighterId,
      )?.movement.speedFeet,
    ).toBe(30);
  });

  test("Steady Aim rejects prior movement or an unavailable Bonus Action", () => {
    const steadyAimUnit = unitLibrary.requireUnit("rogue_steady_aim");
    if (steadyAimUnit.kind !== "class_feature") {
      throw new Error("Expected Steady Aim class feature Unit.");
    }
    const session = startBattleSessionRight({
      battleId: battleId("battle-rogue-steady-aim-reject"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 3 }],
          unitFeatures: [
            characterBattleFeatureInitForTest(steadyAimUnit, [
              { className: "rogue", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [supportedBattleUnitRef(steadyAimUnit)],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "rogue_steady_aim",
      ),
    };
    const actor = state.combatants.get(fighterId);
    if (actor === undefined) {
      throw new Error("Expected Steady Aim actor.");
    }
    const movedState = {
      ...state,
      combatants: new Map(state.combatants).set(fighterId, {
        ...actor,
        movementSpentFeet: movementFeet(5),
      }),
    } satisfies BattleState;
    expect(
      discoverBattleActs(
        battleRuntimeSessionForTest({ ...session, state: movedState }),
      ).some(
        (candidate) =>
          candidate.subject.tag === "unitFeature" &&
          battleActUnitPresentation(candidate)?.unitId === "rogue_steady_aim",
      ),
    ).toBe(false);
    expect(
      resolveBattleSubject({ state: movedState, subject, fills: [] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Steady Aim is available only if the actor has not moved this turn.",
    });

    const noBonusActionState = {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        currentHasBonusAction: false,
      },
    } satisfies BattleState;
    expect(
      resolveBattleSubject({ state: noBonusActionState, subject, fills: [] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Steady Aim Bonus Action is no longer available.",
    });
  });

  test("Rage and a rest-chosen Resistance to the same type halve the damage once", () => {
    // SRD 5.2.1 playing-the-game.md:1187: "Multiple instances of Resistance
    // or Vulnerability that affect the same damage type count as only one
    // instance."
    const unit = unitLibrary.requireUnit("warlock_fiendish_resilience");
    const resilience = battleUnitRefWithSupportProfiles({
      unitRef: { unitId: unit.id },
      unit,
      sourceFacts: {
        restChoices: { [FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID]: "slashing" },
      },
    });
    if (Result.isFailure(resilience))
      throw new Error(resilience.failure.message);
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-and-chosen-resistance"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
          characterUnitRefs: [resilience.success],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const raging = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    ).state;
    const slashingTaken = (state: typeof raging) =>
      damageAmountAfterTargetAdjustments(
        state,
        requireCombatant(state, fighterId),
        9,
        "slashing",
      );

    expect(slashingTaken(session.state)).toBe(4);
    expect(slashingTaken(raging)).toBe(4);
  });

  test("Rage enters a reusable ongoing feature and applies damage and Resistance riders", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-ongoing-feature"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const rageSubject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_rage",
      ),
    };
    expect(
      discoverBattleActCandidates(state).map((act) => act.subject),
    ).toEqual(expect.arrayContaining([expect.objectContaining(rageSubject)]));

    const raging = resolveBattleSubject({
      state,
      subject: rageSubject,
      fills: [],
    });
    expect(raging).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: expect.objectContaining({
          bonusActionQuotaAvailable: false,
        }),
      },
    });
    if (raging.tag !== "resolved") throw new Error("Expected resolved Rage.");
    expect([
      ...raging.state.combatants.get(fighterId)!
        .activeOngoingFeatureOccurrences,
    ]).toEqual(
      expect.arrayContaining([
        [
          rageSubject.procedureRef,
          expect.objectContaining({ kind: "roundExtended" }),
        ],
      ]),
    );

    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(raging.state, attackSubject);
    const roll = attackRollHoleAfterTarget(raging.state, target, attackSubject);
    const damage = attackDamageHoleAfterHit(
      raging.state,
      target,
      roll,
      { total: 15, naturalD20: 10 },
      attackSubject,
    );
    const hit = resolveBattleSubject({
      state: raging.state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        attackRollFill(roll, { total: 15, naturalD20: 10 }),
        damageRollFill(damage, 4),
      ],
    });
    expect(hit).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: expect.arrayContaining([
          expect.objectContaining({ combatantId: goblinId, hp: 1 }),
        ]),
      },
    });

    const goblinTurn = requireResolved(
      endTurn({ state: raging.state, actorId: fighterId }),
    ).state;
    const scimitar = goblinAttackSubject(goblinTurn, "Scimitar");
    const barbarianTarget = attackInitialTargetHole(goblinTurn, scimitar);
    const goblinRoll = attackRollHoleAfterTarget(
      goblinTurn,
      barbarianTarget,
      scimitar,
      fighterId,
    );
    const goblinDamage = attackDamageHoleAfterHit(
      goblinTurn,
      barbarianTarget,
      goblinRoll,
      { total: 15, naturalD20: 10 },
      scimitar,
      fighterId,
    );
    const resisted = resolveBattleSubject({
      state: goblinTurn,
      subject: scimitar,
      fills: [
        targetFill(barbarianTarget, fighterId),
        attackRollFill(goblinRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(goblinDamage, 4),
      ],
    });
    expect(resisted).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: expect.arrayContaining([
          expect.objectContaining({ combatantId: fighterId, hp: 9 }),
        ]),
      },
    });
  });

  test("Rage breaks Concentration and prevents spellcasting", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-spellcasting-restriction"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [
            { className: "barbarian", level: 1 },
            { className: "wizard", level: 5 },
          ],
          resources: [rageResource()],
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord("fly")],
            spellSlots: [{ spellLevel: 3, count: 1 }],
          }),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const concentratingState = castFlyAndAdvanceToCasterTurnForTest({
      session,
      casterId: fighterId,
      targetId: fighterId,
    }).state;
    const flyEffectRef = concentratingState.combatants
      .get(fighterId)
      ?.activeEffects.find(
        (effect) =>
          effect.kind === "specialSpeedGrant" && effect.speedKind === "fly",
      )?.effectRef;
    if (flyEffectRef === undefined) {
      throw new Error("Expected the production-cast Fly occurrence.");
    }
    const rayOfFrostProcedureRef = requireCharacterSpellProcedureRefForTest(
      battleRuntimeSessionForTest({ ...session, state: concentratingState }),
      fighterId,
      cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    );
    const rageSubject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        battleRuntimeSessionForTest({ ...session, state: concentratingState }),
        fighterId,
        "barbarian_rage",
      ),
    };
    const raging = requireResolved(
      resolveBattleSubject({
        state: concentratingState,
        subject: rageSubject,
        fills: [],
      }),
    );
    expect(raging.state.combatants.get(fighterId)?.concentration).toBeNull();
    expect(
      raging.state.combatants
        .get(fighterId)
        ?.activeEffects.some((effect) => effect.effectRef === flyEffectRef),
    ).toBe(false);
    expect(
      discoverBattleActCandidates(raging.state).map((act) => act.subject),
    ).not.toEqual(
      expect.arrayContaining([
        {
          tag: "actionSpell",
          actorId: fighterId,
          procedureRef: rayOfFrostProcedureRef,
          mode: { tag: "cast" },
        },
      ]),
    );
    expect(
      resolveBattleSubject({
        state: raging.state,
        subject: {
          tag: "actionSpell",
          actorId: fighterId,
          procedureRef: rayOfFrostProcedureRef,
          mode: { tag: "cast" },
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("Rage breaking Concentration dissipates a held readied spell", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-readied-spell-cleanup"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [
            { className: "barbarian", level: 1 },
            { className: "wizard", level: 1 },
          ],
          resources: [rageResource()],
          spellcasting: wizardSpellcasting(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const readied = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "actionSpell",
          actorId: fighterId,
          procedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            fighterId,
            cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
          ),
          mode: { tag: "ready", trigger: "attackHit" },
        },
        fills: [],
      }),
    );
    expect(readied.state.readiedSpells.has(fighterId)).toBe(true);
    const raging = requireResolved(
      resolveBattleSubject({
        state: readied.state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    );
    expect(raging.state.combatants.get(fighterId)?.concentration).toBeNull();
    expect(raging.state.readiedSpells.has(fighterId)).toBe(false);
  });

  test("Reckless Attack is unavailable after any earlier attack roll that turn", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-reckless-after-spell-attack"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [
            { className: "barbarian", level: 2 },
            { className: "fighter", level: 2 },
            { className: "wizard", level: 1 },
          ],
          unitFeatures: [recklessAttackFeature()],
          resources: [actionSurgeResource()],
          spellcasting: wizardSpellcasting(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const spellSubject: BattleSubject = {
      tag: "actionSpell",
      actorId: fighterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        fighterId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      mode: { tag: "cast" },
    };
    const spellAct = discoverBattleActs(session).find(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.actorId === fighterId &&
        battleActSpellPresentation(act)?.invocation.spellId ===
          "ray_of_frost" &&
        battleActSpellPresentation(act)?.invocation.procedure ===
          "spellAttackDamage",
    );
    const target = spellAct?.initialHoles[0];
    if (target?.kind !== "targetChoice") {
      throw new Error("Expected Ray of Frost target hole.");
    }
    const afterTarget = resolveBattleSubject({
      state,
      subject: spellSubject,
      fills: [targetFill(target, goblinId)],
    });
    if (afterTarget.tag !== "needsHoles") {
      throw new Error("Expected Ray of Frost attack-roll hole.");
    }
    const roll = battleResolutionHolesForTest(afterTarget)[0];
    if (roll?.kind !== "attackRoll") {
      throw new Error("Expected Ray of Frost attack-roll hole.");
    }
    const missed = requireResolved(
      resolveBattleSubject({
        state,
        subject: spellSubject,
        fills: [
          targetFill(target, goblinId),
          attackRollFill(roll, { total: 1, naturalD20: 1 }),
        ],
      }),
    );
    expect(missed.state.currentTurnResources.attackRollMadeThisTurn).toBe(true);
    const surged = requireResolved(
      resolveBattleSubject({
        state: missed.state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "fighter_action_surge",
          ),
        },
        fills: [],
      }),
    );
    const attackSubject = fighterAttackSubject(state);
    const attackTarget = attackInitialTargetHole(surged.state, attackSubject);
    const attackRoll = attackRollHoleAfterTarget(
      surged.state,
      attackTarget,
      attackSubject,
    );
    if (attackRoll.kind !== "attackRoll") {
      throw new Error("Expected weapon attack-roll hole.");
    }
    if (!("attack" in attackRoll)) {
      throw new Error("Expected weapon attack-roll hole.");
    }
    expect(attackRoll.ongoingFeatureActivations).toBeUndefined();
  });

  test("Rage Damage scales by Barbarian level", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-damage-scaling"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const raging = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    );
    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(raging.state, attackSubject);
    const roll = attackRollHoleAfterTarget(raging.state, target, attackSubject);
    const damage = attackDamageHoleAfterHit(
      raging.state,
      target,
      roll,
      { total: 15, naturalD20: 10 },
      attackSubject,
    );
    const disposition = attackDamageDispositionHoleAfterFills(
      raging.state,
      attackSubject,
      [
        targetFill(target, goblinId),
        attackRollFill(roll, { total: 15, naturalD20: 10 }),
        damageRollFill(damage, 4),
      ],
    );
    const hit = requireResolved(
      resolveBattleSubject({
        state: raging.state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
          damageRollFill(damage, 4),
          attackDamageDispositionFill(disposition, {
            kind: "ordinaryDamage",
          }),
        ],
      }),
    );
    expect(hit.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ combatantId: goblinId, hp: 0 }),
      ]),
    );
  });

  test("Rage Damage excludes an admitted Dexterity finesse attack", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-dexterity-damage"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: { ...testDaggerAttack(), ability: "dex" },
          classLevels: [{ className: "barbarian", level: 9 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const raging = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    );
    const attacker = raging.state.combatants.get(fighterId);
    if (
      attacker?.origin.kind !== "character" ||
      attacker.origin.attack === null
    ) {
      throw new Error("Expected the admitted Dexterity Dagger attack.");
    }

    expect(
      ongoingFeatureDamageModifier(
        raging.state,
        attacker,
        attacker.origin.attack,
      ),
    ).toBe(0);
  });

  test("Rage is unavailable in Heavy armor", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-heavy-armor-gated"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
          armorClass: heavyArmorClassState(),
          selectedLoadout: {
            armor: {
              itemId: battleObjectId("armor:armor_chain_mail"),
              unitId: parseSharedUnitId("armor_chain_mail"),
            },
            weapon: {
              itemId: battleObjectId("main:weapon_longsword"),
              unitId: parseSharedUnitId("weapon_longsword"),
              grip: "one_handed",
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    expect(
      discoverBattleActCandidates(state).map((act) => act.subject),
    ).not.toEqual(
      expect.arrayContaining([
        {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
      ]),
    );
  });

  test("Rage extension spends a Bonus Action without spending another use", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-bonus-action-extension"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource({ usesRemaining: 2 })],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const rageSubject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_rage",
      ),
    };
    const raging = requireResolved(
      resolveBattleSubject({ state, subject: rageSubject, fills: [] }),
    );
    const nextRound = requireResolved(
      endTurn({
        state: requireResolved(
          endTurn({ state: raging.state, actorId: fighterId }),
        ).state,
        actorId: goblinId,
      }),
    ).state;
    expect(
      discoverBattleActCandidates(nextRound).map((act) => act.subject),
    ).toEqual(expect.arrayContaining([expect.objectContaining(rageSubject)]));
    const extended = requireResolved(
      resolveBattleSubject({
        state: nextRound,
        subject: rageSubject,
        fills: [],
      }),
    );
    const rageState = requireOwnedCharacterResource(
      battleRuntimeSessionForTest({ ...session, state: extended.state }),
      "barbarian_rage",
    );
    if (
      rageState === undefined ||
      characterBattleResourceUsage(rageState) !== "limited" ||
      !("usesRemaining" in rageState)
    ) {
      throw new Error("Expected limited Rage resource.");
    }
    expect(Number(rageState.usesRemaining)).toBe(1);
    expect(extended.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
  });

  test("Rage extends when Grapple forces an enemy saving throw", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-grapple-saving-throw-extension"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const raging = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    );
    const nextFighterTurn = requireResolved(
      endTurn({
        state: requireResolved(
          endTurn({ state: raging.state, actorId: fighterId }),
        ).state,
        actorId: goblinId,
      }),
    ).state;
    const grappleSubject: BattleSubject = {
      tag: "action",
      actorId: fighterId,
      action: "grapple",
    };
    const grappleAct = discoverBattleActCandidates(nextFighterTurn).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.actorId === fighterId &&
        act.subject.action === "grapple",
    );
    if (grappleAct === undefined) {
      throw new Error("Expected Grapple act.");
    }
    const target = findHole(grappleAct.initialHoles, "targetChoice");
    const afterTarget = resolveBattleSubject({
      state: nextFighterTurn,
      subject: grappleSubject,
      fills: [
        targetFill(target, goblinId, [
          {
            kind: "grappleTargetWithinReach",
            grapplerId: fighterId,
            targetId: goblinId,
          },
        ]),
      ],
    });
    if (afterTarget.tag !== "needsHoles") {
      throw new Error("Expected Grapple outcome hole.");
    }
    const outcome = findHole(
      battleResolutionHolesForTest(afterTarget),
      "grappleOutcome",
    );
    const grappled = requireResolved(
      resolveBattleSubject({
        state: nextFighterTurn,
        subject: grappleSubject,
        fills: [
          targetFill(target, goblinId, [
            {
              kind: "grappleTargetWithinReach",
              grapplerId: fighterId,
              targetId: goblinId,
            },
          ]),
          grappleOutcomeFill(outcome, false, [
            {
              kind: "savingThrowTargetIsEnemy",
              actorId: fighterId,
              targetId: goblinId,
              targetIsEnemy: true,
            },
          ]),
        ],
      }),
    );
    const barbarian = grappled.state.combatants.get(fighterId);
    expect(
      [...(barbarian?.activeOngoingFeatureOccurrences.values() ?? [])][0]
        ?.expiresAt,
    ).toEqual({
      kind: "endOfTurn",
      combatantId: fighterId,
      round: 3,
    });
  });

  test("Rage attack-roll extension consumes the procedure enemy fact", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-attack-roll-relationship-fact"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const raging = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    ).state;
    const nextFighterTurn = requireResolved(
      endTurn({
        state: requireResolved(endTurn({ state: raging, actorId: fighterId }))
          .state,
        actorId: goblinId,
      }),
    ).state;
    const subject = fighterAttackSubject(nextFighterTurn, "Longsword");
    const target = attackInitialTargetHole(nextFighterTurn, subject);
    expect(target).toMatchObject({
      relationshipFactRequest: {
        kind: "attackRollTargetIsEnemy",
        attackerId: fighterId,
      },
    });
    const targetSelection = targetFill(target, goblinId);
    if (targetSelection.kind !== "targetChoice") {
      throw new Error("Expected attack target choice fill.");
    }
    expect(
      resolveBattleSubject({
        state: nextFighterTurn,
        subject,
        fills: [
          {
            ...targetSelection,
            relationshipFacts: [
              {
                kind: "savingThrowTargetIsEnemy",
                actorId: fighterId,
                targetId: goblinId,
                targetIsEnemy: true,
              },
            ],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack target relationship facts must answer the attack target hole request.",
    });
    const enemyTargetSelection = {
      ...targetSelection,
      relationshipFacts: [
        {
          kind: "attackRollTargetIsEnemy" as const,
          attackerId: fighterId,
          targetId: goblinId,
          targetIsEnemy: true,
        },
      ] as const,
    };
    const roll = attackRollHoleAfterTarget(nextFighterTurn, target, subject);
    const resolved = requireResolved(
      resolveBattleSubject({
        state: nextFighterTurn,
        subject,
        fills: [
          enemyTargetSelection,
          attackRollFill(roll, { naturalD20: 1, total: 1 }),
        ],
      }),
    );
    const barbarian = resolved.state.combatants.get(fighterId);
    expect(
      [...(barbarian?.activeOngoingFeatureOccurrences.values() ?? [])][0]
        ?.expiresAt,
    ).toEqual({
      kind: "endOfTurn",
      combatantId: fighterId,
      round: 3,
    });
  });

  test("Incapacitated combatants cannot activate or extend Rage", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-incapacitated-action-gate"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const barbarian = state.combatants.get(fighterId);
    if (barbarian === undefined) {
      throw new Error("Expected barbarian combatant.");
    }
    const incapacitatedState = {
      ...state,
      combatants: new Map(state.combatants).set(
        fighterId,
        testBattleCreatureStateWithConditions(
          barbarian,
          applyCondition(barbarian.standaloneConditions, "incapacitated"),
        ),
      ),
    };
    const rageSubject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        battleRuntimeSessionForTest({ ...session, state: incapacitatedState }),
        fighterId,
        "barbarian_rage",
      ),
    };
    expect(
      discoverBattleActCandidates(incapacitatedState).map((act) => act.subject),
    ).not.toEqual(expect.arrayContaining([rageSubject]));
    expect(
      resolveBattleSubject({
        state: incapacitatedState,
        subject: rageSubject,
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("Persistent Rage uses ten-minute duration and Unconscious early end", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-persistent-rage"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 15 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const raging = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    );
    const snapshotBarbarian = raging.state.combatants.get(fighterId);
    expect(
      [
        ...(snapshotBarbarian?.activeOngoingFeatureOccurrences.values() ?? []),
      ][0]?.expiresAt,
    ).toEqual({
      kind: "endOfTurn",
      combatantId: fighterId,
      round: 101,
    });
    const barbarian = raging.state.combatants.get(fighterId);
    if (barbarian === undefined) {
      throw new Error("Expected barbarian combatant.");
    }
    const incapacitated = {
      ...raging.state,
      combatants: new Map(raging.state.combatants).set(
        fighterId,
        testBattleCreatureStateWithConditions(
          barbarian,
          applyCondition(barbarian.standaloneConditions, "incapacitated"),
        ),
      ),
    };
    const stillRaging = requireResolved(
      endTurn({ state: incapacitated, actorId: fighterId }),
    );
    expect(
      stillRaging.state.combatants.get(fighterId)
        ?.activeOngoingFeatureOccurrences.size,
    ).toBe(1);
    const unconscious = {
      ...raging.state,
      combatants: new Map(raging.state.combatants).set(
        fighterId,
        testBattleCreatureStateWithConditions(
          barbarian,
          applyCondition(barbarian.standaloneConditions, "unconscious"),
        ),
      ),
    };
    const ended = requireResolved(
      endTurn({ state: unconscious, actorId: fighterId }),
    );
    expect(
      ended.state.combatants.get(fighterId)?.activeOngoingFeatureOccurrences
        .size,
    ).toBe(0);
  });

  test("Spell Save DC is absent for non-spellcasting or non-character casters", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-spell-save-dc-boundaries"),
      combatants: [
        characterSeed({
          combatantId: fighterId,
          initiative: 20,
          spellcasting: undefined,
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      ],
    });

    expect(spellSaveDcForCaster(session.state, fighterId)).toBeNull();
    expect(spellSaveDcForCaster(session.state, goblinId)).toBeNull();
    expect(
      spellSaveDcForCaster(session.state, combatantId("missing-caster")),
    ).toBeNull();
  });

  test("Innate Sorcery activation spends a Bonus Action and one Long Rest use for one minute", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-innate-sorcery"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "sorcerer", level: 1 }],
          resources: [innateSorceryResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "sorcerer_innate_sorcery",
      ),
    };

    expect(
      discoverBattleActCandidates(state).map((act) => act.subject),
    ).toEqual(expect.arrayContaining([expect.objectContaining(subject)]));

    const result = requireResolved(
      resolveBattleSubject({ state, subject, fills: [] }),
    );
    const sorcerer = result.state.combatants.get(fighterId);
    const resource = requireOwnedCharacterResource(
      battleRuntimeSessionForTest({ ...session, state: result.state }),
      "sorcerer_innate_sorcery",
    );

    expect(result.state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(resource).toMatchObject({ usesRemaining: resourceCount(1) });
    expect(sorcerer?.activeOngoingFeatureOccurrences).toEqual(
      new Map([
        [
          subject.procedureRef,
          {
            kind: "fixedDuration",
            expiresAt: {
              kind: "endOfTurn",
              combatantId: fighterId,
              round: 11,
            },
          },
        ],
      ]),
    );
  });

  test("Innate Sorcery rejects exhausted uses and non-Sorcerer ownership", () => {
    const exhaustedSession = startBattleSessionRight({
      battleId: battleId("battle-innate-sorcery-exhausted"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "sorcerer", level: 1 }],
          resources: [innateSorceryResource({ usesRemaining: 0 })],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const exhausted = exhaustedSession.state;
    const subject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        exhaustedSession,
        fighterId,
        "sorcerer_innate_sorcery",
      ),
    };
    expect(
      discoverBattleActCandidates(exhausted).map((act) => act.subject),
    ).not.toEqual(expect.arrayContaining([subject]));
    expect(
      resolveBattleSubject({ state: exhausted, subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(
      startBattle({
        battleId: battleId("battle-innate-sorcery-non-sorcerer"),
        combatants: [
          characterSeed({
            initiative: 20,
            resources: [innateSorceryResource()],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    ).toEqual(
      Result.fail({
        tag: "battleStateInitIssue",
        kind: "characterAdmissionInvalid",
        combatantId: fighterId,
        phase: "executionBindings",
        issueIndex: 0,
        ownerPath: ["initialCombatants", 0],
        message:
          "Character class feature resource requires a sorcerer class level.",
      }),
    );
  });

  test("Sorcery Incarnate activates Innate Sorcery for 2 Sorcery Points once no uses are left", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sorcery-incarnate"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "sorcerer", level: 7 }],
          resources: [
            innateSorceryResource({ usesRemaining: 0 }),
            {
              unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
              pointsRemaining: resourceCount(3),
            },
          ],
          activationAlternateCosts: [sorceryIncarnateCost()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "sorcerer_innate_sorcery",
      ),
    };

    expect(
      discoverBattleActCandidates(session.state).map((act) => act.subject),
    ).toEqual(expect.arrayContaining([expect.objectContaining(subject)]));

    const result = requireResolved(
      resolveBattleSubject({ state: session.state, subject, fills: [] }),
    );
    const resolvedSession = battleRuntimeSessionForTest({
      ...session,
      state: result.state,
    });

    expect(result.state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(
      requireOwnedCharacterResource(resolvedSession, "sorcerer_innate_sorcery"),
    ).toMatchObject({ usesRemaining: resourceCount(0) });
    expect(
      requireOwnedCharacterResource(resolvedSession, "sorcerer_font_of_magic"),
    ).toMatchObject({ pointsRemaining: resourceCount(1) });
    expect(
      result.state.combatants
        .get(fighterId)
        ?.activeOngoingFeatureOccurrences.has(subject.procedureRef),
    ).toBe(true);
  });

  test("Sorcery Incarnate leaves uses first and needs enough Sorcery Points", () => {
    const sessionWith = (input: {
      readonly usesRemaining: number;
      readonly sorceryPoints: number;
    }) =>
      startBattleSessionRight({
        battleId: battleId("battle-sorcery-incarnate-cost"),
        combatants: [
          characterSeed({
            initiative: 20,
            classLevels: [{ className: "sorcerer", level: 7 }],
            resources: [
              innateSorceryResource({ usesRemaining: input.usesRemaining }),
              {
                unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
                pointsRemaining: resourceCount(input.sorceryPoints),
              },
            ],
            activationAlternateCosts: [sorceryIncarnateCost()],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
    const subjectFor = (session: BattleRuntimeSession): BattleSubject => ({
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "sorcerer_innate_sorcery",
      ),
    });

    const withUse = sessionWith({ usesRemaining: 1, sorceryPoints: 3 });
    const usedSession = battleRuntimeSessionForTest({
      ...withUse,
      state: requireResolved(
        resolveBattleSubject({
          state: withUse.state,
          subject: subjectFor(withUse),
          fills: [],
        }),
      ).state,
    });
    expect(
      requireOwnedCharacterResource(usedSession, "sorcerer_innate_sorcery"),
    ).toMatchObject({ usesRemaining: resourceCount(0) });
    expect(
      requireOwnedCharacterResource(usedSession, "sorcerer_font_of_magic"),
    ).toMatchObject({ pointsRemaining: resourceCount(3) });

    const short = sessionWith({ usesRemaining: 0, sorceryPoints: 1 });
    expect(
      discoverBattleActCandidates(short.state).map((act) => act.subject),
    ).not.toEqual(expect.arrayContaining([subjectFor(short)]));
    expect(
      resolveBattleSubject({
        state: short.state,
        subject: subjectFor(short),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("Sorcery Incarnate admission needs the feature's uses, the point pool and a positive cost", () => {
    const start = (
      resources: NonNullable<Parameters<typeof characterSeed>[0]["resources"]>,
      cost = sorceryIncarnateCost(),
    ) =>
      startBattle({
        battleId: battleId("battle-sorcery-incarnate-admission"),
        combatants: [
          characterSeed({
            initiative: 20,
            classLevels: [{ className: "sorcerer", level: 7 }],
            resources,
            activationAlternateCosts: [cost],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });

    expect(
      start([
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(3),
        },
      ]),
    ).toMatchObject(
      Result.fail({
        kind: "characterAdmissionInvalid",
        message:
          "An activation alternate cost requires its feature's use-count resource.",
      }),
    );
    expect(start([innateSorceryResource()])).toMatchObject(
      Result.fail({
        kind: "characterAdmissionInvalid",
        message:
          "An activation alternate cost requires its point-pool resource.",
      }),
    );
    expect(
      start(
        [
          innateSorceryResource({ usesRemaining: 0 }),
          {
            unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
            pointsRemaining: resourceCount(3),
          },
        ],
        { ...sorceryIncarnateCost(), points: resourceCount(0) },
      ),
    ).toMatchObject(
      Result.fail({
        kind: "characterAdmissionInvalid",
        message: "An activation alternate cost requires a positive point cost.",
      }),
    );
  });

  test("Innate Sorcery expires after its one-minute active duration", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-innate-sorcery-expiry"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "sorcerer", level: 1 }],
          resources: [innateSorceryResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "sorcerer_innate_sorcery",
      ),
    };
    let current = requireResolved(
      resolveBattleSubject({ state, subject, fills: [] }),
    ).state;

    for (let round = 1; round <= 10; round += 1) {
      current = requireResolved(
        endTurn({ state: current, actorId: fighterId }),
      ).state;
      current = requireResolved(
        endTurn({ state: current, actorId: goblinId }),
      ).state;
    }
    current = requireResolved(
      endTurn({ state: current, actorId: fighterId }),
    ).state;

    expect(
      current.combatants.get(fighterId)?.activeOngoingFeatureOccurrences,
    ).toEqual(new Map());
  });

  test("Innate Sorcery projects +1 DC and spell attack Advantage for Sorcerer spells while active", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-innate-sorcery-spell-projection"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "sorcerer", level: 1 }],
          resources: [innateSorceryResource()],
          spellcasting: {
            ...wizardSpellcasting({
              cantrips: [
                spellRecord("acid_splash"),
                spellRecord("ray_of_frost"),
              ],
              preparedSpells: [],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "sorcerer",
              abilityModifier: 3,
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    expect(
      activeFeatureSpellSaveDcRouteEvents({
        state,
        casterId: fighterId,
      }),
    ).toBeUndefined();
    const activated = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "sorcerer_innate_sorcery",
          ),
        },
        fills: [],
      }),
    ).state;

    expect(spellSaveDcForCaster(activated, fighterId)).toBe(14);
    expect(
      activeFeatureSpellSaveDcRouteEvents({
        state: activated,
        casterId: fighterId,
      }),
    ).toEqual([
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "activeFeatureSpellSaveDc",
        holes: [],
        owner: "battleActiveEffect",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "activeFeatureSpellSaveDc",
        holes: [],
        owner: "battleSpellSlotAndActionEconomy",
      },
    ]);

    const subject: BattleSubject = {
      tag: "actionSpell",
      actorId: fighterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        fighterId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      mode: { tag: "cast" },
    };
    const target = requireHole(
      resolveBattleSubject({ state: activated, subject, fills: [] }),
      "targetChoice",
    );
    const attackRoll = requireHole(
      resolveBattleSubject({
        state: activated,
        subject,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );

    expect(attackRoll).toMatchObject({ rollMode: "advantage" });

    const mutualUnseenAttackRoll = requireHole(
      resolveBattleSubject({
        state: activated,
        subject,
        fills: [
          outOfSightForTest(
            targetFill(target, goblinId, [
              {
                kind: "spellTarget",
                casterId: fighterId,
                targetId: goblinId,
                sourceProcedureRef: battleProcedureExecutionRefForTest(
                  String("ray_of_frost"),
                ),
                distanceFeet: movementFeet(30),
              },
              {
                kind: "attackTargetCannotSeeAttacker",
                attackerId: fighterId,
                targetId: goblinId,
              },
            ]),
          ),
        ],
      }),
      "attackRoll",
    );

    expect(mutualUnseenAttackRoll).toHaveProperty("rollMode", "normal");
  });

  test("Innate Sorcery does not project onto non-Sorcerer spell sources and stops after expiration", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-innate-sorcery-spell-source-gate"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [
            { className: "sorcerer", level: 1 },
            { className: "wizard", level: 1 },
          ],
          resources: [innateSorceryResource()],
          spellcasting: {
            ...wizardSpellcasting({
              cantrips: [spellRecord("ray_of_frost")],
              preparedSpells: [],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "wizard",
              abilityModifier: 3,
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const activated = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "sorcerer_innate_sorcery",
          ),
        },
        fills: [],
      }),
    ).state;

    expect(spellSaveDcForCaster(activated, fighterId)).toBe(13);

    const subject: BattleSubject = {
      tag: "actionSpell",
      actorId: fighterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        fighterId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      mode: { tag: "cast" },
    };
    const target = requireHole(
      resolveBattleSubject({ state: activated, subject, fills: [] }),
      "targetChoice",
    );
    const attackRoll = requireHole(
      resolveBattleSubject({
        state: activated,
        subject,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );

    expect(attackRoll).not.toHaveProperty("rollMode");

    let expired = activated;
    for (let round = 1; round <= 10; round += 1) {
      expired = requireResolved(
        endTurn({ state: expired, actorId: fighterId }),
      ).state;
      expired = requireResolved(
        endTurn({ state: expired, actorId: goblinId }),
      ).state;
    }
    expired = requireResolved(
      endTurn({ state: expired, actorId: fighterId }),
    ).state;

    expect(spellSaveDcForCaster(expired, fighterId)).toBe(13);
  });

  test("Rage early-end conditions remove the ongoing feature instead of hiding it", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-rage-early-end-removal"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const rageSubject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_rage",
      ),
    };
    const raging = requireResolved(
      resolveBattleSubject({ state, subject: rageSubject, fills: [] }),
    );
    const barbarian = raging.state.combatants.get(fighterId);
    if (barbarian === undefined) {
      throw new Error("Expected barbarian combatant.");
    }
    const incapacitated = {
      ...raging.state,
      combatants: new Map(raging.state.combatants).set(
        fighterId,
        testBattleCreatureStateWithConditions(
          barbarian,
          applyCondition(barbarian.standaloneConditions, "incapacitated"),
        ),
      ),
    };
    const ended = requireResolved(
      endTurn({ state: incapacitated, actorId: fighterId }),
    );
    expect(
      ended.state.combatants.get(fighterId)?.activeOngoingFeatureOccurrences
        .size,
    ).toBe(0);
  });

  test("Reckless Attack ongoing feature grants reciprocal Advantage until the actor's next turn", () => {
    const state = startBattleRight({
      battleId: battleId("battle-reckless-ongoing-feature"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 2 }],
          unitFeatures: [recklessAttackFeature()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(
      discoverBattleActCandidates(state).map((act) => act.subject),
    ).not.toEqual(
      expect.arrayContaining([
        {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireRecklessAttackProcedureRef(state),
        },
      ]),
    );

    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, attackSubject);
    const roll = attackRollHoleAfterTarget(state, target, attackSubject);
    expect(roll).toMatchObject({
      ongoingFeatureActivations: [
        expect.objectContaining({
          procedureRef: requireRecklessAttackProcedureRef(state),
          rollMode: "advantage",
        }),
      ],
    });
    const reckless = resolveBattleSubject({
      state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          rollMode: "advantage",
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
      ],
    });
    if (reckless.tag !== "needsHoles") {
      throw new Error("Expected Reckless attack to reach damage roll.");
    }
    expect([
      ...reckless.state.combatants.get(fighterId)!
        .activeOngoingFeatureOccurrences,
    ]).toEqual(
      expect.arrayContaining([
        [
          requireRecklessAttackProcedureRef(state),
          expect.objectContaining({ kind: "turnBoundary" }),
        ],
      ]),
    );
    const damage = findHole(
      battleResolutionHolesForTest(reckless),
      "rolledDice",
    );
    const completedAttack = requireResolved(
      resolveBattleSubject({
        state: reckless.state,
        subject: attackSubject,
        fills: [
          attackTargetFill(
            target,
            attackSubject.actorId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(attackSubject),
          ),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            rollMode: "advantage",
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          damageRollFill(damage, 4),
        ],
      }),
    );

    const goblinTurn = requireResolved(
      endTurn({ state: completedAttack.state, actorId: fighterId }),
    ).state;
    const scimitar = goblinAttackSubject(goblinTurn, "Scimitar");
    const barbarianTarget = attackInitialTargetHole(goblinTurn, scimitar);
    const incomingRoll = attackRollHoleAfterTarget(
      goblinTurn,
      barbarianTarget,
      scimitar,
      fighterId,
    );
    expect(incomingRoll).toMatchObject({ rollMode: "advantage" });

    const barbarianTurn = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;
    expect(
      barbarianTurn.combatants.get(fighterId)?.activeOngoingFeatureOccurrences,
    ).toEqual(new Map());
  });

  test("a Dexterity opening can declare Reckless Attack without gaining Advantage on that roll", () => {
    const state = startBattleRight({
      battleId: battleId("battle-reckless-dexterity-opening"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [
            testSlingUnitRef(),
            supportedBattleUnitRef(
              unitLibrary.requireUnit("barbarian_brutal_strike"),
            ),
            supportedBattleUnitRef(
              unitLibrary.requireUnit("barbarian_extra_attack"),
            ),
          ],
          attack: testSlingAttack(),
          ammunitionStocks: [battleAmmunitionStock("sling_bullet", 1)],
          unarmedStrike: testUnarmedStrikeDamageAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const procedureRef = requireRecklessAttackProcedureRef(state);
    const sling = fighterAttackSubject(state, "Sling");
    expect(sling.attackAbility).toBe("dex");
    const target = attackInitialTargetHole(state, sling);
    const selectedTarget = attackTargetFill(
      target,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(sling),
    );
    const roll = requireHole(
      resolveBattleSubject({ state, subject: sling, fills: [selectedTarget] }),
      "attackRoll",
    );
    if (!("attack" in roll)) {
      throw new Error("Expected weapon attack-roll hole.");
    }
    expect(roll.ongoingFeatureActivations).toEqual([
      { procedureRef, rollMode: "normal" },
    ]);
    expect(roll.rollMode).toBeUndefined();

    const afterOpening = requireResolved(
      resolveBattleSubject({
        state,
        subject: sling,
        fills: [
          selectedTarget,
          attackRollFill(roll, {
            total: 1,
            naturalD20: 1,
            rollMode: "normal",
            activatedOngoingFeatureProcedureRef: procedureRef,
          }),
        ],
      }),
    ).state;
    const unarmed = fighterAttackSubject(afterOpening, "Unarmed Strike");
    expect(unarmed.attackAbility).toBe("str");
    const nextTarget = targetFill(
      attackInitialTargetHole(afterOpening, unarmed),
      goblinId,
    );
    const brutalStrike = requireHole(
      resolveBattleSubject({
        state: afterOpening,
        subject: unarmed,
        fills: [nextTarget],
      }),
      "unitFeatureDecision",
    );
    expect(brutalStrike.label).toBe("Use Brutal Strike");
    const recklessRoll = requireHole(
      resolveBattleSubject({
        state: afterOpening,
        subject: unarmed,
        fills: [nextTarget, unitFeatureDecisionFill(brutalStrike, "decline")],
      }),
      "attackRoll",
    );
    expect(recklessRoll.rollMode).toBe("advantage");

    const fighter = afterOpening.combatants.get(fighterId);
    if (fighter === undefined) throw new Error("Expected the Barbarian.");
    const poisoned = {
      ...afterOpening,
      combatants: new Map(afterOpening.combatants).set(
        fighterId,
        testBattleCreatureStateWithConditions(
          fighter,
          applyCondition(fighter.standaloneConditions, "poisoned"),
        ),
      ),
    };
    const normalRoll = requireHole(
      resolveBattleSubject({
        state: poisoned,
        subject: unarmed,
        fills: [nextTarget],
      }),
      "attackRoll",
    );
    expect(normalRoll.rollMode).toBe("normal");
    const miss = attackRollFill(normalRoll, {
      total: 1,
      naturalD20: 1,
      rollMode: "normal",
    });
    const afterNormalMiss = requireResolved(
      resolveBattleSubject({
        state: poisoned,
        subject: unarmed,
        fills: [nextTarget, miss],
      }),
    ).state;
    expect(afterNormalMiss.currentTurnResources.brutalStrike.kind).toBe(
      "available",
    );
    expect(
      resolveBattleSubject({
        state: poisoned,
        subject: unarmed,
        fills: [nextTarget, unitFeatureDecisionFill(brutalStrike, "use"), miss],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Brutal Strike is only valid for an eligible Reckless Strength attack.",
    });

    const goblinTurn = requireResolved(
      endTurn({ state: afterOpening, actorId: fighterId }),
    ).state;
    const scimitar = goblinAttackSubject(goblinTurn, "Scimitar");
    expect(
      attackRollHoleAfterTarget(
        goblinTurn,
        attackInitialTargetHole(goblinTurn, scimitar),
        scimitar,
        fighterId,
      ),
    ).toMatchObject({ rollMode: "advantage" });
    const nextTurn = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;
    expect(
      nextTurn.combatants.get(fighterId)?.activeOngoingFeatureOccurrences.size,
    ).toBe(0);
  });

  test("Frenzy damage-type selection exposes automatic, choice, and invalid outcomes", () => {
    expect(
      frenzyDamageTypeSelection({
        authoredDamageTypes: ["bludgeoning", "bludgeoning"],
        selectedDamageType: undefined,
      }),
    ).toEqual({ tag: "automatic", damageType: "bludgeoning" });
    expect(
      frenzyDamageTypeSelection({
        authoredDamageTypes: ["bludgeoning"],
        selectedDamageType: "fire",
      }),
    ).toEqual({ tag: "invalid", reason: "selectionForAutomaticType" });
    expect(
      frenzyDamageTypeSelection({
        authoredDamageTypes: ["bludgeoning", "fire", "piercing"],
        selectedDamageType: undefined,
      }),
    ).toEqual({
      tag: "decisionRequired",
      choices: ["bludgeoning", "fire", "piercing"],
    });
    expect(
      frenzyDamageTypeSelection({
        authoredDamageTypes: ["bludgeoning", "fire"],
        selectedDamageType: "fire",
      }),
    ).toEqual({ tag: "selected", damageType: "fire" });
    expect(
      frenzyDamageTypeSelection({
        authoredDamageTypes: ["bludgeoning", "fire"],
        selectedDamageType: "cold",
      }),
    ).toEqual({ tag: "invalid", reason: "outsideOfferedTypes" });
  });

  test("Frenzy applies mandatory Rage Damage dice to the first Reckless Strength hit", () => {
    const frenzyUnit = unitLibrary.requireUnit("barbarian_frenzy");
    const session = startBattleSessionRight({
      battleId: battleId("battle-barbarian-frenzy"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 3 }],
          resources: [rageResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(frenzyUnit, [
              { className: "barbarian", level: classLevel(3) },
            ]),
            recklessAttackFeature(),
          ],
          characterUnitRefs: [supportedBattleUnitRef(frenzyUnit)],
          unarmedStrike: testUnarmedStrikeDamageAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const rageSubject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_rage",
      ),
    };
    const raging = requireResolved(
      resolveBattleSubject({ state, subject: rageSubject, fills: [] }),
    ).state;
    const ragingActor = raging.combatants.get(fighterId);
    if (!isCharacterBattleCreatureState(ragingActor)) {
      throw new Error("Expected the raging fixture to be a character.");
    }
    const projectedWolf = Result.getOrThrow(
      projectAuthoredStatBlock(
        assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_wolf"),
        ),
      ),
    );
    const strengthBasedStatBlockAttack = projectedWolf.runtime.procedures.find(
      (procedure) =>
        procedure.kind === "attack" && procedure.attack.attackAbility === "str",
    );
    if (strengthBasedStatBlockAttack?.kind !== "attack") {
      throw new Error("Expected a supported Strength-based Stat Block attack.");
    }
    const strengthBasedAttack: CreatureNamedAttackRoll = {
      ...strengthBasedStatBlockAttack.attack,
      name: "Synthetic Strength Attack",
    };
    if (!creatureNamedAttackRollIsSupported(strengthBasedAttack)) {
      throw new Error("Expected a supported Strength-based Stat Block attack.");
    }
    const statBlockAttackSubject = goblinAttackSubject(state, "Scimitar");
    if (statBlockAttackSubject.procedureRef === undefined) {
      throw new Error("Expected a Stat Block attack procedure reference.");
    }
    const statBlockProcedureRef = BattleStatBlockProcedureExecutionRef.make(
      statBlockAttackSubject.procedureRef,
    );
    const baseDamageEffect = strengthBasedAttack.onHit.find(
      (effect) => effect.kind === "damage",
    );
    if (baseDamageEffect === undefined) {
      throw new Error("Expected the Strength-based attack to deal damage.");
    }
    const multiDamageStatBlockAttack: CreatureNamedAttackRoll = {
      ...strengthBasedAttack,
      onHit: [
        baseDamageEffect,
        {
          kind: "damage",
          amount: {
            kind: "fixed",
            expr: { dice: 1, dieSize: 4, flat: 0 },
            static: 2,
          },
          damageType: "fire",
        },
      ],
    };
    const duplicateDamageTypeStatBlockAttack: CreatureNamedAttackRoll = {
      ...strengthBasedAttack,
      onHit: [
        baseDamageEffect,
        {
          kind: "damage",
          amount: {
            kind: "fixed",
            expr: { dice: 1, dieSize: 4, flat: 0 },
            static: 2,
          },
          damageType: "piercing",
        },
      ],
    };
    if (!creatureNamedAttackRollIsSupported(multiDamageStatBlockAttack)) {
      throw new Error("Expected a supported multi-damage Stat Block attack.");
    }
    if (
      !creatureNamedAttackRollIsSupported(duplicateDamageTypeStatBlockAttack)
    ) {
      throw new Error(
        "Expected a supported duplicate-damage-type Stat Block attack.",
      );
    }
    const selectedStrengthBasedAttack =
      selectedStatBlockAttackRollOptions(strengthBasedAttack)[0];
    const selectedMultiDamageAttack = selectedStatBlockAttackRollOptions(
      multiDamageStatBlockAttack,
    )[0];
    const selectedDuplicateDamageTypeAttack =
      selectedStatBlockAttackRollOptions(duplicateDamageTypeStatBlockAttack)[0];
    if (
      selectedStrengthBasedAttack === undefined ||
      selectedMultiDamageAttack === undefined ||
      selectedDuplicateDamageTypeAttack === undefined
    ) {
      throw new Error("Expected rolled Stat Block attack projections.");
    }
    expect(
      activeRageDamageBonusForFrenzy(ragingActor, {
        kind: "statBlockAttack",
        procedureRef: statBlockProcedureRef,
        attack: selectedStrengthBasedAttack,
      }),
    ).toMatchObject({ damageBonus: 2 });

    const attackSubject = fighterAttackSubject(state, "Unarmed Strike");
    const target = attackInitialTargetHole(raging, attackSubject);
    const roll = attackRollHoleAfterTarget(raging, target, attackSubject);
    const recklessAttackRollFill = attackRollFill(roll, {
      total: 15,
      naturalD20: 10,
      rollMode: "advantage",
      activatedOngoingFeatureProcedureRef:
        requireRecklessAttackProcedureRef(state),
    });
    if (recklessAttackRollFill.kind !== "attackRoll") {
      throw new Error("Expected an attack roll fill.");
    }
    const afterRecklessRoll = resolveBattleSubject({
      state: raging,
      subject: attackSubject,
      fills: [targetFill(target, goblinId), recklessAttackRollFill],
    });
    if (afterRecklessRoll.tag !== "needsHoles") {
      throw new Error("Expected Frenzy attack to reach damage roll.");
    }
    const damage = findHole(
      battleResolutionHolesForTest(afterRecklessRoll),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      attackDamageRiders: [
        {
          procedureRef: requireCharacterUnitProcedureRefForTest(
            battleRuntimeSessionForTest({ ...session, state: raging }),
            fighterId,
            frenzyUnit.id,
          ),
          optional: false,
          damage: { dice: 2, dieSize: 6, damageType: "bludgeoning" },
        },
      ],
    });
    const singleDamageStatBlockOption = {
      kind: "statBlockAttack",
      procedureRef: statBlockProcedureRef,
      attack: selectedStrengthBasedAttack,
    } as const;
    const mixedDamageStatBlockOption = {
      kind: "statBlockAttack",
      procedureRef: statBlockProcedureRef,
      attack: selectedMultiDamageAttack,
    } as const;
    const mixedDamageTarget = attackTargetHole(
      afterRecklessRoll.state,
      fighterId,
      mixedDamageStatBlockOption,
    );
    const mixedDamageSubject = {
      tag: "action",
      actorId: fighterId,
      action: "attack",
      ...attackExecutionSelectionForOption(mixedDamageStatBlockOption),
    } as const;
    const stopBeforeAttackSpend = () => {
      throw new Error("Frenzy damage-type tests stop before attack spend.");
    };
    const mixedDamageAfterTarget = resolveSelectedAttackProcedure(
      {
        state: afterRecklessRoll.state,
        subject: mixedDamageSubject,
        fills: [targetFill(mixedDamageTarget, goblinId)],
      },
      mixedDamageStatBlockOption,
      stopBeforeAttackSpend,
    );
    if (mixedDamageAfterTarget.tag !== "needsHoles") {
      throw new Error("Expected the mixed Stat Block attack-roll hole.");
    }
    const mixedDamageAttackRoll = findHole(
      battleResolutionHolesForTest(mixedDamageAfterTarget),
      "attackRoll",
    );
    const mixedDamageRecklessAttackRollFill = attackRollFill(
      mixedDamageAttackRoll,
      {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
      },
    );
    expect(
      frenzyDamageTypeDecision({
        state: afterRecklessRoll.state,
        attackerId: fighterId,
        attack: singleDamageStatBlockOption,
        target: "creature",
        grantedBy: "attackAction",
        hitWithAttackRoll: true,
        selectedDamageType: undefined,
      }),
    ).toMatchObject({ tag: "selected", damageType: "piercing" });
    expect(
      frenzyDamageTypeDecision({
        state: afterRecklessRoll.state,
        attackerId: fighterId,
        attack: {
          ...mixedDamageStatBlockOption,
          attack: selectedDuplicateDamageTypeAttack,
        },
        target: "creature",
        grantedBy: "attackAction",
        hitWithAttackRoll: true,
        selectedDamageType: undefined,
      }),
    ).toMatchObject({ tag: "selected", damageType: "piercing" });
    expect(
      frenzyDamageTypeDecision({
        state: afterRecklessRoll.state,
        attackerId: fighterId,
        attack: mixedDamageStatBlockOption,
        target: "creature",
        grantedBy: "attackAction",
        hitWithAttackRoll: true,
        selectedDamageType: undefined,
      }),
    ).toMatchObject({
      tag: "decisionRequired",
      hole: {
        kind: "damageTypeChoice",
        choices: ["piercing", "fire"],
      },
    });
    const resolveMixedDamageAttack = (
      damageType?: "piercing" | "fire" | "cold",
    ) =>
      resolveSelectedAttackProcedure(
        {
          state: afterRecklessRoll.state,
          subject: mixedDamageSubject,
          fills: [
            targetFill(mixedDamageTarget, goblinId),
            mixedDamageRecklessAttackRollFill,
            ...(damageType === undefined
              ? []
              : [
                  {
                    kind: "damageTypeChoice" as const,
                    holeId: FRENZY_DAMAGE_TYPE_HOLE_ID,
                    value: damageType,
                  },
                ]),
          ],
        },
        mixedDamageStatBlockOption,
        stopBeforeAttackSpend,
      );
    const mixedDamageDecision = resolveMixedDamageAttack();
    if (mixedDamageDecision.tag === "invalid") {
      throw new Error(mixedDamageDecision.message);
    }
    expect(mixedDamageDecision).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "damageTypeChoice",
            choices: ["piercing", "fire"],
          },
        ],
      },
    });
    expect(resolveMixedDamageAttack("cold")).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    expect(
      attackFillsForAttackHitReplay([
        targetFill(mixedDamageTarget, goblinId),
        mixedDamageRecklessAttackRollFill,
        {
          kind: "damageTypeChoice",
          holeId: FRENZY_DAMAGE_TYPE_HOLE_ID,
          value: "fire",
        },
      ]),
    ).toContainEqual({
      kind: "damageTypeChoice",
      holeId: FRENZY_DAMAGE_TYPE_HOLE_ID,
      value: "fire",
    });
    expect(
      frenzyDamageTypeDecision({
        state: afterRecklessRoll.state,
        attackerId: fighterId,
        attack: mixedDamageStatBlockOption,
        target: "creature",
        grantedBy: "attackAction",
        hitWithAttackRoll: true,
        selectedDamageType: "cold",
      }),
    ).toMatchObject({ tag: "invalid" });
    for (const damageType of ["piercing", "fire"] as const) {
      const selection = frenzyDamageTypeDecision({
        state: afterRecklessRoll.state,
        attackerId: fighterId,
        attack: mixedDamageStatBlockOption,
        target: "creature",
        grantedBy: "attackAction",
        hitWithAttackRoll: true,
        selectedDamageType: damageType,
      });
      expect(selection).toMatchObject({ tag: "selected", damageType });
      if (selection.tag !== "selected") {
        throw new Error("Expected an admitted mixed-damage Frenzy selection.");
      }
      expect(
        eligibleAttackDamageRiders(
          afterRecklessRoll.state,
          fighterId,
          goblinId,
          mixedDamageStatBlockOption,
          "attackAction",
          recklessAttackRollFill.value,
          [],
          selection,
        ),
      ).toMatchObject([
        {
          optional: false,
          damage: { damageType },
        },
      ]);
      expect(resolveMixedDamageAttack(damageType)).toMatchObject({
        tag: "needsHoles",
        frontier: {
          kind: "holes",
          holes: [
            {
              kind: "rolledDice",
              attackDamageRiders: [
                {
                  optional: false,
                  damage: { damageType },
                },
              ],
            },
          ],
        },
      });
    }
    const damageFill = damageRollFillWithGroups(damage, [[4, 4]]);
    const disposition = attackDamageDispositionHoleAfterFills(
      afterRecklessRoll.state,
      attackSubject,
      [
        targetFill(target, goblinId),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          rollMode: "advantage",
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        damageFill,
      ],
    );

    const hit = requireResolved(
      resolveBattleSubject({
        state: afterRecklessRoll.state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            rollMode: "advantage",
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          damageFill,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        ],
      }),
    );
    expect(
      hit.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([
      {
        attackerId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          battleRuntimeSessionForTest({ ...session, state: raging }),
          fighterId,
          frenzyUnit.id,
        ),
      },
    ]);
  });

  test("Frenzy does not apply when Reckless Attack was used before Rage was active", () => {
    const frenzyUnit = unitLibrary.requireUnit("barbarian_frenzy");
    const extraAttackUnit = unitLibrary.requireUnit("fighter_extra_attack");
    const session = startBattleSessionRight({
      battleId: battleId("battle-barbarian-frenzy-reckless-before-rage"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [
            { className: "barbarian", level: 3 },
            { className: "fighter", level: 5 },
          ],
          resources: [rageResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(frenzyUnit, [
              { className: "barbarian", level: classLevel(3) },
              { className: "fighter", level: classLevel(5) },
            ]),
            recklessAttackFeature(),
          ],
          characterUnitRefs: [
            supportedBattleUnitRef(frenzyUnit),
            supportedBattleUnitRef(extraAttackUnit),
          ],
          unarmedStrike: testUnarmedStrikeDieAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;

    const attackSubject = fighterAttackSubject(state, "Unarmed Strike");
    const firstTarget = attackInitialTargetHole(state, attackSubject);
    const firstRoll = attackRollHoleAfterTarget(
      state,
      firstTarget,
      attackSubject,
    );
    const afterRecklessMiss = requireResolved(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(firstTarget, goblinId),
          attackRollFill(firstRoll, {
            total: 1,
            naturalD20: 1,
            rollMode: "advantage",
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
        ],
      }),
    ).state;
    expect(
      afterRecklessMiss.currentTurnResources
        .recklessAttackWhileRagingUsedThisTurn,
    ).toEqual([]);

    const rageSubject: BattleSubject = {
      tag: "unitFeature",
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_rage",
      ),
    };
    const ragingAfterRecklessMiss = requireResolved(
      resolveBattleSubject({
        state: afterRecklessMiss,
        subject: rageSubject,
        fills: [],
      }),
    ).state;

    const secondTarget = attackInitialTargetHole(
      ragingAfterRecklessMiss,
      attackSubject,
    );
    const secondRoll = attackRollHoleAfterTarget(
      ragingAfterRecklessMiss,
      secondTarget,
      attackSubject,
    );
    const afterSecondHit = resolveBattleSubject({
      state: ragingAfterRecklessMiss,
      subject: attackSubject,
      fills: [
        targetFill(secondTarget, goblinId),
        attackRollFill(secondRoll, {
          total: 15,
          naturalD20: 10,
          rollMode: "advantage",
        }),
      ],
    });
    if (afterSecondHit.tag !== "needsHoles") {
      throw new Error("Expected second Reckless hit to reach damage roll.");
    }
    const damage = findHole(
      battleResolutionHolesForTest(afterSecondHit),
      "rolledDice",
    );
    expect(damage).not.toMatchObject({
      attackDamageRiders: [
        expect.objectContaining({
          procedureRef: requireCharacterUnitProcedureRefForTest(
            battleRuntimeSessionForTest({
              ...session,
              state: ragingAfterRecklessMiss,
            }),
            fighterId,
            frenzyUnit.id,
          ),
        }),
      ],
    });
  });

  test("Brutal Strike is admitted from Surface mechanics as a typed battle support profile", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");

    expect(supportedBattleUnitRef(brutalStrikeUnit).supportProfiles).toEqual([
      expect.objectContaining({
        kind: BRUTAL_STRIKE_SUPPORT_PROFILE,
        brutalStrike: expect.objectContaining({
          trigger: {
            on: "attackHit",
            filter: {
              anyOf: [{ attackAbility: "str", turn: "attackersTurn" }],
            },
          },
          chosenAttackRoll: {
            advantageForgone: true,
            attackMustNotHaveDisadvantage: true,
          },
          damage: { dice: 1, dieSize: 10, damageType: "sameAsAttack" },
        }),
      }),
    ]);
  });

  test(
    "Surface rejects malformed same-family Brutal Strike mechanics",
    () => {
      const unit = unitLibrary.requireUnit("barbarian_brutal_strike");
      if (
        unit.kind !== "class_feature" ||
        unit.mechanics.family !== "brutal_strike"
      ) {
        throw new Error("Expected Brutal Strike mechanics.");
      }
      const mechanics = unit.mechanics;

      expect(() =>
        decodeUnitRecordSync({
          ...unit,
          id: "synthetic_brutal_strike_wrong_push_distance",
          mechanics: {
            ...mechanics,
            options: [
              {
                ...mechanics.options[0],
                forcedMovement: {
                  ...mechanics.options[0].forcedMovement,
                  feet: 10,
                },
              },
              mechanics.options[1],
            ],
          },
        }),
      ).toThrow();
    },
    SURFACE_UNIT_RECORD_SCHEMA_NEGATIVE_TEST_TIMEOUT_MILLISECONDS,
  );

  test.each([
    ["any turn", "synthetic_brutal_strike_any_turn", { attackAbility: "str" }],
    [
      "any ability",
      "synthetic_brutal_strike_any_ability",
      { turn: "your_turn" },
    ],
  ] as const)(
    "Brutal Strike admission rejects a trigger that fires on %s",
    (_label, id, facets) => {
      const unit = unitLibrary.requireUnit("barbarian_brutal_strike");
      if (
        unit.kind !== "class_feature" ||
        unit.mechanics.family !== "brutal_strike"
      ) {
        throw new Error("Expected Brutal Strike mechanics.");
      }
      const widened = decodeUnitRecordSync({
        ...unit,
        id,
        mechanics: {
          ...unit.mechanics,
          trigger: {
            ...unit.mechanics.trigger,
            filter: { anyOf: [facets] },
          },
        },
      });

      expect(battleUnitSupportProfilesForUnit({ unit: widened })).toEqual(
        Result.fail({
          tag: "battleUnitSupportProfileIssue",
          message: `Unsupported battle Brutal Strike Unit hook: ${id}.`,
        }),
      );
    },
  );

  test("Brutal Strike is offered only for an attack its trigger's filter matches", () => {
    const unit = unitLibrary.requireUnit("barbarian_brutal_strike");
    if (
      unit.kind !== "class_feature" ||
      unit.mechanics.family !== "brutal_strike"
    ) {
      throw new Error("Expected Brutal Strike mechanics.");
    }
    const unarmedStrikeOnly = decodeUnitRecordSync({
      ...unit,
      id: "synthetic_brutal_strike_unarmed_strike",
      mechanics: {
        ...unit.mechanics,
        trigger: {
          ...unit.mechanics.trigger,
          filter: {
            anyOf: [
              {
                attackSource: "unarmed_strike",
                attackAbility: "str",
                turn: "your_turn",
              },
            ],
          },
        },
      },
    });
    const session = startBattleSessionRight({
      battleId: battleId("battle-barbarian-brutal-strike-filter"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [supportedBattleUnitRef(unarmedStrikeOnly)],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, attackSubject);

    // The trigger names only Unarmed Strikes, so no Brutal Strike choice
    // comes before the longsword's attack roll.
    requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );
  });

  test("Brutal Strike forgoes Reckless Advantage and adds same-type damage on a Strength hit", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");
    const session = startBattleSessionRight({
      battleId: battleId("battle-barbarian-brutal-strike-damage"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [supportedBattleUnitRef(brutalStrikeUnit)],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;

    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, attackSubject);
    const decision = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(target, goblinId)],
      }),
      "unitFeatureDecision",
    );
    expect(decision).toMatchObject({
      label: "Use Brutal Strike",
      choices: ["use", "decline"],
    });
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
        ],
      }),
      "attackRoll",
    );
    expect(roll).toMatchObject({
      ongoingFeatureActivations: [
        expect.objectContaining({
          procedureRef: requireRecklessAttackProcedureRef(state),
        }),
      ],
    });
    expect(roll).not.toHaveProperty("rollMode");

    const rollFills = [
      targetFill(target, goblinId),
      unitFeatureDecisionFill(decision, "use"),
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        activatedOngoingFeatureProcedureRef:
          requireRecklessAttackProcedureRef(state),
      }),
    ] satisfies readonly BattleFill[];
    const atOrder = resolveBattleSubject({
      state,
      subject: attackSubject,
      fills: rollFills,
    });
    if (atOrder.tag !== "needsHoles")
      throw new Error("Expected the order question.");
    const assertQuestionBinding = (fills: readonly BattleFill[]) => {
      const published = publishBattleSubject({
        session,
        subject: attackSubject,
        fills,
      });
      if (published.tag !== "needsHoles")
        throw new Error("Expected the published question.");
      const envelope = published.envelope;
      const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
        envelope,
      );
      expect(
        Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(
          encoded,
        ),
      ).toEqual(envelope);
      if (encoded.frontier.kind !== "holes")
        throw new Error("Expected ordinary questions.");
      const foreignRef = goblinAttackSubject(state, "Scimitar").procedureRef;
      if (foreignRef === undefined)
        throw new Error("Expected the other combatant's bound procedure.");
      const withUseRef = (ref: typeof foreignRef) => ({
        ...encoded,
        frontier: {
          ...encoded.frontier,
          holes:
            encoded.frontier.kind === "holes"
              ? encoded.frontier.holes.map((hole) =>
                  hole.kind === "triggeredUseDecision"
                    ? { ...hole, useRef: ref }
                    : hole.kind === "simultaneousEffectOrder"
                      ? {
                          ...hole,
                          effects: hole.effects.map((effect) =>
                            effect.kind === "triggeredUse"
                              ? { ...effect, useRef: ref }
                              : effect,
                          ),
                        }
                      : hole,
                )
              : [],
        },
      });
      expect(
        Result.isFailure(
          Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
            withUseRef(foreignRef),
          ),
        ),
      ).toBe(true);
      if (attackSubject.procedureRef === undefined)
        throw new Error("Expected a bound weapon procedure.");
      // Ownership is checked here; admission of an actually offered use is checked by the procedure.
      expect(
        Result.isSuccess(
          Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
            withUseRef(attackSubject.procedureRef),
          ),
        ),
      ).toBe(true);
    };
    assertQuestionBinding(rollFills);
    const order = simultaneousEffectOrderFill(
      requireHole(atOrder, "simultaneousEffectOrder"),
    );
    const afterRoll = resolveBattleSubject({
      state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        order,
      ],
    });
    if (afterRoll.tag !== "needsHoles") {
      throw new Error("Expected Brutal Strike hit to need an effect choice.");
    }
    assertQuestionBinding([...rollFills, order]);
    const effectDecision = findHole(
      battleResolutionHolesForTest(afterRoll),
      "triggeredUseDecision",
    );
    if (attackSubject.procedureRef === undefined)
      throw new Error("Expected the weapon's procedure.");
    const otherUse = {
      ...effectDecision,
      useRef: attackSubject.procedureRef,
      holeId: triggeredUseDecisionHoleId(
        effectDecision.point,
        attackSubject.procedureRef,
      ),
    };
    expect(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          order,
          triggeredUseDecisionFill(otherUse, "decline"),
        ],
      }).tag,
    ).toBe("invalid");
    expect(effectDecision).toMatchObject({
      label: "Brutal Strike",
      choices: ["forceful_blow", "hamstring_blow", "decline"],
    });
    expect(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
          attackRollFill(roll, {
            total: 5,
            naturalD20: 3,
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          triggeredUseDecisionFill(effectDecision, "decline"),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A triggered use decision names a use the attackHit outcome did not offer.",
    });
    expect(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          order,
          triggeredUseDecisionFill(effectDecision, "use"),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A triggered use decision must choose one of the choices its hole offers.",
    });
    const afterEffect = resolveBattleSubject({
      state: afterRoll.state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        order,
        triggeredUseDecisionFill(effectDecision, "decline"),
      ],
    });
    if (afterEffect.tag !== "needsHoles") {
      throw new Error(
        `Expected Brutal Strike hit to need damage; got ${afterEffect.tag}${afterEffect.tag === "invalid" ? `: ${afterEffect.message}` : ""}.`,
      );
    }
    const damage = findHole(
      battleResolutionHolesForTest(afterEffect),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      attackDamageRiders: [
        {
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            brutalStrikeUnit.id,
          ),
          optional: false,
          damage: { dice: 1, dieSize: 10, damageType: "slashing" },
        },
      ],
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: afterEffect.state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          order,
          triggeredUseDecisionFill(effectDecision, "decline"),
          damageRollFillWithGroups(damage, [[1], [1]]),
        ],
      }),
    );
    expect(resolved.shovePushes ?? []).toEqual([]);
    expect(
      resolved.state.combatants
        .get(goblinId)
        ?.activeEffects.some((effect) =>
          isFeatureSpeedModifierForTest(effect, "hamstringBlow"),
        ),
    ).toBe(false);
    expect(resolved.state.currentTurnResources.brutalStrike).toEqual({
      kind: "spent",
    });
  });

  test("Brutal Strike adds bludgeoning damage to a Strength-based Unarmed Strike", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");
    const session = startBattleSessionRight({
      battleId: battleId("battle-barbarian-brutal-strike-unarmed-damage"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [supportedBattleUnitRef(brutalStrikeUnit)],
          attack: null,
          unarmedStrike: testUnarmedStrikeDamageAttack(),
          selectedLoadout: {},
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Unarmed Strike");
    const target = attackInitialTargetHole(state, subject);
    const decision = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(target, goblinId)],
      }),
      "unitFeatureDecision",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
        ],
      }),
      "attackRoll",
    );

    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({
          state: state,
          subject: subject,
          fills: [
            targetFill(target, goblinId),
            unitFeatureDecisionFill(decision, "use"),
            attackRollFill(roll, {
              total: 15,
              naturalD20: 10,
              activatedOngoingFeatureProcedureRef:
                requireRecklessAttackProcedureRef(state),
            }),
          ],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const afterRoll = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        order,
      ],
    });
    if (afterRoll.tag !== "needsHoles") {
      throw new Error("Expected Unarmed Brutal Strike hit to need an effect.");
    }
    const effectDecision = findHole(
      battleResolutionHolesForTest(afterRoll),
      "triggeredUseDecision",
    );
    const afterEffect = resolveBattleSubject({
      state: afterRoll.state,
      subject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        order,
        triggeredUseDecisionFill(effectDecision, "decline"),
      ],
    });
    if (afterEffect.tag !== "needsHoles") {
      throw new Error("Expected Unarmed Brutal Strike hit to need damage.");
    }

    expect(
      findHole(battleResolutionHolesForTest(afterEffect), "rolledDice"),
    ).toMatchObject({
      attackDamageRiders: [
        {
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            brutalStrikeUnit.id,
          ),
          optional: false,
          damage: { dice: 1, dieSize: 10, damageType: "bludgeoning" },
        },
      ],
    });
  });

  test("Brutal Strike can forgo Reckless Advantage after Reckless Attack is already active", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");
    const extraAttackUnit = unitLibrary.requireUnit("barbarian_extra_attack");
    const session = startBattleSessionRight({
      battleId: battleId("battle-barbarian-brutal-strike-active-reckless"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [
            supportedBattleUnitRef(brutalStrikeUnit),
            supportedBattleUnitRef(extraAttackUnit),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;

    const attackSubject = fighterAttackSubject(state);
    const firstTarget = attackInitialTargetHole(state, attackSubject);
    const firstDecision = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(firstTarget, goblinId)],
      }),
      "unitFeatureDecision",
    );
    const firstRoll = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(firstTarget, goblinId),
          unitFeatureDecisionFill(firstDecision, "decline"),
        ],
      }),
      "attackRoll",
    );
    const afterRecklessMiss = requireResolved(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(firstTarget, goblinId),
          unitFeatureDecisionFill(firstDecision, "decline"),
          attackRollFill(firstRoll, {
            total: 1,
            naturalD20: 1,
            rollMode: "advantage",
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
        ],
      }),
    ).state;

    const secondTarget = attackInitialTargetHole(
      afterRecklessMiss,
      attackSubject,
    );
    const secondDecision = requireHole(
      resolveBattleSubject({
        state: afterRecklessMiss,
        subject: attackSubject,
        fills: [targetFill(secondTarget, goblinId)],
      }),
      "unitFeatureDecision",
    );
    const secondRoll = requireHole(
      resolveBattleSubject({
        state: afterRecklessMiss,
        subject: attackSubject,
        fills: [
          targetFill(secondTarget, goblinId),
          unitFeatureDecisionFill(secondDecision, "use"),
        ],
      }),
      "attackRoll",
    );
    expect(secondRoll).not.toHaveProperty("rollMode");
    expect(secondRoll).not.toHaveProperty("ongoingFeatureActivations");
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(secondRoll),
      ),
    ).toMatchObject({ kind: "attackRoll", forfeitsAdvantage: true });
    expect(
      resolveBattleSubject({
        state: afterRecklessMiss,
        subject: attackSubject,
        fills: [
          targetFill(secondTarget, goblinId),
          unitFeatureDecisionFill(secondDecision, "use"),
          attackRollFill(secondRoll, {
            total: 15,
            naturalD20: 10,
            rollMode: "advantage",
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Brutal Strike requires Advantage to forgo and an attack roll matching the remaining circumstances.",
    });

    const tableSession = battleRuntimeSessionWithState(
      session,
      afterRecklessMiss,
    );
    const resolutionId = d20TestResolutionId("brutal-strike-table");
    const selected = [
      targetFill(secondTarget, goblinId),
      unitFeatureDecisionFill(secondDecision, "use"),
    ];
    const tableRoll = resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
      session: tableSession,
      subject: attackSubject,
      fills: selected,
      d20TestResolutionId: resolutionId,
      tableD20TestCircumstanceDecisions: [],
    });
    if (
      tableRoll.tag !== "needsHoles" ||
      tableRoll.envelope.frontier.kind !== "holes"
    ) {
      throw new Error("Expected the Brutal Strike roll frontier.");
    }
    const request = tableRoll.d20TestCircumstanceRequests.find(
      ({ testKind }) => testKind === "attackRoll",
    );
    if (request === undefined) {
      throw new Error("Expected the Brutal Strike Table request.");
    }
    const submitTableRoll = (
      source: TableD20TestCircumstanceSource,
      rollMode: "normal" | "advantage",
    ) =>
      resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        session: tableSession,
        subject: attackSubject,
        fills: [
          ...selected,
          attackRollFill(secondRoll, { total: 15, naturalD20: 10, rollMode }),
        ],
        d20TestResolutionId: resolutionId,
        tableD20TestCircumstanceDecisions: [
          {
            requestRef: request.requestRef,
            testKind: request.testKind,
            source,
          },
        ],
      });
    const rejectedTableRoll = {
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Brutal Strike requires Advantage to forgo and an attack roll matching the remaining circumstances.",
    };
    expect(submitTableRoll("disadvantage", "normal")).toMatchObject(
      rejectedTableRoll,
    );
    expect(submitTableRoll("advantage", "advantage")).toMatchObject(
      rejectedTableRoll,
    );
    const tableAdvantage = {
      requestRef: request.requestRef,
      testKind: request.testKind,
      source: "advantage",
    } satisfies TableD20TestCircumstanceDecision;
    const admitted = Result.getOrThrow(
      admitTableD20TestCircumstanceDecisions({
        requests: tableRoll.d20TestCircumstanceRequests,
        decisions: [tableAdvantage],
      }),
    );
    const playerHoles = battleHolesWithTableD20TestCircumstances({
      holes: tableRoll.envelope.frontier.holes,
      requests: tableRoll.d20TestCircumstanceRequests,
      admitted,
    });
    const playerRoll = findHole(playerHoles, "attackRoll");
    if (playerRoll.rollMode !== "normal") {
      throw new Error("Expected one d20 after forgoing Advantage.");
    }
    const forfeitedTableAdvantage =
      resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        session: tableSession,
        subject: attackSubject,
        fills: [
          ...selected,
          attackRollFill(playerRoll, {
            total: 15,
            naturalD20: 10,
            rollMode: playerRoll.rollMode,
          }),
        ],
        d20TestResolutionId: resolutionId,
        tableD20TestCircumstanceDecisions: [tableAdvantage],
      });
    expect(forfeitedTableAdvantage).toMatchObject({
      tag: "needsHoles",
      envelope: {
        frontier: {
          kind: "holes",
          holes: expect.arrayContaining([
            // Brutal Strike's effect and the damage are ordered first.
            expect.objectContaining({
              kind: "simultaneousEffectOrder",
              effects: [
                expect.objectContaining({ label: "Brutal Strike" }),
                expect.objectContaining({ label: "The attack's damage" }),
              ],
            }),
          ]),
        },
      },
    });

    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({
          state: afterRecklessMiss,
          subject: attackSubject,
          fills: [
            targetFill(secondTarget, goblinId),
            unitFeatureDecisionFill(secondDecision, "use"),
            attackRollFill(secondRoll, { total: 15, naturalD20: 10 }),
          ],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const afterSecondRoll = resolveBattleSubject({
      state: afterRecklessMiss,
      subject: attackSubject,
      fills: [
        targetFill(secondTarget, goblinId),
        unitFeatureDecisionFill(secondDecision, "use"),
        attackRollFill(secondRoll, { total: 15, naturalD20: 10 }),
        order,
      ],
    });
    if (afterSecondRoll.tag !== "needsHoles") {
      throw new Error(
        "Expected active-Reckless Brutal Strike hit to need an effect choice.",
      );
    }
    const effectDecision = findHole(
      battleResolutionHolesForTest(afterSecondRoll),
      "triggeredUseDecision",
    );
    const afterEffect = resolveBattleSubject({
      state: afterSecondRoll.state,
      subject: attackSubject,
      fills: [
        targetFill(secondTarget, goblinId),
        unitFeatureDecisionFill(secondDecision, "use"),
        attackRollFill(secondRoll, { total: 15, naturalD20: 10 }),
        order,
        triggeredUseDecisionFill(effectDecision, "hamstring_blow"),
      ],
    });
    if (afterEffect.tag !== "needsHoles") {
      throw new Error("Expected Hamstring Blow to need damage.");
    }
    const damage = findHole(
      battleResolutionHolesForTest(afterEffect),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      attackDamageRiders: [
        {
          procedureRef: requireCharacterUnitProcedureRefForTest(
            battleRuntimeSessionForTest({
              ...session,
              state: afterRecklessMiss,
            }),
            fighterId,
            brutalStrikeUnit.id,
          ),
          optional: false,
          damage: { dice: 1, dieSize: 10, damageType: "slashing" },
        },
      ],
    });
  });

  test("Brutal Strike chosen on a miss remains spent until the next turn", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");
    const extraAttackUnit = unitLibrary.requireUnit("barbarian_extra_attack");
    const state = startBattleRight({
      battleId: battleId("battle-barbarian-brutal-strike-miss-quota"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [
            supportedBattleUnitRef(brutalStrikeUnit),
            supportedBattleUnitRef(extraAttackUnit),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const attackSubject = fighterAttackSubject(state);
    const firstTarget = attackInitialTargetHole(state, attackSubject);
    const firstDecision = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(firstTarget, goblinId)],
      }),
      "unitFeatureDecision",
    );
    const firstRoll = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(firstTarget, goblinId),
          unitFeatureDecisionFill(firstDecision, "use"),
        ],
      }),
      "attackRoll",
    );
    const afterMiss = requireResolved(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(firstTarget, goblinId),
          unitFeatureDecisionFill(firstDecision, "use"),
          attackRollFill(firstRoll, {
            total: 1,
            naturalD20: 1,
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
        ],
      }),
    ).state;
    expect(afterMiss.currentTurnResources.brutalStrike).toEqual({
      kind: "spent",
    });

    const secondTarget = attackInitialTargetHole(afterMiss, attackSubject);
    const secondDiscovery = resolveBattleSubject({
      state: afterMiss,
      subject: attackSubject,
      fills: [targetFill(secondTarget, goblinId)],
    });
    if (secondDiscovery.tag !== "needsHoles") {
      throw new Error("Expected the second attack to need its attack roll.");
    }
    expect(
      battleResolutionHolesForTest(secondDiscovery).some(
        (hole) =>
          hole.kind === "unitFeatureDecision" &&
          hole.label === "Use Brutal Strike",
      ),
    ).toBe(false);
    expect(
      resolveBattleSubject({
        state: afterMiss,
        subject: attackSubject,
        fills: [
          targetFill(secondTarget, goblinId),
          unitFeatureDecisionFill(firstDecision, "use"),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    expect(
      resetBattleTurnResources(afterMiss.currentTurnResources).brutalStrike,
    ).toEqual({ kind: "available" });
  });

  test("Brutal Strike Forceful Blow pushes, moves, and replays combined Punch and Grab once", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");
    const forcefulSession = startBattleSessionRight({
      battleId: battleId("battle-barbarian-brutal-strike-forceful-blow"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [
            { className: "barbarian", level: 9 },
            { className: "wizard", level: 5 },
          ],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [
            supportedBattleUnitRef(brutalStrikeUnit),
            ...grapplerUnitRefs(),
          ],
          spellcasting: {
            ...wizardSpellcasting({
              preparedSpells: [spellRecord("fly")],
              spellSlots: [{ spellLevel: 3, count: 1 }],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "wizard",
              abilityModifier: 3,
            },
          },
        }),
        characterSeed({ combatantId: wizardId, initiative: 15 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = castFlyAndAdvanceToCasterTurnForTest({
      session: forcefulSession,
      casterId: fighterId,
      targetId: fighterId,
    }).state;
    const attackSubject = fighterAttackSubject(state, "Unarmed Strike");
    const target = attackInitialTargetHole(state, attackSubject);
    const decision = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(target, goblinId)],
      }),
      "unitFeatureDecision",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
        ],
      }),
      "attackRoll",
    );
    const afterRoll = resolveBattleSubject({
      state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
      ],
    });
    if (afterRoll.tag !== "needsHoles") {
      throw new Error("Expected Brutal Strike hit to need an effect choice.");
    }
    expect(afterRoll.state.currentTurnResources.brutalStrike).toEqual({
      kind: "pending",
      subject: attackSubject,
      targetId: goblinId,
    });
    // The turn's creature orders the two uses at the hit first. Each is then
    // decided when its turn comes and runs in full before the next: Punch
    // and Grab's grapple, then Brutal Strike's effect, then the attack's
    // damage, which is one of the things ordered.
    const order = findHole(
      battleResolutionHolesForTest(afterRoll),
      "simultaneousEffectOrder",
    );
    expect(order).toMatchObject({
      actorId: fighterId,
      effects: [
        { label: "Punch and Grab" },
        { label: "Brutal Strike" },
        { label: "The attack's damage" },
      ],
    });
    const orderFill = simultaneousEffectOrderFill(order, [
      "Punch and Grab",
      "Brutal Strike",
      "The attack's damage",
    ]);
    const afterOrder = resolveBattleSubject({
      state: afterRoll.state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        orderFill,
      ],
    });
    if (afterOrder.tag !== "needsHoles") {
      throw new Error("Expected the hit to ask about Punch and Grab.");
    }
    const punchAndGrabDecision = findHole(
      battleResolutionHolesForTest(afterOrder),
      "triggeredUseDecision",
    );
    expect(punchAndGrabDecision).toMatchObject({
      label: "Punch and Grab",
      choices: ["use", "decline"],
    });
    const rollFills = [
      targetFill(target, goblinId),
      unitFeatureDecisionFill(decision, "use"),
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        activatedOngoingFeatureProcedureRef:
          requireRecklessAttackProcedureRef(state),
      }),
      orderFill,
      triggeredUseDecisionFill(punchAndGrabDecision, "use"),
    ] as const;
    const afterPunchAndGrabDecision = resolveBattleSubject({
      state: afterRoll.state,
      subject: attackSubject,
      fills: rollFills,
    });
    if (afterPunchAndGrabDecision.tag !== "needsHoles") {
      throw new Error("Expected Punch and Grab to need its grapple outcome.");
    }
    // Brutal Strike's effect is not asked before Punch and Grab has run.
    expect(
      battleResolutionHolesForTest(afterPunchAndGrabDecision).map(
        (hole) => hole.kind,
      ),
    ).toEqual(["grappleOutcome"]);
    const punchAndGrabOutcome = findHole(
      battleResolutionHolesForTest(afterPunchAndGrabDecision),
      "grappleOutcome",
    );
    const grappleOutcome = grappleOutcomeFill(punchAndGrabOutcome, false);
    const afterGrapple = resolveBattleSubject({
      state: afterPunchAndGrabDecision.state,
      subject: attackSubject,
      fills: [...rollFills, grappleOutcome],
    });
    if (afterGrapple.tag !== "needsHoles") {
      throw new Error("Expected the hit to ask about Brutal Strike's effect.");
    }
    const effectDecision = findHole(
      battleResolutionHolesForTest(afterGrapple),
      "triggeredUseDecision",
    );
    expect(effectDecision).toMatchObject({
      label: "Brutal Strike",
      choices: ["forceful_blow", "hamstring_blow", "decline"],
    });
    const decisionFills = [
      ...rollFills,
      triggeredUseDecisionFill(effectDecision, "forceful_blow"),
    ] as const;
    const afterDecisions = resolveBattleSubject({
      state: afterGrapple.state,
      subject: attackSubject,
      fills: [...decisionFills, grappleOutcome],
    });
    if (afterDecisions.tag !== "needsHoles") {
      throw new Error(
        "Expected Forceful Blow to offer its optional follow-up movement.",
      );
    }
    const movementDecision = findHole(
      battleResolutionHolesForTest(afterDecisions),
      "unitFeatureDecision",
    );
    expect(movementDecision).toMatchObject({
      label: "Use Forceful Blow follow-up movement",
      choices: ["use", "decline"],
    });
    const afterMoveDeclined = resolveBattleSubject({
      state: afterDecisions.state,
      subject: attackSubject,
      fills: [
        ...decisionFills,
        grappleOutcome,
        unitFeatureDecisionFill(movementDecision, "decline"),
      ],
    });
    if (afterMoveDeclined.tag !== "needsHoles") {
      throw new Error("Expected the combined hit to need damage.");
    }
    const damage = findHole(
      battleResolutionHolesForTest(afterMoveDeclined),
      "rolledDice",
    );
    const grappleAndDamage = [
      grappleOutcome,
      damageRollFillWithGroups(damage, [[1]]),
    ] as const;

    // At Speed 0, Forceful Blow asks for no move.
    const zeroSpeedState = {
      ...afterDecisions.state,
      grapples: [
        ...afterDecisions.state.grapples,
        {
          grapplerId: wizardId,
          targetId: fighterId,
          escapeDc: difficultyClass(10),
          reachFeet: movementFeet(5),
          hand: "left" as const,
        },
      ],
    } satisfies BattleState;
    const zeroSpeedResolution = requireResolved(
      resolveBattleSubject({
        state: zeroSpeedState,
        subject: attackSubject,
        fills: [...decisionFills, ...grappleAndDamage],
      }),
    );
    expect(zeroSpeedResolution.shovePushes).toEqual([
      expect.objectContaining({ targetId: goblinId }),
    ]);
    expect(
      zeroSpeedResolution.state.combatants.get(fighterId)?.movementSpentFeet,
    ).toBe(movementFeet(0));

    const declined = requireResolved(
      resolveBattleSubject({
        state: afterDecisions.state,
        subject: attackSubject,
        fills: [
          ...decisionFills,
          unitFeatureDecisionFill(movementDecision, "decline"),
          ...grappleAndDamage,
        ],
      }),
    );
    expect(declined.state.combatants.get(fighterId)?.movementSpentFeet).toBe(
      movementFeet(0),
    );

    const afterMovementAccepted = resolveBattleSubject({
      state: afterDecisions.state,
      subject: attackSubject,
      fills: [
        ...decisionFills,
        grappleOutcome,
        unitFeatureDecisionFill(movementDecision, "use"),
      ],
    });
    if (afterMovementAccepted.tag !== "needsHoles") {
      throw new Error(
        "Expected accepted Forceful Blow movement to need a path.",
      );
    }
    const movement = findHole(
      battleResolutionHolesForTest(afterMovementAccepted),
      "movement",
    );
    expect(movement).toMatchObject({
      actorId: fighterId,
      movementBudgetFeet: movementFeet(30),
      speedKinds: [
        { kind: "walk", movementBudgetFeet: movementFeet(15) },
        { kind: "fly", movementBudgetFeet: movementFeet(30) },
      ],
      brutalStrikeForcefulBlow: {
        kind: "brutalStrikeForcefulBlowStraightTowardTarget",
        targetId: goblinId,
      },
    });
    if (movement.brutalStrikeForcefulBlow === undefined) {
      throw new Error("Expected the Forceful Blow movement contract.");
    }
    const forcefulTargetId = movement.brutalStrikeForcefulBlow.targetId;
    const forcefulMovementFill = (
      distanceFeet: number,
      additionalSpeedSegments: readonly {
        readonly speedKind: "walk" | "fly";
        readonly path: ReturnType<typeof testMovementPath>;
        readonly provokedOpportunityAttacks: readonly [];
      }[] = [],
    ) => {
      const fill = movementFill(movement, {
        distanceFeet,
        provokedOpportunityAttacks: [],
      });
      const {
        fixedCostMovementReplacement: _fixedCostMovementReplacement,
        controlledVerticalSuspensionMovement:
          _controlledVerticalSuspensionMovement,
        compelledApproach: _executeCompelledApproach,
        compelledFlee: _executeCompelledFlee,
        directedMove: _executeDirectedMove,
        carriedCreaturePlacement: _carriedCreaturePlacement,
        brutalStrikeForcefulBlow: _brutalStrikeForcefulBlow,
        ...movementValue
      } = fill.value;
      return {
        ...fill,
        value: {
          ...movementValue,
          additionalSpeedSegments,
          brutalStrikeForcefulBlow: {
            kind: "brutalStrikeForcefulBlowStraightTowardTarget" as const,
            targetId: forcefulTargetId,
          },
        },
      };
    };
    const resolved = requireResolved(
      resolveBattleSubject({
        state: afterMovementAccepted.state,
        subject: attackSubject,
        fills: [
          ...decisionFills,
          unitFeatureDecisionFill(movementDecision, "use"),
          forcefulMovementFill(10),
          ...grappleAndDamage,
        ],
      }),
    );
    expect(
      resolveBattleSubject({
        state: afterMovementAccepted.state,
        subject: attackSubject,
        fills: [
          ...decisionFills,
          unitFeatureDecisionFill(movementDecision, "use"),
          forcefulMovementFill(15),
          ...grappleAndDamage,
        ],
      }).tag,
    ).toBe("resolved");
    expect(
      resolveBattleSubject({
        state: afterMovementAccepted.state,
        subject: attackSubject,
        fills: [
          ...decisionFills,
          unitFeatureDecisionFill(movementDecision, "use"),
          forcefulMovementFill(16),
          ...grappleAndDamage,
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    // Fear is present before this attack starts, so its roll is qualified
    // before its later uses. One route fact covers all Speeds in the move.
    expectRouteKeepsFromFrightenedSource({
      state,
      subject: attackSubject,
      fills: [
        ...decisionFills,
        ...grappleAndDamage,
        unitFeatureDecisionFill(movementDecision, "use"),
        forcefulMovementFill(10, [
          {
            speedKind: "fly",
            path: testMovementPath({ distanceFeet: 10 }),
            provokedOpportunityAttacks: [],
          },
        ]),
      ],
      moverId: fighterId,
      sourceId: goblinId,
    });
    const awayFromGoblin = {
      frightenedSourceApproaches: [{ sourceId: goblinId, movesCloser: false }],
    };
    const repeated = forcefulMovementFill(10, [
      {
        speedKind: "fly",
        path: testMovementPath({ distanceFeet: 10 }),
        provokedOpportunityAttacks: [],
        ...awayFromGoblin,
      },
    ]);
    expect(
      resolveWithFearOutOfSightForTest({
        state: frightenedState(state, fighterId, goblinId),
        subject: attackSubject,
        fills: [
          ...decisionFills,
          ...grappleAndDamage,
          unitFeatureDecisionFill(movementDecision, "use"),
          { ...repeated, value: { ...repeated.value, ...awayFromGoblin } },
        ],
      }),
    ).toMatchObject({ tag: "invalid", message: NEEDS_APPROACH_FACTS });
    const switchedSpeed = requireResolved(
      resolveBattleSubject({
        state: afterMovementAccepted.state,
        subject: attackSubject,
        fills: [
          ...decisionFills,
          unitFeatureDecisionFill(movementDecision, "use"),
          ...grappleAndDamage,
          forcefulMovementFill(10, [
            {
              speedKind: "fly",
              path: testMovementPath({ distanceFeet: 10 }),
              provokedOpportunityAttacks: [],
            },
          ]),
        ],
      }),
    );

    expect(resolved.shovePushes).toEqual([
      {
        targetId: goblinId,
        disposition: expect.objectContaining({
          kind: "pushed",
          distanceFeet: movementFeet(15),
          provokesOpportunityAttacks: false,
        }),
      },
    ]);
    expect(resolved.state.combatants.get(fighterId)?.movementSpentFeet).toBe(
      movementFeet(0),
    );
    expect(resolved.state.combatants.get(goblinId)?.hp).toBe(
      declined.state.combatants.get(goblinId)?.hp,
    );
    expect(resolved.state.grapples).toEqual([]);
    expect(declined.state.grapples).toEqual([]);
    expect(zeroSpeedResolution.state.grapples).toEqual(zeroSpeedState.grapples);
    expect(switchedSpeed.state.combatants.get(goblinId)?.hp).toBe(
      resolved.state.combatants.get(goblinId)?.hp,
    );

    // Ordered the other way, Forceful Blow's push comes first, so Punch and
    // Grab asks how far its target is now before its grapple.
    const brutalStrikeFirst = [
      targetFill(target, goblinId),
      unitFeatureDecisionFill(decision, "use"),
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        activatedOngoingFeatureProcedureRef:
          requireRecklessAttackProcedureRef(state),
      }),
      simultaneousEffectOrderFill(order, [
        "Brutal Strike",
        "Punch and Grab",
        "The attack's damage",
      ]),
      triggeredUseDecisionFill(effectDecision, "forceful_blow"),
      unitFeatureDecisionFill(movementDecision, "decline"),
      triggeredUseDecisionFill(punchAndGrabDecision, "use"),
    ] as const;
    const reach = requireHole(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: brutalStrikeFirst,
      }),
      "targetChoice",
    );
    expect(reach).toMatchObject({
      choices: [goblinId],
      requiresTableSpatialFact: true,
      targetSpatialFactRequest: {
        kind: "attackTargetDistance",
        actorId: fighterId,
        ...attackExecutionSelectionForSubjectForTest(attackSubject),
      },
    });
    const distance = (feet: number) =>
      attackTargetDistanceSpatialFact(
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(attackSubject),
        movementFeet(feet),
      );
    const statedWithinReach = {
      kind: "grappleTargetWithinReach" as const,
      grapplerId: fighterId,
      targetId: goblinId,
    };
    for (const answer of [
      {},
      { spatialFacts: [] },
      { spatialFacts: [statedWithinReach] },
      { spatialFacts: [{ ...distance(15), targetId: wizardId }] },
      { spatialFacts: [{ ...distance(15), actorId: wizardId }] },
      { spatialFacts: [distance(5), distance(15)] },
      { spatialFacts: [statedWithinReach, distance(15)] },
    ]) {
      expect(
        resolveBattleSubject({
          state: afterRoll.state,
          subject: attackSubject,
          fills: [
            ...brutalStrikeFirst,
            {
              kind: "targetChoice",
              holeId: reach.holeId,
              value: goblinId,
              ...answer,
            },
          ],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
    // Pushed out of reach: no grapple, but Punch and Grab is spent.
    const outOfReach = [
      ...brutalStrikeFirst,
      {
        kind: "targetChoice" as const,
        holeId: reach.holeId,
        value: goblinId,
        spatialFacts: [distance(15)],
      },
    ];
    const outOfReachDamage = requireHole(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: outOfReach,
      }),
      "rolledDice",
    );
    const notGrappled = requireResolved(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: [
          ...outOfReach,
          damageRollFillWithGroups(outOfReachDamage, [[1]]),
        ],
      }),
    );
    expect(
      notGrappled.state.grapples.filter((link) => link.targetId === goblinId),
    ).toEqual([]);
    expect(
      notGrappled.state.currentTurnResources.grapplerPunchAndGrabUsedThisTurn,
    ).toEqual([fighterId]);
    // Still within reach: the grapple's save is asked, and the grapple holds.
    const withinReach = [
      ...brutalStrikeFirst,
      {
        kind: "targetChoice" as const,
        holeId: reach.holeId,
        value: goblinId,
        spatialFacts: [distance(5)],
      },
    ];
    const freshGrapple = requireHole(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: withinReach,
      }),
      "grappleOutcome",
    );
    const freshGrappleFill = grappleOutcomeFill(freshGrapple, false);
    const freshDamage = requireHole(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: [...withinReach, freshGrappleFill],
      }),
      "rolledDice",
    );
    const grappledAfterPush = requireResolved(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: [
          ...withinReach,
          freshGrappleFill,
          damageRollFillWithGroups(freshDamage, [[1]]),
        ],
      }),
    );
    expect(grappledAfterPush.state.grapples).toEqual([
      expect.objectContaining({ grapplerId: fighterId, targetId: goblinId }),
    ]);
    // The fresh reach names the creature the attack hit, and the order is
    // given once.
    expect(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: [
          ...brutalStrikeFirst,
          {
            kind: "targetChoice" as const,
            holeId: reach.holeId,
            value: fighterId,
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A use's fresh table facts must name the creature the attack hit.",
    });
    expect(
      resolveBattleSubject({
        state: afterRoll.state,
        subject: attackSubject,
        fills: [
          ...brutalStrikeFirst,
          simultaneousEffectOrderFill(order, [
            "Brutal Strike",
            "Punch and Grab",
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "A simultaneous effect order was filled twice.",
    });
  });

  test("Brutal Strike Hamstring Blow reduces Speed until the Barbarian's next turn", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");
    const session = startBattleSessionRight({
      battleId: battleId("battle-barbarian-brutal-strike-hamstring-blow"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [supportedBattleUnitRef(brutalStrikeUnit)],
        }),
        characterSeed({
          combatantId: wizardId,
          initiative: 15,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [supportedBattleUnitRef(brutalStrikeUnit)],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const targetCombatant = session.state.combatants.get(goblinId);
    if (targetCombatant === undefined) {
      throw new Error("Expected the Hamstring target.");
    }
    const state = battleStateWithAllocatedEffectOccurrencesForTest({
      state: session.state,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: goblinId,
          effect: {
            kind: "speedModifier",
            sourceProcedureRef: requireCharacterUnitProcedureRefForTest(
              session,
              wizardId,
              brutalStrikeUnit.id,
            ),
            sourceCombatantId: wizardId,
            change: { kind: "delta", deltaFeet: movementDeltaFeet(-15) },
            overlap: { kind: "mostRecentOnly", feature: "hamstringBlow" },
            expiresAt: { kind: "startOfSourceTurn" },
          },
        },
      ],
    }).state;
    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, attackSubject);
    const decision = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(target, goblinId)],
      }),
      "unitFeatureDecision",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
        ],
      }),
      "attackRoll",
    );
    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({
          state: state,
          subject: attackSubject,
          fills: [
            targetFill(target, goblinId),
            unitFeatureDecisionFill(decision, "use"),
            attackRollFill(roll, {
              total: 15,
              naturalD20: 10,
              activatedOngoingFeatureProcedureRef:
                requireRecklessAttackProcedureRef(state),
            }),
          ],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const afterRoll = resolveBattleSubject({
      state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        order,
      ],
    });
    if (afterRoll.tag !== "needsHoles") {
      throw new Error("Expected Brutal Strike hit to need an effect choice.");
    }
    const effectDecision = findHole(
      battleResolutionHolesForTest(afterRoll),
      "triggeredUseDecision",
    );
    const afterEffect = resolveBattleSubject({
      state: afterRoll.state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(decision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        order,
        triggeredUseDecisionFill(effectDecision, "hamstring_blow"),
      ],
    });
    if (afterEffect.tag !== "needsHoles") {
      throw new Error("Expected Hamstring Blow hit to need damage.");
    }
    const damage = findHole(
      battleResolutionHolesForTest(afterEffect),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: afterEffect.state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(decision, "use"),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          order,
          triggeredUseDecisionFill(effectDecision, "hamstring_blow"),
          damageRollFillWithGroups(damage, [[1], [1]]),
        ],
      }),
    );

    const hamstrings =
      resolved.state.combatants
        .get(goblinId)
        ?.activeEffects.filter((effect) =>
          isFeatureSpeedModifierForTest(effect, "hamstringBlow"),
        ) ?? [];
    expect(hamstrings).toEqual([
      expect.objectContaining({
        kind: "speedModifier",
        sourceProcedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "barbarian_brutal_strike",
        ),
        sourceCombatantId: fighterId,
        change: { kind: "delta", deltaFeet: movementDeltaFeet(-15) },
        overlap: { kind: "mostRecentOnly", feature: "hamstringBlow" },
        expiresAt: { kind: "startOfSourceTurn" },
      }),
    ]);
    const hamstrungTarget = resolved.state.combatants.get(goblinId);
    if (hamstrungTarget === undefined) {
      throw new Error("Expected the resolved Hamstring target.");
    }
    expect(effectiveWalkSpeed(resolved.state, hamstrungTarget)).toBe(
      movementFeet(15),
    );

    const wizardTurn = requireResolved(
      endTurn({ state: resolved.state, actorId: fighterId }),
    );
    const goblinTurn = requireResolved(
      endTurn({ state: wizardTurn.state, actorId: wizardId }),
    );
    const fighterTurn = requireResolved(
      endTurn({ state: goblinTurn.state, actorId: goblinId }),
    );
    expect(
      fighterTurn.state.combatants
        .get(goblinId)
        ?.activeEffects.some((effect) =>
          isFeatureSpeedModifierForTest(effect, "hamstringBlow"),
        ),
    ).toBe(false);
  });

  test("Reckless Attack cannot be declared before the first attack roll", () => {
    const state = startBattleRight({
      battleId: battleId("battle-reckless-not-predeclared"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 2 }],
          unitFeatures: [recklessAttackFeature()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(
      resolveBattleSubject({
        state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireRecklessAttackProcedureRef(state),
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("Reckless Attack activation preserves straight rolls when modifiers already cancel", () => {
    const state = startBattleRight({
      battleId: battleId("battle-reckless-cancelled-modifiers"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 2 }],
          unitFeatures: [recklessAttackFeature()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const fighter = state.combatants.get(fighterId);
    const goblin = state.combatants.get(goblinId);
    if (fighter === undefined || goblin === undefined) {
      throw new Error("Expected combatants.");
    }
    const contestedState: BattleState = {
      ...state,
      combatants: new Map(state.combatants)
        .set(fighterId, {
          ...fighter,
          hidden: { discoveryDc: difficultyClass(16) },
        })
        .set(goblinId, {
          ...goblin,
          hidden: { discoveryDc: difficultyClass(16) },
        }),
    };
    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(contestedState, attackSubject);
    const roll = attackRollHoleAfterTarget(
      contestedState,
      target,
      attackSubject,
    );
    if (roll.kind !== "attackRoll") {
      throw new Error("Expected attack-roll hole.");
    }
    expect(roll.rollMode).toBe("normal");
    const reckless = resolveBattleSubject({
      state: contestedState,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
      ],
    });
    if (reckless.tag !== "needsHoles") {
      throw new Error("Expected Reckless attack to reach damage roll.");
    }
    const damage = findHole(
      battleResolutionHolesForTest(reckless),
      "rolledDice",
    );
    expect(
      resolveBattleSubject({
        state: reckless.state,
        subject: attackSubject,
        fills: [
          attackTargetFill(
            target,
            attackSubject.actorId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(attackSubject),
          ),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            activatedOngoingFeatureProcedureRef:
              requireRecklessAttackProcedureRef(state),
          }),
          damageRollFill(damage, 4),
        ],
      }),
    ).toMatchObject({ tag: "resolved" });
  });

  test("Brutal Strike does not interpret a player-authored Ready trigger", () => {
    const brutalStrikeUnit = unitLibrary.requireUnit("barbarian_brutal_strike");
    const baseState = startBattleRight({
      battleId: battleId("battle-reckless-reaction-replay"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          unitFeatures: [recklessAttackFeature()],
          characterUnitRefs: [supportedBattleUnitRef(brutalStrikeUnit)],
        }),
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 5 }),
      ],
    });
    const state = {
      ...baseState,
      readiedResponses: new Map([
        [
          wizardId,
          {
            trigger: readyTriggerDescriptionForTest("the attack hits"),
            response: { kind: "movement" as const },
            expiresAt: { kind: "startOfTurn" as const, combatantId: wizardId },
          },
        ],
      ]),
    } satisfies BattleState;
    const attackSubject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, attackSubject);
    const brutalStrikeDecision = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(target, goblinId)],
      }),
      "unitFeatureDecision",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(target, goblinId),
          unitFeatureDecisionFill(brutalStrikeDecision, "use"),
        ],
      }),
      "attackRoll",
    );
    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({
          state: state,
          subject: attackSubject,
          fills: [
            targetFill(target, goblinId),
            unitFeatureDecisionFill(brutalStrikeDecision, "use"),
            attackRollFill(roll, {
              total: 15,
              naturalD20: 10,
              activatedOngoingFeatureProcedureRef:
                requireRecklessAttackProcedureRef(state),
            }),
          ],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const awaitingBrutalStrike = resolveBattleSubject({
      state,
      subject: attackSubject,
      fills: [
        targetFill(target, goblinId),
        unitFeatureDecisionFill(brutalStrikeDecision, "use"),
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          activatedOngoingFeatureProcedureRef:
            requireRecklessAttackProcedureRef(state),
        }),
        order,
      ],
    });
    if (awaitingBrutalStrike.tag !== "needsHoles") {
      throw new Error("Expected the Brutal Strike effect decision.");
    }
    expect(
      battleResolutionHolesForTest(awaitingBrutalStrike).some(
        (hole) => hole.kind === "interruptDecision",
      ),
    ).toBe(false);
    expect(
      findHole(
        battleResolutionHolesForTest(awaitingBrutalStrike),
        "triggeredUseDecision",
      ),
    ).toMatchObject({
      label: "Brutal Strike",
      choices: ["forceful_blow", "hamstring_blow", "decline"],
    });
    expect(awaitingBrutalStrike.state.readiedResponses.get(wizardId)).toEqual(
      state.readiedResponses.get(wizardId),
    );
  });
});

function sorceryIncarnateCost(): NonNullable<
  Parameters<typeof characterSeed>[0]["activationAlternateCosts"]
>[number] {
  return {
    featureUnitId: parseSharedUnitId("sorcerer_innate_sorcery"),
    pointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
    points: resourceCount(2),
  };
}
