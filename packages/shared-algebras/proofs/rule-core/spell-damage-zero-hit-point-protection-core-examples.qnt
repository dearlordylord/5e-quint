// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-damage-zero-hit-point-protection
// -*- mode: Bluespec; -*-
module spellDamageZeroHitPointProtectionCoreExamples {
  import hitPointDamage.* from "./hit-point-damage"
  import spellDamageZeroHitPointProtectionCore.* from "./spell-damage-zero-hit-point-protection-core"

  pure val player: CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: 5,
    hitPointMaximum: 12,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  run test_ward_intercepts_first_drop_after_temporary_hit_points = {
    val before = { ...player, temporaryHitPoints: 2 }
    val belowThreshold = applyResolvedDamageToPositiveHitPoints(before, 6)
    val atThreshold = applyResolvedDamageToPositiveHitPoints(before, 7)
    val firstHit = resolveSpellDamageZeroHitPointProtection(before, atThreshold, true, false)
    all {
      assert(resolveSpellDamageZeroHitPointProtection(before, belowThreshold, true, false)
        == WardNotIntercepted),
      assert(firstHit == WardIntercepted({
        vitals: { ...player, hitPoints: 1 },
        wardConsumed: true,
        reducedToZeroHitPoints: false,
      })),
      match firstHit {
        | WardNotIntercepted => false
        | WardIntercepted(protected) => {
            val nextHit = applyResolvedDamageToPositiveHitPoints(protected.vitals, 1)
            all {
              assert(nextHit.vitals.hitPoints == 0),
              assert(nextHit.vitals.unconscious),
              assert(resolveSpellDamageZeroHitPointProtection(
                protected.vitals, nextHit, not(protected.wardConsumed), false
              ) == WardNotIntercepted),
            }
          }
      },
    }
  }

  run test_ward_intercepts_massive_damage_and_monster_death = {
    val monster = { ...player, kind: MonsterCreature }
    val massiveDamage = applyResolvedDamageToPositiveHitPoints(player, 17)
    val monsterDamage = applyResolvedDamageToPositiveHitPoints(monster, 5)
    all {
      assert(massiveDamage.vitals.dead),
      assert(monsterDamage.vitals.dead),
      assert(resolveSpellDamageZeroHitPointProtection(player, massiveDamage, true, false)
        == WardIntercepted({
          vitals: { ...player, hitPoints: 1 },
          wardConsumed: true,
          reducedToZeroHitPoints: false,
        })),
      assert(resolveSpellDamageZeroHitPointProtection(monster, monsterDamage, true, false)
        == WardIntercepted({
          vitals: { ...monster, hitPoints: 1 },
          wardConsumed: true,
          reducedToZeroHitPoints: false,
        })),
    }
  }

  run test_ward_passes_through_knock_out_already_zero_and_dead = {
    val lethalDamage = applyResolvedDamageToPositiveHitPoints(player, 5)
    val alreadyZero = { ...player, hitPoints: 0, unconscious: true }
    val atZeroDamage = {
      vitals: alreadyZero,
      damageToHitPoints: 1,
      remainingDamageAtZero: 1,
    }
    val dead = { ...alreadyZero, dead: true }
    val damageToDead = applyResolvedDamageToPositiveHitPoints(dead, 5)
    all {
      assert(resolveSpellDamageZeroHitPointProtection(player, lethalDamage, true, true)
        == WardNotIntercepted),
      assert(resolveSpellDamageZeroHitPointProtection(alreadyZero, atZeroDamage, true, false)
        == WardNotIntercepted),
      assert(resolveSpellDamageZeroHitPointProtection(dead, damageToDead, true, false)
        == WardNotIntercepted),
    }
  }

  // The threshold is expressed in incoming damage so this checks both the
  // ward decision and its composition with the existing damage projection.
  run test_ward_damage_protection_law_in_bounded_domain = assert(
    Set(PlayerCharacter, MonsterCreature).forall(kind =>
      1.to(4).forall(hitPoints =>
        0.to(3).forall(temporaryHitPoints =>
          0.to(11).forall(resolvedDamage =>
            Set(false, true).forall(unconscious =>
              Set(false, true).forall(activeUnsuppressedWard =>
                Set(false, true).forall(legalKnockOutChosen => {
                  val before = {
                    kind: kind,
                    hitPoints: hitPoints,
                    hitPointMaximum: 4,
                    temporaryHitPoints: temporaryHitPoints,
                    dead: false,
                    unconscious: unconscious,
                  }
                  val projection = applyResolvedDamageToPositiveHitPoints(before, resolvedDamage)
                  val wouldDrop = resolvedDamage >= hitPoints + temporaryHitPoints
                  val result = resolveSpellDamageZeroHitPointProtection(
                    before, projection, activeUnsuppressedWard, legalKnockOutChosen
                  )
                  if (activeUnsuppressedWard and wouldDrop and not(legalKnockOutChosen))
                    result == WardIntercepted({
                      vitals: { ...before, hitPoints: 1, temporaryHitPoints: 0 },
                      wardConsumed: true,
                      reducedToZeroHitPoints: false,
                    })
                  else result == WardNotIntercepted
                })
              )
            )
          )
        )
      )
    )
  )

