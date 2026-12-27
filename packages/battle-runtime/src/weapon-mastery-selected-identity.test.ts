import {
  battleResolutionHolesForTest,
  withHitOrder,
} from "./battle-runtime.test-support.ts";
import { expect } from "vitest";
import {
  resolveBattleSubject,
  targetFill,
} from "./battle-runtime.test-support.ts";
import {
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  type WeaponMasteryPropertyUnitId,
  weaponMasteryBattle,
  weaponMasteryPropertyScenarios,
  attackSubject,
  requireHole,
  primaryTargetId,
  attackRollFill,
  savingThrowOutcomeFill,
  unitFeatureDecisionFill,
  secondTargetId,
  attackerId,
  damageRollFill,
  attackAct,
} from "./weapon-mastery-property.test-support.ts";

// UNIT-IDENTITY-EVIDENCE: selected-identity-replay weapon-mastery-properties mastery_sap mastery_topple mastery_cleave
// UNIT-IDENTITY-REPLAY: weapon-mastery-properties mastery_sap doResolveSapMasteryPropertyHit
// UNIT-IDENTITY-REPLAY: weapon-mastery-properties mastery_topple doResolveToppleMasteryPropertyFailedSavingThrow
// UNIT-IDENTITY-REPLAY: weapon-mastery-properties mastery_cleave doResolveCleaveMasteryPropertySecondTargetHit doResolveCleaveMasteryPropertyWithoutSecondTarget
// RAW trace:
// - .references/srd-5.2.1/equipment.md#Mastery Properties defines weapon
//   mastery properties as weapon-carried properties unlocked by a feature.
// - .references/srd-5.2.1/equipment.md#Sap defines the on-hit next attack-roll
//   Disadvantage rider.
// - .references/srd-5.2.1/equipment.md#Topple defines the on-hit Constitution
//   Saving Throw and Prone condition rider.
// - .references/srd-5.2.1/equipment.md#Cleave defines the on-hit optional
//   once-per-turn second melee attack and weapon-damage rider.
// - UBIQUITOUS_LANGUAGE.md: Mastery Property, Weapon Mastery, Attack Roll,
//   Saving Throw, Condition, Rider, and Hit Points.

type WeaponMasteryProjection = {
  readonly primaryTargetHp: number;
  readonly secondTargetHp: number;
  readonly actionAvailable: boolean;
  readonly primaryTargetHasSapEffect: boolean;
  readonly primaryTargetProne: boolean;
  readonly cleaveUsed: boolean;
  readonly lastResult: "init" | "needsHoles" | "resolved";
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Weapon Mastery selected identity replay",
  taskId: "weapon-mastery-properties",
  initialProjection: initialProjection("mastery_sap"),
  expectedInitialProjection: {
    primaryTargetHp: 13,
    secondTargetHp: 13,
    actionAvailable: true,
    primaryTargetHasSapEffect: false,
    primaryTargetProne: false,
    cleaveUsed: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: "mastery_sap",
      procedures: [
        {
          projectionAfter: {
            primaryTargetHp: 9,
            secondTargetHp: 13,
            actionAvailable: false,
            primaryTargetHasSapEffect: true,
            primaryTargetProne: false,
            cleaveUsed: false,
            lastResult: "resolved",
          },
          actionName: "doResolveSapMasteryPropertyHit",
          discover: () => resolveSapMasteryPropertyHit(),
        },
      ],
    },
    {
      unitId: "mastery_topple",
      procedures: [
        {
          projectionAfter: {
            primaryTargetHp: 13,
            secondTargetHp: 13,
            actionAvailable: true,
            primaryTargetHasSapEffect: false,
            primaryTargetProne: true,
            cleaveUsed: false,
            lastResult: "needsHoles",
          },
          actionName: "doResolveToppleMasteryPropertyFailedSavingThrow",
          discover: () => resolveToppleMasteryPropertyFailedSavingThrow(),
        },
      ],
    },
    {
      unitId: "mastery_cleave",
      procedures: [
        {
          projectionAfter: {
            primaryTargetHp: 9,
            secondTargetHp: 9,
            actionAvailable: false,
            primaryTargetHasSapEffect: false,
            primaryTargetProne: false,
            cleaveUsed: true,
            lastResult: "resolved",
          },
          actionName: "doResolveCleaveMasteryPropertySecondTargetHit",
          discover: () => resolveCleaveMasteryPropertySecondTargetHit(),
        },
        {
          projectionAfter: {
            primaryTargetHp: 9,
            secondTargetHp: 13,
            actionAvailable: false,
            primaryTargetHasSapEffect: false,
            primaryTargetProne: false,
            cleaveUsed: false,
            lastResult: "resolved",
          },
          actionName: "doResolveCleaveMasteryPropertyWithoutSecondTarget",
          discover: () => resolveCleaveMasteryPropertyWithoutSecondTarget(),
        },
      ],
    },
  ],
});

