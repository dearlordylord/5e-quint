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
  "When hole.pushRequest is present, the use pushes targetId straight away from pusherId: include one attackForcedMovement fact {attackerId: pusherId, targetId, disposition}, where disposition is {kind: pushed, distanceFeet (at most upToFeet; the feet it moved when something stops it sooner), destinationId, provokesOpportunityAttacks: false}, or {kind: blocked, distanceFeet: 0, reason, provokesOpportunityAttacks: false} when nothing lets the creature move. When pushRequest.grappleRangeRequests is present and the creature is pushed, also include one grappleRangeAfterPush fact {kind, grapplerId, targetId, rangeFeet, withinRange} for each entry: withinRange is false when the push left the two more than rangeFeet apart, which ends that grapple. A blocked push states none.";

/** SRD 5.2.1 "Wind Wall" (ASSUMPTIONS A155). */
export const PROJECTILE_DEFLECTION_INSTRUCTION =
  "When the target is behind a wall listed in hole.attack.projectileDeflectingEffectRefs and the projectile is ordinary (an arrow, not a boulder), set projectileDeflectedBy to that wall on the target's attackTargetDistance or attackObjectTarget fact: the attack misses.";

/** SRD 5.2.1 "Sneak Attack" and "Pack Tactics". */
export const ALLY_BESIDE_TARGET_INSTRUCTION =
  "When hole.attack.factRequests names attackerAllyWithin5FeetOfTarget, the attacker's Sneak Attack or Pack Tactics can turn on an ally beside the target: for each ally of the attacker within 5 feet of the chosen target, include one attackerAllyWithin5FeetOfTarget fact {attackerId: hole.attack.actorId, targetId, allyId}. The attacker and the target don't count, and the engine checks Incapacitated. Without the fact no ally is there.";

/** SRD 5.2.1 "Cover" and "Blindsight", for an attack that isn't a spell's. */
export const ATTACK_COVER_INSTRUCTION =
  "Where hole.attack.factRequests names cover, add cover (half, threeQuarters or total) to the target's attackTargetDistance fact if the target has any from the attacker; without it the target has none. Where it names attackerCover and the target has Blindsight, add attackerCover in the same way if the attacker has any cover from the target.";

/** SRD 5.2.1 "Cover", for a spell without an attack roll. */
export const SPELL_COVER_INSTRUCTION =
  "When spellTargetSpatialFactRequest.asksForCover is true, add cover (half, threeQuarters or total) to a chosen target's spellTarget fact if the target has any from the caster. Total Cover rules the target out.";

/** SRD 5.2.1 "Pass without Trace". */
export const CASTER_AMONG_TARGETS_INSTRUCTION =
  "When a spellTargetList hole has requiresCasterAmongTargets, the spell always covers its caster: value.targetIds includes spellTargetSpatialFactRequest.casterId, with a spellTarget fact of its own.";

/** SRD 5.2.1 "Call Lightning", "Black Tentacles", "Guardian of Faith" and "Conjure Animals". */
export const CASTER_SIGHT_INSTRUCTION =
  "When a spellAreaChoice or summonedCreaturePlacement hole has requiresCasterSight, the caster must see the point or the space that it picks: value.casterSightFacts is the caster's view of it, {distanceFeet, cover, hasSightLine, illumination}, with obscuredBy when something there stops sight.";

/** SRD 5.2.1 "Unseen Attackers and Targets", for an attack and a spell's attack. */
export const ATTACK_SIGHT_INSTRUCTION =
  "Sight on an attack. Where hole.attack.factRequests or hole.spellAttackFactRequests names targetSightFacts, and light, obscurement or the sight line could keep the attacker or caster from seeing the chosen target, add targetSightFacts {hasSightLine, illumination, obscuredBy} and distanceFeet to its attackTargetDistance or spellTarget fact: an attacker that can't see its target has Disadvantage. Where it names attackTargetCannotSeeAttacker and the target can't see the attacker by any of its senses, include one attackTargetCannotSeeAttacker fact {attackerId: hole.attack.actorId or the caster, targetId}: the attack has Advantage, and a rangedAttackEnemyProximity entry for that target then says enemyCanSeeAttacker false. Without these facts the two see each other, unless their conditions say otherwise.";

/** SRD 5.2.1 "Unseen Attackers and Targets" and "Prone", for a spell's attack. */
export const SPELL_ATTACK_FACTS_INSTRUCTION =
  "The other fields that spellAttackFactRequests names go on the spellTarget fact {casterId, targetId, sourceProcedureRef}, which Spiritual Weapon's target needs beside the fact about the force. distanceFeet: the caster's distance, always. cover: the target's cover from the caster, if it has any, and even none when the request says required. attackerCover, if the target has Blindsight: the caster's cover from the target, even none.";

/** SRD 5.2.1 "Prone" and "Opportunity Attacks" (ASSUMPTIONS A160). */
export const STOPPED_WALK_INSTRUCTION =
  "When a Reaction's hit knocks a walking mover Prone or makes its Speed 0, it stops where it was hit, and the walk spends no movement.";

