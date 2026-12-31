// SRD 5.2.1 classes.md:306-308: forgo Advantage for one Strength roll;
// a chosen hit adds 1d10 of the same damage type. Reckless Attack is chosen
// on the first attack roll. spells.md:4914-4915: Shield adds 5 AC to that attack.
// Level 9, longsword die=3, Brutal d10=3, STR=3, AC10, HP200.
// An invalid Advantage roll cannot spend the attack or activate Reckless.
module battleRuntimeBrutalShieldMbt {
  import unitFeatureBrutalStrikeCore.* from "../shared-algebras/proofs/rule-core/unit-feature-brutal-strike-core"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import triggeredArmorDefense.* from "../shared-algebras/proofs/rule-core/triggered-armor-defense"

  pure val selection = chooseBrutalStrikeRoll(startTurnBrutalStrikeState, {
    recklessAttackUsed: true, onOwnTurn: true, strengthBasedAttack: true,
    forgoesAdvantage: true, preForfeitRollMode: AdvantageD20TestRoll,
  })
  // The fixture supplies a legal face of 3; the rule owner supplies its dice.
  pure val selectedHitDamage = match resolveBrutalStrike(NoHamstring,
    ChosenBrutalStrikeHit({ damageType: SlashingDamage,
      effectChoice: HamstringBlowChoice({ source: 1 }) })) {
    | HamstringBlowResolved(hit) =>
        if (3 <= hit.damage.dieSize) hit.damage.dice * 3 else 0
    | _ => 0
  }
  pure def hitsAfterShield(total: int): bool =
    total >= 10 + triggeredArmorDefenseArmorClassBonus

  type Battle = { phase: str, hp: int, slot: int, reaction: bool,
    brutal: str, rolled: bool, actionSpent: bool, rejected: int, total: int }
  var battle: Battle
  action init = battle' = { phase: "roll", hp: 200, slot: 0, reaction: true,
    brutal: "available", rolled: false, actionSpent: false, rejected: 0, total: 0 }
  action doInvalid = all { battle.phase == "roll", battle.rejected == 0,
    battle' = { ...battle, rejected: 1 } }
  action doRoll(total: int): bool = all {
    battle.phase == "roll", battle.rejected == 1, total.in(Set(14, 15)),
    selection == BrutalStrikeRollChosen,
    brutalStrikeRollModeAfterSelection(selection) == NormalD20TestRoll,
    battle' = { ...battle, phase: "shield", brutal: "pending", rolled: true, total: total } }
  action doShield = all { battle.phase == "shield",
    battle' = { ...battle, phase: if (hitsAfterShield(battle.total)) "damage" else "done",
      slot: 1, reaction: false,
      brutal: if (hitsAfterShield(battle.total)) "pending" else "spent",
      actionSpent: not(hitsAfterShield(battle.total)) } }
  action doDamage = all { battle.phase == "damage",
    battle' = { ...battle, phase: "done", hp: 200 - (3 + 3 + selectedHitDamage),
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