function initialProjection(
  unitId: WeaponMasteryPropertyUnitId,
): WeaponMasteryProjection {
  return projectWeaponMasteryState({
    state: weaponMasteryBattle(unitId),
    lastResult: "init",
  });
}

function resolveSapMasteryPropertyHit(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_sap");
  const scenario = weaponMasteryPropertyScenarios.mastery_sap;
  const subject = attackSubject(state, scenario.attackName);
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: primaryHitFills({
        state,
        subject,
        attackName: scenario.attackName,
        damageRoll: 1,
      }),
    }),
  );
}

function resolveToppleMasteryPropertyFailedSavingThrow(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_topple");
  const scenario = weaponMasteryPropertyScenarios.mastery_topple;
  const subject = attackSubject(state, scenario.attackName);
  const target = requireHole(
    discoverAttackHoles(state, subject),
    "targetChoice",
  );
  const targetChoice = targetFill(target, primaryTargetId);
  const attackRoll = requireHole(
    holesAfterFills(state, subject, [targetChoice]),
    "attackRoll",
  );
  const hitFills = withHitOrder({
    state,
    subject,
    fills: [
      targetChoice,
      attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
    ],
  }).fills;
  const decision = requireHole(
    holesAfterFills(state, subject, hitFills),
    "triggeredUseDecision",
  );
  const useTopple: BattleFill = {
    kind: "triggeredUseDecision",
    holeId: decision.holeId,
    value: "use",
  };
  const savingThrow = requireHole(
    holesAfterFills(state, subject, [...hitFills, useTopple]),
    "savingThrowOutcome",
  );
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...hitFills,
        useTopple,
        savingThrowOutcomeFill(savingThrow, primaryTargetId, false),
      ],
    }),
  );
}

function resolveCleaveMasteryPropertyWithoutSecondTarget(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_cleave");
  const { attackName } = weaponMasteryPropertyScenarios.mastery_cleave;
  const subject = attackSubject(state, attackName);
  const primaryFills = primaryHitFills({
    state,
    subject,
    attackName,
    damageRoll: 1,
  });
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  const used = [...primaryFills, unitFeatureDecisionFill(decision, "use")];
  const secondTarget = requireHole(
    resolveBattleSubject({ state, subject, fills: used }),
    "targetChoice",
  );
  expect(secondTarget).toMatchObject({ acceptsDecline: true });
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: [...used, unitFeatureDecisionFill(secondTarget, "decline")],
    }),
  );
}