/** SRD 5.2.1 "Heightened Focus": the Monk moves the creature with it. */
export const CARRIED_CREATURE_INSTRUCTION =
  "When a movement hole has carriedCreature, the mover takes that creature with it: add value.carriedCreaturePlacement {combatantId and sourceProcedureRef: copied from carriedCreature, destinationId: the table's name for the place where the creature ends, areaCrossing: none, or {kind: movementDistanceDamage, sources} when it is carried through an area that damages by distance, such as Spike Growth}. Without it the walk is refused. The creature's own movement provokes no Opportunity Attack.";

/** SRD 5.2.1 "Opportunity Attacks": the table says whose reach a route leaves. */
export const OPPORTUNITY_ATTACK_REACH_INSTRUCTION =
  "Each entry of a movement hole's opportunityAttackReactors names a creature that could make an Opportunity Attack against the mover, and reachesFeet lists the reaches of its melee attacks. For each of these reaches that the route leaves, add one {reactorId, distanceFeet} to value.provokedOpportunityAttacks, where distanceFeet is the distance between the two right before the mover leaves that reach. A walk of 10 feet or more straight away from beside a creature with reachesFeet [5, 10] leaves both: add one entry with distanceFeet 5 and one with 10, or its longer attacks aren't offered. Leave out a creature that wouldn't attack the mover, such as its ally, and one from which the mover has Total Cover. The reactor's factRequests names the fields to add when they apply: cover when the table rules that the mover has Half or Three-Quarters Cover from it, and moverSightFacts {hasSightLine, illumination, obscuredBy} when the line or the light could keep it from seeing the mover, or always when that request says required. Name no attack: when that creature can still make one, the battle offers it its Opportunity Attack with each melee attack whose reach is left, and it chooses one or lets it pass. Send [] when that leaves nothing to list, and always when opportunityAttackReactors is empty, for example after the mover's Disengage.";

/** SRD 5.2.1 "Difficult Terrain", which isn't cumulative. */
export const MOVEMENT_TERRAIN_INSTRUCTION =
  "A movement's path has a segment of its own for the feet in Difficult Terrain, which cost 1 extra foot each. Its difficultTerrain is areaDifficultTerrain inside an area that the areaDifficultTerrain request names, and tableTerrain in any other Difficult Terrain: rubble, undergrowth, the space of a creature that is neither Tiny nor the mover's ally, the ground of a spell that no request names, such as Entangle or Ice Storm. Anywhere else it is none. Each kind in the hole's factRequests is a field of value; leave out those that have nothing to do with the route.";

type MovementFactRequestKind = Extract<
  BattleHole,
  { readonly kind: "movement" }
>["factRequests"][number]["kind"];

