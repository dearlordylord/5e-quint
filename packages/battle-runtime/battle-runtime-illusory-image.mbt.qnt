// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ILLUSORY_IMAGE

// Replays the illusory image core against a battle of three creatures who take
// turns: a Wizard and a Sorcerer, both with Major Image and Dispel Magic, and an
// Ogre who casts nothing. One step is one act or one report of the table. A cast
// at a spot that the caster can't take and a move out of range are refused, and
// change nothing.
//
// Left out: the end after 100 rounds, which is too long for a random trace, and a
// Dispel Magic that needs an ability check. Both have runtime tests.

module battleRuntimeIllusoryImageMbt {
  import spellIllusoryImage.* from "../shared-algebras/proofs/rule-core/spell-illusory-image"

  pure val CREATURES: List[str] = ["wizard", "sorcerer", "ogre"]
  pure val CASTERS: Set[str] = Set("wizard", "sorcerer")
  pure val NAMES: Set[str] = Set("dragon", "wall", "door")
  pure val SAVE_DC: int = 13
  pure val SLOTS: int = 4
  pure val DISTANCES: Set[int] = Set(0, rangeFeet, rangeFeet + 1)

  var qImages: Set[Image]
  var qActing: int
  var qActionAvailable: bool
  // Spell Slots left of level 3 and of level 4.
  var qSlots: str -> { three: int, four: int }
  // The images that the battle offers the acting creature to study and to move.
  var qStudies: Set[str]
  var qMoves: Set[str]

  def actor: str = CREATURES[qActing]

  action become(images: Set[Image], acting: int, actionAvailable: bool): bool = {
    pure val creature = CREATURES[acting]
    all {
      qImages' = images,
      qActing' = acting,
      qActionAvailable' = actionAvailable,
      qStudies' = images
        .filter(image => actionAvailable and isFooled(image, creature))
        .map(image => image.name),
      qMoves' = images
        .filter(image => actionAvailable and image.caster == creature)
        .map(image => image.name),
    }
  }

  action init = all {
    become(Set(), 0, true),
    qSlots' = CASTERS.mapBy(_ => { three: SLOTS, four: SLOTS }),
  }

  // Nothing is cast, so the slots stay.
  action goOn(images: Set[Image], acting: int, actionAvailable: bool): bool = all {
    become(images, acting, actionAvailable),
    qSlots' = qSlots,
  }

  action castWithSlot(images: Set[Image], slotLevel: int): bool = all {
    become(images, qActing, false),
    qSlots' = qSlots.setBy(actor, slots =>
      if (slotLevel == 3) { ...slots, three: slots.three - 1 }
      else { ...slots, four: slots.four - 1 }),
  }

  def slotsLeft(slotLevel: int): int =
    if (slotLevel == 3) qSlots.get(actor).three else qSlots.get(actor).four

  action doCastImage = {
    nondet name = NAMES.exclude(qImages.map(image => image.name)).oneOf()
    nondet slotLevel = Set(3, 4).oneOf()
    nondet distanceFeet = Set(0, rangeFeet).oneOf()
    all {
      qActionAvailable,
      CASTERS.contains(actor),
      slotsLeft(slotLevel) > 0,
      canAppearAt(distanceFeet, true),
      castWithSlot(imagesAfterCast(qImages, name, actor, slotLevel), slotLevel),
    }
  }

  // Out of range, or where the caster sees nothing.
  action doCastAtWrongSpot = {
    nondet spot = Set(
      { distanceFeet: rangeFeet + 1, isSeen: true },
      { distanceFeet: 0, isSeen: false },
    ).oneOf()
    all {
      qActionAvailable,
      CASTERS.contains(actor),
      slotsLeft(3) > 0,
      not(canAppearAt(spot.distanceFeet, spot.isSeen)),
      goOn(qImages, qActing, true),
    }
  }

  // From a level 4 slot, it ends a spell of level 4 or lower without a check.
  action doDispel = {
    nondet name = qImages.map(image => image.name).oneOf()
    all {
      qActionAvailable,
      CASTERS.contains(actor),
      slotsLeft(4) > 0,
      castWithSlot(imagesAfterDispel(qImages, name), 4),
    }
  }

  action doMove = {
    nondet name = qMoves.oneOf()
    nondet imageDistanceFeet = DISTANCES.oneOf()
    nondet newSpotDistanceFeet = DISTANCES.oneOf()
    goOn(qImages, qActing, not(canMove(imageDistanceFeet, newSpotDistanceFeet)))
  }

  action doStudy = {
    nondet name = qStudies.oneOf()
    nondet checkTotal = Set(SAVE_DC - 1, SAVE_DC, SAVE_DC + 5).oneOf()
    goOn(imagesAfterStudy(qImages, name, actor, checkTotal, SAVE_DC), qActing, false)
  }

  // The caster also touches its image, which reveals nothing new to it.
  action doReveal = {
    nondet name = qImages.map(image => image.name).oneOf()
    nondet touching = CASTERS.union(Set("ogre")).powerset().oneOf()
    goOn(imagesAfterReveal(qImages, name, touching), qActing, qActionAvailable)
  }

  action doEndConcentration = all {
    imagesWithoutConcentration(qImages, actor) != qImages,
    goOn(imagesWithoutConcentration(qImages, actor), qActing, qActionAvailable),
  }

  // The Wizard is first in Initiative order, so its turn begins a round.
  action doEndTurn = {
    val following = (qActing + 1) % CREATURES.length()
    goOn(if (following == 0) imagesAfterRound(qImages) else qImages, following, true)
  }

  action step = any {
    doCastImage,
    doCastAtWrongSpot,
    doDispel,
    doMove,
    doStudy,
    doReveal,
    doEndConcentration,
    doEndTurn,
  }
}
