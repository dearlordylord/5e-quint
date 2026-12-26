import {
  battleResolutionHolesForTest,
  withHitOrder,
} from "./battle-runtime.test-support.ts";
import { Result } from "effect";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3CF-01-FIGHTER-REMARKABLE-ATHLETE-ROLL-MODES fighter_remarkable_athlete
// UNIT-IDENTITY-REPLAY: L3CF-01-FIGHTER-REMARKABLE-ATHLETE-ROLL-MODES fighter_remarkable_athlete doProjectRemarkableAthleteRollModes
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3CF-02-FIGHTER-REMARKABLE-ATHLETE-CRITICAL-MOVEMENT fighter_remarkable_athlete
// UNIT-IDENTITY-REPLAY: L3CF-02-FIGHTER-REMARKABLE-ATHLETE-CRITICAL-MOVEMENT fighter_remarkable_athlete doProjectRemarkableAthleteRollModes doProjectRemarkableAthleteCriticalMovement
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.remarkable-athlete
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import { classLevel } from "@dnd/shared/types";
import type { BattleHole } from "./index.ts";
import {
  battleId,
  battleUnitRefWithSupportProfiles,
  combatantId,
  fighterRemarkableAthleteUnitId,
  attackRollFill,
  attackTargetFill,
  movementFill,
  requireHole,
  requiredInitiativeRollModeForCombatant,
  resolveBattleSubject,
  startBattle,
  type BattleState,
  unitLibrary,
} from "./unit-profile-admission.test-support.ts";
import { characterCreature } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
} from "./battle-runtime.test-support.ts";

type RollMode = "normal" | "advantage" | "disadvantage";

type RemarkableAthleteProjection = {
  readonly initiativeRollMode: RollMode;
  readonly strengthAthleticsRollMode: RollMode;
  readonly strengthAcrobaticsRollMode: RollMode;
  readonly plainStrengthRollMode: RollMode;
  readonly dexterityAthleticsRollMode: RollMode;
  readonly unselectedStrengthAthleticsRollMode: RollMode;
  readonly criticalMovementOffered: boolean;
  readonly criticalMovementBudgetFeet: number;
  readonly criticalMovementProvokesOpportunityAttacks: boolean;
  readonly criticalMovementAccepted: boolean;
  readonly lastResult: "init" | "projected" | "criticalMovement";
};

const remarkableAthleteActorId = combatantId("remarkable-athlete-mbt-actor");
const unselectedActorId = combatantId("remarkable-athlete-mbt-unselected");
const targetId = combatantId("remarkable-athlete-mbt-target");

defineSelectedIdentityReplayWitness({
  describeLabel: "Remarkable Athlete selected identity replay",
  taskId: "L3CF-02-FIGHTER-REMARKABLE-ATHLETE-CRITICAL-MOVEMENT",
  initialProjection: {
    initiativeRollMode: "normal",
    strengthAthleticsRollMode: "normal",
    strengthAcrobaticsRollMode: "normal",
    plainStrengthRollMode: "normal",
    dexterityAthleticsRollMode: "normal",
    unselectedStrengthAthleticsRollMode: "normal",
    criticalMovementOffered: false,
    criticalMovementBudgetFeet: 0,
    criticalMovementProvokesOpportunityAttacks: false,
    criticalMovementAccepted: false,
    lastResult: "init",
  },
  expectedInitialProjection: {
    initiativeRollMode: "normal",
    strengthAthleticsRollMode: "normal",
    strengthAcrobaticsRollMode: "normal",
    plainStrengthRollMode: "normal",
    dexterityAthleticsRollMode: "normal",
    unselectedStrengthAthleticsRollMode: "normal",
    criticalMovementOffered: false,
    criticalMovementBudgetFeet: 0,
    criticalMovementProvokesOpportunityAttacks: false,
    criticalMovementAccepted: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: fighterRemarkableAthleteUnitId,
      procedures: [
        {
          projectionAfter: {
            initiativeRollMode: "advantage",
            strengthAthleticsRollMode: "advantage",
            strengthAcrobaticsRollMode: "normal",
            plainStrengthRollMode: "normal",
            dexterityAthleticsRollMode: "normal",
            unselectedStrengthAthleticsRollMode: "normal",
            criticalMovementOffered: false,
            criticalMovementBudgetFeet: 0,
            criticalMovementProvokesOpportunityAttacks: false,
            criticalMovementAccepted: false,
            lastResult: "projected",
          },
          actionName: "doProjectRemarkableAthleteRollModes",
          discover: () =>
            projectRemarkableAthleteRollModes(
              remarkableAthleteBattle(),
              "projected",
            ),
        },
        {
          projectionAfter: {
            initiativeRollMode: "normal",
            strengthAthleticsRollMode: "normal",
            strengthAcrobaticsRollMode: "normal",
            plainStrengthRollMode: "normal",
            dexterityAthleticsRollMode: "normal",
            unselectedStrengthAthleticsRollMode: "normal",
            criticalMovementOffered: true,
            criticalMovementBudgetFeet: 15,
            criticalMovementProvokesOpportunityAttacks: false,
            criticalMovementAccepted: true,
            lastResult: "criticalMovement",
          },
          actionName: "doProjectRemarkableAthleteCriticalMovement",
          discover: () =>
            projectRemarkableAthleteCriticalMovement(remarkableAthleteBattle()),
        },
      ],
    },
  ],
});