/** How the table answers each fact that a movement question names by its kind. */
export const MOVEMENT_FACT_INSTRUCTIONS = {
  // SRD 5.2.1 "Moving around Other Creatures" and "Halfling Nimbleness".
  creatureSpaceTraversal:
    "factRequests creatureSpaceTraversal: if the route crosses the space of a creature in occupantIds, value.creatureSpaceTraversal is {kind: occupiedCreatureSpaceTraversal, occupiedSpaces: one {occupantId, positionId} for each such creature, destination: {kind: unoccupiedSpace, positionId}}. That space is Difficult Terrain (tableTerrain) unless the creature is Tiny or the mover's ally. The route can't end in another creature's space.",
  // SRD 5.2.1 "Level 9: Acrobatic Movement".
  acrobaticMovement:
    "factRequests acrobaticMovement: if the route goes along a wall or across a liquid by that feature, value.acrobaticMovement is {kind: acrobaticMovement, paths: those of the request's paths that the route uses, withoutFallingDuringMovement: true}.",
  // SRD 5.2.1 "Difficult Terrain" and the spells that make it.
  areaDifficultTerrain:
    "factRequests areaDifficultTerrain: its sources are the spell areas whose ground is Difficult Terrain now. If the route crosses any, value.areaDifficultTerrain is {kind: areaDifficultTerrain, sources: a copy of each source that it crosses}. A copied areaMovementDistanceDamage source also needs damageDistanceFeet, the feet moved inside that area.",
  // SRD 5.2.1 "Gust of Wind".
  directionalPersistentAreaMovement:
    "factRequests directionalPersistentAreaMovement: if the route moves closer to the caster inside one of its areas (a Line of wind), give those feet a path segment with movesCloserThroughDirectionalArea true, and value.directionalPersistentAreaMovement is a copy of that entry of areas.",
  // SRD 5.2.1 "Plant Growth" (ASSUMPTIONS A217).
  movementCostArea:
    "factRequests movementCostArea: each foot of the route inside one of its areas costs feetPerFoot feet, on foot or in the air. The battle adds that cost. If the route goes through any, value.movementCostArea is {kind: movementCostArea, crossings: one {areaId, distanceFeet} for each such area}, where distanceFeet is the feet moved inside it. Count a foot inside two areas in one of them. Undergrowth inside such an area doesn't make a segment Difficult Terrain, but anything else there, such as rubble, still does.",
  // SRD 5.2.1 "Levitate": the self-caster can move up or down as part of its move.
  controlledVerticalSuspensionMovement:
    "factRequests controlledVerticalSuspensionMovement: copy kind, effectRef, sourceCombatantId and sourceProcedureRef into value.controlledVerticalSuspensionMovement. Choose one route. When selfAltitude is offered, the caster can rise or sink without a surface as part of ordinary movement: add movementMode: selfAltitude and altitudeChange {direction: up or down, distanceFeet: positive whole feet no greater than selfAltitude.remainingFeet}; omit fixedObjectOrSurfaceWithinReach. Every segment has activity ordinary, and their total distance equals altitudeChange.distanceFeet. A descent cannot exceed selfAltitude.altitudeFeet. Both directions together spend the remaining vertical allowance this turn, as well as ordinary movement; recasting doesn't renew that allowance. This route supplies no horizontal flight. Alternatively, a fixed object or surface within reach permits climbing: omit movementMode, add fixedObjectOrSurfaceWithinReach: true, and every segment has activity climbing. When climbing changes altitude, add altitudeChange {direction: up or down, distanceFeet: at most maxAltitudeChangeFeet and no more than the feet climbed}. With no offered selfAltitude and no surface, the mover cannot move.",
  // SRD 5.2.1 "Jump" and "Long Jump".
  fixedCostMovementReplacement:
    "factRequests fixedCostMovementReplacement: this is a jump of up to maxDistanceFeet that costs movementCostFeet. value.fixedCostMovementReplacement is {kind: fixedCostMovementReplacement, landing: {kind: legalLanding, difficultTerrainAcrobatics}}, where difficultTerrainAcrobatics is notRequired, or, when the jump lands in Difficult Terrain, passed or failed for the jumper's DC 10 Dexterity (Acrobatics) check.",
  // SRD 5.2.1 "Compulsion".
  directedMove:
    "factRequests directedMove: a spell makes the mover go in the direction that its caster chose, by the safest route. value.directedMove is {kind: directedMoveSafestRouteInDirection, directionId copied from the request}.",
} as const satisfies Record<MovementFactRequestKind, string>;

/** Two ways to make one attack are two choices with the same name (issue #1218). */
export const SAME_NAME_ATTACKS_INSTRUCTION =
  "Choices with the same name differ in their subject. A weapon or an Unarmed Strike differs in attackAbility, such as a Finesse weapon with Strength or Dexterity, or in attackDamageType. A Stat Block attack differs in statBlockDamageSelection, which says for each part of its damage whether the table rolls it (rolled) or takes the printed number (static): it is offered 2 times when one part has dice, 4 times with two such parts and 8 times with three.";

/** How a regular host takes or passes an Opportunity Attack. */
export const OPPORTUNITY_ATTACK_DECISION_INSTRUCTION = `An Opportunity Attack decision (frontier.trigger opportunityAttack) has one choice for each attack the reactor can make, named by its presentation.name. To take one, send {kind: interruptDecision, holeId: decisionHole.holeId, value: {kind: resolve, responderId: the choice's subject.reactorId, choice: {kind: opportunityAttack, selection, fills: []}}}, where selection is that choice's subject without tag, actorId, command, reactorId, targetId, distanceFeet and cover. To let it pass, send value {kind: decline, responderId}. ${SAME_NAME_ATTACKS_INSTRUCTION}`;

/** SRD 5.2.1 "Retaliation" and "Hellish Rebuke". */
export const DAMAGE_TAKEN_REACTION_INSTRUCTION =
  "When hole.damageTakenReactionRequests is present, each entry names a creature that could take a Reaction to this damage, such as Retaliation or Hellish Rebuke. For each reactorId that this answer targets, or that is in its area, and for the attacker's own entry when the answer targets damageSourceId, whose spell deals damage back, if damageSourceId is within rangeFeet of it, include one damageSourceWithinReactionRange fact {reactorId, damageSourceId, sourceProcedureRef, rangeFeet, reactorCanSeeSource}; reactorCanSeeSource says whether the reactor sees it when the damage lands, which an attacker unseen for its attack roll can be, and an entry with requiresVisibleSource needs it to be true. Without the fact that Reaction isn't offered.";

/** SRD 5.2.1 "Fire Bolt". */
export const OBJECT_IGNITION_INSTRUCTION =
  "When requiresObjectIgnition is true, include one spellObjectIgnition fact {casterId, objectId, sourceProcedureRef, disposition: {kind: flammableUnattended, notFlammable or wornOrCarried}}.";

