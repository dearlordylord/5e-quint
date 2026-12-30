// Independent bounded rule oracle, built incrementally. One readied Longsword
// attack, natural 9/total14, unarmored AC10, defender has Shield and one Reaction.
// SRD spells.md:4914-4915 gives +5 AC against the triggering attack.
// This model predicts questions/HP/resources; it does not model replay or Core.
module battleRuntimeReadiedWeaponCoreMbt {
  type Battle = {
    question: str,
    hp: int,
    slotsSpent: int,
    defenderReaction: bool,
    readyHeld: bool,
  }
  var battle: Battle

  pure val initial: Battle = {
    question: "attackRoll",
    hp: 30,
    slotsSpent: 0,
    defenderReaction: true,
    readyHeld: true,
  }
  pure def canRoll(b: Battle): bool = b.question == "attackRoll"
  pure def rollHit(b: Battle): Battle = { ...b, question: "attackHit" }

  pure def canShield(b: Battle): bool =
    b.question == "attackHit" and b.defenderReaction
  pure def shield(b: Battle): Battle = {
    ...b,
    question: "done",
    slotsSpent: 1,
    defenderReaction: false,
    readyHeld: false,
  }

  pure def declineShield(b: Battle): Battle = { ...b, question: "rolledDice" }

  pure def canDamage(b: Battle): bool = b.question == "rolledDice"
  // Longsword d8 result4 + Strength modifier3; the fixture has no mitigation.
  pure def damage(b: Battle): Battle = {
    ...b, question: "done", hp: b.hp - (4 + 3), readyHeld: false,
  }

  action init = battle' = initial
  action doRollHit = all { canRoll(battle), battle' = rollHit(battle) }
  action doShield = all { canShield(battle), battle' = shield(battle) }
  action doDecline = all { canShield(battle), battle' = declineShield(battle) }
  action doDamage = all { canDamage(battle), battle' = damage(battle) }
  action step = any { doRollHit, doShield, doDecline, doDamage }

  val hitWasOffered = battle.question == "attackHit"
  // Fixed walks retain the shorter Shield branch instead of sampling it away.
  action shieldStep = any { doRollHit, doShield }
  action damageStep = any { doRollHit, doDecline, doDamage }

  val damageWasApplied = battle.question == "done" and battle.hp == 23
  val damageWasAsked = battle.question == "rolledDice"
  val shieldPreventedDamage = battle.question == "done"
  val lawfulOutcome = all {
    battle.hp == (if (battle.question == "done" and battle.slotsSpent == 0) 23 else 30),
    battle.slotsSpent.in(Set(0, 1)),
    battle.slotsSpent == 1 implies battle.question == "done",
    battle.defenderReaction == (battle.slotsSpent == 0),
    battle.readyHeld == (battle.question != "done"),
  }
}
