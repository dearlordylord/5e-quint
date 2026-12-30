// SRD 5.2.1 Rules Glossary, "Unconscious [Condition]": "you drop whatever
// you're holding." The rule goes with the condition, so nothing here asks what
// gave it. A Stat Block doesn't say what its creature holds, so only a
// character's equipment falls.
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";

import type {
  BattleCreatureState,
  BattleDroppedObjectOutcome,
  BattleState,
} from "../battle-state-execution.ts";
import { battleTablePositionId, type BattleObjectId } from "../identity.ts";
import {
  battleGroundObjectPlacements,
  battleStateWithObjectCustody,
} from "./battle-object-lifecycle.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { canonicalHeldObjectIdsForActor } from "./compelled-behavior-discovery.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import { battleObjectIsOnGround } from "./object-custody-queries.ts";

/** The battle once every Unconscious creature has dropped what it held. */
export function battleStateWithUnconsciousDrops(
  state: BattleState,
): BattleState {
  let dropped = state;
  for (const creature of state.combatants.values()) {
    for (const objectId of objectsUnconsciousCreatureDrops(state, creature)) {
      dropped = battleStateWithObjectCustody(
        dropped,
        creature.combatantId,
        objectId,
        {
          kind: "onGround",
          positionId: battleTablePositionId(
            `where ${creature.combatantId} fell Unconscious`,
          ),
          source: { kind: "unconscious" },
        },
      );
    }
  }
  return dropped;
}

/**
 * A Shield stays: it is "strapped to the arm", where "a weapon must be held"
 * (SRD 5.2.1 Equipment, "Wearing and Wielding Items"), and only the Utilize
 * action doffs it.
 */
function objectsUnconsciousCreatureDrops(
  state: BattleState,
  creature: BattleCreatureState,
): readonly BattleObjectId[] {
  if (
    !isCharacterBattleCreatureState(creature) ||
    !hasCondition(combatantConditions(state, creature), "unconscious") ||
    combatantActiveDruidWildShape(state, creature) !== null
  ) {
    return [];
  }
  const shieldId = creature.origin.selectedLoadout.shield?.itemId;
  return (
    canonicalHeldObjectIdsForActor(state, creature.combatantId) ?? []
  ).filter((objectId) => objectId !== shieldId);
}

/** What fell from the hands of Unconscious creatures between two states. */
export function unconsciousDropsBetween(
  before: BattleState,
  after: BattleState,
): readonly BattleDroppedObjectOutcome[] {
  return battleGroundObjectPlacements(after).flatMap(
    ({ actorId, objectId, source }): readonly BattleDroppedObjectOutcome[] =>
      source.kind === "unconscious" &&
      !battleObjectIsOnGround(before, actorId, objectId)
        ? [{ kind: "objectDropped", actorId, objectId, source }]
        : [],
  );
}
