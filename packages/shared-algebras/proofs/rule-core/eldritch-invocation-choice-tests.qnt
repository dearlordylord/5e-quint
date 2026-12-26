// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.eldritch-invocation-choice
module eldritch_invocation_choice_tests {
  import eldritch_invocation_choice.* from "./eldritch-invocation-choice"

  pure val once: InvocationOption = { minimumLevel: 1, requiredInvocations: Set(), repeatChoices: Set() }

  pure val eldritchBlast = 101
  pure val poisonSpray = 102

  // Prerequisites and Repeatable from classes.md:9034-9233. The Warlock knows two
  // cantrips that need an attack roll.
  pure val options: int -> InvocationOption = Map(
    1 -> once,
    2 -> once,
    3 -> once,
    4 -> { ...once, minimumLevel: 2 },
    5 -> once,
    6 -> { ...once, minimumLevel: 5, requiredInvocations: Set(2) },
    7 -> { ...once, minimumLevel: 2, repeatChoices: Set(eldritchBlast, poisonSpray) },
  )

  pure def plain(id: int): Invocation = { id: id, tie: NoTie }
  pure val armorOfShadows = plain(1)
  pure val pactOfTheBlade = plain(2)
  pure val pactOfTheChain = plain(3)
  pure val devilsSight = plain(4)
  pure val eldritchMind = plain(5)
  pure val thirstingBlade = plain(6)
  pure def repellingBlast(cantrip: int): Invocation = { id: 7, tie: TiedTo(cantrip) }

  pure val levelTwo = Set(armorOfShadows, pactOfTheBlade, devilsSight)
  pure val levelFive = Set(armorOfShadows, pactOfTheBlade, devilsSight, eldritchMind, thirstingBlade)

  run countsFollowTheTable_test = all {
    assert(invocationCount(1) == 1),
    assert(invocationCount(2) == 3),
    assert(invocationCount(3) == 3),
    assert(invocationCount(4) == 3),
    assert(invocationCount(5) == 5),
    assert(invocationCount(6) == 5),
    assert(invocationCount(7) == 6),
    assert(invocationCount(8) == 6),
    assert(invocationCount(9) == 7),
    assert(invocationCount(10) == 7),
    assert(invocationCount(11) == 7),
    assert(invocationCount(12) == 8),
    assert(invocationCount(13) == 8),
    assert(invocationCount(14) == 8),
    assert(invocationCount(15) == 9),
    assert(invocationCount(16) == 9),
    assert(invocationCount(17) == 9),
    assert(invocationCount(18) == 10),
    assert(invocationCount(19) == 10),
    assert(invocationCount(20) == 10),
  }

  run gainsInvocations_test = all {
    assert(gainInvocations(options, 1, Set(), [armorOfShadows], KeepInvocations) == InvocationsAccepted(Set(armorOfShadows))),
    assert(gainInvocations(options, 2, Set(armorOfShadows), [pactOfTheBlade, devilsSight], KeepInvocations) == InvocationsAccepted(levelTwo)),
  }

  run learnsAPrerequisiteWithItsDependent_test =
    assert(gainInvocations(options, 5, Set(armorOfShadows, pactOfTheChain, devilsSight), [pactOfTheBlade, thirstingBlade], KeepInvocations)
      == InvocationsAccepted(Set(armorOfShadows, pactOfTheChain, devilsSight, pactOfTheBlade, thirstingBlade)))

  run takesARepeatableInvocationForTwoCantrips_test =
    assert(gainInvocations(options, 2, Set(armorOfShadows), [repellingBlast(eldritchBlast), repellingBlast(poisonSpray)], KeepInvocations)
      == InvocationsAccepted(Set(armorOfShadows, repellingBlast(eldritchBlast), repellingBlast(poisonSpray))))

  run replacesOneInvocation_test = all {
    assert(gainInvocations(options, 3, levelTwo, [], ReplaceInvocation({ removed: armorOfShadows, added: eldritchMind }))
      == InvocationsAccepted(Set(pactOfTheBlade, devilsSight, eldritchMind))),
    assert(gainInvocations(options, 3, Set(armorOfShadows, repellingBlast(eldritchBlast), repellingBlast(poisonSpray)), [],
        ReplaceInvocation({ removed: repellingBlast(eldritchBlast), added: devilsSight }))
      == InvocationsAccepted(Set(armorOfShadows, devilsSight, repellingBlast(poisonSpray)))),
  }

