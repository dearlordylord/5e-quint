// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING

// Replays how Hellish Rebuke is paid for against production battles. A creature
// hits an Infernal Tiefling once a round. The Tiefling is a Wizard with one level 1
// slot and one level 2 slot, and has the spell from Fiendish Legacy only.
// RAW: .references/srd-5.2.1/character-origins.md, "Fiendish Legacy": "You can
// cast it once without a spell slot".
//
// Left out: Danger Sense, Evasion and Concentration, which
// battle-runtime-hellish-rebuke-tests.qnt has, and the Long Rest, which no battle
// holds.

module battleRuntimeHellishRebukeMbt {
  import battleRuntimeAfterDamageSaveReaction.* from "./battle-runtime-after-damage-save-reaction"
  import battleRuntimeSpellAccessCasting.* from "./battle-runtime-spell-access-casting"

  pure val SPELL_LEVEL: int = 1
  // spells.md, "Hellish Rebuke": "2d10 Fire damage on a failed save or half as much
  // damage on a successful one", and 1d10 more for each slot level above 1.
  pure val BASE_DAMAGE_DICE: int = 2
  // What each die shows. Even, so that a half needs no rounding.
  pure val DIE_FACE: int = 2
  pure val DAMAGER_HIT_POINTS: int = 40

  pure val rebuke: SpellAccess = {
    identity: {
      source: SpeciesTraitSpellAccess({ sourceIdentity: LineageTraitSource }),
      spell: PreparedSpell({ spellLevel: SPELL_LEVEL }),
    },
    spellcastingAbility: Intelligence,
  }

  pure val PAYMENTS: Set[SpellAccessPayment] = Set(
    FreeLongRestPayment,
    OrdinarySlotPayment({ slotLevel: 1 }),
    OrdinarySlotPayment({ slotLevel: 2 }),
  )

  // `actionsRemaining` counts the Reaction, which is this spell's casting time.
  var qResources: SpellAccessResourceState
  var qSlotSpentThisTurn: bool
  // Casting a level 1+ spell counts for the turn with any payment, a free cast too.
  var qLevelOnePlusCastThisTurn: bool
  var qDamagerHitPoints: int
  var qDamagerHasAttacked: bool
  // The payments in the open Reaction window. Without one, no window is open.
  var qOffered: Set[SpellAccessPayment]

  pure def offeredPayments(
    resources: SpellAccessResourceState,
    seesDamager: bool,
    slotSpentThisTurn: bool
  ): Set[SpellAccessPayment] =
    PAYMENTS.filter(payment =>
      afterDamageSaveReactionEligible(
        seesDamager,
        // Nobody deals it as much as its Hit Points.
        true,
        spellAccessPaymentIsAvailable(rebuke, resources, payment),
        resources.actionsRemaining > 0,
        paymentAllowedThisTurn(payment, not(slotSpentThisTurn))
      )
    )

  pure def resourcesAfter(
    resources: SpellAccessResourceState,
    payment: SpellAccessPayment
  ): SpellAccessResourceState =
    match resolveSpellAccessCast(rebuke, resources, payment) {
      | SpellAccessCastAccepted(cast) => cast.state
      | SpellAccessCastRejected => resources
    }

  pure def rebukeDamage(payment: SpellAccessPayment, saveSucceeded: bool): int = {
    val damage = DIE_FACE *
      afterDamageSaveReactionDamageDice(paymentCastLevel(payment, SPELL_LEVEL), BASE_DAMAGE_DICE)
    if (saveSucceeded) damage / 2 else damage
  }

  action init = all {
    qResources' = {
      actionsRemaining: 1,
      freeCastCaps: Map(rebuke.identity -> 1),
      freeCastExpended: Map(rebuke.identity -> 0),
      ordinarySlotUsesRemaining: Map(1 -> 1, 2 -> 1),
      pactSlotUsesRemaining: Map(),
    },
    qSlotSpentThisTurn' = false,
    qLevelOnePlusCastThisTurn' = false,
    qDamagerHitPoints' = DAMAGER_HIT_POINTS,
    qDamagerHasAttacked' = false,
    qOffered' = Set(),
  }

  // A slot spent earlier in the same turn is drawn, not played. In play it takes the
  // Tiefling's own turn: a spell with a slot, then a hit from an Opportunity Attack.
  action doHit = {
    nondet seesDamager = Set(true, false).oneOf()
    nondet slotSpentEarlier = Set(true, false).oneOf()
    all {
      not(qDamagerHasAttacked),
      qDamagerHasAttacked' = true,
      qSlotSpentThisTurn' = slotSpentEarlier,
      qLevelOnePlusCastThisTurn' = slotSpentEarlier,
      qOffered' = offeredPayments(qResources, seesDamager, slotSpentEarlier),
      qResources' = qResources,
      qDamagerHitPoints' = qDamagerHitPoints,
    }
  }

  action closeWindow(
    resources: SpellAccessResourceState,
    damage: int,
    casts: bool,
    spendsSlot: bool
  ): bool = all {
    qOffered != Set(),
    qOffered' = Set(),
    qResources' = resources,
    qDamagerHitPoints' = (qDamagerHitPoints - damage),
    qSlotSpentThisTurn' = (qSlotSpentThisTurn or spendsSlot),
    qLevelOnePlusCastThisTurn' = (qLevelOnePlusCastThisTurn or casts),
    qDamagerHasAttacked' = qDamagerHasAttacked,
  }

  action doRebuke = {
    nondet payment = qOffered.oneOf()
    nondet saveSucceeded = Set(true, false).oneOf()
    closeWindow(
      resourcesAfter(qResources, payment),
      rebukeDamage(payment, saveSucceeded),
      true,
      paymentExpendsSpellSlot(payment)
    )
  }

  action doDecline = closeWindow(qResources, 0, false, false)

  // The Tiefling's turn passes too, and gives it its Reaction back.
  action doNextRound = all {
    qDamagerHasAttacked,
    qOffered == Set(),
    qOffered' = qOffered,
    qResources' = { ...qResources, actionsRemaining: 1 },
    qDamagerHitPoints' = qDamagerHitPoints,
    qSlotSpentThisTurn' = false,
    qLevelOnePlusCastThisTurn' = false,
    qDamagerHasAttacked' = false,
  }

  action step = any {
    doHit,
    doRebuke,
    doDecline,
    doNextRound,
  }
}
