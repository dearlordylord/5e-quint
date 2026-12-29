import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import type { BattleFill } from "../battle-state-execution.ts";

/**
 * What a list in an answer means to the engine: an order, a set, or a set that
 * says the same when it is empty as when it is left out.
 */
type BattleFillListMeaning = "order" | "set" | "setOrAbsent";

/**
 * Every list an answer can hold, by its field and what holds it: the nearest
 * field around it, or the kind of answer. A field that means the same wherever
 * it is stands alone.
 */
export const BATTLE_FILL_LISTS: ReadonlyMap<string, BattleFillListMeaning> =
  new Map(
    Object.entries({
      spatialFacts: "setOrAbsent",
      relationshipFacts: "setOrAbsent",
      provokedOpportunityAttacks: "set",
      frightenedSourceApproaches: "setOrAbsent",
      magicSuppressionTransit: "set",
      path: "order",
      d20TestRerolls: "order",
      d20TestAddedDice: "order",
      // The Stat Block's order of its damage components.
      statBlockDamageSelection: "order",

      "abilityCheck.reactionReductionRangeFacts": "set",
      "acrobaticMovement.paths": "set",
      "area.affectedCreatureWitnesses": "set",
      "area.affectedObjectIds": "set",
      "area.affectedTargetIds": "set",
      "area.creaturePushes": "set",
      "area.nonmagicalUnattendedObjectDamageFacts": "set",
      "area.objectIgnitionFacts": "set",
      "area.stagedConditionAutomaticSuccessFacts": "set",
      "area.unsecuredObjectPushes": "set",
      "areaCrossing.sources": "set",
      "areaDifficultTerrain.sources": "set",
      // A chosen floor belongs to the die at its position.
      "attackDamageDieFloorChoice.dice": "order",
      "auraMembership.nonOriginCombatantIds": "set",
      "candidates.results": "order",
      "choice.fills": "order",
      "creatureSpaceTraversal.occupiedSpaces": "set",
      "creatures.ammunitionStocks": "set",
      "d20RollModifierDice.results": "order",
      "damageRelationshipDecisions.answers": "set",
      "deathSavingThrow.d20RollModifierDice": "order",
      "endTurnOccurrenceOrder.occurrenceIds": "order",
      "frightenedSourceSight.sourceFacts": "set",
      "grantedFlightEndDisposition.reactionSpellTargetFacts": "set",
      // Left out, the thrown Gear isn't reported yet. Empty, none was dropped.
      "heldObjectFacts.droppedThrownGear": "set",
      "heldObjectFacts.objectIds": "set",
      "healingPoolTouch.removeConditions": "set",
      "hitPointHealingDistribution.allocations": "set",
      // A new light gets its identity from its position.
      "movableLightPlacement.lights": "order",
      "movement.additionalSpeedSegments": "order",
      "movementCostArea.crossings": "set",
      // The spell damages its targets in this order.
      "objectContactTargets.targetIds": "order",
      "objectDropResolution.outcomes": "set",
      "path.draggedGrappledTargetIds": "set",
      "persistentAreaSourceTurnTranslation.affectedCombatantIdsInResolutionOrder":
        "order",
      "persistentAreaSourceTurnTranslation.sameSpellAreaMembership":
        "setOrAbsent",
      // Creatures with one Initiative count take their turns in this order.
      "reanimatedCreatures.creatures": "order",
      "reanimatedCreatures.initiativeRolls": "set",
      "rolledDice.results": "order",
      "rolledDice.spellDamageRollAbilityModifiers": "set",
      "rolledDice.value": "order",
      "sameSpellAreaMembership.areas": "set",
      // The targets save and take their damage in this order.
      "savingThrowOutcome.outcomes": "order",
      "simultaneousDamageOrder.damagedIds": "order",
      "simultaneousEffectOrder.effects": "order",
      "spatialFacts.enemies": "set",
      "spatialFacts.targetIds": "set",
      "spellAreaChoice.affectedOngoingSpellEffects": "set",
      "spellAreaChoice.creatureTypes": "set",
      "spellAreaChoice.spellCreatedDarknessOverlaps": "set",
      "spellAreaChoice.insideIds": "set",
      "spellAreaChoice.spellCreatedLightOverlaps": "set",
      "spellAreaChoice.unaffectedCreatureIds": "set",
      "spellDamageReroll.dice": "set",
      // The spell gives its darts and rays to its targets in this order.
      "spellTargetAllocation.allocations": "order",
      "spellTargetList.targetIds": "order",
      "startTurnOccurrenceOrder.occurrenceIds": "order",
      "statBlockRechargeRoll.value": "set",
      "summonedCreatureOrders.creatures": "set",
      "targetAbilityChoices.choices": "set",
      "toolPossessionFacts.toolIdsOnPerson": "set",
      "weaponDamageDiceRollChoice.candidates": "order",
      "wildShapeEquipmentDisposition.choices": "set",
    } as const satisfies Record<string, BattleFillListMeaning>),
  );

/** The entry of a list in {@link BATTLE_FILL_LISTS}, or none. */
export function battleFillListKey(
  field: string,
  holder: string,
): string | undefined {
  return [`${holder}.${field}`, field].find((key) =>
    BATTLE_FILL_LISTS.has(key),
  );
}

/** What holds the lists of a field's value. An answer's `value` says nothing. */
export function battleFillListHolder(field: string, holder: string): string {
  return field === "value" ? holder : field;
}

/**
 * An answer's structure, with every set in one order. Two answers of a kind say
 * the same exactly when their keys are equal.
 */
export function battleFillKey(fill: object, kind: BattleFill["kind"]): string {
  return canonicalStructuralKey(withSetsInOneOrder(fill, kind));
}

type FieldEntry = readonly [string, unknown];

function withSetsInOneOrder(value: unknown, holder: string): unknown {
  if (Array.isArray(value)) {
    return value.map((member) => withSetsInOneOrder(member, holder));
  }
  if (typeof value !== "object" || value === null) return value;
  // An answer within an answer holds its own lists.
  const owner =
    holder === "fills" && "kind" in value ? String(value.kind) : holder;
  return Object.fromEntries(
    Object.entries(value).flatMap(([field, member]): readonly FieldEntry[] => {
      // A field that is undefined says what one left out says.
      if (member === undefined) return [];
      const inOneOrder = withSetsInOneOrder(
        member,
        battleFillListHolder(field, owner),
      );
      return Array.isArray(inOneOrder)
        ? listInOneOrder(field, owner, inOneOrder)
        : [[field, inOneOrder]];
    }),
  );
}

/** The field with its list in one order, or no field for a list that says nothing. */
function listInOneOrder(
  field: string,
  holder: string,
  list: readonly unknown[],
): readonly FieldEntry[] {
  const key = battleFillListKey(field, holder);
  const meaning = key === undefined ? "order" : BATTLE_FILL_LISTS.get(key);
  if (meaning === "order") return [[field, list]];
  return meaning === "setOrAbsent" && list.length === 0
    ? []
    : [[field, list.map(canonicalStructuralKey).sort()]];
}
