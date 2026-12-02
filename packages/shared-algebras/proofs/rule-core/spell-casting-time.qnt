// KERNEL-COVERAGE: qnt-owner SHEET.SPELLBOOK_RITUAL.RETAINED_CASTING_PROGRESS
// RAW: playing-the-game.md:877; spells.md:173–175.
module spellCastingTime {
  type LongCastingTime = CastingMinutes(int) | CastingHours(int)

  pure val roundsPerMinute = 10
  pure val roundsPerHour = 60 * roundsPerMinute

  pure def longCastingTurns(time: LongCastingTime): int = match time {
    | CastingMinutes(amount) => amount * roundsPerMinute
    | CastingHours(amount) => amount * roundsPerHour
  }
}
