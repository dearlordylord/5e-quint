// What a host is told about the facts of an attack's or a spell's target and of a
// walk that only the table knows. The regular surface gives them all in the description
// of `fill`; the ChatGPT surface gives each one with the hole that asks for it.

import type { BattleHole } from "@dnd/battle-runtime";

/** SRD 5.2.1 Elk, "Ram" (ASSUMPTIONS A110). */
export const STRAIGHT_MOVEMENT_INSTRUCTION =
  "When hole.attack.straightMovementRiderMinimumFeet is present and the attacker moved at least that many feet straight toward the target immediately before the attack, include one attackerMovedStraightTowardTarget fact {attackerId, targetId, movedFeet}; without it the attack counts as made with no such move.";

/** SRD 5.2.1 Satyr, "Hooves", and Merrow, "Harpoon" (ASSUMPTIONS A115). */
export const FORCED_MOVEMENT_INSTRUCTION =
  "When hole.attack.forcedMovementRider is present, a hit pushes or pulls the target: include one attackForcedMovement fact {attackerId, targetId, disposition}, where disposition is {kind: pushed (awayFromAttacker) or pulled (towardAttacker), distanceFeet, destinationId, provokesOpportunityAttacks: false}, or {kind: blocked, distanceFeet, reason, provokesOpportunityAttacks: false} when nothing lets the target move; without it a hit leaves the target where it is, and a miss ignores it.";

/** SRD 5.2.1 classes.md:9207, "Repelling Blast", and equipment.md:104, "Push". */
export const PUSH_REQUEST_INSTRUCTION =
  "When hole.pushRequest is present, the use pushes targetId straight away from pusherId: include one attackForcedMovement fact {attackerId: pusherId, targetId, disposition}, where disposition is {kind: pushed, distanceFeet (at most upToFeet; the feet it moved when something stops it sooner), destinationId, provokesOpportunityAttacks: false}, or {kind: blocked, distanceFeet: 0, reason, provokesOpportunityAttacks: false} when nothing lets the creature move.";

/** SRD 5.2.1 "Wind Wall" (ASSUMPTIONS A155). */
export const PROJECTILE_DEFLECTION_INSTRUCTION =
  "When the target is behind a wall listed in hole.attack.projectileDeflectingEffectRefs and the projectile is ordinary (an arrow, not a boulder), set projectileDeflectedBy to that wall on the target's attackTargetDistance or attackObjectTarget fact: the attack misses.";

/** SRD 5.2.1 "Sneak Attack" and "Pack Tactics". */
export const ALLY_BESIDE_TARGET_INSTRUCTION =
  "When hole.attack.factRequests names attackerAllyWithin5FeetOfTarget, the attacker's Sneak Attack or Pack Tactics can turn on an ally beside the target: for each ally of the attacker within 5 feet of the chosen target, include one attackerAllyWithin5FeetOfTarget fact {attackerId: hole.attack.actorId, targetId, allyId}. The attacker and the target don't count, and the engine checks Incapacitated. Without the fact no ally is there.";

/** SRD 5.2.1 "Unseen Attackers and Targets", through the shared sight decision. */
export const ATTACKER_SIGHT_INSTRUCTION =
  "When hole.attack.factRequests names attackTargetDistance with the field targetSightFacts and light, obscurement or the sight line could keep the attacker from seeing the chosen target, add targetSightFacts {hasSightLine, illumination, obscuredBy} to the attackTargetDistance fact: the engine counts the attacker's senses, and an attacker that can't see its target has Disadvantage. Without them the line is open and in good light.";

/** SRD 5.2.1 "Unseen Attackers and Targets". */
export const TARGET_SIGHT_INSTRUCTION =
  "When hole.attack.factRequests names attackTargetCannotSeeAttacker and the chosen target can't see the attacker by any of its senses, for example in Darkness without Darkvision or through heavy fog, include one attackTargetCannotSeeAttacker fact {attackerId: hole.attack.actorId, targetId}: the attack has Advantage. A rangedAttackEnemyProximity entry for that target then says enemyCanSeeAttacker false. Without the fact the target sees the attacker, unless its conditions or the attacker's say otherwise.";

