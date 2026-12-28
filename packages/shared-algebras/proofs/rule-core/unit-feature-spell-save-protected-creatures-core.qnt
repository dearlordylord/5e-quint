// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.spell-save-protected-creatures
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeatureSpellSaveProtectedCreaturesCore {
  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:11534: Sculpt Spells: "When you cast
  //   an Evocation spell that affects other creatures that you can see, you
  //   can choose a number of them equal to 1 plus the spell's level. The
  //   chosen creatures automatically succeed on their saving throws against
  //   the spell, and they take no damage if they would normally take half
  //   damage on a successful save."
  // - .references/srd-5.2.1/playing-the-game.md:287: "If you don't want to
  //   resist the effect, you can choose to fail the save without rolling."
  // - .references/srd-5.2.1/spells.md:105: a spell cast with a higher slot
  //   "takes on the higher level for that casting".
  // - UBIQUITOUS_LANGUAGE.md: Saving Throw, Damage, Spell Slot.

  type SpellSchool =
    | Abjuration | Conjuration | Divination | Enchantment
    | Evocation | Illusion | Necromancy | Transmutation

  // What a successful save against the spell does to its damage.
  type SuccessDamage =
    | HalfOnSuccess
    | NoneOnSuccess

  // How a creature answers its save. A protected creature rolls nothing, so for
  // it only a chosen failure differs from the others.
  type SaveAnswer =
    | RolledSuccess
    | RolledFailure
    | ChosenFailure

  // The feature names the school of the spells it protects creatures from.
  type ProtectedCreaturesFeature = { school: SpellSchool }

  // When the affected creatures are known: a single target is chosen before the
  // caster protects anyone; an area's creatures are named with the save.
  type SaveTargeting =
    | SingleTarget
    | AreaTargets

  // One cast: its school, the level it is cast at, its caster, the creatures it
  // affects, and those its caster could see as it is cast or released (decided
  // in observer-sight.qnt).
  type SaveCast = {
    school: SpellSchool,
    targeting: SaveTargeting,
    castLevel: int,
    caster: str,
    affected: Set[str],
    couldBeSeen: Set[str],
    successDamage: SuccessDamage,
  }

  pure def featureAdmitsCast(feature: ProtectedCreaturesFeature, cast: SaveCast): bool =
    feature.school == cast.school

  // "1 plus the spell's level", at the level the spell is cast at.
  pure def maxProtectedCreatures(cast: SaveCast): int = 1 + cast.castLevel

  pure def listHasNoRepeats(chosen: List[str]): bool =
    chosen.indices().forall(i => chosen.indices().forall(j =>
      i == j or chosen[i] != chosen[j]
    ))

  // "Other creatures that you can see": never the caster, and only one it could
  // see. Only the target of a single-target spell can be protected. The caster
  // of an area may name a creature that then isn't affected (ASSUMPTIONS A164).
  pure def canBeChosen(cast: SaveCast, creature: str): bool =
    creature != cast.caster and
    cast.couldBeSeen.contains(creature) and
    match cast.targeting {
      | SingleTarget => cast.affected.contains(creature)
      | AreaTargets => true
    }

  // The caster may choose none; every chosen creature is another creature, each
  // named once, up to the count.
  pure def protectedChoiceLegal(
    feature: ProtectedCreaturesFeature,
    cast: SaveCast,
    chosen: List[str],
  ): bool =
    featureAdmitsCast(feature, cast) and
    chosen.length() <= maxProtectedCreatures(cast) and
    listHasNoRepeats(chosen) and
    chosen.foldl(true, (legal, creature) => legal and canBeChosen(cast, creature))

  pure def isProtected(chosen: List[str], creature: str): bool =
    chosen.foldl(false, (found, candidate) => found or candidate == creature)

  // The creatures a lasting spell keeps protected for its later saves: the
  // chosen ones that its casting affected.
  pure def protectedForLaterSaves(cast: SaveCast, chosen: List[str]): Set[str] =
    cast.affected.filter(creature => isProtected(chosen, creature))

  // A protected creature succeeds without rolling; another keeps its roll. Any
  // creature can choose to fail (ASSUMPTIONS A153, A164).
  pure def saveSucceeds(chosen: List[str], creature: str, answer: SaveAnswer): bool =
    match answer {
      | ChosenFailure => false
      | RolledSuccess => true
      | RolledFailure => isProtected(chosen, creature)
    }

  // The damage a creature takes from the spell's rolled damage.
  pure def damageTaken(
    cast: SaveCast,
    chosen: List[str],
    creature: str,
    answer: SaveAnswer,
    rolledDamage: int,
  ): int =
    if (not(saveSucceeds(chosen, creature, answer))) rolledDamage
    else if (isProtected(chosen, creature)) 0
    else match cast.successDamage {
      | HalfOnSuccess => rolledDamage / 2
      | NoneOnSuccess => 0
    }
}
