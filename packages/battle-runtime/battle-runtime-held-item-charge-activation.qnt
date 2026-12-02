// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.HELD_CHARGE_HEALING BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-charge-healing magic-item.held-last-charge-destruction
// RAW: magic-items.md:219-241,4825-4831; rules-glossary.md:1054-1056; playing-the-game.md:1199-1207.
module battleRuntimeHeldItemChargeActivation {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  type HeldChargeState = {
    remaining: int,
    hp: int,
    maxHp: int,
    held: bool,
    magicAvailable: bool,
  }

  pure def heldChargeSettlement(
    before: HeldChargeState,
    cost: int,
    effectiveHealing: int,
    offeredOccurrence: int,
    rollOccurrence: int,
  ): HeldChargeState =
    if (before.held and before.magicAvailable and cost > 0 and before.remaining >= cost
        and offeredOccurrence == rollOccurrence)
      {
        ...before,
        remaining: before.remaining - cost,
        hp: if (effectiveHealing <= 0) before.hp
          else clampHitPoints(before.hp + effectiveHealing, before.maxHp),
        magicAvailable: false,
      }
    else before

  pure def heldChargeLastRollReady(
    before: HeldChargeState,
    cost: int,
    offeredOccurrence: int,
    healingRollOccurrence: int,
  ): bool =
    before.held and before.magicAvailable and cost > 0 and before.remaining == cost
      and offeredOccurrence == healingRollOccurrence

  pure def heldChargeLastRollSettlement(
    before: HeldChargeState,
    cost: int,
    effectiveHealing: int,
    offeredOccurrence: int,
    healingRollOccurrence: int,
    destructionRollOccurrence: int,
    die: int,
  ): HeldChargeState =
    if (heldChargeLastRollReady(before, cost, offeredOccurrence, healingRollOccurrence)
        and offeredOccurrence == destructionRollOccurrence and die >= 1 and die <= 20)
      {
        ...heldChargeSettlement(before, cost, effectiveHealing, offeredOccurrence, healingRollOccurrence),
        held: die != 1,
      }
    else before
}
