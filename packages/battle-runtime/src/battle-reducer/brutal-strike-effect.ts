// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { Match } from "effect";
import { movementFeet } from "@dnd/shared/types";

import type {
  BattleAttackOutcomePoint,
  BattleBrutalStrikeForcefulBlowMovementFill,
  BattleFill,
  BattleMovementHole,
  BattleState,
  BattleUnitFeatureDecisionHole,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleMovementSpeedKind } from "../battle-subjects.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import {
  battleTablePositionId,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import type {
  BrutalStrikeEffect,
  BrutalStrikeProfile,
} from "../procedure-execution/brutal-strike.ts";
import { BRUTAL_STRIKE_EFFECT_DECISION_CHOICES } from "../unit-feature-execution-constants.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import { applyBattleMovement } from "./battle-movement.ts";
import { frightenedSourceApproachIssue } from "./frightened-approach.ts";
import { unprovokingMovementTableFacts } from "./movement-fact-requests.ts";
import { parseBattleMovement } from "./movement-procedures.ts";
import {
  effectiveMovementSpeed,
  representedMovementSpeedKinds,
} from "./movement-speed-facts.ts";
import {
  triggeredUseEntry,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  type ChosenTriggeredUse,
  type TriggeredUseBodyResult,
  type TriggeredUseBodyEntry,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

/** Brutal Strike's damage is "of the same type dealt by the weapon or Unarmed Strike". */
export type BrutalStrikeEligibleAttack = Extract<
  SupportedAttackActionOption,
  { readonly kind: "weapon" | "unarmedStrike" }
>;

/** The Brutal Strike record its owner chose for this attack's roll. */
export type BrutalStrikeSelection = {
  readonly attackerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly profile: BrutalStrikeProfile;
  readonly attack: BrutalStrikeEligibleAttack;
};

type ForcefulBlowEffect = Extract<
  BrutalStrikeEffect,
  { readonly kind: "forcefulBlow" }
>;

type HamstringBlowEffect = Extract<
  BrutalStrikeEffect,
  { readonly kind: "hamstringBlow" }
>;

type ForcefulBlowMovementBudget = {
  readonly movementBudgetFeet: ReturnType<typeof movementFeet>;
  readonly speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly movementBudgetFeet: ReturnType<typeof movementFeet>;
  }[];
};

type ForcefulBlowFollowUps = {
  readonly moveDecision: TriggeredUseFollowUp<"unitFeatureDecision">;
  readonly move: TriggeredUseFollowUp<"movement">;
};

/**
 * Brutal Strike's effect as a triggered use at the hit of the attack roll
 * Brutal Strike chose (SRD 5.2.1: "If the chosen attack roll hits, the target
 * takes an extra 1d10 damage ... and you can cause one Brutal Strike effect
 * of your choice"). The extra die is part of the attack's damage roll; the
 * decision picks Forceful Blow, Hamstring Blow or neither.
 */
export function brutalStrikeHitUseEntry(
  input: {
    readonly selection: BrutalStrikeSelection;
    readonly targetId: CombatantId;
    readonly fills: TriggeredUseFills;
  },
  point: BattleAttackOutcomePoint,
): TriggeredUseBodyEntry {
  const useRef = input.selection.procedureRef;
  const followUps: ForcefulBlowFollowUps = {
    moveDecision: triggeredUseFollowUp(
      point,
      useRef,
      "forcefulBlowMoveDecision",
      "unitFeatureDecision",
    ),
    move: triggeredUseFollowUp(point, useRef, "forcefulBlowMove", "movement"),
  };
  const [forceful, hamstring] = input.selection.profile.options;
  return triggeredUseEntry(
    {
      useRef,
      actorId: input.selection.attackerId,
      actsOn: [input.targetId],
      label: "Brutal Strike",
      choices: BRUTAL_STRIKE_EFFECT_DECISION_CHOICES,
    },
    (choice) =>
      Match.value(choice).pipe(
        Match.when("forceful_blow", () =>
          forcefulBlowUse({
            ...input,
            effect: forceful.effect,
            followUps,
          }),
        ),
        Match.when("hamstring_blow", () =>
          hamstringBlowUse({ ...input, effect: hamstring.effect }),
        ),
        Match.exhaustive,
      ),
  );
}

