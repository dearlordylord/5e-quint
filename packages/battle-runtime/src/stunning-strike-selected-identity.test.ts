// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.stunning-strike
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L5-A12-MONK-STUNNING-STRIKE-BATTLE-RUNTIME monk_stunning_strike
// UNIT-IDENTITY-REPLAY: L5-A12-MONK-STUNNING-STRIKE-BATTLE-RUNTIME monk_stunning_strike doFailedSave doSuccessfulSave doDecline doSecondUseGate
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import type { BattleResolutionResult } from "./index.ts";
import {
  attackRollFill,
  battleId,
  characterSeed,
  discoverBattleActCandidates,
  fighterId,
  goblinId,
  hasCondition,
  monksFocusResource,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  startBattleRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  targetFill,
  testCharacterD20Statistics,
  triggeredUseDecisionFill,
  unitLibrary,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  withSimultaneousEffectOrder,
} from "./battle-runtime.test-support.ts";

type StunningStrikeProjection = {
  readonly targetStunned: boolean;
  readonly targetSpeedHalved: boolean;
  readonly targetAttackAdvantage: boolean;
  readonly focusUsesRemaining: number;
  readonly usedThisTurn: boolean;
  readonly lastResult: string;
};

const stunningStrikeUnit = unitLibrary.requireUnit("monk_stunning_strike");
const stunningStrikeUnitRef = supportedBattleUnitRef(stunningStrikeUnit);

defineSelectedIdentityReplayWitness({
  describeLabel: "Stunning Strike selected identity replay",
  taskId: "L5-A12-MONK-STUNNING-STRIKE-BATTLE-RUNTIME",
  initialProjection: expectedProjection(),
  expectedInitialProjection: {
    targetStunned: false,
    targetSpeedHalved: false,
    targetAttackAdvantage: false,
    focusUsesRemaining: 2,
    usedThisTurn: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: "monk_stunning_strike",
      procedures: [
        {
          projectionAfter: {
            targetStunned: true,
            targetSpeedHalved: false,
            targetAttackAdvantage: false,
            focusUsesRemaining: 1,
            usedThisTurn: true,
            lastResult: "failedSave",
          },
          actionName: "doFailedSave",
          discover: () => projectSave(false, "failedSave"),
        },
        {
          projectionAfter: {
            targetStunned: false,
            targetSpeedHalved: true,
            targetAttackAdvantage: true,
            focusUsesRemaining: 1,
            usedThisTurn: true,
            lastResult: "successfulSave",
          },
          actionName: "doSuccessfulSave",
          discover: () => projectSave(true, "successfulSave"),
        },
        {
          projectionAfter: {
            targetStunned: false,
            targetSpeedHalved: false,
            targetAttackAdvantage: false,
            focusUsesRemaining: 2,
            usedThisTurn: false,
            lastResult: "decline",
          },
          actionName: "doDecline",
          discover: projectDecline,
        },
        {
          projectionAfter: {
            targetStunned: false,
            targetSpeedHalved: false,
            targetAttackAdvantage: false,
            focusUsesRemaining: 1,
            usedThisTurn: true,
            lastResult: "secondUseGate",
          },
          actionName: "doSecondUseGate",
          discover: projectSecondUseGate,
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<StunningStrikeProjection> = {},
): StunningStrikeProjection {
  return {
    targetStunned: false,
    targetSpeedHalved: false,
    targetAttackAdvantage: false,
    focusUsesRemaining: 2,
    usedThisTurn: false,
    lastResult: "init",
    ...overrides,
  };
}

function projectSave(
  succeeded: boolean,
  lastResult: string,
): StunningStrikeProjection {
  const window = stunningStrikeHitWindow();
  const save = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.hitFills,
        triggeredUseDecisionFill(window.decision, "use"),
      ],
    }),
    "savingThrowOutcome",
  );
  return projectResolved(
    requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
          savingThrowOutcomeFill(save, [
            { targetId: goblinId, succeeded, withoutRoll: true as const },
          ]),
        ],
      }),
    ),
    lastResult,
  );
}

function projectDecline(): StunningStrikeProjection {
  const window = stunningStrikeHitWindow();
  return projectResolved(
    requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "decline"),
        ],
      }),
    ),
    "decline",
  );
}

