// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIST_CLOUD_FORM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mist-cloud-form
//
// What a creature that a spell or a potion turned into a misty cloud can't do.
// RAW: .references/srd-5.2.1/spells.md, "Gaseous Form" ("The target can't talk
// or manipulate objects, and any objects it was carrying or holding can't be
// dropped, used, or otherwise interacted with. Finally, the target can't attack
// or cast spells."). ASSUMPTIONS A174 says where the lines fall.
import { Match } from "effect";
import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleRuntimeCommand,
  BattleSubject,
} from "../battle-subjects.ts";
import {
  characterProcedureBinding,
  unitSupportProfileKind,
} from "../character-execution-queries.ts";
import {
  creatureRetainedSpellProcedureExecution,
  creatureSpellProcedure,
} from "../creature-spell-procedure.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";

/** What a misty cloud can't do, or null for what it can. */
type Forbidden =
  | "attack"
  | "castSpell"
  | "handleObjects"
  | "moveOtherwise"
  | null;

const MESSAGES = {
  attack: "A creature in the form of a misty cloud can't attack.",
  castSpell: "A creature in the form of a misty cloud can't cast spells.",
  handleObjects:
    "A creature in the form of a misty cloud can't handle or use objects.",
  moveOtherwise: "A creature in the form of a misty cloud can only fly.",
} as const satisfies Record<Exclude<Forbidden, null>, string>;

type RuntimeCommandSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand" }
>;

/** Why its misty form keeps a creature from doing this, or null. */
export function mistCloudFormSubjectIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const forbidden = subjectDoers(subject).some((doerId) =>
    creatureIsMistCloud(state.combatants.get(doerId)),
  )
    ? forbiddenToMistCloud(state, subject)
    : null;
  return forbidden === null ? null : MESSAGES[forbidden];
}

/**
 * Whether a creature's misty form keeps it from this use of a spell: casting
 * one, or making an attack or handling an object that an earlier casting gave.
 */
export function mistCloudFormForbidsSpellAct(
  actor: Parameters<typeof creatureIsMistCloud>[0],
  invocation: BattleExecutableSpellInvocation,
): boolean {
  return creatureIsMistCloud(actor) && forbiddenSpellAct(invocation) !== null;
}

/** The creatures whose own form decides, which for a Reaction is its taker's. */
function subjectDoers(subject: BattleSubject): readonly CombatantId[] {
  if (subject.tag === "companionAttack")
    return [subject.actorId, subject.familiarId];
  if (subject.tag !== "runtimeCommand") return [subject.actorId];
  if (subject.command === "releaseReadiedSpell")
    return [subject.readiedSpellCasterId];
  return "reactorId" in subject ? [subject.reactorId] : [subject.actorId];
}

function forbiddenToMistCloud(
  state: BattleState,
  subject: BattleSubject,
): Forbidden {
  return Match.value(subject).pipe(
    Match.withReturnType<Forbidden>(),
    Match.discriminatorsExhaustive("tag")({
      action: ({ action }) => FORBIDDEN_ACTIONS[action],
      companionAttack: () => "attack",
      attackActionOffHandAttack: () => "attack",
      bonusAction: (value) =>
        value.action !== "statBlockActionOption" ||
        value.standardAction === "attack"
          ? "attack"
          : null,
      bonusActionStandardAction: () => null,
      monkFocusOption: ({ option }) =>
        option === "flurryOfBlows" ? "attack" : null,
      monkFocusFlurryOfBlowsStrike: () => "attack",
      actionSpell: (value) => forbiddenSpellSubject(state, value),
      bonusActionSpell: (value) => forbiddenSpellSubject(state, value),
      bonusActionDashSpell: (value) => forbiddenSpellSubject(state, value),
      unitFeature: (value) =>
        replacesAnAttack(state, value) ? "attack" : null,
      unitFeatureHeldWeaponActivation: () => "handleObjects",
      druidWildShape: () => null,
      companionLifecycle: () => null,
      spawnedCompanionSharedSenses: () => null,
      spawnedCompanionTouchSpellProxy: () => "castSpell",
      runtimeCommand: (value) => forbiddenRuntimeOperation(state, value),
    }),
  );
}

