import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { type BattleSubject } from "../battle-subjects.ts";
import { type BattleObjectId, CombatantId } from "../identity.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { combatantConditions } from "./combatant-conditions.ts";
import {
  dashAwayIsPending,
  dashAwayMovementHole,
  isDashAwayConditionEffect,
  type DashAwayConditionEffect,
} from "./dash-away-condition.ts";
import {
  effectiveHeldOwnedItem,
  heldItemBattleObjectId,
  characterEffectiveLoadoutFromOrigin,
} from "./character-effective-loadout.ts";
import type {
  BattleActiveEffect,
  BattleCompelledDropPositionHole,
  CharacterBattleCreatureState,
  BattleHeldObjectFactsHole,
  BattleHoleId,
  BattleMovementHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { movementHole } from "./movement-holes.ts";
import { combatantCanMoveInState } from "./movement-speed.ts";

export type CompelledNextTurnBehaviorEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "compelledNextTurnBehavior" }
>;

export function compelledNextTurnBehaviorEffectsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly CompelledNextTurnBehaviorEffect[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) {
    return [];
  }
  return actor.activeEffects.filter(
    (effect): effect is CompelledNextTurnBehaviorEffect =>
      effect.kind === "compelledNextTurnBehavior" &&
      effect.expiresAt.combatantId === actorId &&
      effect.expiresAt.round === state.initiative.round,
  );
}

/**
 * A condition effect that makes its creature move away from the effect's
 * source on each of its turns: as far as it can, which ends the turn (Turn
 * Undead), or with a Dash, after which its turn goes on (Fear).
 */
export type MoveAwayConditionEffect =
  | MoveAwayAndEndTurnConditionEffect
  | DashAwayConditionEffect;

export type MoveAwayAndEndTurnConditionEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "condition" }
> & {
  readonly turnRestriction: { readonly kind: "moveAwayFromSource" };
};

/** The actor's move-away condition effects, while it is taking its turn. */
export function moveAwayConditionEffectsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly MoveAwayConditionEffect[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || currentActorId(state) !== actorId) {
    return [];
  }
  const frightened = hasCondition(
    combatantConditions(state, actor),
    "frightened",
  );
  return actor.activeEffects.filter(
    (effect): effect is MoveAwayConditionEffect =>
      isMoveAwayAndEndTurnConditionEffect(effect) ||
      (frightened && isDashAwayConditionEffect(effect)),
  );
}

function isMoveAwayAndEndTurnConditionEffect(
  effect: BattleActiveEffect,
): effect is MoveAwayAndEndTurnConditionEffect {
  return (
    effect.kind === "condition" &&
    effect.turnRestriction?.kind === "moveAwayFromSource"
  );
}

/**
 * The move-away condition effects the actor still has to follow this turn,
 * before it does anything else.
 */
export function pendingMoveAwayConditionEffectsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly MoveAwayConditionEffect[] {
  return moveAwayConditionEffectsForActor(state, actorId).filter(
    (effect) =>
      !isDashAwayConditionEffect(effect) ||
      dashAwayIsPending(state, actorId, effect),
  );
}

/**
 * Where the effect makes its creature move, or null when it can't move at all.
 * A creature that has nowhere to go answers it with `notTaken`.
 */
export function compelledMovementHole(
  state: BattleState,
  actorId: CombatantId,
  effect: BattleActiveEffect & { readonly sourceCombatantId: CombatantId },
  option: "approach" | "flee",
  battleObserverSenses: BattleObserverSenses | undefined,
): BattleMovementHole | null {
  const sourceId = effect.sourceCombatantId;
  const hole = isDashAwayConditionEffect(effect)
    ? dashAwayMovementHole(state, actorId, battleObserverSenses, sourceId)
    : combatantCanMoveInState(state, actorId)
      ? movementHole(
          state,
          actorId,
          battleObserverSenses,
          option === "flee" ? sourceId : undefined,
          false,
        )
      : null;
  return hole === null
    ? null
    : {
        ...hole,
        compelledRoute: {
          sourceId,
          fact: option === "flee" ? "compelledFlee" : "compelledApproach",
        },
        acceptsNotTaken: true,
      };
}

const COMPELLED_DROP_HELD_OBJECT_FACTS_HOLE_INSTANCE = holeInstanceKey(
  "battle:compelled-drop:held-object-facts",
);

export function executeCompelledDropHeldObjectFactsHole(
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "executeCompelledDrop";
    }
  >,
): BattleHeldObjectFactsHole {
  return {
    holeInstanceKey: COMPELLED_DROP_HELD_OBJECT_FACTS_HOLE_INSTANCE,
    holeId: executeCompelledDropHeldObjectFactsHoleId(subject),
    kind: "heldObjectFacts",
    label: "Compelled drop held-object facts",
    actorId: subject.actorId,
  };
}

export function executeCompelledDropHeldObjectFactsHoleId(
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "executeCompelledDrop";
    }
  >,
): BattleHoleId {
  return holeId(
    `battle:compelled-drop:held-object-facts:${subject.actorId}:${subject.effectRef}`,
  );
}

const COMPELLED_DROP_POSITION_HOLE_INSTANCE = holeInstanceKey(
  "battle:compelled-drop:position",
);

export function compelledDropPositionHole(
  state: BattleState,
  subject: Parameters<typeof executeCompelledDropHeldObjectFactsHoleId>[0],
): BattleCompelledDropPositionHole | undefined {
  const actor = state.combatants.get(subject.actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  const objectId = canonicalHeldOwnedItemObjectId(state, actor);
  if (objectId === undefined) return undefined;
  return {
    kind: "compelledDropPosition",
    holeInstanceKey: COMPELLED_DROP_POSITION_HOLE_INSTANCE,
    holeId: holeId(
      JSON.stringify([
        "battle:compelled-drop:position",
        subject.effectRef,
        objectId,
      ]),
    ),
    label: "Where this held item falls in the compelled creature's space",
    actorId: subject.actorId,
    objectId,
  };
}

function canonicalHeldOwnedItemObjectId(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): BattleObjectId | undefined {
  if (creatureIsMistCloud(actor)) return undefined;
  const item = effectiveHeldOwnedItem(state, actor);
  return item === undefined
    ? undefined
    : heldItemBattleObjectId(actor.origin.execution.scopeRef, item.instanceId);
}

export function canonicalHeldObjectIdsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleObjectId[] | null {
  const actor = state.combatants.get(actorId);
  // What a misty cloud holds "can't be dropped" (Gaseous Form).
  if (creatureIsMistCloud(actor)) return [];
  if (!isCharacterBattleCreatureState(actor)) {
    return null;
  }
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  );
  const item = canonicalHeldOwnedItemObjectId(state, actor);
  return [
    ...(item === undefined ? [] : [item]),
    ...(loadout.weapon === undefined ? [] : [loadout.weapon.itemId]),
    ...(loadout.offHandWeapon === undefined
      ? []
      : [loadout.offHandWeapon.itemId]),
    ...(loadout.shield === undefined ? [] : [loadout.shield.itemId]),
  ];
}
