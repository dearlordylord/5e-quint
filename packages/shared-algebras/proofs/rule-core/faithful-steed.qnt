// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner SHEET.SPELL_ACCESS.FAITHFUL_STEED

module faithfulSteed {
  import spellAccessFreeCast.* from "./spell-access-free-cast"

  // SRD 5.2.1 classes.md: Level 5: Faithful Steed.
  pure val faithfulSteedAccessKey: SpellAccessKey = {
    sourceUnitId: "paladin_faithful_steed",
    spellId: "find_steed",
  }

  type FaithfulSteedAccess =
    | FaithfulSteedUnavailable
    | FaithfulSteedAlwaysPrepared

  pure def faithfulSteedSpellAccess(paladinLevel: int): FaithfulSteedAccess =
    if (paladinLevel >= 5) FaithfulSteedAlwaysPrepared
    else FaithfulSteedUnavailable

  // Receiving the class grant initializes its pool once. Re-deriving Spell
  // Access at a later level or from a saved build retains its expenditure.
  pure def admitFaithfulSteedFreeCast(
    state: SpellAccessCastingState,
    access: FaithfulSteedAccess
  ): SpellAccessCastingState =
    match access {
      | FaithfulSteedUnavailable => state
      | FaithfulSteedAlwaysPrepared =>
          if (state.freeCastPools.keys().contains(faithfulSteedAccessKey)) state
          else {
            freeCastPools: state.freeCastPools.put(faithfulSteedAccessKey, { capacity: 1, expended: 0 }),
            spellSlotsExpended: state.spellSlotsExpended,
          }
    }
}
