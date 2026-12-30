// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-thrown-detonation
// A Magic action that throws charges off a worn item, which detonate together.
// RAW (SRD 5.2.1, magic-items.md, "Necklace of Fireballs"): "You can take a
// Magic action to detach a bead and throw it up to 60 feet away. When it
// reaches the end of its trajectory, the bead detonates as a level 3 Fireball
// (save DC 15). You can hurl multiple beads, or even the whole necklace, at one
// time." Nobody casts a spell (ASSUMPTIONS.md A169).
import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { thrownDetonationDamageDice } from "@dnd/shared-algebras/thrown-detonation-algebra";
import {
  wornItemThrownDetonation,
  wornItemWithChargesLeft,
  type WornItem,
  type WornThrownDetonation,
} from "@dnd/shared-algebras/worn-item-algebra";
import { resourceCount, type DamageType } from "@dnd/shared/types";
import { Result } from "effect";

import {
  validateRolledDiceFillForDiceExpr,
  type BattleActDiscoveryCandidate,
  type BattleFill,
  type BattleHoleId,
  type BattleInterruptConsumerOptions,
  type BattleResolutionInputForSubject,
  type BattleResolutionResult,
  type BattleState,
  type BattleUnitFeatureRollHole,
  type BattleUnitFeatureSavingThrowOutcomeHole,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { characterHeldItemProcedureRef } from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  objectIgnitionFactsIssue,
  objectIgnitionOutcomes,
} from "./area-object-ignition.ts";
import {
  extendSavingThrowOngoingFeatures,
  ongoingFeatureEnemyRelationshipDecisionRequired,
} from "./attack-roll.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";
import { stateWithCreature } from "./held-potion-outcome.ts";
import { openAfterDamageSequenceInterruptWindow } from "./interrupt-execution.ts";
import { creatureCanTakeMagicItemAction } from "./magic-item-action.ts";
import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { reactionSpatialFactsFillIssue } from "./reaction-spatial-facts-validation.ts";
import { invalidResult } from "./result-helpers.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import {
  settleSavedAreaDamage,
  type SavedAreaDamageHit,
} from "./saved-area-damage.ts";
import { unitFeatureSavingThrowProjection } from "./unit-feature-saving-throw.ts";
import { wildShapeFormLimbsCanHandleObjects } from "./wild-shape-equipment.ts";
import { wornItemsInEffect } from "./worn-items.ts";

export type WornItemChargeThrowSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "throwWornItemCharges" }
>;

type DetonationSaveHole = Extract<
  BattleUnitFeatureSavingThrowOutcomeHole,
  { readonly areaInput: { readonly kind: "pointOriginSphereSaveDamageArea" } }
>;
type SaveFill = Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;

/** A worn item whose charges the creature can throw now. */
type ThrowableItem = {
  readonly thrower: CharacterBattleCreatureState;
  readonly item: WornItem;
  readonly thrown: WornThrownDetonation;
  /** The item as the source of the fires it starts. */
  readonly procedureRef: BattleProcedureExecutionRef;
};

/**
 * A Wild Shape form throws charges only off an item that it wears, and only if
 * its limbs can handle objects. The table judged both as the form was taken.
 */
function throwableItems(
  state: BattleState,
  actorId: CombatantId,
): readonly ThrowableItem[] {
  const thrower = state.combatants.get(actorId);
  if (
    !isCharacterBattleCreatureState(thrower) ||
    thrower.origin.selectedLoadout.wornItems === undefined ||
    !limbsCanHandleObjects(state, thrower) ||
    !creatureCanTakeMagicItemAction(state, thrower)
  )
    return [];
  return wornItemsInEffect(state, thrower).flatMap((item) => {
    const thrown = wornItemThrownDetonation(item);
    const procedureRef = characterHeldItemProcedureRef(
      thrower.origin.execution,
      { kind: "wornChargedItem", instanceId: item.instanceId },
    );
    return thrown === undefined || procedureRef === undefined
      ? []
      : [{ thrower, item, thrown, procedureRef }];
  });
}

