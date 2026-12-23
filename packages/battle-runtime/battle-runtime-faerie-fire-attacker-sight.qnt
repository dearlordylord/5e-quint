// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SAVE_GATED_ATTACK_ROLL_ADVANTAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-attack-roll-advantage-save
//
// Whether an attacker sees a target that Faerie Fire outlines.
// RAW anchor: .references/srd-5.2.1/spells.md#Faerie Fire: "Attack rolls against
// an affected creature or object have Advantage if the attacker can see it."

module battleRuntimeFaerieFireAttackerSight {
  import observerSight as Sight from "../shared-algebras/proofs/rule-core/observer-sight"

  // Faerie Fire's own question, "if the attacker can see it", is the shared
  // sight decision. A missing fact is never a sighting.
  pure def attackerSeesTarget(attackerSight: Sight::ObserverSightFacts): bool =
    match Sight::observerSight(attackerSight) {
      | Sees(_) => true
      | DoesNotSee => false
      | NeedsSpatialFacts => false
    }

  // An object has no conditions to hide it, so the table answers for it. The
  // table's yes gives no sight to an attacker that none of its senses serves.
  pure def attackerSeesObject(
    tableSaysSeen: bool,
    attackerSight: Sight::ObserverSightFacts,
  ): bool =
    match Sight::observerSight(attackerSight) {
      | Sees(_) => tableSaysSeen
      | DoesNotSee => false
      | NeedsSpatialFacts => tableSaysSeen
    }
}
