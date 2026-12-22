// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.LOADING_WEAPON
import { ammunitionRequirementForAttack } from "../battle-ammunition.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleTurnResources } from "../battle-state-execution.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";

function firingLoadingWeapon(
  attack: SupportedAttackActionOption,
): BattleObjectId | undefined {
  return attack.kind === "weapon" &&
    attack.weapon.usage === "ranged" &&
    attack.weapon.properties.some((property) => property.kind === "loading") &&
    ammunitionRequirementForAttack(attack) !== null
    ? attack.weaponObjectId
    : undefined;
}

/** Whether the attack fires a piece of ammunition from a Loading weapon. */
export function attackFiresLoadingWeapon(
  attack: SupportedAttackActionOption,
): boolean {
  return firingLoadingWeapon(attack) !== undefined;
}

export function loadingWeaponFireAllowedForAttackAction(
  turn: BattleTurnResources,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): boolean {
  const weaponId = firingLoadingWeapon(attack);
  return (
    weaponId === undefined ||
    !turn.actionResources.some(
      (resource) =>
        resource.source === "classFeatureExtraAttack" &&
        resource.sourceOwnerId === actorId &&
        resource.firedLoadingWeaponObjectIds.includes(weaponId),
    )
  );
}

export function recordLoadingWeaponFireInAttackAction(
  turn: BattleTurnResources,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): BattleTurnResources {
  const weaponId = firingLoadingWeapon(attack);
  if (weaponId === undefined) return turn;
  return {
    ...turn,
    actionResources: turn.actionResources.map((resource) =>
      resource.source === "classFeatureExtraAttack" &&
      resource.sourceOwnerId === actorId &&
      !resource.firedLoadingWeaponObjectIds.includes(weaponId)
        ? {
            ...resource,
            firedLoadingWeaponObjectIds: [
              ...resource.firedLoadingWeaponObjectIds,
              weaponId,
            ],
          }
        : resource,
    ),
  };
}
