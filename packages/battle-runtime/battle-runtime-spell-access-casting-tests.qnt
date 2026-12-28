// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof battle.spell-access-source-scoped-casting

module battleRuntimeSpellAccessCastingTests {
  import battleRuntimeSpellAccessCasting.* from "./battle-runtime-spell-access-casting"

  pure val featFreeCastCaps: SpellAccessKey -> int = Map(
    { source: FeatSpellAccess({ sourceIdentity: FirstFeatSource }), spell: PreparedSpell({ spellLevel: 1 }) } -> 1,
    { source: FeatSpellAccess({ sourceIdentity: SecondFeatSource }), spell: PreparedSpell({ spellLevel: 1 }) } -> 1
  )

  pure val freshResources: SpellAccessResourceState = {
    actionsRemaining: 1,
    freeCastCaps: featFreeCastCaps,
    freeCastExpended: Map(
      { source: FeatSpellAccess({ sourceIdentity: FirstFeatSource }), spell: PreparedSpell({ spellLevel: 1 }) } -> 0,
      { source: FeatSpellAccess({ sourceIdentity: SecondFeatSource }), spell: PreparedSpell({ spellLevel: 1 }) } -> 0
    ),
    ordinarySlotUsesRemaining: Map(1 -> 2),
    pactSlotUsesRemaining: Map(),
  }

  pure val higherLevelResources: SpellAccessResourceState = {
    actionsRemaining: 1,
    freeCastCaps: featFreeCastCaps,
    freeCastExpended: Map(
      { source: FeatSpellAccess({ sourceIdentity: FirstFeatSource }), spell: PreparedSpell({ spellLevel: 1 }) } -> 0,
      { source: FeatSpellAccess({ sourceIdentity: SecondFeatSource }), spell: PreparedSpell({ spellLevel: 1 }) } -> 0
    ),
    ordinarySlotUsesRemaining: Map(2 -> 1),
    pactSlotUsesRemaining: Map(),
  }

  pure val featLevelOneIntelligence: SpellAccess = {
    identity: {
      source: FeatSpellAccess({ sourceIdentity: FirstFeatSource }),
      spell: PreparedSpell({ spellLevel: 1 }),
    },
    spellcastingAbility: Intelligence,
  }

  pure val featLevelOneCharisma: SpellAccess = {
    identity: {
      source: FeatSpellAccess({ sourceIdentity: SecondFeatSource }),
      spell: PreparedSpell({ spellLevel: 1 }),
    },
    spellcastingAbility: Charisma,
  }

  pure val classLevelOneWisdom: SpellAccess = {
    identity: {
      source: ClassSpellAccess({ sourceIdentity: FirstClassSource }),
      spell: PreparedSpell({ spellLevel: 1 }),
    },
    spellcastingAbility: Wisdom,
  }

  pure val classCantripWisdom: SpellAccess = {
    identity: {
      source: ClassSpellAccess({ sourceIdentity: FirstClassSource }),
      spell: CantripSpell,
    },
    spellcastingAbility: Wisdom,
  }

  // The same spell, prepared again through a second class.
  pure val secondClassLevelOneIntelligence: SpellAccess = {
    identity: {
      source: ClassSpellAccess({ sourceIdentity: SecondClassSource }),
      spell: PreparedSpell({ spellLevel: 1 }),
    },
    spellcastingAbility: Intelligence,
  }

  run test_source_scope_and_chosen_access_ability = {
    all {
      assert(spellAccessSatisfiesClassOnlyPredicate(classLevelOneWisdom)),
      assert(not(spellAccessSatisfiesClassOnlyPredicate(featLevelOneIntelligence))),
      assert(classLevelOneWisdom.identity != featLevelOneIntelligence.identity),
      assert(featLevelOneIntelligence.identity != featLevelOneCharisma.identity),
      assert(spellAccessCastingAbility(featLevelOneCharisma) == Charisma),
      assert(spellAccessCastingAbility(classCantripWisdom) == Wisdom),
    }
  }