const FORBIDDEN_ACTIONS = {
  attack: "attack",
  multiattack: "attack",
  // Both are options of an Unarmed Strike.
  grapple: "attack",
  shove: "attack",
  dash: null,
  disengage: null,
  dodge: null,
  helpAttack: null,
  helpAbilityCheck: null,
  hide: null,
  ready: null,
  search: null,
  escapeGrapple: null,
  escapeSpellRestraint: null,
  shakeAwakeFromStagedCondition: null,
  shakeAwakeFromAreaControl: null,
  stanchWound: null,
  studyPhantasm: null,
  studyIllusoryImage: null,
  detachCreature: null,
  extinguishFire: null,
  endMistCloudForm: null,
  rollEnclosingBarrier: null,
} as const satisfies Record<
  Extract<BattleSubject, { readonly tag: "action" }>["action"],
  Forbidden
>;

function forbiddenSpellSubject(
  state: BattleState,
  {
    actorId,
    procedureRef,
  }: {
    readonly actorId: CombatantId;
    readonly procedureRef: BattleProcedureExecutionRef;
  },
): Forbidden {
  const actor = state.combatants.get(actorId);
  const invocation =
    actor === undefined
      ? undefined
      : creatureSpellProcedure(actor, procedureRef);
  return invocation === undefined ? null : forbiddenSpellAct(invocation);
}

function forbiddenSpellAct(
  invocation: BattleExecutableSpellInvocation,
): Forbidden {
  if (spellActOfEarlierCasting(invocation)) {
    if (invocation.procedure === "spellCreatedHeldObjectReEvoke")
      return "handleObjects";
    return "attackKind" in invocation ? "attack" : null;
  }
  return "castSpell";
}

/** Moving lights and repeating a spell's effect cast nothing. */
function spellActOfEarlierCasting(
  invocation: BattleExecutableSpellInvocation,
): boolean {
  return (
    !spellInvocationIsSpellcasting(invocation) ||
    (invocation.procedure === "movableLightManifestation" &&
      invocation.operation !== "create")
  );
}

/** Whether the feature takes the place of an attack of the Attack action. */
function replacesAnAttack(
  state: BattleState,
  {
    actorId,
    procedureRef,
  }: Extract<BattleSubject, { readonly tag: "unitFeature" }>,
): boolean {
  const actor = state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") return false;
  const procedure = characterProcedureBinding(
    actor.origin.execution,
    procedureRef,
  )?.procedure;
  if (procedure?.kind === "unitFeature")
    return procedure.execution.kind === "attackActionAreaSaveDamageReplacement";
  return (
    procedure?.kind === "unitSupportProfile" &&
    unitSupportProfileKind(procedure.execution) ===
      "attackActionAreaSaveDamageReplacement"
  );
}

function forbiddenRuntimeOperation(
  state: BattleState,
  subject: RuntimeCommandSubject,
): Forbidden {
  if (subject.command === "releaseReadiedSpell")
    return readiedSpellAttacks(state, subject) ? "attack" : null;
  if (subject.command === "releaseReadiedAction") {
    const held = state.readiedResponses.get(subject.reactorId)?.response;
    return held?.kind === "action"
      ? forbiddenToMistCloud(state, held.subject)
      : null;
  }
  return FORBIDDEN_RUNTIME_COMMANDS[subject.command];
}

/** A readied spell is already cast, but its release can make an attack. */
function readiedSpellAttacks(
  state: BattleState,
  {
    readiedSpellCasterId: casterId,
    procedureRef,
  }: Extract<
    RuntimeCommandSubject,
    { readonly command: "releaseReadiedSpell" }
  >,
): boolean {
  const caster = state.combatants.get(casterId);
  const execution =
    caster === undefined
      ? undefined
      : creatureRetainedSpellProcedureExecution(caster, procedureRef);
  return execution !== undefined && "attackKind" in execution;
}