function projectSecondUseGate(): StunningStrikeProjection {
  const state = stunningStrikeBattle({ focusUsesRemaining: 1 });
  const usedState = {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      stunningStrikesUsedThisTurn: [
        {
          attackerId: fighterId,
          procedureRef: stunningStrikeProcedureRef(state),
        },
      ],
    },
  };
  const result = resolveBattleSubjectAfterHit(usedState);
  return projectResolved(requireResolved(result), "secondUseGate");
}

function projectResolved(
  result: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
  lastResult: string,
): StunningStrikeProjection {
  const target = result.state.combatants.get(goblinId);
  if (target === undefined) {
    throw new Error("Expected Stunning Strike target.");
  }
  const procedureRef = stunningStrikeProcedureRef(result.state);
  return expectedProjection({
    targetStunned: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "stunned",
    ),
    targetSpeedHalved: target.activeEffects.some(
      (effect) =>
        effect.kind === "speedModifier" &&
        effect.sourceProcedureRef === procedureRef,
    ),
    targetAttackAdvantage: target.activeEffects.some(
      (effect) =>
        effect.kind === "nextAttackRollAgainstSelf" &&
        effect.sourceProcedureRef === procedureRef &&
        effect.mode === "advantage",
    ),
    focusUsesRemaining: monkFocusUsesRemaining(result.state),
    usedThisTurn: stunningStrikeUsedThisTurn(result.state),
    lastResult,
  });
}

function stunningStrikeHitWindow(state = stunningStrikeBattle()): {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly hitFills: readonly BattleFill[];
  readonly decision: BattleHole;
} {
  const subject = attackSubject(state);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "attackRoll",
  );
  const hitRolledFills = [
    targetFill(target, goblinId),
    attackRollFill(roll, { total: 20, naturalD20: 15 }),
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
    resolveBattleSubject({ state, subject, fills: hitFills }),
    "triggeredUseDecision",
  );
  return { state, subject, hitFills, decision };
}

function resolveBattleSubjectAfterHit(state: BattleState) {
  const subject = attackSubject(state);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "attackRoll",
  );
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      targetFill(target, goblinId),
      attackRollFill(roll, { total: 20, naturalD20: 15 }),
    ],
  });
}

function stunningStrikeBattle(
  input: { readonly focusUsesRemaining?: number } = {},
): BattleState {
  return startBattleRight({
    battleId: battleId("battle-stunning-strike-selected-identity"),
    combatants: [
      characterSeed({
        displayName: "Stunning Strike Monk",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "monk", level: 5 }],
        knownLanguages: ["Common"],
        d20Statistics: testCharacterD20Statistics({ str: 16, wis: 16 }),
        resources: [
          monksFocusResource({ usesRemaining: input.focusUsesRemaining ?? 2 }),
        ],
        characterUnitRefs: [stunningStrikeUnitRef],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

function attackSubject(state: BattleState): BattleSubject {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack",
  );
  if (act === undefined) {
    throw new Error("Expected attack action.");
  }
  return act.subject;
}

function monkFocusUsesRemaining(state: BattleState): number {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Monk character.");
  }
  const focusResourcePoolRef =
    stunningStrikeBinding(state).execution.spends.resourcePoolRef;
  const focus = actor.origin.resources.find(
    (resource) => resource.resourcePoolRef === focusResourcePoolRef,
  );
  if (
    focus === undefined ||
    !("usesRemaining" in focus) ||
    focus.usesRemaining === undefined
  ) {
    throw new Error("Expected Monk Focus resource.");
  }
  return Number(focus.usesRemaining);
}

function stunningStrikeUsedThisTurn(state: BattleState): boolean {
  const procedureRef = stunningStrikeProcedureRef(state);
  return state.currentTurnResources.stunningStrikesUsedThisTurn.some(
    (usage) =>
      usage.attackerId === fighterId && usage.procedureRef === procedureRef,
  );
}

function stunningStrikeProcedureRef(state: BattleState) {
  return stunningStrikeBinding(state).procedureRef;
}

function stunningStrikeBinding(state: BattleState) {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Stunning Strike Monk character.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitSupportProfile" &&
      typeof candidate.procedure.execution === "object" &&
      candidate.procedure.execution.kind === "stunningStrike",
  );
  if (
    binding === undefined ||
    binding.procedure.kind !== "unitSupportProfile" ||
    typeof binding.procedure.execution !== "object" ||
    binding.procedure.execution.kind !== "stunningStrike"
  ) {
    throw new Error("Expected mechanical Stunning Strike procedure binding.");
  }
  return {
    procedureRef: binding.procedureRef,
    execution: binding.procedure.execution.stunningStrike,
  };
}