/** SRD 5.2.1 "Warding Bond", and "Life Bond" of Find Steed's steed. */
export const LINKED_EFFECT_INSTRUCTION =
  "linkedEffectFactRequests (Warding Bond) needs both facts, each a copy with the target's targetId: the first if the two wear the pair of platinum rings, the second with distanceFeet, the feet between them, instead of maxDistanceFeet. A hole with linkedEffectSeparation asks how far apart the two are: copy it with distanceFeet in the same way. For Warding Bond it reports that they are farther apart than maxDistanceFeet; if they aren't, cancel the act. For shareRegainedHitPoints (Life Bond) report any distance: within maxDistanceFeet the creature regains its share, and farther away it regains nothing.";

/** SRD 5.2.1 "Counterspell". */
export const SPELL_CAST_REACTION_INSTRUCTION =
  "Each entry of spellCastReactionRequests names a creature that could take a Reaction to the spell being cast, such as Counterspell. For each entry whose reactorId is within rangeFeet of casterId, include a copy with reactorCanSeeCaster instead of requiresVisibleCaster; if that is true, the reactor has to see the caster. Without the fact that Reaction isn't offered. Send spatialFacts [] when nobody is near enough. If the hole is open beside others, answer it first, or nobody can react.";

/** SRD 5.2.1 "Feather Fall", when a spell or feature that let a creature fly ends. */
export const GRANTED_FLIGHT_END_INSTRUCTION =
  "For a grantedFlightEndDisposition hole, value is {kind: notAloft} if the creature was on the ground, {kind: canStopFall, reason: hovering or otherMeans} if the table confirms that it can stop the fall, or {kind: cannotStopFall, reactionSpellTargetFacts}. Each entry of the hole's fallingCreatureReactionRequests names a creature that could take a Reaction to the fall, such as Feather Fall: for each one that falls itself or sees the falling creature within rangeFeet, reactionSpellTargetFacts has one {kind, reactorId, sourceProcedureRef, witness}, where witness is {kind: reactorFalls} for the one that falls and otherwise {kind: visibleCreatureFalls, fallingCreatureId, distanceFeet}. Without the fact that Reaction isn't offered. Send [] when there is none.";

/** SRD 5.2.1 "Falling [Hazard]" and "Slow Fall". */
export const FALL_DAMAGE_LANDING_INSTRUCTION =
  "For a fallDamageLanding hole, value is {kind: rawFallDamage, amount}: 1d6 for every 10 feet fallen, at most 20d6, as the table rolled it, or 0 for a shorter fall. The battle takes it off the creature's Hit Points. It applies Slow Fall, the Resistance spell, Resistance, Vulnerability, Immunity and Temporary Hit Points itself, so leave them out. It doesn't apply anything else that lowers the damage of a fall, so do that first: for example half, rounded down, after a successful check to hit water head or feet first. If the creature shares a Warding Bond and fell more than 60 feet away from the other, take the act that ends the bond first, or the two share the damage.";

/** SRD 5.2.1 "Heat Metal". */
export const OBJECT_CONTACT_INSTRUCTION =
  "When a hole has objectContact, value.targetIds lists every creature in physical contact with objectId, or none. Each fact copies sourceCombatantId, sourceProcedureRef and objectId from objectContact. Send one spellObjectPhysicalContact with targetId for each creature. requestsHoldingOrWearing: for each of them that holds or wears the object, add one spellObjectHoldingOrWearing with targetId and relation (holding or wearing); without it that creature only takes the damage and makes no save to keep hold of the object. If requiresObjectWithinRange is true, add one spellObjectWithinSpellRange with rangeFeet.";

/** What a fill answers about an object that a spell touches or ignites. */
export const OBJECT_INSTRUCTIONS = [
  OBJECT_CONTACT_INSTRUCTION,
  OBJECT_IGNITION_INSTRUCTION,
] as const;

/** SRD 5.2.1 "Dark One's Blessing", and conditions that end when the target takes damage from an ally. */
export const DAMAGE_RELATIONSHIP_INSTRUCTION =
  "For a damageRelationshipDecisions hole, answers has one {questionId, answer: true or false} for each question. enemyZeroHitPointTemporaryHitPoints (such as Dark One's Blessing): the damage drops targetId to 0 Hit Points; true if targetId is an enemy of beneficiaryId and, when the question has targetWithinFeetOfBeneficiary, within that many feet of it now. targetDamagedByCasterOrAlly: true if damageSourceId is an ally of effectSourceId.";

/** SRD 5.2.1 "Dimension Door" (ASSUMPTIONS A172). */
export const ACCOMPANIED_TELEPORTATION_INSTRUCTION =
  "For an accompaniedTeleportation hole, report where the caster teleports: actorId and sourceProcedureRef from the hole, a destinationId of the table's choosing and its distanceFeet, at most hole.maxDistanceFeet, which the caster needn't see. companion is null, or one willing creature of hole.companion.choices with its distanceFromCasterFeet, its own destinationId and that space's distanceFromDestinationFeet from the caster's. arrival is blocked when a creature is in a space one of them would arrive in or objects completely fill it: nobody teleports, the spell damages the caster and the companion, and the next holes ask for the roll and, with a companion, who takes the damage first. The caster is the source of the companion's damage: with a blocked arrival, report the facts that hole.damageTakenReactionRequests asks about the companion in this answer's spatialFacts. Otherwise arrival is clear. After a teleport that takes a creature out of a grapple's range, use Release Grapple. Each magicSuppressionTransit has one entry per active Antimagic Field, and is [] without one.";