function remarkableAthleteBattle(): BattleState {
  const unit = unitLibrary.requireUnit(fighterRemarkableAthleteUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const state = startBattle({
    battleId: battleId("remarkable-athlete-selected-identity"),
    combatants: [
      characterCreature({
        combatantId: remarkableAthleteActorId,
        displayName: "Remarkable Athlete MBT Actor",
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
        combatantId: unselectedActorId,
        displayName: "Remarkable Athlete MBT Unselected Actor",
        initiative: 14,
        classLevels: [{ className: "fighter", level: 3 }],
      }),
      characterCreature({
        combatantId: targetId,
        displayName: "Remarkable Athlete MBT Target",
        initiative: 10,
      }),
    ],
  });
  if (Result.isFailure(state)) {
    throw new Error(battleInitializationIssueMessage(state.failure));
  }
  return state.success.state;
}

function projectRemarkableAthleteRollModes(
  state: BattleState,
  lastResult: RemarkableAthleteProjection["lastResult"],
): RemarkableAthleteProjection {
  return {
    initiativeRollMode:
      requiredInitiativeRollModeForCombatant(state, remarkableAthleteActorId) ??
      "normal",
    strengthAthleticsRollMode:
      collectedAbilityCheckRollMode(state, remarkableAthleteActorId, "str", {
        skill: "athletics",
      }) ?? "normal",
    strengthAcrobaticsRollMode:
      collectedAbilityCheckRollMode(state, remarkableAthleteActorId, "str", {
        skill: "acrobatics",
      }) ?? "normal",
    plainStrengthRollMode:
      collectedAbilityCheckRollMode(state, remarkableAthleteActorId, "str") ??
      "normal",
    dexterityAthleticsRollMode:
      collectedAbilityCheckRollMode(state, remarkableAthleteActorId, "dex", {
        skill: "athletics",
      }) ?? "normal",
    unselectedStrengthAthleticsRollMode:
      collectedAbilityCheckRollMode(state, unselectedActorId, "str", {
        skill: "athletics",
      }) ?? "normal",
    criticalMovementOffered: false,
    criticalMovementBudgetFeet: 0,
    criticalMovementProvokesOpportunityAttacks: false,
    criticalMovementAccepted: false,
    lastResult,
  };
}

function projectRemarkableAthleteCriticalMovement(
  state: BattleState,
): RemarkableAthleteProjection {
  const subject = characterAttackSubjectForTest(
    state,
    remarkableAthleteActorId,
    "Unarmed Strike",
  );
  const target = requireHole(
    requireNeedsHoles(resolveBattleSubject({ state, subject, fills: [] })),
    "targetChoice",
  );
  const targetFill = attackTargetFill(
    target,
    remarkableAthleteActorId,
    targetId,
  );
  const attackRoll = requireHole(
    requireNeedsHoles(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
    ),
    "attackRoll",
  );
  const criticalAttackFill = attackRollFill(attackRoll, {
    total: 20,
    naturalD20: 20,
  });
  const hitFills = withHitOrder({
    state,
    subject,
    fills: [targetFill, criticalAttackFill],
  }).fills;
  const decision = requireHole(
    requireNeedsHoles(
      resolveBattleSubject({ state, subject, fills: hitFills }),
    ),
    "triggeredUseDecision",
  );
  const movement = requireHole(
    requireNeedsHoles(
      resolveBattleSubject({
        state,
        subject,
        fills: [...hitFills, triggeredUseDecisionFill(decision, "use")],
      }),
    ),
    "movement",
  );
  const accepted = resolveBattleSubject({
    state,
    subject,
    fills: [
      ...hitFills,
      triggeredUseDecisionFill(decision, "use"),
      movementFill(movement, {
        distanceFeet: 10,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  if (accepted.tag === "invalid") {
    throw new Error(accepted.message);
  }
  return {
    initiativeRollMode: "normal",
    strengthAthleticsRollMode: "normal",
    strengthAcrobaticsRollMode: "normal",
    plainStrengthRollMode: "normal",
    dexterityAthleticsRollMode: "normal",
    unselectedStrengthAthleticsRollMode: "normal",
    criticalMovementOffered: true,
    criticalMovementBudgetFeet: Number(movement.movementBudgetFeet),
    criticalMovementProvokesOpportunityAttacks: false,
    criticalMovementAccepted: true,
    lastResult: "criticalMovement",
  };
}

function requireNeedsHoles(
  result: ReturnType<typeof resolveBattleSubject>,
): readonly BattleHole[] {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles, got ${result.tag}.`);
  }
  return battleResolutionHolesForTest(result);
}

function triggeredUseDecisionFill(
  hole: Extract<BattleHole, { readonly kind: "triggeredUseDecision" }>,
  value: "use" | "decline",
) {
  return {
    kind: "triggeredUseDecision" as const,
    holeId: hole.holeId,
    value,
  };
}
