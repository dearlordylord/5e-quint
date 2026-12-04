// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner SHEET.HP_REST_HIT_DICE.TRANSITIONS

module longRestTiming {
  // SRD 5.2.1 rules-glossary.md, Long Rest: "at least 8 hours". A resumed
  // Long Rest "requires 1 additional hour per interruption to finish."
  // character-origins.md, Elf Trance: "You can finish a Long Rest in 4 hours
  // if you spend those hours in a trancelike meditation".
  type LongRestMethod = OrdinaryLongRest | TrancelikeMeditation

  type LongRestTimingAdmission =
    | LongRestTimingAdmitted(int)
    | EarnedTranceRequired

  pure def ordinaryLongRestRequiredTicks(hourTicks: int): int =
    8 * hourTicks

  pure def admitLongRestTiming(
    method: LongRestMethod,
    hasEarnedTrance: bool,
    hourTicks: int,
  ): LongRestTimingAdmission =
    match method {
      | OrdinaryLongRest =>
          LongRestTimingAdmitted(ordinaryLongRestRequiredTicks(hourTicks))
      | TrancelikeMeditation =>
          if (hasEarnedTrance) LongRestTimingAdmitted(4 * hourTicks)
          else EarnedTranceRequired
    }

  pure def longRestRequiredTicksAfterInterruption(
    requiredTicks: int,
    hourTicks: int,
  ): int =
    requiredTicks + hourTicks
}
