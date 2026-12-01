// -*- mode: Bluespec; -*-

module battleRuntimeStudiedAttacksTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeArmorClass.* from "./battle-runtime-armor-class"
  import battleRuntimeAttackFacts.* from "./battle-runtime-attack-facts"
  import battleRuntimeTurnOrder.* from "./battle-runtime-turn-order"
  import battleRuntimeTurnAdvancement.* from "./battle-runtime-turn-advancement"
  import battleRuntimeWeaponAttacks.* from "./battle-runtime-weapon-attacks"
  import attackDamageComposition.* from "../shared-algebras/proofs/rule-core/attack-damage-composition"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"
  import unitFeatureStudiedAttacksCore.* from "../shared-algebras/proofs/rule-core/unit-feature-studied-attacks-core"

  // The ordinary modeled Fighter attack owns the Goblin target and spends
  // the Attack action or an Extra Attack slot. The grant set belongs to Fighter.
  type StudiedAttackWitness = {
    battle: BattleState,
    grants: Set[StudiedAttackGrant[Actor]],
  }

  pure val initialStudiedAttackWitness: StudiedAttackWitness = {
    battle: initialState,
    grants: Set(),
  }

  pure val noOtherRollModeSources: D20TestRollModeSources =
    { advantage: false, disadvantage: false }

  pure def studiedNaturalD20(mode: D20TestRollMode, firstD20: int, secondD20: int): int =
    match mode {
      | NormalD20TestRoll => firstD20
      | AdvantageD20TestRoll => if (secondD20 > firstD20) secondD20 else firstD20
      | DisadvantageD20TestRoll => if (secondD20 < firstD20) secondD20 else firstD20
    }

  pure def resolveStudiedWeaponAttack(
    witness: StudiedAttackWitness,
    firstD20: int,
    secondD20: int,
  ): StudiedAttackWitness = {
    val battle = witness.battle
    if (currentActor(battle) != Fighter or not(currentActorCanAttack(battle))) witness
    else {
      val mode = studiedAttackRollMode(witness.grants, Goblin, noOtherRollModeSources)
      val naturalD20 = studiedNaturalD20(mode, firstD20, secondD20)
      val attackTotal = naturalD20 + 5
      val hit = attackHits(attackTotal, naturalD20, combatantArmorClass(battle.goblin), fighterCriticalThreshold(battle))
      {
        battle: resolveAttack(battle, attackTotal, naturalD20, fighterWeaponAttackDamageRoll(1), true),
        grants: afterStudiedCreatureAttackRoll(
          witness.grants, Goblin, hit, endOfCasterNextTurnExpiresAtRound(battle, Fighter),
        ),
      }
    }
  }

  pure def endStudiedAttackWitnessTurn(witness: StudiedAttackWitness): StudiedAttackWitness = {
    val battle = witness.battle
    {
      battle: endTurn(battle),
      grants: if (currentActor(battle) == Fighter)
        expireStudiedAttackGrants(witness.grants, battle.initiative.round)
      else witness.grants,
    }
  }

  run test_miss_grants_advantage_on_next_roll_against_that_creature = {
    val start = { ...initialStudiedAttackWitness, battle: withFighterExtraAttack(initialState) }
    val missed = resolveStudiedWeaponAttack(start, 1, 1)
    val hit = resolveStudiedWeaponAttack(missed, 1, 17)
    val unstudied = resolveStudiedWeaponAttack(start, 1, 17)
    all {
      assert(studiedAttackRollMode(start.grants, Goblin, noOtherRollModeSources) == NormalD20TestRoll),
      assert(not(missed.battle.actionAvailable)),
      assert(missed.battle.goblin.hp == start.battle.goblin.hp),
      assert(studiedAttackRollMode(missed.grants, Goblin, noOtherRollModeSources) == AdvantageD20TestRoll),
      assert(unstudied.battle.goblin.hp == start.battle.goblin.hp),
      assert(hit.battle.goblin.hp < missed.battle.goblin.hp),
      assert(studiedAttackRollMode(hit.grants, Goblin, noOtherRollModeSources) == NormalD20TestRoll),
    }
  }

  run test_unused_grant_expires_at_end_of_fighters_next_turn = {
    val missed = resolveStudiedWeaponAttack(initialStudiedAttackWitness, 1, 1)
    val opposingTurn = endStudiedAttackWitnessTurn(missed)
    val nextTurn = endStudiedAttackWitnessTurn(opposingTurn)
    val expired = endStudiedAttackWitnessTurn(nextTurn)
    val followingTurn = endStudiedAttackWitnessTurn(expired)
    val rolledAfterExpiry = resolveStudiedWeaponAttack(followingTurn, 1, 17)
    all {
      assert(currentActor(opposingTurn.battle) == Goblin),
      assert(currentActor(nextTurn.battle) == Fighter),
      assert(nextTurn.battle.actionAvailable),
      assert(studiedAttackRollMode(nextTurn.grants, Goblin, noOtherRollModeSources) == AdvantageD20TestRoll),
      assert(studiedAttackRollMode(expired.grants, Goblin, noOtherRollModeSources) == NormalD20TestRoll),
      assert(not(rolledAfterExpiry.battle.actionAvailable)),
      assert(rolledAfterExpiry.battle.goblin.hp == nextTurn.battle.goblin.hp),
    }
  }

  run test_another_miss_refreshes_the_grant = {
    val firstMiss = resolveStudiedWeaponAttack(initialStudiedAttackWitness, 1, 1)
    val nextTurn = endStudiedAttackWitnessTurn(endStudiedAttackWitnessTurn(firstMiss))
    val missedAgain = resolveStudiedWeaponAttack(nextTurn, 1, 1)
    val ended = endStudiedAttackWitnessTurn(missedAgain)
    all {
      assert(ended.grants != nextTurn.grants),
      assert(studiedAttackRollMode(ended.grants, Goblin, noOtherRollModeSources) == AdvantageD20TestRoll),
    }
  }
}
