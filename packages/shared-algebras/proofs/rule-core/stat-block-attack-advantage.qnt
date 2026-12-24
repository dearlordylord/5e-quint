// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.ATTACK_ADVANTAGE

// RAW anchors:
// - monsters-A-Z.md, Mimic, Bite: "+5 (with Advantage if the target is Grappled
//   by the mimic)". Doppelganger, Slam: "+6 (with Advantage during the first
//   round of each combat)".
// - animals.md, Piranha, Bite: "+5 (with Advantage if the target doesn't have
//   all its Hit Points)".
// - playing-the-game.md, Temporary Hit Points: they aren't Hit Points.
// - playing-the-game.md, Advantage/Disadvantage: like sources don't stack, and
//   any Advantage with any Disadvantage leaves a normal roll.
module statBlockAttackAdvantage {
  import d20TestRollMode.* from "./d20-test-roll-mode"

  type AttackAdvantageCircumstance =
    | TargetGrappledBySource
    | TargetMissingHitPoints
    | FirstRoundOfCombat

  // An attack that can have Advantage for its target's lost Hit Points is made
  // at creatures only: the table states what an object has left, not all it had.
  type AdvantageTarget =
    | CreatureTarget({
        hitPoints: int,
        maximum: int,
        temporaryHitPoints: int,
        grapplers: Set[str],
      })
    | ObjectTarget

  type AttackRollMoment = { source: str, target: AdvantageTarget, round: int }

  pure def printedAdvantageApplies(
    circumstance: AttackAdvantageCircumstance,
    moment: AttackRollMoment,
  ): bool =
    match circumstance {
      | TargetGrappledBySource =>
        match moment.target {
          | CreatureTarget(creature) => creature.grapplers.contains(moment.source)
          | ObjectTarget => false
        }
      | TargetMissingHitPoints =>
        match moment.target {
          | CreatureTarget(creature) => creature.hitPoints < creature.maximum
          | ObjectTarget => false
        }
      | FirstRoundOfCombat => moment.round == 1
    }

  /// The attack roll's mode with whatever else gives it Advantage or
  /// Disadvantage.
  pure def rollModeWithPrintedAdvantage(
    circumstance: AttackAdvantageCircumstance,
    moment: AttackRollMoment,
    others: D20TestRollModeSources,
  ): D20TestRollMode =
    d20TestRollModeFromSources({
      ...others,
      advantage: others.advantage or printedAdvantageApplies(circumstance, moment),
    })
}
