import { markMovementSpentForMovementActionBonusActionExclusion } from "@dnd/shared-algebras/action-economy-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleMovementLeg,
  BattleResolvedMovement,
  BattleState,
} from "../battle-state-execution.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import {
  currentActorId,
  normalizeBattleGrapples,
} from "./creature-state-leaves.ts";
import {
  selfAltitudeMovementStillValid,
  applyControlledVerticalSuspensionMovement,
} from "./controlled-vertical-suspension.ts";
import {
  areaDifficultTerrainAreas,
  sameDifficultTerrainArea,
} from "./movement-areas.ts";
import { readiedMovementBudgetForActor } from "./movement-holes.ts";
import { pathCostNowFeet, plainStepMovementActivity } from "./movement-path.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveWithBudget,
} from "./movement-speed.ts";

/**
 * Whether the battle, as it is now, still lets the creature make what is left of
 * a movement that it declared: its cost has to fit what is left to move.
 */
export function battleMovementCanStillBeMade(
  state: BattleState,
  movement: BattleResolvedMovement,
): boolean {
  const mover = state.combatants.get(movement.moverId);
  return mover !== undefined && moverCanStillMove(state, mover, movement);
}

/**
 * What a leg costs now, since a Reaction can end what made its feet cost more: a
 * grapple, an Emanation, or an area. SRD 5.2.1 spells.md, "Spike Growth": "The area becomes
 * Difficult Terrain for the duration", so a leg whose areas are all over is
 * plain ground.
 */
function legCostFeet(
  state: BattleState,
  movement: BattleResolvedMovement,
  leg: BattleMovementLeg,
): MovementFeet {
  const mover = state.combatants.get(movement.moverId);
  if (leg.path.length === 0 || mover === undefined) return leg.costFeet;
  const hurt = leg.hurts.find(({ targetId }) => targetId === movement.moverId);
  // The feet before an area hurts the mover lie in it, and not in another area
  // that hurts for its own feet. Any other area may cover them too.
  const areas = (movement.areaDifficultTerrain?.sources ?? []).filter(
    ({ kind, effectRef }) =>
      hurt === undefined ||
      kind !== "areaMovementDistanceDamage" ||
      effectRef === hurt.effectRef,
  );
  const standing = areaDifficultTerrainAreas(state);
  const areasAreOver =
    areas.length > 0 &&
    !areas.some((area) =>
      standing.some((candidate) => sameDifficultTerrainArea(candidate, area)),
    );
  return pathCostNowFeet(
    state,
    mover,
    movement,
    leg.path,
    areasAreOver ? "plain" : "difficult",
  );
}

/** What the legs walked so far have cost: nothing before the first of them. */
export function walkedMovementCostFeet(
  movement: BattleResolvedMovement,
): MovementFeet {
  return movementFeet(
    movement.legs.reduce(
      (feet, { costFeet }) => feet - Number(costFeet),
      Number(movement.movementCostFeet),
    ),
  );
}

/** What the whole movement costs now: the walked feet and the ones still to go. */
export function wholeMovementCostNowFeet(
  state: BattleState,
  movement: BattleResolvedMovement,
): MovementFeet {
  return movementFeet(
    Number(walkedMovementCostFeet(movement)) +
      Number(remainingMovementCostFeet(state, movement)),
  );
}

function remainingMovementCostFeet(
  state: BattleState,
  movement: BattleResolvedMovement,
): MovementFeet {
  return movementFeet(
    movement.legs.reduce(
      (total, leg) => total + Number(legCostFeet(state, movement, leg)),
      0,
    ),
  );
}

/**
 * Whether the movement's next leg is already travelled: it costs nothing and
 * hurts only the creature taken along, by feet that the mover has just walked.
 */
export function movementOwesTravelledFeet({
  moverId,
  legs: [leg],
}: BattleResolvedMovement): boolean {
  return (
    leg !== undefined &&
    Number(leg.costFeet) === 0 &&
    leg.hurts.length > 0 &&
    leg.hurts.every(({ targetId }) => targetId !== moverId)
  );
}

