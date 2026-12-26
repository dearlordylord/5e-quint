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

  run countsFollowTheTable_test =
    assert([1, 2, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 17, 18, 20]
      .foldl([], (counts, level) => counts.append(invocationCount(level)))
      == [1, 3, 3, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10])

  run gainsInvocations_test = all {
    assert(gainInvocations(options, 1, Set(), [armorOfShadows], KeepInvocations) == InvocationsAccepted(Set(armorOfShadows))),
    assert(gainInvocations(options, 2, Set(armorOfShadows), [pactOfTheBlade, devilsSight], KeepInvocations) == InvocationsAccepted(levelTwo)),
  }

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
