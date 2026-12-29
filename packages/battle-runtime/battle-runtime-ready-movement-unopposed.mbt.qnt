// SRD 5.2.1: playing-the-game.md:1094–1100; rules-glossary.md:1197–1208.
// The child walks 5 feet on clear ground and stays outside the Ogre's
// reach. Its completed path immediately returns to the held Ray offer.
module battleRuntimeReadyMovementUnopposedMbt {
  import battleRuntimeOrdinaryMoveSpikeRayMbt.* from "./battle-runtime-ordinary-move-spike-ray.mbt"

  action initUnopposedChild = initChild

  action enterUnopposedChild =
    ask(ChildMovement, ReturnedSpikeOffer, "afterDamage", "Ray wizard")

  action stepUnopposed = any {
    castSpike, endDruid, readyRay, endRay, readyChild, endChild, endOgre,
    startFirst, enterFirst, rollFirstSpike, reportChild, releaseChild,
    enterUnopposedChild, releaseRay, targetRay, restoreRay, rejectSeeking,
    correctRay, rollCold, startSecond, enterSecond, rollSecondSpike, endMover,
  }
}
