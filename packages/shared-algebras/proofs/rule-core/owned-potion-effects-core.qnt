// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-effects
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Potion of Heroism: "you gain 10
//   Temporary Hit Points that last for 1 hour. For the same duration, you are
//   under the effect of the Bless spell (no Concentration required)."
// - .references/srd-5.2.1/magic-items.md#Potion of Invisibility: "you have the
//   Invisible condition for 1 hour. The effect ends early if you make an attack
//   roll, deal damage, or cast a spell."
// - .references/srd-5.2.1/magic-items.md#Potion of Invulnerability: "For 1
//   minute after you drink this potion, you have Resistance to all damage."
// - .references/srd-5.2.1/magic-items.md#Potion of Resistance: "you have
//   Resistance to one type of damage for 1 hour. The GM chooses the type".
// - .references/srd-5.2.1/magic-items.md#Potion of Climbing: "you gain a Climb
//   Speed equal to your Speed for 1 hour. During this time, you have Advantage
//   on Strength (Athletics) checks to climb."
// - .references/srd-5.2.1/magic-items.md#Potion of Flying: "you gain a Fly
//   Speed equal to your Speed for 1 hour and can hover. If you're in the air
//   when the potion wears off, you fall".
// - .references/srd-5.2.1/magic-items.md#Potion of Giant Strength: "The potion
//   has no effect on you if your Strength is equal to or greater than that
//   score."
// - .references/srd-5.2.1/rules-glossary.md#Temporary Hit Points: they don't
//   add together.
// - .references/srd-5.2.1/spells.md#Combining Spell Effects.
//
// Scope: what a potion with lasting effects does to the creature that swallows
// it, how long each effect lasts, and what ends one early. Time is counted in
// rounds. When a potion's own Temporary Hit Points run out unspent is left to
// the table.
module ownedPotionEffectsCore {
  import combiningSpellEffectsCore.* from "./combining-spell-effects-core"
  import ownedPotionUseCore.* from "./owned-potion-use-core"

  type LastingEffect =
    | DamageResistance(str)
    // A die the effect of a spell adds to the creature's own rolls.
    | SpellRollDie({ spellCombiningKey: str, dieSize: int })
    | InvisibleUntilTargetActs
    // A Climb or Fly Speed equal to the creature's Speed, whatever that is now.
    | SpeedEqualToSpeed(str)
    | ClimbingCheckAdvantage
    | StrengthAtLeast(int)

  type TimedEffect = { effect: LastingEffect, roundsLeft: int }

  // What a potion gives. A potion without Temporary Hit Points gives 0.
  type LastingPotion = {
    temporaryHitPoints: int,
    effects: List[LastingEffect],
    rounds: int,
  }

  // The recipient's effects are in the order they began.
  type PotionRecipient = {
    temporaryHitPoints: int,
    effects: List[TimedEffect],
  }

  type PotionEffectsUseResult[v] =
    | RejectedPotionEffectsUse
    | ResolvedPotionEffectsUse({
      state: OwnedPotionState[v],
      recipient: PotionRecipient,
    })

  pure def afterSwallowing(recipient: PotionRecipient, potion: LastingPotion): PotionRecipient = {
    temporaryHitPoints:
      if (potion.temporaryHitPoints > recipient.temporaryHitPoints) potion.temporaryHitPoints
      else recipient.temporaryHitPoints,
    effects: potion.effects.foldl(recipient.effects, (effects, effect) =>
      effects.append({ effect: effect, roundsLeft: potion.rounds })),
  }

  pure def useOwnedLastingPotion(
    state: OwnedPotionState[v],
    facts: PotionUseFacts[v, t],
    potion: LastingPotion,
    recipient: PotionRecipient,
  ): PotionEffectsUseResult[v] =
    if (not(canUseOwnedPotion(state, facts))) RejectedPotionEffectsUse
    else ResolvedPotionEffectsUse({
      state: afterOwnedPotionUse(state, facts.offer.vial),
      recipient: afterSwallowing(recipient, potion),
    })

  pure def afterRound(recipient: PotionRecipient): PotionRecipient = {
    ...recipient,
    effects: recipient.effects.foldl(List(), (effects, timed) =>
      if (timed.roundsLeft <= 1) effects
      else effects.append({ ...timed, roundsLeft: timed.roundsLeft - 1 })),
  }

  // The creature makes an attack roll, deals damage or casts a spell.
  pure def afterRecipientActs(recipient: PotionRecipient): PotionRecipient = {
    ...recipient,
    effects: recipient.effects.select(timed => timed.effect != InvisibleUntilTargetActs),
  }

  pure def hasLastingEffect(recipient: PotionRecipient, effect: LastingEffect): bool =
    recipient.effects.select(timed => timed.effect == effect).length() > 0

  // The creature's Climb or Fly Speed from its potions, or 0 without one.
  pure def speedFromPotions(recipient: PotionRecipient, speedKind: str, speedFeet: int): int =
    if (hasLastingEffect(recipient, SpeedEqualToSpeed(speedKind))) speedFeet else 0

  // Whether a creature in the air loses the Fly Speed its potions gave it. It
  // then falls, unless the table knows another means that keeps it aloft.
  pure def flightWearsOff(before: PotionRecipient, after: PotionRecipient): bool = and {
    hasLastingEffect(before, SpeedEqualToSpeed("fly")),
    not(hasLastingEffect(after, SpeedEqualToSpeed("fly"))),
  }

  pure def athleticsCheckHasAdvantage(recipient: PotionRecipient, isToClimb: bool): bool =
    isToClimb and hasLastingEffect(recipient, ClimbingCheckAdvantage)

  // The highest score counts: a potion does nothing for a stronger creature.
  pure def strengthWithPotions(recipient: PotionRecipient, strength: int): int =
    recipient.effects.foldl(strength, (highest, timed) =>
      match timed.effect {
        | StrengthAtLeast(score) => if (score > highest) score else highest
        | _ => highest
      })

  // Resistance halves the damage once, however many effects give it.
  pure def damageAfterPotions(recipient: PotionRecipient, damageType: str, amount: int): int =
    if (hasLastingEffect(recipient, DamageResistance(damageType))) amount / 2 else amount

  // How many dice the effects add to one of the creature's rolls. The effect of
  // a spell from a potion combines as a casting of that spell does.
  pure def rollDiceCount(recipient: PotionRecipient): int = {
    val castings = recipient.effects.foldl(List(), (dice, timed) =>
      match timed.effect {
        | SpellRollDie(die) => dice.append({
            spellCombiningKey: die.spellCombiningKey,
            potency: wholePotency(die.dieSize),
          })
        | _ => dice
      })
    appliedAmountTotal(castings, castings.foldl(List(), (ones, _) => ones.append(1)))
  }
}
