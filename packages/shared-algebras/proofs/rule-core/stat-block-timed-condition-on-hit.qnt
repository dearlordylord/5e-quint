// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Bone Devil, Infernal Sting: "the target has the Poisoned
//   condition until the start of the devil's next turn. While Poisoned, the
//   target can't regain Hit Points."
// - monsters-A-Z.md, Couatl, Bite: "until the end of the couatl's next turn."
// - animals.md, Giant Vulture, Gouge: "until the end of its next turn."
// - rules-glossary.md, Condition: "A condition doesn't stack with itself; a
//   recipient either has a condition or doesn't."
// - ASSUMPTIONS.md A112: a later hit of the same attack, and how long the
//   creature can't regain Hit Points.
module statBlockTimedConditionOnHit {
  type AttackOutcome = AttackMissed | AttackHit

  type Creature = Attacker | HitTarget

  /// Whose next turn ends the condition, and at which end of it.
  type Expiry =
    | SourceNextTurnStart
    | SourceNextTurnEnd
    | TargetNextTurnEnd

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

  pure def turnOwner(expiry: Expiry): Creature =
    match expiry {
      | SourceNextTurnStart => Attacker
      | SourceNextTurnEnd => Attacker
      | TargetNextTurnEnd => HitTarget
    }

  pure def endsAtTurnStart(expiry: Expiry): bool =
    match expiry {
      | SourceNextTurnStart => true
      | SourceNextTurnEnd => false
      | TargetNextTurnEnd => false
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
                if (creature != turnOwner(condition.rider.expiry)) held
                else if (endsAtTurnStart(condition.rider.expiry)) NoTimedCondition
                else HeldUntil({ rider: condition.rider, turnStarted: true })
            | TurnEnd(creature) =>
                if (creature == turnOwner(condition.rider.expiry)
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
}
