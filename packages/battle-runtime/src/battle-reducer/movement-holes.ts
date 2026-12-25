import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import type { BattleMovementSpeedKind } from "../battle-subjects.ts";
import type {
  BattleFill,
  BattleMovementHole,
  BattleNotTakenFill,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { frightenedSourceIdsField } from "./frightened-approach.ts";
import { opportunityAttackReactorsField } from "./opportunity-attack-reactors.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  MOVEMENT_HOLE_ID,
  MOVEMENT_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import {
  battleMovementBudgetForActor,
  effectiveMovementSpeed,
  representedMovementSpeedKinds,
} from "./movement-speed.ts";

/** The table's answer that a creature that has to move has nowhere to go. */
export function isMovementNotTaken(
  fill: BattleFill,
): fill is BattleNotTakenFill {
  return fill.kind === "notTaken" && fill.holeId === MOVEMENT_HOLE_ID;
}

export function movementHole(
  state: BattleState,
  actorId: CombatantId,
  fleesFromId?: CombatantId,
): Extract<BattleMovementHole, { readonly brutalStrikeForcefulBlow?: never }> {
  const budget = battleMovementBudgetForActor(state, actorId);
  return {
    ...movementHoleWithBudget(
      actorId,
      budget.remainingFeet,
      budget.speedKinds.map((speedKind) => ({
        kind: speedKind.kind,
        movementBudgetFeet: speedKind.remainingFeet,
      })),
    ),
    ...frightenedSourceIdsField(state, actorId, fleesFromId),
    ...opportunityAttackReactorsField(state, actorId),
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
  fleesFromId?: CombatantId,
): Extract<BattleMovementHole, { readonly brutalStrikeForcefulBlow?: never }> {
  const actor = state.combatants.get(actorId);
  const speedKinds =
    actor === undefined
      ? []
      : representedMovementSpeedKinds(state, actor).map((kind) => ({
          kind,
          movementBudgetFeet: effectiveMovementSpeed(state, actor, kind),
        }));
  return {
    ...movementHoleWithBudget(
      actorId,
      readiedMovementBudgetForActor(state, actorId),
      speedKinds,
    ),
    ...frightenedSourceIdsField(state, actorId, fleesFromId),
    ...opportunityAttackReactorsField(state, actorId),
  };
}

export function movementHoleWithBudget(
  actorId: CombatantId,
  movementBudgetFeet: MovementFeet,
  speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly movementBudgetFeet: MovementFeet;
  }[] = [{ kind: "walk", movementBudgetFeet }],
): Extract<BattleMovementHole, { readonly brutalStrikeForcefulBlow?: never }> {
  return {
    kind: "movement",
    holeInstanceKey: MOVEMENT_HOLE_INSTANCE,
    holeId: MOVEMENT_HOLE_ID,
    label: "Movement",
    actorId,
    movementBudgetFeet,
    speedKinds,
  };
}

export function readiedMovementBudgetForActor(
  state: BattleState,
  actorId: CombatantId,
  speedKind: BattleMovementSpeedKind = "walk",
): MovementFeet {
  const actor = state.combatants.get(actorId);
  return actor === undefined
    ? movementFeet(0)
    : effectiveMovementSpeed(state, actor, speedKind);
}
