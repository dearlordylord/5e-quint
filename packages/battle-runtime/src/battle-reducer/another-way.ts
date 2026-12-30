import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import type {
  BattleFill,
  BattleMovementHole,
  BattleResolvedMovement,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { walkedMovementCostFeet } from "./battle-movement.ts";
import { readiedMovementHole } from "./movement-holes.ts";
import { combatantCanMoveWithBudget } from "./movement-speed.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";

const ANOTHER_WAY = "battle:movement:another-way:";

/** Whether the answer is a way after the first one of the same flight. */
export function goesAnotherWay({ holeId: asked }: BattleFill): boolean {
  return asked.startsWith(ANOTHER_WAY);
}

/**
 * The next way of a creature that a spell makes flee and that a Reaction has
 * stopped, or null when it can't go on. It flees with one Reaction, "as far away
 * from you as it can" (SRD 5.2.1 spells.md, "Dissonant Whispers"), so the feet
 * that it has gone count against its Speed.
 */
export function anotherWayHole(
  state: BattleState,
  flight: BattleResolvedMovement,
  fleesFromId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): BattleMovementHole | null {
  const { moverId, answeredHoleIds } = flight;
  const gone = Number(walkedMovementCostFeet(flight));
  const left = (feet: MovementFeet) =>
    movementFeet(Math.max(0, Number(feet) - gone));
  const hole = readiedMovementHole(
    state,
    moverId,
    battleObserverSenses,
    fleesFromId,
  );
  const speedKinds = hole.speedKinds.map(({ kind, movementBudgetFeet }) => ({
    kind,
    movementBudgetFeet: left(movementBudgetFeet),
  }));
  const id = `${ANOTHER_WAY}${
    answeredHoleIds.filter((answered) => answered.startsWith(ANOTHER_WAY))
      .length + 1
  }`;
  return speedKinds.some(({ movementBudgetFeet }) =>
    combatantCanMoveWithBudget(state, moverId, movementBudgetFeet),
  )
    ? {
        ...hole,
        holeId: holeId(id),
        holeInstanceKey: holeInstanceKey(id),
        movementBudgetFeet: left(hole.movementBudgetFeet),
        speedKinds,
        acceptsNotTaken: true,
      }
    : null;
}

/** The caster of the spell that makes the creature flee, readied or not. */
export function flightSourceId(spell: BattleSubject): CombatantId {
  return spell.tag === "runtimeCommand" &&
    spell.command === "releaseReadiedSpell"
    ? spell.readiedSpellCasterId
    : spell.actorId;
}
