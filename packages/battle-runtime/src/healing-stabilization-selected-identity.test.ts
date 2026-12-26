import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay healing-stabilization spare_the_dying
// UNIT-IDENTITY-REPLAY: healing-stabilization spare_the_dying doResolveSpareTheDyingStable
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-make-stable
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MAKE_STABLE_LIFECYCLE
import {
  deathSaveStateFailures,
  deathSaveStateIsStable,
  deathSaveStateSuccesses,
} from "@dnd/shared-algebras/death-saves-algebra";

import {
  casterId,
  recordResolvedState,
  spareTheDyingAct,
  spareTheDyingBattle,
  targetId,
} from "./healing-stabilization.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { snapshotBattle, type BattleState } from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";

type HealingStabilizationProjection = {
  readonly targetHp: number;
  readonly targetStable: boolean;
  readonly targetUnconscious: boolean;
  readonly targetDeathSuccesses: number;
  readonly targetDeathFailures: number;
  readonly actionAvailable: boolean;
  readonly lastResult: "init" | "resolved";
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Healing stabilization selected identity replay",
  taskId: "healing-stabilization",
  initialProjection: projectHealingStabilizationState(
    spareTheDyingBattle(),
    "init",
  ),
  expectedInitialProjection: {
    targetHp: 0,
    targetStable: false,
    targetUnconscious: true,
    targetDeathSuccesses: 2,
    targetDeathFailures: 1,
    actionAvailable: true,
    lastResult: "init",
  },
  units: [
    {
      unitId: "spare_the_dying",
      procedures: [
        {
          actionName: "doResolveSpareTheDyingStable",
          projectionAfter: {
            targetHp: 0,
            targetStable: true,
            targetUnconscious: true,
            targetDeathSuccesses: 0,
            targetDeathFailures: 0,
            actionAvailable: false,
            lastResult: "resolved",
          },
          discover: () => {
            const state = spareTheDyingBattle();
            const act = spareTheDyingAct(state);
            const target = requireHole(act.initialHoles, "targetChoice");
            const result = resolveBattleSubject({
              state,
              subject: act.subject,
              fills: [
                spellTargetFill(target, "spare_the_dying", casterId, targetId),
              ],
            });
            return projectHealingStabilizationState(
              recordResolvedState(result),
              "resolved",
            );
          },
        },
      ],
    },
  ],
});
function projectHealingStabilizationState(
  state: BattleState,
  lastResult: HealingStabilizationProjection["lastResult"],
): HealingStabilizationProjection {
  const snapshot = snapshotBattle(state);
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === targetId,
  );
  if (target === undefined) {
    throw new Error("Expected healing stabilization target.");
  }
  if (target.zeroHpLifecycle.policy !== "usesDeathSavingThrows") {
    throw new Error("Expected target with Death Saving Throw lifecycle.");
  }
  return {
    targetHp: target.hp,
    targetStable: deathSaveStateIsStable(target.zeroHpLifecycle.deathSaves),
    targetUnconscious: target.conditions.includes("unconscious"),
    targetDeathSuccesses: deathSaveStateSuccesses(
      target.zeroHpLifecycle.deathSaves,
    ),
    targetDeathFailures: deathSaveStateFailures(
      target.zeroHpLifecycle.deathSaves,
    ),
    actionAvailable: snapshot.turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    lastResult,
  };
}
