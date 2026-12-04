// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.ONGOING_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.ongoing-feature-condition-immunity
// -*- mode: Bluespec; -*-
// RAW: .references/srd-5.2.1/classes.md:359-361, Mindless Rage.

module mindlessRage {
  import unitFeatureRageRecklessCore.* from "./unit-feature-rage-reckless-core"

  type MindlessRageCondition = Charmed | Frightened | OtherCondition

  pure def mindlessRageCondition(condition: MindlessRageCondition): bool =
    condition == Charmed or condition == Frightened

  pure def mindlessRageImmune(
    earned: bool,
    occurrence: RageOccurrence,
    condition: MindlessRageCondition,
  ): bool =
    earned and occurrence != NoRageOccurrence and mindlessRageCondition(condition)

  pure def conditionsAfterRageTransition(
    earned: bool,
    before: RageOccurrence,
    after: RageOccurrence,
    conditions: Set[MindlessRageCondition],
  ): Set[MindlessRageCondition] =
    if (earned and before == NoRageOccurrence and after != NoRageOccurrence)
      conditions.filter(condition => not(mindlessRageCondition(condition)))
    else conditions
}
