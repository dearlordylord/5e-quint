// -*- mode: Bluespec; -*-
module spellDamageZeroHitPointProtectionMbt {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import spellDamageZeroHitPointProtectionCore.* from "../shared-algebras/proofs/rule-core/spell-damage-zero-hit-point-protection-core"

  var qIndex: int
  var qHp: int
  var qTempHp: int
  var qWardConsumed: bool
  var qReducedToZero: bool

  pure val before: CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: 3,
    hitPointMaximum: 20,
    temporaryHitPoints: 2,
    dead: false,
    unconscious: false,
  }

  action init = all {
    qIndex' = 0,
    qHp' = before.hitPoints,
    qTempHp' = before.temporaryHitPoints,
    qWardConsumed' = false,
    qReducedToZero' = false,
  }

  action observeDamage(index: int, damage: int, knockOut: bool): bool = {
    val projected = applyResolvedDamageToPositiveHitPoints(before, damage)
    val protection = resolveSpellDamageZeroHitPointProtection(before, projected, true, knockOut)
    val observation = match protection {
      | WardIntercepted(result) => {
          hp: result.vitals.hitPoints,
          tempHp: result.vitals.temporaryHitPoints,
          wardConsumed: result.wardConsumed,
          reducedToZero: result.reducedToZeroHitPoints,
        }
      | WardNotIntercepted => {
          hp: if (knockOut) 1 else projected.vitals.hitPoints,
          tempHp: projected.vitals.temporaryHitPoints,
          wardConsumed: false,
          reducedToZero: not(knockOut) and projected.vitals.hitPoints == 0,
        }
    }
    all {
      qIndex == 0,
      qIndex' = index,
      qHp' = observation.hp,
      qTempHp' = observation.tempHp,
      qWardConsumed' = observation.wardConsumed,
      qReducedToZero' = observation.reducedToZero,
    }
  }
  action doAbsorbedDamage = observeDamage(1, 2, false)
  action doNonlethalDamage = observeDamage(2, 4, false)
  action doExactZero = observeDamage(3, 5, false)
  action doMassiveDamage = observeDamage(4, 25, false)
  action doKnockOut = observeDamage(5, 5, true)

  action replayAbsorbedDamage = any { doAbsorbedDamage }
  action replayNonlethalDamage = any { doNonlethalDamage }
  action replayExactZero = any { doExactZero }
  action replayMassiveDamage = any { doMassiveDamage }
  action replayKnockOut = any { doKnockOut }

  action step = any {
    doAbsorbedDamage,
    doNonlethalDamage,
    doExactZero,
    doMassiveDamage,
    doKnockOut,
  }
}
