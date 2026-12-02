// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.bardic-inspiration-failed-d20-test
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.d20-test-feature-die
// KERNEL-COVERAGE: qnt-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE

module d20TestFailedTestAddedDiceCore {
  // RAW anchors:
  // - classes.md: Bard, Level 1: Bardic Inspiration. "Once within the next
  //   hour when the creature fails a D20 Test, the creature can roll the
  //   Bardic Inspiration die and add the number rolled to the d20,
  //   potentially turning the failure into a success. A Bardic Inspiration
  //   die is expended when it's rolled."
  // - classes.md: Fighter, Level 2: Tactical Mind. "When you fail an ability
  //   check, you can expend a use of your Second Wind ... you roll 1d10 and
  //   add the number rolled to the ability check, potentially turning it into
  //   a success. If the check still fails, this use of Second Wind isn't
  //   expended."
  // - classes.md: Warlock, Level 6: Dark One's Own Luck. "When you make an
  //   ability check or a saving throw, you can use this feature to add 1d10
  //   to your roll. You can do so after seeing the roll but before any of the
  //   roll's effects occur. ... you can use it no more than once per roll."
  //   Nothing limits it to a roll that fails, so it is offered on a roll
  //   that succeeds too; ASSUMPTIONS.md A78: it is asked alongside the other
  //   added dice.
  // - ASSUMPTIONS.md A68: the dice are added once the test's rerolls are
  //   decided, to the roll that stands, in the order the roller chooses, each
  //   while the test still fails, but for a feature die offered on any roll.
  //   Every added die counts before the test is judged, so a feature die that
  //   refunds a test that still fails spends its use only when the test
  //   succeeds with every added die.
  //
  // The roller's feature die is the die of its own feature for the test: an
  // ability check, a saving throw, or both. A Death Saving Throw is a saving
  // throw. No feature die is added to an attack roll.
  //
  // An ability check has a total that the engine compares with the DC; the
  // table rules whether a saving throw succeeds, so a die added to a save
  // carries the table's ruling with the die. A decision answers an offer, so
  // a decline is invalid too on a test that stands succeeded, for a source
  // offered only on a failed one, or from a source the roller doesn't have. Each source decides once on each roll and adds
  // its die at most once; a decline decides only for the roll it was made on.
  //
  // A Death Saving Throw's ruling is fixed (playing-the-game.md, Death Saving
  // Throws), so the engine judges it: the die adds to the d20 toward 10, and a
  // 1 or a 20 on the d20 decides first, whatever is added (ASSUMPTIONS.md
  // A69).
  //
  // An attack roll is judged against the target's Armor Class as it stands
  // (playing-the-game.md, Attack Rolls; ASSUMPTIONS.md A70), so a die is
  // offered on a roll that misses, and the die adds to the total. A 1 on the d20 misses and a 20 is
  // a Critical Hit "regardless of any modifiers" (playing-the-game.md,
  // Rolling 20 or 1), so the d20 alone decides them, whatever is added. Only
  // a Bardic Inspiration die is added to one.
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"

  type AddedDieTest =
    | AbilityCheckTest({ total: int, dc: int })
    | RuledSavingThrow({ succeeded: bool })
    | RolledDeathSavingThrow(DeathSavingThrowRoll)
    | RolledAttackRoll(AttackRollProcedureFacts)

  type AddedDieSource =
    | BardicInspirationDie
    | D20TestFeatureDie(str)

  type AddedDieChoice =
    | AddedDieDeclined
    // ruledSucceeded is the table's ruling on a saving throw; an ability
    // check, a Death Saving Throw and an attack roll ignore it, since the
    // engine judges them.
    | AddedDieRolled({ dieRoll: int, ruledSucceeded: bool })

  type AddedDieDecision = { source: AddedDieSource, choice: AddedDieChoice }