/**
 * Forceful Blow: "The target is pushed 15 feet straight away from you. You can
 * then move up to half your Speed straight toward the target without
 * provoking Opportunity Attacks." The move is a further choice, and then a
 * path.
 */
function forcefulBlowUse(input: {
  readonly selection: BrutalStrikeSelection;
  readonly targetId: CombatantId;
  readonly fills: TriggeredUseFills;
  readonly effect: ForcefulBlowEffect;
  readonly followUps: ForcefulBlowFollowUps;
}): ChosenTriggeredUse {
  const moveDecision = triggeredUseFollowUpFill(
    input.fills,
    input.followUps.moveDecision,
  );
  return {
    followUps:
      moveDecision?.value === "use"
        ? [input.followUps.moveDecision, input.followUps.move]
        : [input.followUps.moveDecision],
    run: (state) => {
      const moved = resolveForcefulBlowMovement({
        state: endGrapplesAfterStraightAwayPush(
          state,
          input.selection.attackerId,
          input.targetId,
          input.effect.pushFeet,
        ),
        attackerId: input.selection.attackerId,
        targetId: input.targetId,
        effect: input.effect,
        moveDecision,
        movementFill: triggeredUseFollowUpFill(
          input.fills,
          input.followUps.move,
        ),
        followUps: input.followUps,
      });
      if (moved.tag !== "ok") return moved;
      return {
        tag: "ok",
        state: moved.state,
        shovePushes: [
          {
            targetId: input.targetId,
            disposition: {
              kind: "pushed",
              distanceFeet: input.effect.pushFeet,
              destinationId: battleTablePositionId(
                "brutal-strike-forceful-blow-destination",
              ),
              provokesOpportunityAttacks: false,
            },
          },
        ],
        movedCreatureIds: moved.movedCreatureIds,
      };
    },
  };
}

/**
 * Hamstring Blow: "The target's Speed is reduced by 15 feet until the start
 * of your next turn. A target can be affected by only one Hamstring Blow at a
 * time—the most recent one."
 */
function hamstringBlowUse(input: {
  readonly selection: BrutalStrikeSelection;
  readonly targetId: CombatantId;
  readonly effect: HamstringBlowEffect;
}): ChosenTriggeredUse {
  return {
    followUps: [],
    run: (state) => ({
      tag: "ok",
      state: applyHamstringBlow(state, input),
      shovePushes: [],
      movedCreatureIds: [],
    }),
  };
}

function applyHamstringBlow(
  state: BattleState,
  input: {
    readonly selection: BrutalStrikeSelection;
    readonly targetId: CombatantId;
    readonly effect: HamstringBlowEffect;
  },
): BattleState {
  const target = state.combatants.get(input.targetId);
  /* v8 ignore start -- @preserve -- Defensive inconsistent-state guard: the attack's target stays in the combatant map through the uses at its hit. */
  if (target === undefined) return state;
  /* v8 ignore stop -- @preserve */
  const retainedActiveEffects = Match.value(input.effect.stacking).pipe(
    Match.when("mostRecentOnly", () =>
      target.activeEffects.filter(
        (activeEffect) =>
          activeEffect.kind !== "speedModifier" ||
          activeEffect.overlap.kind !== "mostRecentOnly" ||
          activeEffect.overlap.feature !== "hamstringBlow",
      ),
    ),
    Match.exhaustive,
  );
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "speedModifier",
      sourceProcedureRef: input.selection.procedureRef,
      sourceCombatantId: input.selection.attackerId,
      change: { kind: "delta", deltaFeet: input.effect.deltaFeet },
      overlap: Match.value(input.effect.stacking).pipe(
        Match.when("mostRecentOnly", () => ({
          kind: "mostRecentOnly" as const,
          feature: "hamstringBlow" as const,
        })),
        Match.exhaustive,
      ),
      expiresAt: { kind: "startOfSourceTurn" },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(input.targetId, {
      ...allocation.owner,
      activeEffects: [...retainedActiveEffects, allocation.effect],
    }),
  };
}

