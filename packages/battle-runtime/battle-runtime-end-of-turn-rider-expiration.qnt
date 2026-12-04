// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.weapon-mastery-vex
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.WEAPON_MASTERY_VEX
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS

module battleRuntimeEndOfTurnRiderExpiration {
  import battleRuntimeModel.* from "./battle-runtime-model"

  pure def endOfTurnRiderExpires(source: Actor, expiresAtRound: int, actor: Actor, round: int): bool =
    source == actor and expiresAtRound == round

  pure def activeEffectsWithoutExpiredEndOfTurnRiders(effects: Set[ActiveEffect], actor: Actor, round: int): Set[ActiveEffect] =
    effects.filter(effect => match effect {
      | ChillTouchHitPointRegainPrevented(data) => not(endOfTurnRiderExpires(data.source, data.expiresAtRound, actor, round))
      | StarryWispInvisibleBenefitDenied(data) => not(endOfTurnRiderExpires(data.source, data.expiresAtRound, actor, round))
      | ColorSprayBlinded(data) => not(endOfTurnRiderExpires(data.source, data.expiresAtRound, actor, round))
      | _ => true
    })
}
