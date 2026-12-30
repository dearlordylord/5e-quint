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

  action init = battle' = initial
  action doRollHit = all { canRoll(battle), battle' = rollHit(battle) }
  action step = doRollHit

  val hitWasOffered = battle.question == "attackHit"
  val noPrematurePayment = battle.hp == 30 and battle.slotsSpent == 0
}
