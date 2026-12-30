import { resetTurnActionEconomy } from "@dnd/shared-algebras/action-economy-algebra";
import { movementFeet } from "@dnd/shared/types";
import type { BattleTurnResources } from "../battle-state-execution.ts";

export function resetBattleTurnResources(
  resources: BattleTurnResources,
): BattleTurnResources {
  const {
    endingTurn: _endingTurn,
    lightWeaponAttackMade: _lightWeaponAttackMade,
    markedDamageSecondaryTargetUses: _markedDamageSecondaryTargetUses,
    selfAltitudeMovementSpentFeet: _selfAltitudeMovementSpentFeet,
    ...base
  } = resetTurnActionEconomy(resources);
  return {
    ...base,
    compelledHalt: null,
    rolledTurnBehavior: null,
    jumpDistanceMultiplier: null,
    heightenedStepOfTheWindCarriedCreatures: [],
    spellSlotUsesThisTurn: [],
    levelOnePlusSpellCastsThisTurn: [],
    quickenedLevelOnePlusSpellCastsThisTurn: [],
    attackRollMadeThisTurn: false,
    weaponChangeAfterAttack: "unavailable",
    brutalStrike: { kind: "available" },
    attackDamageRidersUsedThisTurn: [],
    stunningStrikesUsedThisTurn: [],
    attackRollDefensesTriggeredThisTurn: [],
    huntersPreyHordeBreakerUsedThisTurn: [],
    recklessAttackWhileRagingUsedThisTurn: [],
    weaponDamageDiceRollChoicesUsedThisTurn: [],
    weaponMasteryCleaveAttackersUsedThisTurn: [],
    grapplerPunchAndGrabUsedThisTurn: [],
    dashMovementBonusFeet: movementFeet(0),
    disengaged: false,
  };
}
