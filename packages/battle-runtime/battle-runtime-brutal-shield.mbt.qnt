// SRD 5.2.1 classes.md:306-308: forgo Advantage for one Strength roll;
// a chosen hit adds 1d10 of the same damage type. Reckless Attack is chosen
// on the first attack roll. spells.md:4914-4915: Shield adds 5 AC to that attack.
// Level 9, longsword die=3, Brutal d10=3, STR=3, AC10, HP200.
// An invalid Advantage roll cannot spend the attack or activate Reckless.
module battleRuntimeBrutalShieldMbt {
  type Battle = { phase: str, hp: int, slot: int, reaction: bool,
    brutal: str, rolled: bool, actionSpent: bool, rejected: int, total: int }
  var battle: Battle
  action init = battle' = { phase: "roll", hp: 200, slot: 0, reaction: true,
    brutal: "available", rolled: false, actionSpent: false, rejected: 0, total: 0 }
  action doInvalid = all { battle.phase == "roll", battle.rejected == 0,
    battle' = { ...battle, rejected: 1 } }
  action doRoll(total: int): bool = all {
    battle.phase == "roll", battle.rejected == 1, total.in(Set(14, 15)),
    battle' = { ...battle, phase: "shield", brutal: "pending", rolled: true, total: total } }
  action doShield = all { battle.phase == "shield",
    battle' = { ...battle, phase: if (battle.total >= 10 + 5) "damage" else "done",
      slot: 1, reaction: false,
      brutal: if (battle.total >= 15) "pending" else "spent",
      actionSpent: battle.total < 15 } }
  action doDamage = all { battle.phase == "damage",
    battle' = { ...battle, phase: "done", hp: 200 - (3 + 3 + 3),
      brutal: "spent", actionSpent: true } }
  action doHitRoll = doRoll(15)
  action doMissRoll = doRoll(14)
  action hitStep = any { doInvalid, doHitRoll, doShield, doDamage }
  action missStep = any { doInvalid, doMissRoll, doShield, doDamage }
  action step = any { hitStep, missStep }
  val lawful = all { battle.hp.in(Set(200, 191)), battle.slot.in(Set(0, 1)),
    battle.phase == "done" implies battle.actionSpent,
    battle.hp == 191 implies battle.total == 15 and battle.phase == "done" }
}