  type FeatureDieFacts = {
    dieSize: int,
    pool: str,
    onAbilityChecks: bool,
    onSavingThrows: bool,
    refundsStillFailed: bool,
    onAnyRoll: bool,
  }

  type AddedDiceFacts = {
    test: AddedDieTest,
    // The size of the Bardic Inspiration die the roller holds; 0 for none.
    bardicInspirationDieSize: int,
    featureDice: str -> FeatureDieFacts,
    featureDiePools: str -> int,
    decisions: List[AddedDieDecision],
  }

  type AddedDiceFold = {
    test: AddedDieTest,
    invalid: bool,
    taken: Set[AddedDieSource],
    decidedOnRoll: Set[AddedDieSource],
  }

  type AddedDiceResult = {
    invalid: bool,
    bardicInspirationOffered: bool,
    featureDiceOffered: Set[str],
    succeeded: bool,
    test: AddedDieTest,
    bardicInspirationDieExpended: bool,
    featureDiePoolsAfter: str -> int,
  }

  pure def addedDieTestSucceeded(test: AddedDieTest): bool =
    match test {
      | AbilityCheckTest(check) => check.total >= check.dc
      | RuledSavingThrow(save) => save.succeeded
      | RolledDeathSavingThrow(roll) => not(deathSavingThrowRollFails(roll))
      | RolledAttackRoll(roll) => attackRollOutcomeHits(resolveAttackRoll(roll))
    }

  pure def featureDieNamesTest(test: AddedDieTest, die: FeatureDieFacts): bool =
    match test {
      | AbilityCheckTest(_) => die.onAbilityChecks
      | RuledSavingThrow(_) => die.onSavingThrows
      | RolledDeathSavingThrow(_) => die.onSavingThrows
      | RolledAttackRoll(_) => false
    }

  pure def addedDieSourceDieSize(
    facts: AddedDiceFacts,
    source: AddedDieSource,
  ): int =
    match source {
      | BardicInspirationDie => facts.bardicInspirationDieSize
      | D20TestFeatureDie(id) =>
          if (facts.featureDice.keys().contains(id)) {
            val die = facts.featureDice.get(id)
            if (featureDieNamesTest(facts.test, die) and
                facts.featureDiePools.keys().contains(die.pool)) {
              if (facts.featureDiePools.get(die.pool) > 0) die.dieSize else 0
            } else 0
          } else 0
    }

  pure def addedDieSourceAvailable(
    facts: AddedDiceFacts,
    source: AddedDieSource,
  ): bool =
    addedDieSourceDieSize(facts, source) > 0

  // Whether the source is offered on the test as it stands: a Bardic
  // Inspiration die only on one that fails, the feature die on one that
  // fails or, when its feature says so, on any roll.
  pure def addedDieSourceOfferedOnTest(
    facts: AddedDiceFacts,
    source: AddedDieSource,
    test: AddedDieTest,
  ): bool =
    match source {
      | BardicInspirationDie => not(addedDieTestSucceeded(test))
      | D20TestFeatureDie(id) =>
          if (facts.featureDice.keys().contains(id))
            facts.featureDice.get(id).onAnyRoll or not(addedDieTestSucceeded(test))
          else false
    }

  pure def testAfterAddedDie(
    test: AddedDieTest,
    dieRoll: int,
    ruledSucceeded: bool,
  ): AddedDieTest =
    match test {
      | AbilityCheckTest(check) =>
          AbilityCheckTest({ total: check.total + dieRoll, dc: check.dc })
      | RuledSavingThrow(_) => RuledSavingThrow({ succeeded: ruledSucceeded })
      | RolledDeathSavingThrow(roll) =>
          RolledDeathSavingThrow({ ...roll, bonus: roll.bonus + dieRoll })
      | RolledAttackRoll(roll) =>
          RolledAttackRoll({ ...roll, total: roll.total + dieRoll })
    }