  run test_cantrip_is_slotless_and_preserves_resource_state = {
    val result = resolveSpellAccessCast(
      classCantripWisdom,
      freshResources,
      NoSlotPayment
    )
    all {
      assert(match result {
        | SpellAccessCastAccepted(data) => all {
            data.state.actionsRemaining == 0,
            data.state.freeCastExpended == freshResources.freeCastExpended,
            data.state.ordinarySlotUsesRemaining == freshResources.ordinarySlotUsesRemaining,
            data.payment == NoSlotPayment,
            data.spellcastingAbility == Wisdom,
          }
        | SpellAccessCastRejected => false
      }),
      assert(not(spellAccessPaymentIsAvailable(
        classCantripWisdom,
        freshResources,
        OrdinarySlotPayment({ slotLevel: 1 })
      ))),
    }
  }

  run test_feat_level_one_free_cast_spends_only_free_resource = {
    val result = resolveSpellAccessCast(
      featLevelOneIntelligence,
      freshResources,
      FreeLongRestPayment
    )
    all {
      assert(match result {
        | SpellAccessCastAccepted(data) => all {
            data.state.freeCastExpended.get(featLevelOneIntelligence.identity) == 1,
            data.state.freeCastExpended.get(featLevelOneCharisma.identity) == 0,
            data.state.actionsRemaining == 0,
            data.state.ordinarySlotUsesRemaining.get(1) == freshResources.ordinarySlotUsesRemaining.get(1),
            data.spellcastingAbility == Intelligence,
          }
        | SpellAccessCastRejected => false
      }),
      assert(not(spellAccessFreeCastActionAvailable(
        featLevelOneIntelligence,
        {
          ...freshResources,
          freeCastExpended: freshResources.freeCastExpended.put(
            featLevelOneIntelligence.identity,
            1
          ),
        }
      ))),
      assert(resolveSpellAccessCast(
        featLevelOneIntelligence,
        {
          ...freshResources,
          freeCastExpended: freshResources.freeCastExpended.put(
            featLevelOneIntelligence.identity,
            1
          ),
        },
        FreeLongRestPayment
      ) == SpellAccessCastRejected),
    }
  }

  run test_feat_level_one_can_use_eligible_ordinary_slot = {
    val result = resolveSpellAccessCast(
      featLevelOneCharisma,
      higherLevelResources,
      OrdinarySlotPayment({ slotLevel: 2 })
    )
    all {
      assert(match result {
        | SpellAccessCastAccepted(data) => all {
            data.state.freeCastExpended == freshResources.freeCastExpended,
            data.state.actionsRemaining == 0,
            data.state.ordinarySlotUsesRemaining.get(2) == 0,
            data.spellcastingAbility == Charisma,
          }
        | SpellAccessCastRejected => false
      }),
      assert(spellAccessFreeCastActionAvailable(
        featLevelOneCharisma,
        freshResources
      )),
    }
  }

  run test_class_access_cannot_use_feat_free_cast_resource = {
    all {
      assert(not(spellAccessFreeCastActionAvailable(
        classLevelOneWisdom,
        freshResources
      ))),
      assert(resolveSpellAccessCast(
        classLevelOneWisdom,
        freshResources,
        FreeLongRestPayment
      ) == SpellAccessCastRejected),
      assert(match resolveSpellAccessCast(
        classLevelOneWisdom,
        freshResources,
        OrdinarySlotPayment({ slotLevel: 1 })
      ) {
        | SpellAccessCastAccepted(data) => all {
            data.state.freeCastExpended == freshResources.freeCastExpended,
            data.state.actionsRemaining == 0,
            data.state.ordinarySlotUsesRemaining.get(1) == 1,
            data.spellcastingAbility == Wisdom,
          }
        | SpellAccessCastRejected => false
      }),
    }
  }

  run test_each_class_casts_with_its_own_ability_from_shared_slots = {
    val slot = OrdinarySlotPayment({ slotLevel: 1 })
    all {
      assert(match resolveSpellAccessCast(classLevelOneWisdom, freshResources, slot) {
        | SpellAccessCastAccepted(first) => all {
            first.spellcastingAbility == Wisdom,
            first.state.ordinarySlotUsesRemaining == Map(1 -> 1),
            match resolveSpellAccessCast(
              secondClassLevelOneIntelligence,
              { ...first.state, actionsRemaining: 1 },
              slot
            ) {
              | SpellAccessCastAccepted(second) => all {
                  second.spellcastingAbility == Intelligence,
                  second.state.ordinarySlotUsesRemaining == Map(1 -> 0),
                }
              | SpellAccessCastRejected => false
            },
          }
        | SpellAccessCastRejected => false
      }),
    }
  }

