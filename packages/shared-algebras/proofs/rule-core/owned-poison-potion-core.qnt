// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-poison
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_POISON

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Potion of Poison: "If you drink this
//   potion, you take 4d6 Poison damage and must succeed on a DC 13 Constitution
//   saving throw or have the Poisoned condition for 1 hour."
// - .references/srd-5.2.1/rules-glossary.md#Immunity, #Resistance and #Dead.
//
// Scope: the damage a poison deals to the creature that swallows it, and the
// condition a failed save adds. The damage doesn't depend on the save. A
// creature the damage kills makes no save.
module ownedPoisonPotionCore {
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import hitPointDamage.* from "./hit-point-damage"
  import ownedPotionUseCore.* from "./owned-potion-use-core"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  type PoisonPotion = {
    d6Count: int,
    saveDC: int,
    poisonedRounds: int,
  }

  // Poisoned rounds left, or 0 while this potion doesn't Poison the creature.
  type PoisonRecipient = {
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    adjustments: DamageAdjustmentFacts,
    immuneToPoisoned: bool,
    poisonedRoundsLeft: int,
  }

  type PoisonSave = NoPoisonSave | PoisonSaveTotal(int)

  type PoisonRoll = {
    d6s: List[int],
    save: PoisonSave,
  }

  type PoisonPotionUseResult[v] =
    | RejectedPoisonPotionUse
    | ResolvedPoisonPotionUse({
      state: OwnedPotionState[v],
      recipient: PoisonRecipient,
    })

  pure def afterPoisonDamage(recipient: PoisonRecipient, d6s: List[int]): PoisonRecipient = {
    val amount = damageAmountAfterTargetAdjustments(
      d6s.foldl(0, (total, d6) => total + d6), PoisonDamage, recipient.adjustments)
    if (recipient.vitals.hitPoints == 0) {
      val atZero = applyDamageToZeroHitPointCreature(
        recipient.vitals, recipient.deathSavingThrows, amount, false)
      { ...recipient, vitals: atZero.vitals, deathSavingThrows: atZero.deathSavingThrows }
    } else {
      val damaged = applyResolvedDamageToPositiveHitPoints(recipient.vitals, amount)
      {
        ...recipient,
        vitals: damaged.vitals,
        deathSavingThrows: deathSavingThrowLifecycleAfterPositiveHitPointDamage(
          recipient.deathSavingThrows, damaged),
      }
    }
  }

  // The table is asked for a save exactly when the creature is still alive.
  pure def poisonSaveQualified(damaged: PoisonRecipient, save: PoisonSave): bool =
    match save {
      | NoPoisonSave => damaged.vitals.dead
      | PoisonSaveTotal(_) => not(damaged.vitals.dead)
    }

  pure def afterPoisonSave(
    damaged: PoisonRecipient,
    potion: PoisonPotion,
    save: PoisonSave,
  ): PoisonRecipient =
    match save {
      | NoPoisonSave => damaged
      | PoisonSaveTotal(total) =>
          if (total >= potion.saveDC or damaged.immuneToPoisoned) damaged
          else { ...damaged, poisonedRoundsLeft: potion.poisonedRounds }
    }

  pure def afterPoisonedRound(recipient: PoisonRecipient): PoisonRecipient = {
    ...recipient,
    poisonedRoundsLeft: nonnegative(recipient.poisonedRoundsLeft - 1),
  }

  pure def useOwnedPoisonPotion(
    state: OwnedPotionState[v],
    facts: PotionUseFacts[v, t],
    potion: PoisonPotion,
    recipient: PoisonRecipient,
    roll: PoisonRoll,
  ): PoisonPotionUseResult[v] = {
    val damaged = afterPoisonDamage(recipient, roll.d6s)
    val qualified = all {
      canUseOwnedPotion(state, facts),
      facts.recipientDead == recipient.vitals.dead,
      legalVitals(recipient.vitals),
      roll.d6s.length() == potion.d6Count,
      roll.d6s.foldl(true, (legal, d6) => legal and d6 >= 1 and d6 <= 6),
      poisonSaveQualified(damaged, roll.save),
    }
    if (not(qualified)) RejectedPoisonPotionUse
    else ResolvedPoisonPotionUse({
      state: afterOwnedPotionUse(state, facts.offer.vial),
      recipient: afterPoisonSave(damaged, potion, roll.save),
    })
  }
}
