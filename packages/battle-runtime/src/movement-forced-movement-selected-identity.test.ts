import {
  executeCompelledFleeMovementFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
  targetFill as chosenTargetFill,
} from "./battle-runtime.test-support.ts";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import {
  snapshotBattle,
  type BattleActiveEffect,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  movementCompelledMovementSpellBattle,
  spellRecord,
  targetId,
  rovingBattle,
  fastMovementBattle,
  monkUnarmoredMovementBattle,
  actionSpellAct,
  requireHole,
  requireResultHole,
  savingThrowOutcomeFill,
  damageRollFillWithGroups,
  movementFill,
  casterId,
  executeCompelledFleeAct,
  bonusActionDashSpellAct,
  moveAct,
} from "./movement-forced-movement.test-support.ts";

// UNIT-IDENTITY-EVIDENCE: selected-identity-replay movement-forced-movement dissonant_whispers command expeditious_retreat ranger_roving barbarian_fast_movement
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B5-CLASS-FEATURE-IDENTITY-BATCH-2 monk_unarmored_movement
// UNIT-IDENTITY-REPLAY: movement-forced-movement dissonant_whispers doDissonantWhispersForcedReactionMovement
// UNIT-IDENTITY-REPLAY: movement-forced-movement command doCommandFleeTargetTurn
// UNIT-IDENTITY-REPLAY: movement-forced-movement expeditious_retreat doExpeditiousRetreatImmediateDash
// UNIT-IDENTITY-REPLAY: movement-forced-movement ranger_roving doRangerRovingClimbSwimMovement
// UNIT-IDENTITY-REPLAY: movement-forced-movement barbarian_fast_movement doBarbarianFastMovementDash
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 monk_unarmored_movement doMonkUnarmoredMovementDash
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-expeditious-retreat-dash spell.invocation-forced-reaction-movement
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.EXPEDITIOUS_RETREAT_DASH_LIFECYCLE BATTLE.SPELL.FORCED_REACTION_MOVEMENT_LIFECYCLE

type MovementCompelledMovementSelectedIdentityProjection = {
  readonly casterSpeedFeet: number;
  readonly casterRemainingFeet: number;
  readonly casterDashBonusFeet: number;
  readonly currentTurnBonusActionUnspent: boolean;
  readonly casterConcentrating: boolean;
  readonly spellSlotSpentThisTurn: boolean;
  readonly level1SlotsRemaining: number;
  readonly spellDashBonusActionEffectCount: number;
  readonly targetHp: number;
  readonly targetReactionAvailable: boolean;
  readonly dissonantMovementFillRequired: boolean;
  readonly targetMovementSpentFeet: number;
  readonly commandMovementFillRequired: boolean;
  readonly commandPendingEffectObserved: boolean;
  readonly commandPendingEffectCount: number;
  readonly climbSpeedFeet: number;
  readonly swimSpeedFeet: number;
  readonly lastResult:
    | "init"
    | "dissonantWhispers"
    | "executeCompelledFlee"
    | "expeditiousRetreat"
    | "rangerRoving"
    | "barbarianFastMovement"
    | "monkUnarmoredMovement";
};

const dissonantExistingTurnMovementSpentFeet = movementFeet(7);

