// What a host is told about the facts of an attack's target and of a walk that
// only the table knows. The regular surface gives them all in the description
// of `fill`; the ChatGPT surface gives each one with the hole that asks for it.

/** SRD 5.2.1 Elk, "Ram" (ASSUMPTIONS A110). */
export const STRAIGHT_MOVEMENT_INSTRUCTION =
  "When hole.attack.straightMovementRiderMinimumFeet is present and the attacker moved at least that many feet straight toward the target immediately before the attack, include one attackerMovedStraightTowardTarget fact {attackerId, targetId, movedFeet}; without it the attack counts as made with no such move.";

/** SRD 5.2.1 Satyr, "Hooves", and Merrow, "Harpoon" (ASSUMPTIONS A115). */
export const FORCED_MOVEMENT_INSTRUCTION =
  "When hole.attack.forcedMovementRider is present, a hit pushes or pulls the target: include one attackForcedMovement fact {attackerId, targetId, disposition}, where disposition is {kind: pushed (awayFromAttacker) or pulled (towardAttacker), distanceFeet, destinationId, provokesOpportunityAttacks: false}, or {kind: blocked, distanceFeet, reason, provokesOpportunityAttacks: false} when nothing lets the target move; without it a hit leaves the target where it is, and a miss ignores it.";

/** SRD 5.2.1 "Wind Wall" (ASSUMPTIONS A155). */
export const PROJECTILE_DEFLECTION_INSTRUCTION =
  "When hole.attack.projectileDeflectingEffectRefs is present, the target is behind one of those walls and the projectile is ordinary (an arrow, not a boulder), put that wall's reference in projectileDeflectedBy on the target's attackTargetDistance or attackObjectTarget fact; the attack then misses whatever its roll.";

/** SRD 5.2.1 "Prone" and "Opportunity Attacks" (ASSUMPTIONS A160). */
export const STOPPED_WALK_INSTRUCTION =
  "A Reaction's hit can stop a declared walk: a mover it knocks Prone or leaves with a Speed of 0 stays where it was hit, and the walk spends no movement.";
