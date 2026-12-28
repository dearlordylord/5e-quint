import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L14G-03A-MONK-SLOW-FALL-RUNTIME monk_slow_fall
// UNIT-IDENTITY-REPLAY: L14G-03A-MONK-SLOW-FALL-RUNTIME monk_slow_fall doSlowFallReduceDamage doSlowFallPreventDamage
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.reaction-roll-or-damage-reduction
import { classLevel } from "@dnd/shared/types";
import type {
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  answersFall,
  fallingInSight,
  landed,
} from "./fall-damage.test-support.ts";
import {
  characterBattleFeatureInitForTest,
  battleId,
  characterSeed,
  combatantId,
  hasCondition,
  reactionModifierUnitRefWithProfile,
  startBattleSessionRight,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE } from "./unit-feature-support.ts";

type SlowFallLastResult = "init" | "reducedDamage" | "preventedDamage";
type SlowFallProjection = {
  readonly reactionAvailable: boolean;
  readonly effectiveFallDamage: number;
  readonly fallingProne: boolean;
  readonly lastResult: SlowFallLastResult;
};

const monkId = combatantId("slow-fall-selected-identity-monk");
const slowFallUnitId = "monk_slow_fall";

defineSelectedIdentityReplayWitness({
  describeLabel: "Slow Fall selected identity replay",
  taskId: "L14G-03A-MONK-SLOW-FALL-RUNTIME",
  initialProjection: projectBattleState(
    battleWithSlowFallMonk({ level: 4 }).state,
    0,
    "init",
  ),
  expectedInitialProjection: {
    reactionAvailable: true,
    effectiveFallDamage: 0,
    fallingProne: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: slowFallUnitId,
      procedures: [
        {
          projectionAfter: {
            reactionAvailable: false,
            effectiveFallDamage: 3,
            fallingProne: true,
            lastResult: "reducedDamage",
          },
          actionName: "doSlowFallReduceDamage",
          discover: () =>
            resolveSlowFallScenario({
              level: 5,
              rawFallDamage: 28,
              lastResult: "reducedDamage",
            }),
        },
        {
          projectionAfter: {
            reactionAvailable: false,
            effectiveFallDamage: 0,
            fallingProne: false,
            lastResult: "preventedDamage",
          },
          actionName: "doSlowFallPreventDamage",
          discover: () =>
            resolveSlowFallScenario({
              level: 4,
              rawFallDamage: 18,
              lastResult: "preventedDamage",
            }),
        },
      ],
    },
  ],
});

function resolveSlowFallScenario(input: {
  readonly level: number;
  readonly rawFallDamage: number;
  readonly lastResult: SlowFallLastResult;
}): SlowFallProjection {
  const session = battleWithSlowFallMonk({ level: input.level });
  const slowed = answersFall(fallingInSight(session, monkId), "slows");
  const state = landed(slowed, input.rawFallDamage);
  const before = requireCombatant(session.state, monkId);
  return projectBattleState(
    state,
    Number(before.hp) - Number(requireCombatant(state, monkId).hp),
    input.lastResult,
  );
}

function projectBattleState(
  state: BattleState,
  effectiveFallDamage: number,
  lastResult: SlowFallLastResult,
): SlowFallProjection {
  const monk = requireCombatant(state, monkId);
  return {
    reactionAvailable: monk.reactionAvailable,
    effectiveFallDamage,
    fallingProne: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, monk),
      "prone",
    ),
    lastResult,
  };
}

function battleWithSlowFallMonk(input: {
  readonly level: number;
}): BattleRuntimeSession {
  const unit = unitLibrary.requireUnit(slowFallUnitId);
  return startBattleSessionRight({
    battleId: battleId(`slow-fall-selected-identity-${input.level}`),
    combatants: [
      characterSeed({
        combatantId: monkId,
        displayName: "Monk",
        initiative: 10,
        classLevels: [{ className: "monk", level: input.level }],
        attack: null,
        unitFeatures: [
          characterBattleFeatureInitForTest(unit, [
            { className: "monk", level: classLevel(input.level) },
          ]),
        ],
        characterUnitRefs: [
          reactionModifierUnitRefWithProfile(
            unit.id,
            REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
          ),
        ],
      }),
    ],
  });
}

function requireCombatant(state: BattleState, id: CombatantId) {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${id}.`);
  }
  return combatant;
}
