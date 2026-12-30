// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.ILLUSORY_IMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-illusory-image

module spellIllusoryImage {
  // SRD 5.2.1 spells.md, Major Image. An image is an illusion that every creature
  // perceives, and each creature discerns it on its own. The table says where the
  // image is and what it shows. `name` tells the images apart.
  type Lasting =
    | Concentration(int)
    | UntilDispelled

  type Image = { name: str, caster: str, discernedBy: Set[str], lasting: Lasting }

  // "Range: 120 feet", also for each later move.
  pure val rangeFeet = 120

  // "Concentration, up to 10 minutes".
  pure val concentrationRounds = 100

  // "The spell lasts until dispelled, without requiring Concentration, if cast
  // with a level 4+ spell slot."
  pure def lastingFromSlot(slotLevel: int): Lasting =
    if (slotLevel >= 4) UntilDispelled else Concentration(concentrationRounds)

  // "The image appears at a spot that you can see within range".
  pure def canAppearAt(distanceFeet: int, casterSeesSpot: bool): bool =
    casterSeesSpot and distanceFeet <= rangeFeet

  // "If you are within range of the illusion, you can take a Magic action to cause
  // the image to move to any other spot within range."
  pure def canMove(imageDistanceFeet: int, newSpotDistanceFeet: int): bool =
    imageDistanceFeet <= rangeFeet and newSpotDistanceFeet <= rangeFeet

  pure def concentratedOn(image: Image): bool =
    match image.lasting {
      | Concentration(_) => true
      | UntilDispelled => false
    }

  // rules-glossary.md, Another Concentration Effect: "You lose Concentration on an
  // effect the moment you start casting a spell that requires Concentration". An
  // image that lasts until dispelled needs none, so it stands beside the others.
  pure def imagesAfterCast(images: Set[Image], name: str, caster: str, slotLevel: int): Set[Image] = {
    val image = { name: name, caster: caster, discernedBy: Set(), lasting: lastingFromSlot(slotLevel) }
    val kept = if (concentratedOn(image)) imagesWithoutConcentration(images, caster) else images
    kept.union(Set(image))
  }

  pure def imagesWithoutConcentration(images: Set[Image], caster: str): Set[Image] =
    images.filter(image => image.caster != caster or not(concentratedOn(image)))

  pure def imagesAfterDispel(images: Set[Image], name: str): Set[Image] =
    images.filter(image => image.name != name)

  // The caster made the image, so it always knows what it is.
  pure def isFooled(image: Image, creature: str): bool =
    creature != image.caster and not(image.discernedBy.contains(creature))

  // "A creature that takes a Study action to examine the image can determine that
  // it is an illusion with a successful Intelligence (Investigation) check against
  // your spell save DC."
  pure def imagesAfterStudy(images: Set[Image], name: str, creature: str, checkTotal: int, saveDc: int): Set[Image] =
    if (checkTotal >= saveDc) imagesAfterReveal(images, name, Set(creature)) else images

  // "Physical interaction with the image reveals it to be an illusion, for things
  // can pass through it." Only the image that they touched, and only to them.
  pure def imagesAfterReveal(images: Set[Image], name: str, creatures: Set[str]): Set[Image] =
    images.map(image =>
      if (image.name == name)
        { ...image, discernedBy: image.discernedBy.union(creatures.filter(creature => isFooled(image, creature))) }
      else image)

  // playing-the-game.md: "A round represents about 6 seconds in the game world".
  pure def imagesAfterRound(images: Set[Image]): Set[Image] =
    images
      .map(image => match image.lasting {
        | Concentration(rounds) => { ...image, lasting: Concentration(rounds - 1) }
        | UntilDispelled => image
      })
      .filter(image => image.lasting != Concentration(0))
}