function resolveForcefulBlowMovement(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly effect: ForcefulBlowEffect;
  readonly moveDecision:
    | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
    | undefined;
  readonly movementFill:
    | Extract<BattleFill, { readonly kind: "movement" }>
    | undefined;
  readonly followUps: ForcefulBlowFollowUps;
}): TriggeredUseBodyResult {
  const budget = forcefulBlowMovementBudget(
    input.state,
    input.attackerId,
    input.effect.selfMovement.distance,
  );
  if (Number(budget.movementBudgetFeet) <= 0) {
    /* v8 ignore start -- @preserve -- Malformed fill: no move decision is asked when every half-Speed budget is zero. */
    if (input.moveDecision !== undefined) {
      return {
        tag: "invalid",
        message:
          "Brutal Strike Forceful Blow movement is unavailable at Speed 0.",
      };
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "ok",
      state: input.state,
      shovePushes: [],
      movedCreatureIds: [],
    };
  }
  if (input.moveDecision === undefined) {
    return {
      tag: "needsHoles",
      holes: [forcefulBlowMovementDecisionHole(input.followUps.moveDecision)],
    };
  }
  if (input.moveDecision.value === "decline") {
    return {
      tag: "ok",
      state: input.state,
      shovePushes: [],
      movedCreatureIds: [],
    };
  }
  /* v8 ignore start -- @preserve -- Malformed fill: the move decision's hole offers use and decline. */
  if (input.moveDecision.value !== "use") {
    return {
      tag: "invalid",
      message:
        "Brutal Strike Forceful Blow movement decision must be use or decline.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (input.movementFill === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        forcefulBlowMovementHole(
          input.state,
          input.followUps.move,
          input.attackerId,
          input.targetId,
          budget,
        ),
      ],
    };
  }
  if (!isForcefulBlowMovementFill(input.movementFill)) {
    return {
      tag: "invalid",
      message:
        "Brutal Strike Forceful Blow movement requires the straight-toward-target fact.",
    };
  }
  return applyForcefulBlowMovement({
    state: input.state,
    attackerId: input.attackerId,
    targetId: input.targetId,
    budget,
    movementFill: input.movementFill,
  });
}

function isForcefulBlowMovementFill(
  fill: Extract<BattleFill, { readonly kind: "movement" }>,
): fill is BattleBrutalStrikeForcefulBlowMovementFill {
  return fill.value.brutalStrikeForcefulBlow !== undefined;
}

