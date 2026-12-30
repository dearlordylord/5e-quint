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
// - .references/srd-5.2.1/magic-items.md#Potion of Growth: "you gain the
//   'enlarge' effect of the Enlarge/Reduce spell for 10 minutes (no
//   Concentration required)."
// - .references/srd-5.2.1/magic-items.md#Potion of Diminution: "you gain the
//   'reduce' effect of the Enlarge/Reduce spell for 1d4 hours (no Concentration
//   required)."
// - .references/srd-5.2.1/magic-items.md#Potion of Speed: "you gain the effect
//   of the Haste spell for 1 minute (no Concentration required) without
//   suffering the wave of lethargy that typically occurs when the effect ends."
// - .references/srd-5.2.1/magic-items.md#Potion of Gaseous Form: "you gain the
//   effect of the Gaseous Form spell for 1 hour (no Concentration required) or
//   until you end the effect as a Bonus Action."
// - .references/srd-5.2.1/rules-glossary.md#Shape-Shifting: "You revert to your
//   true form if you die."
// - .references/srd-5.2.1/rules-glossary.md#Temporary Hit Points: they don't
//   add together.
// - .references/srd-5.2.1/spells.md#Combining Spell Effects.
//
// Scope: what a potion with lasting effects does to the creature that swallows
// it, how long each effect lasts, and what ends one early. Time is counted in
// rounds. When a potion's own Temporary Hit Points run out unspent is left to
// the table. What a misty creature can do and how it moves is
// spell-mist-cloud-form's.
module ownedPotionEffectsCore {
  import combiningSpellEffectsCore.* from "./combining-spell-effects-core"
  import actionTurnProcedures.* from "./action-turn-procedures"
  import ownedPotionRecipientCore.* from "./owned-potion-recipient-core"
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
    // One size larger, or one size smaller.
    | SizeChange({ increases: bool })
    | SpellSpeedMultiplier({ spellCombiningKey: str, factor: int })
    | SpellArmorClassBonus({ spellCombiningKey: str, bonus: int })
    | DexteritySaveAdvantage
    // One more action, of a few kinds, on each of the creature's turns.
    | SpellAdditionalAction(str)
    // The whole form of a misty cloud.
    | MistForm

  type TimedEffect = { effect: LastingEffect, roundsLeft: int }

  // What a potion gives. A potion without Temporary Hit Points gives 0. When
  // the duration is rolled, `rounds` comes from the roll of this dose.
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

  pure def rolledDurationIsLegal(rolled: int, dice: int, dieSize: int): bool =
    dice <= rolled and rolled <= dice * dieSize

  pure def withLastingEffect(
    effects: List[TimedEffect], effect: LastingEffect, rounds: int,
  ): List[TimedEffect] =
    effects.append({ effect: effect, roundsLeft: rounds })

  pure def afterSwallowing(recipient: PotionRecipient, potion: LastingPotion): PotionRecipient = {
    temporaryHitPoints:
      if (potion.temporaryHitPoints > recipient.temporaryHitPoints) potion.temporaryHitPoints
      else recipient.temporaryHitPoints,
    effects: potion.effects.foldl(recipient.effects, (effects, effect) =>
      withLastingEffect(effects, effect, potion.rounds)),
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

  pure def potionIsFor(potion: LastingPotion, heldInTrueForm: bool): bool =
    potionIsForCreature(
      potion.effects.select(effect => effect == MistForm).length() > 0,
      heldInTrueForm)

  type OwnFormEnd =
    | NoOwnFormEnd
    | EndedOwnForm({ turn: TurnProcedureState, recipient: PotionRecipient })

  // The creature ends the latest form a potion gave it, as a Bonus Action. A
  // Magic action does that only for a casting's form, which isn't in the
  // recipient's effects.
  pure def endOwnMistForm(turn: TurnProcedureState, recipient: PotionRecipient): OwnFormEnd = {
    val spent = spendActionCost(turn, BonusActionCost)
    val latest = recipient.effects.indices().filter(index =>
      recipient.effects[index].effect == MistForm)
      .fold(-1, (highest, index) => if (index > highest) index else highest)
    if (not(canEndPotionForm(spent.admitted, latest >= 0))) NoOwnFormEnd
    else EndedOwnForm({
      turn: spent.turn,
      recipient: {
        ...recipient,
        effects: range(0, recipient.effects.length()).foldl(List(), (effects, index) =>
          if (index == latest) effects else effects.append(recipient.effects[index])),
      },
    })
  }

  // Dropping to 0 Hit Points ends every form of mist, and nothing else here. A
  // creature that is at 0 Hit Points when it swallows the potion takes the form.
  pure def afterDroppingToZeroHitPoints(recipient: PotionRecipient): PotionRecipient = {
    ...recipient,
    effects: recipient.effects.select(timed => timed.effect != MistForm),
  }

  // Dying ends every form of mist too, also at 0 Hit Points already.
  pure def afterDying(recipient: PotionRecipient): PotionRecipient =
    afterDroppingToZeroHitPoints(recipient)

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

  // How many sizes larger the creature is, or smaller when negative. Only the
  // most recent size change applies, and one under it applies again when the
  // later one ends (ASSUMPTIONS A49). A casting that a potion's size change
  // ends, with its Concentration, isn't in the recipient's effects.
  pure def sizeSteps(recipient: PotionRecipient): int =
    recipient.effects.foldl(0, (steps, timed) =>
      match timed.effect {
        | SizeChange(change) => if (change.increases) 1 else -1
        | _ => steps
      })

  // Castings of one spell multiply the Speed once.
  pure def speedWithPotions(recipient: PotionRecipient, speedFeet: int): int = {
    val factors = recipient.effects.foldl(List(), (found, timed) =>
      match timed.effect {
        | SpellSpeedMultiplier(change) => found.append(change)
        | _ => found
      })
    val castings = factors.foldl(List(), (found, change) => found.append({
      spellCombiningKey: change.spellCombiningKey, potency: wholePotency(change.factor),
    }))
    range(0, factors.length()).foldl(speedFeet, (speed, index) =>
      if (appliesAmongCastings(castings, index)) speed * factors[index].factor else speed)
  }

  pure def armorClassBonus(recipient: PotionRecipient): int = {
    val bonuses = recipient.effects.foldl(List(), (found, timed) =>
      match timed.effect {
        | SpellArmorClassBonus(change) => found.append(change)
        | _ => found
      })
    appliedAmountTotal(
      bonuses.foldl(List(), (found, change) => found.append({
        spellCombiningKey: change.spellCombiningKey, potency: wholePotency(change.bonus),
      })),
      bonuses.foldl(List(), (found, change) => found.append(change.bonus)))
  }

  // How many actions the effects add to a turn as it starts. Castings of one
  // spell add one.
  pure def additionalActions(recipient: PotionRecipient): int = {
    val castings = recipient.effects.foldl(List(), (found, timed) =>
      match timed.effect {
        | SpellAdditionalAction(spell) =>
            found.append({ spellCombiningKey: spell, potency: wholePotency(1) })
        | _ => found
      })
    appliedAmountTotal(castings, castings.foldl(List(), (ones, _) => ones.append(1)))
  }

  // How many actions a potion adds at once, on the turn of the creature that
  // swallows it: none for a spell that added its action to the turn already.
  pure def actionsAddedAtOnce(before: PotionRecipient, potion: LastingPotion): int =
    additionalActions(afterSwallowing(before, potion)) - additionalActions(before)
}
