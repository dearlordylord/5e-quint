// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.TURN_UNDEAD BATTLE.FEATURE.FAILED_SAVE_DAMAGE_ROLL
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.feature-failed-save-damage-roll
// RAW: .references/srd-5.2.1/classes.md:2213-2237, Channel Divinity and Sear Undead.
// RAW: .references/srd-5.2.1/playing-the-game.md, Time in Combat.

module turnUndead {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import unitFeaturePoolCostCore.* from "./unit-feature-pool-cost-core"
  import savingThrowModifierCollectorCore as save from "./saving-throw-modifier-collector-core"
  import spellCastingTime as time from "./spell-casting-time"

  type TurnUndeadUseRef = int
  type TurnUndeadTargetId = int

  type TurnUndeadSourceState = SourceAble | SourceIncapacitated | SourceDead
  type TurnUndeadSourceObservation = { useRef: TurnUndeadUseRef, state: TurnUndeadSourceState }

  type TurnUndeadTargetFacts = { undead: bool, distanceFeet: int }

  type SearUndeadChoice = SearUnused | SearRolled(List[int])

  type TurnUndeadEffect = NoTurnUndeadEffect | ActiveTurnUndeadEffect(TurnUndeadUseRef)
  type TurnUndeadCondition = TurnUndeadFrightened | TurnUndeadIncapacitated

  type SearUndeadDamage = { useRef: TurnUndeadUseRef, radiantRollTotal: int }
  type SearUndeadApplication = NoSearUndeadDamage | SearUndeadRadiantDamage(SearUndeadDamage)

  type TurnUndeadTargetResult = { effect: TurnUndeadEffect, searDamage: SearUndeadApplication }
  type TurnUndeadUseResult =
    | TurnUndeadUseRejected
    | TurnUndeadEmptySelectionUnresolved
    | TurnUndeadUseSettled({
        turn: TurnProcedureState,
        pool: FeatureUsePool,
        targets: TurnUndeadTargetId -> TurnUndeadTargetResult,
      })

  type TurnUndeadUseFacts = {
    useRef: TurnUndeadUseRef,
    earned: bool,
    presentsHolySymbol: bool,
    source: TurnUndeadSourceState,
    targets: TurnUndeadTargetId -> TurnUndeadTargetFacts,
    succeededOnWisdomSave: TurnUndeadTargetId -> bool,
    searEarned: bool,
    wisdomModifier: int,
    sear: SearUndeadChoice,
  }

  type TurnUndeadDamageOrigin = SearUndeadDamageFromUse(TurnUndeadUseRef) | OtherDamage
  type TurnUndeadDamage = { amount: int, origin: TurnUndeadDamageOrigin }

  pure val turnUndeadSavingThrowAbility = save::WisdomSave
  pure val turnUndeadActionCost = StandardActionCost(MagicAction)

  pure def turnUndeadTargetLegal(target: TurnUndeadTargetFacts): bool =
    target.undead and 0 <= target.distanceFeet and target.distanceFeet <= 30

  pure def searUndeadDiceCount(wisdomModifier: int): int =
    if (wisdomModifier < 1) 1 else wisdomModifier

  pure def legalSearUndead(facts: TurnUndeadUseFacts): bool =
    match facts.sear {
      | SearUnused => true
      | SearRolled(dice) => all {
          facts.searEarned,
          dice.length() == searUndeadDiceCount(facts.wisdomModifier),
          dice.indices().forall(i => 1 <= dice.nth(i) and dice.nth(i) <= 8),
        }
    }

  pure def searUndeadDamageForUse(
    useRef: TurnUndeadUseRef,
    choice: SearUndeadChoice,
  ): SearUndeadApplication =
    match choice {
      | SearUnused => NoSearUndeadDamage
      | SearRolled(dice) => SearUndeadRadiantDamage({
          useRef: useRef,
          radiantRollTotal: dice.foldl(0, (total, die) => total + die),
        })
    }

  // The ordinary Saving Throw owner supplies the standing outcomes against
  // the Cleric's own spell save DC, keyed by the selected targets.
  pure def settleTurnUndead(
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    facts: TurnUndeadUseFacts,
  ): TurnUndeadUseResult = {
    val targetIds = facts.targets.keys()
    val admissible = all {
      facts.earned,
      facts.presentsHolySymbol,
      facts.source == SourceAble,
      legalFeatureUsePool(pool),
      pool.usesRemaining > 0,
      canSpendActionCost(turn, turnUndeadActionCost),
      targetIds == facts.succeededOnWisdomSave.keys(),
      targetIds.forall(id => turnUndeadTargetLegal(facts.targets.get(id))),
      legalSearUndead(facts),
    }
    if (not(admissible)) TurnUndeadUseRejected
    else if (targetIds.size() == 0) TurnUndeadEmptySelectionUnresolved
    else {
      val searDamage = searUndeadDamageForUse(facts.useRef, facts.sear)
      TurnUndeadUseSettled({
        turn: spendActionCost(turn, turnUndeadActionCost).turn,
        pool: spendFeatureUsePool(pool),
        targets: targetIds.mapBy(id =>
          if (facts.succeededOnWisdomSave.get(id))
            { effect: NoTurnUndeadEffect, searDamage: NoSearUndeadDamage }
          else
            { effect: ActiveTurnUndeadEffect(facts.useRef), searDamage: searDamage }
        ),
      })
    }
  }

  pure def turnUndeadConditionContributions(effect: TurnUndeadEffect): Set[TurnUndeadCondition] =
    match effect {
      | NoTurnUndeadEffect => Set()
      | ActiveTurnUndeadEffect(_) => Set(TurnUndeadFrightened, TurnUndeadIncapacitated)
    }

  // Immunity removes conditions, while the failed save's movement keeps its
  // own duration and ending events (ASSUMPTIONS.md A96).
  pure def turnUndeadConditionsAfterImmunity(
    effect: TurnUndeadEffect,
    immunities: Set[TurnUndeadCondition],
  ): Set[TurnUndeadCondition] =
    turnUndeadConditionContributions(effect).filter(condition => not(immunities.contains(condition)))

  pure def turnUndeadRequiresRetreat(effect: TurnUndeadEffect, isTargetsTurn: bool): bool =
    effect != NoTurnUndeadEffect and isTargetsTurn

  // The common damage procedure supplies the amount after target adjustments.
  pure def observedSearUndeadDamage(
    cause: SearUndeadDamage,
    amount: int,
  ): TurnUndeadDamage =
    { amount: amount, origin: SearUndeadDamageFromUse(cause.useRef) }

  // The occurrence owner reports the originating Cleric's status for its
  // paid use. Observations from other uses cannot end this effect.
  pure def turnUndeadAfterEvents(
    effect: TurnUndeadEffect,
    elapsedRounds: int,
    source: TurnUndeadSourceObservation,
    damage: TurnUndeadDamage,
  ): TurnUndeadEffect =
    match effect {
      | NoTurnUndeadEffect => NoTurnUndeadEffect
      | ActiveTurnUndeadEffect(useRef) =>
          if (
            elapsedRounds >= time::roundsPerMinute or
            (source.useRef == useRef and source.state != SourceAble) or
            (damage.amount > 0 and damage.origin != SearUndeadDamageFromUse(useRef))
          ) NoTurnUndeadEffect
          else effect
    }
}
