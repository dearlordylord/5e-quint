// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.DAMAGE_ZERO_HP_PROTECTION
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-damage-zero-hit-point-protection
// -*- mode: Bluespec; -*-
module spellDamageZeroHitPointProtectionCore {
  import hitPointDamage.* from "./hit-point-damage"

  // The caller selects the active, unsuppressed spell occurrence and admits any
  // melee Knock Out choice. WardNotIntercepted delegates the entire disposition
  // and lifecycle to the caller, including any Relentless Endurance occurrence.
  type SpellDamageZeroHitPointProtectionResult =
    | WardNotIntercepted
    | WardIntercepted({
        vitals: CreatureVitals,
        wardConsumed: bool,
        reducedToZeroHitPoints: bool,
      })

  // SRD 5.2.1, spells.md, "Death Ward": the first would-drop
  // leaves the target at 1 Hit Point and ends the spell. The damage projection
  // has already applied Temporary Hit Points (playing-the-game.md).
  // Monster Death and Massive Damage depend on the drop this prevents.
  // A legal chosen Knock Out also prevents the drop (playing-the-game.md,
  // "Knocking Out a Creature"). This composition leaves the ward available.
  // Nondamage drops and instant death without damage are outside this core.
  pure def resolveSpellDamageZeroHitPointProtection(
    before: CreatureVitals,
    projectedDamage: DamageResult,
    activeUnsuppressedWard: bool,
    legalKnockOutChosen: bool
  ): SpellDamageZeroHitPointProtectionResult =
    if (activeUnsuppressedWard
      and not(legalKnockOutChosen)
      and not(before.dead)
      and before.hitPoints > 0
      and projectedDamage.vitals.hitPoints == 0) {
      WardIntercepted({
        vitals: {
          ...before,
          hitPoints: 1,
          temporaryHitPoints: projectedDamage.vitals.temporaryHitPoints,
        },
        wardConsumed: true,
        reducedToZeroHitPoints: false,
      })
    } else WardNotIntercepted
}