/** SRD 5.2.1 spells.md:3943, "Misty Step", and spells.md:2388, "Find Steed", "Fey Step". */
export const TELEPORT_DESTINATION_INSTRUCTION =
  "For a teleportDestination hole, copy hole.destinationKind into value.kind: unoccupiedVisibleDestination is a space that the creature can see, and unoccupiedDestination needs no sight.";

/** SRD 5.2.1 "Simultaneous Effects" (ASSUMPTIONS A172). */
export const SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION =
  "For a simultaneousDamageOrder hole, one effect damages every creature in hole.damagedIds at the same time, and the player of hole.actorId, whose turn it is, decides who takes the damage first: value.damagedIds lists them all once, in that order. The order can matter, for example when the damage ends a Warding Bond between them.";

/** What fill_battle_hole says about Reactions to damage, and about the teleport whose blocked arrival can open one. */
export const DAMAGE_REACTION_INSTRUCTIONS = [
  DAMAGE_TAKEN_REACTION_INSTRUCTION,
  ACCOMPANIED_TELEPORTATION_INSTRUCTION,
  SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION,
] as const;

/** SRD 5.2.1 "Phantasmal Force" (ASSUMPTIONS A207). */
export const PHANTASM_REACH_INSTRUCTION =
  "When a hole has phantasmReachRequest, copy it into spatialFacts with two more fields: dangerous, true when the phantasm is of a dangerous creature or a hazard, and distanceFeet, the target's distance from it, 0 inside its area. A phantasm that is harmless or too far away can't deal damage: the fill is refused, and cancel_battle_action drops the act.";

/** The casting of SRD 5.2.1 "Major Image" (ASSUMPTIONS A218). */
export const ILLUSORY_IMAGE_SPOT_INSTRUCTION =
  "When a spellAreaChoice hole's area.kind is visibleSpotCube, an image appears that fits in a Cube with sides of area.sideFeet: value is {kind: illusoryImage, areaId, casterSightFacts}, with an areaId of the table's choosing that no other image has, and the caster's view of the spot, whose distanceFeet is at most area.rangeFeet.";

/** The move of its image. */
export const ILLUSORY_IMAGE_MOVE_INSTRUCTION =
  "When a hole has illusoryImageMoveRequest, the caster moves its image: copy it into spatialFacts with two more fields, imageDistanceFeet, how far the image is from the caster now, and newSpotDistanceFeet, how far its new spot is from the caster. If either is beyond the spell's range the fill is refused, and cancel_battle_action drops the act.";

/** What fill_battle_hole says about illusions. */
export const ILLUSION_INSTRUCTIONS = [
  PHANTASM_REACH_INSTRUCTION,
  ILLUSORY_IMAGE_SPOT_INSTRUCTION,
  ILLUSORY_IMAGE_MOVE_INSTRUCTION,
] as const;

/** A Reaction attack that waits while its target is pushed (SRD 5.2.1 "Retaliation"). */
export const IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION =
  "When hole.attack.endsReactionIfImpossible is true, this is a Reaction attack and its target may have moved since, for example by a push that came with the damage: report the true distance and cover as they are now. A distance out of the attack's reach or range, or cover total, is a valid answer: it ends the Reaction with no attack, the Reaction stays unspent, and the battle goes on.";

/** SRD 5.2.1 "Chromatic Orb" (ASSUMPTIONS A59, A179). */
export const SPELL_LEAP_INSTRUCTION =
  "When a hole has spellLeapTargetSpatialFactRequest, the spell leaps to a creature within that request's rangeFeet of previousTargetId and not behind Total Cover from it; the spellTarget fact's distanceFeet is still the caster's exact distance, and here it can exceed the spell's rangeFeet. The caster can name itself. If no other creature can be leapt to, answer the hole with noLeapTargetRequest beside it instead: copy that object as the only spatialFacts entry. The spell then ends and keeps what it did.";

/** Cleave, Horde Breaker, Superior Hunter's Prey, Deflect Attacks' redirect and the creature a Monk carries (SRD 5.2.1) once their use is chosen. */
export const NO_TARGET_INSTRUCTION =
  "When hole.acceptsDecline is true, this is the target of a use that was already chosen. If no creature can be the target, for example because the others are too far away, answer with the fill {kind: unitFeatureDecision, holeId: this hole's holeId, value: decline} instead of a target: the use counts as declined, nothing is spent on it, and the battle goes on.";

