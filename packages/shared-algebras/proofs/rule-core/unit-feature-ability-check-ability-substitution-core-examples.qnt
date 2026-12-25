// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.ability-check-ability-substitution

module unitFeatureAbilityCheckAbilitySubstitutionCoreExamples {
  import unitFeatureAbilityCheckAbilitySubstitutionCore.* from "./unit-feature-ability-check-ability-substitution-core"

  pure val primalKnowledge: SubstitutionFeature = {
    ability: Str,
    skills: Set("acrobatics", "intimidation", "perception", "stealth", "survival"),
    whileActive: "rage",
  }

  pure val ragingHide: SkillCheck = {
    ability: Dex,
    skill: "stealth",
    activeFeatures: Set("rage"),
  }

  run test_raging_stealth_offers_strength_with_advantage = {
    all {
      assert(featureOffers(primalKnowledge, ragingHide)),
      assert(
        offerFor(primalKnowledge, Set(Str), Set(), false) ==
          { ability: Str, rollMode: WithAdvantage }
      ),
    }
  }

  run test_no_offer_without_rage_for_other_skills_or_for_strength_checks = {
    all {
      assert(not(featureOffers(primalKnowledge, { ...ragingHide, activeFeatures: Set() }))),
      assert(not(featureOffers(primalKnowledge, { ...ragingHide, skill: "medicine" }))),
      assert(not(featureOffers(
        primalKnowledge,
        { ability: Str, skill: "athletics", activeFeatures: Set("rage") },
      ))),
      assert(not(featureOffers(primalKnowledge, { ...ragingHide, ability: Str }))),
    }
  }

  run test_poisoned_strength_offer_cancels_to_normal = {
    val offer = offerFor(primalKnowledge, Set(Str), Set(), true)
    all {
      assert(offer.rollMode == Normal),
      assert(rollModeWith(Dex, Set(Str), Set(), true) == WithDisadvantage),
    }
  }

  run test_reroll_keeps_the_roll_mode_of_the_reported_roll = {
    val offers = [{ ability: Str, rollMode: Normal }]
    all {
      assert(requiredRerollMode(WithDisadvantage, offers, Normal) == Normal),
      assert(requiredRerollMode(WithDisadvantage, offers, WithDisadvantage) == WithDisadvantage),
      assert(requiredRerollMode(WithDisadvantage, offers, WithAdvantage) == WithDisadvantage),
    }
  }
}