/** SRD 5.2.1 "Unseen Attackers and Targets" and "Prone", for a spell's attack. */
export const SPELL_ATTACK_FACTS_INSTRUCTION =
  "When a hole has spellAttackFactRequests, each entry names what only the table knows of the chosen target and what can change the spell's attack roll. {kind: spellTarget, field: distanceFeet}: state the caster's distanceFeet to the target in the spellTarget fact; for Spiritual Weapon's target add that fact {casterId, targetId, sourceProcedureRef, distanceFeet} beside the one about the force. {kind: spellTarget, field: targetSightFacts}: when light, obscurement or the sight line could keep the caster from seeing the target, add targetSightFacts {hasSightLine, illumination, obscuredBy} and distanceFeet to the spellTarget fact; a caster that can't see its target has Disadvantage. {kind: spellTarget, field: cover}: when the caster has Blindsight, state cover, the target's from the caster, and distanceFeet, even if the cover is none. {kind: spellTarget, field: attackerCover}: when the target has Blindsight, state attackerCover, the caster's from the target, and distanceFeet, even if it is none. {kind: attackTargetCannotSeeAttacker}: when the target can't see the caster by any of its senses, include one attackTargetCannotSeeAttacker fact {attackerId, targetId}; the attack has Advantage, and a rangedAttackEnemyProximity entry for that target then says enemyCanSeeAttacker false. Without targetSightFacts and attackTargetCannotSeeAttacker the caster and the target see each other, unless their conditions say otherwise.";

/** SRD 5.2.1 "Prone" and "Opportunity Attacks" (ASSUMPTIONS A160). */
export const STOPPED_WALK_INSTRUCTION =
  "When a Reaction's hit knocks a walking mover Prone or makes its Speed 0, it stops where it was hit, and the walk spends no movement.";

/** SRD 5.2.1 "Opportunity Attacks": the table says whose reach a route leaves. */
export const OPPORTUNITY_ATTACK_REACH_INSTRUCTION =
  "Each entry of a movement hole's opportunityAttackReactors names a creature that could make an Opportunity Attack against the mover, and reachesFeet lists the reaches of its melee attacks. For each of these reaches that the route leaves, add one {reactorId, distanceFeet} to value.provokedOpportunityAttacks, where distanceFeet is the distance between the two right before the mover leaves that reach. A walk of 10 feet or more straight away from beside a creature with reachesFeet [5, 10] leaves both: add one entry with distanceFeet 5 and one with 10, or its longer attacks aren't offered. Leave out a creature that wouldn't attack the mover, such as its ally, and one from which the mover has Total Cover. The reactor's factRequests names the fields to add when they apply: cover when the table rules that the mover has Half or Three-Quarters Cover from it, and moverSightFacts {hasSightLine, illumination, obscuredBy} when the line or the light could keep it from seeing the mover, or always when that request says required. Name no attack: when that creature can still make one, the battle offers it its Opportunity Attack with each melee attack whose reach is left, and it chooses one or lets it pass. Send [] when that leaves nothing to list, and always when opportunityAttackReactors is empty, for example after the mover's Disengage.";

/** SRD 5.2.1 "Difficult Terrain", which isn't cumulative. */
export const MOVEMENT_TERRAIN_INSTRUCTION =
  "A movement's path has a segment of its own for the feet in Difficult Terrain, which cost 1 extra foot each. Its difficultTerrain is areaDifficultTerrain inside an area that the movement hole's areaDifficultTerrain request names, and tableTerrain in any other Difficult Terrain at the table: rubble, undergrowth, another creature's space, the ground of a spell that no request names, such as Entangle or Ice Storm. Anywhere else it is none.";

type MovementFactRequestKind = Extract<
  BattleHole,
  { readonly kind: "movement" }
>["factRequests"][number]["kind"];

