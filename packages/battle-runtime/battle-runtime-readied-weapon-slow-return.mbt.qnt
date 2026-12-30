// Same readied Club/Rebuke counterexample; no new rule family.
// SRD equipment.md:108 makes Slow optional after a hit that deals damage.
// SRD spells.md:87,3129,3134: Rebuke, failed save, 5+6 Fire and one slot.
// Native's existing A90 order puts the optional Slow question after Rebuke.
// Start at the requested Rebuke dice; weapon damage 2+STR3 is committed.
module battleRuntimeReadiedWeaponSlowReturnMbt {
  type Battle = {
    question: str, attackerHp: int, defenderHp: int, slotsSpent: int,
    slowEffects: int, attackerReaction: bool, defenderReaction: bool,
  }
  var battle: Battle
  action init = battle' = {
    question: "rebukeDamage", attackerHp: 30, defenderHp: 25,
    slotsSpent: 0, slowEffects: 0, attackerReaction: false, defenderReaction: false,
  }
  action doRebukeDamage = all {
    battle.question == "rebukeDamage",
    battle' = { ...battle, question: "slow", attackerHp: 19, slotsSpent: 1 },
  }
  action doUseSlow = all {
    battle.question == "slow",
    battle' = { ...battle, question: "done", slowEffects: 1 },
  }
  action doDeclineSlow = all {
    battle.question == "slow",
    battle' = { ...battle, question: "done" },
  }
  action useStep = any { doRebukeDamage, doUseSlow }
  action declineStep = any { doRebukeDamage, doDeclineSlow }
  action step = any { useStep, declineStep }
  val lawfulOutcome = all {
    battle.defenderHp == 25,
    battle.attackerHp == (if (battle.question == "rebukeDamage") 30 else 19),
    battle.slotsSpent == (if (battle.question == "rebukeDamage") 0 else 1),
    battle.slowEffects.in(Set(0, 1)),
    battle.slowEffects == 1 implies battle.question == "done",
    not(battle.attackerReaction), not(battle.defenderReaction),
  }
}