function limbsCanHandleObjects(
  state: BattleState,
  creature: CharacterBattleCreatureState,
): boolean {
  const wildShape = combatantActiveDruidWildShape(state, creature);
  return (
    wildShape === null ||
    wildShapeFormLimbsCanHandleObjects(wildShape.effect.formLimbs)
  );
}

/** One act for each number of charges the wearer can throw together. */
export function wornItemChargeThrowActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return throwableItems(state, actorId).flatMap((throwable) => {
    const save = detonationSave(state, throwable);
    return Array.from({ length: throwable.thrown.remaining }, (_, index) => {
      const charges = resourceCount(index + 1);
      return {
        subject: {
          tag: "runtimeCommand" as const,
          actorId,
          command: "throwWornItemCharges" as const,
          instanceId: throwable.item.instanceId,
          charges,
        },
        initialHoles: [
          { ...save, ...detonationHoleKey(state, throwable, charges, "save") },
        ],
      };
    });
  });
}

function detonationHoleKey(
  state: BattleState,
  { thrower, item, thrown }: ThrowableItem,
  charges: number,
  step: "save" | "damage",
) {
  const occurrence = JSON.stringify([
    state.battleId,
    state.initiative.round,
    thrower.origin.execution.scopeRef,
    item.instanceId,
    thrown.remaining,
    charges,
  ]);
  const key = `battle:worn-item-detonation:${occurrence}:${step}`;
  return { holeId: holeId(key), holeInstanceKey: holeInstanceKey(key) };
}

/**
 * The save of every creature that the item's magic can reach. Nothing passes the
 * barrier of a Resilient Sphere, around the thrower or another creature.
 */
function detonationSave(
  state: BattleState,
  { thrower: { combatantId: actorId }, thrown: { detonation } }: ThrowableItem,
): Omit<DetonationSaveHole, "holeId" | "holeInstanceKey"> {
  const { save, throwRangeFeet, radiusFeet } = detonation;
  const targetIds = combatantIdsReachableBy(state, actorId).filter(
    (targetId) =>
      magicalEffectTargetsInterdictionMessage({
        state,
        source: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
        targetIds: [targetId],
      }) === null,
  );
  return {
    kind: "savingThrowOutcome",
    label: `Thrown item charges ${save.ability.toUpperCase()} Saving Throws`,
    areaInput: {
      kind: "pointOriginSphereSaveDamageArea",
      rangeFeet: throwRangeFeet,
      radiusFeet,
    },
    ...unitFeatureSavingThrowProjection({
      state,
      actorId,
      targetIds,
      ability: save.ability,
      dc: { kind: "fixed", dc: save.dc },
      against: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
    }),
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: actorId,
      damagedIds: targetIds,
      distanceIsAsked: false,
    }),
  };
}

type WornItemChargeThrowInput =
  BattleResolutionInputForSubject<WornItemChargeThrowSubject> &
    BattleInterruptConsumerOptions;

export function resolveWornItemChargeThrow(
  input: WornItemChargeThrowInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { charges, instanceId, actorId } = subject;
  const throwable = throwableItems(state, actorId).find(
    ({ item }) => item.instanceId === instanceId,
  );
  if (throwable === undefined || charges > throwable.thrown.remaining)
    return invalidResult(
      state,
      "staleSubject",
      "The worn item has no such charges to throw now.",
    );
  const hole: DetonationSaveHole = {
    ...detonationSave(state, throwable),
    ...detonationHoleKey(state, throwable, charges, "save"),
  };
  const [saveFill, ...damageFills] = fills;
  if (saveFill === undefined) return needsHolesResult(state, subject, [hole]);
  const saves = detonationSaves(state, actorId, hole, saveFill);
  return Result.isFailure(saves)
    ? invalidResult(state, "invalidFill", saves.failure)
    : resolveDetonationDamage(input, throwable, saves.success, damageFills);
}

type DetonationSaves = {
  readonly outcomes: ReturnType<
    typeof savingThrowOutcomesThatStand
  >["outcomes"];
  readonly relationshipFacts: NonNullable<
    ReturnType<typeof parseSavingThrowRelationshipFacts>
  >;
  readonly spatialFacts: NonNullable<SaveFill["spatialFacts"]>;
  readonly objectIgnitionFacts: Parameters<typeof objectIgnitionOutcomes>[0];
};

