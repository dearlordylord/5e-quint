// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.open-hand-technique
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-06-MONK-OPEN-HAND-TECHNIQUE-RUNTIME monk_open_hand_technique
// UNIT-IDENTITY-REPLAY: L3PUTB-06-MONK-OPEN-HAND-TECHNIQUE-RUNTIME monk_open_hand_technique doDecline doDenyOpportunityAttacks doPushAwaySaveSucceeded doPushAwaySaveFailed doApplyProneSaveSucceeded doApplyProneSaveFailed doRejectNonFlurry doRejectPushTooFar doRejectApplyPronePushDisposition
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import { battleTablePositionId } from "./index.ts";
import type { BattleResolutionResult } from "./index.ts";
import type { BattleShovePushOutcome } from "./battle-state-execution.ts";
import {
  attackRollFill,
  battleId,
  characterSeed,
  discoverBattleActCandidates,
  fighterAttackSubject,
  fighterId,
  goblinId,
  hasCondition,
  monksFocusResource,
  movementFeet,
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

type OpenHandTechniqueProjection = {
  readonly targetOpportunityAttackDenied: boolean;
  readonly targetProne: boolean;
  readonly pushDistanceFeet: number;
  readonly lastResult: string;
  readonly lastInvalidReason: string;
};

const openHandTechniqueUnit = unitLibrary.requireUnit(
  "monk_open_hand_technique",
);
const openHandTechniqueUnitRef = supportedBattleUnitRef(openHandTechniqueUnit);

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Open Hand Technique selected identity replay",
  taskId: "L3PUTB-06-MONK-OPEN-HAND-TECHNIQUE-RUNTIME",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-open-hand-technique.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: {
      Init: "init",
      Decline: "decline",
      DenyOpportunityAttacks: "denyOpportunityAttacks",
      PushAwaySaveSucceeded: "pushAwaySaveSucceeded",
      PushAwaySaveFailed: "pushAwaySaveFailed",
      ApplyProneSaveSucceeded: "applyProneSaveSucceeded",
      ApplyProneSaveFailed: "applyProneSaveFailed",
      RejectNonFlurry: "rejectNonFlurry",
      RejectPushTooFar: "rejectPushTooFar",
      RejectApplyPronePushDisposition: "rejectApplyPronePushDisposition",
    },
  },
  projectionSchema: {
    targetOpportunityAttackDenied: "bool",
    targetProne: "bool",
    pushDistanceFeet: "int",
    lastResult: "variant",
    lastInvalidReason: "str",
  },
  initialProjection: expectedProjection(),
  witnessInvalidScenarioReasons: {
    rejectNonFlurry: "invalidFill",
    rejectPushTooFar: "invalidFill",
    rejectApplyPronePushDisposition: "invalidFill",
  },
  units: [
    {
      unitId: "monk_open_hand_technique",
      procedures: [
        {
          actionName: "doDecline",
          discover: () => projectChoice("decline", "decline"),
        },
        {
          actionName: "doDenyOpportunityAttacks",
          discover: () =>
            projectChoice("denyOpportunityAttacks", "denyOpportunityAttacks"),
        },
        {
          actionName: "doPushAwaySaveSucceeded",
          discover: () =>
            projectSaveChoice(
              "pushAwayOnFailedSave",
              true,
              "pushAwaySaveSucceeded",
            ),
        },
        {
          actionName: "doPushAwaySaveFailed",
          discover: () =>
            projectSaveChoice(
              "pushAwayOnFailedSave",
              false,
              "pushAwaySaveFailed",
              openHandPush(10),
            ),
        },
        {
          actionName: "doApplyProneSaveSucceeded",
          discover: () =>
            projectSaveChoice(
              "applyConditionOnFailedSave",
              true,
              "applyProneSaveSucceeded",
            ),
        },
        {
          actionName: "doApplyProneSaveFailed",
          discover: () =>
            projectSaveChoice(
              "applyConditionOnFailedSave",
              false,
              "applyProneSaveFailed",
            ),
        },
        {
          actionName: "doRejectNonFlurry",
          discover: projectRejectNonFlurry,
        },
        {
          actionName: "doRejectPushTooFar",
          discover: projectRejectPushTooFar,
        },
        {
          actionName: "doRejectApplyPronePushDisposition",
          discover: projectRejectApplyPronePushDisposition,
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<OpenHandTechniqueProjection> = {},
): OpenHandTechniqueProjection {
  return {
    targetOpportunityAttackDenied: false,
    targetProne: false,
    pushDistanceFeet: 0,
    lastResult: "init",
    lastInvalidReason: "",
    ...overrides,
  };
}

function projectChoice(
  choice: "denyOpportunityAttacks" | "decline",
  lastResult: string,
): OpenHandTechniqueProjection {
  const window = openHandTechniqueHitWindow();
  return projectResult(
    requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, choice),
        ],
      }),
    ),
    lastResult,
  );
}

