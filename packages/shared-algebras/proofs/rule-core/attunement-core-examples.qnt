// -*- mode: Bluespec; -*-

module attunementCoreExamples {
  import attunementCore.* from "./attunement-core"

  pure val fighterClass = 1
  pure val wizardClass = 2

  pure val fighter: Character =
    { classes: Set(fighterClass), castsSpells: false, attuned: Set() }
  pure val wizard: Character =
    { classes: Set(wizardClass), castsSpells: true, attuned: Set() }

  // A Shield whose normal +2 anyone trained gets, and whose +1 needs Attunement.
  pure val shield: MagicItem = {
    magicItem: 1,
    copy: 1,
    requiresAttunement: true,
    prerequisite: NoPrerequisite,
    nonmagicalBenefit: 2,
    magicalBenefit: 1,
  }
  pure val shieldCopy: MagicItem = { ...shield, copy: 2 }
  pure val second: MagicItem = { ...shield, magicItem: 2 }
  pure val third: MagicItem = { ...shield, magicItem: 3 }
  pure val fourth: MagicItem = { ...shield, magicItem: 4 }
  pure val plusOneShield: MagicItem = { ...shield, requiresAttunement: false }
  pure val wizardItem: MagicItem =
    { ...shield, prerequisite: MemberOf(Set(wizardClass)) }
  pure val spellcasterItem: MagicItem = { ...shield, prerequisite: Spellcaster }

  pure def attunedTo(character: Character, items: Set[MagicItem]): Character =
    { ...character, attuned: items }

  run anUnattunedItemKeepsOnlyItsNonmagicalBenefit = all {
    assert(benefitInEffect(fighter, shield) == 2),
    assert(benefitInEffect(attunedTo(fighter, Set(shield)), shield) == 3),
    // The magical property belongs to the item, attuned or not.
    assert(shield.magicalBenefit == 1),
    // Attunement to one copy doesn't wake the other.
    assert(benefitInEffect(attunedTo(fighter, Set(shield)), shieldCopy) == 2),
    assert(benefitInEffect(fighter, plusOneShield) == 3),
  }

  run onlyACompletedShortRestAttunes = all {
    assert(afterAttuningRest(fighter, shield, Completed).attuned == Set(shield)),
    assert(afterAttuningRest(fighter, shield, Interrupted) == fighter),
    assert(afterAttuningRest(fighter, plusOneShield, Completed) == fighter),
  }

  run threeItemsAtMostAndOneCopyOfEach = {
    pure val two = attunedTo(fighter, Set(shield, second))
    pure val three = afterAttuningRest(two, third, Completed)
    all {
      assert(three.attuned.size() == 3),
      assert(afterAttuningRest(three, fourth, Completed) == three),
      assert(not(canAttune(two, shieldCopy))),
      assert(canAttune(afterEndingAttunement(two, shield), shieldCopy)),
    }
  }

  run prerequisitesDecideWhoCanAttune = all {
    assert(canAttune(wizard, wizardItem)),
    assert(canAttune(wizard, spellcasterItem)),
    assert(not(canAttune(fighter, wizardItem))),
    assert(not(canAttune(fighter, spellcasterItem))),
    assert(canAttune({ ...fighter, castsSpells: true }, spellcasterItem)),
  }

  run endingAttunementTakesOneItemAndDeathTakesAll = {
    pure val two = attunedTo(fighter, Set(shield, second))
    all {
      assert(afterEndingAttunement(two, shield).attuned == Set(second)),
      assert(benefitInEffect(afterEndingAttunement(two, shield), shield) == 2),
      assert(afterDeath(two).attuned == Set()),
      assert(benefitInEffect(afterDeath(two), second) == 2),
    }
  }
}
