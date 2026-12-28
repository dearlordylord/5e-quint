// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-flaming-sphere-hazard-ram

module battleRuntimeFlamingSphereFacts {
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"

  // The numbers are in .references/srd-5.2.1/spells.md. A tick is a round of 6
  // seconds (playing-the-game.md:877).
  // :2524, "Concentration, up to 1 minute".
  pure val flamingSphereDurationTicks: int = 10
  // :2526, "a 5-foot-diameter sphere of fire".
  pure val flamingSphereDiameterFeet: int = 5
  // :2528, "up to 30 feet".
  pure val flamingSphereRamMaxMoveFeet: int = 30
  // :2519, "Level 2".
  pure val flamingSphereMinimumSlotLevel: int = 2
  // :2526, "2d6 Fire damage".
  pure val flamingSphereBaseDamageDice: int = 2
  pure val flamingSphereDamageDieSize: int = 6

  // :2532, "1d6 for each spell slot level above 2".
  pure def flamingSphereDamageDice(slotLevel: int): int =
    persistentAreaScaledDamageDice(
      slotLevel,
      flamingSphereMinimumSlotLevel,
      flamingSphereBaseDamageDice,
    )

  // :2526, "half as much damage", rounded down (playing-the-game.md:1174).
  pure def flamingSphereDamageAfterSave(rolledDamage: int, savingThrowSucceeded: bool): int =
    persistentAreaDamageAfterSave(rolledDamage, savingThrowSucceeded)
}
