// -*- mode: Bluespec; -*-

module weaponMasteryVexCoreExamples {
  import attackOutcomeTriggerCore.* from "./attack-outcome-trigger-core"
  import weaponMasteryVexCore.* from "./weapon-mastery-vex-core"
  import d20TestRollMode.* from "./d20-test-roll-mode"

  pure val shortswordHit: AttackOutcomeFacts = {
    madeWith: MadeWithWeapon({
      weapon: {
        category: MartialWeapon,
        usage: MeleeWeapon,
        properties: Set(FinesseProperty, LightProperty),
      },
      mastery: UsableWeaponMastery,
    }),
    attackRange: MeleeAttack,
    target: CreatureTarget,
    attackAbility: NamedAbilityAttack(StrengthAttack),
    turn: AttackersTurn,
    grantedBy: AttackActionGrant,
  }

  // equipment.md:112, Vex: after damage, Advantage on the next attack roll
  // against that creature only.
  run test_vex_mark_lasts_until_the_next_attack_roll_against_that_creature = {
    val mark = { source: 1, target: 2, expiresAtRound: 2 }
    val afterHit = vexMarksAfterWeaponDamage(Set(), shortswordHit, true, true, 4, mark)
    val afterOtherRoll = vexMarksAfterAcceptedCreatureAttackRoll(afterHit, 1, 3)
    val afterMatchingRoll = vexMarksAfterAcceptedCreatureAttackRoll(afterOtherRoll, 1, 2)
    all {
      assert(afterHit == Set(mark)),
      assert(vexGrantsAdvantage(afterHit, 1, 2)),
      assert(not(vexGrantsAdvantage(afterHit, 1, 3))),
      assert(d20TestRollModeFromSources({ advantage: false, disadvantage: false })
        == NormalD20TestRoll),
      assert(afterOtherRoll == Set(mark)),
      assert(vexGrantsAdvantage(afterOtherRoll, 1, 2)),
      assert(d20TestRollModeFromSources({ advantage: true, disadvantage: false })
        == AdvantageD20TestRoll),
      assert(afterMatchingRoll == Set()),
      assert(not(vexGrantsAdvantage(afterMatchingRoll, 1, 2))),
    }
  }
}