  run rejectsReplacingAPrerequisite_test = all {
    assert(gainInvocations(options, 6, levelFive, [], ReplaceInvocation({ removed: pactOfTheBlade, added: pactOfTheChain })) == InvocationsRejected),
    assert(not(canReplaceInvocation(options, levelFive, pactOfTheBlade, pactOfTheChain))),
    // The dependent invocation itself can go.
    assert(gainInvocations(options, 6, levelFive, [], ReplaceInvocation({ removed: thirstingBlade, added: pactOfTheChain }))
      == InvocationsAccepted(Set(armorOfShadows, pactOfTheBlade, devilsSight, eldritchMind, pactOfTheChain))),
  }

  run rejectsReplacingAnInvocationThatIsNotHeld_test = all {
    assert(gainInvocations(options, 3, levelTwo, [], ReplaceInvocation({ removed: eldritchMind, added: pactOfTheChain })) == InvocationsRejected),
    assert(not(canReplaceInvocation(options, levelTwo, eldritchMind, pactOfTheChain))),
  }

  run rejectsAReplacementThatIsHeld_test =
    assert(gainInvocations(options, 3, levelTwo, [], ReplaceInvocation({ removed: armorOfShadows, added: armorOfShadows })) == InvocationsRejected)

  run rejectsTheSamePickTwice_test = all {
    assert(gainInvocations(options, 2, Set(armorOfShadows), [armorOfShadows, devilsSight], KeepInvocations) == InvocationsRejected),
    assert(gainInvocations(options, 2, Set(armorOfShadows), [repellingBlast(eldritchBlast), repellingBlast(eldritchBlast)], KeepInvocations) == InvocationsRejected),
  }

  run rejectsAnUnmetPrerequisite_test = all {
    // Devil's Sight needs level 2, Thirsting Blade level 5 and Pact of the Blade.
    assert(gainInvocations(options, 1, Set(), [devilsSight], KeepInvocations) == InvocationsRejected),
    assert(gainInvocations(options, 5, Set(armorOfShadows, pactOfTheChain, devilsSight), [eldritchMind, thirstingBlade], KeepInvocations) == InvocationsRejected),
  }

  run rejectsAReplacementWithAnUnmetPrerequisite_test = all {
    // Thirsting Blade needs level 5.
    assert(gainInvocations(options, 3, levelTwo, [], ReplaceInvocation({ removed: armorOfShadows, added: thirstingBlade })) == InvocationsRejected),
    // It also needs Pact of the Blade, which this Warlock lacks.
    assert(gainInvocations(options, 5, Set(armorOfShadows, pactOfTheChain, devilsSight, eldritchMind, repellingBlast(eldritchBlast)), [],
        ReplaceInvocation({ removed: armorOfShadows, added: thirstingBlade }))
      == InvocationsRejected),
  }

  run rejectsReplacingThePrerequisiteOfAGain_test =
    assert(gainInvocations(options, 5, levelTwo, [eldritchMind, thirstingBlade], ReplaceInvocation({ removed: pactOfTheBlade, added: pactOfTheChain }))
      == InvocationsRejected)

  run rejectsAnUnknownInvocation_test =
    assert(gainInvocations(options, 1, Set(), [plain(99)], KeepInvocations) == InvocationsRejected)

  run rejectsAWrongTie_test = all {
    assert(gainInvocations(options, 2, Set(armorOfShadows), [devilsSight, repellingBlast(103)], KeepInvocations) == InvocationsRejected),
    assert(gainInvocations(options, 2, Set(armorOfShadows), [devilsSight, plain(7)], KeepInvocations) == InvocationsRejected),
    assert(gainInvocations(options, 2, Set(armorOfShadows), [devilsSight, { id: 5, tie: TiedTo(eldritchBlast) }], KeepInvocations) == InvocationsRejected),
  }

  run rejectsWrongGainCount_test = all {
    assert(gainInvocations(options, 2, Set(armorOfShadows), [devilsSight], KeepInvocations) == InvocationsRejected),
    assert(gainInvocations(options, 3, levelTwo, [eldritchMind], KeepInvocations) == InvocationsRejected),
  }
}
