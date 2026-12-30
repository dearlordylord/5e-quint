// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ENCLOSING_BARRIER
//
// Which acts would have to pass a spell's barrier (ASSUMPTIONS.md A175). The
// target choices already leave out the creatures it keeps apart; this decides
// the acts whose subject names the creature, and checks what the fills reach.
import { Match, Struct } from "effect";
import type {
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleRuntimeCommand,
  BattleSubject,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  fillCreatureIds,
  subjectOwnTurnActorId,
} from "./away-from-battlefield.ts";
import { SEARCH_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  barrierSeparates,
  combatantIsEnclosed,
  creatureIsEnclosed,
} from "./enclosing-barrier.ts";
import type { spellAreaChoiceHole } from "./spells-targeting.ts";

/**
 * What an act needs that a barrier can keep it from: to pass the barrier around
 * its actor or its target ("crossing"), to get from its doer to the creature it
 * names ("contact"), or nothing (null).
 */
type BarrierNeed = "crossing" | "contact" | null;

const RUNTIME_NEEDS = {
  startTurn: null,
  endTurn: null,
  endConcentration: null,
  endOngoingFeature: null,
  endMistCloudFormWithBonusAction: null,
  startSpellCasting: null,
  continueSpellCasting: null,
  move: null,
  standFromProne: null,
  dropProne: null,
  detachFromCreature: null,
  mountCreature: "contact",
  // A barrier around the rider or its mount has ended the ride (A213).
  dismount: null,
  moveMount: null,
  directMount: null,
  standMountFromProne: null,
  saveToStayMounted: null,
  // Its targets are the ones that no barrier keeps from it.
  takeStatBlockBonusAction: null,
  // A barrier between the two has kept the Hit Points from it already.
  shareRegainedHitPoints: null,
  escapeGrappleWithMovement: null,
  // The table knows which objects are in the barrier with the creature.
  interactWithObject: null,
  pickUpHeldWeapon: null,
  pickUpWeaponToCarry: null,
  changeWeaponAfterAttack: null,
  consumeHeldPotion: null,
  activateHeldItemCharge: null,
  // These saves list only the creatures on the thrower's side of a barrier.
  throwWornItemCharges: null,
  throwWeaponAsBolt: null,
  rollHeldItemDestruction: null,
  changeWeaponGrip: null,
  exchangeSpellSlotForFeatureUse: null,
  releaseReadiedSpell: null,
  releaseReadiedMovement: null,
  releaseReadiedAction: null,
  releaseReadiedAttack: "contact",
  reportReadyTrigger: null,
  reportEmanationAuraMembers: null,
  reportLightExposure: null,
  castTriggeredReactionSpell: null,
  releaseGrapple: null,
  opportunityAttack: "contact",
  retaliationAttack: "contact",
  // Its choice is offered only when no barrier keeps the two apart.
  retaliationDamage: null,
  // An area outside doesn't affect the creature the barrier protects from it.
  persistentAreaSaveConditionSave: "crossing",
  persistentAreaSaveConditionEscapeSave: "crossing",
  persistentAreaSaveCompositeSave: "crossing",
  persistentAreaSaveDamageSave: "crossing",
  directionalPersistentAreaSave: "crossing",
  movableZoneSave: "crossing",
  // An enclosed creature can't steer what its spell left outside.
  directionalPersistentAreaDirectionChange: "crossing",
  movableZoneReposition: "crossing",
  movableZoneRam: "crossing",
  designateDirectedMove: "crossing",
  moveIllusoryImage: "crossing",
  persistentAreaSaveDamageExit: null,
  endPersistentAreaSaveDamageForEnvironment: null,
  endPersistentAreaSaveConditionEscapeForDeparture: null,
  endPersistentAreaSaveConditionEscapeForAreaRemoval: null,
  endPersistentAreaTraitForEnvironment: null,
  endBurningForEnvironment: null,
  endAttachment: null,
  linkedDefenseResistanceDamageShareSeparation: null,
  releaseSpellCreatedHeldObject: null,
  protectionRelevantEffectSave: null,
  creatureTypeProtectionConditionAttempt: "contact",
  creatureTypeProtectionPossessionAttempt: "contact",
  fixedCostMovementReplacement: null,
  grantedAreaSaveDamageAction: null,
  replaceSelfTransformationMode: null,
  executeCompelledGrovel: null,
  executeCompelledDrop: null,
  executeCompelledApproach: null,
  executeCompelledFlee: null,
  executeDirectedMove: null,
  controlledVerticalSuspensionAltitudeControl: "contact",
  resolveFallDamageLanding: null,
  resolveGrantedFlightEnd: null,
  // The table's report of what the creature did, not the caster's act on it.
  completeSuggestedActivity: null,
  // The report itself leaves out the creatures behind a barrier.
  reportSoundlessAreaOccupants: null,
  // A creature learns it by sight too, as things pass through the image.
  reportIllusoryImageDiscerners: null,
  // Physical membership reports stay possible when a creature is enclosed.
  reportCreatureTypeWardedAreaOccupants: null,
  creatureTypeWardedAreaCrossingSave: "crossing",
  // The phantasm is in the creature's mind, on its side of the barrier.
  dealPhantasmDamage: null,
  // The question leaves out the creatures behind a barrier.
  orderSummonedCreatures: null,
  // The damage follows from a hit that reached the creature.
  resolveMeleeHitRetaliatoryDamage: null,
  creatureFalls: null,
} as const satisfies Record<BattleRuntimeCommand, BarrierNeed>;

