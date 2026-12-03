// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// RAW: .references/srd-5.2.1/classes.md:4794-4800 (Second Wind).
// RAW: .references/srd-5.2.1/rules-glossary.md:865-869 (Heroic Inspiration).

module secondWindHeroicInspiration {
  import unitFeaturePoolCostCore.* from "./unit-feature-pool-cost-core"
  import heroicInspirationRerollCore.* from "./heroic-inspiration-reroll-core"

  type SecondWindRerollChoice =
    | KeepSecondWindDie
    | RerollSecondWindDie(int)

  type SecondWindRerollResult = {
    valid: bool,
    effective: SecondWindFacts,
    inspirationAfter: HeroicInspiration,
  }

  pure def resolveSecondWindHeroicInspiration(
    playerCharacter: bool,
    original: SecondWindFacts,
    inspiration: HeroicInspiration,
    choice: SecondWindRerollChoice,
  ): SecondWindRerollResult =
    match choice {
      | KeepSecondWindDie => {
          valid: legalSecondWindFacts(original),
          effective: original,
          inspirationAfter: inspiration,
        }
      | RerollSecondWindDie(replacement) => {
          val replacementFacts = { ...original, healingRoll: replacement }
          val admitted = all {
            playerCharacter,
            inspiration == HeroicInspirationAvailable,
            legalSecondWindFacts(original),
            legalSecondWindFacts(replacementFacts),
          }
          {
            valid: admitted,
            effective: if (admitted) replacementFacts else original,
            inspirationAfter: if (admitted) NoHeroicInspiration else inspiration,
          }
        }
    }
}
