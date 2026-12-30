// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-illusory-image

module spellIllusoryImageExamples {
  import spellIllusoryImage.* from "./spell-illusory-image"

  pure val brief: Image =
    { name: "dragon", caster: "wizard", discernedBy: Set(), lasting: Concentration(concentrationRounds) }
  pure val lasting: Image = { ...brief, name: "wall", lasting: UntilDispelled }

  run test_the_slot_decides_how_long_it_lasts = all {
    assert(lastingFromSlot(3) == Concentration(100)),
    assert(4.to(9).forall(slotLevel => lastingFromSlot(slotLevel) == UntilDispelled)),
  }

  run test_the_caster_sees_the_spot_within_range = all {
    assert(canAppearAt(120, true)),
    assert(not(canAppearAt(121, true))),
    assert(not(canAppearAt(0, false))),
  }

  run test_both_the_image_and_its_new_spot_are_within_range = all {
    assert(canMove(120, 120)),
    assert(not(canMove(121, 0))),
    assert(not(canMove(0, 121))),
  }

  run test_a_new_concentration_ends_the_casters_own_only = all {
    assert(imagesAfterCast(Set(brief, lasting), "door", "wizard", 3) == Set(lasting, { ...brief, name: "door" })),
    assert(imagesAfterCast(Set(brief), "door", "sorcerer", 3) ==
      Set(brief, { ...brief, name: "door", caster: "sorcerer" })),
  }

  run test_an_image_that_needs_no_concentration_stands_beside_the_others = all {
    assert(imagesAfterCast(Set(brief), "wall", "wizard", 4) == Set(brief, lasting)),
    assert(imagesWithoutConcentration(Set(brief, lasting), "wizard") == Set(lasting)),
  }

  run test_a_check_that_meets_the_dc_reveals_it_to_that_creature_only = {
    val studied = imagesAfterStudy(Set(brief, lasting), "wall", "ogre", 13, 13)
    all {
      assert(studied == Set(brief, { ...lasting, discernedBy: Set("ogre") })),
      assert(imagesAfterStudy(Set(lasting), "wall", "ogre", 12, 13) == Set(lasting)),
      assert(studied.filter(image => isFooled(image, "ogre")) == Set(brief)),
      assert(studied.forall(image => isFooled(image, "goblin"))),
    }
  }

  run test_touch_reveals_it_and_the_caster_always_knew = all {
    assert(not(isFooled(brief, "wizard"))),
    assert(imagesAfterReveal(Set(brief), "dragon", Set("wizard", "ogre")) ==
      Set({ ...brief, discernedBy: Set("ogre") })),
    assert(imagesAfterReveal(Set({ ...brief, discernedBy: Set("ogre") }), "dragon", Set("goblin")) ==
      Set({ ...brief, discernedBy: Set("ogre", "goblin") })),
  }

  run test_dispelling_one_leaves_the_others =
    assert(imagesAfterDispel(Set(brief, lasting), "wall") == Set(brief))

  pure def afterRounds(rounds: int): Set[Image] =
    1.to(rounds).fold(Set(brief, lasting), (images, _round) => imagesAfterRound(images))

  run test_only_the_one_that_needs_concentration_ends_after_ten_minutes = all {
    assert(afterRounds(99) == Set({ ...brief, lasting: Concentration(1) }, lasting)),
    assert(afterRounds(100) == Set(lasting)),
  }
}