type SubjectCreatureKey<Subject = BattleSubject> = Subject extends BattleSubject
  ? {
      [Key in keyof Subject]-?: Subject[Key] extends CombatantId ? Key : never;
    }[keyof Subject]
  : never;

/**
 * The part each creature that a subject names takes in the act: it acts, for a
 * Reaction in place of the turn's creature; the act is on it or goes through
 * it; or the act is only about it (null).
 */
const SUBJECT_CREATURE_ROLES = {
  actorId: null,
  reactorId: "doer",
  readiedActorId: "doer",
  readiedSpellCasterId: "doer",
  readiedMovementActorId: "doer",
  targetId: "other",
  familiarId: "other",
  companionId: "other",
  mountId: "other",
  sourceCombatantId: "other",
  effectOwnerId: null,
  originId: null,
  creatureId: null,
  retaliatorId: null,
  fallingCreatureId: null,
} as const satisfies Record<SubjectCreatureKey, "doer" | "other" | null>;

/** Why a barrier keeps the subject's creature from this act, or null. */
export function enclosingBarrierSubjectIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const otherIds = subjectCreatureIds(subject, "other");
  const isBlocked = Match.value(subjectNeed(subject)).pipe(
    Match.when(null, () => false),
    Match.when("crossing", () =>
      [subject.actorId, ...otherIds].some((id) =>
        combatantIsEnclosed(state, id),
      ),
    ),
    Match.when("contact", () =>
      otherIds.some((id) =>
        barrierSeparates(state, subjectDoerId(subject), id),
      ),
    ),
    Match.exhaustive,
  );
  return isBlocked ? "Nothing passes the barrier around a creature." : null;
}

function subjectNeed(subject: BattleSubject): BarrierNeed {
  return subject.tag === "runtimeCommand"
    ? RUNTIME_NEEDS[subject.command]
    : "contact";
}

/** The creatures the subject itself names in this part of the act. */
function subjectCreatureIds(
  subject: BattleSubject,
  role: "doer" | "other",
): readonly CombatantId[] {
  const named: Partial<Record<SubjectCreatureKey, CombatantId>> = subject;
  return Struct.keys(SUBJECT_CREATURE_ROLES).flatMap((key) => {
    const id = named[key];
    return SUBJECT_CREATURE_ROLES[key] === role && id !== undefined ? [id] : [];
  });
}

function subjectDoerId(subject: BattleSubject): CombatantId {
  return subjectCreatureIds(subject, "doer")[0] ?? subject.actorId;
}

/**
 * The spells that leave an area behind, which affects creatures later. Light
 * passes a barrier, so Daylight isn't one of them.
 */
const LASTING_AREA_PROCEDURES: Readonly<
  Record<
    | Exclude<
        Parameters<typeof spellAreaChoiceHole>[0]["procedure"],
        "sunlightEmission"
      >
    | "directionalPersistentArea"
    | "persistentAreaSaveCondition",
    true
  >
> = {
  areaMovementDistanceDamage: true,
  creatureTypeWardedArea: true,
  directionalPersistentArea: true,
  magicalDarknessPointOrigin: true,
  magicSuppressionEmanation: true,
  persistentAreaSaveComposite: true,
  persistentAreaSaveCondition: true,
  persistentAreaSaveConditionEscape: true,
  persistentAreaSaveDamage: true,
  persistentAreaTrait: true,
  repeatableAreaSaveDamage: true,
  soundlessArea: true,
  movementCostArea: true,
  illusoryImage: true,
};

/**
 * Whether a barrier around the caster keeps it from putting the spell's area
 * down outside. An Emanation from the caster stays in the barrier with it.
 */
export function enclosedCasterCannotPlaceArea(
  caster: BattleCreatureState,
  invocation: BattleExecutableSpellInvocation,
): boolean {
  return (
    creatureIsEnclosed(caster) &&
    invocation.procedure in LASTING_AREA_PROCEDURES &&
    !(
      "targeting" in invocation &&
      invocation.targeting.kind === "selfOriginEmanation"
    )
  );
}

/**
 * Why the fills reach a creature through a barrier, or null. A Search only sees
 * or hears its creature, and a barrier stops neither.
 */
export function enclosingBarrierFillIssue(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
}): string | null {
  const { state, subject, fills } = input;
  const ownTurnActorId = subjectOwnTurnActorId(subject);
  // What affects other creatures as a turn starts or ends can come from an area
  // that its caster, enclosed since, left outside.
  const isReached = (id: CombatantId) =>
    ownTurnActorId === null
      ? !barrierSeparates(state, subjectDoerId(subject), id)
      : !combatantIsEnclosed(state, id);
  return fills
    .filter(({ holeId }) => holeId !== SEARCH_TARGET_HOLE_ID)
    .flatMap((fill) =>
      fillCreatureIds(fill, ownTurnActorId === null ? [] : [ownTurnActorId]),
    )
    .every(isReached)
    ? null
    : "Nothing passes the barrier around a creature to target or affect another.";
}
