import type {
  BattleGroundObjectState,
  BattleObjectCustody,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
/** Custody queries need location kinds, not table-supplied ground geometry. */
export type BattleActorObjectCustodyQuery = ReadonlyMap<
  BattleObjectId,
  Pick<BattleObjectCustody, "kind">
>;
export type BattleObjectCustodyQuery = {
  readonly objectCustody: ReadonlyMap<
    CombatantId,
    BattleActorObjectCustodyQuery
  >;
};
export type BattleEquipmentQuery = BattleObjectCustodyQuery &
  Pick<BattleState, "grapples" | "combatants" | "emanationAuraMembers">;
export declare function battleObjectIsOnGround(
  state: BattleObjectCustodyQuery,
  actorId: CombatantId,
  objectId: BattleObjectId,
): boolean;
/** Where one of an actor's objects lies, if it is on the ground. */
export declare function battleGroundObjectState(
  state: BattleState,
  actorId: CombatantId,
  objectId: BattleObjectId,
): BattleGroundObjectState | undefined;
/** The battle objects of every weapon the character owns: its loadout's, then the rest. */
export declare function ownedWeaponObjectIds(
  actor: CharacterBattleCreatureState,
): readonly BattleObjectId[];