  // A Warlock with another class: either class's spell fits either pool, and a
  // cast expends only the pool that it is paid from.
  run test_pact_slots_and_spell_slots_are_spent_apart_by_either_class = {
    val bothPools = { ...freshResources, pactSlotUsesRemaining: Map(1 -> 1) }
    val ordinarySlot = OrdinarySlotPayment({ slotLevel: 1 })
    val pactSlot = PactSlotPayment({ slotLevel: 1 })
    Set(classLevelOneWisdom, secondClassLevelOneIntelligence).forall(access => all {
      assert(match resolveSpellAccessCast(access, bothPools, ordinarySlot) {
        | SpellAccessCastAccepted(data) => all {
            data.state.ordinarySlotUsesRemaining == Map(1 -> 1),
            data.state.pactSlotUsesRemaining == bothPools.pactSlotUsesRemaining,
          }
        | SpellAccessCastRejected => false
      }),
      assert(match resolveSpellAccessCast(access, bothPools, pactSlot) {
        | SpellAccessCastAccepted(data) => all {
            data.state.ordinarySlotUsesRemaining == bothPools.ordinarySlotUsesRemaining,
            data.state.pactSlotUsesRemaining == Map(1 -> 0),
            // The Spell Slots left don't pay for a cast from Pact Magic.
            resolveSpellAccessCast(
              access,
              { ...data.state, actionsRemaining: 1 },
              pactSlot
            ) == SpellAccessCastRejected,
          }
        | SpellAccessCastRejected => false
      }),
    })
  }

  run test_free_and_slot_transitions_remain_distinct = {
    val freeSpent = spendSpellAccessFreeCast(featLevelOneIntelligence, freshResources)
    val bothSpent = spendSpellAccessFreeCast(featLevelOneCharisma, freeSpent)
    val restored = restoreSpellAccessFreeCastsAfterLongRest(bothSpent)
    all {
      assert(freeSpent.freeCastExpended.get(featLevelOneIntelligence.identity) == 1),
      assert(freeSpent.freeCastExpended.get(featLevelOneCharisma.identity) == 0),
      assert(freeSpent.ordinarySlotUsesRemaining.get(1) == freshResources.ordinarySlotUsesRemaining.get(1)),
      assert(bothSpent.freeCastExpended.get(featLevelOneIntelligence.identity) == 1),
      assert(bothSpent.freeCastExpended.get(featLevelOneCharisma.identity) == 1),
      assert(spendSlot(freshResources.ordinarySlotUsesRemaining, 1) == Map(1 -> 1)),
      assert(restored.freeCastExpended.get(featLevelOneIntelligence.identity) == 0),
      assert(restored.freeCastExpended.get(featLevelOneCharisma.identity) == 0),
      assert(restored.ordinarySlotUsesRemaining.get(1) == freshResources.ordinarySlotUsesRemaining.get(1)),
    }
  }

  run test_cast_requires_and_spends_one_action_atomically = {
    val noActions = { ...freshResources, actionsRemaining: 0 }
    all {
      assert(not(spellAccessPaymentIsAvailable(
        featLevelOneIntelligence,
        noActions,
        FreeLongRestPayment
      ))),
      assert(resolveSpellAccessCast(
        featLevelOneIntelligence,
        noActions,
        FreeLongRestPayment
      ) == SpellAccessCastRejected),
      assert(match resolveSpellAccessCast(
        featLevelOneIntelligence,
        freshResources,
        FreeLongRestPayment
      ) {
        | SpellAccessCastAccepted(data) => all {
            data.state.actionsRemaining == 0,
            data.state.freeCastExpended.get(featLevelOneIntelligence.identity) == 1,
            data.state.ordinarySlotUsesRemaining == freshResources.ordinarySlotUsesRemaining,
          }
        | SpellAccessCastRejected => false
      }),
    }
  }

  // A lineage's character-level-5 spell (a level 2 spell such as Darkness)
  // and the Forest Gnome's Speak with Animals (a level 1 spell), whose free
  // casts number the Proficiency Bonus.
  pure val lineageLevelTwoWisdom: SpellAccess = {
    identity: {
      source: SpeciesTraitSpellAccess({ sourceIdentity: LineageTraitSource }),
      spell: PreparedSpell({ spellLevel: 2 }),
    },
    spellcastingAbility: Wisdom,
  }

