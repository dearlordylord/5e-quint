// Same three-creature scene, not a new attack family.
// SRD rules-glossary.md:1201-1206 permits the declared Ready response after its trigger.
// Club deals 2+STR3; C's Longsword deals 4+STR3; Rebuke on a failed save deals 5+6.
// equipment.md:108 makes Slow optional; existing A90 places it after the damage Reaction.
// Initial Club damage is already committed and C's reported trigger is currently offered.
module battleRuntimeReadiedWeaponLaterChildMbt {
  type Battle = {
    question: str, attackerHp: int, defenderHp: int, childHp: int,
    slotsSpent: int, slowEffects: int,
    attackerReaction: bool, defenderReaction: bool, childReaction: bool,
    attackerReady: bool, childReady: bool,
  }
  var battle: Battle
  action init = battle' = {
    question: "childOffer", attackerHp: 30, defenderHp: 25, childHp: 30,
    slotsSpent: 0, slowEffects: 0,
    attackerReaction: false, defenderReaction: true, childReaction: true,
    attackerReady: true, childReady: true,
  }
  action doChildAttack = all {
    battle.question == "childOffer",
    battle' = { ...battle, question: "afterDamage", attackerHp: 23,
      childReaction: false, childReady: false },
  }
  action doRebukeDamage = all {
    battle.question == "afterDamage",
    battle' = { ...battle, question: "slow", attackerHp: 12,
      defenderReaction: false, slotsSpent: 1 },
  }
  action doUseSlow = all {
    battle.question == "slow",
    battle' = { ...battle, question: "done", slowEffects: 1, attackerReady: false },
  }
  action doDeclineSlow = all {
    battle.question == "slow",
    battle' = { ...battle, question: "done", attackerReady: false },
  }
  action useStep = any { doChildAttack, doRebukeDamage, doUseSlow }
  action declineStep = any { doChildAttack, doRebukeDamage, doDeclineSlow }
  action step = any { useStep, declineStep }
  val lawfulOutcome = all {
    battle.defenderHp == 25, battle.childHp == 30,
    battle.attackerHp == (if (battle.question == "childOffer") 30 else
      if (battle.question == "afterDamage") 23 else 12),
    battle.slotsSpent == (if (battle.question.in(Set("slow", "done"))) 1 else 0),
    battle.attackerReady == (battle.question != "done"),
    battle.childReady == (battle.question == "childOffer"),
    battle.slowEffects.in(Set(0, 1)),
    battle.slowEffects == 1 implies battle.question == "done",
    not(battle.attackerReaction),
  }
}