/** Walks the next leg, or null when the creature stays where it is. */
export function walkNextMovementLeg(
  state: BattleState,
  movement: BattleResolvedMovement,
): {
  readonly state: BattleState;
  readonly movement: BattleResolvedMovement;
  /** The damage that the leg owes, in order. */
  readonly hurts: BattleMovementLeg["hurts"];
} | null {
  const [leg, ...legs] = movement.legs;
  const mover = state.combatants.get(movement.moverId);
  if (
    leg === undefined ||
    mover === undefined ||
    !(
      movementOwesTravelledFeet(movement) ||
      moverCanStillMove(state, mover, movement)
    )
  )
    return null;
  const costFeet = legCostFeet(state, movement, leg);
  return {
    state: stateWithMovementMade(state, mover, movement, {
      costFeet,
      ends: legs.length === 0,
    }),
    movement: {
      ...movement,
      movementCostFeet: movementFeet(
        Number(movement.movementCostFeet) -
          Number(leg.costFeet) +
          Number(costFeet),
      ),
      legs,
    },
    hurts: leg.hurts,
  };
}

function moverCanStillMove(
  state: BattleState,
  mover: BattleCreatureState,
  movement: BattleResolvedMovement,
): boolean {
  const { moverId, speedKind, spendsTurnMovement, crawled } = movement;
  const costFeet = remainingMovementCostFeet(state, movement);
  // Movement that the turn pays for has the walked feet deducted already. Any
  // other walk goes "up to your Speed" in all, so its walked feet count too.
  const budgetFeet = spendsTurnMovement
    ? battleMovementBudgetForActor(state, moverId, speedKind).remainingFeet
    : movementFeet(
        Math.max(
          0,
          Number(readiedMovementBudgetForActor(state, moverId, speedKind)) -
            Number(walkedMovementCostFeet(movement)),
        ),
      );
  return (
    // A jump of the Jump spell is paid with its first feet, so the rest is free.
    (Number(costFeet) === 0
      ? Number(mover.hp) > 0
      : combatantCanMoveWithBudget(state, moverId, budgetFeet) &&
        Number(costFeet) <= Number(budgetFeet)) &&
    suspensionMoveCanStillComplete(state, mover, movement) &&
    // Prone since it declared a walk: its only movement is now to crawl.
    (crawled === true || plainStepMovementActivity(state, mover) !== "crawling")
  );
}

function suspensionMoveCanStillComplete(
  state: BattleState,
  mover: BattleCreatureState,
  movement: BattleResolvedMovement,
): boolean {
  const suspension = movement.controlledVerticalSuspensionMovement;
  if (suspension?.movementMode !== "selfAltitude") return true;
  return selfAltitudeMovementStillValid(
    state,
    mover,
    suspension,
    movement.spendsTurnMovement,
  );
}

/**
 * The battle once the whole movement is made. A mover that can't make it any more,
 * because a hit since it was declared left it too little Speed or knocked it
 * Prone, stays, and spends no movement (ASSUMPTIONS A160, A190).
 */
export function applyBattleMovement(
  state: BattleState,
  movement: BattleResolvedMovement,
): BattleState {
  const mover = state.combatants.get(movement.moverId);
  if (mover === undefined || !moverCanStillMove(state, mover, movement)) {
    return state;
  }
  return stateWithMovementMade(state, mover, movement, {
    costFeet: remainingMovementCostFeet(state, movement),
    ends: true,
  });
}

function stateWithMovementMade(
  state: BattleState,
  mover: BattleCreatureState,
  movement: BattleResolvedMovement,
  made: {
    readonly costFeet: MovementFeet;
    /** Whether the movement ends here: it lands, or reaches its altitude. */
    readonly ends: boolean;
  },
): BattleState {
  const nextMover = movement.spendsTurnMovement
    ? {
        ...mover,
        movementSpentFeet: movementFeet(
          Number(mover.movementSpentFeet) + Number(made.costFeet),
        ),
      }
    : mover;
  const landedMover =
    made.ends &&
    movement.fixedCostMovementReplacement?.landing
      .difficultTerrainAcrobatics === "failed"
      ? battleCreatureStateWithKnockOutPreservedConditions(
          nextMover,
          applyCondition(nextMover.standaloneConditions, "prone"),
        )
      : nextMover;
  const combatants = new Map(state.combatants).set(
    movement.moverId,
    landedMover,
  );
  const movedState = normalizeBattleGrapples({
    ...state,
    currentTurnResources:
      movement.spendsTurnMovement && movement.moverId === currentActorId(state)
        ? markMovementSpentForMovementActionBonusActionExclusion(
            state.currentTurnResources,
          )
        : state.currentTurnResources,
    combatants,
  });
  return made.ends
    ? applyControlledVerticalSuspensionMovement(movedState, movement)
    : movedState;
}