function resolveCleaveMasteryPropertySecondTargetHit(): WeaponMasteryProjection {
  const state = weaponMasteryBattle("mastery_cleave");
  const scenario = weaponMasteryPropertyScenarios.mastery_cleave;
  const subject = attackSubject(state, scenario.attackName);
  const primaryFills = primaryHitFills({
    state,
    subject,
    attackName: scenario.attackName,
    damageRoll: 1,
  });
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  const secondTarget = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    }),
    "targetChoice",
  );
  const secondTargetFill = targetFill(secondTarget, secondTargetId);
  const cleaveAttackRoll = requireHole(
    holesAfterFills(state, subject, [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      secondTargetFill,
    ]),
    "attackRoll",
  );
  const cleaveDamage = requireHole(
    holesAfterFills(state, subject, [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      secondTargetFill,
      attackRollFill(cleaveAttackRoll, { total: 15, naturalD20: 10 }),
    ]),
    "rolledDice",
  );
  return resultProjection(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        attackRollFill(cleaveAttackRoll, { total: 15, naturalD20: 10 }),
        damageRollFill(cleaveDamage, 4),
      ],
    }),
  );
}

function resultProjection(
  result: BattleResolutionResult,
): WeaponMasteryProjection {
  if (result.tag !== "resolved" && result.tag !== "needsHoles") {
    throw new Error(`Unexpected Weapon Mastery resolution: ${result.reason}`);
  }
  return projectWeaponMasteryState({
    state: result.state,
    lastResult: result.tag,
  });
}

function primaryHitFills(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >;
  readonly attackName: string;
  readonly damageRoll: number;
}): readonly BattleFill[] {
  const target = requireHole(
    discoverAttackHoles(input.state, input.subject),
    "targetChoice",
  );
  const targetChoice = targetFill(target, primaryTargetId);
  const attackRoll = requireHole(
    holesAfterFills(input.state, input.subject, [targetChoice]),
    "attackRoll",
  );
  const damageRoll = requireHole(
    holesAfterFills(input.state, input.subject, [
      targetChoice,
      attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
    ]),
    "rolledDice",
  );
  return [
    targetChoice,
    attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
    damageRollFill(damageRoll, input.damageRoll),
  ];
}

function discoverAttackHoles(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
): readonly BattleHole[] {
  return attackAct(state, subject).initialHoles;
}

function holesAfterFills(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
  fills: readonly BattleFill[],
): readonly BattleHole[] {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected attack fills to request more holes.");
  }
  return battleResolutionHolesForTest(result);
}

function projectWeaponMasteryState(input: {
  readonly state: BattleState;
  readonly lastResult: WeaponMasteryProjection["lastResult"];
}): WeaponMasteryProjection {
  const snapshot = snapshotBattle(input.state);
  const primaryTarget = snapshot.combatants.find(
    (combatant) => combatant.combatantId === primaryTargetId,
  );
  const secondTarget = snapshot.combatants.find(
    (combatant) => combatant.combatantId === secondTargetId,
  );
  const primaryTargetState = input.state.combatants.get(primaryTargetId);
  const attacker = input.state.combatants.get(attackerId);
  const sapProcedureRef =
    attacker?.origin.kind === "character"
      ? attacker.origin.execution.procedureBindings.find(
          (binding) =>
            binding.procedure.kind === "unitSupportProfile" &&
            typeof binding.procedure.execution === "object" &&
            binding.procedure.execution.kind ===
              WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
        )?.procedureRef
      : undefined;
  if (
    primaryTarget === undefined ||
    secondTarget === undefined ||
    primaryTargetState === undefined
  ) {
    throw new Error("Expected Weapon Mastery selected identity combatants.");
  }
  return {
    primaryTargetHp: primaryTarget.hp,
    secondTargetHp: secondTarget.hp,
    actionAvailable: snapshot.turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    primaryTargetHasSapEffect: primaryTargetState.activeEffects.some(
      (effect) =>
        effect.kind === "nextAttackRollBySelf" &&
        "sourceProcedureRef" in effect &&
        effect.sourceProcedureRef === sapProcedureRef,
    ),
    primaryTargetProne: primaryTarget.conditions.includes("prone"),
    cleaveUsed:
      input.state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn.includes(
        attackerId,
      ),
    lastResult: input.lastResult,
  };
}