/** How the table answers each fact that a movement question names by its kind. */
export const MOVEMENT_FACT_INSTRUCTIONS = {
  // SRD 5.2.1 "Moving around Other Creatures" and "Halfling Nimbleness".
  creatureSpaceTraversal:
    "When a movement hole's factRequests has creatureSpaceTraversal and the route crosses the space of a creature in its occupantIds, add value.creatureSpaceTraversal {kind: occupiedCreatureSpaceTraversal, occupiedSpaces: one {occupantId, positionId} for each such creature, destination: {kind: unoccupiedSpace, positionId}}. That creature's space is Difficult Terrain unless the creature is Tiny or the mover's ally: give the path a segment for the feet inside with difficultTerrain tableTerrain. The route can't end in another creature's space. Leave it out when the route crosses none of them.",
  // SRD 5.2.1 "Level 9: Acrobatic Movement".
  acrobaticMovement:
    "When a movement hole's factRequests has acrobaticMovement and the route goes along a wall or across a liquid by that feature, add value.acrobaticMovement {kind: acrobaticMovement, paths: those of the request's paths that the route uses, withoutFallingDuringMovement: true}. Leave it out for any other route.",
  // SRD 5.2.1 "Difficult Terrain" and the spells that make it.
  areaDifficultTerrain:
    "When a movement hole's factRequests has areaDifficultTerrain, its sources are the spell areas whose ground is Difficult Terrain now. If the route crosses any of them, give the path a segment for the feet inside with difficultTerrain areaDifficultTerrain, and add value.areaDifficultTerrain {kind: areaDifficultTerrain, sources: a copy of each source that it crosses}. A copied areaMovementDistanceDamage source also needs damageDistanceFeet, the feet moved inside that area. Leave the fact out when the route crosses none of them.",
  // SRD 5.2.1 "Gust of Wind".
  directionalPersistentAreaMovement:
    "When a movement hole's factRequests has directionalPersistentAreaMovement and the route moves closer to the caster inside one of its areas (a Line of wind), give the path a segment for those feet with movesCloserThroughDirectionalArea true, and add value.directionalPersistentAreaMovement, a copy of that entry of areas. Leave it out for any other route.",
  // SRD 5.2.1 "Levitate": the target moves "as if it were climbing", whoever cast it.
  controlledVerticalSuspensionMovement:
    "When a movement hole's factRequests has controlledVerticalSuspensionMovement, the mover levitates and moves only by pushing or pulling against a fixed object or surface within its reach. Every path segment has activity climbing, and value.controlledVerticalSuspensionMovement is {kind: controlledVerticalSuspensionMovement, effectRef, sourceCombatantId and sourceProcedureRef copied from the request, fixedObjectOrSurfaceWithinReach: true}. When the climb takes the mover up or down, add altitudeChange {direction: up or down, distanceFeet: at most maxAltitudeChangeFeet, and no more than the feet climbed}. With no such object or surface within reach it can't move.",
  // SRD 5.2.1 "Jump" and "Long Jump".
  fixedCostMovementReplacement:
    "When a movement hole's factRequests has fixedCostMovementReplacement, this is a jump of up to maxDistanceFeet that costs movementCostFeet: value.fixedCostMovementReplacement is {kind: fixedCostMovementReplacement, landing: {kind: legalLanding, difficultTerrainAcrobatics}}, where difficultTerrainAcrobatics is notRequired, or, when the jump lands in Difficult Terrain, passed or failed for the jumper's DC 10 Dexterity (Acrobatics) check.",
  // SRD 5.2.1 "Compulsion".
  directedMove:
    "When a movement hole's factRequests has directedMove, a spell makes the mover go in the direction that its caster chose, by the safest route: value.directedMove is {kind: directedMoveSafestRouteInDirection, directionId copied from the request}.",
} as const satisfies Record<MovementFactRequestKind, string>;

/** Two ways to make one attack are two choices with the same name (issue #1218). */
export const SAME_NAME_ATTACKS_INSTRUCTION =
  "Choices with the same name differ in their subject. A weapon or an Unarmed Strike differs in attackAbility, such as a Finesse weapon with Strength or Dexterity, or in attackDamageType. A Stat Block attack differs in statBlockDamageSelection, which says for each part of its damage whether the table rolls it (rolled) or takes the printed number (static): it is offered 2 times when one part has dice, 4 times with two such parts and 8 times with three.";

/** How a regular host takes or passes an Opportunity Attack. */
export const OPPORTUNITY_ATTACK_DECISION_INSTRUCTION = `An Opportunity Attack decision (frontier.trigger opportunityAttack) has one choice for each attack the reactor can make, named by its presentation.name. To take one, send {kind: interruptDecision, holeId: decisionHole.holeId, value: {kind: resolve, responderId: the choice's subject.reactorId, choice: {kind: opportunityAttack, selection, fills: []}}}, where selection is that choice's subject without tag, actorId, command, reactorId, targetId, distanceFeet and cover. To let it pass, send value {kind: decline, responderId}. ${SAME_NAME_ATTACKS_INSTRUCTION}`;

/** SRD 5.2.1 "Retaliation" and "Hellish Rebuke". */
export const DAMAGE_TAKEN_REACTION_INSTRUCTION =
  "When hole.damageTakenReactionRequests is present, each entry names a creature that could take a Reaction to this damage, such as Retaliation or Hellish Rebuke. For each reactorId that this answer targets, or that is in its area, if damageSourceId is within rangeFeet of it, include one damageSourceWithinReactionRange fact {reactorId, damageSourceId, sourceProcedureRef, rangeFeet, reactorCanSeeSource}; reactorCanSeeSource says whether the reactor sees it when the damage lands, which an attacker unseen for its attack roll can be, and an entry with requiresVisibleSource needs it to be true. Without the fact that Reaction isn't offered.";

