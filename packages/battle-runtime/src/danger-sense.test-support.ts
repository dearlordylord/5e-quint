// The Danger Sense battles shared by the identity table and the route replay.
import { Result } from "effect";
import { characterCreature } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  applyCondition,
  barbarianDangerSenseUnitId,
  battleCreatureStateWithKnockOutPreservedConditions,
  battleId,
  battleUnitRefWithSupportProfiles,
  classLevel,
  spellCasterId,
  spellTargetId,
  startBattle,
  unitLibrary,
} from "./unit-profile-admission.test-support.ts";
import { characterBattleFeatureInitForTest } from "./battle-runtime.test-support.ts";
import type { BattleState } from "./unit-profile-admission.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

/** A Barbarian and a caster. Danger Sense comes at level 2 (classes.md, Barbarian). */
export function dangerSenseBattle(barbarianLevel: 1 | 2 = 2): BattleState {
  const classLevels = [
    { className: "barbarian", level: classLevel(barbarianLevel) },
  ] as const;
  const unit = unitLibrary.requireUnit(barbarianDangerSenseUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const result = startBattle({
    battleId: battleId("b4-danger-sense-selected-identity"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Caster",
        initiative: 20,
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Danger Sense Barbarian",
        initiative: 10,
        classLevels,
        ...(barbarianLevel === 1
          ? {}
          : {
              unitFeatures: [
                characterBattleFeatureInitForTest(unit, classLevels),
              ],
              characterUnitRefs: [unitRef.success],
            }),
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

export function incapacitatedDangerSenseBattle(): BattleState {
  const state = dangerSenseBattle();
  const target = state.combatants.get(spellTargetId);
  if (target === undefined) {
    throw new Error("Expected Danger Sense target combatant.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(spellTargetId, {
      ...battleCreatureStateWithKnockOutPreservedConditions(
        target,
        applyCondition(target.standaloneConditions, "incapacitated"),
      ),
    }),
  };
}
