// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { spendReaction } from "./battle-reducer/interrupt-execution.ts";
import { expectRouteKeepsFromFrightenedSource } from "./frightened.test-support.ts";
import {
  battleResolutionHolesForTest,
  simultaneousEffectOrderFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { castFlyAndAdvanceToCasterTurnForTest } from "./spell-effect-fixture.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L13UG-A18 fighter_remarkable_athlete monk_open_hand_technique paladin_sacred_weapon ranger_hunters_prey rogue_steady_aim wizard_potent_cantrip
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.remarkable-athlete unit-feature.open-hand-technique unit-feature.paladin-sacred-weapon unit-feature.hunters-prey unit-feature.rogue-steady-aim unit-feature.potent-cantrip
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import {
  chromaticOrbUnitId,
  classRogueUnitId,
  fighterRemarkableAthleteUnitId,
  fighterSecondWindUnitId,
  huntersPreyUnsupportedDamageDieUnit,
  huntersPreyUnsupportedFollowUpAttackUnit,
  monkOpenHandTechniqueUnitId,
  paladinSacredWeaponUnitId,
  produceFlameUnitId,
  rangerHuntersPreyUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
  subclassFighterChampionUnitId,
  subclassMonkWarriorOfTheOpenHandUnitId,
  subclassPaladinOathOfDevotionUnitId,
  subclassRangerHunterUnitId,
  subclassWizardEvokerUnitId,
  unitLibrary,
  unitMechanicsVariant,
  wizardPotentCantripUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  battleHuntersPreySupportForUnit,
  battleOpenHandTechniqueSupportForUnit,
  battlePaladinSacredWeaponSupportForUnit,
  battlePotentCantripSupportForUnit,
  battleRemarkableAthleteSupportForUnit,
  battleRogueSteadyAimSupportForUnit,
  battleUnitRefWithSupportProfiles,
  battleId,
  attackRollFill,
  attackTargetFill,
  classLevel,
  combatantId,
  HUNTERS_PREY_SUPPORT_PROFILE,
  movementFeet,
  OPEN_HAND_TECHNIQUE_SUPPORT_PROFILE,
  PALADIN_SACRED_WEAPON_SUPPORT_PROFILE,
  parseSupportedUnitFeatureProfile,
  POTENT_CANTRIP_SUPPORT_PROFILE,
  proficiencyBonus,
  REMARKABLE_ATHLETE_SUPPORT_PROFILE,
  requiredInitiativeRollModeForCombatant,
  movementFill,
  ROGUE_STEADY_AIM_SUPPORT_PROFILE,
  rogueSteadyAimUnitId,
  requireResultHole,
  resolveBattleSubject,
  startBattle,
} from "./unit-profile-admission.test-support.ts";
import {
  battleAttackRollMissToHitReplacementSupportForUnit,
  battleTacticalMasterReplacementSupportForUnit,
  battleUnitSupportProfilesForUnit,
} from "./unit-feature-support.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import {
  characterCreature,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { characterUnitProcedureBindings } from "./character-execution-queries.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  battleFrontierInterruptDecisionForState,
  characterBattleFeatureInitForTest,
  characterAttackSubjectForTest,
  endTurn,
  requireResolved,
  SURFACE_UNIT_RECORD_SCHEMA_NEGATIVE_TEST_TIMEOUT_MILLISECONDS,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

const remarkableAthleteActorId = combatantId("remarkable-athlete-actor");
const remarkableAthleteTargetId = combatantId("remarkable-athlete-target");

function remarkableAthleteRuntimeBattle(input: { readonly selected: boolean }) {
  return remarkableAthleteRuntimeSession(input).state;
}

function remarkableAthleteRuntimeSession(input: {
  readonly selected: boolean;
  readonly withFlySpell?: true;
}) {
  const { unit, unitRef } = remarkableAthleteSelectedUnit();
  const state = startBattle({
    battleId: battleId(
      input.selected
        ? "remarkable-athlete-critical-movement"
        : "remarkable-athlete-critical-movement-unselected",
    ),
    combatants: [
      characterCreature({
        combatantId: remarkableAthleteActorId,
        displayName: "Remarkable Athlete Critical Actor",
        initiative: 18,
        characterUnitRefs: input.selected ? [unitRef] : [],
        classLevels:
          input.withFlySpell === true
            ? [
                { className: "fighter", level: 3 },
                { className: "wizard", level: 5 },
              ]
            : [{ className: "fighter", level: 3 }],
        unitFeatures: input.selected
          ? [
              characterBattleFeatureInitForTest(unit, [
                { className: "fighter", level: classLevel(3) },
              ]),
            ]
          : [],
        ...(input.withFlySpell === true
          ? {
              spellcasting: {
                ...wizardSpellcasting({
                  preparedSpells: [spellRecord("fly")],
                  spellSlots: [{ spellLevel: 3, count: 1 }],
                }),
                spellcastingSource: {
                  tag: "classSpellcasting" as const,
                  className: "wizard" as const,
                  abilityModifier: 3,
                },
              },
            }
          : {}),
      }),
      characterCreature({
        combatantId: remarkableAthleteTargetId,
        displayName: "Remarkable Athlete Critical Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(state)).toBe(true);
  if (Result.isFailure(state)) {
    throw new Error(battleInitializationIssueMessage(state.failure));
  }
  return state.success;
}

function remarkableAthleteRuntimeBattleWithFlySpeed() {
  const session = remarkableAthleteRuntimeSession({
    selected: true,
    withFlySpell: true,
  });
  return castFlyAndAdvanceToCasterTurnForTest({
    session,
    casterId: remarkableAthleteActorId,
    targetId: remarkableAthleteActorId,
  }).state;
}

function remarkableAthleteSelectedUnit() {
  const unit = unitLibrary.requireUnit(fighterRemarkableAthleteUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(Result.isSuccess(unitRef)).toBe(true);
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return { unit, unitRef: unitRef.success };
}

function remarkableAthleteAttackPrefix(
  state: ReturnType<typeof remarkableAthleteRuntimeBattle>,
) {
  const subject = characterAttackSubjectForTest(
    state,
    remarkableAthleteActorId,
    "Unarmed Strike",
  );
  const target = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(
    target,
    remarkableAthleteActorId,
    remarkableAthleteTargetId,
  );
  const attackRoll = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [targetFill] }),
    "attackRoll",
  );
  return { subject, target: targetFill, attackRoll };
}

function remarkableAthleteDecisionFill(
  hole: ReturnType<typeof requireResultHole<"triggeredUseDecision">>,
  value: "use" | "decline",
) {
  return {
    kind: "triggeredUseDecision" as const,
    holeId: hole.holeId,
    value,
  };
}

const remarkableAthleteSupport = {
  kind: REMARKABLE_ATHLETE_SUPPORT_PROFILE,
  remarkableAthlete: {
    abilityCheck: {
      kind: "rollAdvantage",
      ability: "str",
      skill: "athletics",
    },
    criticalHitMovement: {
      trigger: "scoreCriticalHit",
      timing: "immediatelyAfterTrigger",
      distance: { kind: "halfSpeed" },
      opportunityAttacks: "doesNotProvoke",
    },
  },
} as const;

const openHandTechniqueSupport = {
  kind: OPEN_HAND_TECHNIQUE_SUPPORT_PROFILE,
  technique: {
    trigger: {
      on: "attackHit",
      filter: { anyOf: [{ target: "creature", grantedBy: "flurryOfBlows" }] },
    },
    optional: true,
    effectSaveDc: {
      kind: "classFeatureAbilitySaveDc",
      base: 8,
      ability: "wis",
    },
    effects: {
      denyOpportunityAttacks: {
        kind: "denyOpportunityAttacks",
        expires: "startOfTargetNextTurn",
      },
      pushAwayOnFailedSave: {
        kind: "pushAwayOnFailedSave",
        save: { ability: "str" },
        distanceFeet: movementFeet(15),
      },
      applyConditionOnFailedSave: {
        kind: "applyConditionOnFailedSave",
        save: { ability: "dex" },
        condition: "prone",
      },
    },
  },
} as const;

const sacredWeaponSupport = {
  kind: PALADIN_SACRED_WEAPON_SUPPORT_PROFILE,
  sacredWeapon: {
    activationCost: { kind: "standardAction", action: "attack" },
    spends: { resourceUnitId: "paladin_channel_divinity", amount: 1 },
    target: "heldMeleeWeapon",
    duration: {
      unit: "minute",
      amount: 10,
      endsOn: ["useFeatureAgain", "dismissNoAction", "notCarryingWeapon"],
    },
    attackRollBonus: {
      kind: "abilityModifier",
      ability: "cha",
      minimum: 1,
      appliesTo: "imbuedWeaponAttackRolls",
    },
    hitDamageTypeChoice: ["normal", "radiant"],
    light: {
      brightRadiusFeet: movementFeet(20),
      dimAdditionalFeet: movementFeet(20),
    },
  },
} as const;

const huntersPreyWoundedTargetWeaponDamageSupport = {
  kind: HUNTERS_PREY_SUPPORT_PROFILE,
  huntersPrey: {
    kind: "woundedTargetWeaponDamage",
    trigger: {
      on: "attackHit",
      filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
    },
    targetPredicate: "missingAnyHitPoints",
    usageLimit: "oncePerTurn",
    damage: {
      kind: "addAttackDamageDice",
      dice: { dice: 1, dieSize: 8 },
      damageType: "sameAsAttack",
    },
  },
} as const;

const huntersPreyNearbyDifferentTargetSameWeaponAttackSupport = {
  kind: HUNTERS_PREY_SUPPORT_PROFILE,
  huntersPrey: {
    kind: "nearbyDifferentTargetSameWeaponAttack",
    trigger: {
      on: "attackMade",
      filter: { anyOf: [{ attackSource: "weapon", turn: "attackersTurn" }] },
    },
    usageLimit: "oncePerTurn",
    followUpAttack: {
      weapon: "sameWeapon",
      attackRange: "any",
      target: {
        kind: "differentCreatureNearFirstTarget",
        withinFeetOfFirstTarget: movementFeet(5),
        alsoWithin: "weaponRange",
        notAttackedThisTurn: true,
      },
      damageAbilityModifier: "added",
    },
  },
} as const;

const steadyAimSupport = {
  kind: ROGUE_STEADY_AIM_SUPPORT_PROFILE,
  steadyAim: {
    activationCost: { kind: "bonusAction" },
    precondition: "noMovementThisTurn",
    attackRoll: {
      mode: "advantage",
      appliesTo: "nextAttackRollCurrentTurn",
    },
    speed: { kind: "setToZero", until: "endOfCurrentTurn" },
  },
} as const;

const potentCantripSupport = {
  kind: POTENT_CANTRIP_SUPPORT_PROFILE,
  potentCantrip: {
    triggers: [
      { on: "attackMissed", filter: { spellLevel: 0, target: "creature" } },
      {
        on: "savingThrowSucceeded",
        filter: { spellLevel: 0, target: "creature" },
      },
    ],
    damage: "halfSpellDamageIfAny",
    additionalEffect: "none",
  },
} as const;

const admissionCases = [
  {
    unitId: fighterRemarkableAthleteUnitId,
    className: "fighter",
    support: remarkableAthleteSupport,
    supportForUnit: battleRemarkableAthleteSupportForUnit,
    payloadKey: "remarkableAthlete",
  },
  {
    unitId: monkOpenHandTechniqueUnitId,
    className: "monk",
    support: openHandTechniqueSupport,
    supportForUnit: battleOpenHandTechniqueSupportForUnit,
    payloadKey: "technique",
  },
  {
    unitId: paladinSacredWeaponUnitId,
    className: "paladin",
    support: sacredWeaponSupport,
    supportForUnit: battlePaladinSacredWeaponSupportForUnit,
    payloadKey: "sacredWeapon",
  },
  {
    unitId: rogueSteadyAimUnitId,
    className: "rogue",
    support: steadyAimSupport,
    supportForUnit: battleRogueSteadyAimSupportForUnit,
    payloadKey: "steadyAim",
  },
  {
    unitId: wizardPotentCantripUnitId,
    className: "wizard",
    support: potentCantripSupport,
    supportForUnit: battlePotentCantripSupportForUnit,
    payloadKey: "potentCantrip",
  },
] as const;

describe("L13UG-A18 level-3 attack and movement feature admission", () => {
  test("SRD class and subclass records grant the admitted level-3 feature Units", () => {
    expect(
      unitLibrary.requireUnit(subclassFighterChampionUnitId),
    ).toMatchObject({
      kind: "subclass",
      className: "fighter",
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: fighterRemarkableAthleteUnitId },
      ]),
    });
    expect(
      unitLibrary.requireUnit(subclassMonkWarriorOfTheOpenHandUnitId),
    ).toMatchObject({
      kind: "subclass",
      className: "monk",
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: monkOpenHandTechniqueUnitId },
      ]),
    });
    expect(
      unitLibrary.requireUnit(subclassPaladinOathOfDevotionUnitId),
    ).toMatchObject({
      kind: "subclass",
      className: "paladin",
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: paladinSacredWeaponUnitId },
      ]),
    });
    expect(unitLibrary.requireUnit(subclassRangerHunterUnitId)).toMatchObject({
      kind: "subclass",
      className: "ranger",
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: rangerHuntersPreyUnitId },
      ]),
    });
    expect(unitLibrary.requireUnit(classRogueUnitId)).toMatchObject({
      kind: "class",
      className: "rogue",
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: rogueSteadyAimUnitId },
      ]),
    });
    expect(unitLibrary.requireUnit(subclassWizardEvokerUnitId)).toMatchObject({
      kind: "subclass",
      className: "wizard",
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: wizardPotentCantripUnitId },
      ]),
    });
  });

  test("Hunter's Prey selected options project to semantic battle support", () => {
    const unit = unitLibrary.requireUnit(rangerHuntersPreyUnitId);

    expect(
      battleUnitRefWithSupportProfiles({
        unitRef: {
          unitId: unit.id,
          selectedOption: {
            kind: "huntersPrey",
            selection: "woundedTargetWeaponDamage",
          },
        },
        unit,
      }),
    ).toEqual(
      Result.succeed({
        unit: unitLibrary.requireUnit(rangerHuntersPreyUnitId),
        supportProfiles: [huntersPreyWoundedTargetWeaponDamageSupport],
      }),
    );
    expect(
      battleUnitRefWithSupportProfiles({
        unitRef: {
          unitId: unit.id,
          selectedOption: {
            kind: "huntersPrey",
            selection: "nearbyDifferentTargetSameWeaponAttack",
          },
        },
        unit,
      }),
    ).toEqual(
      Result.succeed({
        unit: unitLibrary.requireUnit(rangerHuntersPreyUnitId),
        supportProfiles: [
          huntersPreyNearbyDifferentTargetSameWeaponAttackSupport,
        ],
      }),
    );
    expect(
      battleUnitRefWithSupportProfiles({
        unitRef: { unitId: unit.id },
        unit,
      }),
    ).toEqual(
      Result.fail({
        tag: "battleUnitSupportProfileIssue",
        message:
          "Battle Unit ref ranger_hunters_prey requires a retained Hunter's Prey selection before battle initialization.",
      }),
    );
    expect(battleHuntersPreySupportForUnit(unit)).toBeNull();
    expect(
      battleHuntersPreySupportForUnit(unit, {
        kind: "huntersPrey",
        selection: "nearbyDifferentTargetSameWeaponAttack",
      }),
    ).toEqual(huntersPreyNearbyDifferentTargetSameWeaponAttackSupport);
    expect(
      parseSupportedUnitFeatureProfile(unit, [
        { className: "ranger", level: classLevel(3) },
      ]),
    ).toBeNull();
  });

  test("Unit-ref admission rejects contradictory authored identity and retained selections", () => {
    const huntersPreyUnit = unitLibrary.requireUnit(rangerHuntersPreyUnitId);
    const secondWindUnit = unitLibrary.requireUnit(fighterSecondWindUnitId);

    expect(
      battleUnitRefWithSupportProfiles({
        unitRef: { unitId: secondWindUnit.id },
        unit: huntersPreyUnit,
      }),
    ).toEqual(
      Result.fail({
        tag: "battleUnitSupportProfileIssue",
        message: `Battle Unit ref ${secondWindUnit.id} does not match Unit ${huntersPreyUnit.id}.`,
      }),
    );

    expect(
      battleUnitRefWithSupportProfiles({
        unitRef: {
          unitId: secondWindUnit.id,
          selectedOption: {
            kind: "huntersPrey",
            selection: "woundedTargetWeaponDamage",
          },
        },
        unit: secondWindUnit,
      }),
    ).toEqual(
      Result.fail({
        tag: "battleUnitSupportProfileIssue",
        message: `Battle Unit ref ${secondWindUnit.id} selected Hunter's Prey option requires Hunter's Prey support.`,
      }),
    );
  });

  test.each(admissionCases)(
    "$unitId is admitted and projected deterministically",
    ({ unitId, className, support, supportForUnit, payloadKey }) => {
      const unit = unitLibrary.requireUnit(unitId);
      const payload = (support as Record<string, unknown>)[payloadKey];

      expect(
        battleUnitRefWithSupportProfiles({
          unitRef: { unitId: unit.id },
          unit,
        }),
      ).toEqual(
        Result.succeed({
          unit,
          supportProfiles:
            support.kind === "remarkableAthlete"
              ? [
                  {
                    kind: "passiveInitiativeRollMode",
                    initiative: { kind: "rollAdvantage", roll: "initiative" },
                  },
                  support,
                ]
              : [support],
        }),
      );
      expect(supportForUnit(unit)).toEqual(support);
      expect(
        parseSupportedUnitFeatureProfile(unit, [
          { className, level: classLevel(3) },
        ]),
      ).toEqual(
        expect.objectContaining({
          kind: support.kind,
          unit,
          [payloadKey]: payload,
        }),
      );
    },
  );

  test("Remarkable Athlete projects Initiative and Strength Athletics Advantage from the selected support profile", () => {
    const unit = unitLibrary.requireUnit(fighterRemarkableAthleteUnitId);
    const unitRef = battleUnitRefWithSupportProfiles({
      unitRef: { unitId: unit.id },
      unit,
    });
    expect(Result.isSuccess(unitRef)).toBe(true);
    if (Result.isFailure(unitRef)) {
      throw new Error(unitRef.failure.message);
    }
    const state = startBattle({
      battleId: battleId("remarkable-athlete-roll-modes"),
      combatants: [
        characterCreature({
          combatantId: remarkableAthleteActorId,
          displayName: "Remarkable Athlete Actor",
          initiative: 18,
          characterUnitRefs: [unitRef.success],
          classLevels: [{ className: "fighter", level: 3 }],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "fighter", level: classLevel(3) },
            ]),
          ],
        }),
        characterCreature({
          combatantId: remarkableAthleteTargetId,
          displayName: "Remarkable Athlete Target",
          initiative: 10,
        }),
      ],
    });
    expect(Result.isSuccess(state)).toBe(true);
    if (Result.isFailure(state)) {
      throw new Error(battleInitializationIssueMessage(state.failure));
    }
    expect(
      requiredInitiativeRollModeForCombatant(
        state.success.state,
        remarkableAthleteActorId,
      ),
    ).toBe("advantage");
    expect(
      collectedAbilityCheckRollMode(
        state.success.state,
        remarkableAthleteActorId,
        "str",
        { skill: "athletics" },
      ),
    ).toBe("advantage");
    expect(
      collectedAbilityCheckRollMode(
        state.success.state,
        remarkableAthleteActorId,
        "str",
      ),
    ).toBeUndefined();
    expect(
      collectedAbilityCheckRollMode(
        state.success.state,
        remarkableAthleteActorId,
        "str",
        { skill: "acrobatics" },
      ),
    ).toBeUndefined();
    expect(
      collectedAbilityCheckRollMode(
        state.success.state,
        remarkableAthleteActorId,
        "dex",
        { skill: "athletics" },
      ),
    ).toBeUndefined();
    expect(
      requiredInitiativeRollModeForCombatant(
        state.success.state,
        remarkableAthleteTargetId,
      ),
    ).toBeUndefined();
  });

  test("Remarkable Athlete profile is not executable without the selected support-profile Unit ref", () => {
    const state = startBattle({
      battleId: battleId("remarkable-athlete-unselected"),
      combatants: [
        characterCreature({
          combatantId: remarkableAthleteActorId,
          displayName: "Unselected Remarkable Athlete Actor",
          initiative: 18,
          classLevels: [{ className: "fighter", level: 3 }],
          unitFeatures: [],
        }),
      ],
    });
    expect(Result.isSuccess(state)).toBe(true);
    if (Result.isFailure(state)) {
      throw new Error(battleInitializationIssueMessage(state.failure));
    }

    expect(
      requiredInitiativeRollModeForCombatant(
        state.success.state,
        remarkableAthleteActorId,
      ),
    ).toBeUndefined();
    expect(
      collectedAbilityCheckRollMode(
        state.success.state,
        remarkableAthleteActorId,
        "str",
        { skill: "athletics" },
      ),
    ).toBeUndefined();
  });

  test("Remarkable Athlete support-profile selection alone does not grant Initiative Advantage", () => {
    const { unitRef } = remarkableAthleteSelectedUnit();
    const state = startBattle({
      battleId: battleId("remarkable-athlete-support-only"),
      combatants: [
        characterCreature({
          combatantId: remarkableAthleteActorId,
          displayName: "Support-Only Remarkable Athlete Actor",
          initiative: 18,
          characterUnitRefs: [unitRef],
          classLevels: [{ className: "fighter", level: 3 }],
          unitFeatures: [],
        }),
      ],
    });
    expect(Result.isSuccess(state)).toBe(true);
    if (Result.isFailure(state)) {
      throw new Error(battleInitializationIssueMessage(state.failure));
    }
    const actor = state.success.state.combatants.get(remarkableAthleteActorId);
    if (actor?.origin.kind !== "character") {
      throw new Error("Expected the support-only character execution.");
    }
    expect(
      characterUnitProcedureBindings(actor.origin.execution),
    ).toContainEqual(
      expect.objectContaining({
        procedure: expect.objectContaining({
          kind: "unitSupportProfile",
          execution: expect.objectContaining({
            kind: REMARKABLE_ATHLETE_SUPPORT_PROFILE,
          }),
        }),
      }),
    );

    expect(
      requiredInitiativeRollModeForCombatant(
        state.success.state,
        remarkableAthleteActorId,
      ),
    ).toBeUndefined();
  });

  test("Remarkable Athlete offers immediate half-Speed movement after a selected-profile Critical Hit", () => {
    const state = remarkableAthleteRuntimeBattle({ selected: true });
    const prefix = remarkableAthleteAttackPrefix(state);
    const critical = attackRollFill(prefix.attackRoll, {
      total: 20,
      naturalD20: 20,
    });
    const order = simultaneousEffectOrderFill(
      requireResultHole(
        resolveBattleSubject({
          state: state,
          subject: prefix.subject,
          fills: [prefix.target, critical],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const decision = requireResultHole(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [prefix.target, critical, order],
      }),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Remarkable Athlete",
      choices: ["use", "decline"],
    });

    const movement = requireResultHole(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [
          prefix.target,
          critical,
          order,
          remarkableAthleteDecisionFill(decision, "use"),
        ],
      }),
      "movement",
    );
    expect(movement).toMatchObject({
      label: "Remarkable Athlete movement",
      actorId: remarkableAthleteActorId,
      movementBudgetFeet: movementFeet(15),
      speedKinds: [{ kind: "walk", movementBudgetFeet: movementFeet(15) }],
    });

    const fills = [
      prefix.target,
      critical,
      order,
      remarkableAthleteDecisionFill(decision, "use"),
      movementFill(movement, {
        distanceFeet: 10,
        provokedOpportunityAttacks: [],
      }),
    ];
    const moved = resolveBattleSubject({
      state,
      subject: prefix.subject,
      fills,
    });
    expectRouteKeepsFromFrightenedSource({
      state,
      subject: prefix.subject,
      fills,
      moverId: remarkableAthleteActorId,
      sourceId: remarkableAthleteTargetId,
    });
    expect(moved.tag).not.toBe("invalid");
    if (moved.tag === "resolved") {
      expect(battleFrontierInterruptDecisionForState(moved.state)).toBeNull();
      expect(
        moved.state.combatants.get(remarkableAthleteActorId)?.movementSpentFeet,
      ).toEqual(movementFeet(0));
    }
  });

  test("Remarkable Athlete Critical Hit movement projects represented Speed kinds", () => {
    const state = remarkableAthleteRuntimeBattleWithFlySpeed();
    const prefix = remarkableAthleteAttackPrefix(state);
    const critical = attackRollFill(prefix.attackRoll, {
      total: 20,
      naturalD20: 20,
    });
    const order = simultaneousEffectOrderFill(
      requireResultHole(
        resolveBattleSubject({
          state: state,
          subject: prefix.subject,
          fills: [prefix.target, critical],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const decision = requireResultHole(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [prefix.target, critical, order],
      }),
      "triggeredUseDecision",
    );
    const movement = requireResultHole(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [
          prefix.target,
          critical,
          order,
          remarkableAthleteDecisionFill(decision, "use"),
        ],
      }),
      "movement",
    );
    expect(movement).toMatchObject({
      label: "Remarkable Athlete movement",
      actorId: remarkableAthleteActorId,
      movementBudgetFeet: movementFeet(30),
      speedKinds: [
        { kind: "walk", movementBudgetFeet: movementFeet(15) },
        { kind: "fly", movementBudgetFeet: movementFeet(30) },
      ],
    });

    const actorWithFly = state.combatants.get(remarkableAthleteActorId);
    if (actorWithFly === undefined) {
      throw new Error("Expected Remarkable Athlete actor.");
    }
    const flyEffect = actorWithFly.activeEffects.find(
      (effect) =>
        effect.kind === "specialSpeedGrant" &&
        effect.speedKind === "fly" &&
        effect.sourceCombatantId === remarkableAthleteActorId,
    );
    if (flyEffect === undefined) {
      throw new Error("Expected the resolved Remarkable Athlete Fly effect.");
    }
    const retainedEffects = actorWithFly.activeEffects.filter(
      (effect) => effect.effectRef !== flyEffect.effectRef,
    );
    const stateWithoutFly = {
      ...state,
      combatants: new Map(state.combatants).set(remarkableAthleteActorId, {
        ...actorWithFly,
        concentration: null,
        activeEffects: retainedEffects,
      }),
    };
    expect(
      stateWithoutFly.combatants.get(remarkableAthleteActorId)?.activeEffects,
    ).toEqual(retainedEffects);
    expect(
      resolveBattleSubject({
        state: stateWithoutFly,
        subject: prefix.subject,
        fills: [
          prefix.target,
          critical,
          order,
          remarkableAthleteDecisionFill(decision, "use"),
          movementFill(movement, {
            speedKind: "fly",
            distanceFeet: 20,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });

    const moved = resolveBattleSubject({
      state,
      subject: prefix.subject,
      fills: [
        prefix.target,
        critical,
        order,
        remarkableAthleteDecisionFill(decision, "use"),
        movementFill(movement, {
          speedKind: "fly",
          distanceFeet: 20,
          provokedOpportunityAttacks: [],
        }),
      ],
    });
    expect(moved.tag).not.toBe("invalid");
    if (moved.tag === "resolved") {
      expect(
        moved.state.combatants.get(remarkableAthleteActorId)?.movementSpentFeet,
      ).toEqual(movementFeet(0));
    }
  });

  test("Remarkable Athlete offers immediate movement after a selected-profile spell attack Critical Hit", () => {
    const { unit, unitRef } = remarkableAthleteSelectedUnit();
    const spell = spellRecord(produceFlameUnitId);
    const session = spellBattle({
      cantrips: [spell],
      casterClassLevels: [{ className: "fighter", level: classLevel(3) }],
      casterUnitRefs: [unitRef],
      casterUnitFeatures: [
        characterBattleFeatureInitForTest(unit, [
          { className: "fighter", level: classLevel(3) },
        ]),
      ],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const state = session.state;
    const lit = resolveBattleSubject({
      state,
      subject: bonusSpellAct({ session, spellId: produceFlameUnitId }).subject,
      fills: [],
    });
    expect(lit).toMatchObject({ tag: "resolved" });
    if (lit.tag !== "resolved") {
      throw new Error("Expected Produce Flame held light to resolve.");
    }
    const hurl = spellAct({
      session: battleRuntimeSessionForTest({
        state: lit.state,
        context: session.context,
      }),
      spellId: produceFlameUnitId,
    });
    const target = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const targetFill = spellTargetFill(
      target,
      produceFlameUnitId,
      spellCasterId,
      spellTargetId,
    );
    const attack = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const critical = attackRollFill(attack, {
      total: 20,
      naturalD20: 20,
    });
    const decision = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [targetFill, critical],
      }),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Remarkable Athlete",
    });

    const movement = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [
          targetFill,
          critical,
          remarkableAthleteDecisionFill(decision, "use"),
        ],
      }),
      "movement",
    );
    expect(movement).toMatchObject({
      actorId: spellCasterId,
      movementBudgetFeet: movementFeet(15),
    });
    expect(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [
          targetFill,
          critical,
          remarkableAthleteDecisionFill(decision, "use"),
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "rolledDice" })],
      },
    });
  });

  test("Remarkable Athlete preserves readied spell release state while requesting Critical Hit movement", () => {
    const { unit, unitRef } = remarkableAthleteSelectedUnit();
    const rayOfFrost = spellRecord("ray_of_frost");
    const session = spellBattle({
      cantrips: [rayOfFrost],
      casterSpellcastingSourceClassName: "wizard",
      casterClassLevels: [
        { className: "fighter", level: classLevel(3) },
        { className: "wizard", level: classLevel(1) },
      ],
      casterUnitRefs: [unitRef],
      casterUnitFeatures: [
        characterBattleFeatureInitForTest(unit, [
          { className: "fighter", level: classLevel(3) },
        ]),
      ],
    });
    const castAct = spellAct({ session, spellId: rayOfFrost.id });
    if (castAct.subject.tag !== "actionSpell") {
      throw new Error("Expected a spell Action subject.");
    }
    const readied = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          ...castAct.subject,
          mode: { tag: "ready", trigger: "attackHit" },
        },
        fills: [],
      }),
    );
    const targetTurn = requireResolved(
      endTurn({ state: readied.state, actorId: spellCasterId }),
    );
    const heldSpell = targetTurn.state.readiedSpells.get(spellCasterId);
    if (heldSpell === undefined) {
      throw new Error("Expected the caster to hold the readied spell.");
    }
    const releaseSubject = {
      tag: "runtimeCommand" as const,
      actorId: spellTargetId,
      command: "releaseReadiedSpell" as const,
      readiedSpellCasterId: spellCasterId,
      procedureRef: heldSpell.procedureRef,
    };
    const target = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: releaseSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const targetSelection = spellTargetFill(
      target,
      rayOfFrost.id,
      spellCasterId,
      spellTargetId,
    );
    const attack = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: releaseSubject,
        fills: [targetSelection],
      }),
      "attackRoll",
    );
    const critical = attackRollFill(attack, {
      total: 20,
      naturalD20: 20,
    });

    const awaitingDecision = resolveBattleSubject({
      state: targetTurn.state,
      subject: releaseSubject,
      fills: [targetSelection, critical],
    });
    const decision = requireResultHole(
      awaitingDecision,
      "triggeredUseDecision",
    );

    expect(decision).toMatchObject({
      label: "Remarkable Athlete",
    });
    if (awaitingDecision.tag !== "needsHoles") {
      throw new Error("Expected a Remarkable Athlete decision hole.");
    }
    // The release is the caster's Reaction, spent before its spell asks anything.
    const releasing = spendReaction(targetTurn.state, spellCasterId);
    expect(awaitingDecision.state).toEqual({
      ...releasing,
      subjectResolutionPhase: {
        kind: "subjectContinuation",
        subject: releaseSubject,
      },
    });

    const awaitingMovement = resolveBattleSubject({
      state: targetTurn.state,
      subject: releaseSubject,
      fills: [
        targetSelection,
        critical,
        remarkableAthleteDecisionFill(decision, "use"),
      ],
    });

    const movement = requireResultHole(awaitingMovement, "movement");
    expect(movement).toMatchObject({
      actorId: spellCasterId,
      movementBudgetFeet: movementFeet(15),
    });
    if (awaitingMovement.tag !== "needsHoles") {
      throw new Error("Expected a Remarkable Athlete movement hole.");
    }
    expect(awaitingMovement.state).toEqual({
      ...releasing,
      subjectResolutionPhase: {
        kind: "subjectContinuation",
        subject: releaseSubject,
      },
    });

    const invalidMovement = resolveBattleSubject({
      state: targetTurn.state,
      subject: releaseSubject,
      fills: [
        targetSelection,
        critical,
        remarkableAthleteDecisionFill(decision, "use"),
        movementFill(movement, {
          distanceFeet: 16,
          provokedOpportunityAttacks: [],
        }),
      ],
    });

    expect(invalidMovement).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Movement cost exceeds the combatant's remaining Movement.",
    });
    expect(invalidMovement.snapshot).toEqual(targetTurn.snapshot);
  });

  test("Remarkable Athlete resumes an independent spell attack sequence after Critical Hit movement", () => {
    const { unit, unitRef } = remarkableAthleteSelectedUnit();
    const spell = spellRecord(scorchingRayUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterSpellcastingSourceClassName: "wizard",
      casterProficiencyBonus: proficiencyBonus(3),
      casterClassLevels: [
        { className: "fighter", level: classLevel(3) },
        { className: "wizard", level: classLevel(3) },
      ],
      casterUnitRefs: [unitRef],
      casterUnitFeatures: [
        characterBattleFeatureInitForTest(unit, [
          { className: "fighter", level: classLevel(3) },
        ]),
      ],
    });
    const act = spellAct({
      session,
      spellId: scorchingRayUnitId,
      slotLevel: 2,
    });
    const targets = act.initialHoles.filter(
      (
        hole,
      ): hole is Extract<
        (typeof act.initialHoles)[number],
        {
          readonly kind: "targetChoice";
        }
      > => hole.kind === "targetChoice",
    );
    const targetFills = targets.map((target) =>
      spellTargetFill(target, scorchingRayUnitId, spellCasterId, spellTargetId),
    );
    const attack = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: targetFills,
      }),
      "attackRoll",
    );
    const critical = attackRollFill(attack, {
      total: 26,
      naturalD20: 20,
    });
    const decision = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [...targetFills, critical],
      }),
      "triggeredUseDecision",
    );
    const movement = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          ...targetFills,
          critical,
          remarkableAthleteDecisionFill(decision, "use"),
        ],
      }),
      "movement",
    );

    expect(decision).toMatchObject({
      label: "Remarkable Athlete",
    });
    expect(movement).toMatchObject({
      actorId: spellCasterId,
      movementBudgetFeet: movementFeet(15),
    });
    const damage = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          ...targetFills,
          critical,
          remarkableAthleteDecisionFill(decision, "use"),
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({ critical: true });
    const nextAttack = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          ...targetFills,
          critical,
          remarkableAthleteDecisionFill(decision, "use"),
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
          damageRollFillWithGroups(damage, [[1, 1, 1, 1]]),
        ],
      }),
      "attackRoll",
    );
    expect(nextAttack.holeId).not.toBe(attack.holeId);
  });

  test("Remarkable Athlete offers immediate movement after a chained spell attack Critical Hit", () => {
    const { unit, unitRef } = remarkableAthleteSelectedUnit();
    const spell = spellRecord(chromaticOrbUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
      casterSpellcastingSourceClassName: "wizard",
      casterClassLevels: [
        { className: "fighter", level: classLevel(3) },
        { className: "wizard", level: classLevel(1) },
      ],
      casterUnitRefs: [unitRef],
      casterUnitFeatures: [
        characterBattleFeatureInitForTest(unit, [
          { className: "fighter", level: classLevel(3) },
        ]),
      ],
    });
    const act = spellAct({
      session,
      spellId: chromaticOrbUnitId,
      slotLevel: 1,
    });
    const damageType = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
      "damageTypeChoice",
    );
    const damageTypeFill = damageTypeChoiceFill(damageType, "thunder");
    const target = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [damageTypeFill],
      }),
      "targetChoice",
    );
    const targetFill = spellTargetFill(
      target,
      chromaticOrbUnitId,
      spellCasterId,
      spellTargetId,
    );
    const attack = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [damageTypeFill, targetFill],
      }),
      "attackRoll",
    );
    const critical = attackRollFill(attack, {
      total: 20,
      naturalD20: 20,
    });
    const decision = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [damageTypeFill, targetFill, critical],
      }),
      "triggeredUseDecision",
    );
    const movement = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          damageTypeFill,
          targetFill,
          critical,
          remarkableAthleteDecisionFill(decision, "use"),
        ],
      }),
      "movement",
    );

    expect(decision).toMatchObject({
      label: "Remarkable Athlete",
    });
    expect(movement).toMatchObject({
      actorId: spellCasterId,
      movementBudgetFeet: movementFeet(15),
    });
    const damage = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          damageTypeFill,
          targetFill,
          critical,
          remarkableAthleteDecisionFill(decision, "use"),
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({ critical: true });
  });

  test("Remarkable Athlete critical movement can be declined without leaving a movement hole", () => {
    const state = remarkableAthleteRuntimeBattle({ selected: true });
    const prefix = remarkableAthleteAttackPrefix(state);
    const critical = attackRollFill(prefix.attackRoll, {
      total: 20,
      naturalD20: 20,
    });
    const order = simultaneousEffectOrderFill(
      requireResultHole(
        resolveBattleSubject({
          state: state,
          subject: prefix.subject,
          fills: [prefix.target, critical],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const decision = requireResultHole(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [prefix.target, critical, order],
      }),
      "triggeredUseDecision",
    );
    const declined = resolveBattleSubject({
      state,
      subject: prefix.subject,
      fills: [
        prefix.target,
        critical,
        order,
        remarkableAthleteDecisionFill(decision, "decline"),
      ],
    });
    expect(declined.tag).not.toBe("invalid");
    if (declined.tag === "needsHoles") {
      expect(battleResolutionHolesForTest(declined)).not.toContainEqual(
        expect.objectContaining({ kind: "movement" }),
      );
    }
  });

  test("Remarkable Athlete critical movement rejects excess distance and Opportunity Attack threats", () => {
    const state = remarkableAthleteRuntimeBattle({ selected: true });
    const prefix = remarkableAthleteAttackPrefix(state);
    const critical = attackRollFill(prefix.attackRoll, {
      total: 20,
      naturalD20: 20,
    });
    const order = simultaneousEffectOrderFill(
      requireResultHole(
        resolveBattleSubject({
          state: state,
          subject: prefix.subject,
          fills: [prefix.target, critical],
        }),
        "simultaneousEffectOrder",
      ),
    );
    const decision = requireResultHole(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [prefix.target, critical, order],
      }),
      "triggeredUseDecision",
    );
    const movement = requireResultHole(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [
          prefix.target,
          critical,
          order,
          remarkableAthleteDecisionFill(decision, "use"),
        ],
      }),
      "movement",
    );

    expect(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [
          prefix.target,
          critical,
          order,
          remarkableAthleteDecisionFill(decision, "use"),
          movementFill(movement, {
            distanceFeet: 16,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Movement cost exceeds the combatant's remaining Movement.",
    });
    expect(
      resolveBattleSubject({
        state,
        subject: prefix.subject,
        fills: [
          prefix.target,
          critical,
          order,
          remarkableAthleteDecisionFill(decision, "use"),
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [
              {
                reactorId: remarkableAthleteTargetId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  characterAttackSubjectForTest(
                    state,
                    remarkableAthleteTargetId,
                    "Unarmed Strike",
                  ),
                ),
              },
            ],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Remarkable Athlete movement does not provoke Opportunity Attacks.",
    });
  });

  test("Remarkable Athlete does not offer critical movement for non-critical hits or missing selected profile", () => {
    const selectedState = remarkableAthleteRuntimeBattle({ selected: true });
    const selectedPrefix = remarkableAthleteAttackPrefix(selectedState);
    const nonCritical = resolveBattleSubject({
      state: selectedState,
      subject: selectedPrefix.subject,
      fills: [
        selectedPrefix.target,
        attackRollFill(selectedPrefix.attackRoll, {
          total: 15,
          naturalD20: 10,
        }),
      ],
    });
    expect(nonCritical).not.toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "triggeredUseDecision" })],
      },
    });

    const unselectedState = remarkableAthleteRuntimeBattle({ selected: false });
    const unselectedPrefix = remarkableAthleteAttackPrefix(unselectedState);
    const unselectedCritical = resolveBattleSubject({
      state: unselectedState,
      subject: unselectedPrefix.subject,
      fills: [
        unselectedPrefix.target,
        attackRollFill(unselectedPrefix.attackRoll, {
          total: 20,
          naturalD20: 20,
        }),
      ],
    });
    expect(unselectedCritical).not.toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "triggeredUseDecision" })],
      },
    });
  });

  test("Remarkable Athlete reader rejects malformed Athletics mechanics", () => {
    const remarkableAthlete = unitLibrary.requireUnit(
      fighterRemarkableAthleteUnitId,
    );
    if (
      remarkableAthlete.kind !== "class_feature" ||
      remarkableAthlete.mechanics.family !== "remarkable_athlete"
    ) {
      throw new Error("Expected Remarkable Athlete mechanics.");
    }
    expect(
      battleRemarkableAthleteSupportForUnit(
        unitMechanicsVariant(remarkableAthlete, {
          id: "fighter_remarkable_athlete_wrong_skill",
          mechanics: {
            ...remarkableAthlete.mechanics,
            abilityCheck: {
              ...remarkableAthlete.mechanics.abilityCheck,
              skill: "acrobatics",
            },
          },
        }),
      ),
    ).toBe("unsupported");
  });

  // Each reader acts on the attacks the runtime can describe, so a trigger
  // wider than that isn't admitted.
  test("attack outcome triggers wider than their feature's reader aren't admitted", () => {
    const weaponOnly = {
      kind: "attack_outcome",
      filter: { anyOf: [{ attackSource: "weapon" }] },
    } as const;
    const remarkableAthlete = unitLibrary.requireUnit(
      fighterRemarkableAthleteUnitId,
    );
    const peerlessAim = unitLibrary.requireUnit("feat_boon_of_combat_prowess");
    const huntersPrey = unitLibrary.requireUnit("ranger_hunters_prey");
    const tacticalMaster = unitLibrary.requireUnit("fighter_tactical_master");
    if (
      remarkableAthlete.kind !== "class_feature" ||
      remarkableAthlete.mechanics.family !== "remarkable_athlete" ||
      peerlessAim.kind !== "feat" ||
      peerlessAim.mechanics.family !== "triggered_replacement" ||
      huntersPrey.kind !== "class_feature" ||
      huntersPrey.mechanics.family !== "hunters_prey" ||
      tacticalMaster.kind !== "class_feature" ||
      tacticalMaster.mechanics.family !== "weapon_mastery_property_replacement"
    ) {
      throw new Error("Expected the attack outcome feature mechanics.");
    }
    const [colossusSlayer, hordeBreaker] = huntersPrey.mechanics.options;

    // Remarkable Athlete and Peerless Aim act on any attack, a spell attack
    // too, so they need a trigger that fires for every attack.
    expect(
      battleRemarkableAthleteSupportForUnit(
        unitMechanicsVariant(remarkableAthlete, {
          id: "synthetic_remarkable_athlete_weapon_critical_hit",
          mechanics: {
            ...remarkableAthlete.mechanics,
            criticalHitMovement: {
              ...remarkableAthlete.mechanics.criticalHitMovement,
              trigger: { ...weaponOnly, on: "critical_hit" },
            },
          },
        }),
      ),
    ).toBe("unsupported");
    expect(
      battleAttackRollMissToHitReplacementSupportForUnit(
        unitMechanicsVariant(peerlessAim, {
          id: "synthetic_peerless_aim_weapon_miss",
          mechanics: {
            ...peerlessAim.mechanics,
            trigger: { ...weaponOnly, on: "attack_missed" },
          },
        }),
      ),
    ).toBe("unsupported");
    // Colossus Slayer's damage needs a creature, Horde Breaker's extra attack
    // the attacker's turn and Tactical Master a weapon with a usable mastery.
    expect(
      battleHuntersPreySupportForUnit(
        unitMechanicsVariant(huntersPrey, {
          id: "synthetic_colossus_slayer_any_target",
          mechanics: {
            ...huntersPrey.mechanics,
            options: [
              {
                ...colossusSlayer,
                trigger: { ...weaponOnly, on: "attack_hit" },
              },
              hordeBreaker,
            ],
          },
        }),
      ),
    ).toBe("unsupported");
    expect(
      battleHuntersPreySupportForUnit(
        unitMechanicsVariant(huntersPrey, {
          id: "synthetic_horde_breaker_any_turn",
          mechanics: {
            ...huntersPrey.mechanics,
            options: [
              colossusSlayer,
              {
                ...hordeBreaker,
                trigger: { ...weaponOnly, on: "attack_made" },
              },
            ],
          },
        }),
      ),
    ).toBe("unsupported");
    expect(
      battleTacticalMasterReplacementSupportForUnit(
        unitMechanicsVariant(tacticalMaster, {
          id: "synthetic_tactical_master_any_weapon",
          mechanics: {
            ...tacticalMaster.mechanics,
            trigger: { ...weaponOnly, on: "attack_made" },
          },
        }),
      ),
    ).toBe("unsupported");
  });

  test("Open Hand Technique reader is order-independent and rejects a wrong Push distance", () => {
    const openHandTechnique = unitLibrary.requireUnit(
      monkOpenHandTechniqueUnitId,
    );
    if (
      openHandTechnique.kind !== "class_feature" ||
      openHandTechnique.mechanics.family !== "open_hand_technique"
    ) {
      throw new Error("Expected Open Hand Technique mechanics.");
    }
    const openHandDenyOpportunityAttacks =
      openHandTechnique.mechanics.choices.find(
        (choice) =>
          "effect" in choice &&
          choice.effect.kind === "deny_opportunity_attacks",
      );
    const openHandPushAway = openHandTechnique.mechanics.choices.find(
      (choice) =>
        "save" in choice &&
        "onFail" in choice &&
        choice.save.ability === "str" &&
        choice.onFail.kind === "push_away",
    );
    const openHandApplyProne = openHandTechnique.mechanics.choices.find(
      (choice) =>
        "save" in choice &&
        "onFail" in choice &&
        choice.save.ability === "dex" &&
        choice.onFail.kind === "apply_condition",
    );
    if (
      openHandDenyOpportunityAttacks === undefined ||
      openHandPushAway === undefined ||
      openHandApplyProne === undefined
    ) {
      throw new Error("Expected Open Hand Technique semantic effects.");
    }
    if (!("onFail" in openHandPushAway)) {
      throw new Error("Expected Open Hand Technique push failed-save effect.");
    }

    expect(
      battleOpenHandTechniqueSupportForUnit(
        unitMechanicsVariant(openHandTechnique, {
          id: "monk_open_hand_technique_reordered_effects",
          mechanics: {
            ...openHandTechnique.mechanics,
            choices: [
              openHandApplyProne,
              openHandDenyOpportunityAttacks,
              openHandPushAway,
            ],
          },
        }),
      ),
    ).toEqual(openHandTechniqueSupport);
    expect(
      battleOpenHandTechniqueSupportForUnit(
        unitMechanicsVariant(openHandTechnique, {
          id: "monk_open_hand_technique_wrong_push_distance",
          mechanics: {
            ...openHandTechnique.mechanics,
            choices: [
              openHandDenyOpportunityAttacks,
              {
                ...openHandPushAway,
                onFail: {
                  ...openHandPushAway.onFail,
                  distanceFeet: 10,
                },
              },
              openHandApplyProne,
            ],
          },
        }),
      ),
    ).toBe("unsupported");
  });

  test.each([
    [
      "any Unarmed Strike on a creature",
      [{ attackSource: "unarmed_strike", target: "creature" }],
    ],
    [
      "a Flurry of Blows attack on any target",
      [{ grantedBy: "flurry_of_blows" }],
    ],
    [
      "a Flurry of Blows or Martial Arts Bonus Unarmed Strike",
      [
        { target: "creature", grantedBy: "flurry_of_blows" },
        { target: "creature", grantedBy: "martial_arts_bonus_unarmed_strike" },
      ],
    ],
  ] as const)(
    "Open Hand Technique admission rejects a trigger that fires for %s",
    (_label, anyOf) => {
      const openHandTechnique = unitLibrary.requireUnit(
        monkOpenHandTechniqueUnitId,
      );
      if (
        openHandTechnique.kind !== "class_feature" ||
        openHandTechnique.mechanics.family !== "open_hand_technique"
      ) {
        throw new Error("Expected Open Hand Technique mechanics.");
      }
      const widened = unitMechanicsVariant(openHandTechnique, {
        id: "synthetic_open_hand_technique_widened",
        mechanics: {
          ...openHandTechnique.mechanics,
          trigger: {
            ...openHandTechnique.mechanics.trigger,
            filter: { anyOf },
          },
        },
      });

      expect(battleOpenHandTechniqueSupportForUnit(widened)).toBe(
        "unsupported",
      );
    },
  );

  test("Sacred Weapon schema rejects a mismatched resource owner", () => {
    const sacredWeapon = unitLibrary.requireUnit(paladinSacredWeaponUnitId);
    if (
      sacredWeapon.kind !== "class_feature" ||
      sacredWeapon.mechanics.family !== "sacred_weapon"
    ) {
      throw new Error("Expected Sacred Weapon mechanics.");
    }
    const sacredWeaponMechanics = sacredWeapon.mechanics;
    expect(() =>
      decodeUnitRecordSync({
        ...sacredWeapon,
        id: "synthetic_paladin_sacred_weapon_wrong_resource",
        mechanics: {
          ...sacredWeaponMechanics,
          spends: {
            ...sacredWeaponMechanics.spends,
            resourceUnitId: sacredWeapon.id,
          },
        },
      }),
    ).toThrow();
  });

  test("Hunter's Prey readers reject a Horde Breaker target its host fact does not answer", () => {
    const unsupportedHuntersPrey = huntersPreyUnsupportedFollowUpAttackUnit();
    expect(battleHuntersPreySupportForUnit(unsupportedHuntersPrey)).toBe(
      "unsupported",
    );
  });

  test("Hunter's Prey readers reject an unsupported damage die", () => {
    const unsupportedHuntersPrey = huntersPreyUnsupportedDamageDieUnit();
    expect(battleHuntersPreySupportForUnit(unsupportedHuntersPrey)).toBe(
      "unsupported",
    );
    expect(
      battleUnitSupportProfilesForUnit({ unit: unsupportedHuntersPrey }),
    ).toEqual(
      Result.fail({
        tag: "battleUnitSupportProfileIssue",
        message: `Unsupported battle Hunter's Prey Unit hook: ${unsupportedHuntersPrey.id}.`,
      }),
    );
  });

  test(
    "Steady Aim schema rejects a mismatched speed duration",
    () => {
      const steadyAim = unitLibrary.requireUnit(rogueSteadyAimUnitId);
      if (
        steadyAim.kind !== "class_feature" ||
        steadyAim.mechanics.family !== "steady_aim"
      ) {
        throw new Error("Expected Steady Aim mechanics.");
      }
      const steadyAimMechanics = steadyAim.mechanics;
      expect(() =>
        decodeUnitRecordSync({
          ...steadyAim,
          id: "synthetic_rogue_steady_aim_wrong_speed_duration",
          mechanics: {
            ...steadyAimMechanics,
            speed: {
              ...steadyAimMechanics.speed,
              until: "start_of_next_turn",
            },
          },
        }),
      ).toThrow();
    },
    SURFACE_UNIT_RECORD_SCHEMA_NEGATIVE_TEST_TIMEOUT_MILLISECONDS,
  );

  test(
    "Potent Cantrip schema rejects an outcome that is not a spell outcome and an empty filter",
    () => {
      const potentCantrip = unitLibrary.requireUnit(wizardPotentCantripUnitId);
      if (
        potentCantrip.kind !== "class_feature" ||
        potentCantrip.mechanics.family !== "potent_cantrip"
      ) {
        throw new Error("Expected Potent Cantrip mechanics.");
      }
      const potentCantripMechanics = potentCantrip.mechanics;
      const [missed] = potentCantripMechanics.triggers;
      for (const trigger of [
        { ...missed, on: "attack_hit" },
        { ...missed, filter: {} },
      ]) {
        expect(() =>
          decodeUnitRecordSync({
            ...potentCantrip,
            id: "synthetic_wizard_potent_cantrip_wrong_trigger",
            mechanics: { ...potentCantripMechanics, triggers: [trigger] },
          }),
        ).toThrow();
      }
    },
    SURFACE_UNIT_RECORD_SCHEMA_NEGATIVE_TEST_TIMEOUT_MILLISECONDS,
  );

  test("Potent Cantrip admits only triggers that name a creature target", () => {
    const potentCantrip = unitLibrary.requireUnit(wizardPotentCantripUnitId);
    if (
      potentCantrip.kind !== "class_feature" ||
      potentCantrip.mechanics.family !== "potent_cantrip"
    ) {
      throw new Error("Expected Potent Cantrip mechanics.");
    }
    const [missed, saved] = potentCantrip.mechanics.triggers;
    const withTriggers = (triggers: typeof potentCantrip.mechanics.triggers) =>
      unitMechanicsVariant(potentCantrip, {
        id: "synthetic_wizard_potent_cantrip_any_target",
        mechanics: { ...potentCantrip.mechanics, triggers },
      });
    expect(
      battlePotentCantripSupportForUnit(
        withTriggers([missed, { ...saved, filter: { spellLevel: 0 } }]),
      ),
    ).toBe("unsupported");
    expect(
      battlePotentCantripSupportForUnit(
        withTriggers([{ kind: "spell_outcome", on: "attack_missed" }]),
      ),
    ).toBe("unsupported");
    expect(
      battleUnitSupportProfilesForUnit({
        unit: withTriggers([{ kind: "spell_outcome", on: "attack_missed" }]),
      }),
    ).toEqual(
      Result.fail({
        tag: "battleUnitSupportProfileIssue",
        message:
          "Unsupported battle Potent Cantrip Unit hook: synthetic_wizard_potent_cantrip_any_target.",
      }),
    );
    expect(battlePotentCantripSupportForUnit(withTriggers([saved]))).toEqual({
      kind: "potentCantrip",
      potentCantrip: {
        triggers: [
          {
            on: "savingThrowSucceeded",
            filter: { spellLevel: 0, target: "creature" },
          },
        ],
        damage: "halfSpellDamageIfAny",
        additionalEffect: "none",
      },
    });
  });

  test("level-3 feature readers ignore an unrelated Unit", () => {
    const unrelatedUnit = unitLibrary.requireUnit(fighterSecondWindUnitId);
    for (const { supportForUnit } of admissionCases) {
      expect(supportForUnit(unrelatedUnit)).toBeNull();
    }
  });
});
