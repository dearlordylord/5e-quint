// -*- mode: Bluespec; -*-

module battleRuntimeStudiedAttacksTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeArmorClass.* from "./battle-runtime-armor-class"
  import battleRuntimeAttackFacts.* from "./battle-runtime-attack-facts"
  import battleRuntimeTurnOrder.* from "./battle-runtime-turn-order"
  import battleRuntimeTurnAdvancement.* from "./battle-runtime-turn-advancement"
  import battleRuntimeWeaponAttacks.* from "./battle-runtime-weapon-attacks"
  import battleRuntimeWeaponAttackOrdering.* from "./battle-runtime-weapon-attack-ordering"
  import battleRuntimeHoleKinds.* from "./battle-runtime-hole-kinds"
  import attackActionAdditionalAttacks.* from "../shared-algebras/proofs/rule-core/attack-action-additional-attacks"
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

  type WitnessCreatureId = FirstCreature | SecondCreature | DistantCreature
  type WitnessAttackTarget =
    | WitnessCreatureTarget(WitnessCreatureId)
    | WitnessObjectTarget

  // One bearer, one Attack action, and table-supplied target distances and ACs.
  // The target choice carries the occurrence identity into the Attack Roll.
  type TargetChoiceWitness = {
    battle: BattleState,
    grants: Set[StudiedAttackGrant[WitnessCreatureId]],
  }

  type TargetRollProjection = {
    target: WitnessAttackTarget,
    mode: D20TestRollMode,
  }

  type TargetRollResult =
    | TargetRollRejected
    | TargetRollCommitted({
        witness: TargetChoiceWitness,
        target: WitnessAttackTarget,
        holes: Set[BattleHoleFamilyKind],
      })

  pure val targetFacts = Map(
    WitnessCreatureTarget(FirstCreature) -> { distanceFeet: 5, armorClass: 15 },
    WitnessCreatureTarget(SecondCreature) -> { distanceFeet: 5, armorClass: 13 },
    WitnessCreatureTarget(DistantCreature) -> { distanceFeet: 10, armorClass: 15 },
    WitnessObjectTarget -> { distanceFeet: 5, armorClass: 15 },
  )

  pure val targetChoiceStart: TargetChoiceWitness = {
    battle: withFighterExtraAttackAdditionalAttacks(initialState, TwoAdditionalAttacks),
    grants: Set(),
  }

  pure def studiedTargetChoices(witness: TargetChoiceWitness): Set[WitnessAttackTarget] =
    if (currentActor(witness.battle) == Fighter and currentActorCanAttack(witness.battle))
      targetFacts.keys().filter(target => legalAttackTargetFact(
        MeleeAttack,
        resolveAttackRangeFacts(MeleeAttack, {
          capability: MeleeReachRangeCapability({ reachFeet: 5 }),
          distanceFeet: targetFacts.get(target).distanceFeet,
        }),
      ))
    else Set()

  pure def projectTargetRoll(
    witness: TargetChoiceWitness,
    target: WitnessAttackTarget,
  ): TargetRollProjection = {
    target: target,
    mode: match target {
      | WitnessCreatureTarget(creature) =>
          studiedAttackRollMode(witness.grants, creature, noOtherRollModeSources)
      | WitnessObjectTarget => NormalD20TestRoll
    },
  }

  pure def commitTargetRoll(
    witness: TargetChoiceWitness,
    target: WitnessAttackTarget,
    firstD20: int,
    secondD20: int,
  ): TargetRollResult =
    if (not(studiedTargetChoices(witness).contains(target)) or
        not(1.to(20).contains(firstD20)) or not(1.to(20).contains(secondD20)))
      TargetRollRejected
    else {
      val roll = projectTargetRoll(witness, target)
      val naturalD20 = studiedNaturalD20(roll.mode, firstD20, secondD20)
      val hit = attackHits(
        naturalD20 + 5, naturalD20, targetFacts.get(roll.target).armorClass,
        fighterCriticalThreshold(witness.battle),
      )
      val grants = match roll.target {
        | WitnessCreatureTarget(creature) => afterStudiedCreatureAttackRoll(
            witness.grants, creature, hit, endOfCasterNextTurnExpiresAtRound(witness.battle, Fighter),
          )
        | WitnessObjectTarget => witness.grants
      }
      TargetRollCommitted({
        witness: { battle: spendFighterAttackActionOrExtraAttackSlot(witness.battle), grants: grants },
        target: roll.target,
        holes: weaponAttackHoleFrontier(weaponAttackAfterAttackRollStage(hit)),
      })
    }

  run test_other_target_roll_preserves_grant = {
    val first = WitnessCreatureTarget(FirstCreature)
    val second = WitnessCreatureTarget(SecondCreature)
    val expiresAt = endOfCasterNextTurnExpiresAtRound(targetChoiceStart.battle, Fighter)
    val firstGrant = { target: FirstCreature, expiresAtTurn: expiresAt }
    val secondGrant = { target: SecondCreature, expiresAtTurn: expiresAt }
    match commitTargetRoll(targetChoiceStart, first, 1, 1) {
      | TargetRollRejected => false
      | TargetRollCommitted(missedFirst) => all {
          assert(studiedTargetChoices(targetChoiceStart) == Set(first, second, WitnessObjectTarget)),
          assert(commitTargetRoll(targetChoiceStart, WitnessCreatureTarget(DistantCreature), 1, 17) == TargetRollRejected),
          assert(missedFirst.target == first and missedFirst.holes == Set()),
          assert(not(missedFirst.witness.battle.actionAvailable)),
          assert(missedFirst.witness.battle.fighter.extraAttackSlotsRemaining == TwoAdditionalAttacks),
          assert(missedFirst.witness.grants == Set(firstGrant)),
          assert(projectTargetRoll(missedFirst.witness, second).mode == NormalD20TestRoll),
          match commitTargetRoll(missedFirst.witness, second, 1, 17) {
            | TargetRollRejected => false
            | TargetRollCommitted(missedSecond) => all {
                assert(missedSecond.target == second and missedSecond.holes == Set()),
                assert(missedSecond.witness.battle.fighter.extraAttackSlotsRemaining == OneAdditionalAttack),
                assert(missedSecond.witness.grants == Set(firstGrant, secondGrant)),
                assert(projectTargetRoll(missedSecond.witness, first).mode == AdvantageD20TestRoll),
                assert(not(missedSecond.witness.battle.actionAvailable)),
                match commitTargetRoll(missedSecond.witness, first, 1, 17) {
                  | TargetRollRejected => false
                  | TargetRollCommitted(hitFirst) => all {
                      assert(hitFirst.target == first and hitFirst.holes == Set(RolledDiceHoleKind)),
                      assert(hitFirst.witness.grants == Set(secondGrant)),
                      assert(hitFirst.witness.battle.fighter.extraAttackSlotsRemaining == NoAdditionalAttacks),
                      assert(studiedTargetChoices(hitFirst.witness) == Set()),
                      assert(commitTargetRoll(hitFirst.witness, second, 1, 17) == TargetRollRejected),
                    }
                },
              }
          },
        }
    }
  }

  run test_object_miss_does_not_trigger_or_consume_studied_attacks = {
    val first = WitnessCreatureTarget(FirstCreature)
    match commitTargetRoll(targetChoiceStart, first, 1, 1) {
      | TargetRollRejected => false
      | TargetRollCommitted(missedFirst) =>
          match commitTargetRoll(missedFirst.witness, WitnessObjectTarget, 1, 17) {
            | TargetRollRejected => false
            | TargetRollCommitted(missedObject) => all {
                assert(projectTargetRoll(missedFirst.witness, WitnessObjectTarget).mode == NormalD20TestRoll),
                assert(missedObject.target == WitnessObjectTarget and missedObject.holes == Set()),
                assert(missedObject.witness.battle.fighter.extraAttackSlotsRemaining == OneAdditionalAttack),
                assert(missedObject.witness.grants == missedFirst.witness.grants),
                assert(projectTargetRoll(missedObject.witness, first).mode == AdvantageD20TestRoll),
              }
          }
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
