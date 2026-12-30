// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { masteredLightAttack } from "./light-weapon-mastery.test-support.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
} from "./battle-runtime-transaction.ts";
import {
  requireSpellDamageReductionHole,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import {
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleAttackOutcomePoint,
} from "./battle-state-execution.ts";
import {
  triggeredUseDecisionHoleId,
  triggeredUseFollowUp,
} from "./battle-reducer/triggered-use-stage.ts";
import { HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID } from "./battle-reducer/domain-constants.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.fighter-tactical-master unit-feature.weapon-mastery-push unit-feature.weapon-mastery-sap unit-feature.weapon-mastery-slow unit-feature.weapon-mastery-topple
import {
  attackBonus,
  classLevel,
  DieRollResult,
  movementDeltaFeet,
  type WeaponGrip,
} from "@dnd/shared/types";
import { Result } from "effect";
import {
  pushedTargetFill,
  admittedWeaponMasteryUnitRef,
  battleObjectId,
  characterBattleFeatureInitForTest,
  battleResolutionHolesForTest,
  startBattleRight,
  startBattleSessionRight,
  requireResolved,
  fighterVsGoblinBattle,
  masterySapUnitRefs,
  masteryToppleUnitRefs,
  masteryCleaveUnitRefs,
  tacticalMasterReplacementUnitRefs,
  testLongswordAttack,
  longswordWeaponMasterySelections,
  greataxeWeaponMasterySelections,
  longbowWeaponMasterySelections,
  quarterstaffWeaponMasterySelections,
  fighterAttackSubject,
  attackExecutionSelectionForSubjectForTest,
  goblinAttackSubject,
  huntersPreyUnitRef,
  attackInitialTargetHole,
  attackRollHoleAfterTarget,
  attackDamageHoleAfterHit,
  resolveLongswordHit,
  resolveLongswordMiss,
  findHole,
  discoverBattleActs,
  rageResource,
  battleProcedureExecutionRefForSpellHoleForTest,
  requireAttackDamageDice,
  requireHole,
  targetFill,
  attackTargetFill,
  attackTargetSpatialFact,
  attackRollFill,
  unitFeatureDecisionFill,
  concentrationSavingThrowFill,
  interruptDecisionFill,
  reactionModifierChoice,
  rolledDiceGroup,
  savingThrowOutcomeFill,
  damageRollFill,
  damageRollFillWithGroups,
  attackDamageDispositionFill,
  battleTablePositionId,
  characterSeed,
  testShortswordAttack,
  testQuarterstaffAttack,
  testGreataxeAttack,
  testRangedCleaveLongbowAttack,
  testRangedCleaveLongbowUnitRef,
  statBlockCreatureInit,
  requireCharacterUnitProcedureRefForTest,
  reactionModifierUnitRef,
  testCharacterD20Statistics,
  uncannyDodgeUnit,
  wizardSpellcasting,
  fighterId,
  goblinId,
  skeletonId,
  wizardId,
  applyWeaponMasterySapOnHit,
  battleAbilityModifier,
  battleId,
  concentrationSavingThrowDc,
  difficultyClass,
  elapsedTimeTicks,
  endTurn,
  hasCondition,
  holeId,
  Hp,
  movementFeet,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  attackTargetDistanceSpatialFact,
  readyDeclarationFillForTest,
  resolveBattleInterrupt,
  resolveBattleSubject,
  supportedBattleUnitRef,
  statBlockRecord,
  triggeredUseDecisionFill,
  simultaneousEffectOrderFill,
  unitLibrary,
  weaponMasteryUseDecisionHoleIdForTest,
  withSimultaneousEffectOrder,
  withHitOrder,
  chosenTargetFactsForTest,
} from "./battle-runtime.test-support.ts";
import { WEAPON_MASTERY_PUSH_SUPPORT_PROFILE } from "./unit-feature-execution-constants.ts";
import { battleAmmunitionStock } from "./index.ts";
import { currentBattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import { secondTargetFact } from "./sanctuary-follow-up-attacks.test-support.ts";
import type {
  BattleState,
  BattleSubject,
  CombatantId,
} from "./battle-runtime.test-support.ts";
import {
  fighterRemarkableAthleteUnitId,
  linkedDefenseResistanceDamageShareUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  followUpAttackWithSameWeapon,
  WEAPON_MASTERY_CLEAVE_DECISION_HOLE,
} from "./battle-reducer/attack-roll.ts";
import { CLEAVE_SECOND_TARGET_FACT_QUESTION } from "./procedure-admission/follow-up-attack.ts";
import { attackActionOptionForSubject } from "./battle-reducer/attack-damage-apply.ts";
import {
  resolveHuntersPreyHordeBreakerContinuation,
  resolveWeaponMasteryCleaveContinuation,
} from "./battle-reducer/attack-main.ts";
import {
  battleUnitRefWithSupportProfiles,
  speciesHalflingLuckUnitId,
} from "./unit-profile-admission.test-support.ts";
import { describe, expect, test } from "vitest";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import {
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
  battleFrontierInterruptDecisionForState,
  admittedWeaponMasterySupportProfile,
} from "./battle-runtime.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

function requireMechanicalCharacterProcedureRef(
  state: BattleState,
  actorId: CombatantId,
  procedure: "weaponMasterySlow" | "weaponMasterySap" | "spellAttackDamage",
) {
  const actor = state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") {
    throw new Error(`Expected character actor ${actorId}.`);
  }
  const binding =
    procedure === "spellAttackDamage"
      ? actor.origin.execution.procedureBindings.find(
          (candidate) =>
            candidate.procedure.kind === "spellInvocation" &&
            typeof candidate.procedure.execution === "object" &&
            candidate.procedure.execution.procedure === procedure,
        )
      : actor.origin.execution.procedureBindings.find(
          (candidate) =>
            candidate.procedure.kind === "unitSupportProfile" &&
            typeof candidate.procedure.execution === "object" &&
            candidate.procedure.execution.kind === procedure,
        );
  if (binding === undefined) {
    throw new Error(`Expected mechanical procedure ${procedure}.`);
  }
  return binding.procedureRef;
}

function selectedDarkOnesBlessingUnit() {
  const unit = unitLibrary.requireUnit("warlock_dark_ones_blessing");
  const admitted = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(admitted)) {
    throw new Error(admitted.failure.message);
  }
  return { unit, unitRef: admitted.success };
}

function withWardingBondTargetAndConcentratingCaster(
  state: BattleState,
  targetId: CombatantId,
  casterId: CombatantId,
): BattleState {
  const target = state.combatants.get(targetId);
  const caster = state.combatants.get(casterId);
  if (target === undefined || caster === undefined) {
    throw new Error("Expected Warding Bond fixture combatants.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants)
      .set(targetId, {
        ...target,
        activeEffects: [
          ...target.activeEffects,
          {
            kind: "linkedDefenseResistanceDamageShare" as const,
            effectRef: battleEffectExecutionRefForTest("mastery-ward"),
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              String(linkedDefenseResistanceDamageShareUnitId),
            ),
            sourceCombatantId: casterId,
            expiresAt: {
              kind: "duration" as const,
              durationTicks: elapsedTimeTicks(600),
            },
          },
        ],
      })
      .set(casterId, {
        ...caster,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String(linkedDefenseResistanceDamageShareUnitId),
          ),
          effectKind: "spellEffect" as const,
        },
      }),
  };
}

