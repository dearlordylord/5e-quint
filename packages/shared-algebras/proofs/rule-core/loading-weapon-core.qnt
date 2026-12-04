// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.EQUIPMENT.LOADING_WEAPON

module loadingWeaponCore {
  // SRD 5.2.1 equipment.md:78, Loading: "You can fire only one piece of
  // ammunition from a Loading weapon when you use an action, a Bonus Action,
  // or a Reaction to fire it, regardless of the number of attacks you can
  // normally make."
  //
  // The action resource or reaction procedure supplies its occurrence identity.
  // The attack supplies the physical weapon identity. The caller projects
  // accepted fires from the owning occurrence, including missed attacks.
  type LoadingWeaponFiringOccurrence =
    | ActionFiringOccurrence(int)
    | BonusActionFiringOccurrence(int)
    | ReactionFiringOccurrence(int)

  type LoadingWeaponFire = {
    occurrence: LoadingWeaponFiringOccurrence,
    weapon: str,
  }

  // This gates a fresh fire. A continuation of an accepted attack uses the
  // owning attack procedure's accepted-roll evidence.
  pure def loadingWeaponFireAllowed(
    fire: LoadingWeaponFire,
    acceptedFires: Set[LoadingWeaponFire],
  ): bool =
    not(acceptedFires.contains(fire))
}