/** The saves of the creatures in the area, or why the fill can't give them. */
function detonationSaves(
  state: BattleState,
  actorId: CombatantId,
  hole: DetonationSaveHole,
  fill: BattleFill,
): Result.Result<DetonationSaves, string> {
  if (fill.kind !== "savingThrowOutcome" || fill.holeId !== hole.holeId)
    return Result.fail(
      "The saving throws do not answer this thrown item's detonation.",
    );
  const reactionFactsIssue = reactionSpatialFactsFillIssue(fill);
  if (reactionFactsIssue !== null) return Result.fail(reactionFactsIssue);
  return Result.flatMap(detonationArea(hole, fill), (area) => {
    const relationshipFacts = parseSavingThrowRelationshipFacts(
      fill.relationshipFacts ?? [],
      actorId,
      area.outcomes.map(({ targetId }) => targetId),
      ongoingFeatureEnemyRelationshipDecisionRequired(
        state,
        actorId,
        "enemySavingThrow",
      ),
    );
    return relationshipFacts === null
      ? Result.fail(
          "Relationship facts must answer the saving throw's request.",
        )
      : Result.succeed({
          ...area,
          relationshipFacts,
          spatialFacts: fill.spatialFacts ?? [],
        });
  });
}

/** What the table puts in the area, and how each creature in it saved. */
function detonationArea(
  hole: DetonationSaveHole,
  { value }: SaveFill,
): Result.Result<
  Pick<DetonationSaves, "outcomes" | "objectIgnitionFacts">,
  string
> {
  if (
    !("area" in value) ||
    value.area.kind !== "pointOriginSphereSaveDamageArea"
  )
    return Result.fail(
      "A thrown item's detonation needs the facts of its area around a point.",
    );
  const { affectedTargetIds, objectIgnitionFacts } = value.area;
  const { outcomes } = savingThrowOutcomesThatStand(value);
  const issue =
    affectedTargetsIssue(
      hole.targetIds,
      affectedTargetIds,
      outcomes.map(({ targetId }) => targetId),
    ) ?? objectIgnitionFactsIssue(objectIgnitionFacts);
  return issue === null
    ? Result.succeed({ outcomes, objectIgnitionFacts })
    : Result.fail(issue);
}

/** Each creature in the area is one the hole lists, and makes one save. */
function affectedTargetsIssue(
  listedIds: readonly CombatantId[],
  affectedIds: readonly CombatantId[],
  savingIds: readonly CombatantId[],
): string | null {
  const affected = new Set(affectedIds);
  if (
    affected.size !== affectedIds.length ||
    affectedIds.some((targetId) => !listedIds.includes(targetId))
  )
    return "Name each creature in the area once, from the creatures the hole lists.";
  return savingIds.length === affected.size &&
    new Set(savingIds).size === affected.size &&
    savingIds.every((targetId) => affected.has(targetId))
    ? null
    : "Every creature in the area makes one saving throw.";
}

function resolveDetonationDamage(
  input: WornItemChargeThrowInput,
  throwable: ThrowableItem,
  saves: DetonationSaves,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  const { state, subject } = input;
  const { actorId, charges } = subject;
  const thrownState = stateAfterThrow(state, throwable, charges);
  if (Result.isFailure(thrownState))
    return invalidResult(state, "staleSubject", thrownState.failure);
  const afterSaves = extendSavingThrowOngoingFeatures(
    thrownState.success,
    actorId,
    saves.outcomes.map(({ targetId }) => targetId),
    saves.relationshipFacts,
  );
  const damage = detonationDamage(
    state,
    throwable,
    charges,
    saves.outcomes,
    fills,
  );
  if (damage.tag === "needsHoles")
    return needsHolesResult(state, subject, [damage.hole]);
  if (damage.tag === "invalid")
    return invalidResult(state, "invalidFill", damage.message);
  const settled = settleSavedAreaDamage({
    state: afterSaves,
    damageSourceId: actorId,
    damageRollId: damage.damageRollId,
    ability: throwable.thrown.detonation.save.ability,
    rolled: damage.rolled,
    hits: damage.hits,
    fills: damage.lifecycleFills,
    spatialFacts: saves.spatialFacts,
    battleObserverSenses: input.battleObserverSenses,
  });
  if (settled.tag === "needsHoles")
    return needsHolesResult(state, subject, settled.holes);
  if (settled.tag === "invalid")
    return invalidResult(state, "invalidFill", settled.message);
  return openAfterDamageSequenceInterruptWindow({
    state: settled.state,
    subject,
    events: settled.events,
    objectDamages: [],
    objectIgnitions: objectIgnitionOutcomes(saves.objectIgnitionFacts, {
      sourceCombatantId: actorId,
      sourceProcedureRef: throwable.procedureRef,
    }),
    droppedObjects: [],
    handledInterruptTrigger: input.handledInterruptTrigger,
  });
}

