import type { CharacterBattleLoadoutRef } from "../character-creature-execution-facts.ts";
import type { WeaponGrip } from "@dnd/shared/types";
import type {
  BattleDroppedObjectSource,
  BattleGroundObjectState,
  BattleObjectCustody,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
import type { LoadoutWeaponSlot } from "../battle-subjects.ts";
import type { ResolvedWildShapeEquipmentDisposition } from "../procedure-execution/wild-shape-equipment.ts";
export type BattleGroundObjectPlacement = BattleGroundObjectState & {
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
};
export type BattleGroundObjectPlacementResult =
  | {
      readonly tag: "applied";
      readonly state: BattleState;
    }
  | {
      readonly tag: "conflict";
      readonly actorId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly message: string;
    };
export declare function battleStateWithGroundObjects(
  state: BattleState,
  placements: readonly BattleGroundObjectPlacement[],
): BattleGroundObjectPlacementResult;
/** Every object on the ground, with its owner. */
export declare function battleGroundObjectPlacements(
  state: BattleState,
): readonly BattleGroundObjectPlacement[];
/**
 * The state with one of an actor's objects in this custody, or, for null,
 * back where its loadout puts it. A new entry comes first.
 */
export declare function battleStateWithObjectCustody(
  state: BattleState,
  actorId: CombatantId,
  objectId: BattleObjectId,
  custody: BattleObjectCustody | null,
): BattleState;
/** The state with one of an actor's objects no longer on the ground. */
export declare function battleStateWithoutGroundObject(
  state: BattleState,
  actorId: CombatantId,
  objectId: BattleObjectId,
): BattleState;
/** Which loadout slot this weapon fills, or null when it isn't a loadout weapon. */
export declare function loadoutWeaponSlot(
  loadout: CharacterBattleLoadoutRef,
  objectId: BattleObjectId,
): LoadoutWeaponSlot | null;
/**
 * The hands a weapon in this hand slot holds when the main weapon has this
 * grip (or there is none): the main weapon takes the right hand, and the left
 * too with a two-handed grip; an off-hand weapon takes the left hand unless a
 * two-handed main weapon holds it.
 */
export declare function weaponSlotHands(
  slot: LoadoutWeaponSlot,
  mainWeaponGrip: WeaponGrip | undefined,
): readonly ("left" | "right")[];
/**
 * Whether a weapon can go in these hands: it has at least one, and every one
 * is empty.
 */
export declare function weaponHandsAreFree(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  hands: readonly ("left" | "right")[],
): boolean;
/** Applies the falls choices from a validated Wild Shape equipment disposition. */
export declare function battleStateWithWildShapeGroundObjects(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly dispositions: readonly ResolvedWildShapeEquipmentDisposition[];
  readonly source: Extract<
    BattleDroppedObjectSource,
    {
      readonly kind: "druidWildShape";
    }
  >;
}): BattleGroundObjectPlacementResult;
