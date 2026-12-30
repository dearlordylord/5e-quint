// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ROLLED_TURN_BEHAVIOR
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-confusion
import { Match } from "effect";

import type { BattleState } from "../battle-state-execution.ts";
import {
  sameBattleSubject,
  type BattleRuntimeCommand,
  type BattleSubject,
} from "../battle-subjects.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { boundPersistentAreaSaveDamageEffectForArea } from "./persistent-area-save-damage-binding.ts";
import {
  currentRolledTurnBehavior,
  rolledTurnBehaviorLabel,
} from "./rolled-turn-behavior.ts";

/**
 * Why the current actor's roll for its turn rules a subject out, or null. A
 * subject that Battle is already partway through goes on: the attack a roll
 * allows is spent before its Reactions are settled.
 */
export function rolledTurnBehaviorSuppressionIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const rolled = currentRolledTurnBehavior(state);
  if (
    rolled === null ||
    battleSubjectActorId(subject) !== currentActorId(state) ||
    subjectIsBeingContinued(state, subject)
  ) {
    return null;
  }
  const part = turnPart(state, subject);
  const allowed = Match.value(rolled.kind).pipe(
    Match.when("creatureChooses", () => true),
    Match.when("noMovementOrAction", () => part === "neither"),
    Match.when(
      "moveInRolledDirection",
      () => part === "neither" || part === "move",
    ),
    Match.when(
      "oneMeleeAttackAgainstRandomCreature",
      () =>
        part === "neither" ||
        part === "weaponChange" ||
        (part === "attack" && !state.currentTurnResources.actionTakenThisTurn),
    ),
    Match.exhaustive,
  );
  return allowed
    ? null
    : `The creature rolled to ${rolledTurnBehaviorLabel(rolled)} this turn.`;
}

export function subjectIsBeingContinued(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  const phase = state.subjectResolutionPhase;
  return (
    phase.kind === "subjectContinuation" &&
    sameBattleSubject(phase.subject, subject)
  );
}

/**
 * The part of a turn a subject takes up. A `weaponChange` is the one the
 * turn's attack gives. `action` also covers what a turn without an action rules
 * out, and `neither` what the creature may do whatever it rolled.
 */
type TurnPart = "move" | "attack" | "weaponChange" | "action" | "neither";

const TURN_PART_BY_RUNTIME_SUBJECT = {
  startTurn: "neither",
  endTurn: "neither",
  endConcentration: "neither",
  endOngoingFeature: "neither",
  startSpellCasting: "action",
  continueSpellCasting: "action",
  move: "move",
  escapeGrappleWithMovement: "move",
  detachFromCreature: "move",
  executeDirectedMove: "move",
  designateDirectedMove: "action",
  standFromProne: "move",
  // ASSUMPTIONS.md A52: "doesn't move" also rules out Dropping Prone.
  dropProne: "action",
  mountCreature: "move",
  dismount: "move",
  // A creature that rolled what it does directs nobody.
  moveMount: "action",
  directMount: "action",
  standMountFromProne: "action",
  saveToStayMounted: "neither",
  takeStatBlockBonusAction: "action",
  shareRegainedHitPoints: "neither",
  // With no action there is none to interact with an object during (SRD 5.2.1
  // "Your Turn").
  interactWithObject: "action",
  pickUpHeldWeapon: "action",
  pickUpWeaponToCarry: "action",
  changeWeaponAfterAttack: "weaponChange",
  consumeHeldPotion: "action",
  endMistCloudFormWithBonusAction: "action",
  activateHeldItemCharge: "action",
  throwWornItemCharges: "action",
  throwWeaponAsBolt: "action",
  // The item rolls, not the creature.
  rollHeldItemDestruction: "neither",
  // Changing grip is neither a move nor an action (ASSUMPTIONS.md A65).
  changeWeaponGrip: "neither",
  exchangeSpellSlotForFeatureUse: "neither",
  releaseReadiedSpell: "neither",
  releaseReadiedMovement: "neither",
  reportReadyTrigger: "neither",
  reportEmanationAuraMembers: "neither",
  reportLightExposure: "neither",
  reportCreatureTypeWardedAreaOccupants: "neither",
  creatureTypeWardedAreaCrossingSave: "neither",
  reportSoundlessAreaOccupants: "neither",
  reportIllusoryImageDiscerners: "neither",
  releaseReadiedAction: "neither",
  releaseReadiedAttack: "neither",
  castTriggeredReactionSpell: "neither",
  releaseGrapple: "neither",
  endAttachment: "neither",
  opportunityAttack: "neither",
  retaliationAttack: "neither",
  retaliationDamage: "neither",
  persistentAreaSaveConditionSave: "neither",
  persistentAreaSaveConditionEscapeSave: "neither",
  persistentAreaSaveCompositeSave: "neither",
  persistentAreaSaveDamageSave: "neither",
  endPersistentAreaSaveDamageForEnvironment: "neither",
  endBurningForEnvironment: "neither",
  endPersistentAreaSaveConditionEscapeForDeparture: "neither",
  endPersistentAreaSaveConditionEscapeForAreaRemoval: "neither",
  directionalPersistentAreaSave: "neither",
  directionalPersistentAreaDirectionChange: "action",
  movableZoneSave: "neither",
  persistentAreaSaveDamageExit: "neither",
  movableZoneReposition: "action",
  movableZoneRam: "action",
  releaseSpellCreatedHeldObject: "neither",
  protectionRelevantEffectSave: "neither",
  creatureTypeProtectionConditionAttempt: "neither",
  creatureTypeProtectionPossessionAttempt: "neither",
  endPersistentAreaTraitForEnvironment: "neither",
  linkedDefenseResistanceDamageShareSeparation: "neither",
  completeSuggestedActivity: "neither",
  fixedCostMovementReplacement: "move",
  grantedAreaSaveDamageAction: "action",
  dealPhantasmDamage: "neither",
  orderSummonedCreatures: "action",
  moveIllusoryImage: "action",
  replaceSelfTransformationMode: "action",
  executeCompelledGrovel: "neither",
  executeCompelledDrop: "neither",
  executeCompelledApproach: "neither",
  executeCompelledFlee: "neither",
  controlledVerticalSuspensionAltitudeControl: "action",
  resolveFallDamageLanding: "neither",
  resolveGrantedFlightEnd: "neither",
  resolveMeleeHitRetaliatoryDamage: "neither",
  creatureFalls: "neither",
} as const satisfies Record<BattleRuntimeCommand, TurnPart>;

/** Every subject besides a command takes an action or a Bonus Action. */
export function turnPart(state: BattleState, subject: BattleSubject): TurnPart {
  if (subject.tag === "runtimeCommand") {
    // Moving a pack takes no action: it is part of its caster's own move.
    if (
      subject.command === "movableZoneReposition" &&
      boundPersistentAreaSaveDamageEffectForArea(
        state,
        subject.effectRef,
        subject.areaId,
      )?.kind === "casterMoveReposition"
    ) {
      return "move";
    }
    return TURN_PART_BY_RUNTIME_SUBJECT[subject.command];
  }
  return subject.tag === "action" && subject.action === "attack"
    ? "attack"
    : "action";
}
