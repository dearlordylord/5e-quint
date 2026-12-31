// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN

// The Concentration of a caster that releases a readied spell.
// rules-glossary.md:1208: "holding on to the spell's magic requires
// Concentration". rules-glossary.md:459: "Your Concentration ends if you have
// the Incapacitated condition or you die." What is lost during the release
// stays lost (ASSUMPTIONS.md A230).
module battleRuntimeReadiedSpellConcentration {
  type CasterConcentration =
    | HoldsReadiedSpell
    | SustainsReleasedSpell
    | NoConcentration

  // The caster takes damage while its spell is released.
  pure def concentrationAfterDamage(
    concentration: CasterConcentration,
    hitPointsLeft: int,
    saved: bool,
  ): CasterConcentration =
    if (hitPointsLeft > 0 and saved) concentration else NoConcentration

  // The spell takes effect. It lasts with Concentration, or it doesn't.
  pure def concentrationAfterRelease(
    concentration: CasterConcentration,
    lasts: bool,
  ): CasterConcentration =
    if (concentration == HoldsReadiedSpell and lasts) SustainsReleasedSpell
    else NoConcentration
}
