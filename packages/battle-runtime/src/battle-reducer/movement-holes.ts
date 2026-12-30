import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import type { BattleMovementSpeedKind } from "../battle-subjects.ts";
import type {
  BattleFill,
  BattleMovementHole,
  BattleNotTakenFill,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleLineDirectionId, CombatantId } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { creatureIsEnclosed } from "./enclosing-barrier.ts";
import {
  MOVEMENT_HOLE_ID,
  MOVEMENT_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveWithBudget,
  creatureIsHeldInPlace,
  effectiveMovementSpeed,
  effectiveWalkSpeed,
  halfSpeedRoundedDown,
  representedMovementSpeedKinds,
} from "./movement-speed.ts";
import { maxFixedCostMovementReplacementDistanceFeet } from "./fixed-cost-movement-replacement.ts";
import {
  movementTableFacts,
  type MovementTableFacts,
  rollingBarrierTableFacts,
} from "./movement-fact-requests.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import type { BoundFixedCostMovementReplacementEffect } from "./spell-modifier-binding.ts";

/** The table's answer that a creature that has to move has nowhere to go. */
export function isMovementNotTaken(
  fill: BattleFill,
): fill is BattleNotTakenFill {
  return fill.kind === "notTaken" && fill.holeId === MOVEMENT_HOLE_ID;
}

type OrdinaryMovementHole = Extract<
  BattleMovementHole,
  { readonly brutalStrikeForcefulBlow?: never }
>;

export function movementHole(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
  fleesFromId?: CombatantId,
  ordinaryTurnMovement = true,
): OrdinaryMovementHole {
  const budget = battleMovementBudgetForActor(state, actorId);
  return movementHoleWithBudget(
    actorId,
    budget.remainingFeet,
    movementTableFacts(
      state,
      actorId,
      battleObserverSenses,
      fleesFromId,
      ordinaryTurnMovement,
    ),
    budget.speedKinds.map((speedKind) => ({
      kind: speedKind.kind,
      movementBudgetFeet: speedKind.remainingFeet,
    })),
  );
}

function withoutSelfAltitude(
  requests: BattleMovementHole["factRequests"],
): BattleMovementHole["factRequests"] {
  return requests.map((request) => {
    if (request.kind !== "controlledVerticalSuspensionMovement") return request;
    const { selfAltitude: _selfAltitude, ...surface } = request;
    return surface;
  });
}

/** The question of the Jump spell's jump also asks how the jumper lands. */
export function fixedCostMovementReplacementHole(
  state: BattleState,
  hole: OrdinaryMovementHole,
  effect: BoundFixedCostMovementReplacementEffect,
): OrdinaryMovementHole {
  return {
    ...hole,
    factRequests: [
      ...withoutSelfAltitude(hole.factRequests),
      {
        kind: "fixedCostMovementReplacement",
        required: true,
        movementCostFeet: effect.movementCostFeet,
        maxDistanceFeet: maxFixedCostMovementReplacementDistanceFeet(
          state,
          hole.actorId,
          effect,
        ),
      },
    ],
  };
}

/** The question of a move that a spell's caster directs also asks for its direction. */
export function directedMovementHole(
  state: BattleState,
  actorId: CombatantId,
  directionId: BattleLineDirectionId,
  battleObserverSenses: BattleObserverSenses | undefined,
): OrdinaryMovementHole {
  const hole = movementHole(state, actorId, battleObserverSenses);
  return {
    ...hole,
    factRequests: [
      ...withoutSelfAltitude(hole.factRequests),
      { kind: "directedMove", required: true, directionId },
    ],
  };
}

export function activeStepOfTheWindCarry(
  state: BattleState,
  actorId: CombatantId,
) {
  if (actorId !== currentActorId(state)) return undefined;
  return state.currentTurnResources.heightenedStepOfTheWindCarriedCreatures.find(
    ({ carrierId, carriedCreatureId }) =>
      carrierId === actorId &&
      carriedCreatureId !== actorId &&
      state.combatants.has(carriedCreatureId),
  );
}

/** The Move's question also names the creature that a Step of the Wind carries along. */
export function withCarriedCreature(
  state: BattleState,
  hole: ReturnType<typeof movementHole>,
): ReturnType<typeof movementHole> {
  const carry = activeStepOfTheWindCarry(state, hole.actorId);
  if (carry === undefined) return hole;
  return {
    ...hole,
    carriedCreature: {
      combatantId: carry.carriedCreatureId,
      sourceProcedureRef: carry.sourceProcedureRef,
    },
  };
}

export function readiedMovementHole(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
  fleesFromId?: CombatantId,
): OrdinaryMovementHole {
  const actor = state.combatants.get(actorId);
  const speedKinds =
    actor === undefined
      ? []
      : representedMovementSpeedKinds(state, actor).map((kind) => ({
          kind,
          movementBudgetFeet: readiedMovementBudgetForActor(
            state,
            actorId,
            kind,
          ),
        }));
  return movementHoleWithBudget(
    actorId,
    readiedMovementBudgetForActor(state, actorId),
    movementTableFacts(state, actorId, battleObserverSenses, fleesFromId),
    speedKinds,
  );
}

export function movementHoleWithBudget(
  actorId: CombatantId,
  movementBudgetFeet: MovementFeet,
  tableFacts: MovementTableFacts,
  speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly movementBudgetFeet: MovementFeet;
  }[] = [{ kind: "walk", movementBudgetFeet }],
): OrdinaryMovementHole {
  return {
    kind: "movement",
    holeInstanceKey: MOVEMENT_HOLE_INSTANCE,
    holeId: MOVEMENT_HOLE_ID,
    label: "Movement",
    actorId,
    movementBudgetFeet,
    speedKinds,
    ...tableFacts,
  };
}

export function readiedMovementBudgetForActor(
  state: BattleState,
  actorId: CombatantId,
  speedKind: BattleMovementSpeedKind = "walk",
): MovementFeet {
  const actor = state.combatants.get(actorId);
  return actor === undefined || creatureIsHeldInPlace(state, actor)
    ? movementFeet(0)
    : effectiveMovementSpeed(state, actor, speedKind);
}

/**
 * Whether the creature can choose "to move up to your Speed in response" to a
 * trigger (SRD 5.2.1 rules-glossary.md, "Ready"). It moves in another turn, so
 * the movement that it has left in this one doesn't matter.
 */
export function combatantCanReadyMovement(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  const actor = state.combatants.get(actorId);
  return (
    actor !== undefined &&
    representedMovementSpeedKinds(state, actor).some((kind) =>
      combatantCanMoveWithBudget(
        state,
        actorId,
        readiedMovementBudgetForActor(state, actorId, kind),
      ),
    )
  );
}

/** The roll an enclosed creature can give its barrier now, or null if it can't. */
export function rollEnclosingBarrierMovementHole(
  state: BattleState,
  actorId: CombatantId,
): BattleMovementHole | null {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || !creatureIsEnclosed(actor)) return null;
  const budgetFeet = halfSpeedRoundedDown(effectiveWalkSpeed(state, actor));
  return Number(budgetFeet) === 0
    ? null
    : {
        ...movementHoleWithBudget(
          actorId,
          budgetFeet,
          rollingBarrierTableFacts(state, actorId),
        ),
        label: "Roll of the barrier",
      };
}
