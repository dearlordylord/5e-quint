// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.grappler
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3-FOLLOWUP-GRAPPLER-RUNTIME feat_grappler
// UNIT-IDENTITY-REPLAY: L3-FOLLOWUP-GRAPPLER-RUNTIME feat_grappler doFastWrestlerExemptsSameSizeDragCost doAttackAdvantageAgainstGrappledTarget doPunchAndGrabFailedSaveGrapple
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  difficultyClass,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  grappleOutcomeFill,
  grapplerUnitRefs,
  movementFill,
  testMovementPath,
  movementFeet,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  targetFill,
  triggeredUseDecisionFill,
  type BattleSubject,
  withHitOrder,
} from "./battle-runtime.test-support.ts";

type GrapplerAttackRollMode = "none" | "normal" | "advantage" | "disadvantage";
type GrapplerLastResult =
  | "init"
  | "fastWrestler"
  | "attackAdvantage"
  | "punchAndGrab";
type GrapplerProjection = {
  readonly fastWrestlerDragExempt: boolean;
  readonly attackRollMode: GrapplerAttackRollMode;
  readonly punchAndGrabUsed: boolean;
  readonly grappleActive: boolean;
  readonly lastResult: GrapplerLastResult;
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Grappler selected identity replay",
  taskId: "L3-FOLLOWUP-GRAPPLER-RUNTIME",
  initialProjection: expectedProjection(),
  expectedInitialProjection: {
    fastWrestlerDragExempt: false,
    attackRollMode: "none",
    punchAndGrabUsed: false,
    grappleActive: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: "feat_grappler",
      procedures: [
        {
          projectionAfter: {
            fastWrestlerDragExempt: true,
            attackRollMode: "none",
            punchAndGrabUsed: false,
            grappleActive: true,
            lastResult: "fastWrestler",
          },
          actionName: "doFastWrestlerExemptsSameSizeDragCost",
          discover: projectFastWrestlerExemptsSameSizeDragCost,
        },
        {
          projectionAfter: {
            fastWrestlerDragExempt: false,
            attackRollMode: "advantage",
            punchAndGrabUsed: false,
            grappleActive: true,
            lastResult: "attackAdvantage",
          },
          actionName: "doAttackAdvantageAgainstGrappledTarget",
          discover: projectAttackAdvantageAgainstGrappledTarget,
        },
        {
          projectionAfter: {
            fastWrestlerDragExempt: false,
            attackRollMode: "none",
            punchAndGrabUsed: true,
            grappleActive: true,
            lastResult: "punchAndGrab",
          },
          actionName: "doPunchAndGrabFailedSaveGrapple",
          discover: projectPunchAndGrabFailedSaveGrapple,
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<GrapplerProjection> = {},
): GrapplerProjection {
  return {
    fastWrestlerDragExempt: false,
    attackRollMode: "none",
    punchAndGrabUsed: false,
    grappleActive: false,
    lastResult: "init",
    ...overrides,
  };
}

function projectFastWrestlerExemptsSameSizeDragCost(): GrapplerProjection {
  const state = fighterVsGoblinBattle({
    characterUnitRefs: grapplerUnitRefs(),
  });
  const subject: BattleSubject = {
    tag: "action",
    actorId: fighterId,
    action: "grapple",
  };
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const outcome = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "grappleOutcome",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId), grappleOutcomeFill(outcome, false)],
    }),
  );
  const link = resolved.state.grapples.find(
    (candidate) =>
      candidate.grapplerId === fighterId && candidate.targetId === goblinId,
  );
  const moveSubject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "move",
  };
  const moveHole = requireHole(
    resolveBattleSubject({
      state: resolved.state,
      subject: moveSubject,
      fills: [],
    }),
    "movement",
  );
  const moved = resolveBattleSubject({
    state: resolved.state,
    subject: moveSubject,
    fills: [
      movementFill(moveHole, {
        path: testMovementPath({
          distanceFeet: 10,
          draggedGrappledTargetIds: [goblinId],
        }),
        provokedOpportunityAttacks: [],
      }),
    ],
  });

  return expectedProjection({
    fastWrestlerDragExempt:
      link !== undefined &&
      moved.tag === "resolved" &&
      moved.state.combatants.get(fighterId)?.movementSpentFeet ===
        movementFeet(10),
    grappleActive: link !== undefined,
    lastResult: "fastWrestler",
  });
}

function projectAttackAdvantageAgainstGrappledTarget(): GrapplerProjection {
  const state = {
    ...fighterVsGoblinBattle({
      characterUnitRefs: grapplerUnitRefs(),
    }),
    grapples: [
      {
        grapplerId: fighterId,
        targetId: goblinId,
        escapeDc: difficultyClass(13),
        reachFeet: movementFeet(5),
        hand: "left" as const,
      },
    ],
  };
  const subject = fighterAttackSubject(state);
  const target = attackInitialTargetHole(state, subject);
  const attackRoll = attackRollHoleAfterTarget(
    state,
    target,
    subject,
    goblinId,
  );

  return expectedProjection({
    attackRollMode:
      attackRoll.kind === "attackRoll"
        ? (attackRoll.rollMode ?? "normal")
        : "none",
    grappleActive: state.grapples.length === 1,
    lastResult: "attackAdvantage",
  });
}

function projectPunchAndGrabFailedSaveGrapple(): GrapplerProjection {
  const state = fighterVsGoblinBattle({
    characterUnitRefs: grapplerUnitRefs(),
  });
  const subject = fighterAttackSubject(state, "Unarmed Strike");
  const target = attackInitialTargetHole(state, subject);
  const attackRoll = attackRollHoleAfterTarget(
    state,
    target,
    subject,
    goblinId,
  );
  const hitFills = withHitOrder({
    state,
    subject,
    fills: [
      targetFill(target, goblinId),
      attackRollFill(attackRoll, { naturalD20: 12, total: 17 }),
    ],
  }).fills;
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: hitFills }),
    "triggeredUseDecision",
  );
  const outcome = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [...hitFills, triggeredUseDecisionFill(decision, "use")],
    }),
    "grappleOutcome",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...hitFills,
        triggeredUseDecisionFill(decision, "use"),
        grappleOutcomeFill(outcome, false),
      ],
    }),
  );
  const grappleActive = resolved.state.grapples.some(
    (candidate) =>
      candidate.grapplerId === fighterId && candidate.targetId === goblinId,
  );

  return expectedProjection({
    punchAndGrabUsed:
      resolved.state.currentTurnResources.grapplerPunchAndGrabUsedThisTurn.includes(
        fighterId,
      ),
    grappleActive,
    lastResult: "punchAndGrab",
  });
}