/** A readied spell whose target the table places at its release (SRD 5.2.1 "Ready [Action]"). */
export const IMPOSSIBLE_READIED_SPELL_INSTRUCTION =
  "When endsReactionIfImpossible is true in hole.spellTargetSpatialFactRequest or hole.spellObjectTargetSpatialFactRequest, a readied spell is being released: report the chosen target's distanceFeet and cover as they are now. A distance beyond rangeFeet, or cover total, is a valid answer: it ends the release with no effect, the Reaction stays unspent, the spell stays readied with its Concentration, and the battle goes on. If the caster chooses another target instead, name that one. When a spellTargetAllocation says it and no creature can be a target, the answer is value.allocations [] with spatialFacts []: it ends the release the same way.";

/** What a fill answers about a Reaction that may have become impossible. */
export const IMPOSSIBLE_REACTION_INSTRUCTIONS = [
  IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION,
  IMPOSSIBLE_READIED_SPELL_INSTRUCTION,
] as const;

/** SRD 5.2.1 "Blink" (ASSUMPTIONS A173). */
export const ETHEREAL_PHASE_INSTRUCTION =
  "When hole.turnEndEtherealPhase is present, a roll of roll.phasesOnAtLeast or higher takes the creature to the Ethereal Plane until the start of its next turn, or until the spell ends if that comes first. From there it sees the plane it left, in shades of gray, no farther than 60 feet. The table places it when it returns: in an unoccupied space of its choice that it can see within 10 feet of the space it left, or, if there is none, in the nearest unoccupied space.";

/** What fill_battle_hole says about where a creature that leaves its space arrives. */
export const ARRIVAL_INSTRUCTIONS = [
  ETHEREAL_PHASE_INSTRUCTION,
  TELEPORT_DESTINATION_INSTRUCTION,
] as const;

/** Spells for willing creatures only, such as Resistance and Haste (SRD 5.2.1). */
export const KNOWN_WILLING_INSTRUCTION =
  "When a hole has requiresKnownWillingTarget, requiresKnownWillingTargets or asksWhetherTargetIsWilling, ask whether each chosen target except the caster is willing, and if it is, include one spellTargetKnownWilling fact {casterId, targetId, sourceProcedureRef}; for a familiar's touch, casterId is the ownerId of its targetSpatialFactRequest. Without it the first two refuse the target, and with the last it makes a saving throw.";

/** A feature's targets, each with a fact of the table (SRD 5.2.1 "Bardic Inspiration", "Preserve Life", "Grapple", "Cleave", "Horde Breaker", "Deflect Attacks", "Grappler"). */
export const CHOSEN_TARGET_FACT_INSTRUCTION =
  "When a hole has targetSpatialFactRequest, include one spatialFacts entry for each chosen target that the table confirms: a copy of that request with the target's targetId added. Without it the fill is refused. Some add another field instead of targetId: carriedCreatureId for a creature that a Monk carries (willing, Large or smaller and within 5 feet), secondTargetId for the second target of Cleave or Horde Breaker (within 5 feet of the first and, for Horde Breaker, not attacked by the attacker this turn), objectId for an object, and target, a copy of value, for Dispel Magic. An attackTargetDistance request comes when a creature has moved since the hit: add distanceFeet too, the distance between the two now, even out of reach. Spiritual Weapon's target adds forcePositionId, the positionId that you gave the force, and any cover from the force. A familiar's touch adds any cover between the familiar and the target. Light's object adds size and wornOrCarried, {kind: nobody} or {kind: caster}, instead of maxSize, the largest size. When the hole has targetHearingFactRequest too, the target must see or hear the user: if it hears the user, add a copy of that request with the same targetId; if it only sees the user, state the table's sightFacts on the first entry when distance, cover, the sight line, light or obscurement could stop that.";

/** SRD 5.2.1 classes.md:6835, "Superior Hunter's Prey". */
export const SECONDARY_DAMAGE_TARGET_INSTRUCTION =
  "When a hole has visibleSecondaryDamageTargetRequest, include one copy of it with the chosen targetId and with distanceFromOriginalTargetFeet, that creature's distance from originalTargetId, instead of rangeFromOriginalTargetFeet, the most it can be. observerId must see the creature: add sightFacts when distance, cover, the sight line, light or obscurement could stop that.";

/** A spell's creatures in a Sphere around a point (SRD 5.2.1 "Mass Cure Wounds"). */
export const SPHERE_TARGETS_INSTRUCTION =
  "When a spellTargetList has sphereTargetsFactRequest, include exactly one spatialFacts entry: a copy of that request with an areaId that the table gives the Sphere and targetIds, every chosen creature, all in that one Sphere, centered on a point the caster can see within the spell's range. Without it the fill is refused.";

/** SRD 5.2.1 "Suggestion" (ASSUMPTIONS A211). */
export const SPELL_ADDRESSEE_INSTRUCTION =
  "When a spellTargetList has targetHearingFactRequest, the caster speaks to a target it can see, which must be able to hear and understand it: beside the target's spellTarget fact, include a copy of that request with the same targetId. Without it the fill is refused. The words are the table's to judge: at most 25, and what they suggest must sound achievable and not obviously deal damage to the target or its allies. On a failed save the table plays how the creature pursues it, and reports when it is done.";

