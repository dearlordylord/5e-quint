import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { type BattleSubject } from "../battle-subjects.ts";
import { type BattleObjectId, CombatantId } from "../identity.ts";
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
  BattleState,
} from "../battle-state-execution.ts";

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
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "executeCompelledDrop";
    }
  >,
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