function applyForcefulBlowMovement(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly budget: ForcefulBlowMovementBudget;
  readonly movementFill: BattleBrutalStrikeForcefulBlowMovementFill;
}): TriggeredUseBodyResult {
  const {
    brutalStrikeForcefulBlow,
    additionalSpeedSegments,
    fixedCostMovementReplacement: _fixedCostMovementReplacement,
    controlledVerticalSuspensionMovement: _controlledVerticalSuspensionMovement,
    compelledApproach: _compelledApproach,
    compelledFlee: _compelledFlee,
    directedMove: _directedMove,
    ...firstSegment
  } = input.movementFill.value;
  /* v8 ignore start -- @preserve -- Malformed movement fill: the Forceful Blow hole fixes the attack's target. */
  if (brutalStrikeForcefulBlow.targetId !== input.targetId) {
    return {
      tag: "invalid",
      message:
        "Brutal Strike Forceful Blow movement must remain straight toward the selected target.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const segments = [firstSegment, ...additionalSpeedSegments];
  // Changing Speed makes no new route, so its segments answer for it together.
  const frightenedIssue = frightenedSourceApproachIssue({
    state: input.state,
    moverId: input.attackerId,
    facts: segments.flatMap(
      (segment) => segment.frightenedSourceApproaches ?? [],
    ),
    fleesFromId: undefined,
  });
  if (frightenedIssue !== null) {
    return { tag: "invalid", message: frightenedIssue };
  }
  let movedState = input.state;
  let movementCostSoFar = 0;
  for (const segment of segments) {
    const speedKindBudget = input.budget.speedKinds.find(
      (candidate) => candidate.kind === segment.speedKind,
    );
    /* v8 ignore start -- @preserve -- Malformed movement fill: the Forceful Blow hole offers only the actor's Speeds within their budgets, and forbids Opportunity Attacks. */
    if (speedKindBudget === undefined) {
      return {
        tag: "invalid",
        message:
          "Brutal Strike Forceful Blow movement speed is not represented by this combatant.",
      };
    }
    const issue = forcefulBlowSegmentIssue(
      speedKindBudget,
      segment.provokedOpportunityAttacks.length,
      movementCostSoFar,
    );
    if (issue !== null) return { tag: "invalid", message: issue };
    /* v8 ignore stop -- @preserve */
    const movement = parseBattleMovement(
      movedState,
      input.attackerId,
      { kind: "movement", holeId: input.movementFill.holeId, value: segment },
      {
        kind: "budgetedMovement",
        movementBudgetFeet: movementFeet(
          Number(speedKindBudget.movementBudgetFeet) - movementCostSoFar,
        ),
        spendsTurnMovement: false,
        frightenedLimit: { kind: "answered" },
      },
    );
    /* v8 ignore start -- @preserve -- Malformed movement fill: parseBattleMovement rechecks the path geometry and budget the Forceful Blow hole offered. */
    if (movement.tag === "invalid") {
      return { tag: "invalid", message: movement.message };
    }
    /* v8 ignore stop -- @preserve */
    movementCostSoFar += Number(movement.movement.movementCostFeet);
    movedState = applyBattleMovement(movedState, movement.movement);
  }
  return {
    tag: "ok",
    state: movedState,
    shovePushes: [],
    movedCreatureIds: [input.attackerId],
  };
}

function forcefulBlowSegmentIssue(
  speedKindBudget: ForcefulBlowMovementBudget["speedKinds"][number],
  provokedOpportunityAttackCount: number,
  movementCostSoFar: number,
): string | null {
  if (provokedOpportunityAttackCount > 0) {
    return "Brutal Strike Forceful Blow movement does not provoke Opportunity Attacks.";
  }
  return Number(speedKindBudget.movementBudgetFeet) - movementCostSoFar <= 0
    ? "Brutal Strike Forceful Blow movement exceeds half of the switched Speed after subtracting distance already moved."
    : null;
}

function forcefulBlowMovementBudget(
  state: BattleState,
  attackerId: CombatantId,
  distance: ForcefulBlowEffect["selfMovement"]["distance"],
): ForcefulBlowMovementBudget {
  const attacker = state.combatants.get(attackerId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the attacker stays in the combatant map through the uses at its attack's hit. */
  if (attacker === undefined) {
    return { movementBudgetFeet: movementFeet(0), speedKinds: [] };
  }
  /* v8 ignore stop -- @preserve */
  const speedKinds = representedMovementSpeedKinds(state, attacker).map(
    (kind) => ({
      kind,
      movementBudgetFeet: Match.value(distance).pipe(
        Match.when("halfSpeed", () =>
          movementFeet(
            Math.floor(
              Number(effectiveMovementSpeed(state, attacker, kind)) / 2,
            ),
          ),
        ),
        Match.exhaustive,
      ),
    }),
  );
  return {
    movementBudgetFeet: movementFeet(
      Math.max(
        0,
        ...speedKinds.map((speedKind) => Number(speedKind.movementBudgetFeet)),
      ),
    ),
    speedKinds,
  };
}

function forcefulBlowMovementDecisionHole(
  followUp: TriggeredUseFollowUp<"unitFeatureDecision">,
): BattleUnitFeatureDecisionHole {
  return {
    kind: "unitFeatureDecision",
    holeId: followUp.holeId,
    holeInstanceKey: followUp.holeInstanceKey,
    label: "Use Forceful Blow follow-up movement",
    choices: ["use", "decline"],
  };
}

function forcefulBlowMovementHole(
  state: BattleState,
  followUp: TriggeredUseFollowUp<"movement">,
  actorId: CombatantId,
  targetId: CombatantId,
  budget: ForcefulBlowMovementBudget,
): Extract<BattleMovementHole, { readonly brutalStrikeForcefulBlow: unknown }> {
  // Its answer has no field for a creature that Levitate holds in the air.
  const tableFacts = unprovokingMovementTableFacts(state, actorId);
  return {
    kind: "movement",
    holeId: followUp.holeId,
    holeInstanceKey: followUp.holeInstanceKey,
    label: "Forceful Blow movement straight toward target",
    actorId,
    brutalStrikeForcefulBlow: {
      kind: "brutalStrikeForcefulBlowStraightTowardTarget",
      targetId,
    },
    movementBudgetFeet: budget.movementBudgetFeet,
    speedKinds: budget.speedKinds,
    ...tableFacts,
    factRequests: tableFacts.factRequests.filter(
      ({ kind }) => kind !== "controlledVerticalSuspensionMovement",
    ),
  };
}
