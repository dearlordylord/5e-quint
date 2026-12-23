// -*- mode: Bluespec; -*-
//
// RAW: .references/srd-5.2.1/feats.md, "Magic Initiate": "You always have
// that spell prepared. You can cast it once without a spell slot, and you
// regain the ability to cast it in that way when you finish a Long Rest. You
// can also cast the spell using any spell slots you have."
// RAW: .references/srd-5.2.1/character-origins.md, "Elven Lineage" and
// "Fiendish Legacy": "You can cast it once without a spell slot ... You can
// also cast the spell using any spell slots you have of the appropriate
// level." "Gnomish Lineage", Forest Gnome: "You can cast it without a spell
// slot a number of times equal to your Proficiency Bonus".
// RAW: .references/srd-5.2.1/character-origins.md, "Otherworldly Presence":
// "When you cast it with this trait, the spell uses the same spellcasting
// ability you use for your Fiendish Legacy trait."
// RAW: .references/srd-5.2.1/spells.md, "Spell Slots": "When you cast a
// spell, you expend a slot of that spell's level or higher".
// RAW: .references/srd-5.2.1/character-creation.md, "Multiclassing",
// "Spellcasting": "Each spell you prepare is associated with one of your
// classes, and you use the spellcasting ability of that class when you cast
// the spell."
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
// UNIT-PROFILE-COVERAGE: qnt-owner battle.spell-access-source-scoped-casting

module battleRuntimeSpellAccessCasting {
  type ClassSource = FirstClassSource | SecondClassSource
  type FeatSource = FirstFeatSource | SecondFeatSource
  type SpeciesTraitSource = LineageTraitSource | LinkedTraitSource
  type SpellAccessSource =
    | ClassSpellAccess({ sourceIdentity: ClassSource })
    | FeatSpellAccess({ sourceIdentity: FeatSource })
    | SpeciesTraitSpellAccess({ sourceIdentity: SpeciesTraitSource })

  type SpellAccessSpell = CantripSpell | PreparedSpell({ spellLevel: int })

  type SpellcastingAbility = Intelligence | Wisdom | Charisma

  type SpellAccessKey = {
    source: SpellAccessSource,
    spell: SpellAccessSpell,
  }

  type SpellAccess = {
    identity: SpellAccessKey,
    spellcastingAbility: SpellcastingAbility,
  }

  // A free-cast resource per non-class prepared spell: its cap (one for
  // Magic Initiate and the lineage tier spells, Proficiency Bonus for the
  // Forest Gnome's Speak with Animals) and the casts expended against it.
  type SpellAccessResourceState = {
    actionsRemaining: int,
    freeCastCaps: SpellAccessKey -> int,
    freeCastExpended: SpellAccessKey -> int,
    ordinarySlotUsesRemaining: int -> int,
  }

  type SpellAccessPayment =
    | NoSlotPayment
    | FreeLongRestPayment
    | OrdinarySlotPayment({ slotLevel: int })

  type SpellAccessCastOutcome =
    | SpellAccessCastRejected
    | SpellAccessCastAccepted({
        state: SpellAccessResourceState,
        payment: SpellAccessPayment,
        spellcastingAbility: SpellcastingAbility,
      })

  pure def legalSpellAccessResourceState(state: SpellAccessResourceState): bool = all {
    state.actionsRemaining >= 0,
    state.freeCastExpended.keys() == state.freeCastCaps.keys(),
    state.freeCastExpended.keys().forall(accessKey => all {
      not(spellAccessSourceIsClass(accessKey.source)),
      spellIsPrepared(accessKey.spell),
      spellAccessSpellIsLegal(accessKey.spell),
      state.freeCastCaps.get(accessKey) >= 1,
      state.freeCastExpended.get(accessKey) >= 0,
      state.freeCastExpended.get(accessKey) <= state.freeCastCaps.get(accessKey),
    }),
    state.ordinarySlotUsesRemaining.keys().forall(slotLevel => all {
      slotLevel >= 1,
      slotLevel <= 9,
      state.ordinarySlotUsesRemaining.get(slotLevel) >= 0,
    }),
  }

  pure def spellAccessSourceIsClass(source: SpellAccessSource): bool = match source {
    | ClassSpellAccess(_) => true
    | FeatSpellAccess(_) => false
    | SpeciesTraitSpellAccess(_) => false
  }

  pure def spellAccessIsClassSource(access: SpellAccess): bool =
    spellAccessSourceIsClass(access.identity.source)

  pure def spellAccessIsNonClassSource(access: SpellAccess): bool =
    not(spellAccessIsClassSource(access))

  pure def spellAccessIsCantrip(access: SpellAccess): bool =
    access.identity.spell == CantripSpell

  pure def spellIsPrepared(spell: SpellAccessSpell): bool = match spell {
    | CantripSpell => false
    | PreparedSpell(_) => true
  }