  pure def addedDieDecisionLegal(
    facts: AddedDiceFacts,
    sequence: AddedDiceFold,
    decision: AddedDieDecision,
  ): bool =
    all {
      not(sequence.taken.contains(decision.source)),
      not(sequence.decidedOnRoll.contains(decision.source)),
      addedDieSourceOfferedOnTest(facts, decision.source, sequence.test),
      addedDieSourceAvailable(facts, decision.source),
      match decision.choice {
        | AddedDieDeclined => true
        | AddedDieRolled(rolled) => all {
          rolled.dieRoll >= 1,
          rolled.dieRoll <= addedDieSourceDieSize(facts, decision.source),
        }
      },
    }

  pure def applyAddedDieDecision(
    facts: AddedDiceFacts,
    sequence: AddedDiceFold,
    decision: AddedDieDecision,
  ): AddedDiceFold =
    if (sequence.invalid) sequence
    else if (not(addedDieDecisionLegal(facts, sequence, decision)))
      { ...sequence, invalid: true }
    else match decision.choice {
      | AddedDieDeclined =>
          { ...sequence, decidedOnRoll: sequence.decidedOnRoll.union(Set(decision.source)) }
      | AddedDieRolled(rolled) => {
          ...sequence,
          test: testAfterAddedDie(sequence.test, rolled.dieRoll, rolled.ruledSucceeded),
          taken: sequence.taken.union(Set(decision.source)),
          decidedOnRoll: Set(),
        }
    }

  pure def addedDieSourceOffered(
    facts: AddedDiceFacts,
    sequence: AddedDiceFold,
    source: AddedDieSource,
  ): bool =
    all {
      not(sequence.invalid),
      addedDieSourceAvailable(facts, source),
      not(sequence.taken.contains(source)),
      not(sequence.decidedOnRoll.contains(source)),
      addedDieSourceOfferedOnTest(facts, source, sequence.test),
    }

  pure def initialAddedDiceFold(facts: AddedDiceFacts): AddedDiceFold = {
    test: facts.test,
    invalid: false,
    taken: Set(),
    decidedOnRoll: Set(),
  }

  pure def foldAddedDice(facts: AddedDiceFacts): AddedDiceFold =
    facts.decisions.foldl(
      initialAddedDiceFold(facts),
      (current, decision) => applyAddedDieDecision(facts, current, decision)
    )

  pure def featureDieCharges(
    facts: AddedDiceFacts,
    sequence: AddedDiceFold,
  ): str -> int = {
    val succeeded = addedDieTestSucceeded(sequence.test)
    facts.featureDiePools.keys().mapBy(pool =>
      facts.featureDice.keys().filter(id => {
        val die = facts.featureDice.get(id)
        die.pool == pool and sequence.taken.contains(D20TestFeatureDie(id)) and
          (succeeded or not(die.refundsStillFailed))
      }).size()
    )
  }

  pure def resolveAddedDice(facts: AddedDiceFacts): AddedDiceResult = {
    val folded = foldAddedDice(facts)
    val charges = featureDieCharges(facts, folded)
    val sequence =
      if (charges.keys().exists(pool => charges.get(pool) > facts.featureDiePools.get(pool)))
        { ...folded, invalid: true }
      else folded
    val stands = if (sequence.invalid) facts.test else sequence.test
    {
      invalid: sequence.invalid,
      bardicInspirationOffered:
        addedDieSourceOffered(facts, sequence, BardicInspirationDie),
      featureDiceOffered: facts.featureDice.keys().filter(id =>
        addedDieSourceOffered(facts, sequence, D20TestFeatureDie(id))
      ),
      succeeded: addedDieTestSucceeded(stands),
      test: stands,
      bardicInspirationDieExpended:
        not(sequence.invalid) and sequence.taken.contains(BardicInspirationDie),
      featureDiePoolsAfter:
        if (sequence.invalid) facts.featureDiePools
        else facts.featureDiePools.keys().mapBy(pool =>
          facts.featureDiePools.get(pool) - charges.get(pool)
        ),
    }
  }
}
