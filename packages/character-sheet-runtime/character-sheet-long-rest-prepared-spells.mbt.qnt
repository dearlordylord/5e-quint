// RAW: SRD 5.2.1 classes.md:2195-2199, 3505-3509, 4410-4412, 5635-5639, 6404-6408, 6416 and spells.md:67-69.
// KERNEL-COVERAGE: qnt-owner SHEET.SPELL_ACCESS.LONG_REST_PREPARED_REPLACEMENT
module characterSheetLongRestPreparedSpells {
  // Ranger one/two/ineligible/eligible/always prepared, Paladin one/two, Cleric and Druid two, incoming polar/temperate.
  pure val accepts = List(true, false, false, true, false, true, false, true, true, false, true)
  var qReplayIndex: int
  var qState: { accepted: bool, exactSelectedOrder: bool, slotLifecycle: bool, landSettlement: bool }

  action init = all {
    qReplayIndex' = 0,
    qState' = { accepted: true, exactSelectedOrder: true, slotLifecycle: true, landSettlement: true },
  }

  action step = all {
    qReplayIndex < accepts.length(),
    qState' = {
      accepted: accepts.nth(qReplayIndex),
      exactSelectedOrder: true,
      slotLifecycle: true,
      landSettlement: true,
    },
    qReplayIndex' = qReplayIndex + 1,
  }
}
