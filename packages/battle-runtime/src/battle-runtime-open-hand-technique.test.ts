// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.open-hand-technique
import { describe, expect, test } from "vitest";

import { battleTablePositionId } from "./index.ts";
import type { BattlePushAwayOutcome } from "./battle-state-execution.ts";
import {
  attackRollFill,
  battleId,
  characterSeed,
  damageRollFill,
  difficultyClass,
  discoverBattleActCandidates,
  fighterAttackSubject,
  fighterId,
  goblinId,
  hasCondition,
  monksFocusResource,
  movementFeet,
  requireHole,
  requireCharacterUnitProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  testUnarmedStrikeDieAttack,
  triggeredUseDecisionFill,
  simultaneousEffectOrderFill,
  battleResolutionHolesForTest,
  unitLibrary,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  battleOpenHandTechniqueSupportForUnit,
  battleStunningStrikeSupportForUnit,
} from "./unit-feature-support.ts";

describe("battle runtime: Open Hand Technique", () => {
  test("Addle applies Opportunity Attack denial after an eligible Flurry hit", () => {
    const window = openHandTechniqueHitWindow();
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "denyOpportunityAttacks"),
        ],
      }),
    );
    const target = resolved.state.combatants.get(goblinId);

    expect(target?.activeEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "opportunityAttackDenied",
          sourceProcedureRef: requireCharacterUnitProcedureRefForTest(
            window.session,
            fighterId,
            "monk_open_hand_technique",
          ),
          sourceCombatantId: fighterId,
          expiresAt: { kind: "startOfTurn", combatantId: goblinId },
        }),
      ]),
    );
  });

  // SRD 5.2.1 classes.md: Stunning Strike and Open Hand Technique both fire
  // "when you hit"; the turn's creature orders them (Simultaneous Effects),
  // then each is decided when its turn comes and runs with its save before
  // the next is asked.
  test("Stunning Strike and Open Hand Topple at one hit: each decided and saved in turn", () => {
    const window = openHandTechniqueHitWindow(
      openHandTechniqueBattle({ withStunningStrike: true }),
    );
    expect(window.decision).toMatchObject({
      kind: "triggeredUseDecision",
      label: "Stunning Strike",
      choices: ["use", "decline"],
    });
    const useStunningStrike = triggeredUseDecisionFill(window.decision, "use");
    const stunningSave = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [...window.hitFills, useStunningStrike],
      }),
      "savingThrowOutcome",
    );
    expect(stunningSave).toMatchObject({ ability: "con" });
    const afterStunningStrike = [
      ...window.hitFills,
      useStunningStrike,
      openHandSavingThrowFill(stunningSave, false),
    ];
    const openHandDecision = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: afterStunningStrike,
      }),
      "triggeredUseDecision",
    );
    expect(openHandDecision).toMatchObject({
      label: "Open Hand Technique",
      choices: [
        "denyOpportunityAttacks",
        "pushAwayOnFailedSave",
        "applyConditionOnFailedSave",
        "decline",
      ],
    });
    const decisions = [
      ...afterStunningStrike,
      triggeredUseDecisionFill(openHandDecision, "applyConditionOnFailedSave"),
    ];
    const openHandSave = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: decisions,
      }),
      "savingThrowOutcome",
    );
    expect(openHandSave).toMatchObject({ ability: "dex" });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [...decisions, openHandSavingThrowFill(openHandSave, false)],
      }),
    );
    const target = resolved.state.combatants.get(goblinId);
    if (target === undefined) throw new Error("Expected Open Hand target.");
    // Topple ran on the target Stunning Strike left, so both effects stand.
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "stunned",
      ),
    ).toBe(true);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(true);
    // The point checks every decision's choice before asking for one: a bad
    // Open Hand choice is invalid while Stunning Strike's decision is still
    // unanswered.
    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(openHandDecision, "use"),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A triggered use decision must choose one of the choices its hole offers.",
    });
  });

  test("a decision with a choice its hole doesn't offer is invalid", () => {
    const window = openHandTechniqueHitWindow();
    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A triggered use decision must choose one of the choices its hole offers.",
    });
  });

  test("decline leaves an eligible Flurry hit without an Open Hand rider", () => {
    const window = openHandTechniqueHitWindow();
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "decline"),
        ],
      }),
    );
    const target = resolved.state.combatants.get(goblinId);
    if (target === undefined) {
      throw new Error("Expected Open Hand target.");
    }

    expect(resolved.shovePushes).toBeUndefined();
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(false);
    expect(target.activeEffects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "opportunityAttackDenied",
          sourceProcedureRef: expect.any(String),
          sourceCombatantId: fighterId,
        }),
      ]),
    );
  });

  test("decline and Addle reject a Saving Throw outcome from a replaced rider choice", () => {
    for (const choice of ["decline", "denyOpportunityAttacks"] as const) {
      const window = openHandTechniqueHitWindow();
      const save = requireHole(
        resolveBattleSubject({
          state: window.state,
          subject: window.subject,
          fills: [
            ...window.hitFills,
            triggeredUseDecisionFill(
              window.decision,
              "applyConditionOnFailedSave",
            ),
          ],
        }),
        "savingThrowOutcome",
      );

      expect(
        resolveBattleSubject({
          state: window.state,
          subject: window.subject,
          fills: [
            ...window.hitFills,
            triggeredUseDecisionFill(window.decision, choice),
            openHandSavingThrowFill(save, false),
          ],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test("Push validates the Strength save and caller-supplied forced movement", () => {
    const success = resolveOpenHandSave("pushAwayOnFailedSave", true);
    expect(success.resolved.shovePushes).toBeUndefined();

    const shorterLegalPush = openHandPush(10);
    const failure = resolveOpenHandSave(
      "pushAwayOnFailedSave",
      false,
      shorterLegalPush,
    );
    expect(failure.resolved.shovePushes).toEqual([shorterLegalPush]);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, failure.target),
        "prone",
      ),
    ).toBe(false);
  });

  test("a Push out of the Monk's reach ends the Monk's grapple of the target, a blocked one doesn't", () => {
    const session = openHandTechniqueBattle();
    const grappled = battleRuntimeSessionForTest({
      ...session,
      state: {
        ...session.state,
        grapples: [
          {
            grapplerId: fighterId,
            targetId: goblinId,
            hand: "left",
            escapeDc: difficultyClass(13),
            reachFeet: movementFeet(5),
          },
        ],
      },
    });
    const grapplesAfter = (push: NonNullable<BattlePushAwayOutcome>) =>
      resolveOpenHandSave("pushAwayOnFailedSave", false, push, grappled)
        .resolved.state.grapples;

    expect(grapplesAfter(openHandPush(5))).toEqual([]);
    expect(grapplesAfter(openHandPush(15))).toEqual([]);
    expect(
      grapplesAfter({
        targetId: goblinId,
        disposition: {
          kind: "blocked",
          distanceFeet: movementFeet(0),
          reason: "blocked",
          provokesOpportunityAttacks: false,
        },
      }),
    ).toHaveLength(1);
  });

  test("a successful Push save rejects a stale failed-save disposition", () => {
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

    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "pushAwayOnFailedSave"),
          openHandSavingThrowFill(save, true, openHandPush(10)),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Open Hand Technique Push disposition is only valid after a failed save.",
    });
  });

  test("Push result is preserved through rolled damage resolution", () => {
    const window = openHandTechniqueHitWindow(
      openHandTechniqueBattle({ unarmedStrike: testUnarmedStrikeDieAttack() }),
    );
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
    const push = openHandPush(10);
    const damage = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "pushAwayOnFailedSave"),
          openHandSavingThrowFill(save, false, push),
        ],
      }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "pushAwayOnFailedSave"),
          openHandSavingThrowFill(save, false, push),
          damageRollFill(damage, 4),
        ],
      }),
    );

    expect(resolved.shovePushes).toEqual([push]);
  });

  test("Topple validates the Dexterity save and applies Prone only on failure", () => {
    const success = resolveOpenHandSave("applyConditionOnFailedSave", true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, success.target),
        "prone",
      ),
    ).toBe(false);

    const failure = resolveOpenHandSave("applyConditionOnFailedSave", false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, failure.target),
        "prone",
      ),
    ).toBe(true);
    expect(failure.resolved.shovePushes).toBeUndefined();
  });

  test("Topple rejects Push disposition facts", () => {
    const window = openHandTechniqueHitWindow();
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(
            window.decision,
            "applyConditionOnFailedSave",
          ),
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

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Open Hand Technique Push disposition is only valid for failed Push saves.",
    });
  });

  test("Open Hand Technique rejects non-Flurry and stale hit windows", () => {
    const flurry = openHandTechniqueHitWindow();
    const genericState = openHandTechniqueBattle().state;
    const genericSubject: BattleSubject = fighterAttackSubject(
      genericState,
      "Longsword",
    );
    const genericTarget = requireHole(
      resolveBattleSubject({
        state: genericState,
        subject: genericSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const genericRoll = requireHole(
      resolveBattleSubject({
        state: genericState,
        subject: genericSubject,
        fills: [targetFill(genericTarget, goblinId)],
      }),
      "attackRoll",
    );
    const nonFlurry = resolveBattleSubject({
      state: genericState,
      subject: genericSubject,
      fills: [
        targetFill(genericTarget, goblinId),
        attackRollFill(genericRoll, { total: 20, naturalD20: 15 }),
        triggeredUseDecisionFill(flurry.decision, "denyOpportunityAttacks"),
      ],
    });

    expect(nonFlurry).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A triggered use decision names a use the attackHit outcome did not offer.",
    });

    const stale = resolveBattleSubject({
      state: withoutFlurryResources(flurry.state),
      subject: flurry.subject,
      fills: flurry.hitFills,
    });
    expect(stale).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
  });

  test("an Unarmed Strike the Attack action grants offers no Open Hand Technique", () => {
    // Open Hand Technique acts on "an attack granted by your Flurry of Blows";
    // an Unarmed Strike made with the Attack action is not one.
    const state = activateFlurryOfBlows(openHandTechniqueBattle().state).state;
    const subject: BattleSubject = fighterAttackSubject(
      state,
      "Unarmed Strike",
    );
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

    const hit = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFill(target, goblinId),
        attackRollFill(roll, { total: 20, naturalD20: 15 }),
      ],
    });

    // The hit resolves without asking for an Open Hand Technique choice.
    expect(hit).toMatchObject({ tag: "resolved" });
  });

  test("Open Hand Technique rejects unsupported Push disposition states", () => {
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
        openHandSavingThrowFill(save, false, {
          ...openHandPush(),
          disposition: {
            kind: "blocked",
            distanceFeet: movementFeet(20),
            reason: "blocked",
            provokesOpportunityAttacks: false,
          },
        }),
      ],
    });

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Open Hand Technique Push disposition must not exceed the feature's 15-foot maximum.",
    });
  });
});

