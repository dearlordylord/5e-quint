// Deterministic selected Vex Shortsword projection. equipment.md:112.
module battleRuntimeWeaponMasteryVexSelectedIdentity {
  import attackOutcomeTriggerCore as AttackTrigger from "../shared-algebras/proofs/rule-core/attack-outcome-trigger-core"
  import weaponMasteryVexCore.* from "../shared-algebras/proofs/rule-core/weapon-mastery-vex-core"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"

  pure val shortswordHit: AttackTrigger::AttackOutcomeFacts = {
    madeWith: AttackTrigger::MadeWithWeapon({
      weapon: {
        category: AttackTrigger::MartialWeapon,
        usage: AttackTrigger::MeleeWeapon,
        properties: Set(AttackTrigger::FinesseProperty, AttackTrigger::LightProperty),
      },
      mastery: AttackTrigger::UsableWeaponMastery,
    }),
    attackRange: AttackTrigger::MeleeAttack,
    target: AttackTrigger::CreatureTarget,
    attackAbility: AttackTrigger::NamedAbilityAttack(AttackTrigger::StrengthAttack),
    turn: AttackTrigger::AttackersTurn,
    grantedBy: AttackTrigger::AttackActionGrant,
  }

  type VexProjection = {
    damageDealt: int,
    markedAfterHit: bool,
    otherTargetAdvantage: bool,
    markedAfterOtherRoll: bool,
    markedTargetAdvantage: bool,
    markedAfterMatchingMiss: bool,
  }

  var projection: VexProjection

  action init = projection' = {
    damageDealt: 0,
    markedAfterHit: false,
    otherTargetAdvantage: false,
    markedAfterOtherRoll: false,
    markedTargetAdvantage: false,
    markedAfterMatchingMiss: false,
  }

  action doResolveVexMasteryAgainstMarkedCreature = {
    val attacker = 1
    val markedCreature = 2
    val otherCreature = 3
    val damage = 4
    val mark = { source: attacker, target: markedCreature, expiresAtRound: 2 }
    val afterHit = vexMarksAfterWeaponDamage(Set(), shortswordHit, true, true, damage, mark)
    val otherMode = d20TestRollModeFromSources({
      advantage: vexGrantsAdvantage(afterHit, attacker, otherCreature),
      disadvantage: false,
    })
    val afterOtherRoll = vexMarksAfterAcceptedCreatureAttackRoll(afterHit, attacker, otherCreature)
    val markedMode = d20TestRollModeFromSources({
      advantage: vexGrantsAdvantage(afterOtherRoll, attacker, markedCreature),
      disadvantage: false,
    })
    val afterMatchingMiss = vexMarksAfterAcceptedCreatureAttackRoll(afterOtherRoll, attacker, markedCreature)
    projection' = {
      damageDealt: damage,
      markedAfterHit: vexGrantsAdvantage(afterHit, attacker, markedCreature),
      otherTargetAdvantage: otherMode == AdvantageD20TestRoll,
      markedAfterOtherRoll: vexGrantsAdvantage(afterOtherRoll, attacker, markedCreature),
      markedTargetAdvantage: markedMode == AdvantageD20TestRoll,
      markedAfterMatchingMiss: vexGrantsAdvantage(afterMatchingMiss, attacker, markedCreature),
    }
  }

  action step = any {
    doResolveVexMasteryAgainstMarkedCreature,
  }
}