/** The state once the Magic action is taken and the charges are off the item. */
function stateAfterThrow(
  state: BattleState,
  { thrower, item, thrown }: ThrowableItem,
  charges: number,
): Result.Result<BattleState, string> {
  const action = spendActivationResource(state.currentTurnResources, {
    kind: "action",
    action: "magic",
  });
  if (Result.isFailure(action))
    return Result.fail("The Magic action to throw charges is unavailable.");
  const { origin } = thrower;
  const { wornItems, ...loadout } = origin.selectedLoadout;
  const debited = (worn: WornItem) =>
    worn.instanceId === item.instanceId
      ? wornItemWithChargesLeft(worn, resourceCount(thrown.remaining - charges))
      : worn;
  const [first, ...rest] = wornItems ?? [item];
  return Result.succeed({
    ...stateWithCreature(state, thrower.combatantId, {
      ...thrower,
      origin: {
        ...origin,
        selectedLoadout: {
          ...loadout,
          wornItems: [debited(first), ...rest.map(debited)],
        },
      },
    }),
    currentTurnResources: action.success,
  });
}

type DetonationDamage =
  | {
      readonly tag: "ok";
      readonly damageRollId: BattleHoleId;
      readonly rolled: ReadonlyMap<DamageType, number>;
      readonly hits: readonly SavedAreaDamageHit[];
      readonly lifecycleFills: readonly BattleFill[];
    }
  | { readonly tag: "needsHoles"; readonly hole: BattleUnitFeatureRollHole }
  | { readonly tag: "invalid"; readonly message: string };

/** The one damage roll for the whole area; an area without creatures needs none. */
function detonationDamage(
  state: BattleState,
  throwable: ThrowableItem,
  charges: number,
  outcomes: DetonationSaves["outcomes"],
  fills: readonly BattleFill[],
): DetonationDamage {
  const { detonation } = throwable.thrown;
  const { damageType } = detonation.damage;
  const expr = thrownDetonationDamageDice(detonation, charges);
  const key = detonationHoleKey(state, throwable, charges, "damage");
  const damaged = (total: number, lifecycleFills: readonly BattleFill[]) => ({
    tag: "ok" as const,
    damageRollId: key.holeId,
    rolled: new Map([[damageType, total]]),
    hits: outcomes.map(({ targetId, succeeded }) => ({ targetId, succeeded })),
    lifecycleFills,
  });
  if (outcomes.length === 0) return damaged(0, fills);
  const [roll, ...lifecycleFills] = fills;
  if (roll === undefined)
    return {
      tag: "needsHoles",
      hole: {
        kind: "rolledDice",
        ...key,
        label: `Thrown item charges damage (${expr.dice}d${expr.dieSize} ${damageType})`,
      },
    };
  if (
    roll.kind !== "rolledDice" ||
    roll.holeId !== key.holeId ||
    roll.weaponDamageDiceRollChoice !== undefined
  )
    return {
      tag: "invalid",
      message: "Roll only the damage of the thrown item's detonation.",
    };
  const issue = validateRolledDiceFillForDiceExpr(roll, expr);
  return issue === null
    ? damaged(rolledDiceTotal(roll.value), lifecycleFills)
    : { tag: "invalid", message: issue };
}
