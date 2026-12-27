// -*- mode: Bluespec; -*-

module hitPointDamageExamples {
  import hitPointDamage.* from "./hit-point-damage"

  // playing-the-game.md:1263: a creature that already has Temporary Hit Points
  // keeps them or takes the new ones; they don't add up.
  run test_temporary_hit_points_are_kept_or_replaced = all {
    assert(chooseTemporaryHitPointPool(8, 6, false) == 8),
    assert(chooseTemporaryHitPointPool(8, 6, true) == 6),
  }
}
