// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.failed-saving-throw-reaction-reroll
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.COUNTERCHARM
// RAW: .references/srd-5.2.1/classes.md:914-916, Level 7: Countercharm.
// RAW: .references/srd-5.2.1/playing-the-game.md:405-409, Advantage and Disadvantage.

module countercharm {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import d20TestRollMode as mode from "./d20-test-roll-mode"
  import unitFeatureD20TestNaturalOneRerollCore as dice from "./unit-feature-d20-test-natural-one-reroll-core"
  import unitFeatureFailedSavingThrowRerollCore as save from "./unit-feature-failed-saving-throw-reroll-core"

  type CountercharmSaveTarget = OwnSavingThrow | OtherCreatureSavingThrow(int)

  type CountercharmSourceCondition = SourceAppliesCharmed | SourceAppliesFrightened | OtherSourceCondition

  type CountercharmTrigger = {
    earned: bool,
    target: CountercharmSaveTarget,
    sourceConditions: Set[CountercharmSourceCondition],
    original: save::FailedSavingThrowRoll,
  }

  type CountercharmReplacementDice =
    | CountercharmOneD20(int)
    | CountercharmTwoD20s({ first: int, second: int })

  type CountercharmReplacementFace = InvalidCountercharmReplacement | ValidCountercharmReplacement(int)

  type CountercharmDecision =
    | CountercharmUnused
    | CountercharmSelected({ replacement: CountercharmReplacementDice, succeeded: bool })

  type CountercharmResolution = {
    reactionTurn: TurnProcedureState,
    effective: save::FailedSavingThrowRoll,
    invalid: bool,
  }

  pure def countercharmOffered(turn: TurnProcedureState, trigger: CountercharmTrigger): bool = all {
    trigger.earned,
    turn.reactionAvailable,
    dice::legalD20(trigger.original.naturalD20),
    not(trigger.original.succeeded),
    SourceAppliesCharmed.in(trigger.sourceConditions) or SourceAppliesFrightened.in(trigger.sourceConditions),
    match trigger.target {
      | OwnSavingThrow => true
      | OtherCreatureSavingThrow(distanceFeet) => 0 <= distanceFeet and distanceFeet <= 30
    },
  }

  // Sources reaching the new Saving Throw come from its owner. Countercharm
  // contributes Advantage when taken; it grants nothing to the original roll.
  pure def countercharmReplacementMode(sources: mode::D20TestRollModeSources): mode::D20TestRollMode =
    mode::d20TestRollModeFromSources({ ...sources, advantage: true })

  pure def countercharmReplacementD20(
    replacement: CountercharmReplacementDice,
    sources: mode::D20TestRollModeSources,
  ): CountercharmReplacementFace =
    match replacement {
      | CountercharmOneD20(face) =>
          if (countercharmReplacementMode(sources) == mode::NormalD20TestRoll and dice::legalD20(face))
            ValidCountercharmReplacement(face)
          else InvalidCountercharmReplacement
      | CountercharmTwoD20s(roll) =>
          if (
            countercharmReplacementMode(sources) == mode::AdvantageD20TestRoll
            and dice::legalD20(roll.first) and dice::legalD20(roll.second)
          )
            ValidCountercharmReplacement(
              dice::selectedNaturalD20ForRollMode({
                first: roll.first,
                second: roll.second,
                rollMode: dice::AdvantageD20TestRoll,
              }),
            )
          else InvalidCountercharmReplacement
    }

  pure def resolveCountercharm(
    turn: TurnProcedureState,
    trigger: CountercharmTrigger,
    replacementSources: mode::D20TestRollModeSources,
    decision: CountercharmDecision,
  ): CountercharmResolution = {
    val unchanged = { reactionTurn: turn, effective: trigger.original, invalid: false }
    match decision {
      | CountercharmUnused => unchanged
      | CountercharmSelected(choice) =>
          if (not(countercharmOffered(turn, trigger))) unchanged.with("invalid", true)
          else match countercharmReplacementD20(choice.replacement, replacementSources) {
            | InvalidCountercharmReplacement => unchanged.with("invalid", true)
            | ValidCountercharmReplacement(naturalD20) => {
                reactionTurn: spendReaction(turn),
                effective: { naturalD20: naturalD20, succeeded: choice.succeeded },
                invalid: false,
              }
          }
    }
  }
}