  // A prepared spell has a spell level from 1 to 9.
  pure def spellAccessSpellIsLegal(spell: SpellAccessSpell): bool = match spell {
    | CantripSpell => true
    | PreparedSpell(data) => all { data.spellLevel >= 1, data.spellLevel <= 9 }
  }

  // A spell fits a slot of its spell level or higher; a cantrip uses none.
  pure def slotFitsSpell(slotLevel: int, spell: SpellAccessSpell): bool = match spell {
    | CantripSpell => false
    | PreparedSpell(data) => slotLevel >= data.spellLevel
  }

  pure def spellAccessIsPreparedSpell(access: SpellAccess): bool =
    spellIsPrepared(access.identity.spell)

  pure def spellAccessSatisfiesClassOnlyPredicate(access: SpellAccess): bool =
    spellAccessIsClassSource(access)

  pure def spellAccessCastingAbility(access: SpellAccess): SpellcastingAbility =
    access.spellcastingAbility

  pure def spellAccessFreeCastActionAvailable(
    access: SpellAccess,
    state: SpellAccessResourceState
  ): bool = all {
    legalSpellAccessResourceState(state),
    spellAccessIsNonClassSource(access),
    spellAccessIsPreparedSpell(access),
    state.freeCastExpended.keys().contains(access.identity),
    state.freeCastExpended.get(access.identity) < state.freeCastCaps.get(access.identity),
  }

  pure def ordinarySlotPaymentIsEligible(payment: SpellAccessPayment): bool =
    match payment {
      | OrdinarySlotPayment(data) => all {
          data.slotLevel >= 1,
          data.slotLevel <= 9,
        }
      | _ => true
    }

  pure def spellAccessPaymentIsAvailable(
    access: SpellAccess,
    state: SpellAccessResourceState,
    payment: SpellAccessPayment
  ): bool = all {
    legalSpellAccessResourceState(state),
    spellAccessSpellIsLegal(access.identity.spell),
    state.actionsRemaining > 0,
    ordinarySlotPaymentIsEligible(payment),
    match payment {
      | NoSlotPayment => spellAccessIsCantrip(access)
      | FreeLongRestPayment => spellAccessFreeCastActionAvailable(access, state)
      | OrdinarySlotPayment(data) => all {
          slotFitsSpell(data.slotLevel, access.identity.spell),
          state.ordinarySlotUsesRemaining.keys().contains(
            match payment {
              | OrdinarySlotPayment(data) => data.slotLevel
              | _ => 0
            }
          ),
          match payment {
            | OrdinarySlotPayment(data) =>
                state.ordinarySlotUsesRemaining.get(data.slotLevel) > 0
            | _ => false
          },
        }
    },
  }

  pure def spendSpellAccessFreeCast(
    access: SpellAccess,
    state: SpellAccessResourceState
  ): SpellAccessResourceState =
    if (spellAccessFreeCastActionAvailable(access, state))
      {
        ...state,
        freeCastExpended: state.freeCastExpended.put(
          access.identity,
          state.freeCastExpended.get(access.identity) + 1
        ),
      }
    else state

  pure def spendSpellAccessOrdinarySlot(
    state: SpellAccessResourceState,
    slotLevel: int
  ): SpellAccessResourceState =
    if (state.ordinarySlotUsesRemaining.keys().contains(slotLevel) and
        state.ordinarySlotUsesRemaining.get(slotLevel) > 0)
      {
        ...state,
        ordinarySlotUsesRemaining: state.ordinarySlotUsesRemaining.put(
          slotLevel,
          state.ordinarySlotUsesRemaining.get(slotLevel) - 1
        ),
      }
    else state

  pure def restoreSpellAccessFreeCastsAfterLongRest(
    state: SpellAccessResourceState
  ): SpellAccessResourceState = {
    ...state,
    freeCastExpended: state.freeCastExpended.keys().mapBy(accessKey => 0),
  }

  pure def resolveSpellAccessCast(
    access: SpellAccess,
    state: SpellAccessResourceState,
    payment: SpellAccessPayment
  ): SpellAccessCastOutcome =
    {
      val actionSpent = {
        ...state,
        actionsRemaining: state.actionsRemaining - 1,
      }
      if (not(spellAccessPaymentIsAvailable(access, state, payment)))
        SpellAccessCastRejected
      else match payment {
        | NoSlotPayment => SpellAccessCastAccepted({
            state: actionSpent,
            payment: payment,
            spellcastingAbility: spellAccessCastingAbility(access),
          })
        | FreeLongRestPayment => SpellAccessCastAccepted({
            state: spendSpellAccessFreeCast(access, actionSpent),
            payment: payment,
            spellcastingAbility: spellAccessCastingAbility(access),
          })
        | OrdinarySlotPayment(data) => SpellAccessCastAccepted({
            state: spendSpellAccessOrdinarySlot(actionSpent, data.slotLevel),
            payment: payment,
            spellcastingAbility: spellAccessCastingAbility(access),
          })
      }
    }
}