const FORBIDDEN_RUNTIME_COMMANDS = {
  startTurn: null,
  endTurn: null,
  endConcentration: null,
  endOngoingFeature: null,
  endMistCloudFormWithBonusAction: null,
  startSpellCasting: "castSpell",
  continueSpellCasting: "castSpell",
  move: null,
  standFromProne: null,
  detachFromCreature: null,
  dropProne: null,
  escapeGrappleWithMovement: null,
  interactWithObject: "handleObjects",
  pickUpHeldWeapon: "handleObjects",
  pickUpWeaponToCarry: "handleObjects",
  changeWeaponAfterAttack: "handleObjects",
  consumeHeldPotion: "handleObjects",
  activateHeldItemCharge: "handleObjects",
  throwWornItemCharges: "handleObjects",
  throwWeaponAsBolt: "attack",
  // The item rolls, not the creature.
  rollHeldItemDestruction: null,
  changeWeaponGrip: "handleObjects",
  exchangeSpellSlotForFeatureUse: null,
  releaseReadiedMovement: null,
  reportReadyTrigger: null,
  reportEmanationAuraMembers: null,
  reportCreatureTypeWardedAreaOccupants: null,
  creatureTypeWardedAreaCrossingSave: null,
  reportSoundlessAreaOccupants: null,
  reportIllusoryImageDiscerners: null,
  reportLightExposure: null,
  releaseReadiedAttack: "attack",
  castTriggeredReactionSpell: "castSpell",
  releaseGrapple: null,
  opportunityAttack: "attack",
  retaliationAttack: "attack",
  // Storm's Thunder is neither an attack nor a spell.
  retaliationDamage: null,
  persistentAreaSaveConditionSave: null,
  persistentAreaSaveConditionEscapeSave: null,
  persistentAreaSaveCompositeSave: null,
  persistentAreaSaveDamageSave: null,
  endPersistentAreaSaveDamageForEnvironment: null,
  endPersistentAreaSaveConditionEscapeForDeparture: null,
  endPersistentAreaSaveConditionEscapeForAreaRemoval: null,
  directionalPersistentAreaSave: null,
  directionalPersistentAreaDirectionChange: null,
  movableZoneSave: null,
  persistentAreaSaveDamageExit: null,
  movableZoneReposition: null,
  movableZoneRam: null,
  releaseSpellCreatedHeldObject: "handleObjects",
  protectionRelevantEffectSave: null,
  creatureTypeProtectionConditionAttempt: null,
  creatureTypeProtectionPossessionAttempt: null,
  endPersistentAreaTraitForEnvironment: null,
  endBurningForEnvironment: null,
  dealPhantasmDamage: null,
  orderSummonedCreatures: null,
  moveIllusoryImage: null,
  endAttachment: null,
  linkedDefenseResistanceDamageShareSeparation: null,
  completeSuggestedActivity: null,
  // A jump is another method of movement than its Fly Speed.
  fixedCostMovementReplacement: "moveOtherwise",
  mountCreature: "moveOtherwise",
  // It is off its mount already, and a mount isn't the one who does these.
  dismount: null,
  moveMount: null,
  standMountFromProne: null,
  directMount: null,
  saveToStayMounted: null,
  // They are neither attacks nor spells.
  takeStatBlockBonusAction: null,
  shareRegainedHitPoints: null,
  grantedAreaSaveDamageAction: null,
  replaceSelfTransformationMode: null,
  executeCompelledGrovel: null,
  executeCompelledDrop: null,
  executeCompelledApproach: null,
  executeCompelledFlee: null,
  designateDirectedMove: null,
  executeDirectedMove: null,
  controlledVerticalSuspensionAltitudeControl: null,
  resolveGrantedFlightEnd: null,
  resolveFallDamageLanding: null,
  resolveMeleeHitRetaliatoryDamage: null,
  creatureFalls: null,
} as const satisfies Record<
  Exclude<BattleRuntimeCommand, "releaseReadiedSpell" | "releaseReadiedAction">,
  Forbidden
>;