defineSelectedIdentityReplayWitness({
  describeLabel: "Movement and forced movement selected identity replay",
  taskId: "movement-forced-movement",
  initialProjection: projectMovementCompelledMovementSelectedIdentityState(
    movementCompelledMovementSpellBattle(),
    {
      lastResult: "init",
      dissonantMovementFillRequired: false,
      commandMovementFillRequired: false,
      commandPendingEffectObserved: false,
    },
  ),
  expectedInitialProjection: {
    casterSpeedFeet: 30,
    casterRemainingFeet: 30,
    casterDashBonusFeet: 0,
    currentTurnBonusActionUnspent: true,
    casterConcentrating: false,
    spellSlotSpentThisTurn: false,
    level1SlotsRemaining: 2,
    spellDashBonusActionEffectCount: 0,
    targetHp: 12,
    targetReactionAvailable: true,
    dissonantMovementFillRequired: false,
    targetMovementSpentFeet: 0,
    commandMovementFillRequired: false,
    commandPendingEffectObserved: false,
    commandPendingEffectCount: 0,
    climbSpeedFeet: 0,
    swimSpeedFeet: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "dissonant_whispers",
      procedures: [
        {
          projectionAfter: {
            casterSpeedFeet: 30,
            casterRemainingFeet: 30,
            casterDashBonusFeet: 0,
            currentTurnBonusActionUnspent: true,
            casterConcentrating: false,
            spellSlotSpentThisTurn: true,
            level1SlotsRemaining: 1,
            spellDashBonusActionEffectCount: 0,
            targetHp: 18,
            targetReactionAvailable: false,
            dissonantMovementFillRequired: true,
            targetMovementSpentFeet: 7,
            commandMovementFillRequired: false,
            commandPendingEffectObserved: false,
            commandPendingEffectCount: 0,
            climbSpeedFeet: 0,
            swimSpeedFeet: 0,
            lastResult: "dissonantWhispers",
          },
          actionName: "doDissonantWhispersForcedReactionMovement",
          discover: dissonantWhispersForcedReactionMovement,
        },
      ],
    },
    {
      unitId: "command",
      procedures: [
        {
          projectionAfter: {
            casterSpeedFeet: 30,
            casterRemainingFeet: 30,
            casterDashBonusFeet: 0,
            currentTurnBonusActionUnspent: true,
            casterConcentrating: false,
            spellSlotSpentThisTurn: false,
            level1SlotsRemaining: 1,
            spellDashBonusActionEffectCount: 0,
            targetHp: 12,
            targetReactionAvailable: true,
            dissonantMovementFillRequired: false,
            targetMovementSpentFeet: 30,
            commandMovementFillRequired: true,
            commandPendingEffectObserved: true,
            commandPendingEffectCount: 0,
            climbSpeedFeet: 0,
            swimSpeedFeet: 0,
            lastResult: "executeCompelledFlee",
          },
          actionName: "doCommandFleeTargetTurn",
          discover: executeCompelledFleeTargetTurn,
        },
      ],
    },
    {
      unitId: "expeditious_retreat",
      procedures: [
        {
          projectionAfter: {
            casterSpeedFeet: 30,
            casterRemainingFeet: 60,
            casterDashBonusFeet: 30,
            currentTurnBonusActionUnspent: false,
            casterConcentrating: true,
            spellSlotSpentThisTurn: true,
            level1SlotsRemaining: 1,
            spellDashBonusActionEffectCount: 1,
            targetHp: 12,
            targetReactionAvailable: true,
            dissonantMovementFillRequired: false,
            targetMovementSpentFeet: 0,
            commandMovementFillRequired: false,
            commandPendingEffectObserved: false,
            commandPendingEffectCount: 0,
            climbSpeedFeet: 0,
            swimSpeedFeet: 0,
            lastResult: "expeditiousRetreat",
          },
          actionName: "doExpeditiousRetreatImmediateDash",
          discover: expeditiousRetreatImmediateDash,
        },
      ],
    },
    {
      unitId: "ranger_roving",
      procedures: [
        {
          projectionAfter: {
            casterSpeedFeet: 40,
            casterRemainingFeet: 0,
            casterDashBonusFeet: 0,
            currentTurnBonusActionUnspent: true,
            casterConcentrating: false,
            spellSlotSpentThisTurn: false,
            level1SlotsRemaining: 0,
            spellDashBonusActionEffectCount: 0,
            targetHp: 12,
            targetReactionAvailable: true,
            dissonantMovementFillRequired: false,
            targetMovementSpentFeet: 0,
            commandMovementFillRequired: false,
            commandPendingEffectObserved: false,
            commandPendingEffectCount: 0,
            climbSpeedFeet: 40,
            swimSpeedFeet: 40,
            lastResult: "rangerRoving",
          },
          actionName: "doRangerRovingClimbSwimMovement",
          discover: rangerRovingClimbSwimMovement,
        },
      ],
    },
    {
      unitId: "barbarian_fast_movement",
      procedures: [
        {
          projectionAfter: {
            casterSpeedFeet: 40,
            casterRemainingFeet: 80,
            casterDashBonusFeet: 40,
            currentTurnBonusActionUnspent: true,
            casterConcentrating: false,
            spellSlotSpentThisTurn: false,
            level1SlotsRemaining: 0,
            spellDashBonusActionEffectCount: 0,
            targetHp: 12,
            targetReactionAvailable: true,
            dissonantMovementFillRequired: false,
            targetMovementSpentFeet: 0,
            commandMovementFillRequired: false,
            commandPendingEffectObserved: false,
            commandPendingEffectCount: 0,
            climbSpeedFeet: 0,
            swimSpeedFeet: 0,
            lastResult: "barbarianFastMovement",
          },
          actionName: "doBarbarianFastMovementDash",
          discover: barbarianFastMovementDash,
        },
      ],
    },
    {
      unitId: "monk_unarmored_movement",
      procedures: [
        {
          projectionAfter: {
            casterSpeedFeet: 40,
            casterRemainingFeet: 80,
            casterDashBonusFeet: 40,
            currentTurnBonusActionUnspent: true,
            casterConcentrating: false,
            spellSlotSpentThisTurn: false,
            level1SlotsRemaining: 0,
            spellDashBonusActionEffectCount: 0,
            targetHp: 12,
            targetReactionAvailable: true,
            dissonantMovementFillRequired: false,
            targetMovementSpentFeet: 0,
            commandMovementFillRequired: false,
            commandPendingEffectObserved: false,
            commandPendingEffectCount: 0,
            climbSpeedFeet: 0,
            swimSpeedFeet: 0,
            lastResult: "monkUnarmoredMovement",
          },
          actionName: "doMonkUnarmoredMovementDash",
          discover: monkUnarmoredMovementDash,
        },
      ],
    },
  ],
});