function projectSaveChoice(
  choice: "pushAwayOnFailedSave" | "applyConditionOnFailedSave",
  succeeded: boolean,
  lastResult: string,
  push?: BattleShovePushOutcome,
): OpenHandTechniqueProjection {
  const window = openHandTechniqueHitWindow();
  const save = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.hitFills,
        triggeredUseDecisionFill(window.decision, choice),
      ],
    }),
    "savingThrowOutcome",
  );
  return projectResult(
    requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, choice),
          openHandSavingThrowFill(save, succeeded, push),
        ],
      }),
    ),
    lastResult,
  );
}

function projectRejectNonFlurry(): OpenHandTechniqueProjection {
  const flurry = openHandTechniqueHitWindow();
  const state = openHandTechniqueBattle();
  const subject: BattleSubject = fighterAttackSubject(state, "Longsword");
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
  const result = resolveBattleSubject({
    state,
    subject,
    fills: [
      targetFill(target, goblinId),
      attackRollFill(roll, { total: 20, naturalD20: 15 }),
      triggeredUseDecisionFill(flurry.decision, "denyOpportunityAttacks"),
    ],
  });
  return expectedProjection({
    lastResult: "rejectNonFlurry",
    lastInvalidReason: result.tag === "invalid" ? result.reason : "notInvalid",
  });
}

function projectRejectPushTooFar(): OpenHandTechniqueProjection {
  const window = openHandTechniqueHitWindow();
  const save = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.hitFills,
        triggeredUseDecisionFill(window.decision, "pushAwayOnFailedSave"),
      ],
    }),
    "savingThrowOutcome",
  );
  const result = resolveBattleSubject({
    state: window.state,
    subject: window.subject,
    fills: [
      ...window.hitFills,
      triggeredUseDecisionFill(window.decision, "pushAwayOnFailedSave"),
      openHandSavingThrowFill(save, false, openHandPush(20)),
    ],
  });
  return expectedProjection({
    lastResult: "rejectPushTooFar",
    lastInvalidReason: result.tag === "invalid" ? result.reason : "notInvalid",
  });
}

function projectRejectApplyPronePushDisposition(): OpenHandTechniqueProjection {
  const window = openHandTechniqueHitWindow();
  const save = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.hitFills,
        triggeredUseDecisionFill(window.decision, "applyConditionOnFailedSave"),
      ],
    }),
    "savingThrowOutcome",
  );
  const result = resolveBattleSubject({
    state: window.state,
    subject: window.subject,
    fills: [
      ...window.hitFills,
      triggeredUseDecisionFill(window.decision, "applyConditionOnFailedSave"),
      openHandSavingThrowFill(save, false, openHandPush(10)),
    ],
  });
  return expectedProjection({
    lastResult: "rejectApplyPronePushDisposition",
    lastInvalidReason: result.tag === "invalid" ? result.reason : "notInvalid",
  });
}