/** SRD 5.2.1 "Faithful Hound" (ASSUMPTIONS A219). */
export const SOURCE_TURN_STRIKE_INSTRUCTION =
  "For a persistentAreaSourceTurnStrike hole, value is {kind: strikesEnemyWithinReach, targetId} with one of candidateTargetIds that is an enemy of the caster within reachFeet of what the spell put in areaId; {kind: noEnemyWithinReach} when there is none, or when it is inside an Antimagic Field's aura; or {kind: casterTooFarAway} when the caster is more than endsBeyondCasterFeet from it, or was at any time since the casting. Check that one first, as it ends the spell whoever is near. It strikes whenever an enemy is within reach, and the caster chooses between several.";

/** The facts of the creatures that an answer chooses: a second target, the creatures in a Sphere, one that hears the caster, or one that a spell's hound bites. */
export const CHOSEN_CREATURES_INSTRUCTIONS: readonly string[] = [
  SECONDARY_DAMAGE_TARGET_INSTRUCTION,
  SPHERE_TARGETS_INSTRUCTION,
  SPELL_ADDRESSEE_INSTRUCTION,
  SOURCE_TURN_STRIKE_INSTRUCTION,
];

/** Command, Dissonant Whispers, Fear and Turn Undead (ASSUMPTIONS A96, A116, A181). */
export const COMPELLED_ROUTE_INSTRUCTION =
  "When hole.compelledRoute is present, the creature has to move away from compelledRoute.sourceId (fact compelledFlee) or toward it (fact compelledApproach): add that field to value. value.compelledFlee is {kind: compelledFleeFastestAvailableRouteAwayFromSource}, with canGoNoFarther: true when the route ends short of its movement because it can get no farther. value.compelledApproach is {kind: compelledApproachShortestDirectRouteTowardSource, movedWithinFiveFeetOfSource}; the route ends within 5 feet of the source.";

/** A move that has nowhere to go, or an attack that a spell only allows. */
export const NOT_TAKEN_INSTRUCTION =
  "When hole.acceptsNotTaken is true, {kind: notTaken, holeId} is an answer too. For a movement it says that the creature has nowhere to go (a wall, a corner, already beside the creature it approaches) and stays where it is; one that can go part of the way moves that far instead. For a targetChoice it says that the spell makes no attack, because no creature is within reach or its caster doesn't want one.";

/** What fill_battle_hole says about pushes and other forced moves. */
export const FORCED_MOVEMENT_INSTRUCTIONS = [
  FORCED_MOVEMENT_INSTRUCTION,
  PUSH_REQUEST_INSTRUCTION,
] as const;

/** SRD 5.2.1 "Animate Dead" (ASSUMPTIONS A216). */
export const REANIMATED_CREATURES_INSTRUCTION =
  "For a reanimatedCreatures hole, a spell makes creatures out of remains. value.creatures has one entry for each creature the caster makes, at most hole.maxCreatures in all, of one form or several. Its combatantId is a new combatant id of the table's choosing, that no creature in the battle has. Its formOrdinal is that of the entry of hole.forms whose remains (bones or corpse) lie there. Its remains is {kind: combatantBody, combatantId} for a body in hole.bodyChoices, which are corpses, or {kind: otherRemains} for a pile of bones or another corpse of a Small or Medium Humanoid. Its distanceFeet is the distance of the remains from the caster, at most hole.rangeFeet. Its ammunitionStocks gives {ammunition, remaining} for each of the form's ammunitionKinds, or is []. value.initiativeRolls has {formOrdinal, d20} once for each form made: the bare d20, to which the engine adds initiativeModifier.";

/** SRD 5.2.1 "Animate Dead" (ASSUMPTIONS A216). */
export const SUMMONED_CREATURE_ORDERS_INSTRUCTION =
  "For a summonedCreatureOrders hole, a creature gives orders to creatures that its spell made. value.creatures names each one that gets them, from hole.creatureChoices, with distanceFeet, its distance from the creature that gives them, at most the choice's withinFeet. value.orders is nextTurn for what they do on their next turn alone, or untilComplete for a general order that stands until another replaces it. They replace earlier orders. A creature without orders Dodges on its turn and moves only to avoid harm.";

/** SRD 5.2.1 "Find Steed", "Giant Insect" and "Phantom Steed". */
export const SUMMONED_CREATURE_INSTRUCTION =
  "For a summonedCreaturePlacement hole, a spell brings a creature into the battle. value.combatantId is a new combatant id of the table's choosing, that no creature in the battle has; only a creature that the same caster's spell replaces can pass its id on. value.formOrdinal is the formOrdinal of one of hole.forms, as the caster chooses; a form's optionId is the spell's name for that choice. value.positionId names the unoccupied space it appears in, value.distanceFeet is that space's distance from the caster, at most hole.rangeFeet, and value.occupancy is unoccupied. With requiresCasterSight, value.casterSightFacts has the same distanceFeet. When the form has an initiativeModifier, the creature rolls an Initiative of its own: send the d20 without the modifier as value.initiativeD20. Without one, leave initiativeD20 out: its turn comes directly after its caster's.";