/** SRD 5.2.1 "Fire Bolt". */
export const OBJECT_IGNITION_INSTRUCTION =
  "When hole.spellObjectTargetSpatialFactRequest.requiresObjectIgnition is true, a hit can set the object on fire: include one spellObjectIgnition fact {casterId, objectId, sourceProcedureRef, disposition}, where disposition is {kind: flammableUnattended}, {kind: notFlammable} or {kind: wornOrCarried}. Without it the fill is refused.";

/** SRD 5.2.1 "Warding Bond". */
export const LINKED_EFFECT_INSTRUCTION =
  "When a hole has linkedEffectFactRequests (Warding Bond), include a copy of both requests with the chosen target's targetId: linkedEffectPairedWornComponents if the caster and the target wear the pair of platinum rings, and linkedEffectCreaturesDistance with distanceFeet, the feet between the two, instead of maxDistanceFeet, which limits it. Without either of them the target is refused. A hole with linkedEffectSeparation reports that the two are too far apart, which ends the spell: answer with a copy of it with distanceFeet, the feet between them, instead of rangeFeet. At rangeFeet or less the report is refused, and the act can be cancelled.";

/** SRD 5.2.1 "Counterspell". */
export const SPELL_CAST_REACTION_INSTRUCTION =
  "When a hole has spellCastReactionRequests, a spell is being cast and each entry names a creature that could take a Reaction to it, such as Counterspell. For each entry whose reactorId is within rangeFeet of casterId, include one spellCasterWithinReactionRange fact {reactorId, casterId, sourceProcedureRef, rangeFeet, reactorCanSeeCaster}; an entry with requiresVisibleCaster needs reactorCanSeeCaster to be true. A creature can have several entries, one for each way to cast it: answer them all. Without the fact that Reaction isn't offered. Send spatialFacts [] when nobody is near enough.";

/** SRD 5.2.1 "Heat Metal". */
export const OBJECT_CONTACT_INSTRUCTION =
  "When a hole has objectContact, value.targetIds lists every creature in physical contact with objectId, or none. Each fact copies sourceCombatantId, sourceProcedureRef and objectId from objectContact. Send one spellObjectPhysicalContact with targetId for each creature. requestsHoldingOrWearing: for each of them that holds or wears the object, add one spellObjectHoldingOrWearing with targetId and relation (holding or wearing); without it that creature only takes the damage and makes no save to keep hold of the object. If requiresObjectWithinRange is true, add one spellObjectWithinSpellRange with rangeFeet.";

/** SRD 5.2.1 "Dark One's Blessing", and conditions that end when the target takes damage from an ally. */
export const DAMAGE_RELATIONSHIP_INSTRUCTION =
  "For a damageRelationshipDecisions hole, answers has one {questionId, answer: true or false} for each question. enemyZeroHitPointTemporaryHitPoints (such as Dark One's Blessing): the damage drops targetId to 0 Hit Points; true if targetId is an enemy of beneficiaryId and, when the question has targetWithinFeetOfBeneficiary, within that many feet of it now. targetDamagedByCasterOrAlly: true if damageSourceId is an ally of effectSourceId.";

/** A Reaction attack that waits while its target is pushed (SRD 5.2.1 "Retaliation"). */
export const IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION =
  "When hole.attack.endsReactionIfImpossible is true, this is a Reaction attack and its target may have moved since, for example by a push that came with the damage: report the true distance and cover as they are now. A distance out of the attack's reach or range, or cover total, is a valid answer: it ends the Reaction with no attack, the Reaction stays unspent, and the battle goes on.";

/** SRD 5.2.1 "Chromatic Orb" (ASSUMPTIONS A59, A179). */
export const SPELL_LEAP_INSTRUCTION =
  "When a hole has spellLeapTargetSpatialFactRequest, the spell leaps to a creature within that request's rangeFeet of previousTargetId and not behind Total Cover from it; the spellTarget fact's distanceFeet is still the caster's exact distance, and here it can exceed the spell's rangeFeet. The caster can name itself. If no other creature can be leapt to, answer the hole with noLeapTargetRequest beside it instead: copy that object as the only spatialFacts entry. The spell then ends and keeps what it did.";

/** Cleave, Horde Breaker, Superior Hunter's Prey and Deflect Attacks' redirect (SRD 5.2.1) once their use is chosen. */
export const NO_TARGET_INSTRUCTION =
  "When hole.acceptsDecline is true, this is the target of a use that was already chosen. If no creature can be the target, for example because the others are too far away, answer with the fill {kind: unitFeatureDecision, holeId: this hole's holeId, value: decline} instead of a target: the use counts as declined, nothing is spent, and the battle goes on.";

