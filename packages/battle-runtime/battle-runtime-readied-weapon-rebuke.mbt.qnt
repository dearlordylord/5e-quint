// Bounded independent oracle: a readied Longsword hits for d8=5 + STR3.
// Hellish Rebuke: SRD spells.md:3129,3134. The damaged creature can react;
// a failed Dexterity save deals 2d10 Fire (here 5+6). Declining spends nothing.
// Pending ordinary answers retain the preceding checkpoint (ADR0009:7-10).
// Reaction payment commits on acceptance; the spell slot commits with the cast.
// No native continuation or replay representation is modeled.
module battleRuntimeReadiedWeaponRebukeMbt {
  type Battle = {
    question: str,
    attackerHp: int,
    defenderHp: int,
    slotsSpent: int,
    defenderReaction: bool,
  }
  var battle: Battle
  action init = battle' = {
    question: "weaponDamage", attackerHp: 30, defenderHp: 30,
    slotsSpent: 0, defenderReaction: true,
  }
  action doWeaponDamage = all {
    battle.question == "weaponDamage",
    battle' = { ...battle, question: "afterDamage", defenderHp: 22 },
  }
  action doDecline = all {
    battle.question == "afterDamage",
    battle' = { ...battle, question: "done" },
  }
  action doRebuke = all {
    battle.question == "afterDamage", battle.defenderReaction,
    battle' = {
      ...battle, question: "savingThrow",
      defenderReaction: false,
    },
  }
  action doFailSave = all {
    battle.question == "savingThrow",
    battle' = { ...battle, question: "rebukeDamage" },
  }
  action doRebukeDamage = all {
    battle.question == "rebukeDamage",
    battle' = { ...battle, question: "done", attackerHp: 19, slotsSpent: 1 },
  }
  action declineStep = any { doWeaponDamage, doDecline }
  action rebukeStep = any { doWeaponDamage, doRebuke, doFailSave, doRebukeDamage }
  action step = any { declineStep, rebukeStep }
  val lawfulOutcome = all {
    battle.defenderHp == (if (battle.question == "weaponDamage") 30 else 22),
    battle.attackerHp.in(Set(19, 30)),
    battle.attackerHp == 19 implies battle.question == "done",
    battle.slotsSpent.in(Set(0, 1)),
    battle.defenderReaction == (battle.question.in(Set("weaponDamage", "afterDamage")) or
      (battle.question == "done" and battle.slotsSpent == 0)),
    battle.slotsSpent == (if (battle.attackerHp == 19) 1 else 0),
  }
}
