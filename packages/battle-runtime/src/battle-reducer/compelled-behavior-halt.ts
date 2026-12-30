// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-command-halt-grovel
// KERNEL-COVERAGE: runtime-owner BATTLE.COMMAND.OPTION_AND_NEXT_TURN

import { movementFeet, type Round } from "@dnd/shared/types";
import type {
  BattleCompelledHaltTurnSuppression,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleRuntimeCommand,
  BattleSubject,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { currentActorHadTurnAsMount } from "./mounted-combat.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import {
  effectiveMovementSpeed,
  representedMovementSpeedKinds,
} from "./movement-speed.ts";

export function applyCompelledHaltAtTurnStart(state: BattleState): BattleState {
  const actorId = currentActorId(state);
  const compelledHalt = compelledHaltTurnSuppressionForActor(
    state.combatants,
    actorId,
    state.initiative.round,
  );
  if (compelledHalt === null) return state;

  return {
    ...state,
    combatants: combatantsWithCompelledHaltMovementSpent(state, actorId),
    currentTurnResources: {
      ...state.currentTurnResources,
      actionResources: [],
      currentHasBonusAction: false,
      compelledHalt,
    },
  };
}

/**
 * Whether the current turn has neither a move nor an action: a compelled
 * creature halts, or a mount moved and acted on its rider's turn instead.
 */
export function turnHasNoMoveOrAction(state: BattleState): boolean {
  return (
    state.currentTurnResources.compelledHalt !== null ||
    currentActorHadTurnAsMount(state)
  );
}

/** Why the current turn, which has neither, keeps this subject back, or null. */
export function turnSuppressionIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  if (
    battleSubjectActorId(subject) !== currentActorId(state) ||
    !turnHasNoMoveOrAction(state) ||
    !subjectSuppressedByCompelledHalt(subject)
  ) {
    return null;
  }
  return state.currentTurnResources.compelledHalt === null
    ? "A controlled mount moves and acts on its rider's turn, not on its own."
    : "The compelled halt behavior suppresses Movement, Actions, and Bonus Actions for this turn.";
}

function compelledHaltTurnSuppressionForActor(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  round: Round,
): BattleCompelledHaltTurnSuppression | null {
  const actor = combatants.get(actorId);
  const halted =
    actor?.activeEffects.some(
      (effect) =>
        effect.kind === "compelledNextTurnBehavior" &&
        effect.option === "halt" &&
        effect.expiresAt.combatantId === actorId &&
        effect.expiresAt.round === round,
    ) ?? false;
  return halted ? { kind: "compelledHalt" } : null;
}

function combatantsWithCompelledHaltMovementSpent(
  state: BattleState,
  actorId: CombatantId,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) return state.combatants;

  const spentFeet = Math.max(
    Number(actor.movementSpentFeet),
    ...representedMovementSpeedKinds(state, actor).map((kind) =>
      Number(effectiveMovementSpeed(state, actor, kind)),
    ),
  );

  return new Map(state.combatants).set(actorId, {
    ...actor,
    movementSpentFeet: movementFeet(spentFeet),
  });
}