/** A readied spell whose target the table places at its release (SRD 5.2.1 "Ready [Action]"). */
export const IMPOSSIBLE_READIED_SPELL_INSTRUCTION =
  "When endsReactionIfImpossible is true in hole.spellTargetSpatialFactRequest or hole.spellObjectTargetSpatialFactRequest, a readied spell is being released: report the chosen target's distanceFeet and cover as they are now. A distance beyond rangeFeet, or cover total, is a valid answer: it ends the release with no effect, the Reaction stays unspent, the spell stays readied with its Concentration, and the battle goes on. If the caster chooses another target instead, name that one. When a spellTargetAllocation says it and no creature can be a target, the answer is value.allocations [] with spatialFacts []: it ends the release the same way.";

/** Spells for willing creatures only, such as Resistance and Haste (SRD 5.2.1). */
export const KNOWN_WILLING_INSTRUCTION =
  "When hole.spellTargetSpatialFactRequest.requiresKnownWillingTarget or hole.requiresKnownWillingTargets is true, the spell takes only a willing creature: for each chosen target except the caster, ask whether it is willing, and if it is, include one spellTargetKnownWilling fact {casterId, targetId, sourceProcedureRef}. Without it that target is refused. When hole.spellTargetSpatialFactRequest.asksWhetherTargetIsWilling is true, the target can be unwilling, and only then it makes a saving throw: include the same fact if it is willing.";

/** A feature's targets, each with a fact of the table (SRD 5.2.1 "Bardic Inspiration", "Preserve Life", "Grapple", "Cleave", "Horde Breaker", "Deflect Attacks", "Grappler"). */
export const CHOSEN_TARGET_FACT_INSTRUCTION =
  "When a hole has targetSpatialFactRequest, include one spatialFacts entry for each chosen target that the table confirms: a copy of that request with the target's targetId added. Without it the fill is refused. For a creature that a Monk carries, add carriedCreatureId instead: it is willing, Large or smaller and within 5 feet. For the second target of Cleave or Horde Breaker add secondTargetId instead: it is within 5 feet of the first and, for Horde Breaker, not attacked by the attacker this turn. When the request is an attackTargetDistance, a creature has moved since the hit: add also distanceFeet, the distance between the two now, even out of reach. For an object add objectId instead, and for Dispel Magic target, a copy of value. For Spiritual Weapon's target add also forcePositionId, the positionId that you gave the force, and cover, if the target has any from the force. For the object of Light leave out maxSize, and add its size, at most maxSize, and wornOrCarried, {kind: nobody} or {kind: caster}: Light takes no object that somebody else wears or carries. When the hole has targetHearingFactRequest too, the target must see or hear the user: if it hears the user, add a copy of that request with the same targetId; if it only sees the user, state the table's sightFacts on the first entry when distance, cover, the sight line, light or obscurement could stop that.";

/** SRD 5.2.1 classes.md:6835, "Superior Hunter's Prey". */
export const SECONDARY_DAMAGE_TARGET_INSTRUCTION =
  "When hole.visibleSecondaryDamageTargetRequest is present, include one visibleSecondaryDamageTarget fact {observerId, originalTargetId, sourceProcedureRef, targetId, distanceFromOriginalTargetFeet}: copy the first three from the request, targetId is the chosen creature, and distanceFromOriginalTargetFeet is its distance from originalTargetId, at most rangeFromOriginalTargetFeet. observerId must see the creature: add sightFacts when distance, cover, the sight line, light or obscurement could stop that.";

/** Command, Dissonant Whispers, Fear and Turn Undead (ASSUMPTIONS A96, A116, A181). */
export const COMPELLED_ROUTE_INSTRUCTION =
  "When hole.compelledRoute is present, the creature has to move away from compelledRoute.sourceId (fact compelledFlee) or toward it (fact compelledApproach): add that field to value. value.compelledFlee is {kind: compelledFleeFastestAvailableRouteAwayFromSource}, with canGoNoFarther: true when the route ends short of its movement because it can get no farther. value.compelledApproach is {kind: compelledApproachShortestDirectRouteTowardSource, movedWithinFiveFeetOfSource}; the route ends within 5 feet of the source.";

/** A move that has nowhere to go, or an attack that a spell only allows. */
export const NOT_TAKEN_INSTRUCTION =
  "When hole.acceptsNotTaken is true, {kind: notTaken, holeId} is an answer too. For a movement it says that the creature has nowhere to go (a wall, a corner, already beside the creature it approaches) and stays where it is; one that can go part of the way moves that far instead. For a targetChoice it says that the spell makes no attack, because no creature is within reach or its caster doesn't want one.";