function resolvedProjection(
  result: BattleResolutionResult,
  flags: {
    readonly lastResult: Exclude<
      MovementCompelledMovementSelectedIdentityProjection["lastResult"],
      "init"
    >;
    readonly dissonantMovementFillRequired?: boolean;
    readonly commandMovementFillRequired?: boolean;
    readonly commandPendingEffectObserved?: boolean;
  },
): MovementCompelledMovementSelectedIdentityProjection {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected movement and forced movement action to resolve, got ${result.tag}: ${
        "reason" in result ? result.reason : "unknown"
      } ${"message" in result ? result.message : ""}`,
    );
  }
  return projectMovementCompelledMovementSelectedIdentityState(result.state, {
    lastResult: flags.lastResult,
    dissonantMovementFillRequired: flags.dissonantMovementFillRequired ?? false,
    commandMovementFillRequired: flags.commandMovementFillRequired ?? false,
    commandPendingEffectObserved: flags.commandPendingEffectObserved ?? false,
  });
}

function dissonantWhispersForcedReactionMovement(): MovementCompelledMovementSelectedIdentityProjection {
  let dissonantMovementFillRequired = false;
  const state = withTargetTurnMovementSpent(
    movementCompelledMovementSpellBattle({
      sourceClassName: "bard",
      preparedSpells: [spellRecord("dissonant_whispers")],
      targetHp: 30,
      targetMaxHp: 30,
    }),
    dissonantExistingTurnMovementSpentFeet,
  );
  return resolvedProjection(
    resolveDissonantWhispersForcedReactionMovement(state, () => {
      dissonantMovementFillRequired = true;
    }),
    { lastResult: "dissonantWhispers", dissonantMovementFillRequired },
  );
}

function withTargetTurnMovementSpent(
  state: BattleState,
  movementSpentFeet: MovementFeet,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    throw new Error("Expected Dissonant Whispers movement target.");
  }
  const combatants = new Map(state.combatants);
  combatants.set(targetId, { ...target, movementSpentFeet });
  return { ...state, combatants };
}

function executeCompelledFleeTargetTurn(): MovementCompelledMovementSelectedIdentityProjection {
  let compelledNextTurnBehaviorEffectObserved = false;
  let commandMovementFillRequired = false;
  const state = movementCompelledMovementSpellBattle({
    sourceClassName: "cleric",
    preparedSpells: [spellRecord("command")],
  });
  return resolvedProjection(
    resolveCommandFleeTargetTurn(
      state,
      (castState) => {
        compelledNextTurnBehaviorEffectObserved =
          compelledNextTurnBehaviorEffectCount(castState) === 1;
      },
      () => {
        commandMovementFillRequired = true;
      },
    ),
    {
      lastResult: "executeCompelledFlee",
      commandMovementFillRequired,
      commandPendingEffectObserved: compelledNextTurnBehaviorEffectObserved,
    },
  );
}

function expeditiousRetreatImmediateDash(): MovementCompelledMovementSelectedIdentityProjection {
  const state = movementCompelledMovementSpellBattle({
    sourceClassName: "wizard",
    preparedSpells: [spellRecord("expeditious_retreat")],
  });
  return resolvedProjection(resolveExpeditiousRetreatImmediateDash(state), {
    lastResult: "expeditiousRetreat",
  });
}

function rangerRovingClimbSwimMovement(): MovementCompelledMovementSelectedIdentityProjection {
  return resolvedProjection(resolveRovingClimbSwimMovement(rovingBattle()), {
    lastResult: "rangerRoving",
  });
}

function barbarianFastMovementDash(): MovementCompelledMovementSelectedIdentityProjection {
  return resolvedProjection(
    resolveBarbarianFastMovementDash(fastMovementBattle()),
    {
      lastResult: "barbarianFastMovement",
    },
  );
}

function monkUnarmoredMovementDash(): MovementCompelledMovementSelectedIdentityProjection {
  return resolvedProjection(
    resolveMonkUnarmoredMovementDash(monkUnarmoredMovementBattle()),
    { lastResult: "monkUnarmoredMovement" },
  );
}

function resolveDissonantWhispersForcedReactionMovement(
  state: BattleState,
  onMovementFillRequired: () => void,
): BattleResolutionResult {
  const act = actionSpellAct(state, "dissonant_whispers");
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetFill = chosenTargetFill(target, targetId);
  const savingThrow = requireResultHole(
    resolveBattleSubject({ state, subject: act.subject, fills: [targetFill] }),
    "savingThrowOutcome",
  );
  const saveFill = savingThrowOutcomeFill(savingThrow, [
    { targetId, succeeded: false, withoutRoll: true as const },
  ]);
  const damageRoll = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill, saveFill],
    }),
    "rolledDice",
  );
  const damageFill = damageRollFillWithGroups(damageRoll, [[3, 4, 5]]);
  const movement = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill, saveFill, damageFill],
    }),
    "movement",
  );
  onMovementFillRequired();

  return resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetFill,
      saveFill,
      damageFill,
      movementFill(movement, {
        distanceFeet: 30,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
}

function resolveCommandFleeTargetTurn(
  state: BattleState,
  onCastResolved: (castState: BattleState) => void,
  onMovementFillRequired: () => void,
): BattleResolutionResult {
  const act = actionSpellAct(state, "command");
  const target = requireHole(act.initialHoles, "spellTargetList");
  const commandOption = requireHole(
    act.initialHoles,
    "compelledBehaviorOptionChoice",
  );
  const targetFill = spellTargetListFill(target, casterId, "command", [
    targetId,
  ]);
  const optionFill: Extract<
    BattleFill,
    { readonly kind: "compelledBehaviorOptionChoice" }
  > = {
    kind: "compelledBehaviorOptionChoice",
    holeId: commandOption.holeId,
    value: "flee",
  };
  const savingThrow = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill, optionFill],
    }),
    "savingThrowOutcome",
  );
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetFill,
      optionFill,
      savingThrowOutcomeFill(savingThrow, [
        { targetId, succeeded: false, withoutRoll: true as const },
      ]),
    ],
  });
  if (cast.tag !== "resolved") {
    throw new Error(`Expected Command cast to resolve, got ${cast.tag}.`);
  }
  onCastResolved(cast.state);

  const targetTurn = endTurn({ state: cast.state, actorId: casterId });
  if (targetTurn.tag !== "resolved") {
    throw new Error(
      `Expected Command caster End Turn to resolve, got ${targetTurn.tag}.`,
    );
  }
  const flee = executeCompelledFleeAct(targetTurn.state);
  const movement = requireHole(flee.initialHoles, "movement");
  onMovementFillRequired();
  return resolveBattleSubject({
    state: targetTurn.state,
    subject: flee.subject,
    fills: [
      executeCompelledFleeMovementFill(movement, {
        distanceFeet: 30,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
}

function resolveExpeditiousRetreatImmediateDash(
  state: BattleState,
): BattleResolutionResult {
  const act = bonusActionDashSpellAct(state, "expeditious_retreat");
  return resolveBattleSubject({ state, subject: act.subject, fills: [] });
}

function resolveRovingClimbSwimMovement(
  state: BattleState,
): BattleResolutionResult {
  const climbAct = moveAct(state);
  const climbMovement = requireHole(climbAct.initialHoles, "movement");
  const climbed = resolveBattleSubject({
    state,
    subject: climbAct.subject,
    fills: [
      movementFill(climbMovement, {
        speedKind: "climb",
        distanceFeet: 15,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
  if (climbed.tag !== "resolved") {
    throw new Error(`Expected Roving climb Movement, got ${climbed.tag}.`);
  }

  const swimAct = moveAct(climbed.state);
  const swimMovement = requireHole(swimAct.initialHoles, "movement");
  return resolveBattleSubject({
    state: climbed.state,
    subject: swimAct.subject,
    fills: [
      movementFill(swimMovement, {
        speedKind: "swim",
        distanceFeet: 25,
        provokedOpportunityAttacks: [],
      }),
    ],
  });
}

function resolveBarbarianFastMovementDash(
  state: BattleState,
): BattleResolutionResult {
  return resolveBattleSubject({
    state,
    subject: {
      tag: "action",
      actorId: casterId,
      action: "dash",
      speedKind: "walk",
    },
    fills: [],
  });
}

function resolveMonkUnarmoredMovementDash(
  state: BattleState,
): BattleResolutionResult {
  return resolveBattleSubject({
    state,
    subject: {
      tag: "action",
      actorId: casterId,
      action: "dash",
      speedKind: "walk",
    },
    fills: [],
  });
}

function compelledNextTurnBehaviorEffectCount(state: BattleState): number {
  return (
    state.combatants.get(targetId)?.activeEffects.filter(
      (
        effect,
      ): effect is BattleActiveEffect & {
        readonly kind: "compelledNextTurnBehavior";
      } =>
        effect.kind === "compelledNextTurnBehavior" &&
        effect.sourceCombatantId === casterId,
    ).length ?? 0
  );
}

function spellDashBonusActionEffectCount(state: BattleState): number {
  return (
    state.combatants.get(casterId)?.activeEffects.filter(
      (
        effect,
      ): effect is BattleActiveEffect & {
        readonly kind: "spellBonusActionStandardAction";
      } =>
        effect.kind === "spellBonusActionStandardAction" &&
        effect.sourceCombatantId === casterId,
    ).length ?? 0
  );
}

function projectMovementCompelledMovementSelectedIdentityState(
  state: BattleState,
  flags: {
    readonly lastResult: MovementCompelledMovementSelectedIdentityProjection["lastResult"];
    readonly dissonantMovementFillRequired: boolean;
    readonly commandMovementFillRequired: boolean;
    readonly commandPendingEffectObserved: boolean;
  },
): MovementCompelledMovementSelectedIdentityProjection {
  const snapshot = snapshotBattle(state);
  const caster = snapshot.combatants.find(
    (combatant) => combatant.combatantId === casterId,
  );
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === targetId,
  );
  if (caster === undefined || target === undefined) {
    throw new Error("Expected movement selected identity combatants.");
  }
  const targetState = state.combatants.get(targetId);
  const casterState = state.combatants.get(casterId);
  if (targetState === undefined || casterState === undefined) {
    throw new Error("Expected movement selected identity state combatants.");
  }
  return {
    casterSpeedFeet: caster.movement.speedFeet,
    casterRemainingFeet: caster.movement.remainingFeet,
    casterDashBonusFeet: snapshot.turn.dashMovementBonusFeet,
    currentTurnBonusActionUnspent:
      state.currentTurnResources.currentHasBonusAction,
    casterConcentrating: casterState.concentration !== null,
    spellSlotSpentThisTurn:
      state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    level1SlotsRemaining: level1SlotsRemaining(state, casterId),
    spellDashBonusActionEffectCount: spellDashBonusActionEffectCount(state),
    targetHp: target.hp,
    targetReactionAvailable: targetState.reactionAvailable,
    dissonantMovementFillRequired: flags.dissonantMovementFillRequired,
    targetMovementSpentFeet: Number(targetState.movementSpentFeet),
    commandMovementFillRequired: flags.commandMovementFillRequired,
    commandPendingEffectObserved: flags.commandPendingEffectObserved,
    commandPendingEffectCount: compelledNextTurnBehaviorEffectCount(state),
    climbSpeedFeet: speedKindFeet(caster, "climb"),
    swimSpeedFeet: speedKindFeet(caster, "swim"),
    lastResult: flags.lastResult,
  };
}

function speedKindFeet(
  combatant: ReturnType<typeof snapshotBattle>["combatants"][number],
  kind: Extract<
    Extract<BattleFill, { readonly kind: "movement" }>["value"]["speedKind"],
    "climb" | "swim"
  >,
): number {
  return (
    combatant.movement.speedKinds.find((speedKind) => speedKind.kind === kind)
      ?.speedFeet ?? 0
  );
}

function level1SlotsRemaining(
  state: BattleState,
  actorId: CombatantId,
): number {
  const actor = state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") return 0;
  const slot = actor.origin.spellcasting?.spellSlots.find(
    (candidate) => Number(candidate.spellLevel) === 1,
  );
  return slot === undefined ? 0 : Number(slot.count) - Number(slot.expended);
}