function resolveOpenHandSave(
  choice: "pushAwayOnFailedSave" | "applyConditionOnFailedSave",
  succeeded: boolean,
  push?: NonNullable<BattlePushAwayOutcome>,
  session?: BattleRuntimeSession,
) {
  const window = openHandTechniqueHitWindow(session);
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
  const resolved = requireResolved(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.hitFills,
        triggeredUseDecisionFill(window.decision, choice),
        openHandSavingThrowFill(save, succeeded, push),
      ],
    }),
  );
  const target = resolved.state.combatants.get(goblinId);
  if (target === undefined) {
    throw new Error("Expected Open Hand target.");
  }
  return { resolved, target };
}

function openHandTechniqueHitWindow(session = openHandTechniqueBattle()): {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly hitFills: readonly BattleFill[];
  readonly decision: BattleHole;
} {
  const state = session.state;
  const activated = activateFlurryOfBlows(state);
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
  const hitFills: BattleFill[] = [
    targetFill(target, goblinId),
    attackRollFill(roll, { total: 20, naturalD20: 15 }),
  ];
  const atHit = resolveBattleSubject({
    state: activated.state,
    subject,
    fills: hitFills,
  });
  const order =
    atHit.tag === "needsHoles"
      ? battleResolutionHolesForTest(atHit).find(
          (hole) => hole.kind === "simultaneousEffectOrder",
        )
      : undefined;
  if (order !== undefined) hitFills.push(simultaneousEffectOrderFill(order));
  const decision = requireHole(
    resolveBattleSubject({
      state: activated.state,
      subject,
      fills: hitFills,
    }),
    "triggeredUseDecision",
  );
  return {
    session: battleRuntimeSessionForTest({
      ...session,
      state: activated.state,
    }),
    state: activated.state,
    subject,
    hitFills,
    decision,
  };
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

function openHandTechniqueBattle(
  input: {
    readonly unarmedStrike?: ReturnType<typeof testUnarmedStrikeDieAttack>;
    /** A level 5 Monk, who also has Stunning Strike. */
    readonly withStunningStrike?: true;
  } = {},
): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle-open-hand-technique"),
    combatants: [
      characterSeed({
        displayName: "Open Hand Monk",
        initiative: 20,
        classLevels: [
          { className: "monk", level: input.withStunningStrike ? 5 : 3 },
        ],
        knownLanguages: ["Common"],
        d20Statistics: testCharacterD20Statistics({ str: 16, wis: 16 }),
        ...(input.unarmedStrike === undefined
          ? {}
          : { unarmedStrike: input.unarmedStrike }),
        resources: [monksFocusResource({ usesRemaining: 2 })],
        characterUnitRefs: [
          openHandTechniqueUnitRef(),
          ...(input.withStunningStrike ? [stunningStrikeUnitRef()] : []),
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

function openHandTechniqueUnitRef() {
  const unit = unitLibrary.requireUnit("monk_open_hand_technique");
  const support = battleOpenHandTechniqueSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Open Hand Technique support profile.");
  }
  return { unit, supportProfiles: [support] };
}

function stunningStrikeUnitRef() {
  const unit = unitLibrary.requireUnit("monk_stunning_strike");
  const support = battleStunningStrikeSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Stunning Strike support profile.");
  }
  return { unit, supportProfiles: [support] };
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
  push?: NonNullable<BattlePushAwayOutcome>,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const fill = savingThrowOutcomeFill(hole, [
    { targetId: goblinId, succeeded, withoutRoll: true as const },
  ]);
  return push === undefined
    ? fill
    : { ...fill, value: { ...fill.value, openHandTechniquePush: push } };
}

function openHandPush(distanceFeet = 15) {
  return {
    targetId: goblinId,
    disposition: {
      kind: "pushed" as const,
      distanceFeet: movementFeet(distanceFeet),
      destinationId: battleTablePositionId("open-hand-push-destination"),
      provokesOpportunityAttacks: false as const,
    },
  };
}

function withoutFlurryResources(state: BattleState): BattleState {
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      actionResources: state.currentTurnResources.actionResources.filter(
        (resource) => resource.source !== "monkFocusFlurryOfBlows",
      ),
    },
  };
}