  // spells.md:1667, Death Ward; playing-the-game.md:1255 (Temporary Hit Points
  // first), 1221 (Massive Damage), 1203 (Knocking Out a Creature).
  pure val threeHitPoints: CreatureVitals = { kind: PlayerCharacter, hitPoints: 3, hitPointMaximum: 20, temporaryHitPoints: 2, dead: false, unconscious: false }

  run test_ward_waits_while_temporary_hit_points_absorb_all = {
    val projected = applyResolvedDamageToPositiveHitPoints(threeHitPoints, 2)
    all {
      assert(projected == {
        vitals: { kind: PlayerCharacter, hitPoints: 3, hitPointMaximum: 20, temporaryHitPoints: 0, dead: false, unconscious: false },
        damageToHitPoints: 0,
        remainingDamageAtZero: 0,
      }),
      assert(resolveSpellDamageZeroHitPointProtection(threeHitPoints, projected, true, false)
        == WardNotIntercepted),
    }
  }

  run test_ward_waits_for_damage_that_leaves_a_hit_point = {
    val projected = applyResolvedDamageToPositiveHitPoints(threeHitPoints, 4)
    all {
      assert(projected == {
        vitals: { kind: PlayerCharacter, hitPoints: 1, hitPointMaximum: 20, temporaryHitPoints: 0, dead: false, unconscious: false },
        damageToHitPoints: 2,
        remainingDamageAtZero: 0,
      }),
      assert(resolveSpellDamageZeroHitPointProtection(threeHitPoints, projected, true, false)
        == WardNotIntercepted),
    }
  }

  run test_ward_keeps_one_hit_point_at_exactly_zero = {
    val projected = applyResolvedDamageToPositiveHitPoints(threeHitPoints, 5)
    all {
      assert(projected == {
        vitals: { kind: PlayerCharacter, hitPoints: 0, hitPointMaximum: 20, temporaryHitPoints: 0, dead: false, unconscious: true },
        damageToHitPoints: 3,
        remainingDamageAtZero: 0,
      }),
      assert(resolveSpellDamageZeroHitPointProtection(threeHitPoints, projected, true, false)
        == WardIntercepted({
          vitals: { kind: PlayerCharacter, hitPoints: 1, hitPointMaximum: 20, temporaryHitPoints: 0, dead: false, unconscious: false },
          wardConsumed: true,
          reducedToZeroHitPoints: false,
        })),
    }
  }

  run test_ward_keeps_one_hit_point_against_massive_damage = {
    val projected = applyResolvedDamageToPositiveHitPoints(threeHitPoints, 25)
    all {
      assert(projected == {
        vitals: { kind: PlayerCharacter, hitPoints: 0, hitPointMaximum: 20, temporaryHitPoints: 0, dead: true, unconscious: false },
        damageToHitPoints: 23,
        remainingDamageAtZero: 20,
      }),
      assert(resolveSpellDamageZeroHitPointProtection(threeHitPoints, projected, true, false)
        == WardIntercepted({
          vitals: { kind: PlayerCharacter, hitPoints: 1, hitPointMaximum: 20, temporaryHitPoints: 0, dead: false, unconscious: false },
          wardConsumed: true,
          reducedToZeroHitPoints: false,
        })),
    }
  }

  run test_ward_stays_when_the_attacker_knocks_out = {
    val projected = applyResolvedDamageToPositiveHitPoints(threeHitPoints, 5)
    all {
      assert(projected == {
        vitals: { kind: PlayerCharacter, hitPoints: 0, hitPointMaximum: 20, temporaryHitPoints: 0, dead: false, unconscious: true },
        damageToHitPoints: 3,
        remainingDamageAtZero: 0,
      }),
      assert(resolveSpellDamageZeroHitPointProtection(threeHitPoints, projected, true, true)
        == WardNotIntercepted),
    }
  }
}