function projectResult(
  result: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
  lastResult: string,
): OpenHandTechniqueProjection {
  const target = result.state.combatants.get(goblinId);
  if (target === undefined) {
    throw new Error("Expected Open Hand target.");
  }
  const openHandTechniqueRef = openHandTechniqueProcedureRef(result.state);
  return expectedProjection({
    targetOpportunityAttackDenied: target.activeEffects.some(
      (effect) =>
        effect.kind === "opportunityAttackDenied" &&
        "sourceProcedureRef" in effect &&
        effect.sourceProcedureRef === openHandTechniqueRef &&
        effect.sourceCombatantId === fighterId,
    ),
    targetProne: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "prone",
    ),
    pushDistanceFeet: Number(
      result.shovePushes?.[0]?.disposition.distanceFeet ?? 0,
    ),
    lastResult,
  });
}

/** The monk's Open Hand Technique procedure, the denial's source. */
function openHandTechniqueProcedureRef(state: BattleState) {
  const monk = state.combatants.get(fighterId);
  const binding =
    monk?.origin.kind === "character"
      ? monk.origin.execution.procedureBindings.find(
          ({ procedure }) =>
            (procedure.kind === "unitSupportProfile" ||
              procedure.kind === "unitFeature") &&
            typeof procedure.execution === "object" &&
            procedure.execution.kind === "openHandTechnique",
        )
      : undefined;
  if (binding === undefined) {
    throw new Error("Expected the monk's Open Hand Technique procedure.");
  }
  return binding.procedureRef;
}

function openHandTechniqueHitWindow(): {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly hitFills: readonly BattleFill[];
  readonly decision: BattleHole;
} {
  const activated = activateFlurryOfBlows(openHandTechniqueBattle());
  const subject = openHandSubject(
    activated.state,
    (candidate) => candidate.tag === "monkFocusFlurryOfBlowsStrike",
  );
  const target = requireHole(
    resolveBattleSubject({ state: activated.state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state: activated.state,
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
      state: activated.state,
      subject: subject,
      fills: hitRolledFills,
    }),
    hitRolledFills,
  );
  const decision = requireHole(
    resolveBattleSubject({
      state: activated.state,
      subject,
      fills: hitFills,
    }),
    "triggeredUseDecision",
  );
  return { state: activated.state, subject, hitFills, decision };
}

function activateFlurryOfBlows(state: BattleState) {
  const subject = openHandSubject(
    state,
    (candidate) =>
      candidate.tag === "monkFocusOption" &&
      candidate.option === "flurryOfBlows",
  );
  return requireResolved(resolveBattleSubject({ state, subject, fills: [] }));
}

function openHandTechniqueBattle(): BattleState {
  return startBattleRight({
    battleId: battleId("battle-open-hand-technique-selected-identity"),
    combatants: [
      characterSeed({
        displayName: "Open Hand Monk",
        initiative: 20,
        classLevels: [{ className: "monk", level: 3 }],
        knownLanguages: ["Common"],
        d20Statistics: testCharacterD20Statistics({ str: 16, wis: 16 }),
        resources: [monksFocusResource({ usesRemaining: 2 })],
        characterUnitRefs: [openHandTechniqueUnitRef],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

function openHandSubject(
  state: BattleState,
  predicate: (subject: BattleSubject) => boolean,
): BattleSubject {
  const act = discoverBattleActCandidates(state).find((candidate) =>
    predicate(candidate.subject),
  );
  if (act === undefined) {
    throw new Error("Expected Open Hand battle act.");
  }
  return act.subject;
}

function openHandSavingThrowFill(
  hole: BattleHole,
  succeeded: boolean,
  push?: BattleShovePushOutcome,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const fill = savingThrowOutcomeFill(hole, [
    { targetId: goblinId, succeeded, withoutRoll: true as const },
  ]);
  return push === undefined
    ? fill
    : { ...fill, value: { ...fill.value, openHandTechniquePush: push } };
}

function openHandPush(distanceFeet = 15): BattleShovePushOutcome {
  return {
    targetId: goblinId,
    disposition: {
      kind: "pushed",
      distanceFeet: movementFeet(distanceFeet),
      destinationId: battleTablePositionId("open-hand-push-destination"),
      provokesOpportunityAttacks: false,
    },
  };
}
