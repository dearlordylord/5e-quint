// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-moonbeam-movable-zone

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE
module battleRuntimeMoonbeamFacts {
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"

  // The numbers are in .references/srd-5.2.1/spells.md. A tick is a round of 6
  // seconds (playing-the-game.md:877).
  // :3973, "Concentration, up to 1 minute".
  pure val moonbeamDurationTicks: int = 10
  // :3974, "a 5-foot-radius, 40-foot-high Cylinder", "up to 60 feet".
  pure val moonbeamRadiusFeet: int = 5
  pure val moonbeamHeightFeet: int = 40
  pure val moonbeamRepositionMaxMoveFeet: int = 60
  // :3968, "Level 2".
  pure val moonbeamMinimumSlotLevel: int = 2
  // :3976, "2d10 Radiant damage".
  pure val moonbeamBaseDamageDice: int = 2
  pure val moonbeamDamageDieSize: int = 10

  // :3978, "1d10 for each spell slot level above 2".
  pure def moonbeamDamageDice(slotLevel: int): int =
    persistentAreaScaledDamageDice(
      slotLevel,
      moonbeamMinimumSlotLevel,
      moonbeamBaseDamageDice,
    )

  // :3976, "half as much damage", rounded down (playing-the-game.md:1174).
  pure def moonbeamDamageAfterSave(rolledDamage: int, savingThrowSucceeded: bool): int =
    persistentAreaDamageAfterSave(rolledDamage, savingThrowSucceeded)
}