function fighterWithMasteredPublishedWeapon(
  weaponId: string,
  grip: WeaponGrip,
) {
  const weapon = unitLibrary.requireUnit(weaponId);
  if (weapon.kind !== "weapon") {
    throw new Error(`Expected weapon Unit ${weaponId}.`);
  }
  const state = startBattleRight({
    battleId: battleId("battle-selected-mastery-weapon"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [admittedWeaponMasteryUnitRef(weapon.masteryUnitId)],
        weaponMasteries: [{ weaponUnitId: weapon.id }],
        selectedLoadout: {
          weapon: {
            itemId: battleObjectId(`main:${weapon.id}`),
            unitId: weapon.id,
            grip,
          },
        },
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const subject = fighterAttackSubject(state, weapon.name);
  return { state, subject };
}

describe("battle runtime: Weapon Mastery", () => {
  test("attack resolution rejects an Unconscious current character at 0 HP", () => {
    const state = startBattleRight({
      battleId: battleId("battle-unconscious-actor-resolve"),
      combatants: [
        characterSeed({ initiative: 20, currentHp: 0 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });

    const result = resolveBattleSubject({
      state,
      subject: fighterAttackSubject(state, "Longsword"),
      fills: [],
    });

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      snapshot: {
        combatants: expect.arrayContaining([
          expect.objectContaining({
            combatantId: fighterId,
            hp: 0,
            zeroHpLifecycle: expect.objectContaining({
              policy: "usesDeathSavingThrows",
              deathSaves: expect.objectContaining({ tag: "dying" }),
            }),
            conditions: expect.arrayContaining([
              "incapacitated",
              "unconscious",
              "prone",
            ]),
          }),
        ]),
      },
    });
  });

  test("attack replay asks for a target before roll or damage", () => {
    const state = fighterVsGoblinBattle();
    const result = resolveBattleSubject({
      state,
      subject: fighterAttackSubject(state, "Longsword"),
      fills: [],
    });

    expect(result).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "targetChoice",
            label: "Attack target",
            choices: [goblinId],
          },
        ],
      },
    });
  });

  test("attack replay asks for an attack roll after target selection", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Longsword") satisfies Extract<
      BattleSubject,
      { readonly tag: "action" }
    >;
    const targetHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "targetChoice",
    );

    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        attackTargetFill(targetHole, subject.actorId, goblinId, {
          ...attackExecutionSelectionForSubjectForTest(subject),
        }),
      ],
    });

    expect(result).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [{ kind: "attackRoll", label: "weapon_longsword attack roll" }],
      },
    });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: targetHole.holeId,
            value: goblinId,
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("attack hit asks for weapon_longsword damage dice before spending the action", () => {
    const state = fighterVsGoblinBattle();
    const targetHole = requireHole(
      resolveBattleSubject({
        state,
        subject: fighterAttackSubject(state, "Longsword"),
        fills: [],
      }),
      "targetChoice",
    );
    const rollHole = requireHole(
      resolveBattleSubject({
        state,
        subject: fighterAttackSubject(state, "Longsword"),
        fills: [targetFill(targetHole, goblinId)],
      }),
      "attackRoll",
    );

    const result = resolveBattleSubject({
      state,
      subject: fighterAttackSubject(state, "Longsword"),
      fills: [
        targetFill(targetHole, goblinId),
        attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
      ],
    });

    expect(result).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "rolledDice",
            label: "weapon_longsword damage (1d8+3-slashing)",
            attack: {
              weapon: { weaponUnitId: "weapon_longsword" },
              ability: "str",
              abilityModifier: 3,
            },
          },
        ],
      },
      snapshot: {
        turn: {
          actionResources: [{ kind: "action", source: "turn" }],
        },
      },
    });
  });

  test.each([
    { weaponId: "weapon_longsword", grip: "one_handed", dieSize: 8 },
    { weaponId: "weapon_war_pick", grip: "one_handed", dieSize: 8 },
    { weaponId: "weapon_war_pick", grip: "two_handed", dieSize: 10 },
  ] as const)(
    "Sap applies on a hit with $weaponId using the $grip grip (d$dieSize)",
    ({ weaponId, grip, dieSize }) => {
      const { state, subject } = fighterWithMasteredPublishedWeapon(
        weaponId,
        grip,
      );
      const targetHole = attackInitialTargetHole(state, subject);
      const rollHole = attackRollHoleAfterTarget(state, targetHole, subject);
      const damageHole = attackDamageHoleAfterHit(
        state,
        targetHole,
        rollHole,
        { total: 15, naturalD20: 10 },
        subject,
      );
      expect(requireAttackDamageDice(damageHole)).toEqual([
        { dice: 1, dieSize },
      ]);

      const hit = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            targetFill(targetHole, goblinId),
            attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
            damageRollFill(damageHole, 1),
          ],
        }),
      );

      expect(hit.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
        expect.objectContaining({
          kind: "nextAttackRollBySelf",
          sourceProcedureRef: expect.any(String),
          sourceCombatantId: fighterId,
          mode: "disadvantage",
          expiresAt: { kind: "startOfTurn", combatantId: fighterId },
        }),
      );

      const goblinTurn = requireResolved(
        endTurn({ state: hit.state, actorId: fighterId }),
      ).state;
      const goblinSubject = goblinAttackSubject(goblinTurn, "Scimitar");
      const goblinTarget = attackInitialTargetHole(goblinTurn, goblinSubject);
      const goblinRoll = attackRollHoleAfterTarget(
        goblinTurn,
        goblinTarget,
        goblinSubject,
        fighterId,
      );

      expect(goblinRoll).toMatchObject({
        kind: "attackRoll",
        rollMode: "disadvantage",
      });

      const missed = requireResolved(
        resolveBattleSubject({
          state: goblinTurn,
          subject: goblinSubject,
          fills: [
            targetFill(goblinTarget, fighterId),
            attackRollFill(goblinRoll, {
              total: 1,
              naturalD20: 1,
              rollMode: "disadvantage",
            }),
          ],
        }),
      );

      expect(
        missed.state.combatants.get(goblinId)?.activeEffects,
      ).not.toContainEqual(
        expect.objectContaining({ sourceProcedureRef: expect.any(String) }),
      );
    },
  );

  test.each([
    { grip: "one_handed", dieSize: 8 },
    { grip: "two_handed", dieSize: 10 },
  ] as const)(
    "the published Battleaxe deals d$dieSize and offers its Topple with a $grip grip",
    ({ grip, dieSize }) => {
      const { state, subject } = fighterWithMasteredPublishedWeapon(
        "weapon_battleaxe",
        grip,
      );
      const targetHole = attackInitialTargetHole(state, subject);
      const target = targetFill(targetHole, goblinId);
      const rollHole = attackRollHoleAfterTarget(state, targetHole, subject);
      const roll = attackRollFill(rollHole, { total: 15, naturalD20: 10 });
      const order = requireHole(
        resolveBattleSubject({ state, subject, fills: [target, roll] }),
        "simultaneousEffectOrder",
      );
      const hitFills = [
        target,
        roll,
        simultaneousEffectOrderFill(order, [
          "Use Topple",
          "The attack's damage",
        ]),
      ];
      const topple = requireHole(
        resolveBattleSubject({ state, subject, fills: hitFills }),
        "triggeredUseDecision",
      );
      expect(topple).toMatchObject({
        label: "Use Topple",
        point: { attackRollHoleId: rollHole.holeId, outcome: "attackHit" },
      });
      const useTopple = triggeredUseDecisionFill(topple, "use");
      const save = requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [...hitFills, useTopple],
        }),
        "savingThrowOutcome",
      );
      expect(save).toMatchObject({
        ability: "con",
        dc: { kind: "fixed", dc: difficultyClass(13) },
        targetIds: [goblinId],
      });
      const failure = savingThrowOutcomeFill(save, [
        { targetId: goblinId, succeeded: false, naturalD20: 5 },
      ]);
      const fills = [...hitFills, useTopple, failure];
      const damage = requireHole(
        resolveBattleSubject({ state, subject, fills }),
        "rolledDice",
      );
      expect(requireAttackDamageDice(damage)).toEqual([{ dice: 1, dieSize }]);
      const resolved = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [...fills, damageRollFill(damage, 1)],
        }),
      );
      expect(resolved.snapshot.combatants).toContainEqual(
        expect.objectContaining({
          combatantId: goblinId,
          conditions: expect.arrayContaining(["prone"]),
        }),
      );
    },
  );

  test.each([
    { grip: "one_handed", dieSize: 8 },
    { grip: "two_handed", dieSize: 10 },
  ] as const)(
    "the published Warhammer deals d$dieSize and offers its Push with a $grip grip",
    ({ grip, dieSize }) => {
      const { state, subject } = fighterWithMasteredPublishedWeapon(
        "weapon_warhammer",
        grip,
      );
      const targetHole = attackInitialTargetHole(state, subject);
      const selection = attackExecutionSelectionForSubjectForTest(subject);
      const disposition = {
        kind: "pushed",
        distanceFeet: movementFeet(10),
        destinationId: battleTablePositionId("warhammer-push-destination"),
        provokesOpportunityAttacks: false,
      } as const;
      const target = attackTargetFill(
        targetHole,
        fighterId,
        goblinId,
        selection,
      );
      const rollHole = requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      );
      const roll = attackRollFill(rollHole, { total: 15, naturalD20: 10 });
      const order = requireHole(
        resolveBattleSubject({ state, subject, fills: [target, roll] }),
        "simultaneousEffectOrder",
      );
      const hitFills = [
        target,
        roll,
        simultaneousEffectOrderFill(order, ["Use Push", "The attack's damage"]),
      ];
      const push = requireHole(
        resolveBattleSubject({ state, subject, fills: hitFills }),
        "triggeredUseDecision",
      );
      expect(push).toMatchObject({
        label: "Use Push",
        point: { attackRollHoleId: rollHole.holeId, outcome: "attackHit" },
      });
      const used = [...hitFills, triggeredUseDecisionFill(push, "use")];
      const pushed = requireHole(
        resolveBattleSubject({ state, subject, fills: used }),
        "targetChoice",
      );
      const fills = [...used, pushedTargetFill(pushed, disposition)];
      const damage = requireHole(
        resolveBattleSubject({ state, subject, fills }),
        "rolledDice",
      );
      expect(requireAttackDamageDice(damage)).toEqual([{ dice: 1, dieSize }]);
      const resolved = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [...fills, damageRollFill(damage, 1)],
        }),
      );
      expect(resolved.shovePushes).toEqual([
        { targetId: goblinId, disposition },
      ]);
    },
  );

  test("Weapon Mastery Sap dispatches by property support profile, not mastery unit identity", () => {
    const hit = resolveLongswordHit(
      fighterVsGoblinBattle({
        characterUnitRefs: [
          {
            unit: unitLibrary.requireUnit("fighter_second_wind"),
            supportProfiles: [
              admittedWeaponMasterySupportProfile("mastery_sap"),
            ],
          },
        ],
        weaponMasteries: longswordWeaponMasterySelections(),
      }),
    );

    expect(hit.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "nextAttackRollBySelf",
        sourceProcedureRef: expect.any(String),
      }),
    );
  });

  test("Weapon Mastery Sap fires only for the attacks its trigger names", () => {
    const sapProfile = admittedWeaponMasterySupportProfile("mastery_sap");
    if (!("trigger" in sapProfile)) throw new Error("Expected Sap's trigger.");
    const rangedOnlySap = {
      ...sapProfile,
      trigger: {
        ...sapProfile.trigger,
        filter: {
          anyOf: [
            {
              attackSource: "weapon",
              attackRange: "ranged",
              target: "creature",
            },
          ],
        },
      },
    } as const;
    const hit = resolveLongswordHit(
      fighterVsGoblinBattle({
        characterUnitRefs: [
          {
            unit: unitLibrary.requireUnit("mastery_sap"),
            supportProfiles: [rangedOnlySap],
          },
        ],
        weaponMasteries: longswordWeaponMasterySelections(),
      }),
    );

    expect(
      hit.state.combatants.get(goblinId)?.activeEffects,
    ).not.toContainEqual(
      expect.objectContaining({ kind: "nextAttackRollBySelf" }),
    );
  });

  test("Weapon Mastery Sap expires at the start of the attacker's next turn without a target attack", () => {
    const hit = resolveLongswordHit(
      fighterVsGoblinBattle({
        characterUnitRefs: masterySapUnitRefs(),
        weaponMasteries: longswordWeaponMasterySelections(),
      }),
    );

    expect(hit.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "nextAttackRollBySelf",
        sourceProcedureRef: expect.any(String),
      }),
    );

    const goblinTurn = requireResolved(
      endTurn({ state: hit.state, actorId: fighterId }),
    ).state;
    const fighterNextTurn = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;

    expect(
      fighterNextTurn.combatants.get(goblinId)?.activeEffects,
    ).not.toContainEqual(
      expect.objectContaining({ sourceProcedureRef: expect.any(String) }),
    );
  });

  test("Weapon Mastery Sap is gated by hit, selected mastery ownership, and Sap weapon property", () => {
    const hitWithoutSelectionState = fighterVsGoblinBattle({
      characterUnitRefs: masterySapUnitRefs(),
    });
    const subject = fighterAttackSubject(hitWithoutSelectionState);
    const hitWithoutSelection = resolveLongswordHit(
      hitWithoutSelectionState,
      subject,
    );
    const missedWithSelection = resolveLongswordMiss(
      fighterVsGoblinBattle({
        characterUnitRefs: masterySapUnitRefs(),
        weaponMasteries: longswordWeaponMasterySelections(),
      }),
      subject,
    );
    const hitWithSelectionButNoSapSupport = resolveLongswordHit(
      fighterVsGoblinBattle({
        weaponMasteries: longswordWeaponMasterySelections(),
      }),
      subject,
    );
    const selectedNonSapWeaponState = fighterVsGoblinBattle({
      characterUnitRefs: masterySapUnitRefs(),
      weaponMasteries: [
        {
          weaponUnitId: parseSharedUnitId("weapon_shortsword"),
        },
      ],
    });
    const selectedNonSapWeapon = applyWeaponMasterySapOnHit({
      state: selectedNonSapWeaponState,
      attacker: requireCombatant(selectedNonSapWeaponState, fighterId),
      target: requireCombatant(selectedNonSapWeaponState, goblinId),
      attack: testShortswordAttack(),
      grantedBy: "attackAction",
    });

    for (const result of [
      hitWithoutSelection,
      missedWithSelection,
      hitWithSelectionButNoSapSupport,
    ]) {
      expect(result.state.combatants.get(goblinId)?.activeEffects).toEqual([]);
    }
    expect(
      selectedNonSapWeapon.combatants.get(goblinId)?.activeEffects,
    ).toEqual([]);
  });

  test("Fighter Tactical Master is offered only for an attack its trigger's filter matches", () => {
    const tacticalMaster = unitLibrary.requireUnit("fighter_tactical_master");
    if (
      tacticalMaster.kind !== "class_feature" ||
      tacticalMaster.mechanics.family !== "weapon_mastery_property_replacement"
    ) {
      throw new Error("Expected Tactical Master mechanics.");
    }
    const dexterityOnly = decodeUnitRecordSync({
      ...tacticalMaster,
      id: "synthetic_tactical_master_dexterity",
      mechanics: {
        ...tacticalMaster.mechanics,
        trigger: {
          ...tacticalMaster.mechanics.trigger,
          filter: {
            anyOf: [
              {
                attackSource: "weapon",
                weaponMastery: "usable",
                attackAbility: "dex",
              },
            ],
          },
        },
      },
    });
    const state = fighterVsGoblinBattle({
      characterUnitRefs: tacticalMasterReplacementUnitRefs().map((unitRef) =>
        "unit" in unitRef && unitRef.unit.id === tacticalMaster.id
          ? supportedBattleUnitRef(dexterityOnly)
          : unitRef,
      ),
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const subject = fighterAttackSubject(state);
    const targetHole = attackInitialTargetHole(state, subject);

    // The Strength longsword attack isn't Dexterity-based, so no replacement
    // choice comes before its attack roll.
    requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(targetHole, goblinId)],
      }),
      "attackRoll",
    );
  });

  test("Fighter Tactical Master is not offered for a weapon whose mastery property it can't use", () => {
    const state = fighterVsGoblinBattle({
      characterUnitRefs: tacticalMasterReplacementUnitRefs(),
    });
    const subject = fighterAttackSubject(state);
    const targetHole = attackInitialTargetHole(state, subject);

    // No Weapon Mastery is selected for the longsword, so no replacement
    // choice comes before its attack roll.
    requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(targetHole, goblinId)],
      }),
      "attackRoll",
    );
  });

  test("Fighter Tactical Master can replace Longsword Sap with Push for one attack", () => {
    const state = fighterVsGoblinBattle({
      characterUnitRefs: tacticalMasterReplacementUnitRefs(),
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const subject = fighterAttackSubject(state);
    const targetHole = attackInitialTargetHole(state, subject);
    const pushDisposition = {
      kind: "pushed" as const,
      distanceFeet: movementFeet(10),
      destinationId: battleTablePositionId("tactical-master-push-destination"),
      provokesOpportunityAttacks: false as const,
    };
    const target = attackTargetFill(targetHole, subject.actorId, goblinId);
    const replacementHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "unitFeatureDecision",
    );

    expect(replacementHole).toMatchObject({
      label: "Tactical Master mastery replacement",
      choices: ["push", "sap", "slow", "decline"],
    });

    const replacement = unitFeatureDecisionFill(replacementHole, "push");
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, replacement] }),
      "attackRoll",
    );
    const roll = attackRollFill(rollHole, { total: 15, naturalD20: 10 });
    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({
          state: state,
          subject: subject,
          fills: [target, replacement, roll],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const pushDecision = requireHole(
      resolveBattleSubject(
        withHitOrder({
          state,
          subject,
          fills: [target, replacement, roll, order],
        }),
      ),
      "triggeredUseDecision",
    );
    expect(pushDecision).toMatchObject({
      label: "Use Push",
      actorId: fighterId,
      point: { attackRollHoleId: rollHole.holeId, outcome: "attackHit" },
      choices: ["use", "decline"],
    });
    const usePush = triggeredUseDecisionFill(pushDecision, "use");
    const pushed = pushedTargetFill(
      requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [target, replacement, roll, order, usePush],
        }),
        "targetChoice",
      ),
      pushDisposition,
    );
    const damageHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [target, replacement, roll, order, usePush, pushed],
      }),
      "rolledDice",
    );
    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          roll,
          order,
          usePush,
          pushed,
          damageRollFill(damageHole, 1),
        ],
      }),
    );
    const declined = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          roll,
          order,
          triggeredUseDecisionFill(pushDecision, "decline"),
          damageRollFill(damageHole, 1),
        ],
      }),
    );
    expect(declined.shovePushes).toBeUndefined();

    expect(hit.shovePushes).toEqual([
      { targetId: goblinId, disposition: pushDisposition },
    ]);
    expect(
      hit.state.combatants.get(goblinId)?.activeEffects,
    ).not.toContainEqual(
      expect.objectContaining({ sourceProcedureRef: expect.any(String) }),
    );
  });

  test("Push asks where its target ends only after Remarkable Athlete's move ordered before it", () => {
    const remarkableAthlete = unitLibrary.requireUnit(
      fighterRemarkableAthleteUnitId,
    );
    const state = startBattleRight({
      battleId: battleId("battle-push-after-remarkable-athlete"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "fighter", level: 3 }],
          characterUnitRefs: [
            ...tacticalMasterReplacementUnitRefs(),
            supportedBattleUnitRef(remarkableAthlete),
          ],
          unitFeatures: [
            characterBattleFeatureInitForTest(remarkableAthlete, [
              { className: "fighter", level: classLevel(3) },
            ]),
          ],
          weaponMasteries: longswordWeaponMasterySelections(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(state);
    const targetHole = attackInitialTargetHole(state, subject);
    const target = attackTargetFill(targetHole, subject.actorId, goblinId);
    const replacement = unitFeatureDecisionFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "unitFeatureDecision",
      ),
      "push",
    );
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, replacement] }),
      "attackRoll",
    );
    const roll = attackRollFill(rollHole, { total: 25, naturalD20: 20 });
    const order = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [target, replacement, roll],
      }),
      "simultaneousEffectOrder",
    );
    const athleteFirst = [
      target,
      replacement,
      roll,
      simultaneousEffectOrderFill(order, [
        "Remarkable Athlete",
        "Use Push",
        "The attack's damage",
      ]),
    ];
    const athleteDecision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state, subject, fills: athleteFirst }),
      ),
      "triggeredUseDecision",
    );
    const throughAthleteDecision = [
      ...athleteFirst,
      triggeredUseDecisionFill(athleteDecision, "use"),
    ];
    const movement = requireHole(
      resolveBattleSubject({ state, subject, fills: throughAthleteDecision }),
      "movement",
    );
    const throughMove = [
      ...throughAthleteDecision,
      movementFill(movement, {
        distanceFeet: 10,
        provokedOpportunityAttacks: [],
      }),
    ];
    const pushDecision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state, subject, fills: throughMove }),
      ),
      "triggeredUseDecision",
    );
    expect(pushDecision).toMatchObject({ label: "Use Push" });
    const throughPushDecision = [
      ...throughMove,
      triggeredUseDecisionFill(pushDecision, "use"),
    ];
    const asked = requireHole(
      resolveBattleSubject({ state, subject, fills: throughPushDecision }),
      "targetChoice",
    );
    expect(asked).toMatchObject({
      choices: [goblinId],
      requiresTableSpatialFact: true,
      pushRequest: {
        pusherId: subject.actorId,
        targetId: goblinId,
        upToFeet: 10,
      },
    });
    const pushDisposition = {
      kind: "pushed" as const,
      distanceFeet: movementFeet(10),
      destinationId: battleTablePositionId("push-destination-after-the-move"),
      provokesOpportunityAttacks: false as const,
    };
    const withPush = [
      ...throughPushDecision,
      pushedTargetFill(asked, pushDisposition),
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject, fills: withPush }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...withPush, damageRollFillWithGroups(damage, [[1, 1]])],
      }),
    );
    expect(resolved.shovePushes).toEqual([
      { targetId: goblinId, disposition: pushDisposition },
    ]);
    // Without a push fact the table hasn't said where the target ends.
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...throughPushDecision,
          {
            kind: "targetChoice" as const,
            holeId: asked.holeId,
            value: goblinId,
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Push takes one attackForcedMovement fact for its user and the creature hit.",
    });
  });

  test("Push is not offered against a creature larger than Large", () => {
    const goblin = statBlockRecord();
    const state = fighterVsGoblinBattle({
      characterUnitRefs: tacticalMasterReplacementUnitRefs(),
      weaponMasteries: longswordWeaponMasterySelections(),
      targetStatBlock: {
        ...goblin,
        statBlock: { ...goblin.statBlock, size: "huge" as const },
      },
    });
    const subject = fighterAttackSubject(state);
    const targetHole = attackInitialTargetHole(state, subject);
    const target = attackTargetFill(
      targetHole,
      subject.actorId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    );
    const replacement = unitFeatureDecisionFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "unitFeatureDecision",
      ),
      "push",
    );
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, replacement] }),
      "attackRoll",
    );
    const roll = attackRollFill(rollHole, { total: 15, naturalD20: 10 });
    const point = {
      attackRollHoleId: rollHole.holeId,
      outcome: "attackHit",
    } as const;

    requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [target, replacement, roll],
      }),
      "rolledDice",
    );
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          roll,
          {
            kind: "triggeredUseDecision",
            holeId: weaponMasteryUseDecisionHoleIdForTest(
              state,
              fighterId,
              WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
              point,
            ),
            value: "use",
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A triggered use decision names a use the attackHit outcome did not offer.",
    });
  });

  test("Fighter Tactical Master can replace Longsword Sap with Slow after damage", () => {
    const state = fighterVsGoblinBattle({
      characterUnitRefs: tacticalMasterReplacementUnitRefs(),
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const subject = fighterAttackSubject(state);
    const targetHole = attackInitialTargetHole(state, subject);
    const target = attackTargetFill(
      targetHole,
      subject.actorId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    );
    const replacementHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "unitFeatureDecision",
    );
    const replacement = unitFeatureDecisionFill(replacementHole, "slow");
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, replacement] }),
      "attackRoll",
    );
    const roll = attackRollFill(rollHole, { total: 15, naturalD20: 10 });
    const damageHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [target, replacement, roll],
      }),
      "rolledDice",
    );
    const damage = damageRollFill(damageHole, 1);
    const askedForSlow = resolveBattleSubject({
      state,
      subject,
      fills: [target, replacement, roll, damage],
    });
    const slowDecision = requireHole(askedForSlow, "triggeredUseDecision");
    // The question keeps the state before the damage, so the replay after the
    // decision deals the damage once.
    if (askedForSlow.tag !== "needsHoles") {
      throw new Error("Expected the Slow decision.");
    }
    expect(askedForSlow.state.combatants.get(goblinId)?.hp).toBe(
      state.combatants.get(goblinId)?.hp,
    );
    expect(slowDecision).toMatchObject({
      label: "Use Slow",
      point: {
        attackRollHoleId: rollHole.holeId,
        outcome: "attackDamageDealt",
      },
    });
    const declined = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          roll,
          damage,
          triggeredUseDecisionFill(slowDecision, "decline"),
        ],
      }),
    );
    expect(
      declined.state.combatants.get(goblinId)?.activeEffects,
    ).not.toContainEqual(expect.objectContaining({ kind: "speedModifier" }));
    // Slow offers use and decline, not an Open Hand Technique effect.
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          roll,
          damage,
          triggeredUseDecisionFill(slowDecision, "pushAwayOnFailedSave"),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A triggered use decision must choose one of the choices its hole offers.",
    });
    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          roll,
          damage,
          triggeredUseDecisionFill(slowDecision, "use"),
        ],
      }),
    );
    const slowProcedureRef = requireMechanicalCharacterProcedureRef(
      state,
      fighterId,
      "weaponMasterySlow",
    );
    const sapProcedureRef = requireMechanicalCharacterProcedureRef(
      state,
      fighterId,
      "weaponMasterySap",
    );

    expect(hit.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "speedModifier",
        sourceProcedureRef: slowProcedureRef,
        sourceCombatantId: fighterId,
        change: { kind: "delta", deltaFeet: movementDeltaFeet(-10) },
        overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
        expiresAt: { kind: "startOfTurn", combatantId: fighterId },
      }),
    );
    expect(
      hit.state.combatants.get(goblinId)?.activeEffects,
    ).not.toContainEqual(
      expect.objectContaining({ sourceProcedureRef: sapProcedureRef }),
    );
  });

  test("Fighter Tactical Master decline preserves the attack's original mastery", () => {
    const state = fighterVsGoblinBattle({
      characterUnitRefs: tacticalMasterReplacementUnitRefs(),
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const subject = fighterAttackSubject(state);
    const targetHole = attackInitialTargetHole(state, subject);
    const target = attackTargetFill(
      targetHole,
      subject.actorId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    );
    const replacementHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "unitFeatureDecision",
    );
    const replacement = unitFeatureDecisionFill(replacementHole, "decline");
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, replacement] }),
      "attackRoll",
    );
    const damageHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          replacement,
          attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
          damageRollFill(damageHole, 1),
        ],
      }),
    );

    expect(hit.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "nextAttackRollBySelf",
        sourceProcedureRef: expect.any(String),
      }),
    );
  });

  test("Weapon Mastery Topple offers a decision, then a Constitution save, on a selected Topple weapon hit", () => {
    const state = fighterVsGoblinBattle({
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    });
    const subject = fighterAttackSubject(state, "Quarterstaff");
    const targetHole = attackInitialTargetHole(state, subject);
    const rollHole = attackRollHoleAfterTarget(state, targetHole, subject);
    const hitRolledFills = [
      targetFill(targetHole, goblinId),
      attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: state,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );

    const decision = requireHole(
      resolveBattleSubject(withHitOrder({ state, subject, fills: hitFills })),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Use Topple",
      actorId: fighterId,
      point: { attackRollHoleId: rollHole.holeId, outcome: "attackHit" },
      choices: ["use", "decline"],
    });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [...hitFills, triggeredUseDecisionFill(decision, "use")],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "savingThrowOutcome",
            label: "Topple Constitution saving throw",
            ability: "con",
            dc: { kind: "fixed", dc: difficultyClass(13) },
            targetIds: [goblinId],
            targetRollModes: [],
          },
        ],
      },
    });
  });

  test("Weapon Mastery Topple applies Prone on a failed save, and nothing on a success or a declined use", () => {
    const state = fighterVsGoblinBattle({
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    });
    const subject = fighterAttackSubject(state, "Quarterstaff");
    const targetHole = attackInitialTargetHole(state, subject);
    const rollHole = attackRollHoleAfterTarget(state, targetHole, subject);
    const hitRolledFills = [
      targetFill(targetHole, goblinId),
      attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: state,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );
    const decision = requireHole(
      resolveBattleSubject(withHitOrder({ state, subject, fills: hitFills })),
      "triggeredUseDecision",
    );
    const useTopple = triggeredUseDecisionFill(decision, "use");
    const saveHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [...hitFills, useTopple] }),
      "savingThrowOutcome",
    );
    const failedSaveFill = savingThrowOutcomeFill(saveHole, [
      { targetId: goblinId, succeeded: false, withoutRoll: true as const },
    ]);

    const failedSave = resolveBattleSubject({
      state,
      subject,
      fills: [...hitFills, useTopple, failedSaveFill],
    });
    const failedDamageHole = requireHole(failedSave, "rolledDice");
    expect(failedSave).toMatchObject({
      tag: "needsHoles",
      snapshot: {
        combatants: expect.arrayContaining([
          expect.objectContaining({
            combatantId: goblinId,
            conditions: expect.arrayContaining(["prone"]),
          }),
        ]),
      },
    });
    const resolvedFailure = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...hitFills,
          useTopple,
          failedSaveFill,
          damageRollFill(failedDamageHole, 1),
        ],
      }),
    );
    const resolvedFailureTarget =
      resolvedFailure.state.combatants.get(goblinId);
    if (resolvedFailureTarget === undefined) {
      throw new Error("Expected Goblin after Topple resolution.");
    }
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, resolvedFailureTarget),
        "prone",
      ),
    ).toBe(true);

    for (const toppleFills of [
      [
        useTopple,
        savingThrowOutcomeFill(saveHole, [
          { targetId: goblinId, succeeded: true, withoutRoll: true as const },
        ]),
      ],
      [triggeredUseDecisionFill(decision, "decline")],
    ]) {
      const noOp = resolveBattleSubject({
        state,
        subject,
        fills: [...hitFills, ...toppleFills],
      });
      expect(noOp).toMatchObject({
        tag: "needsHoles",
        snapshot: {
          combatants: expect.arrayContaining([
            expect.objectContaining({
              combatantId: goblinId,
              conditions: expect.not.arrayContaining(["prone"]),
            }),
          ]),
        },
      });
      requireHole(noOp, "rolledDice");
    }

    // A chosen Topple forces the save: an empty outcome is not a decline.
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [...hitFills, useTopple, savingThrowOutcomeFill(saveHole, [])],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Weapon Mastery Topple save must have one outcome, for the attacked creature.",
    });
    // A declined Topple asks for no save.
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...hitFills,
          triggeredUseDecisionFill(decision, "decline"),
          failedSaveFill,
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A fill names a triggered use step the attackHit outcome did not ask for.",
    });
  });

  test("A triggered use fill is invalid unless an Outcome Point of the attack asked for it", () => {
    const state = fighterVsGoblinBattle({
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    });
    const subject = fighterAttackSubject(state, "Quarterstaff");
    const targetHole = attackInitialTargetHole(state, subject);
    const rollHole = attackRollHoleAfterTarget(state, targetHole, subject);
    const target = targetFill(targetHole, goblinId);
    const hit = attackRollFill(rollHole, { total: 15, naturalD20: 10 });
    const miss = attackRollFill(rollHole, { total: 5, naturalD20: 4 });
    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target, hit] }),
        "simultaneousEffectOrder",
      ),
    );
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: [target, hit, order] }),
      "triggeredUseDecision",
    );
    if (decision.kind !== "triggeredUseDecision") {
      throw new Error("Expected the Topple decision.");
    }
    const useTopple = triggeredUseDecisionFill(decision, "use");
    const saveHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [target, hit, order, useTopple],
      }),
      "savingThrowOutcome",
    );
    const failedSave = savingThrowOutcomeFill(saveHole, [
      { targetId: goblinId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [target, hit, order, useTopple, failedSave],
      }),
      "rolledDice",
    );
    const hitFills = [
      target,
      hit,
      order,
      useTopple,
      failedSave,
      damageRollFill(damageHole, 1),
    ];
    requireResolved(resolveBattleSubject({ state, subject, fills: hitFills }));
    const toppleSaveAt = (point: BattleAttackOutcomePoint) => ({
      ...failedSave,
      holeId: triggeredUseFollowUp(
        point,
        decision.useRef,
        "save",
        "savingThrowOutcome",
      ).holeId,
    });
    const useToppleAt = (point: BattleAttackOutcomePoint) => ({
      ...useTopple,
      holeId: triggeredUseDecisionHoleId(point, decision.useRef),
    });
    const outsideTheAttack =
      "A triggered use fill names an Outcome Point the attack does not have.";

    for (const [fills, message] of [
      // No point of the attack has this hole.
      [
        [...hitFills, { ...useTopple, holeId: holeId("not-a-triggered-use") }],
        outsideTheAttack,
      ],
      [
        [
          ...hitFills,
          useToppleAt({
            attackRollHoleId: holeId("battle:attack:other-roll"),
            outcome: "attackHit",
          }),
        ],
        outsideTheAttack,
      ],
      // No Horde Breaker attack is made, so its hit never comes.
      [
        [
          ...hitFills,
          useToppleAt({
            attackRollHoleId: HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
            outcome: "attackHit",
          }),
        ],
        "A triggered use fill names the Horde Breaker attack, which was not made.",
      ],
      // The damage-dealt point asked for no save.
      [
        [
          ...hitFills,
          toppleSaveAt({
            attackRollHoleId: rollHole.holeId,
            outcome: "attackDamageDealt",
          }),
        ],
        "A fill names a triggered use step the attackDamageDealt outcome did not ask for.",
      ],
      // A miss reaches neither the hit point nor the damage-dealt point.
      [
        [
          target,
          miss,
          toppleSaveAt({
            attackRollHoleId: rollHole.holeId,
            outcome: "attackMissed",
          }),
        ],
        "A fill names a triggered use step the attackMissed outcome did not ask for.",
      ],
      [
        [
          target,
          miss,
          toppleSaveAt({
            attackRollHoleId: rollHole.holeId,
            outcome: "attackDamageDealt",
          }),
        ],
        "A fill names a triggered use step the attackDamageDealt outcome did not ask for.",
      ],
      [
        [target, miss, useTopple, failedSave],
        "A triggered use decision names a use the attackHit outcome did not offer.",
      ],
    ] as const) {
      expect(resolveBattleSubject({ state, subject, fills })).toMatchObject({
        tag: "invalid",
        message,
      });
    }
  });

  test("Weapon Mastery Topple is gated by hit, selected mastery ownership, Topple weapon property, and support profile", () => {
    const eligibleState = fighterVsGoblinBattle({
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    });
    const subject = fighterAttackSubject(eligibleState, "Quarterstaff");
    const targetHole = attackInitialTargetHole(eligibleState, subject);
    const rollHole = attackRollHoleAfterTarget(
      eligibleState,
      targetHole,
      subject,
    );
    const hitRolledFills = [
      targetFill(targetHole, goblinId),
      attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: eligibleState,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state: eligibleState, subject, fills: hitFills }),
      ),
      "triggeredUseDecision",
    );
    const useTopple = triggeredUseDecisionFill(decision, "use");
    const saveHole = requireHole(
      resolveBattleSubject({
        state: eligibleState,
        subject,
        fills: [...hitFills, useTopple],
      }),
      "savingThrowOutcome",
    );
    const toppleSaveFill = savingThrowOutcomeFill(saveHole, [
      { targetId: goblinId, succeeded: false, withoutRoll: true as const },
    ]);

    const nonToppleWeaponState = fighterVsGoblinBattle({
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const nonToppleWeaponSubject = fighterAttackSubject(nonToppleWeaponState);
    const nonToppleTargetHole = attackInitialTargetHole(
      nonToppleWeaponState,
      nonToppleWeaponSubject,
    );
    const nonToppleRollHole = attackRollHoleAfterTarget(
      nonToppleWeaponState,
      nonToppleTargetHole,
      nonToppleWeaponSubject,
    );
    const ineligible = [
      {
        state: eligibleState,
        subject,
        attack: [
          targetFill(targetHole, goblinId),
          attackRollFill(rollHole, { total: 1, naturalD20: 1 }),
        ],
      },
      {
        state: fighterVsGoblinBattle({
          characterUnitRefs: masteryToppleUnitRefs(),
          attack: testQuarterstaffAttack(),
        }),
        subject,
        attack: hitRolledFills,
      },
      {
        state: fighterVsGoblinBattle({
          weaponMasteries: quarterstaffWeaponMasterySelections(),
          attack: testQuarterstaffAttack(),
        }),
        subject,
        attack: hitRolledFills,
      },
      {
        state: nonToppleWeaponState,
        subject: nonToppleWeaponSubject,
        attack: [
          targetFill(nonToppleTargetHole, goblinId),
          attackRollFill(nonToppleRollHole, { total: 15, naturalD20: 10 }),
        ],
      },
    ];

    for (const scenario of ineligible) {
      expect(
        resolveBattleSubject({
          state: scenario.state,
          subject: scenario.subject,
          fills: [...scenario.attack, useTopple],
        }),
      ).toMatchObject({
        tag: "invalid",
        message:
          "A triggered use decision names a use the attackHit outcome did not offer.",
      });
      expect(
        resolveBattleSubject({
          state: scenario.state,
          subject: scenario.subject,
          fills: [...scenario.attack, toppleSaveFill],
        }),
      ).toMatchObject({
        tag: "invalid",
        message:
          "A fill names a triggered use step the attackHit outcome did not ask for.",
      });
    }
  });

  test("Weapon Mastery Cleave optionally attacks a caller-eligible second target with same weapon damage and no positive ability modifier", () => {
    const halflingLuck = unitLibrary.requireUnit(speciesHalflingLuckUnitId);
    const halflingLuckRef = battleUnitRefWithSupportProfiles({
      unitRef: { unitId: halflingLuck.id },
      unit: halflingLuck,
    });
    if (Result.isFailure(halflingLuckRef)) {
      throw new Error(halflingLuckRef.failure.message);
    }
    const state = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            ...masteryCleaveUnitRefs(),
            halflingLuckRef.success,
          ],
          unitFeatures: [characterBattleFeatureInitForTest(halflingLuck)],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Table-Chosen Second Target",
          initiative: 9,
          currentHp: 10,
          maxHp: 10,
          attack: null,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 1),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    expect(decision).toMatchObject({
      label: "Use Cleave",
      choices: ["use", "decline"],
    });

    const declined = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "decline")],
      }),
    );
    expect(declined.state.combatants.get(goblinId)?.hp).toBe(Hp(6));
    expect(declined.state.combatants.get(skeletonId)?.hp).toBe(Hp(10));
    expect(
      declined.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([]);

    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const cleaveFacts = [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ];
    const targetFillValue = targetFill(target, skeletonId, cleaveFacts);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    expect(cleaveRoll).toMatchObject({
      label: "Cleave attack roll",
      attack: expect.objectContaining({
        kind: "weapon",
        weapon: expect.objectContaining({
          weaponUnitId: "weapon_greataxe",
        }),
        damageAbilityModifier: battleAbilityModifier(0),
      }),
    });

    const naturalOneRoll = { total: 6, naturalD20: 1 } as const;
    const naturalOneCleave = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        targetFillValue,
        attackRollFill(cleaveRoll, naturalOneRoll),
      ],
    });
    const naturalOneDecision = requireHole(naturalOneCleave, "attackRoll");
    if (!("d20TestNaturalOneRerolls" in naturalOneDecision)) {
      throw new Error("Expected Cleave to offer a natural-one reroll.");
    }
    expect(naturalOneDecision.d20TestNaturalOneRerolls).toHaveLength(1);
    const rerollOffer = naturalOneDecision.d20TestNaturalOneRerolls[0];
    if (rerollOffer === undefined) {
      throw new Error("Expected one natural-one reroll offer.");
    }

    // Declining Luck is intentionally legal but tactically poor; it verifies
    // that the missed extra attack still consumes Cleave's once-per-turn use.
    const declinedRerollCleave = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(naturalOneDecision, {
            ...naturalOneRoll,
            d20TestRerolls: [
              {
                kind: "decline",
                effectKind: rerollOffer.effectKind,
              },
            ],
          }),
        ],
      }),
    );
    expect(declinedRerollCleave.state.combatants.get(skeletonId)?.hp).toBe(
      Hp(10),
    );
    expect(
      declinedRerollCleave.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([fighterId]);

    const cleaveDamageRequest = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        targetFillValue,
        attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
      ],
    });
    if (cleaveDamageRequest.tag !== "needsHoles") {
      throw new Error(
        `Expected Cleave damage request, got ${cleaveDamageRequest.tag}.`,
      );
    }
    const cleaveDamage = requireHole(cleaveDamageRequest, "rolledDice");
    expect(
      cleaveDamageRequest.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([]);
    expect(cleaveDamage).toMatchObject({
      label: "Cleave damage (1d12-slashing)",
    });

    for (const invalidDamage of [
      {
        groups: [[1], [1]],
        message: "filled damage groups do not match current attack damage",
      },
      {
        groups: [[1]],
        message:
          "Attack damage ability modifier choice is not eligible for this attack.",
      },
    ]) {
      const rejected = resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          {
            ...damageRollFillWithGroups(cleaveDamage, invalidDamage.groups),
            attackDamageAbilityModifierChoice: {
              procedureRef: subject.procedureRef,
              selection: "apply",
            },
          },
        ],
      });
      expect(rejected).toMatchObject({
        tag: "invalid",
        message: invalidDamage.message,
      });
    }

    const resolvedResult = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        targetFillValue,
        attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(cleaveDamage, 4),
      ],
    });
    if (resolvedResult.tag === "invalid") {
      throw new Error(resolvedResult.message);
    }
    expect(resolvedResult).toMatchObject({ tag: "resolved" });
    const resolved = requireResolved(resolvedResult);

    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(6));
    expect(
      resolved.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([fighterId]);
  });

  test("Weapon Mastery Cleave is offered only when the attack hits", () => {
    const state = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-miss"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const target = attackInitialTargetHole(state, subject);
    const roll = attackRollHoleAfterTarget(state, target, subject, goblinId);
    const missFills = [
      attackTargetFill(
        target,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(roll, { total: 5, naturalD20: 2 }),
    ];
    const missed = requireResolved(
      resolveBattleSubject({ state, subject, fills: missFills }),
    );
    expect(missed.state.combatants.get(goblinId)?.hp).toBe(
      state.combatants.get(goblinId)?.hp,
    );
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...missFills,
          unitFeatureDecisionFill(WEAPON_MASTERY_CLEAVE_DECISION_HOLE, "use"),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Weapon Mastery additional weapon attack is only valid after an eligible weapon hit.",
    });
  });

  test("Cleave applies a fresh Ray of Enfeeblement damage penalty after Remarkable Athlete movement", () => {
    const remarkableAthlete = unitLibrary.requireUnit(
      fighterRemarkableAthleteUnitId,
    );
    const rayOfEnfeeblement = spellRecord("ray_of_enfeeblement");
    const session = startBattleSessionRight({
      battleId: battleId(
        "battle-weapon-mastery-cleave-critical-movement-enfeeblement",
      ),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Ray of Enfeeblement caster",
          initiative: 30,
          classLevels: [{ className: "wizard", level: 3 }],
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [rayOfEnfeeblement],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "fighter", level: 3 }],
          characterUnitRefs: [
            ...masteryCleaveUnitRefs(),
            supportedBattleUnitRef(remarkableAthlete),
          ],
          unitFeatures: [
            characterBattleFeatureInitForTest(remarkableAthlete, [
              { className: "fighter", level: classLevel(3) },
            ]),
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Cleave second target",
          initiative: 9,
        }),
      ],
    });
    const ray = spellAct({ session, spellId: "ray_of_enfeeblement" });
    const rayTarget = findHole(ray.initialHoles, "spellTargetList");
    const rayTargetFill = spellTargetListFill(
      rayTarget,
      wizardId,
      "ray_of_enfeeblement",
      [fighterId],
    );
    const raySave = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: ray.subject,
        fills: [rayTargetFill],
      }),
      "savingThrowOutcome",
    );
    const enfeebled = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: ray.subject,
        fills: [
          rayTargetFill,
          savingThrowOutcomeFill(raySave, [
            {
              targetId: fighterId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const fighterTurn = requireResolved(
      endTurn({ state: enfeebled, actorId: wizardId }),
    ).state;

    const subject = fighterAttackSubject(fighterTurn, "Greataxe");
    const primaryTarget = attackInitialTargetHole(fighterTurn, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      fighterTurn,
      primaryTarget,
      subject,
      goblinId,
    );
    const targetChoice = attackTargetFill(
      primaryTarget,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    );
    const attackRoll = attackRollFill(primaryRoll, {
      total: 18,
      naturalD20: 14,
      rollMode: "disadvantage",
    });
    const primaryDamage = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [targetChoice, attackRoll],
      }),
      "rolledDice",
    );
    const primaryDamageFill = damageRollFill(primaryDamage, 6);
    const primaryPenalty = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [targetChoice, attackRoll, primaryDamageFill],
      }),
      "rolledDice",
    );
    expect(primaryPenalty).toHaveProperty("sourceDamageRollPenalty");
    const primaryFills = [
      targetChoice,
      attackRoll,
      primaryDamageFill,
      damageRollFillWithGroups(primaryPenalty, [[2]]),
    ];
    const cleaveDecisionResult = resolveBattleSubject({
      state: fighterTurn,
      subject,
      fills: primaryFills,
    });
    if (cleaveDecisionResult.tag !== "needsHoles") {
      throw new Error("Expected the Cleave decision frontier.");
    }
    const cleaveDecision = requireHole(
      cleaveDecisionResult,
      "unitFeatureDecision",
    );
    const secondTarget = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(cleaveDecision, "use"),
        ],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(secondTarget, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const throughSecondTarget = [
      ...primaryFills,
      unitFeatureDecisionFill(cleaveDecision, "use"),
      secondTargetFill,
    ];
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: throughSecondTarget,
      }),
      "attackRoll",
    );
    const criticalCleaveRoll = attackRollFill(cleaveRoll, {
      total: 24,
      naturalD20: 20,
      rollMode: "disadvantage",
    });
    const remarkableAthleteDecision = requireHole(
      resolveBattleSubject(
        withHitOrder({
          state: fighterTurn,
          subject,
          fills: [...throughSecondTarget, criticalCleaveRoll],
        }),
      ),
      "triggeredUseDecision",
    );
    expect(remarkableAthleteDecision).toMatchObject({
      label: "Remarkable Athlete",
      point: { outcome: "attackHit" },
    });
    const throughMovementDecision = [
      ...throughSecondTarget,
      criticalCleaveRoll,
      triggeredUseDecisionFill(remarkableAthleteDecision, "use"),
    ];
    const movement = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: throughMovementDecision,
      }),
      "movement",
    );
    const throughMovement = [
      ...throughMovementDecision,
      movementFill(movement, {
        distanceFeet: 10,
        provokedOpportunityAttacks: [],
      }),
    ];
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: throughMovement,
      }),
      "rolledDice",
    );
    const cleaveDamageFill = damageRollFillWithGroups(cleaveDamage, [[4, 4]]);
    const cleavePenalty = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [...throughMovement, cleaveDamageFill],
      }),
      "rolledDice",
    );
    expect(cleavePenalty).toMatchObject({
      sourceDamageRollPenalty: {
        affectedCombatantId: fighterId,
        damageRollHoleId: cleaveDamage.holeId,
      },
    });
    expect(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(cleaveDecision, "decline"),
          damageRollFillWithGroups(cleavePenalty, [[2]]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Weapon Mastery additional weapon attack fills require using the attack.",
    });
    const primaryAttack = attackActionOptionForSubject(fighterTurn, subject);
    if (primaryAttack === undefined) {
      throw new Error("Expected the selected Greataxe attack option.");
    }
    expect(
      resolveHuntersPreyHordeBreakerContinuation({
        battleObserverSenses: undefined,
        state: cleaveDecisionResult.state,
        subject,
        firstTargetId: goblinId,
        attack: primaryAttack,
        fills: [damageRollFillWithGroups(cleavePenalty, [[2]])],
        handledInterruptTrigger: "attackHit",
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Source damage roll penalty does not match the Horde Breaker damage event.",
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          ...throughMovement,
          cleaveDamageFill,
          damageRollFillWithGroups(cleavePenalty, [[2]]),
        ],
      }),
    );
    expect(resolved.state.combatants.get(goblinId)?.hp).toBe(Hp(3));
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(4));
    expect(
      resolved.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([fighterId]);
  });

  test("Weapon Mastery Cleave removes positive damage modifiers from every ability choice", () => {
    const cleaveAttack = followUpAttackWithSameWeapon(
      {
        ...testGreataxeAttack(),
        alternateAbilityChoices: [
          {
            ability: "dex",
            abilityModifier: battleAbilityModifier(2),
            attackBonus: attackBonus(4),
            damageAbilityModifier: battleAbilityModifier(2),
          },
          {
            ability: "int",
            abilityModifier: battleAbilityModifier(-1),
            attackBonus: attackBonus(1),
            damageAbilityModifier: battleAbilityModifier(-1),
          },
        ],
      },
      {
        ...CLEAVE_SECOND_TARGET_FACT_QUESTION,
        weapon: "sameWeapon",
        damageAbilityModifier: "negativeOnly",
      },
    );

    expect(cleaveAttack).toMatchObject({
      damageAbilityModifier: battleAbilityModifier(0),
      alternateAbilityChoices: [
        {
          ability: "dex",
          abilityModifier: battleAbilityModifier(2),
          attackBonus: attackBonus(4),
          damageAbilityModifier: battleAbilityModifier(0),
        },
        {
          ability: "int",
          abilityModifier: battleAbilityModifier(-1),
          attackBonus: attackBonus(1),
          damageAbilityModifier: battleAbilityModifier(-1),
        },
      ],
    });
  });

  test("Weapon Mastery Cleave preserves a negative ability modifier on second-hit damage", () => {
    const state = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-negative-modifier"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(battleAbilityModifier(-1)),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 4),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          damageRollFill(cleaveDamage, 4),
        ],
      }),
    );

    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(7));
  });

  test("Weapon Mastery Cleave's attack carries a marked damage rider on the second target", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-weapon-mastery-cleave-marked-target"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
          spellcasting: {
            ...wizardSpellcasting({
              preparedSpells: [spellRecord("hunters_mark")],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "ranger",
              abilityModifier: 3,
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Marked Target",
          initiative: 9,
        }),
      ],
    });
    const markAct = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "bonusActionSpell" &&
        battleActSpellPresentation(candidate)?.invocation.spellId ===
          "hunters_mark",
    );
    if (markAct === undefined) {
      throw new Error("Expected Hunter's Mark Bonus Action spell act.");
    }
    const markTarget = findHole(markAct.initialHoles, "targetChoice");
    const { state } = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: markAct.subject,
        fills: [
          targetFill(markTarget, skeletonId, [
            {
              kind: "spellTarget",
              casterId: fighterId,
              targetId: skeletonId,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(markTarget),
            },
          ]),
        ],
      }),
    );
    const subject = fighterAttackSubject(state, "Greataxe");
    const cleaveDamage = cleaveDamageHoleAfterPrimaryHit(state, subject);
    expect(cleaveDamage.hole).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({ targetCombatantId: skeletonId }),
      ],
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...cleaveDamage.fills,
          damageRollFillWithGroups(cleaveDamage.hole, [[1], [1]]),
        ],
      }),
    );
    // The greataxe's die, no positive Strength modifier, and the mark's die.
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(8));
  });

  test("Weapon Mastery Cleave's damage roll shows the Rage Damage it deals", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-weapon-mastery-cleave-rage-damage"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 9 }],
          resources: [rageResource()],
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Second Target",
          initiative: 9,
          currentHp: 40,
          maxHp: 40,
          attack: null,
        }),
      ],
    });
    const { state } = requireResolved(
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
    const subject = fighterAttackSubject(state, "Greataxe");
    const cleaveDamage = cleaveDamageHoleAfterPrimaryHit(state, subject);
    // Rage Damage (+3 at Barbarian level 9) is not an ability modifier, so
    // Cleave keeps it.
    expect(cleaveDamage.hole).toMatchObject({
      label: "Cleave damage (1d12+3-slashing)",
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...cleaveDamage.fills, damageRollFill(cleaveDamage.hole, 1)],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(36));
  });

  test("Weapon Mastery Cleave's attack offers an attack damage rider on the second target", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-weapon-mastery-cleave-colossus-slayer"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "ranger", level: 3 }],
          characterUnitRefs: [
            ...masteryCleaveUnitRefs(),
            huntersPreyUnitRef("colossusSlayer"),
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Wounded Second Target",
          initiative: 9,
          currentHp: 30,
          maxHp: 40,
          attack: null,
        }),
      ],
    });
    const { state } = session;
    const subject = fighterAttackSubject(state, "Greataxe");
    const cleaveHit = cleaveDamageHoleAfterPrimaryHitOrWindow(state, subject);
    // Colossus Slayer is offered on Cleave's hit, since the second target is
    // missing Hit Points.
    const colossusSlayer = requireHole(
      cleaveHit.result,
      "triggeredUseDecision",
    );
    expect(colossusSlayer).toMatchObject({
      actorId: fighterId,
    });
    const taken = [
      ...cleaveHit.fills,
      triggeredUseDecisionFill(colossusSlayer, "use"),
    ];
    const cleaveDamage = requireHole(
      resolveBattleSubject({ state, subject, fills: taken }),
      "rolledDice",
    );
    expect(cleaveDamage).toMatchObject({
      attackDamageRiders: [
        {
          attackerId: fighterId,
          procedureRef: colossusSlayer.useRef,
          optional: true,
          damage: { dice: 1, dieSize: 8, damageType: "slashing" },
        },
      ],
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...taken, damageRollFillWithGroups(cleaveDamage, [[1], [2]])],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(27));
    expect(
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([
      expect.objectContaining({ procedureRef: colossusSlayer.useRef }),
    ]);
  });

  test("Weapon Mastery Cleave's attack opens the second target's attack-hit Reaction window", () => {
    const state = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-attack-hit-reaction"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Cleave Reaction Target",
          initiative: 9,
          classLevels: [{ className: "rogue", level: 5 }],
          attack: null,
          unitFeatures: [
            characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
              { className: "rogue", level: classLevel(5) },
            ]),
          ],
          characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const awaitingAttackHit = cleaveDamageHoleAfterPrimaryHitOrWindow(
      state,
      subject,
    );
    expect(awaitingAttackHit.result).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "attackHit" },
      },
    });
    if (awaitingAttackHit.result.tag !== "needsHoles") {
      throw new Error("Expected Cleave's attack-hit Reaction window.");
    }
    const attackHitInterrupt = requireHole(
      awaitingAttackHit.result,
      "interruptDecision",
    );
    const afterAttackHit = resolveBattleInterrupt({
      state: awaitingAttackHit.result.state,
      fill: interruptDecisionFill(attackHitInterrupt, {
        kind: "decline",
        responderId: skeletonId,
      }),
    });
    if (afterAttackHit.tag !== "needsHoles") {
      throw new Error("Expected Cleave's damage after the Reaction window.");
    }
    const cleaveDamage = requireHole(afterAttackHit, "rolledDice");
    expect(cleaveDamage).toMatchObject({
      label: "Cleave damage (1d12-slashing)",
    });
    const attack = attackActionOptionForSubject(state, subject);
    if (attack === undefined) throw new Error("Expected the Greataxe attack.");
    const resolved = requireResolved(
      resolveWeaponMasteryCleaveContinuation({
        battleObserverSenses: undefined,
        state: afterAttackHit.state,
        subject,
        firstTargetId: goblinId,
        attack,
        fills: [
          ...awaitingAttackHit.fills,
          damageRollFillWithGroups(cleaveDamage, [[1]]),
        ],
        handledInterruptTrigger: "attackHit",
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBeLessThan(
      state.combatants.get(skeletonId)?.hp ?? 0,
    );
  });

  test("Weapon Mastery Cleave second-hit damage requests Concentration before applying damage", () => {
    const baseState = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-concentration"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Concentrating Second Target",
          initiative: 9,
        }),
      ],
    });
    const skeleton = baseState.combatants.get(skeletonId);
    if (skeleton === undefined) {
      throw new Error("Expected Skeleton combatant.");
    }
    const state: BattleState = {
      ...baseState,
      combatants: new Map(baseState.combatants).set(skeletonId, {
        ...skeleton,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String("mage_armor"),
          ),
          effectKind: "spellEffect" as const,
        },
      }),
    };
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 1),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const concentration = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          damageRollFill(cleaveDamage, 4),
        ],
      }),
      "concentrationSavingThrow",
    );
    expect(concentration).toMatchObject({
      combatantId: skeletonId,
      damageAmount: 4,
      dc: concentrationSavingThrowDc(4),
    });

    const resolvedResult = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        targetFillValue,
        attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(cleaveDamage, 4),
        concentrationSavingThrowFill(concentration, true),
      ],
    });
    if (resolvedResult.tag === "invalid") {
      throw new Error(resolvedResult.message);
    }
    const resolved = requireResolved(resolvedResult);
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(6));
  });

  test("Weapon Mastery Cleave keeps Warding Bond primary shared-damage Concentration separate from the extra attack", () => {
    const state = withWardingBondTargetAndConcentratingCaster(
      startBattleRight({
        battleId: battleId("battle-weapon-mastery-cleave-warding-bond"),
        combatants: [
          characterSeed({
            initiative: 20,
            characterUnitRefs: masteryCleaveUnitRefs(),
            weaponMasteries: greataxeWeaponMasterySelections(),
            attack: testGreataxeAttack(),
          }),
          statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
          statBlockCreatureInit({
            combatantId: skeletonId,
            statBlockName: "Warding Bond Caster",
            initiative: 9,
          }),
        ],
      }),
      goblinId,
      skeletonId,
    );
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 20, naturalD20: 15 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 20, naturalD20: 15 }),
      damageRollFill(primaryDamage, 8),
    ];
    const primarySharedSave = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "concentrationSavingThrow",
    );
    expect(primarySharedSave).toMatchObject({
      combatantId: skeletonId,
      damageAmount: 5,
      dc: concentrationSavingThrowDc(5),
    });
    const primaryFillsWithSharedSave = [
      ...primaryFills,
      concentrationSavingThrowFill(primarySharedSave, true),
    ];
    const decision = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: primaryFillsWithSharedSave,
      }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFillsWithSharedSave,
          unitFeatureDecisionFill(decision, "use"),
        ],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFillsWithSharedSave,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFillsWithSharedSave,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const cleaveNeedsConcentration = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFillsWithSharedSave,
        unitFeatureDecisionFill(decision, "use"),
        targetFillValue,
        attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(cleaveDamage, 4),
      ],
    });
    if (cleaveNeedsConcentration.tag === "invalid") {
      throw new Error(cleaveNeedsConcentration.message);
    }
    expect(cleaveNeedsConcentration).toMatchObject({ tag: "needsHoles" });
    const cleaveConcentration = requireHole(
      cleaveNeedsConcentration,
      "concentrationSavingThrow",
    );
    expect(cleaveConcentration).toMatchObject({
      combatantId: skeletonId,
      damageAmount: 4,
      dc: concentrationSavingThrowDc(4),
    });

    const resolvedResult = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFillsWithSharedSave,
        unitFeatureDecisionFill(decision, "use"),
        targetFillValue,
        attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(cleaveDamage, 4),
        concentrationSavingThrowFill(cleaveConcentration, true),
      ],
    });
    if (resolvedResult.tag === "invalid") {
      throw new Error(resolvedResult.message);
    }
    const resolved = requireResolved(resolvedResult);
    expect(resolved.state.combatants.get(skeletonId)?.concentration).toEqual({
      sourceProcedureRef: expect.any(String),
      effectKind: "spellEffect",
    });
  });

  test("Weapon Mastery Cleave rejects unused Concentration fills during extra-attack damage replay", () => {
    const state = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-stale-concentration"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 1),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );

    const staleConcentration = {
      kind: "concentrationSavingThrow" as const,
      holeId: holeId("test:stale-cleave-concentration"),
      value: { succeeded: true, withoutRoll: true as const },
    };
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          damageRollFill(cleaveDamage, 4),
          staleConcentration,
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Concentration Saving Throw fill is only valid for a concentrating damaged target.",
    });
  });

  test("Weapon Mastery Cleave opens primary after-damage reactions before the extra attack", () => {
    const wizardReady = requireResolved(
      resolveBattleSubject({
        state: startBattleRight({
          battleId: battleId("battle-weapon-mastery-cleave-after-damage-order"),
          combatants: [
            characterSeed({
              combatantId: wizardId,
              displayName: "Wizard",
              initiative: 30,
              attack: null,
              spellcasting: wizardSpellcasting(),
            }),
            characterSeed({
              initiative: 20,
              characterUnitRefs: masteryCleaveUnitRefs(),
              weaponMasteries: greataxeWeaponMasterySelections(),
              attack: testGreataxeAttack(),
            }),
            statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
            statBlockCreatureInit({
              combatantId: skeletonId,
              statBlockName: "Second Target",
              initiative: 9,
            }),
          ],
        }),
        subject: {
          tag: "actionSpell",
          actorId: wizardId,
          procedureRef: requireMechanicalCharacterProcedureRef(
            startBattleRight({
              battleId: battleId(
                "battle-weapon-mastery-cleave-after-damage-order",
              ),
              combatants: [
                characterSeed({
                  combatantId: wizardId,
                  displayName: "Wizard",
                  initiative: 30,
                  attack: null,
                  spellcasting: wizardSpellcasting(),
                }),
                characterSeed({
                  initiative: 20,
                  characterUnitRefs: masteryCleaveUnitRefs(),
                  weaponMasteries: greataxeWeaponMasterySelections(),
                  attack: testGreataxeAttack(),
                }),
                statBlockCreatureInit({
                  combatantId: goblinId,
                  initiative: 10,
                }),
                statBlockCreatureInit({
                  combatantId: skeletonId,
                  statBlockName: "Second Target",
                  initiative: 9,
                }),
              ],
            }),
            wizardId,
            "spellAttackDamage",
          ),
          mode: { tag: "ready", trigger: "afterDamage" },
        },
        fills: [],
      }),
    );
    const state = requireResolved(
      endTurn({ state: wizardReady.state, actorId: wizardId }),
    ).state;
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 1),
    ];
    const awaitingPrimaryAfterDamage = resolveBattleSubject({
      state,
      subject,
      fills: primaryFills,
    });

    expect(awaitingPrimaryAfterDamage).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        trigger: "afterDamage",
        decisionHole: {
          kind: "interruptDecision",
          trigger: "afterDamage",
        },
      },
    });
    if (awaitingPrimaryAfterDamage.tag !== "needsHoles") {
      throw new Error(
        `Expected primary after-damage reaction, got ${awaitingPrimaryAfterDamage.tag}.`,
      );
    }
    expect(awaitingPrimaryAfterDamage.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ combatantId: goblinId, hp: Hp(6) }),
        expect.objectContaining({ combatantId: skeletonId, hp: Hp(10) }),
      ]),
    );

    const afterDecline = resolveBattleInterrupt({
      state: awaitingPrimaryAfterDamage.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(
          awaitingPrimaryAfterDamage.state,
        )!.decisionHole,
        { kind: "decline", responderId: wizardId },
      ),
    });
    expect(afterDecline).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [{ kind: "unitFeatureDecision" }],
      },
    });
  });

  describe("a Reaction to the attack's damage", () => {
    type Operation = Parameters<
      typeof settleBattleRuntimeTransaction
    >[0]["operation"];

    /**
     * Drives one session through the runtime transactions, the way a table
     * answers each frontier, from a turn where the Wizard has Readied a spell
     * for after damage and the Fighter attacks.
     */
    function readiedWizardTable(
      name: string,
      fighter: Omit<Parameters<typeof characterSeed>[0], "initiative">,
      attackName: string,
      options: {
        readonly concentratingGoblin?: boolean;
        readonly reactionAttack?: "opportunityAttack" | "releaseReadiedAttack";
        /**
         * A second creature beside the Goblin, for a follow-up attack: a
         * Skeleton, or a Rogue with Uncanny Dodge.
         */
        readonly secondTarget?: "skeleton" | "uncannyDodgeRogue";
        /** The Goblin's place taken by a Rogue with Uncanny Dodge. */
        readonly firstTarget?: "uncannyDodgeRogue";
        /** `false` when the Wizard ends its turn without Readying a spell. */
        readonly readied?: false;
      } = {},
    ) {
      const uncannyDodgeRogue = (
        combatantId: CombatantId,
        displayName: string,
        initiative: number,
      ) =>
        characterSeed({
          combatantId,
          displayName,
          initiative,
          classLevels: [{ className: "rogue", level: 5 }],
          attack: null,
          unitFeatures: [
            characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
              { className: "rogue", level: classLevel(5) },
            ]),
          ],
          characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
        });
      let session = startBattleSessionRight({
        battleId: battleId(name),
        combatants: [
          characterSeed({
            combatantId: wizardId,
            displayName: "Wizard",
            initiative: 30,
            attack: null,
            spellcasting: wizardSpellcasting(),
          }),
          characterSeed({ initiative: 20, ...fighter }),
          options.firstTarget === "uncannyDodgeRogue"
            ? uncannyDodgeRogue(goblinId, "First Target", 10)
            : statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
          ...(options.secondTarget === "skeleton"
            ? [
                statBlockCreatureInit({
                  combatantId: skeletonId,
                  statBlockName: "Second Target",
                  initiative: 9,
                }),
              ]
            : options.secondTarget === "uncannyDodgeRogue"
              ? [uncannyDodgeRogue(skeletonId, "Second Target", 9)]
              : []),
        ],
      });
      const goblin = session.state.combatants.get(goblinId);
      if (options.concentratingGoblin === true) {
        if (goblin === undefined || goblin.positiveHpUnconscious !== null)
          throw new Error("Expected the conscious Goblin.");
        session = battleRuntimeSessionWithState(session, {
          ...session.state,
          combatants: new Map(session.state.combatants).set(goblinId, {
            ...goblin,
            concentration: {
              sourceProcedureRef: battleProcedureExecutionRefForTest(
                "synthetic-goblin-concentration",
              ),
              effectKind: "spellEffect",
            },
          }),
        });
      }
      let transaction: Parameters<
        typeof settleBattleRuntimeTransaction
      >[0]["transaction"] = null;
      const settle = (operation: Operation) => {
        const result = settleBattleRuntimeTransaction({
          session,
          transaction,
          operation,
        });
        if (result.tag === "needsHoles") {
          session = result.resolution.session;
          transaction = result.transaction;
        } else if (result.tag === "settled") {
          session = result.session;
          transaction = null;
        } else {
          throw new Error(
            `Unexpected transaction result: ${
              "message" in result.resolution
                ? result.resolution.message
                : result.tag
            }`,
          );
        }
        return result;
      };
      const readied = options.readied !== false;
      if (readied) {
        settle({
          kind: "ordinarySubject",
          subject: {
            tag: "actionSpell",
            actorId: wizardId,
            procedureRef: requireMechanicalCharacterProcedureRef(
              session.state,
              wizardId,
              "spellAttackDamage",
            ),
            mode: { tag: "ready", trigger: "afterDamage" },
          },
          fills: [],
        });
      }
      settle({
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          actorId: wizardId,
          command: "endTurn",
        },
        fills: [],
      });
      const attack = fighterAttackSubject(session.state, attackName);
      // With `reactionAttack`, the Fighter attacks with the same weapon on the
      // Goblin's turn: as an Opportunity Attack when the Goblin moves away, or
      // by releasing a Readied attack when the Goblin reports its trigger.
      const reactionAttack = options.reactionAttack;
      const opportunity =
        reactionAttack !== undefined
          ? (() => {
              const selection =
                attackExecutionSelectionForSubjectForTest(attack);
              if (reactionAttack === "releaseReadiedAttack") {
                const ready = {
                  tag: "action",
                  actorId: fighterId,
                  action: "ready",
                } as const;
                const declaration = pendingHole(
                  settle({
                    kind: "ordinarySubject",
                    subject: ready,
                    fills: [],
                  }),
                  "readyDeclaration",
                );
                const response = declaration.responseChoices.find(
                  (choice) =>
                    choice.kind === "attack" &&
                    choice.selection.procedureRef === selection.procedureRef,
                );
                if (response === undefined) {
                  throw new Error("Expected the Quarterstaff Ready response.");
                }
                settle({
                  kind: "ordinarySubject",
                  subject: ready,
                  fills: [
                    readyDeclarationFillForTest(
                      declaration,
                      "the goblin comes within reach",
                      response,
                    ),
                  ],
                });
              }
              settle({
                kind: "ordinarySubject",
                subject: {
                  tag: "runtimeCommand",
                  actorId: fighterId,
                  command: "endTurn",
                },
                fills: [],
              });
              if (reactionAttack === "releaseReadiedAttack") {
                settle({
                  kind: "ordinarySubject",
                  subject: {
                    tag: "runtimeCommand",
                    actorId: goblinId,
                    command: "reportReadyTrigger",
                    readiedActorId: fighterId,
                  },
                  fills: [],
                });
              } else {
                const move = {
                  tag: "runtimeCommand",
                  actorId: goblinId,
                  command: "move",
                } as const;
                const movement = pendingHole(
                  settle({ kind: "ordinarySubject", subject: move, fills: [] }),
                  "movement",
                );
                settle({
                  kind: "ordinarySubject",
                  subject: move,
                  fills: [
                    movementFill(movement, {
                      distanceFeet: 5,
                      provokedOpportunityAttacks: [
                        {
                          reactorId: fighterId,
                          distanceFeet: movementFeet(5),
                          ...selection,
                        },
                      ],
                    }),
                  ],
                });
              }
              const pending = battleFrontierInterruptDecisionForState(
                session.state,
              );
              const choice = pending?.choices.find(
                (candidate) =>
                  candidate.kind === "nestedProcedure" &&
                  candidate.subject.command === reactionAttack,
              );
              if (pending == null || choice?.kind !== "nestedProcedure") {
                throw new Error(`Expected the ${reactionAttack} choice.`);
              }
              const distance: BattleFill = {
                kind: "targetSpatialFacts",
                holeId: ATTACK_TARGET_HOLE_ID,
                spatialFacts: [
                  attackTargetDistanceSpatialFact(
                    fighterId,
                    goblinId,
                    selection,
                    movementFeet(5),
                  ),
                ],
              };
              const started = settle({
                kind: "interruptDecision",
                fill: interruptDecisionFill(pending.decisionHole, {
                  kind: "resolve",
                  responderId: fighterId,
                  choice:
                    reactionAttack === "releaseReadiedAttack"
                      ? {
                          kind: "releaseReadiedAttack" as const,
                          targetId: goblinId,
                          procedureRef: selection.procedureRef,
                          fills: [distance],
                        }
                      : opportunityAttackProcedureSelectionForTest(choice, []),
                }),
              });
              // The attack goes on as the subject the transaction now owns.
              const frontier =
                started.tag === "needsHoles"
                  ? started.resolution.envelope.frontier
                  : null;
              if (frontier?.kind !== "holes") {
                throw new Error("Expected the Reaction attack's roll.");
              }
              return { subject: frontier.replaySubject, started };
            })()
          : null;
      const answered: BattleSubject = opportunity?.subject ?? attack;
      const answer = (...fills: readonly BattleFill[]) =>
        settle({ kind: "ordinarySubject", subject: answered, fills });
      // An answer the battle refuses leaves the session as it was.
      const refused = (...fills: readonly BattleFill[]) =>
        settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: { kind: "ordinarySubject", subject: answered, fills },
        });
      const decline = (result: ReturnType<typeof settle>) => {
        const frontier = pendingFrontier(result);
        if (frontier.kind !== "interruptDecision") {
          throw new Error("Expected the after-damage reaction.");
        }
        expect(frontier.trigger).toBe("afterDamage");
        return settle({
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "decline",
            responderId: wizardId,
          }),
        });
      };
      const declineReaction = (
        result: ReturnType<typeof settle>,
        trigger: "attackHit" | "afterDamage",
        responderId: CombatantId,
      ) => {
        const frontier = pendingFrontier(result);
        if (frontier.kind !== "interruptDecision") {
          throw new Error(`Expected the ${trigger} reaction.`);
        }
        expect(frontier.trigger).toBe(trigger);
        return settle({
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "decline",
            responderId,
          }),
        });
      };
      return {
        subject: attack,
        answer,
        refused,
        decline,
        declineReaction,
        readied,
        state: () => session.state,
        session: () => session,
        reactionAttackStarted: opportunity?.started ?? null,
      };
    }

    function pendingFrontier(
      result: ReturnType<typeof settleBattleRuntimeTransaction>,
    ) {
      if (result.tag !== "needsHoles") {
        throw new Error(`Expected a pending transaction, got ${result.tag}.`);
      }
      return result.resolution.envelope.frontier;
    }

    function pendingHole<Kind extends BattleHole["kind"]>(
      result: ReturnType<typeof settleBattleRuntimeTransaction>,
      kind: Kind,
    ): Extract<BattleHole, { readonly kind: Kind }> {
      const frontier = pendingFrontier(result);
      if (frontier.kind !== "holes") {
        throw new Error(`Expected holes, got ${frontier.kind}.`);
      }
      return findHole(frontier.holes, kind);
    }

    /**
     * Cleave's attack roll hole after the first attack hits the Goblin and its
     * damage is dealt, when the Wizard has Readied a spell, the Wizard
     * declining a Reaction to that damage. With `declineFirstHit`, the Goblin
     * first declines a Reaction to the hit.
     */
    function cleaveRollAfterDamageReaction(
      table: ReturnType<typeof readiedWizardTable>,
      order: readonly string[],
      options: { readonly declineFirstHit?: boolean } = {},
    ): Extract<BattleHole, { readonly kind: "attackRoll" }> {
      const selection = attackExecutionSelectionForSubjectForTest(
        table.subject,
      );
      const rollHole = pendingHole(
        table.answer(
          attackTargetFill(
            attackInitialTargetHole(table.state(), table.subject),
            fighterId,
            goblinId,
            selection,
          ),
        ),
        "attackRoll",
      );
      const hit = table.answer(
        attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
      );
      const rolled =
        options.declineFirstHit === true
          ? table.declineReaction(hit, "attackHit", goblinId)
          : hit;
      const damageHole =
        order.length === 0
          ? pendingHole(rolled, "rolledDice")
          : pendingHole(
              table.answer(
                simultaneousEffectOrderFill(
                  pendingHole(rolled, "simultaneousEffectOrder"),
                  order,
                ),
              ),
              "rolledDice",
            );
      const damaged = table.answer(damageRollFill(damageHole, 1));
      const cleaveDecision = pendingHole(
        table.readied ? table.decline(damaged) : damaged,
        "unitFeatureDecision",
      );
      const cleaveTarget = pendingHole(
        table.answer(unitFeatureDecisionFill(cleaveDecision, "use")),
        "targetChoice",
      );
      return pendingHole(
        table.answer(
          targetFill(cleaveTarget, skeletonId, [
            attackTargetSpatialFact(fighterId, skeletonId, selection),
            {
              kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
              attackerId: fighterId,
              firstTargetId: goblinId,
              secondTargetId: skeletonId,
            },
          ]),
        ),
        "attackRoll",
      );
    }

    function goblinIsProne(state: BattleState): boolean {
      const goblin = state.combatants.get(goblinId);
      if (goblin === undefined) throw new Error("Expected the Goblin.");
      return hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, goblin),
        "prone",
      );
    }

    const topple = {
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    };

    test("comes before a Topple use the hit's order put after the damage", () => {
      const table = readiedWizardTable(
        "battle-topple-after-damage-reaction",
        topple,
        "Quarterstaff",
      );
      const rollHole = pendingHole(
        table.answer(
          targetFill(
            attackInitialTargetHole(table.state(), table.subject),
            goblinId,
          ),
        ),
        "attackRoll",
      );
      const orderHole = pendingHole(
        table.answer(attackRollFill(rollHole, { total: 15, naturalD20: 10 })),
        "simultaneousEffectOrder",
      );
      expect(orderHole.effects.map((effect) => effect.kind)).toEqual([
        "triggeredUse",
        "attackDamage",
      ]);
      const damageHole = pendingHole(
        table.answer(
          simultaneousEffectOrderFill(
            orderHole,
            orderHole.effects.map((effect) => effect.label).reverse(),
          ),
        ),
        "rolledDice",
      );
      const damaged = table.answer(damageRollFill(damageHole, 1));

      // The damage is dealt and the Wizard's Reaction to it comes next, before
      // the Fighter decides on Topple.
      expect(pendingFrontier(damaged)).toMatchObject({
        kind: "interruptDecision",
        trigger: "afterDamage",
      });
      expect(table.state().combatants.get(goblinId)?.hp).toBe(Hp(6));
      expect(goblinIsProne(table.state())).toBe(false);

      const decision = pendingHole(
        table.decline(damaged),
        "triggeredUseDecision",
      );
      expect(decision).toMatchObject({
        label: "Use Topple",
        actorId: fighterId,
      });
      expect(
        table.refused(
          triggeredUseDecisionFill(decision, "use"),
          triggeredUseDecisionFill(decision, "decline"),
        ),
      ).toMatchObject({
        tag: "invalid",
        resolution: {
          message: "A triggered use decision was filled twice.",
        },
      });
      // The session's own frontier asks the same question.
      expect(
        currentBattleCheckpointFrontierEnvelope(table.session()).frontier,
      ).toMatchObject({
        kind: "holes",
        holes: [expect.objectContaining({ holeId: decision.holeId })],
      });
      const saveHole = pendingHole(
        table.answer(triggeredUseDecisionFill(decision, "use")),
        "savingThrowOutcome",
      );
      expect(
        table.answer(
          savingThrowOutcomeFill(saveHole, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ).tag,
      ).toBe("settled");
      expect(table.state().combatants.get(goblinId)?.hp).toBe(Hp(6));
      expect(goblinIsProne(table.state())).toBe(true);
    });

    test("comes after the target's Concentration save, and a Topple use ordered after the damage is still decided", () => {
      const table = readiedWizardTable(
        "battle-topple-after-concentration-save",
        topple,
        "Quarterstaff",
        { concentratingGoblin: true },
      );
      const rollHole = pendingHole(
        table.answer(
          targetFill(
            attackInitialTargetHole(table.state(), table.subject),
            goblinId,
          ),
        ),
        "attackRoll",
      );
      const orderHole = pendingHole(
        table.answer(attackRollFill(rollHole, { total: 15, naturalD20: 10 })),
        "simultaneousEffectOrder",
      );
      const damageHole = pendingHole(
        table.answer(
          simultaneousEffectOrderFill(
            orderHole,
            orderHole.effects.map((effect) => effect.label).reverse(),
          ),
        ),
        "rolledDice",
      );
      // The damage pauses the attack for the Goblin's Concentration save.
      const concentration = pendingHole(
        table.answer(damageRollFill(damageHole, 1)),
        "concentrationSavingThrow",
      );
      const damaged = table.answer(
        concentrationSavingThrowFill(concentration, true),
      );
      const decision = pendingHole(
        table.decline(damaged),
        "triggeredUseDecision",
      );
      expect(decision).toMatchObject({ label: "Use Topple" });
      const saveHole = pendingHole(
        table.answer(triggeredUseDecisionFill(decision, "use")),
        "savingThrowOutcome",
      );
      expect(
        table.answer(
          savingThrowOutcomeFill(saveHole, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ).tag,
      ).toBe("settled");
      expect(goblinIsProne(table.state())).toBe(true);
    });

    test.each([
      { reactionAttack: "opportunityAttack", concentratingGoblin: false },
      { reactionAttack: "opportunityAttack", concentratingGoblin: true },
      { reactionAttack: "releaseReadiedAttack", concentratingGoblin: false },
    ] as const)(
      "comes before a Topple use a Reaction attack's order put after the damage ($reactionAttack, concentrating Goblin: $concentratingGoblin)",
      ({ reactionAttack, concentratingGoblin }) => {
        const table = readiedWizardTable(
          `battle-${reactionAttack}-topple-after-damage-${String(concentratingGoblin)}`,
          topple,
          "Quarterstaff",
          { concentratingGoblin, reactionAttack },
        );
        const started = table.reactionAttackStarted;
        if (started === null) throw new Error("Expected the Reaction attack.");
        const orderHole = pendingHole(
          table.answer(
            attackRollFill(pendingHole(started, "attackRoll"), {
              total: 15,
              naturalD20: 10,
            }),
          ),
          "simultaneousEffectOrder",
        );
        // It is the Goblin's turn, so the Goblin orders the Fighter's Topple
        // and the attack's damage.
        expect(orderHole.actorId).toBe(goblinId);
        const damageHole = pendingHole(
          table.answer(
            simultaneousEffectOrderFill(
              orderHole,
              orderHole.effects.map((effect) => effect.label).reverse(),
            ),
          ),
          "rolledDice",
        );
        const dealt = table.answer(damageRollFill(damageHole, 1));
        const damaged = concentratingGoblin
          ? table.answer(
              concentrationSavingThrowFill(
                pendingHole(dealt, "concentrationSavingThrow"),
                true,
              ),
            )
          : dealt;
        expect(pendingFrontier(damaged)).toMatchObject({
          kind: "interruptDecision",
          trigger: "afterDamage",
        });
        expect(goblinIsProne(table.state())).toBe(false);

        const decision = pendingHole(
          table.decline(damaged),
          "triggeredUseDecision",
        );
        expect(decision).toMatchObject({
          label: "Use Topple",
          actorId: fighterId,
        });
        const saveHole = pendingHole(
          table.answer(triggeredUseDecisionFill(decision, "use")),
          "savingThrowOutcome",
        );
        // The Goblin keeps its feet, so its move goes on as it was given.
        expect(
          table.answer(
            savingThrowOutcomeFill(saveHole, [
              {
                targetId: goblinId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ]),
          ).tag,
        ).toBe("settled");
        expect(goblinIsProne(table.state())).toBe(false);
        // A released readied attack spends the readied response.
        expect(table.state().readiedResponses.has(fighterId)).toBe(false);
      },
    );

    test.each([
      {
        reactionAttack: "opportunityAttack",
        concentratingGoblin: false,
        firstHitReaction: false,
      },
      {
        reactionAttack: "opportunityAttack",
        concentratingGoblin: true,
        firstHitReaction: false,
      },
      {
        reactionAttack: "releaseReadiedAttack",
        concentratingGoblin: false,
        firstHitReaction: false,
      },
      {
        reactionAttack: "opportunityAttack",
        concentratingGoblin: false,
        firstHitReaction: true,
      },
      {
        reactionAttack: "releaseReadiedAttack",
        concentratingGoblin: false,
        firstHitReaction: true,
      },
    ] as const)(
      "comes before Cleave after a Reaction attack, which opens its own windows ($reactionAttack, concentrating Goblin: $concentratingGoblin, Reaction to the first hit: $firstHitReaction)",
      ({ reactionAttack, concentratingGoblin, firstHitReaction }) => {
        // With firstHitReaction, a Rogue in the Goblin's place can answer the
        // first hit.
        const table = readiedWizardTable(
          `battle-${reactionAttack}-cleave-${String(concentratingGoblin)}`,
          {
            characterUnitRefs: masteryCleaveUnitRefs(),
            weaponMasteries: greataxeWeaponMasterySelections(),
            attack: testGreataxeAttack(),
          },
          "Greataxe",
          {
            concentratingGoblin,
            reactionAttack,
            secondTarget: "uncannyDodgeRogue",
            ...(firstHitReaction
              ? { firstTarget: "uncannyDodgeRogue" as const }
              : {}),
          },
        );
        const started = table.reactionAttackStarted;
        if (started === null) throw new Error("Expected the Reaction attack.");
        const hit = table.answer(
          attackRollFill(pendingHole(started, "attackRoll"), {
            total: 15,
            naturalD20: 10,
          }),
        );
        const damageHole = pendingHole(
          firstHitReaction
            ? table.declineReaction(hit, "attackHit", goblinId)
            : hit,
          "rolledDice",
        );
        const dealt = table.answer(damageRollFill(damageHole, 1));
        // The Goblin's Concentration save belongs to the first attack's
        // damage, not to Cleave's.
        const damaged = concentratingGoblin
          ? table.answer(
              concentrationSavingThrowFill(
                pendingHole(dealt, "concentrationSavingThrow"),
                true,
              ),
            )
          : dealt;
        const cleaveDecision = pendingHole(
          table.decline(damaged),
          "unitFeatureDecision",
        );
        expect(cleaveDecision).toMatchObject({ label: "Use Cleave" });
        const cleaveTarget = pendingHole(
          table.answer(unitFeatureDecisionFill(cleaveDecision, "use")),
          "targetChoice",
        );
        const selection = attackExecutionSelectionForSubjectForTest(
          table.subject,
        );
        const cleaveRoll = pendingHole(
          table.answer(
            targetFill(cleaveTarget, skeletonId, [
              attackTargetSpatialFact(fighterId, skeletonId, selection),
              ...chosenTargetFactsForTest(cleaveTarget, skeletonId),
            ]),
          ),
          "attackRoll",
        );
        // The Rogue's Uncanny Dodge can answer Cleave's hit.
        const cleaveDamage = pendingHole(
          table.declineReaction(
            table.answer(
              attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
            ),
            "attackHit",
            skeletonId,
          ),
          "rolledDice",
        );
        const cleaveDamaged = table.answer(damageRollFill(cleaveDamage, 1));
        expect(
          table.declineReaction(cleaveDamaged, "afterDamage", wizardId).tag,
        ).toBe("settled");
        const state = table.state();
        expect(state.combatants.get(skeletonId)?.hp).toBeLessThan(
          state.combatants.get(skeletonId)?.maxHp ?? 0,
        );
        expect(
          state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn,
        ).toEqual([fighterId]);
        expect(state.readiedResponses.has(fighterId)).toBe(false);
        expect(state.interruptStack).toEqual([]);
      },
    );

    test("comes after a Topple use the hit's order put before the damage", () => {
      const table = readiedWizardTable(
        "battle-topple-before-damage-reaction",
        topple,
        "Quarterstaff",
      );
      const rollHole = pendingHole(
        table.answer(
          targetFill(
            attackInitialTargetHole(table.state(), table.subject),
            goblinId,
          ),
        ),
        "attackRoll",
      );
      const orderHole = pendingHole(
        table.answer(attackRollFill(rollHole, { total: 15, naturalD20: 10 })),
        "simultaneousEffectOrder",
      );
      const decision = pendingHole(
        table.answer(simultaneousEffectOrderFill(orderHole)),
        "triggeredUseDecision",
      );
      const damageHole = pendingHole(
        table.answer(triggeredUseDecisionFill(decision, "decline")),
        "rolledDice",
      );
      const declined = table.decline(
        table.answer(damageRollFill(damageHole, 1)),
      );
      expect(declined.tag).toBe("settled");
      expect(table.state().combatants.get(goblinId)?.hp).toBe(Hp(6));
    });

    test("lets the table answer the Cleave decision after it", () => {
      const table = readiedWizardTable(
        "battle-cleave-after-damage-reaction",
        {
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        },
        "Greataxe",
      );
      const rollHole = pendingHole(
        table.answer(
          attackTargetFill(
            attackInitialTargetHole(table.state(), table.subject),
            fighterId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(table.subject),
          ),
        ),
        "attackRoll",
      );
      const damageHole = pendingHole(
        table.answer(attackRollFill(rollHole, { total: 15, naturalD20: 10 })),
        "rolledDice",
      );
      const afterDecline = table.decline(
        table.answer(damageRollFill(damageHole, 1)),
      );
      const decision = pendingHole(afterDecline, "unitFeatureDecision");
      expect(
        table.answer(unitFeatureDecisionFill(decision, "decline")).tag,
      ).toBe("settled");
      expect(table.state().combatants.get(goblinId)?.hp).toBe(Hp(6));
    });

    test("comes after Cleave's damage, and Horde Breaker ordered after Cleave is still decided", () => {
      const table = readiedWizardTable(
        "battle-cleave-damage-reaction-then-horde-breaker",
        {
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...masteryCleaveUnitRefs(),
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        },
        "Greataxe",
        { secondTarget: "skeleton" },
      );
      const selection = attackExecutionSelectionForSubjectForTest(
        table.subject,
      );
      const rollHole = pendingHole(
        table.answer(
          attackTargetFill(
            attackInitialTargetHole(table.state(), table.subject),
            fighterId,
            goblinId,
            selection,
          ),
        ),
        "attackRoll",
      );
      const orderHole = pendingHole(
        table.answer(attackRollFill(rollHole, { total: 15, naturalD20: 10 })),
        "simultaneousEffectOrder",
      );
      const damageHole = pendingHole(
        table.answer(
          simultaneousEffectOrderFill(orderHole, [
            "The attack's damage",
            "Use Cleave",
            "Use Horde Breaker",
          ]),
        ),
        "rolledDice",
      );
      const cleaveDecision = pendingHole(
        table.decline(table.answer(damageRollFill(damageHole, 1))),
        "unitFeatureDecision",
      );
      expect(cleaveDecision).toMatchObject({ label: "Use Cleave" });
      const cleaveTarget = pendingHole(
        table.answer(unitFeatureDecisionFill(cleaveDecision, "use")),
        "targetChoice",
      );
      const cleaveRoll = pendingHole(
        table.answer(
          targetFill(cleaveTarget, skeletonId, [
            attackTargetSpatialFact(fighterId, skeletonId, selection),
            {
              kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
              attackerId: fighterId,
              firstTargetId: goblinId,
              secondTargetId: skeletonId,
            },
          ]),
        ),
        "attackRoll",
      );
      const cleaveDamage = pendingHole(
        table.answer(attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 })),
        "rolledDice",
      );
      const skeletonHp = table.state().combatants.get(skeletonId)?.hp ?? 0;
      const cleaveDamaged = table.answer(damageRollFill(cleaveDamage, 1));
      // The Wizard's Reaction to Cleave's damage comes before Horde Breaker.
      expect(pendingFrontier(cleaveDamaged)).toMatchObject({
        kind: "interruptDecision",
        trigger: "afterDamage",
      });
      expect(table.state().combatants.get(skeletonId)?.hp ?? 0).toBeLessThan(
        skeletonHp,
      );
      const hordeDecision = pendingHole(
        table.decline(cleaveDamaged),
        "unitFeatureDecision",
      );
      expect(hordeDecision).toMatchObject({ label: "Use Horde Breaker" });
      expect(
        table.answer(unitFeatureDecisionFill(hordeDecision, "decline")).tag,
      ).toBe("settled");
      expect(
        table.state().currentTurnResources
          .weaponMasteryCleaveAttackersUsedThisTurn,
      ).toEqual([fighterId]);
    });

    test("lets the table go on after a Reaction to Cleave's hit", () => {
      const table = readiedWizardTable(
        "battle-cleave-hit-reaction-lone",
        {
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        },
        "Greataxe",
        { secondTarget: "uncannyDodgeRogue" },
      );
      const cleaveRoll = cleaveRollAfterDamageReaction(table, []);
      const cleaveDamage = pendingHole(
        table.declineReaction(
          table.answer(
            attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          ),
          "attackHit",
          skeletonId,
        ),
        "rolledDice",
      );
      const damaged = table.answer(damageRollFill(cleaveDamage, 1));
      expect(table.declineReaction(damaged, "afterDamage", wizardId).tag).toBe(
        "settled",
      );
      expect(table.state().combatants.get(skeletonId)?.hp).toBeLessThan(
        table.state().combatants.get(skeletonId)?.maxHp ?? 0,
      );
    });

    test("opens Cleave's own Reaction window after a Reaction to the first hit", () => {
      const table = readiedWizardTable(
        "battle-cleave-hit-reaction-after-first-hit-reaction",
        {
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        },
        "Greataxe",
        {
          firstTarget: "uncannyDodgeRogue",
          secondTarget: "uncannyDodgeRogue",
          readied: false,
        },
      );
      const cleaveRoll = cleaveRollAfterDamageReaction(table, [], {
        declineFirstHit: true,
      });
      const cleaveDamage = pendingHole(
        table.declineReaction(
          table.answer(
            attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          ),
          "attackHit",
          skeletonId,
        ),
        "rolledDice",
      );
      expect(table.answer(damageRollFill(cleaveDamage, 1)).tag).toBe("settled");
      expect(table.state().combatants.get(skeletonId)?.hp).toBeLessThan(
        table.state().combatants.get(skeletonId)?.maxHp ?? 0,
      );
    });

    test("lets Horde Breaker ordered after Cleave be decided after a Reaction to Cleave's hit", () => {
      const table = readiedWizardTable(
        "battle-cleave-hit-reaction-then-horde-breaker",
        {
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...masteryCleaveUnitRefs(),
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        },
        "Greataxe",
        { secondTarget: "uncannyDodgeRogue" },
      );
      const cleaveRoll = cleaveRollAfterDamageReaction(table, [
        "The attack's damage",
        "Use Cleave",
        "Use Horde Breaker",
      ]);
      const cleaveDamage = pendingHole(
        table.declineReaction(
          table.answer(
            attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          ),
          "attackHit",
          skeletonId,
        ),
        "rolledDice",
      );
      const hordeDecision = pendingHole(
        table.declineReaction(
          table.answer(damageRollFill(cleaveDamage, 1)),
          "afterDamage",
          wizardId,
        ),
        "unitFeatureDecision",
      );
      expect(hordeDecision).toMatchObject({ label: "Use Horde Breaker" });
      expect(
        table.answer(unitFeatureDecisionFill(hordeDecision, "decline")).tag,
      ).toBe("settled");
    });

    test("opens Horde Breaker's own Reaction windows after those of Cleave's attack", () => {
      const table = readiedWizardTable(
        "battle-cleave-then-horde-breaker-windows",
        {
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...masteryCleaveUnitRefs(),
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        },
        "Greataxe",
        { secondTarget: "uncannyDodgeRogue" },
      );
      const cleaveRoll = cleaveRollAfterDamageReaction(table, [
        "The attack's damage",
        "Use Cleave",
        "Use Horde Breaker",
      ]);
      const cleaveDamage = pendingHole(
        table.declineReaction(
          table.answer(
            attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          ),
          "attackHit",
          skeletonId,
        ),
        "rolledDice",
      );
      const hordeDecision = pendingHole(
        table.declineReaction(
          table.answer(damageRollFill(cleaveDamage, 1)),
          "afterDamage",
          wizardId,
        ),
        "unitFeatureDecision",
      );
      const hordeTarget = pendingHole(
        table.answer(unitFeatureDecisionFill(hordeDecision, "use")),
        "targetChoice",
      );
      const hordeRoll = pendingHole(
        table.answer(
          targetFill(hordeTarget, skeletonId, [
            attackTargetSpatialFact(
              fighterId,
              skeletonId,
              attackExecutionSelectionForSubjectForTest(table.subject),
            ),
            {
              kind: "hordeBreakerSecondTargetEligible",
              attackerId: fighterId,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(hordeTarget),
              originalTargetId: goblinId,
              secondTargetId: skeletonId,
            },
          ]),
        ),
        "attackRoll",
      );
      const hordeDamage = pendingHole(
        table.declineReaction(
          table.answer(
            attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
          ),
          "attackHit",
          skeletonId,
        ),
        "rolledDice",
      );
      expect(
        table.declineReaction(
          table.answer(damageRollFill(hordeDamage, 1)),
          "afterDamage",
          wizardId,
        ).tag,
      ).toBe("settled");
    });

    test("comes before the Slow decision", () => {
      const table = readiedWizardTable(
        "battle-slow-after-damage-reaction",
        {
          characterUnitRefs: tacticalMasterReplacementUnitRefs(),
          weaponMasteries: longswordWeaponMasterySelections(),
          attack: testLongswordAttack(),
        },
        "Longsword",
      );
      const replacementHole = pendingHole(
        table.answer(
          attackTargetFill(
            attackInitialTargetHole(table.state(), table.subject),
            fighterId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(table.subject),
          ),
        ),
        "unitFeatureDecision",
      );
      const rollHole = pendingHole(
        table.answer(unitFeatureDecisionFill(replacementHole, "slow")),
        "attackRoll",
      );
      const damageHole = pendingHole(
        table.answer(attackRollFill(rollHole, { total: 15, naturalD20: 10 })),
        "rolledDice",
      );
      const afterDecline = table.decline(
        table.answer(damageRollFill(damageHole, 1)),
      );
      expect(pendingHole(afterDecline, "triggeredUseDecision")).toMatchObject({
        label: "Use Slow",
        actorId: fighterId,
      });
    });
  });

  test.each([false, true])(
    "Weapon Mastery Cleave resumes its attack-hit reaction with Heroic Inspiration spend=%s",
    (spendsHeroicInspiration) => {
      const state = startBattleRight({
        battleId: battleId("battle-weapon-mastery-cleave-attack-hit-window"),
        combatants: [
          characterSeed({
            initiative: 20,
            ...(spendsHeroicInspiration
              ? { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }
              : {}),
            characterUnitRefs: masteryCleaveUnitRefs(),
            weaponMasteries: greataxeWeaponMasterySelections(),
            attack: testGreataxeAttack(),
          }),
          statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
          characterSeed({
            combatantId: skeletonId,
            displayName: "Uncanny Second Target",
            initiative: 9,
            attack: null,
            classLevels: [{ className: "rogue", level: 5 }],
            unitFeatures: [
              characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
                { className: "rogue", level: classLevel(5) },
              ]),
            ],
            characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
          }),
        ],
      });
      const subject = fighterAttackSubject(state, "Greataxe");
      const primaryTarget = attackInitialTargetHole(state, subject);
      const primaryRoll = attackRollHoleAfterTarget(
        state,
        primaryTarget,
        subject,
        goblinId,
      );
      const primaryRollValue = {
        total: 15,
        naturalD20: 10,
        ...(spendsHeroicInspiration
          ? {
              d20TestRerolls: [
                {
                  kind: "decline" as const,
                  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                },
              ],
            }
          : {}),
      } satisfies Parameters<typeof attackRollFill>[1] & {
        readonly naturalD20: number;
      };
      const primaryDamage = attackDamageHoleAfterHit(
        state,
        primaryTarget,
        primaryRoll,
        primaryRollValue,
        subject,
        goblinId,
      );
      const primaryFills: BattleFill[] = [
        attackTargetFill(
          primaryTarget,
          fighterId,
          goblinId,
          attackExecutionSelectionForSubjectForTest(subject),
        ),
        attackRollFill(primaryRoll, primaryRollValue),
        damageRollFill(primaryDamage, 1),
      ];
      if (spendsHeroicInspiration) {
        const primaryDamageDecision = requireHole(
          resolveBattleSubject({ state, subject, fills: primaryFills }),
          "heroicInspirationDamageDieDecision",
        );
        primaryFills.push({
          kind: primaryDamageDecision.kind,
          holeId: primaryDamageDecision.holeId,
          value: { kind: "keep" },
        });
      }
      const decision = requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: primaryFills,
        }),
        "unitFeatureDecision",
      );
      const target = requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
        }),
        "targetChoice",
      );
      const targetFillValue = targetFill(target, skeletonId, [
        attackTargetSpatialFact(
          fighterId,
          skeletonId,
          attackExecutionSelectionForSubjectForTest(subject),
        ),
        {
          kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
          attackerId: fighterId,
          firstTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]);
      const cleaveRoll = requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            ...primaryFills,
            unitFeatureDecisionFill(decision, "use"),
            targetFillValue,
          ],
        }),
        "attackRoll",
      );

      const cleaveRollValue: Parameters<typeof attackRollFill>[1] =
        spendsHeroicInspiration
          ? {
              total: 7,
              naturalD20: 2,
              d20TestRerolls: [
                {
                  kind: "reroll",
                  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                  replacement: {
                    total: 15,
                    d20TestRoll: {
                      tag: "single",
                      naturalD20: DieRollResult(10),
                    },
                  },
                },
              ],
            }
          : { total: 15, naturalD20: 10 };
      const awaitingCleaveAttackHit = resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, cleaveRollValue),
        ],
      });

      expect(awaitingCleaveAttackHit).toMatchObject({
        tag: "needsHoles",
        frontier: {
          kind: "interruptDecision",
          trigger: "attackHit",
          decisionHole: {
            kind: "interruptDecision",
            trigger: "attackHit",
          },
        },
        snapshot: {
          combatants: expect.arrayContaining([
            expect.objectContaining({ combatantId: skeletonId, hp: Hp(12) }),
          ]),
        },
      });
      if (awaitingCleaveAttackHit.tag !== "needsHoles") {
        throw new Error(
          `Expected Cleave attack-hit reaction, got ${awaitingCleaveAttackHit.tag}.`,
        );
      }

      expect(
        requireCombatant(awaitingCleaveAttackHit.state, fighterId),
      ).toMatchObject({
        origin: { kind: "character", heroicInspiration: NO_HEROIC_INSPIRATION },
      });
      const afterCleaveHitDecline = resolveBattleInterrupt({
        state: awaitingCleaveAttackHit.state,
        fill: interruptDecisionFill(
          battleFrontierInterruptDecisionForState(
            awaitingCleaveAttackHit.state,
          )!.decisionHole,
          { kind: "decline", responderId: skeletonId },
        ),
      });
      expect(afterCleaveHitDecline).toMatchObject({
        tag: "needsHoles",
        frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
      });
      if (afterCleaveHitDecline.tag !== "needsHoles") {
        throw new Error(
          `Expected Cleave damage roll, got ${afterCleaveHitDecline.tag}.`,
        );
      }
      expect(
        requireCombatant(afterCleaveHitDecline.state, fighterId),
      ).toMatchObject({
        origin: { kind: "character", heroicInspiration: NO_HEROIC_INSPIRATION },
      });
    },
  );

  test("Weapon Mastery Cleave offers melee zero-hit-point disposition for the extra attack", () => {
    const state = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-knock-out"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 1),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const disposition = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          damageRollFill(cleaveDamage, 10),
        ],
      }),
      "attackDamageDisposition",
    );

    expect(disposition).toMatchObject({
      attackerId: fighterId,
      targetId: skeletonId,
      choices: [{ kind: "ordinaryDamage" }, { kind: "knockOut" }],
    });

    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        targetFillValue,
        attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(cleaveDamage, 10),
        attackDamageDispositionFill(disposition, { kind: "knockOut" }),
      ],
    });
    if (result.tag === "invalid") {
      throw new Error(result.message);
    }
    const resolved = requireResolved(result);
    expect(
      withDerivedConditions(resolved.state.combatants.get(skeletonId)),
    ).toMatchObject({
      hp: Hp(1),
      conditions: expect.objectContaining({
        unconscious: true,
        prone: true,
      }),
    });
  });

  test("Weapon Mastery Cleave keeps primary and extra-attack zero-hit-point dispositions independent", () => {
    const state = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-two-dispositions"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryDamageFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 10),
    ];
    const primaryDisposition = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryDamageFills }),
      "attackDamageDisposition",
    );
    expect(primaryDisposition).toMatchObject({
      attackerId: fighterId,
      targetId: goblinId,
      choices: [{ kind: "ordinaryDamage" }, { kind: "knockOut" }],
    });
    const primaryFills = [
      ...primaryDamageFills,
      attackDamageDispositionFill(primaryDisposition, { kind: "knockOut" }),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const cleaveDisposition = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          damageRollFill(cleaveDamage, 10),
        ],
      }),
      "attackDamageDisposition",
    );

    expect(cleaveDisposition).toMatchObject({
      attackerId: fighterId,
      targetId: skeletonId,
      choices: [{ kind: "ordinaryDamage" }, { kind: "knockOut" }],
    });
    expect(cleaveDisposition.holeId).not.toBe(primaryDisposition.holeId);

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
          damageRollFill(cleaveDamage, 10),
          attackDamageDispositionFill(cleaveDisposition, { kind: "knockOut" }),
        ],
      }),
    );
    expect(
      withDerivedConditions(resolved.state.combatants.get(goblinId)),
    ).toMatchObject({
      hp: Hp(1),
      conditions: expect.objectContaining({
        unconscious: true,
        prone: true,
      }),
    });
    expect(
      withDerivedConditions(resolved.state.combatants.get(skeletonId)),
    ).toMatchObject({
      hp: Hp(1),
      conditions: expect.objectContaining({
        unconscious: true,
        prone: true,
      }),
    });
  });

  test("Weapon Mastery Cleave carries a zero-hit-point relationship decision into Dark One's Blessing", () => {
    const { unit: blessingUnit, unitRef: blessingUnitRef } =
      selectedDarkOnesBlessingUnit();
    const session = startBattleSessionRight({
      battleId: battleId("battle-weapon-mastery-cleave-dark-ones-blessing"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "warlock", level: 3 }],
          d20Statistics: testCharacterD20Statistics({ str: 16, cha: 16 }),
          characterUnitRefs: [...masteryCleaveUnitRefs(), blessingUnitRef],
          unitFeatures: [
            characterBattleFeatureInitForTest(blessingUnit, [
              { className: "warlock", level: classLevel(3) },
            ]),
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Dark Blessing Target",
          initiative: 9,
          currentHp: 1,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Greataxe");
    const blessingProcedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      String(blessingUnit.id),
    );
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 1),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const targetFillValue = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const cleaveRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
        ],
      }),
      "attackRoll",
    );
    const cleaveDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFillValue,
          attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const fillsThroughDamage = [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      targetFillValue,
      attackRollFill(cleaveRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(cleaveDamage, 4),
    ];
    const disposition = requireHole(
      resolveBattleSubject({ state, subject, fills: fillsThroughDamage }),
      "attackDamageDisposition",
    );
    const fillsThroughDisposition = [
      ...fillsThroughDamage,
      attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
    ];
    const relationship = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: fillsThroughDisposition,
      }),
      "damageRelationshipDecisions",
    );
    expect(relationship.questions).toEqual([
      expect.objectContaining({
        kind: "enemyZeroHitPointTemporaryHitPoints",
        beneficiaryId: fighterId,
        targetId: skeletonId,
        procedureRef: blessingProcedureRef,
      }),
    ]);
    const relationshipQuestion = relationship.questions[0];
    if (relationshipQuestion === undefined) {
      throw new Error("Expected Dark One's Blessing relationship question.");
    }
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fillsThroughDisposition,
          {
            kind: "damageRelationshipDecisions" as const,
            holeId: relationship.holeId,
            answers: [
              {
                questionId: relationshipQuestion.questionId,
                answer: true,
              },
            ],
          },
        ],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(0));
    expect(resolved.state.combatants.get(fighterId)?.tempHp).toBe(Hp(6));
    expect(
      resolved.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([fighterId]);
  });

  test("Weapon Mastery Cleave rejects ineligible second-target facts and unsupported use", () => {
    const eligibleState = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-rejection"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: masteryCleaveUnitRefs(),
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(eligibleState, "Greataxe");
    const primaryTarget = attackInitialTargetHole(eligibleState, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      eligibleState,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      eligibleState,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFill(primaryDamage, 1),
    ];
    const decision = requireHole(
      resolveBattleSubject({
        state: eligibleState,
        subject,
        fills: primaryFills,
      }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state: eligibleState,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const ineligibleTarget = resolveBattleSubject({
      state: eligibleState,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        targetFill(target, skeletonId, [
          attackTargetSpatialFact(
            fighterId,
            skeletonId,
            attackExecutionSelectionForSubjectForTest(subject),
          ),
        ]),
      ],
    });
    expect(ineligibleTarget).toMatchObject({
      tag: "invalid",
      message:
        "Weapon Mastery Cleave second target must be within 5 feet of the first target and within the attacker's reach.",
    });
    const sameAsPrimaryTarget = resolveBattleSubject({
      state: eligibleState,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        targetFill(target, goblinId, [
          attackTargetSpatialFact(
            fighterId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(subject),
          ),
          {
            kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
            attackerId: fighterId,
            firstTargetId: goblinId,
            secondTargetId: goblinId,
          },
        ]),
      ],
    });
    expect(sameAsPrimaryTarget).toMatchObject({
      tag: "invalid",
      message:
        "Weapon Mastery Cleave second target must be within 5 feet of the first target and within the attacker's reach.",
    });

    const noSelection = resolveBattleSubject({
      state: startBattleRight({
        battleId: battleId("battle-weapon-mastery-cleave-rejection"),
        combatants: [
          characterSeed({
            initiative: 20,
            characterUnitRefs: masteryCleaveUnitRefs(),
            attack: testGreataxeAttack(),
          }),
          statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        ],
      }),
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    });
    expect(noSelection).toMatchObject({
      tag: "invalid",
      message:
        "Weapon Mastery additional weapon attack is only valid after an eligible weapon hit.",
    });
    const noCleaveSupport = resolveBattleSubject({
      state: startBattleRight({
        battleId: battleId("battle-weapon-mastery-cleave-rejection"),
        combatants: [
          characterSeed({
            initiative: 20,
            weaponMasteries: greataxeWeaponMasterySelections(),
            attack: testGreataxeAttack(),
          }),
          statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        ],
      }),
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    });
    expect(noCleaveSupport).toMatchObject({
      tag: "invalid",
      message:
        "Weapon Mastery additional weapon attack is only valid after an eligible weapon hit.",
    });

    const rangedCleaveState = startBattleRight({
      battleId: battleId("battle-weapon-mastery-cleave-ranged-gate"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            ...masteryCleaveUnitRefs(),
            testRangedCleaveLongbowUnitRef(),
          ],
          weaponMasteries: longbowWeaponMasterySelections(),
          attack: testRangedCleaveLongbowAttack(),
          d20Statistics: testCharacterD20Statistics({ str: 16, dex: 16 }),
          ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      ],
    });
    const rangedSubject = fighterAttackSubject(rangedCleaveState, "Longbow");
    const rangedTarget = attackInitialTargetHole(
      rangedCleaveState,
      rangedSubject,
    );
    const rangedRoll = attackRollHoleAfterTarget(
      rangedCleaveState,
      rangedTarget,
      rangedSubject,
      goblinId,
    );
    const rangedDamage = attackDamageHoleAfterHit(
      rangedCleaveState,
      rangedTarget,
      rangedRoll,
      { total: 15, naturalD20: 10 },
      rangedSubject,
      goblinId,
    );
    const rangedAttack = resolveBattleSubject({
      state: rangedCleaveState,
      subject: rangedSubject,
      fills: [
        attackTargetFill(rangedTarget, fighterId, goblinId),
        attackRollFill(rangedRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(rangedDamage, 4),
      ],
    });
    expect(rangedAttack).toMatchObject({ tag: "resolved" });

    const alreadyUsed = resolveBattleSubject({
      state: {
        ...eligibleState,
        currentTurnResources: {
          ...eligibleState.currentTurnResources,
          weaponMasteryCleaveAttackersUsedThisTurn: [fighterId],
        },
      },
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    });
    expect(alreadyUsed).toMatchObject({
      tag: "invalid",
      message:
        "Weapon Mastery additional weapon attack is only valid after an eligible weapon hit.",
    });
  });
});