/** SRD 5.2.1 "Daylight" (ASSUMPTIONS A168). */
export const SUNLIGHT_AREA_INSTRUCTION =
  "For hole.area.kind pointOrObjectOriginSphere, send value.kind sunlightArea with origin {kind: point, areaId} or {kind: object, objectId, wornOrCarried: false}. The sunlight reaches radiusFeet from there, except where every line to it is blocked. For each entry of hole.spellCreatedDarknessOverlapChoices whose area it shares any of, put {kind: spellCreatedDarknessOverlapsArea, effectRef} in spellCreatedDarknessOverlaps; otherwise send [].";

/** SRD 5.2.1 "Plant Growth" (ASSUMPTIONS A217). */
export const MOVEMENT_COST_AREA_INSTRUCTION =
  "When a spellAreaChoice hole has casterMayExcludeAreas, send value.kind movementCostArea with a new areaId for the area. The caster can exclude one or more parts of any size, such as a path for its allies: those parts are not in the named area, and nor is what an Antimagic Field's aura covers.";

/** SRD 5.2.1 "Darkness" and "Daylight" (ASSUMPTIONS A168). */
export const SPELL_CREATED_LIGHT_OVERLAP_INSTRUCTION =
  "For each entry of hole.spellCreatedLightOverlapChoices whose Bright or Dim Light (for sunlight, only its Bright Light) shares any of the new Darkness's area, put {kind: spellCreatedLightOverlapsArea, effectRef} in value.spellCreatedLightOverlaps.";

/** SRD 5.2.1 "Necklace of Fireballs" (ASSUMPTIONS A169). */
export const THROWN_ITEM_AREA_INSTRUCTION =
  "When a savingThrowOutcome hole's areaInput has radiusFeet, charges are thrown off a worn item. The table picks a point within areaInput.rangeFeet of the acting creature, computes the Sphere of areaInput.radiusFeet around it, and reports every affectedTargetId; geometry is not inferred by the engine. If that point is inside an Antimagic Field, nothing detonates: report no affectedTargetIds and no objectIgnitionFacts. Nothing passes the barrier of a Resilient Sphere: a creature inside one can only pick a point in there with it, and only what is in there is affected.";

/** SRD 5.2.1 "Javelin of Lightning" (ASSUMPTIONS A170). */
export const THROWN_BOLT_AREA_INSTRUCTION =
  "When a savingThrowOutcome hole's areaInput has lineToTarget, a weapon is thrown as a bolt. Use the acting creature as originAnchorId. The table picks a target within areaInput.lineToTarget.targetRangeFeet of it, which can be a creature, an object or a location, computes the Line of areaInput.lineToTarget.widthFeet between the two, and reports every creature in the Line except the acting creature as affectedTargetIds, a target creature included; geometry is not inferred by the engine. Report no affectedTargetIds and no outcomes when no creature is in the Line: no damage is then asked for, and the bolt is spent all the same. Name only creatures that hole.targetIds lists: the bolt reaches nobody inside an Antimagic Field or on the other side of a Resilient Sphere's barrier, and a creature inside one can only pick a target in there with it. A target object is the table's to damage, if the bolt reaches it: it fails the save and takes the same roll as the creatures or, when there are none, a roll of the table's own (4d6 Lightning for a Javelin of Lightning).";

/** What fill_battle_hole says about areas that ask for more than a place. */
export const SPELL_AREA_INSTRUCTIONS = [
  MOVEMENT_COST_AREA_INSTRUCTION,
  SUNLIGHT_AREA_INSTRUCTION,
  SPELL_CREATED_LIGHT_OVERLAP_INSTRUCTION,
  THROWN_ITEM_AREA_INSTRUCTION,
  THROWN_BOLT_AREA_INSTRUCTION,
] as const;

/** What fill_battle_hole says about a walk, a flight that ends, and a fall. */
export const WALK_INSTRUCTIONS: readonly string[] = [
  OPPORTUNITY_ATTACK_REACH_INSTRUCTION,
  OPPORTUNITY_ATTACK_DECISION_INSTRUCTION,
  STOPPED_WALK_INSTRUCTION,
  MOVEMENT_TERRAIN_INSTRUCTION,
  ...Object.values(MOVEMENT_FACT_INSTRUCTIONS),
  COMPELLED_ROUTE_INSTRUCTION,
  GRANTED_FLIGHT_END_INSTRUCTION,
  FALL_DAMAGE_LANDING_INSTRUCTION,
];

/** What fill_battle_hole says about the creatures that spells bring or make. */
export const SUMMONED_CREATURES_INSTRUCTIONS = [
  SUMMONED_CREATURE_INSTRUCTION,
  REANIMATED_CREATURES_INSTRUCTION,
  SUMMONED_CREATURE_ORDERS_INSTRUCTION,
] as const;