const COMPELLED_HALT_SUPPRESSES_RUNTIME_COMMAND = {
  startTurn: false,
  endTurn: false,
  endConcentration: false,
  endOngoingFeature: false,
  startSpellCasting: false,
  continueSpellCasting: false,
  move: true,
  standFromProne: true,
  // The monster pays for it with its movement.
  detachFromCreature: true,
  // ASSUMPTIONS.md A52: "doesn't move" also rules out Dropping Prone.
  dropProne: true,
  mountCreature: true,
  dismount: true,
  // Its mount moves and acts only as the rider directs it on its turn.
  moveMount: true,
  directMount: true,
  standMountFromProne: true,
  saveToStayMounted: false,
  takeStatBlockBonusAction: true,
  shareRegainedHitPoints: false,
  // The escape is paid for with movement.
  escapeGrappleWithMovement: true,
  // "doesn't move and takes no action": with neither a move nor an action,
  // there is none to interact with an object during (SRD 5.2.1 "Your Turn").
  interactWithObject: true,
  pickUpHeldWeapon: true,
  pickUpWeaponToCarry: true,
  // With no action there is no attack, so no weapon change after one.
  changeWeaponAfterAttack: true,
  consumeHeldPotion: true,
  endMistCloudFormWithBonusAction: true,
  activateHeldItemCharge: true,
  throwWornItemCharges: true,
  throwWeaponAsBolt: true,
  // The item rolls, not the creature.
  rollHeldItemDestruction: false,
  // Changing grip is neither a move nor an action (ASSUMPTIONS.md A65).
  changeWeaponGrip: false,
  // A Spell Slot exchange takes no action and no move (Wild Resurgence).
  exchangeSpellSlotForFeatureUse: false,
  releaseReadiedSpell: false,
  releaseReadiedMovement: false,
  reportReadyTrigger: false,
  reportEmanationAuraMembers: false,
  reportLightExposure: false,
  reportCreatureTypeWardedAreaOccupants: false,
  reportSoundlessAreaOccupants: false,
  reportIllusoryImageDiscerners: false,
  releaseReadiedAction: false,
  releaseReadiedAttack: false,
  castTriggeredReactionSpell: false,
  releaseGrapple: false,
  opportunityAttack: false,
  retaliationAttack: false,
  retaliationDamage: false,
  persistentAreaSaveConditionSave: false,
  persistentAreaSaveConditionEscapeSave: false,
  persistentAreaSaveCompositeSave: false,
  persistentAreaSaveDamageSave: false,
  endPersistentAreaSaveDamageForEnvironment: false,
  endPersistentAreaSaveConditionEscapeForDeparture: false,
  endPersistentAreaSaveConditionEscapeForAreaRemoval: false,
  directionalPersistentAreaSave: false,
  directionalPersistentAreaDirectionChange: false,
  movableZoneSave: false,
  persistentAreaSaveDamageExit: false,
  movableZoneReposition: false,
  movableZoneRam: false,
  releaseSpellCreatedHeldObject: false,
  protectionRelevantEffectSave: false,
  creatureTypeWardedAreaCrossingSave: false,
  creatureTypeProtectionConditionAttempt: false,
  creatureTypeProtectionPossessionAttempt: false,
  endPersistentAreaTraitForEnvironment: false,
  endBurningForEnvironment: false,
  endAttachment: false,
  linkedDefenseResistanceDamageShareSeparation: false,
  completeSuggestedActivity: false,
  fixedCostMovementReplacement: true,
  grantedAreaSaveDamageAction: false,
  dealPhantasmDamage: false,
  orderSummonedCreatures: true,
  moveIllusoryImage: false,
  replaceSelfTransformationMode: true,
  executeCompelledGrovel: false,
  executeCompelledDrop: false,
  executeCompelledApproach: false,
  executeCompelledFlee: false,
  designateDirectedMove: true,
  executeDirectedMove: true,
  controlledVerticalSuspensionAltitudeControl: true,
  resolveFallDamageLanding: false,
  resolveGrantedFlightEnd: false,
  resolveMeleeHitRetaliatoryDamage: false,
  creatureFalls: false,
} as const satisfies Record<BattleRuntimeCommand, boolean>;

const COMPELLED_HALT_SUPPRESSES_SUBJECT_TAG = {
  action: true,
  actionSpell: true,
  bonusAction: true,
  bonusActionDashSpell: true,
  bonusActionSpell: true,
  bonusActionStandardAction: true,
  companionLifecycle: true,
  druidWildShape: true,
  spawnedCompanionSharedSenses: true,
  spawnedCompanionTouchSpellProxy: true,
  monkFocusFlurryOfBlowsStrike: true,
  monkFocusOption: true,
  companionAttack: true,
  attackActionOffHandAttack: true,
  unitFeature: true,
  unitFeatureHeldWeaponActivation: true,
} as const satisfies Record<
  Exclude<BattleSubject["tag"], "runtimeCommand">,
  boolean
>;

function subjectSuppressedByCompelledHalt(subject: BattleSubject): boolean {
  return subject.tag === "runtimeCommand"
    ? COMPELLED_HALT_SUPPRESSES_RUNTIME_COMMAND[subject.command]
    : COMPELLED_HALT_SUPPRESSES_SUBJECT_TAG[subject.tag];
}