/**
 * Cleave's damage roll hole after the first attack hits the goblin and Cleave
 * hits the skeleton, with the fills that reach it.
 */
function cleaveDamageHoleAfterPrimaryHit(
  state: BattleState,
  subject: ReturnType<typeof fighterAttackSubject>,
): {
  readonly hole: Extract<BattleHole, { readonly kind: "rolledDice" }>;
  readonly fills: readonly BattleFill[];
} {
  const { result, fills } = cleaveDamageHoleAfterPrimaryHitOrWindow(
    state,
    subject,
  );
  return { hole: requireHole(result, "rolledDice"), fills };
}

/** What Cleave's hit asks for next: its damage, or a Reaction to the hit. */
function cleaveDamageHoleAfterPrimaryHitOrWindow(
  state: BattleState,
  subject: ReturnType<typeof fighterAttackSubject>,
): {
  readonly result: ReturnType<typeof resolveBattleSubject>;
  readonly fills: readonly BattleFill[];
} {
  const primaryTarget = attackInitialTargetHole(state, subject);
  const primaryRoll = attackRollHoleAfterTarget(
    state,
    primaryTarget,
    subject,
    goblinId,
  );
  const hit = { total: 15, naturalD20: 10 } as const;
  const primaryFills = [
    attackTargetFill(
      primaryTarget,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(primaryRoll, hit),
    damageRollFill(
      attackDamageHoleAfterHit(
        state,
        primaryTarget,
        primaryRoll,
        hit,
        subject,
        goblinId,
      ),
      1,
    ),
  ];
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  const used = [...primaryFills, unitFeatureDecisionFill(decision, "use")];
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: used }),
    "targetChoice",
  );
  const targeted = [
    ...used,
    targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget" as const,
        attackerId: fighterId,
        firstTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]),
  ];
  const cleaveRoll = requireHole(
    resolveBattleSubject({ state, subject, fills: targeted }),
    "attackRoll",
  );
  const rolled = [...targeted, attackRollFill(cleaveRoll, hit)];
  return {
    result: resolveBattleSubject({ state, subject, fills: rolled }),
    fills: rolled,
  };
}
test("a mastered Light Club offers Slow only after a hit deals damage", () => {
  const { resolve, beforeRoll, roll } = masteredLightAttack("selected");
  const hit = [...beforeRoll, roll];
  const damageRoll = damageRollFill(requireHole(resolve(hit), "rolledDice"), 2);
  const damage = [...hit, damageRoll];
  const asked = resolve(damage);
  const slow = requireHole(asked, "triggeredUseDecision");
  expect(slow).toMatchObject({
    label: "Use Slow",
    point: { attackRollHoleId: roll.holeId, outcome: "attackDamageDealt" },
  });
  expect(asked.snapshot.combatants).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ combatantId: goblinId, hp: 10 }),
    ]),
  );
  const use = triggeredUseDecisionFill(slow, "use");
  expect(resolve([...beforeRoll, use])).toMatchObject({ tag: "invalid" });
  expect(resolve([...hit, use])).toMatchObject({ tag: "invalid" });
  const applied = requireResolved(resolve([...damage, use]));
  const declined = requireResolved(
    resolve([...damage, triggeredUseDecisionFill(slow, "decline")]),
  );
  for (const settled of [applied, declined]) {
    expect(settled.state.combatants.get(goblinId)?.hp).toBe(8);
    expect(settled.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
  }
  expect(applied.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
    expect.objectContaining({
      kind: "speedModifier",
      overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
    }),
  );
  expect(declined.state.combatants.get(goblinId)?.activeEffects).toEqual([]);

  const unselected = masteredLightAttack("unselected");
  const unselectedHit = [...unselected.beforeRoll, unselected.roll];
  const unselectedDamage = [
    ...unselectedHit,
    damageRollFill(
      requireHole(unselected.resolve(unselectedHit), "rolledDice"),
      2,
    ),
  ];
  expect(unselected.resolve(unselectedDamage)).toMatchObject({
    tag: "resolved",
  });
  expect(unselected.resolve([...unselectedDamage, use])).toMatchObject({
    tag: "invalid",
  });
});