  pure val forestGnomeLevelOneIntelligence: SpellAccess = {
    identity: {
      source: SpeciesTraitSpellAccess({ sourceIdentity: LineageTraitSource }),
      spell: PreparedSpell({ spellLevel: 1 }),
    },
    spellcastingAbility: Intelligence,
  }

  pure val speciesResources: SpellAccessResourceState = {
    actionsRemaining: 1,
    freeCastCaps: Map(
      lineageLevelTwoWisdom.identity -> 1,
      forestGnomeLevelOneIntelligence.identity -> 2
    ),
    freeCastExpended: Map(
      lineageLevelTwoWisdom.identity -> 0,
      forestGnomeLevelOneIntelligence.identity -> 0
    ),
    ordinarySlotUsesRemaining: Map(1 -> 1, 2 -> 1),
    pactSlotUsesRemaining: Map(),
  }

  run test_species_trait_free_casts_count_up_to_their_cap = {
    val oneSpent = spendSpellAccessFreeCast(forestGnomeLevelOneIntelligence, speciesResources)
    val bothSpent = spendSpellAccessFreeCast(forestGnomeLevelOneIntelligence, oneSpent)
    all {
      assert(spellAccessFreeCastActionAvailable(forestGnomeLevelOneIntelligence, oneSpent)),
      assert(not(spellAccessFreeCastActionAvailable(forestGnomeLevelOneIntelligence, bothSpent))),
      assert(bothSpent.freeCastExpended.get(lineageLevelTwoWisdom.identity) == 0),
      assert(restoreSpellAccessFreeCastsAfterLongRest(bothSpent).freeCastExpended.get(
        forestGnomeLevelOneIntelligence.identity
      ) == 0),
    }
  }

  run test_species_trait_spell_uses_a_slot_of_its_level_or_higher = {
    all {
      // A prepared spell has a spell level of 1 or more.
      assert(not(spellAccessPaymentIsAvailable(
        {
          ...lineageLevelTwoWisdom,
          identity: {
            ...lineageLevelTwoWisdom.identity,
            spell: PreparedSpell({ spellLevel: 0 }),
          },
        },
        speciesResources,
        OrdinarySlotPayment({ slotLevel: 1 })
      ))),
      assert(not(spellAccessPaymentIsAvailable(
        lineageLevelTwoWisdom,
        speciesResources,
        OrdinarySlotPayment({ slotLevel: 1 })
      ))),
      assert(match resolveSpellAccessCast(
        lineageLevelTwoWisdom,
        speciesResources,
        OrdinarySlotPayment({ slotLevel: 2 })
      ) {
        | SpellAccessCastAccepted(data) => all {
            data.state.ordinarySlotUsesRemaining.get(2) == 0,
            data.state.freeCastExpended == speciesResources.freeCastExpended,
            data.spellcastingAbility == Wisdom,
          }
        | SpellAccessCastRejected => false
      }),
      assert(match resolveSpellAccessCast(
        lineageLevelTwoWisdom,
        speciesResources,
        FreeLongRestPayment
      ) {
        | SpellAccessCastAccepted(data) => all {
            data.state.freeCastExpended.get(lineageLevelTwoWisdom.identity) == 1,
            data.state.ordinarySlotUsesRemaining == speciesResources.ordinarySlotUsesRemaining,
          }
        | SpellAccessCastRejected => false
      }),
    }
  }

  run test_only_a_slot_payment_counts_against_the_slot_of_the_turn = {
    val slots = Set(OrdinarySlotPayment({ slotLevel: 3 }), PactSlotPayment({ slotLevel: 3 }))
    val withoutSlot = Set(NoSlotPayment, FreeLongRestPayment)
    all {
      assert(slots.forall(payment => all {
        paymentExpendsSpellSlot(payment),
        paymentAllowedThisTurn(payment, true),
        not(paymentAllowedThisTurn(payment, false)),
        paymentCastLevel(payment, 2) == 3,
      })),
      assert(withoutSlot.forall(payment => all {
        not(paymentExpendsSpellSlot(payment)),
        paymentAllowedThisTurn(payment, false),
      })),
      assert(paymentCastLevel(FreeLongRestPayment, 2) == 2),
      assert(paymentCastLevel(NoSlotPayment, 0) == 0),
    }
  }
}
