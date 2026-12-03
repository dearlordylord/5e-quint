// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.weapon-mastery-vex
module battleRuntimeWeaponMasteryVexTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeTurnOrder.* from "./battle-runtime-turn-order"
  import battleRuntimeEndOfTurnRiderExpiration.* from "./battle-runtime-end-of-turn-rider-expiration"
  import attackOutcomeTriggerCore as AttackTrigger from "../shared-algebras/proofs/rule-core/attack-outcome-trigger-core"
  import weaponMasteryVexCore.* from "../shared-algebras/proofs/rule-core/weapon-mastery-vex-core"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"

  pure val masteredWeaponAttack: AttackTrigger::AttackOutcomeFacts = {
    madeWith: AttackTrigger::MadeWithWeapon({
      weapon: { category: AttackTrigger::MartialWeapon, usage: AttackTrigger::MeleeWeapon, properties: Set(AttackTrigger::FinesseProperty) },
      mastery: AttackTrigger::UsableWeaponMastery,
    }),
    attackRange: AttackTrigger::MeleeAttack,
    target: AttackTrigger::CreatureTarget,
    attackAbility: AttackTrigger::NamedAbilityAttack(AttackTrigger::DexterityAttack),
    turn: AttackTrigger::AttackersTurn,
    grantedBy: AttackTrigger::AttackActionGrant,
  }

  run test_vex_earns_only_from_positive_mastered_weapon_damage_to_a_creature = {
    val mark = { source: Fighter, target: Goblin, expiresAtRound: 2 }
    val unmastered = {
      ...masteredWeaponAttack,
      madeWith: AttackTrigger::MadeWithWeapon({
        weapon: { category: AttackTrigger::MartialWeapon, usage: AttackTrigger::MeleeWeapon, properties: Set(AttackTrigger::FinesseProperty) },
        mastery: AttackTrigger::NoWeaponMastery,
      }),
    }
    all {
      assert(vexMarksAfterWeaponDamage(Set(), masteredWeaponAttack, true, true, 4, mark) == Set(mark)),
      assert(vexMarksAfterWeaponDamage(Set(), masteredWeaponAttack, true, true, 0, mark) == Set()),
      assert(vexMarksAfterWeaponDamage(Set(), masteredWeaponAttack, false, true, 4, mark) == Set()),
      assert(vexMarksAfterWeaponDamage(Set(), masteredWeaponAttack, true, false, 4, mark) == Set()),
      assert(vexMarksAfterWeaponDamage(Set(), unmastered, true, true, 4, mark) == Set()),
      assert(vexMarksAfterWeaponDamage(Set(), { ...masteredWeaponAttack, target: AttackTrigger::ObjectTarget }, true, true, 4, mark) == Set()),
      assert(vexMarksAfterWeaponDamage(Set(), { ...masteredWeaponAttack, madeWith: AttackTrigger::MadeWithUnarmedStrike }, true, true, 4, mark) == Set()),
    }
  }

  run test_vex_matches_attacker_and_target_and_consumes_even_when_advantage_cancels = {
    val matching = { source: 1, target: 2, expiresAtRound: 2 }
    val otherTarget = { ...matching, target: 3 }
    val otherAttacker = { ...matching, source: 4 }
    val marks = Set(matching, otherTarget, otherAttacker)
    val advantage = vexGrantsAdvantage(marks, 1, 2)
    // Accepted spell Attack Roll against creature 2, before its hit/miss outcome.
    val afterSpellRoll = vexMarksAfterAcceptedCreatureAttackRoll(marks, 1, 2)
    all {
      assert(advantage),
      assert(d20TestRollModeFromSources({ advantage: advantage, disadvantage: false }) == AdvantageD20TestRoll),
      assert(d20TestRollModeFromSources({ advantage: advantage, disadvantage: true }) == NormalD20TestRoll),
      assert(not(vexGrantsAdvantage(marks, 4, 3))),
      assert(afterSpellRoll == Set(otherTarget, otherAttacker)),
      assert(not(vexGrantsAdvantage(afterSpellRoll, 1, 2))),
    }
  }

  run test_vex_matching_weapon_roll_consumes_before_damage_can_grant_again = {
    val mark = { source: Fighter, target: Goblin, expiresAtRound: 2 }
    val newMark = { ...mark, expiresAtRound: 3 }
    val afterRoll = vexMarksAfterAcceptedCreatureAttackRoll(Set(mark), Fighter, Goblin)
    all {
      assert(afterRoll == Set()),
      assert(vexMarksAfterWeaponDamage(afterRoll, masteredWeaponAttack, true, true, 0, newMark) == Set()),
      assert(vexMarksAfterWeaponDamage(afterRoll, masteredWeaponAttack, true, true, 3, newMark) == Set(newMark)),
    }
  }

  run test_vex_off_turn_deadline_distinguishes_waiting_from_already_acted = {
    val afterFighterTurn = { ...initialState, initiative: nextInitiative(initialState.initiative) }
    val fighterNextTurn = nextInitiative(afterFighterTurn.initiative)
    val offTurnAttack = { ...masteredWeaponAttack, turn: AttackTrigger::AnotherTurn, grantedBy: AttackTrigger::OpportunityAttackGrant }
    val waitingMark = {
      source: Goblin,
      target: Fighter,
      expiresAtRound: endOfCasterNextTurnExpiresAtRound(initialState, Goblin),
    }
    val actedMark = {
      source: Fighter,
      target: Goblin,
      expiresAtRound: endOfCasterNextTurnExpiresAtRound(afterFighterTurn, Fighter),
    }
    val waiting = vexMarksAfterWeaponDamage(Set(), offTurnAttack, true, true, 3, waitingMark)
    val acted = vexMarksAfterWeaponDamage(Set(), offTurnAttack, true, true, 3, actedMark)
    val afterGoblinTurn = waiting.union(acted).filter(mark =>
      not(endOfTurnRiderExpires(mark.source, mark.expiresAtRound, Goblin, afterFighterTurn.initiative.round))
    )
    val afterFighterNextTurn = afterGoblinTurn.filter(mark =>
      not(endOfTurnRiderExpires(mark.source, mark.expiresAtRound, Fighter, fighterNextTurn.round))
    )
    all {
      assert(afterGoblinTurn == acted),
      assert(afterFighterNextTurn == Set()),
      assert(waiting.size() == 1),
      assert(acted.size() == 1),
      assert(waiting.forall(mark => endOfTurnRiderExpires(mark.source, mark.expiresAtRound, Goblin, afterFighterTurn.initiative.round))),
      assert(not(acted.exists(mark => endOfTurnRiderExpires(mark.source, mark.expiresAtRound, Goblin, afterFighterTurn.initiative.round)))),
      assert(not(acted.exists(mark => endOfTurnRiderExpires(mark.source, mark.expiresAtRound, Fighter, initialState.initiative.round)))),
      assert(acted.forall(mark => endOfTurnRiderExpires(mark.source, mark.expiresAtRound, Fighter, fighterNextTurn.round))),
    }
  }
}
