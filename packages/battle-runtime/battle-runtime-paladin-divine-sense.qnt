// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.paladin-divine-sense
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.paladin-divine-sense

module battleRuntimePaladinDivineSense {
  // RAW trace:
  // - .references/srd-5.2.1/classes.md:5676, Divine Sense: as a Bonus
  //   Action, detect Celestials, Fiends and Undead. For the next 10 minutes
  //   or until you have the Incapacitated condition, you know the location
  //   and creature type of any creature of those types within 60 feet.
  // The runtime keeps no positions: the table says who is within 60 feet.
  type CreatureType = Celestial | Fiend | Undead | Humanoid | Beast

  type DivineSenseState = {
    bonusActionAvailable: bool,
    channelDivinityUsesRemaining: int,
    active: bool,
    ownerIncapacitated: bool,
  }

  pure val sensedTypes: Set[CreatureType] = Set(Celestial, Fiend, Undead)

  pure def divineSenseOffered(state: DivineSenseState): bool =
    state.bonusActionAvailable and
    state.channelDivinityUsesRemaining > 0 and
    not(state.ownerIncapacitated)

  pure def useDivineSense(state: DivineSenseState): DivineSenseState =
    if (divineSenseOffered(state)) {
      bonusActionAvailable: false,
      channelDivinityUsesRemaining: state.channelDivinityUsesRemaining - 1,
      active: true,
      ownerIncapacitated: state.ownerIncapacitated,
    } else state

  /** The creatures named, from the creature types in the battle. */
  pure def sensed(types: List[CreatureType]): List[CreatureType] =
    types.select(creatureType => sensedTypes.contains(creatureType))

  /** The Incapacitated condition ends it; its ending doesn't bring it back. */
  pure def becomesIncapacitated(state: DivineSenseState): DivineSenseState =
    { ...state, ownerIncapacitated: true, active: false }

  pure def recovers(state: DivineSenseState): DivineSenseState =
    { ...state, ownerIncapacitated: false }

  pure val readyState: DivineSenseState = {
    bonusActionAvailable: true,
    channelDivinityUsesRemaining: 2,
    active: false,
    ownerIncapacitated: false,
  }
}
