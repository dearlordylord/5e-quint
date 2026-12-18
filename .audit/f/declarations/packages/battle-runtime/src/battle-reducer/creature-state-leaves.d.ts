import { type CombatantConditionsBattle } from "./combatant-conditions.ts";
export { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import type { ArmorCategory, HandUse, MovementFeet } from "@dnd/shared/types";
import type {
  BattleEquipmentQuery,
  BattleObjectCustodyQuery,
} from "./object-custody-queries.ts";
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
export {
  combatantActiveDruidWildShape,
  combatantHasUnendedDruidWildShapeEffect,
} from "./druid-wild-shape-form-state.ts";
export declare function combatantCanSee(
  state: BattleState,
  viewerId: CombatantId,
  seenId: CombatantId,
): boolean;
export declare function combatantHasSeeInvisibleAndEtherealEffect(
  combatant: BattleCreatureState | undefined,
): boolean;
export declare function seeInvisibleRevealsInvisibleObject(
  state: BattleState,
  witness: BattleSeeInvisibleObjectWitness,
): boolean;
export declare function seeInvisibleRevealsEtherealWitness(
  state: BattleState,
  witness: BattleSeeInvisibleEtherealWitness,
): boolean;
export declare function combatantInvisibleBenefitDenied(
  combatant: BattleCreatureState | undefined,
): boolean;
export declare function currentActorId(state: BattleState): CombatantId;
export declare function combatantWearingArmorCategory(
  state: BattleState,
  combatant: BattleCreatureState,
  category: ArmorCategory,
): boolean;
export declare function combatantWearingArmor(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean;
export declare function combatantWieldingShield(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean;
export declare function grappledBy(
  state: BattleState,
  targetId: CombatantId,
): BattleGrappleLink | undefined;
type BattleHandOccupancy = HandUse | "ownedItem";
export declare function combatantHandUses(
  state: BattleObjectCustodyQuery & CombatantConditionsBattle,
  combatant: BattleCreatureState,
  grapples: readonly BattleGrappleLink[],
): Readonly<Record<BattleHand, BattleHandOccupancy>>;
/** The first hand, left before right, that holds nothing and grapples nothing. */
export declare function firstFreeHand(
  state: BattleState,
  combatant: BattleCreatureState,
  grapples: readonly BattleGrappleLink[],
): BattleHand | undefined;
/** Which of a character's selected loadout hand objects it no longer holds. */
export type UnheldLoadoutObjects = {
  readonly shield: boolean;
  readonly offHandWeapon: boolean;
  readonly mainWeapon: boolean;
};
/** The selected loadout hand objects that the effective loadout no longer holds. */
export declare function unheldLoadoutObjects(
  selected: CharacterBattleLoadoutRef,
  effective: CharacterBattleLoadoutRef,
): UnheldLoadoutObjects;
/**
 * A loadout object no longer held (on the ground or stowed) no longer occupies
 * its hand. A main weapon held with the `two_handed` grip occupies both, so it
 * frees both.
 */
export declare function handUseWithUnheldLoadout(
  handUse: HandUse,
  unheld: UnheldLoadoutObjects,
): HandUse;
/** The push alone proves separation when its distance exceeds the link's reach. */
export declare function endGrapplesAfterStraightAwayPush(
  state: BattleState,
  pusherId: CombatantId,
  pushedId: CombatantId,
  distanceFeet: MovementFeet,
): BattleState;
export declare function normalizeBattleGrapples(
  state: BattleState,
): BattleState;
/**
 * Why a grapple between these two combatants ends on its own, or null if it
 * holds. SRD Grappling, "Ending a Grapple": the condition ends if the grappler
 * has the Incapacitated condition. A dead creature is an object, so neither a
 * dead grappler nor a dead target is in a grapple.
 */
export declare function grappleEndingCause(
  state: CombatantConditionsBattle,
  grappler: BattleCreatureState,
  target: BattleCreatureState,
): BattleGrappleEndingCause | null;
export declare function combatantCanTakeActions(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): combatant is BattleCreatureState;
export declare function combatantCanTakeReactions(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): boolean;
/** A held weapon has both operating hands, without borrowing an occupied hand. */
export declare function weaponIsHeldWithTwoHands(
  state: BattleEquipmentQuery,
  actor: CharacterBattleCreatureState,
  objectId: BattleObjectId,
): boolean;
