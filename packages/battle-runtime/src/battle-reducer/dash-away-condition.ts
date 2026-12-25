// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-drop-held-and-dash-away
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DROP_HELD_AND_DASH_AWAY
//
// The Frightened condition of Fear (SRD 5.2.1 Spells): "A Frightened creature
// takes the Dash action and moves away from you by the safest route on each of
// its turns unless there is nowhere to move."
import {
  canSpendAction,
  canSpendMovement,
  spendAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { frightenedSourceIdsField } from "./frightened-approach.ts";
import { opportunityAttackReactorsField } from "./opportunity-attack-reactors.ts";

import type {
  BattleActiveEffect,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleMovementSpeedKind,
  BattleSubject,
} from "../battle-subjects.ts";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import type { DashAwayFromSourceTurnRestriction } from "../active-effect/types.ts";
import type { CombatantId } from "../identity.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { applyDashToActor } from "./mobility-actions.ts";
import { movementHoleWithBudget } from "./movement-holes.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveWithBudget,
} from "./movement-speed.ts";
import { effectiveMovementSpeed } from "./movement-speed-facts.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";

export type DashAwayConditionEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "condition";
    readonly conditions: readonly [unknown, ...unknown[]];
  }
> & {
  readonly turnRestriction: DashAwayFromSourceTurnRestriction;
};

type FlightStage = NonNullable<
  DashAwayFromSourceTurnRestriction["lastFlight"]
>["stage"];

export function isDashAwayConditionEffect(
  effect: BattleActiveEffect,
): effect is DashAwayConditionEffect {
  return (
    effect.kind === "condition" &&
    effect.turnRestriction?.kind === "dashAwayFromSource"
  );
}

/** Whether a flee subject answers Fear, after which the turn goes on. */
export function subjectAnswersDashAwayCondition(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "executeCompelledFlee";
    }
  >,
): boolean {
  return (
    state.combatants
      .get(subject.actorId)
      ?.activeEffects.some(
        (effect) =>
          isDashAwayConditionEffect(effect) &&
          spellActiveEffectExecutionRef(effect) === subject.effectRef,
      ) === true
  );
}

/** How far the creature has got with the effect's flight on the current turn. */
function flightStageThisTurn(
  state: BattleState,
  effect: DashAwayConditionEffect,
): FlightStage | null {
  const { lastFlight } = effect.turnRestriction;
  const turn = currentTurnAnchor(state);
  return lastFlight?.turn.round === turn.round &&
    lastFlight.turn.actorId === turn.actorId
    ? lastFlight.stage
    : null;
}

/**
 * Whether the creature still has to flee this turn. A creature that can't move,
 * even with a Dash, has nowhere to move, so its turn is its own.
 */
export function dashAwayIsPending(
  state: BattleState,
  actorId: CombatantId,
  effect: DashAwayConditionEffect,
): boolean {
  return (
    flightStageThisTurn(state, effect) !== "done" &&
    canSpendMovement(state.currentTurnResources) &&
    flightBudget(state, actorId) !== null
  );
}

/**
 * The movement a fleeing creature has with the Dash its flight takes, or null
 * when it can't move even so.
 */
function flightBudget(
  state: BattleState,
  actorId: CombatantId,
): Pick<
  ReturnType<typeof movementHoleWithBudget>,
  "movementBudgetFeet" | "speedKinds"
> | null {
  const speedKinds = battleMovementBudgetForActor(
    state,
    actorId,
  ).speedKinds.map(({ kind }) => ({
    kind,
    movementBudgetFeet: flightBudgetFeet(state, actorId, kind),
  }));
  const walk = speedKinds.find(({ kind }) => kind === "walk") ?? speedKinds[0];
  return walk !== undefined &&
    speedKinds.some(({ movementBudgetFeet }) =>
      combatantCanMoveWithBudget(state, actorId, movementBudgetFeet),
    )
    ? { movementBudgetFeet: walk.movementBudgetFeet, speedKinds }
    : null;
}

/** The question of a fleeing creature's movement, or null when it can't move. */
export function dashAwayMovementHole(
  state: BattleState,
  actorId: CombatantId,
  fleesFromId?: CombatantId,
): ReturnType<typeof movementHoleWithBudget> | null {
  const budget = flightBudget(state, actorId);
  return budget === null
    ? null
    : {
        ...movementHoleWithBudget(
          actorId,
          budget.movementBudgetFeet,
          budget.speedKinds,
        ),
        ...frightenedSourceIdsField(state, actorId, fleesFromId),
        ...opportunityAttackReactorsField(state, actorId),
      };
}

/**
 * The movement left with one speed. A Dash already taken gives none to a
 * creature whose Speed has since become 0.
 */
function flightBudgetFeet(
  state: BattleState,
  actorId: CombatantId,
  speedKind: BattleMovementSpeedKind,
): MovementFeet {
  const actor = state.combatants.get(actorId);
  return actor === undefined ||
    Number(effectiveMovementSpeed(state, actor, speedKind)) <= 0
    ? movementFeet(0)
    : battleMovementBudgetForActor(
        stateAfterFlightDash(state, actorId, speedKind),
        actorId,
        speedKind,
      ).remainingFeet;
}

/**
 * The state once the creature has taken its flight's Dash with this speed. A
 * creature that already took it, or can't take the Dash action, flees with the
 * movement it has.
 */
export function stateAfterFlightDash(
  state: BattleState,
  actorId: CombatantId,
  speedKind: BattleMovementSpeedKind,
): BattleState {
  const actor = state.combatants.get(actorId);
  if (
    !combatantCanTakeActions(state, actor) ||
    !flightCanDash(state) ||
    actor.activeEffects.some(
      (effect) =>
        isDashAwayConditionEffect(effect) &&
        flightStageThisTurn(state, effect) !== null,
    )
  ) {
    return state;
  }
  const spent = spendAction(state.currentTurnResources, "dash");
  return Result.isFailure(spent)
    ? state
    : stateWithFlightStage(
        applyDashToActor(state, actor, speedKind, spent.success),
        actorId,
        "dashed",
      );
}

/**
 * A creature that may only move, act or take a Bonus Action on its turn (Abjure
 * Foes) can't Dash and then move, so its flight takes the move alone.
 */
function flightCanDash({ currentTurnResources }: BattleState): boolean {
  return (
    canSpendAction(currentTurnResources, "dash") &&
    currentTurnResources.movementActionBonusActionExclusion.kind ===
      "notRestricted"
  );
}

/** One flight answers every such effect on the creature for the turn. */
export function stateWithFlightStage(
  state: BattleState,
  actorId: CombatantId,
  stage: FlightStage,
): BattleState {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || actorId !== currentActorId(state)) return state;
  const turn = currentTurnAnchor(state);
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, {
      ...actor,
      activeEffects: actor.activeEffects.map((effect) =>
        isDashAwayConditionEffect(effect)
          ? {
              ...effect,
              turnRestriction: {
                ...effect.turnRestriction,
                lastFlight: { turn, stage },
              },
            }
          : effect,
      ),
    }),
  };
}
