// Small leaf helpers shared by creature state and movement speed avoid a cycle
// between those owners.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SEE_INVISIBILITY_OBSERVER_SIGHT
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.critical-hit-suppression-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.initiative-perception-advantage-template

import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import {
  awayFromBattlefieldPlace,
  combatantIsAwayFromBattlefield,
  combatantIsOffBattlefield,
} from "./away-from-battlefield.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";
import type { SummonedCreaturesBattle } from "./summoned-creatures.ts";
import { hasOpportunityAttackReactionOfAHead } from "./multiple-heads.ts";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type {
  ArmorMagic,
  HeldArmorMagic,
} from "@dnd/shared-algebras/armor-magic-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import { statBlockProcedureBinding } from "../stat-block-execution-state.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
export { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import type { ArmorCategory, HandUse, MovementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import {
  characterEffectiveLoadoutFromOrigin,
  effectiveHeldOwnedItem,
} from "./character-effective-loadout.ts";
import type { BattleEquipmentQuery } from "./object-custody-queries.ts";
import {
  type WildShapeArmorClassWornKind,
  wildShapeEquipmentDispositionWearsKind,
  wildShapeFormLimbsCanHandleObjects,
} from "./wild-shape-equipment.ts";
import {
  type BattleSeeInvisibleEtherealWitness,
  type BattleSeeInvisibleObjectWitness,
  type BattleCreatureState,
  type BattleGrappleEndingCause,
  type BattleGrappleLink,
  type BattleHand,
  type BattleState,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { CharacterBattleLoadoutRef } from "../character-creature-execution-facts.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import { statBlockExecutionForActor } from "./stat-block-execution-for-actor.ts";
export {
  combatantHasSeeInvisibleAndEtherealEffect,
  combatantInvisibleBenefitDenied,
} from "./observer-sight.ts";
import {
  combatantHasSeeInvisibleAndEtherealEffect,
  gatherObserverSightFacts,
  resolveObserverSight,
} from "./observer-sight.ts";
export {
  combatantActiveDruidWildShape,
  combatantHasUnendedDruidWildShapeEffect,
} from "./druid-wild-shape-form-state.ts";

/**
 * Whether the viewer sees the creature from the battle state alone: its
 * conditions and effects, with no senses or spatial facts. A sighting that
 * would need range, cover or light (a special sense) counts as unseen here;
 * a caller with the table's spatial facts asks `resolveObserverSight`.
 */
export function combatantCanSee(
  state: BattleState,
  viewerId: CombatantId,
  seenId: CombatantId,
): boolean {
  const viewer = state.combatants.get(viewerId);
  const seen = state.combatants.get(seenId);
  if (combatantIsAwayFromBattlefield(viewer)) return false;
  const seenPlace = seen === undefined ? null : awayFromBattlefieldPlace(seen);
  // See Invisibility and Truesight reach the Ethereal Plane, and nowhere else.
  if (seenPlace !== null && seenPlace !== "etherealPlane") return false;
  const facts = gatherObserverSightFacts({
    state,
    observer: viewer,
    target: seen,
    senses: [],
    spatial: undefined,
  });
  return facts !== undefined && resolveObserverSight(facts).tag === "sees";
}

export function seeInvisibleRevealsInvisibleObject(
  state: BattleState,
  witness: BattleSeeInvisibleObjectWitness,
): boolean {
  return (
    combatantHasSeeInvisibleAndEtherealEffect(
      state.combatants.get(witness.observerId),
    ) &&
    witness.objectHasInvisibleCondition &&
    witness.hasSightLine &&
    !witness.blockedByOpaqueCover
  );
}

export function seeInvisibleRevealsEtherealWitness(
  state: BattleState,
  witness: BattleSeeInvisibleEtherealWitness,
): boolean {
  return (
    combatantHasSeeInvisibleAndEtherealEffect(
      state.combatants.get(witness.observerId),
    ) &&
    witness.targetPlane === "ethereal" &&
    witness.hasSightLine &&
    !witness.blockedByOpaqueCover
  );
}

export function currentActorId(state: BattleState): CombatantId {
  return currentActing(state.initiative);
}

export function combatantWearingArmorCategory(
  state: BattleState,
  combatant: BattleCreatureState,
  category: ArmorCategory,
): boolean {
  return (
    combatantArmorWearIsEffective(state, combatant) &&
    combatant.armorClass.base.kind === "armor" &&
    combatant.armorClass.base.category === category
  );
}

export function combatantWearingArmor(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  return (
    combatantArmorWearIsEffective(state, combatant) &&
    combatant.armorClass.base.kind === "armor"
  );
}

/**
 * The magic of the armor the combatant has on now. Armor on the ground or
 * merged into a Wild Shape form does nothing. Nothing suppresses magic armor
 * yet; Antimagic Field's suppression of magic items would.
 */
export function combatantArmorMagicInEffect(
  state: BattleState,
  combatant: BattleCreatureState,
): ArmorMagic | undefined {
  return combatant.origin.kind === "character" &&
    combatantWearingArmor(state, combatant)
    ? combatant.origin.selectedLoadout.armor?.magic
    : undefined;
}

function combatantArmorWearIsEffective(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  if (
    combatantActiveDruidWildShape(state, combatant) !== null &&
    !combatantDruidWildShapeEquipmentWearsKind(state, combatant, "armor")
  ) {
    return false;
  }
  if (
    combatant.origin.kind === "character" &&
    combatant.origin.selectedLoadout.armor !== undefined &&
    characterEffectiveLoadoutFromOrigin(
      state,
      combatant.combatantId,
      combatant.origin,
    ).armor === undefined
  ) {
    return false;
  }
  return true;
}

export function combatantWieldingShield(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  if (
    combatantActiveDruidWildShape(state, combatant) !== null &&
    !combatantDruidWildShapeEquipmentWearsKind(state, combatant, "shield")
  ) {
    return false;
  }
  if (
    combatant.origin.kind === "character" &&
    combatant.origin.selectedLoadout.shield !== undefined &&
    characterEffectiveLoadoutFromOrigin(
      state,
      combatant.combatantId,
      combatant.origin,
    ).shield === undefined
  ) {
    return false;
  }
  return (
    combatant.armorClass.leftHandUse === "shield" ||
    combatant.armorClass.rightHandUse === "shield"
  );
}

/** The magic of the Shield the combatant holds now. */
export function combatantHeldArmorMagicInEffect(
  state: BattleState,
  combatant: BattleCreatureState,
): HeldArmorMagic | undefined {
  return combatant.origin.kind === "character" &&
    combatantWieldingShield(state, combatant)
    ? combatant.origin.selectedLoadout.shield?.magic
    : undefined;
}

export function grappledBy(
  state: BattleState,
  targetId: CombatantId,
): BattleGrappleLink | undefined {
  return state.grapples.find((grapple) => grapple.targetId === targetId);
}

/** Whether the target has the Grappled condition from this grappler. */
export function targetIsGrappledBy(
  state: Pick<BattleState, "grapples">,
  targetId: CombatantId,
  grapplerId: CombatantId,
): boolean {
  return state.grapples.some(
    (link) => link.targetId === targetId && link.grapplerId === grapplerId,
  );
}

type BattleHandOccupancy = HandUse | "ownedItem";

export function combatantHandUses(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  grapples: readonly BattleGrappleLink[],
): Readonly<Record<BattleHand, BattleHandOccupancy>> {
  const leftHandUse = combatantWildShapeEffectiveHandUse(
    state,
    combatant,
    combatant.armorClass.leftHandUse,
  );
  const rightHandUse = combatantWildShapeEffectiveHandUse(
    state,
    combatant,
    combatant.armorClass.rightHandUse,
  );
  const unheld =
    combatant.origin.kind === "character"
      ? unheldLoadoutObjects(
          combatant.origin.selectedLoadout,
          characterEffectiveLoadoutFromOrigin(
            state,
            combatant.combatantId,
            combatant.origin,
          ),
        )
      : NO_UNHELD_LOADOUT_OBJECTS;
  const heldHand = effectiveHeldOwnedItem(state, combatant)?.hand;
  return {
    left: handUseForOccupancy(
      heldHand === "left"
        ? "ownedItem"
        : handUseWithUnheldLoadout(leftHandUse, unheld),
      grapples.some(
        (grapple) =>
          grapple.grapplerId === combatant.combatantId &&
          "hand" in grapple &&
          grapple.hand === "left",
      ),
    ),
    right: handUseForOccupancy(
      heldHand === "right"
        ? "ownedItem"
        : handUseWithUnheldLoadout(rightHandUse, unheld),
      grapples.some(
        (grapple) =>
          grapple.grapplerId === combatant.combatantId &&
          "hand" in grapple &&
          grapple.hand === "right",
      ),
    ),
  };
}

/** The first hand, left before right, that holds nothing and grapples nothing. */
export function firstFreeHand(
  state: BattleState,
  combatant: BattleCreatureState,
  grapples: readonly BattleGrappleLink[],
): BattleHand | undefined {
  const hands = combatantHandUses(state, combatant, grapples);
  if (hands.left === "free") return "left";
  if (hands.right === "free") return "right";
  return undefined;
}

/** Which of a character's selected loadout hand objects it no longer holds. */
export type UnheldLoadoutObjects = {
  readonly shield: boolean;
  readonly offHandWeapon: boolean;
  readonly mainWeapon: boolean;
};

const NO_UNHELD_LOADOUT_OBJECTS: UnheldLoadoutObjects = {
  shield: false,
  offHandWeapon: false,
  mainWeapon: false,
};

/** The selected loadout hand objects that the effective loadout no longer holds. */
export function unheldLoadoutObjects(
  selected: CharacterBattleLoadoutRef,
  effective: CharacterBattleLoadoutRef,
): UnheldLoadoutObjects {
  return {
    shield: selected.shield !== undefined && effective.shield === undefined,
    offHandWeapon:
      selected.offHandWeapon !== undefined &&
      effective.offHandWeapon === undefined,
    mainWeapon: selected.weapon !== undefined && effective.weapon === undefined,
  };
}

/**
 * A loadout object no longer held (on the ground or stowed) no longer occupies
 * its hand. A main weapon held with the `two_handed` grip occupies both, so it
 * frees both.
 */
export function handUseWithUnheldLoadout(
  handUse: HandUse,
  unheld: UnheldLoadoutObjects,
): HandUse {
  return Match.value(handUse).pipe(
    Match.when("shield", () => (unheld.shield ? "free" : handUse)),
    Match.when("offWeapon", () => (unheld.offHandWeapon ? "free" : handUse)),
    Match.when("mainWeapon", () => (unheld.mainWeapon ? "free" : handUse)),
    Match.whenOr("free", "grapple", "spellCreatedHeldObject", () => handUse),
    Match.exhaustive,
  );
}

function combatantWildShapeEffectiveHandUse(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  handUse: HandUse,
): HandUse {
  const activeForm = combatantActiveDruidWildShape(state, combatant);
  if (activeForm === null) return handUse;
  const wildShapeEffect = activeForm.effect;
  return Match.value(handUse).pipe(
    Match.when("shield", () =>
      combatantDruidWildShapeEquipmentWearsKind(state, combatant, "shield")
        ? handUse
        : "free",
    ),
    Match.when("mainWeapon", () =>
      wildShapeFormLimbsCanHandleObjects(wildShapeEffect.formLimbs) &&
      wildShapeEquipmentDispositionWearsKind(
        wildShapeEffect.equipmentDisposition,
        "mainWeapon",
      )
        ? handUse
        : "free",
    ),
    Match.when("offWeapon", () =>
      wildShapeFormLimbsCanHandleObjects(wildShapeEffect.formLimbs) &&
      wildShapeEquipmentDispositionWearsKind(
        wildShapeEffect.equipmentDisposition,
        "offHandWeapon",
      )
        ? handUse
        : "free",
    ),
    Match.when("free", () => handUse),
    Match.when("grapple", () => handUse),
    Match.when("spellCreatedHeldObject", () => handUse),
    Match.exhaustive,
  );
}

function combatantDruidWildShapeEquipmentWearsKind(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  kind: WildShapeArmorClassWornKind,
): boolean {
  const activeForm = combatantActiveDruidWildShape(state, combatant);
  if (activeForm === null) {
    return false;
  }
  return wildShapeEquipmentDispositionWearsKind(
    activeForm.effect.equipmentDisposition,
    kind,
  );
}

function handUseForOccupancy(
  occupancy: BattleHandOccupancy,
  occupiedByGrapple: boolean,
): BattleHandOccupancy {
  if (occupiedByGrapple) return "grapple";
  return occupancy;
}

/**
 * `separationFeet` is the least distance the push leaves between the two: the
 * push alone, or added to a known distance before it.
 */
export function endGrapplesAfterStraightAwayPush(
  state: BattleState,
  pusherId: CombatantId,
  pushedId: CombatantId,
  separationFeet: MovementFeet,
): BattleState {
  const grapples = state.grapples.filter(
    (link) =>
      !(
        separationFeet > link.reachFeet &&
        ((link.grapplerId === pusherId && link.targetId === pushedId) ||
          (link.grapplerId === pushedId && link.targetId === pusherId))
      ),
  );
  return grapples.length === state.grapples.length
    ? state
    : { ...state, grapples };
}

/**
 * Drops the grapples that no longer hold: one whose ending cause has come, or
 * whose grappler or target left the battle or the battlefield, or that a
 * barrier now cuts through.
 */
export function normalizeBattleGrapples(state: BattleState): BattleState {
  const grapples = state.grapples.filter((grapple) => {
    const grappler = state.combatants.get(grapple.grapplerId);
    const target = state.combatants.get(grapple.targetId);
    return (
      grappler !== undefined &&
      target !== undefined &&
      !combatantIsAwayFromBattlefield(grappler) &&
      !combatantIsAwayFromBattlefield(target) &&
      !barrierSeparates(state, grapple.grapplerId, grapple.targetId) &&
      grappleEndingCause(state, grappler, target) === null &&
      grapplerHasGrapplingAttack(state, grappler, grapple)
    );
  });
  return grapples.length === state.grapples.length
    ? state
    : { ...state, grapples };
}

/**
 * Whether the grappler still has the body part its stat block attack grapples
 * with: a form that ends or changes takes its attacks with it.
 */
function grapplerHasGrapplingAttack(
  state: CombatantConditionsBattle,
  grappler: BattleCreatureState,
  link: BattleGrappleLink,
): boolean {
  if (!("attackProcedureRef" in link)) return true;
  const execution = statBlockExecutionForActor(state, grappler);
  return (
    execution !== undefined &&
    statBlockProcedureBinding(execution, link.attackProcedureRef) !== undefined
  );
}

/**
 * Why a grapple between these two combatants ends on its own, or null if it
 * holds. SRD Grappling, "Ending a Grapple": the condition ends if the grappler
 * has the Incapacitated condition. A dead creature is an object, so neither a
 * dead grappler nor a dead target is in a grapple.
 */
export function grappleEndingCause(
  state: CombatantConditionsBattle,
  grappler: BattleCreatureState,
  target: BattleCreatureState,
): BattleGrappleEndingCause | null {
  if (isIncapacitated(combatantConditions(state, grappler)))
    return "grapplerIncapacitated";
  if (
    zeroHpLifecycleIsTerminal(grappler) ||
    zeroHpLifecycleIsTerminal(target)
  ) {
    return "combatantDead";
  }
  return null;
}

/** What decides whether a creature can act. */
export type ActingCreaturesBattle = CombatantConditionsBattle &
  SummonedCreaturesBattle;

export function combatantCanTakeActions(
  state: ActingCreaturesBattle,
  combatant: BattleCreatureState | undefined,
): combatant is BattleCreatureState {
  return (
    combatant != null &&
    !isIncapacitated(combatantConditions(state, combatant)) &&
    !zeroHpLifecycleIsTerminal(combatant) &&
    !combatantIsOffBattlefield(state, combatant)
  );
}

export function combatantCanTakeReactions(
  state: ActingCreaturesBattle,
  combatant: BattleCreatureState | undefined,
): boolean {
  return combatantMayReact(state, combatant) && combatant.reactionAvailable;
}

/**
 * Whether the creature has a Reaction for an Opportunity Attack: its own, or
 * one a trait gives it for nothing else (Reactive Heads). A creature in the form
 * of a misty cloud can't attack, so it has none.
 */
export function combatantCanTakeOpportunityAttackReaction(
  state: ActingCreaturesBattle,
  combatant: BattleCreatureState | undefined,
): boolean {
  return (
    combatantMayReact(state, combatant) &&
    !creatureIsMistCloud(combatant) &&
    (combatant.reactionAvailable ||
      hasOpportunityAttackReactionOfAHead(combatant))
  );
}

/** Nothing keeps the creature from reacting, if it has a Reaction left. */
function combatantMayReact(
  state: ActingCreaturesBattle,
  combatant: BattleCreatureState | undefined,
): combatant is BattleCreatureState {
  return (
    combatantCanTakeActions(state, combatant) &&
    !combatant.activeEffects.some(
      (effect) =>
        effect.kind === "saveGatedTurnConstraintBundle" ||
        effect.kind === "reactionsDenied" ||
        effect.kind === "rolledTurnBehavior",
    )
  );
}

/** A held weapon has both operating hands, without borrowing an occupied hand. */
export function weaponIsHeldWithTwoHands(
  state: BattleEquipmentQuery,
  actor: CharacterBattleCreatureState,
  objectId: BattleObjectId,
): boolean {
  const weapon = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  ).weapon;
  const hands = combatantHandUses(state, actor, state.grapples);
  return (
    weapon?.itemId === objectId &&
    weapon.grip === "two_handed" &&
    hands.left === "mainWeapon" &&
    hands.right === "mainWeapon"
  );
}