test("a mastered Light Club offers no Slow when its hit deals zero damage", () => {
  const { session, subject, beforeRoll, roll } =
    masteredLightAttack("selected");
  const state = withResistanceEffect(
    session.state,
    goblinId,
    "bludgeoning",
    false,
  );
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state, subject, fills });
  const hit = [...beforeRoll, roll];
  const damage = [
    ...hit,
    damageRollFill(requireHole(resolve(hit), "rolledDice"), 2),
  ];
  const pending = resolve(damage);
  if (pending.tag !== "needsHoles")
    throw new Error("Expected damage reduction after the Light attack hit.");
  const reduction = requireSpellDamageReductionHole(
    battleResolutionHolesForTest(pending),
  );
  const settled = requireResolved(
    resolve([...damage, damageRollFillWithGroups(reduction, [[2]])]),
  );
  expect(settled.state.combatants.get(goblinId)?.hp).toBe(10);
  expect(settled.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
});

test("a Light attack can use Tactical Master to replace Club Slow with Push", () => {
  const { resolve, beforeRoll, roll, pushDisposition } = masteredLightAttack(
    "tactical",
    "push",
  );
  const hit = [...beforeRoll, roll];
  const order = simultaneousEffectOrderFill(
    requireHole(resolve(hit), "simultaneousEffectOrder"),
    ["Use Push", "The attack's damage"],
  );
  const orderedHit = [...hit, order];
  const push = requireHole(resolve(orderedHit), "triggeredUseDecision");
  expect(push).toMatchObject({
    label: "Use Push",
    point: { attackRollHoleId: roll.holeId, outcome: "attackHit" },
  });
  for (const choice of ["use", "decline"] as const) {
    const decided = [...orderedHit, triggeredUseDecisionFill(push, choice)];
    const prefix =
      choice === "use"
        ? [
            ...decided,
            pushedTargetFill(
              requireHole(resolve(decided), "targetChoice"),
              pushDisposition,
            ),
          ]
        : decided;
    const damage = damageRollFill(
      requireHole(resolve(prefix), "rolledDice"),
      2,
    );
    const settled = requireResolved(resolve([...prefix, damage]));
    expect(settled.shovePushes).toEqual(
      choice === "use"
        ? [{ targetId: goblinId, disposition: pushDisposition }]
        : undefined,
    );
  }
});

