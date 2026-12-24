// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Bone Devil, Infernal Sting: "the target has the Poisoned
//   condition until the start of the devil's next turn. While Poisoned, the
//   target can't regain Hit Points."
// - monsters-A-Z.md, Couatl, Bite: "until the end of the couatl's next turn."
// - animals.md, Giant Vulture, Gouge: "until the end of its next turn."
// - monsters-A-Z.md, Otyugh, Bite: "the target has the Poisoned condition.
//   Whenever the Poisoned target finishes a Long Rest, it is subjected to the
//   following effect." Death Dog, Bite: "it repeats the save every 24 hours
//   that elapse".
// - rules-glossary.md, Condition: "A condition doesn't stack with itself; a
//   recipient either has a condition or doesn't."
// - ASSUMPTIONS.md A129: a later hit of the same attack, and how long the
//   creature can't regain Hit Points.
// - ASSUMPTIONS.md A131: a condition whose saves come after the battle.
// - Issue 425: conditions of the same kind from different sources don't stack,
//   and the target has the condition until the last of them ends.
module statBlockTimedConditionOnHit {
  type AttackOutcome = AttackMissed | AttackHit

  type Creature = Attacker | HitTarget

  /// Whose next turn ends the condition, and at which end of it. No turn ends
  /// one whose saves come only after the battle.
  type Expiry =
    | SourceNextTurnStart
    | SourceNextTurnEnd
    | TargetNextTurnEnd
    | AfterBattle

  type TurnBoundary =
    | TurnStart(Creature)
    | TurnEnd(Creature)

  type TimedConditionRider = {
    expiry: Expiry,
    preventsHitPointRegain: bool,
  }

  /// `turnStarted` tells the creature's next turn from the one a hit lands in.
  type TimedCondition =
    | NoTimedCondition
    | HeldUntil({ rider: TimedConditionRider, turnStarted: bool })

  pure def endsOnTurnOf(expiry: Expiry, creature: Creature): bool =
    match expiry {
      | SourceNextTurnStart => creature == Attacker
      | SourceNextTurnEnd => creature == Attacker
      | TargetNextTurnEnd => creature == HitTarget
      | AfterBattle => false
    }

  pure def endsAtTurnStart(expiry: Expiry): bool =
    match expiry {
      | SourceNextTurnStart => true
      | SourceNextTurnEnd => false
      | TargetNextTurnEnd => false
      | AfterBattle => false
    }

  /// A hit gives the condition anew, in place of what an earlier hit gave. An
  /// immunity or a protection keeps it from the target.
  pure def timedConditionAfterAttack(
    held: TimedCondition,
    rider: TimedConditionRider,
    outcome: AttackOutcome,
    keptFromTarget: bool,
  ): TimedCondition =
    match outcome {
      | AttackMissed => held
      | AttackHit =>
          if (keptFromTarget) held
          else HeldUntil({ rider: rider, turnStarted: false })
    }

  pure def timedConditionAfterBoundary(
    held: TimedCondition,
    boundary: TurnBoundary,
  ): TimedCondition =
    match held {
      | NoTimedCondition => NoTimedCondition
      | HeldUntil(condition) =>
          match boundary {
            | TurnStart(creature) =>
                if (not(endsOnTurnOf(condition.rider.expiry, creature))) held
                else if (endsAtTurnStart(condition.rider.expiry)) NoTimedCondition
                else HeldUntil({ rider: condition.rider, turnStarted: true })
            | TurnEnd(creature) =>
                if (endsOnTurnOf(condition.rider.expiry, creature)
                  and condition.turnStarted) NoTimedCondition
                else held
          }
    }

  pure def targetHasTimedCondition(held: TimedCondition): bool =
    match held {
      | NoTimedCondition => false
      | HeldUntil(_) => true
    }

  /// The clause lasts exactly as long as this attack's condition does.
  pure def targetCanRegainHitPoints(held: TimedCondition): bool =
    match held {
      | NoTimedCondition => true
      | HeldUntil(condition) => not(condition.rider.preventsHitPointRegain)
    }

  /// Two monsters that each hit the target with an attack of their own. What
  /// each one's hit gave is kept apart from the other's.
  type Monster = FirstMonster | SecondMonster

  pure def heldAfterHitBy(
    held: Monster -> TimedCondition,
    monster: Monster,
    rider: TimedConditionRider,
  ): Monster -> TimedCondition =
    held.setBy(monster, own => timedConditionAfterAttack(own, rider, AttackHit, false))

  /// A monster's turn is the attacker's turn for its own condition alone.
  pure def heldAfterTurnStartOf(
    held: Monster -> TimedCondition,
    monster: Monster,
  ): Monster -> TimedCondition =
    held.setBy(monster, own => timedConditionAfterBoundary(own, TurnStart(Attacker)))

  pure def targetHasConditionFromEither(held: Monster -> TimedCondition): bool =
    held.keys().exists(monster => targetHasTimedCondition(held.get(monster)))

  pure def targetCanRegainHitPointsUnderBoth(held: Monster -> TimedCondition): bool =
    held.keys().forall(monster => targetCanRegainHitPoints(held.get(monster)))
}
