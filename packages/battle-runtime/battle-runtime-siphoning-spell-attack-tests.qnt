// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-siphoning-attack-repeat
module battleRuntimeSiphoningSpellAttackTests {
  import battleRuntimeSiphoningSpellAttack.* from "./battle-runtime-siphoning-spell-attack"

  pure val admittedRepeat = {
    occurrence: { caster: 1, slotLevel: 4 },
    actionActor: 1,
    activeActor: 1,
    witnessedTurn: 7,
    activeTurn: 7,
    concentrating: true,
    durationRemaining: true,
    magicActionAvailable: true,
    targetInReach: true,
  }

  run test_siphoning_repeat_requires_current_live_facts = all {
    assert(siphoningRepeatAdmitted(admittedRepeat)),
    assert(siphoningRepeatAdmitted({ ...admittedRepeat, witnessedTurn: 9, activeTurn: 9 })),
    assert(not(siphoningRepeatAdmitted({ ...admittedRepeat, activeTurn: 9 }))),
    assert(not(siphoningRepeatAdmitted({ ...admittedRepeat, actionActor: 2 }))),
    assert(not(siphoningRepeatAdmitted({ ...admittedRepeat, concentrating: false }))),
    assert(not(siphoningRepeatAdmitted({ ...admittedRepeat, durationRemaining: false }))),
    assert(not(siphoningRepeatAdmitted({ ...admittedRepeat, magicActionAvailable: false }))),
    assert(not(siphoningRepeatAdmitted({ ...admittedRepeat, targetInReach: false }))),
  }

  run test_siphoning_repeat_keeps_tier_and_heals_from_dealt_damage_only = all {
    assert(siphoningDamageDice(admittedRepeat.occurrence) == 4),
    assert(siphoningRepeatSettlement(true, 11, 6, 20) == { magicActions: 1, spellSlots: 0, casterHitPoints: 11 }),
    assert(siphoningRepeatSettlement(true, 5, 6, 20) == { magicActions: 1, spellSlots: 0, casterHitPoints: 8 }),
    assert(siphoningRepeatSettlement(true, 11, 19, 20) == { magicActions: 1, spellSlots: 0, casterHitPoints: 20 }),
    assert(siphoningRepeatSettlement(false, 0, 6, 20) == { magicActions: 1, spellSlots: 0, casterHitPoints: 6 }),
  }
}