test("a Light attack can use Tactical Master to replace Club Slow with automatic Sap", () => {
  const { resolve, beforeRoll, roll } = masteredLightAttack("tactical", "sap");
  const hit = [...beforeRoll, roll];
  const settled = requireResolved(
    resolve([
      ...hit,
      damageRollFill(requireHole(resolve(hit), "rolledDice"), 2),
    ]),
  );
  expect(settled.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
    expect.objectContaining({
      kind: "nextAttackRollBySelf",
      mode: "disadvantage",
    }),
  );
});

test.each(["attackDamage", "afterDamage"] as const)(
  "a Light Club Push survives a %s Reaction and damage settles once",
  (reaction) => {
    const { resolve, beforeRoll, roll, pushDisposition, bardId } =
      masteredLightAttack("tactical", "push", reaction);
    const hit = [...beforeRoll, roll];
    const order = simultaneousEffectOrderFill(
      requireHole(resolve(hit), "simultaneousEffectOrder"),
      ["Use Push", "The attack's damage"],
    );
    const orderedHit = [...hit, order];
    const push = requireHole(resolve(orderedHit), "triggeredUseDecision");
    const used = [...orderedHit, triggeredUseDecisionFill(push, "use")];
    const prefix = [
      ...used,
      pushedTargetFill(
        requireHole(resolve(used), "targetChoice"),
        pushDisposition,
      ),
    ];
    const pending = resolve([
      ...prefix,
      damageRollFill(requireHole(resolve(prefix), "rolledDice"), 2),
    ]);
    if (pending.tag !== "needsHoles")
      throw new Error("Expected an interrupt after accepting the Push.");
    const checkpoint = pending.frontier;
    if (checkpoint.kind !== "interruptDecision")
      throw new Error("Expected a Reaction decision frontier.");
    expect(checkpoint.trigger).toBe(reaction);
    expect(pending.state.combatants.get(goblinId)?.hp).toBe(
      reaction === "attackDamage" ? 10 : 8,
    );
    const settled = requireResolved(
      resolveBattleInterrupt({
        state: pending.state,
        fill: interruptDecisionFill(checkpoint.decisionHole, {
          kind: "decline",
          responderId: reaction === "attackDamage" ? bardId : wizardId,
        }),
      }),
    );
    expect(settled.shovePushes).toEqual([
      { targetId: goblinId, disposition: pushDisposition },
    ]);
    expect(settled.state.combatants.get(goblinId)?.hp).toBe(8);
    expect(settled.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
  },
);

test("a Light Club offers Slow after resuming damage without applying the damage twice", () => {
  const { resolve, beforeRoll, roll, bardId, subject, session } =
    masteredLightAttack("selected", undefined, "attackDamage");
  const hit = [...beforeRoll, roll];
  const damage = [
    ...hit,
    damageRollFill(requireHole(resolve(hit), "rolledDice"), 2),
  ];
  const pending = resolve(damage);
  if (
    pending.tag !== "needsHoles" ||
    pending.frontier.kind !== "interruptDecision"
  ) {
    throw new Error("Expected a Reaction before applying attack damage.");
  }
  expect(pending.frontier.trigger).toBe("attackDamage");
  expect(pending.state.combatants.get(goblinId)?.hp).toBe(10);
  const reduction = reactionModifierChoice(
    pending.frontier.choices,
    "Cutting Words",
    "damageRollReduction",
  );
  const reductionHole = reduction.initialHoles[0];
  if (reductionHole === undefined)
    throw new Error("Expected the Cutting Words reduction roll.");
  const prevented = requireResolved(
    resolveBattleInterrupt({
      state: pending.state,
      fill: interruptDecisionFill(pending.frontier.decisionHole, {
        kind: "resolve",
        responderId: bardId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: reduction.modifier.procedureRef,
          modifierKind: "damageRollReduction",
          fills: [
            {
              kind: "rolledDice",
              holeId: reductionHole.holeId,
              value: [rolledDiceGroup([2])],
            },
          ],
        },
      }),
    }),
  );
  expect(prevented.state.combatants.get(goblinId)?.hp).toBe(10);
  expect(prevented.state.combatants.get(goblinId)?.activeEffects).toEqual([]);
  const resumed = resolveBattleInterrupt({
    state: pending.state,
    fill: interruptDecisionFill(pending.frontier.decisionHole, {
      kind: "decline",
      responderId: bardId,
    }),
  });
  if (resumed.tag !== "needsHoles")
    throw new Error("Expected the resumed Light attack to offer Slow.");
  const slow = requireHole(resumed, "triggeredUseDecision");
  expect(slow).toMatchObject({
    label: "Use Slow",
    point: { attackRollHoleId: roll.holeId, outcome: "attackDamageDealt" },
  });
  expect(resumed.state.combatants.get(goblinId)?.hp).toBe(8);
  let currentSession = session;
  let transaction: BattlePendingTransaction | null = null;
  for (const fill of damage) {
    const result = settleBattleRuntimeTransaction({
      session: currentSession,
      transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
    if (result.tag !== "needsHoles")
      throw new Error("Expected the Light attack transaction to remain open.");
    currentSession = result.resolution.session;
    transaction = result.transaction;
  }
  const transactionFrontier = battleFrontierInterruptDecisionForState(
    currentSession.state,
  );
  if (transactionFrontier === null)
    throw new Error("Expected the damage Reaction in the transaction.");
  const transactionalSlow = settleBattleRuntimeTransaction({
    session: currentSession,
    transaction,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(transactionFrontier.decisionHole, {
        kind: "decline",
        responderId: bardId,
      }),
    },
  });
  if (transactionalSlow.tag !== "needsHoles")
    throw new Error("Expected the Light attack transaction to offer Slow.");
  const retained = retainBattleRuntimeContinuation(
    transactionalSlow.resolution.session,
    transactionalSlow.transaction,
  );
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  expect(restoreBattleRuntimeContinuation(retained.success)).toMatchObject({
    _tag: "Success",
  });
  let changedFrames = 0;
  const mismatchedTarget = retained.success.sessions.map((entry) => ({
    ...entry,
    state: {
      ...entry.state,
      interruptStack: entry.state.interruptStack.map((frame) => {
        if (frame.kind !== "primaryAttackFollowUp") return frame;
        changedFrames += 1;
        return {
          ...frame,
          continuation: { ...frame.continuation, firstTargetId: bardId },
        };
      }),
    },
  }));
  expect(changedFrames).toBe(1);
  expect(
    restoreBattleRuntimeContinuation({
      ...retained.success,
      sessions: mismatchedTarget,
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure:
      "Saved pending Battle transaction differs from its replayed predecessor.",
  });

  const answer = (
    fill: Parameters<typeof resolveBattleSubject>[0]["fills"][number],
  ) => resolveBattleSubject({ state: resumed.state, subject, fills: [fill] });
  const use = triggeredUseDecisionFill(slow, "use");
  const repeatedRoll = answer(roll);
  expect(requireHole(repeatedRoll, "triggeredUseDecision")).toEqual(slow);
  expect(repeatedRoll.snapshot).toEqual(resumed.snapshot);
  expect(
    answer({
      ...use,
      holeId: weaponMasteryUseDecisionHoleIdForTest(
        resumed.state,
        fighterId,
        "weaponMasterySlow",
        { attackRollHoleId: roll.holeId, outcome: "attackHit" },
      ),
    }),
  ).toMatchObject({ tag: "invalid" });
  const applied = requireResolved(answer(use));
  expect(
    resolveBattleSubject({ state: applied.state, subject, fills: [use] }),
  ).toMatchObject({ tag: "invalid" });
  const declined = requireResolved(
    answer(triggeredUseDecisionFill(slow, "decline")),
  );
  for (const settled of [applied, declined]) {
    expect(settled.state.combatants.get(goblinId)?.hp).toBe(8);
    expect(settled.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
  }
  expect(applied.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
    expect.objectContaining({
      kind: "speedModifier",
      overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
    }),
  );
  expect(declined.state.combatants.get(goblinId)?.activeEffects).toEqual([]);
});

/**
 * A Greataxe hit on the Goblin for 4 (a 1 and the Strength modifier) and
 * Cleave's hit on the Skeleton for 4, with Resistance against Slashing on
 * the creatures named (spells.md:4632).
 */
function cleaveOnWarded(wardedIds: readonly CombatantId[]) {
  const baseState = startBattleRight({
    battleId: battleId("battle-weapon-mastery-cleave-resistance-die"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: masteryCleaveUnitRefs(),
        weaponMasteries: greataxeWeaponMasterySelections(),
        attack: testGreataxeAttack(),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      statBlockCreatureInit({ combatantId: skeletonId, initiative: 9 }),
    ],
  });
  const state = wardedIds.reduce(
    (warded, id) => withResistanceEffect(warded, id, "slashing", false),
    baseState,
  );
  const subject = fighterAttackSubject(state, "Greataxe");
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills: [...fills] });
  const primaryTarget = attackInitialTargetHole(state, subject);
  const primaryRoll = attackRollHoleAfterTarget(
    state,
    primaryTarget,
    subject,
    goblinId,
  );
  const primaryDamage = attackDamageHoleAfterHit(
    state,
    primaryTarget,
    primaryRoll,
    { total: 15, naturalD20: 10 },
    subject,
    goblinId,
  );
  const primaryHit = [
    attackTargetFill(
      primaryTarget,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
    damageRollFill(primaryDamage, 1),
  ];
  const cleave = (...primary: readonly BattleFill[]) => {
    const decision = unitFeatureDecisionFill(
      requireHole(resolve(...primary), "unitFeatureDecision"),
      "use",
    );
    const targetHole = requireHole(
      resolve(...primary, decision),
      "targetChoice",
    );
    const { targetSpatialFactRequest: request } = targetHole;
    if (request === undefined) throw new Error("Expected Cleave's fact.");
    const target = targetFill(targetHole, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      secondTargetFact(request, skeletonId),
    ]);
    const roll = attackRollFill(
      requireHole(resolve(...primary, decision, target), "attackRoll"),
      { total: 15, naturalD20: 10 },
    );
    const damage = damageRollFill(
      requireHole(resolve(...primary, decision, target, roll), "rolledDice"),
      4,
    );
    return [...primary, decision, target, roll, damage];
  };
  return { resolve, primaryHit, cleave };
}

function resistanceDieOf(result: ReturnType<typeof resolveBattleSubject>) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected the Resistance die: ${result.tag}`);
  return requireSpellDamageReductionHole(battleResolutionHolesForTest(result));
}

test("Cleave's hit asks for the Resistance die of a second target warded against Slashing", () => {
  const { resolve, primaryHit, cleave } = cleaveOnWarded([skeletonId]);
  const hit = cleave(...primaryHit);
  const die = resistanceDieOf(resolve(...hit));
  for (const { wrong, message } of [
    { wrong: [5], message: "filled die roll 5 is outside d4" },
    {
      wrong: [1, 1],
      message: "filled dice count does not match current phase",
    },
  ] as const) {
    expect(
      resolve(...hit, damageRollFillWithGroups(die, [wrong])),
    ).toMatchObject({ tag: "invalid", message });
  }
  const resolved = requireResolved(
    resolve(...hit, damageRollFillWithGroups(die, [[3]])),
  );
  // 10, less 4 Slashing lowered by 3.
  expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(9));
});

test("Cleave's hit asks the second target for its own die after the first target's", () => {
  const { resolve, primaryHit, cleave } = cleaveOnWarded([
    goblinId,
    skeletonId,
  ]);
  const firstDie = resistanceDieOf(resolve(...primaryHit));
  const primary = [...primaryHit, damageRollFillWithGroups(firstDie, [[1]])];
  const hit = cleave(...primary);
  const secondDie = resistanceDieOf(resolve(...hit));
  expect(secondDie.holeId).not.toBe(firstDie.holeId);
  const resolved = requireResolved(
    resolve(...hit, damageRollFillWithGroups(secondDie, [[2]])),
  );
  // 10, less the first hit's 4 Slashing lowered by 1; 10, less Cleave's 4
  // lowered by 2.
  expect(resolved.state.combatants.get(goblinId)?.hp).toBe(Hp(7));
  expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(8));
});
