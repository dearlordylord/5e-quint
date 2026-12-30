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
    total: int,
  }
  var battle: Battle

  pure val initial: Battle = {
    question: "attackRoll",
    hp: 30,
    slotsSpent: 0,
    defenderReaction: true,
    readyHeld: true,
    total: 0,
  }
  pure def canRoll(b: Battle): bool = b.question == "attackRoll"
  pure def rollHit(b: Battle): Battle = { ...b, question: "attackHit", total: 14 }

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

  action init = battle' = initial
  action doRollHit = all { canRoll(battle), battle' = rollHit(battle) }
  action doShield = all { canShield(battle), battle' = shield(battle) }
  action doDecline = all { canShield(battle), battle' = declineShield(battle) }
  action step = any { doRollHit, doShield, doDecline }

  val hitWasOffered = battle.question == "attackHit"
  val damageWasAsked = battle.question == "rolledDice"
  val shieldPreventedDamage = battle.question == "done"
  val lawfulOutcome = all {
    battle.hp == 30,
    battle.slotsSpent == (if (battle.question == "done") 1 else 0),
    battle.defenderReaction == (battle.question != "done"),
    battle.readyHeld == (battle.question != "done"),
  }
}
