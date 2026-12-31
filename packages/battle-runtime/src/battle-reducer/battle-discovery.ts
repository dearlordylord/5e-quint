// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_NICK
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-nick
import { turnHasNoMoveOrAction } from "./compelled-behavior-halt.ts";
import {
  fallSaveActs,
  mountedCombatActs,
} from "./mounted-combat-procedures.ts";
import { mountedCombatSubjectIssue } from "./mounted-combat.ts";
import { sharedHealingActs } from "./shared-spell-healing.ts";
import { statBlockBonusActionEffectActs } from "./stat-block-bonus-action-effects.ts";
import { isDashAwayConditionEffect } from "./dash-away-condition.ts";
import {
  battleEmanationAuras,
  reportedEmanationAuraMemberIds,
} from "./emanation-aura-membership.ts";
import { combatantIsInLight, combatantTraitLights } from "./light-exposure.ts";
import {
  awayFromBattlefieldSubjectIssue,
  combatantIsAwayFromBattlefield,
} from "./away-from-battlefield.ts";
import { mistCloudFormEndedBy } from "../active-effect/mist-cloud-form.ts";
import { mistCloudFormSubjectIssue } from "./mist-cloud-form.ts";
import { heldPotionActs } from "./held-potion.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.LOADING_WEAPON
import { loadingWeaponFireAllowedForAttackAction } from "./loading-weapon.ts";
import { heldItemChargeActivationActs } from "./held-item-charge-activation.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.SHARED_TURN_START
// KERNEL-COVERAGE: runtime-owner BATTLE.ACTION.ATTACK_WEAPON_CHANGE BATTLE.ATTACK.THROWN_WEAPON_ATTACK
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-self-transformation-mode spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-web-restraint-hazard spell.invocation-sleet-storm-area-hazard spell.invocation-spike-growth-movement-hazard spell.invocation-cloudkill-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-glyph-stored-concentration-full-duration
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dragons-breath-granted-action
// Owns top-level act discovery and subject/action-resource discovery helpers.
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-BONUS-ACTION-LIFECYCLE-001 RAW-STAT-BLOCK-MULTIATTACK-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.bonus-action-lifecycle stat-block.multiattack
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.BONUS_ACTION_LIFECYCLE BATTLE.STAT_BLOCK.MULTIATTACK
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GLYPH_STORED_CONCENTRATION_FULL_DURATION
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
// KERNEL-COVERAGE: runtime-owner BATTLE.HELP.ABILITY_CHECK_ASSIST

// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.martial-arts-attack-projection unit-feature.monk-focus-battle-options unit-feature.first-attack-roll-reckless-advantage unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-command-approach-route spell.invocation-command-drop-held-object spell.invocation-command-flee-route spell.invocation-command-halt-grovel spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.invocation-flaming-sphere-hazard-ram spell.invocation-fog-cloud-obscurement spell.invocation-grease-ground-hazard spell.invocation-gust-of-wind-line spell.invocation-jump-movement-replacement spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GREASE_GROUND_HAZARD_LIFECYCLE BATTLE.SPELL.FOG_CLOUD_OBSCUREMENT_LIFECYCLE BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE BATTLE.SPELL.JUMP_MOVEMENT_REPLACEMENT_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DRAGONS_BREATH_GRANTED_ACTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.GUST_OF_WIND_LINE_LIFECYCLE BATTLE.SPELL.SPIKE_GROWTH_MOVEMENT_HAZARD
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING CHARACTER.LIFECYCLE.LAYER_PROJECTION BATTLE.COMPOSITION.REDUCER_SPINE_CONTRACT BATTLE.COMPOSITION.REDUCER_ROUTE_CONNECTOR
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION
import { hitGrantedAttackTargets } from "./stat-block-hit-granted-attack.ts";
import { currentInterruptFrame } from "./battle-snapshot.ts";
import {
  meleeHitRetaliatoryDamageInitialHole,
  meleeHitRetaliatoryDamageSubject,
} from "./melee-hit-retaliatory-damage.ts";
import {
  fallDamageLandingHole,
  grantedFlightEndDispositionHole,
  spellMitigatedFallLandingActs,
} from "./environmental-fall-procedures.ts";
import {
  changeWeaponAfterAttackActs,
  unarmedStrikeOptionTakesAttackActionAttack,
  weaponChangeInitialHoles,
} from "./attack-weapon-change.ts";
import {
  ownedWeaponChanges,
  stateWithProspectiveWeaponChange,
} from "./owned-weapon-custody.ts";
import type { AttackWeaponChange } from "../battle-subjects.ts";
import { optionalProperty } from "../optional-property.ts";
import type { ActionEconomyState } from "@dnd/shared-algebras/action-economy-algebra";
import {
  canSpendAction,
  canSpendBonusAction,
  canSpendMovement,
  canSpendUnarmedStrikeActionResource,
  canSpendUnlistedAction,
  spendActionResourceAtIndex,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  type ReplayAddressableActiveEffect,
  spellActiveEffectExecutionRef,
} from "../effect-execution-ref.ts";
import { Match, Result } from "effect";
import type {
  BattleMovementSpeedKind,
  BattleReadyActionSubject,
  BattleRuntimeCommand,
  BattleSubject,
  BattleUnarmedStrikeOptionWithWeaponChangeSubject,
  CharacterProcedureBattleSubject,
} from "../battle-subjects.ts";
import { ESCAPE_GRAPPLE_SKILLS } from "../battle-subjects.ts";
import { CombatantId } from "../identity.ts";
import {
  spawnedCompanionEntryForOwner,
  isPresentSpawnedCompanionCombatant,
} from "../spawned-companion-state.ts";
import {
  combatantHasPactOfTheChainSpawnedCompanion,
  spawnedCompanionLifecycleExecutionFactsForOwner,
} from "../companion-reaction-feature-facts.ts";
import { ammunitionForAttackIsReady } from "../battle-ammunition.ts";
import {
  companionHeldObjectFactsHole,
  companionReappearanceInitiativeHole,
  companionReappearancePlacementHole,
  spawnedCompanionConnectionHole,
  spawnedCompanionTouchDeliveryTargetHoles,
} from "../companion-subjects.ts";
import {
  attackActionOptionsForActor,
  attackActionOptionsAfterWeaponChange,
  martialArtsBonusUnarmedStrikeActionOptionsForActor,
  offHandAttackActionOptionsForActor,
  offHandAttackNickProcedureRef,
  offHandAttackPrerequisiteMet,
} from "./attack-damage-apply.ts";
import { readyDeclarationHole, readyResponseChoices } from "./ready.ts";
import { attackExecutionSelectionForOption } from "../battle-action-options.ts";
import { helpAbilityCheckActCandidates } from "./help-ability-check.ts";
import { helpAttackAllyChoices, helpAttackAllyHole } from "./help-attack.ts";
import { casterMovedPackRepositionActs } from "./caster-move-reposition.ts";
import { sourceTurnStrikerRepositionActs } from "./source-turn-strike.ts";
import { canRepositionWithMagicAction } from "./magic-action-reposition.ts";
import { currentActorId, grappledBy } from "./creature-state-leaves.ts";
import {
  endTurnAdvance,
  participantTakesNoTurns,
} from "./turn-order-advance.ts";
import {
  activeControlledVerticalSuspensionTargetsControlledBy,
  controlledVerticalSuspensionAltitudeChangeHole,
} from "./controlled-vertical-suspension.ts";
import { wornItemChargeThrowActs } from "./worn-item-detonation.ts";
import { weaponBoltThrowActs } from "./thrown-weapon-bolt.ts";
import { grantedAreaSaveDamageActionActs } from "./granted-area-save-damage-discovery.ts";
import {
  combatantCanTakeActions,
  combatantCanTakeReactions,
} from "./creature-state-execution.ts";
import {
  attackTargetChoices,
  attackTargetHole,
  ordinaryAttackTargetHole,
  ordinaryObjectAttackOptionIsSupported,
  bonusActionStandardActionActs,
  canHideInCurrentCircumstances,
  escapeGrappleCheck,
  escapeSpellRestraintSkillCheck,
  unarmedStrikeOptionTargetHole,
  hiddenSearchTargetChoices,
  hideSkillCheck,
  saveGatedAreaControlShakeAwakeTargetHole,
  stanchWoundSkillCheck,
  studyIllusoryImageSkillCheck,
  studyPhantasmSkillCheck,
  searchTargetHole,
  hitPointBudgetConditionShakeAwakeTargetHole,
} from "./hole-helpers.ts";
import {
  combatantCanMoveInState,
  representedMovementSpeedKinds,
} from "./movement-speed.ts";
import {
  conditionShakeTargetChoices,
  protectionRelevantEffectSavingThrowOutcomeHole,
  protectionRelevantEffectsForTarget,
  spellRestraintEffectEntries,
} from "./spell-condition-effects-helpers.ts";
import { discoverSupportedSpellInvocations } from "./spells-discovery.ts";
import type { SpellProcedureExecutionRegistry } from "./spell-procedure-profiles/execution-registry.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import {
  statBlockBonusActionOptionBindings,
  statBlockMultiattackBindings,
  statBlockMultiattackResourcesAvailable,
  statBlockProcedureResourcesAvailable,
  statBlockAttackActionOptions,
} from "../stat-block-execution-state.ts";
import {
  persistentAreaSaveConditionSavingThrowOutcomeHole,
  directionalPersistentAreaDirectionChoiceHole,
  directionalPersistentAreaSavingThrowOutcomeHole,
  ramMovablePersistentAreaRamMovementHole,
  ramMovablePersistentAreaRepositionMovementHole,
  ramMovablePersistentAreaSavingThrowOutcomeHole,
  movablePersistentAreaSavingThrowOutcomeHole,
  movablePersistentAreaRepositionMovementHole,
  type PersistentAreaSaveConditionEffect,
  type PersistentAreaSaveConditionEscapeEffect,
  type DirectionalPersistentAreaEffect,
  type RamMovablePersistentAreaEffect,
  type MovablePersistentAreaEffect,
} from "./persistent-spatial-spell-discovery.ts";
import { boundPersistentAreaSaveDamageEffect } from "./persistent-area-save-damage-binding.ts";
import {
  givesCondition,
  isConditionActiveEffectEndingBy,
} from "../active-effect/condition-ledger.ts";
import { spellProcedureBoundToActiveEffect } from "./spell-active-effect-binding.ts";
import {
  boundDirectionalPersistentAreaEffect,
  boundPersistentAreaSaveConditionEffect,
  boundPersistentAreaSaveConditionEscapeEffect,
} from "./persistent-spell-area-binding.ts";
import {
  actsWithPendingDirectedMove,
  designateDirectedMoveActs,
} from "./directed-move-discovery.ts";
import {
  actsWithOwedDestructionRolls,
  destructionRollActs,
} from "./held-item-spell-destruction.ts";
import { boundFixedCostMovementReplacementEffect } from "./spell-modifier-binding.ts";
import {
  canonicalHeldObjectIdsForActor,
  compelledDropPositionHole,
  compelledMovementHole,
  executeCompelledDropHeldObjectFactsHole,
  compelledNextTurnBehaviorEffectsForActor,
  pendingMoveAwayConditionEffectsForActor,
} from "./compelled-behavior-discovery.ts";
import { dropProneAvailable } from "./drop-prone-policy.ts";
import { grappleMovementEscape } from "./grapple-movement-escape.ts";
import { weaponGripChangeActs } from "./weapon-grip.ts";
import { spellSlotFeatureUseExchangeActs } from "./spell-slot-feature-use-exchange.ts";
import {
  OBJECT_INTERACTION_COMMANDS,
  objectInteractionActs,
} from "./object-interaction.ts";
import { battleAttachments, type BattleAttachment } from "./attachments.ts";
import {
  attachmentsDetachableByAction,
  detachMonsterRequest,
  selfDetachableAttachments,
} from "./detach-monster-policy.ts";
import { standFromProneCostFeet } from "./stand-from-prone-policy.ts";
import {
  fixedCostMovementReplacementHole,
  movementHole,
  rollEnclosingBarrierMovementHole,
  withCarriedCreature,
} from "./movement-holes.ts";
import { casterCanReleaseReadiedSpell } from "./readied-spell-hold.ts";
import { readiedSpellInitialHoles } from "./readied-initial-holes.ts";
import { characterSpellProcedure } from "../character-execution-queries.ts";
import {
  canSpendEscapeGrappleActionResource,
  hasStatBlockMultiattackContinuationResource,
  isClassFeatureExtraAttackActionResource,
  statBlockMultiattackActionResourceMatchesProcedure,
} from "./action-resource-kinds.ts";
import { supportedUnitFeatureActs } from "./unit-feature-discovery.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { persistentAreaReportActs } from "./persistent-area-reports.ts";
import { monkFocusActs } from "./monk-focus-discovery.ts";
import {
  isLinkedDefenseResistanceDamageShareEffect,
  linkedDefenseResistanceDamageShareSeparationFactsHole,
} from "./linked-defense-damage-share.ts";
import { completeSuggestedActivityActs } from "./suggested-activity.ts";
import { SELF_TRANSFORMATION_MODE_KINDS } from "./domain-constants.ts";
import { areaWindStrengthHole } from "./area-wind-strength.ts";
import {
  creaturesSeenInsideWard,
  creatureTypeWardedAreas,
} from "./creature-type-warded-area.ts";
import { creatureTypeWardedAreaCrossingSaveHoles } from "./creature-type-warded-area-commands.ts";
import { environmentEndsPersistentArea } from "./spell-effect-cleanup-procedures.ts";
import type { EnvironmentEndedPersistentAreaEffect } from "./sunlight-and-darkness.ts";
import { soundlessAreas } from "./soundless-area.ts";
import { creatureIsFooledByImage, illusoryImages } from "./illusory-image.ts";
import { illusoryImageMoveFactsHole } from "./illusory-image-commands.ts";
import { discoverLegendaryActionActs } from "./unit-feature-discovery.ts";
import {
  activeSelfTransformationModeEffect,
  spellCreatedHeldObjectEffectsForActor,
} from "./spells-active-effects.ts";
import { endOngoingFeatureActs } from "./ongoing-feature-dismissal.ts";
import {
  attackActionOptionIsOrdinaryAttackAction,
  attackSubjectPart,
  statBlockMultiattackDispatchResourceDemandForActor,
  statBlockAttackProcedureSection,
} from "./statblock.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleActiveEffect,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleState,
  StatBlockBattleCreatureState,
} from "../battle-state-execution.ts";
import type { SelfTransformationModeKind } from "./domain-constants.ts";
import {
  fireCanBeExtinguishedBy,
  fireCanGoOutOn,
} from "./extinguish-fire-policy.ts";
import { stanchableWounds } from "./wounds.ts";
import {
  perceivedPhantasms,
  phantasmReachFactsHole,
  phantasmsThatCanDamage,
} from "./phantasm.ts";
import { rolledTurnBehaviorAllowsAttackOption } from "./rolled-turn-behavior.ts";
import {
  creatureWithoutOrdersSubjectIssue,
  orderSummonedCreaturesActs,
} from "./summoned-creature-orders.ts";
import { rolledTurnBehaviorSuppressionIssue } from "./rolled-turn-behavior-suppression.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";
import { enclosingBarrierSubjectIssue } from "./enclosing-barrier-acts.ts";

type EnvironmentEndedPersistentAreaSaveDamageEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "sourceTurnTranslation";
  }
>;
export function discoverBattleActCandidatesWithExecutionRegistry(
  state: BattleState,
  executionRegistry: SpellProcedureExecutionRegistry,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  return discoverBattleActCandidatesInternal(
    state,
    executionRegistry,
    true,
    battleObserverSenses,
  );
}

export function discoverBattleActCandidatesWithoutSpellProcedures(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return discoverBattleActCandidatesInternal(state, null, true, undefined);
}

export function discoverBattleActCandidatesWithoutReady(
  state: BattleState,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  return discoverBattleActCandidatesInternal(
    state,
    null,
    false,
    battleObserverSenses,
  );
}

function discoverBattleActCandidatesInternal(
  state: BattleState,
  executionRegistry: SpellProcedureExecutionRegistry | null,
  includeReady: boolean,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const actorId = currentActorId(state);
  const standaloneAct = discoverStandaloneFrameAct(state, actorId);
  if (standaloneAct !== null) return standaloneAct;
  const owedAtOnce = [...sharedHealingActs(state), ...fallSaveActs(state)];
  if (owedAtOnce.length > 0) return owedAtOnce;
  if (state.interruptStack.length === 0) {
    if (
      participantTakesNoTurns(state, actorId) &&
      endTurnAdvance(state).tag === "noLivingParticipant"
    ) {
      return destructionRollActs(state);
    }
    if (state.currentTurnStart !== "started") {
      return [startTurnAct(actorId), ...destructionRollActs(state)];
    }
  }
  const acts = discoverBattleActsWithoutRouteEvents(
    state,
    executionRegistry,
    includeReady,
    battleObserverSenses,
  ).filter(
    ({ subject }) =>
      awayFromBattlefieldSubjectIssue(state, subject) === null &&
      mountedCombatSubjectIssue(state, subject) === null &&
      mistCloudFormSubjectIssue(state, subject) === null &&
      enclosingBarrierSubjectIssue(state, subject) === null,
  );
  return actsWithOwedDestructionRolls(state, acts);
}

/** The act of a current frame that resolves on its own, resuming no procedure. */
function discoverStandaloneFrameAct(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] | null {
  const frame = currentInterruptFrame(state);
  if (frame?.kind === "fallDamageLanding") {
    return [
      {
        subject: {
          tag: "runtimeCommand",
          actorId,
          command: "resolveFallDamageLanding",
          targetId: frame.targetId,
        },
        initialHoles: [fallDamageLandingHole(frame.targetId)],
      },
      // A fall can take the two of a Warding Bond too far apart, which ends the
      // spell before they share the damage of the landing.
      ...linkedDefenseResistanceDamageShareSeparationActs(state, actorId),
    ];
  }
  if (frame?.kind === "grantedFlightEndFallCleanup") {
    return [
      {
        subject: {
          tag: "runtimeCommand",
          actorId,
          command: "resolveGrantedFlightEnd",
          targetId: frame.targetId,
        },
        initialHoles: [grantedFlightEndDispositionHole(state, frame)],
      },
    ];
  }
  if (frame?.kind === "meleeHitRetaliatoryDamage") {
    return [
      {
        subject: meleeHitRetaliatoryDamageSubject(state, frame),
        initialHoles: [meleeHitRetaliatoryDamageInitialHole(state, frame)],
      },
    ];
  }
  return null;
}

function compelledBehaviorPendingActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly tableEventActs: readonly BattleActDiscoveryCandidate[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): readonly BattleActDiscoveryCandidate[] | null {
  const pendingEffects = compelledNextTurnBehaviorEffectsForActor(
    input.state,
    input.actorId,
  );
  const compelledBehaviorEffects = (
    option: Extract<
      (typeof pendingEffects)[number]["option"],
      "grovel" | "drop" | "approach" | "flee"
    >,
  ) => pendingEffects.filter((effect) => effect.option === option);
  const grovelEffects = compelledBehaviorEffects("grovel");
  if (grovelEffects.length > 0) {
    return [
      ...input.tableEventActs,
      ...grovelEffects.map((effect) => ({
        subject: {
          tag: "runtimeCommand" as const,
          actorId: input.actorId,
          command: "executeCompelledGrovel" as const,
          effectRef: spellActiveEffectExecutionRef(effect),
        },
        initialHoles: [],
      })),
    ];
  }
  const dropEffects = compelledBehaviorEffects("drop");
  if (dropEffects.length > 0) {
    return [
      ...input.tableEventActs,
      ...dropEffects.map((effect) => {
        const subject = {
          tag: "runtimeCommand" as const,
          actorId: input.actorId,
          command: "executeCompelledDrop" as const,
          effectRef: spellActiveEffectExecutionRef(effect),
        };
        const canonicalObjectIds = canonicalHeldObjectIdsForActor(
          input.state,
          input.actorId,
        );
        const position = compelledDropPositionHole(input.state, subject);
        return {
          subject,
          initialHoles:
            canonicalObjectIds === null
              ? [executeCompelledDropHeldObjectFactsHole(subject)]
              : position === undefined
                ? []
                : [position],
        };
      }),
    ];
  }
  const approachEffects = compelledBehaviorEffects("approach");
  if (approachEffects.length > 0) {
    return compelledMovementActs(input, approachEffects, "approach");
  }
  // Command's Flee comes before a move-away condition (Turn Undead, Fear): a
  // creature under both follows Command's order that turn, as far as its
  // Frightened condition lets it (ASSUMPTIONS.md A96, A116).
  const nextTurnFleeEffects = compelledBehaviorEffects("flee");
  if (nextTurnFleeEffects.length > 0) {
    return compelledMovementActs(input, nextTurnFleeEffects, "flee");
  }
  const moveAwayEffects = pendingMoveAwayConditionEffectsForActor(
    input.state,
    input.actorId,
  );
  return moveAwayEffects.length > 0
    ? [
        ...compelledMovementActs(input, moveAwayEffects, "flee"),
        ...standBeforeDashAwayActs(input.state, input.actorId, moveAwayEffects),
      ]
    : null;
}

/** A creature that only has to flee with a Dash may stand up first. */
function standBeforeDashAwayActs(
  state: BattleState,
  actorId: CombatantId,
  moveAwayEffects: readonly BattleActiveEffect[],
): readonly BattleActDiscoveryCandidate[] {
  return moveAwayEffects.every(isDashAwayConditionEffect) &&
    standFromProneCostFeet(state, actorId) !== null
    ? [
        {
          subject: {
            tag: "runtimeCommand",
            actorId,
            command: "standFromProne",
          },
          initialHoles: [],
        },
      ]
    : [];
}

function compelledMovementActs(
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly tableEventActs: readonly BattleActDiscoveryCandidate[];
    readonly battleObserverSenses: BattleObserverSenses | undefined;
  },
  effects: readonly (BattleActiveEffect & ReplayAddressableActiveEffect)[],
  option: "approach" | "flee",
): readonly BattleActDiscoveryCandidate[] {
  return [
    ...input.tableEventActs,
    ...effects.map((effect) => {
      const hole = compelledMovementHole(
        input.state,
        input.actorId,
        effect,
        option,
        input.battleObserverSenses,
      );
      return {
        subject: {
          tag: "runtimeCommand" as const,
          actorId: input.actorId,
          command:
            option === "approach"
              ? ("executeCompelledApproach" as const)
              : ("executeCompelledFlee" as const),
          effectRef: spellActiveEffectExecutionRef(effect),
        },
        initialHoles: hole === null ? [] : [hole],
      };
    }),
  ];
}

function turnWithoutMoveOrActionActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly acts: BattleActDiscoveryCandidate[];
}): readonly BattleActDiscoveryCandidate[] | null {
  if (!turnHasNoMoveOrAction(input.state)) return null;
  input.acts.push(
    ...persistentAreaSaveConditionEndTurnActs(input.state, input.actorId),
  );
  input.acts.push(
    ...directionalPersistentAreaEndTurnSaveActs(input.state, input.actorId),
  );
  input.acts.push(
    ...ramMovablePersistentAreaEndTurnSaveActs(input.state, input.actorId),
  );
  input.acts.push(
    ...movablePersistentAreaEndTurnSaveActs(input.state, input.actorId),
  );
  input.acts.push(
    ...environmentEndedPersistentAreaActs(input.state, input.actorId),
  );
  input.acts.push(
    ...environmentEndedPersistentAreaSaveDamageActs(input.state, input.actorId),
  );
  input.acts.push(...endBurningForEnvironmentActs(input.state, input.actorId));
  input.acts.push(...completeSuggestedActivityActs(input.state, input.actorId));
  input.acts.push(...endAttachmentActs(input.state, input.actorId));
  input.acts.push(
    ...persistentAreaSaveConditionEscapeAreaRemovalActs(
      input.state,
      input.actorId,
    ),
  );
  input.acts.push(
    ...linkedDefenseResistanceDamageShareSeparationActs(
      input.state,
      input.actorId,
    ),
  );
  const actor = input.state.combatants.get(input.actorId);
  if (actor !== undefined) {
    // Halt rules out a move and an action; a grip change and a Spell Slot
    // exchange are neither.
    input.acts.push(...weaponGripChangeActs(input.state, actor));
    input.acts.push(...spellSlotFeatureUseExchangeActs(input.state, actor));
  }
  input.acts.push(endTurnAct(input.actorId));
  input.acts.push(...readiedSpellReleaseActs(input.state, input.actorId));
  input.acts.push(...discoverLegendaryActionActs(input.state));
  return input.acts;
}

function appendOrdinaryAttackActs(
  state: BattleState,
  actorId: CombatantId,
  acts: BattleActDiscoveryCandidate[],
): void {
  if (!combatantCanTakeActions(state, state.combatants.get(actorId))) return;
  const canSpendAttackAction =
    actorHasStatBlockMultiattackActionResource(state, actorId) ||
    canSpendAction(state.currentTurnResources, "attack");
  const attackActionOptions = attackActionOptionsForActor(
    state,
    actorId,
  ).filter(
    (attack) =>
      (canSpendAttackAction ||
        hitGrantedAttackTargets(state, actorId, attack).length > 0) &&
      attackActionOptionIsOrdinaryAttackAction(state, actorId, attack) &&
      loadingWeaponFireAllowedForAttackAction(
        state.currentTurnResources,
        actorId,
        attack,
      ),
  );
  if (
    attackActionOptions.some(
      (attack) =>
        attackTargetChoices(state, actorId, attack).length > 0 ||
        ordinaryObjectAttackOptionIsSupported(state, actorId, attack),
    )
  ) {
    acts.push(
      ...attackActionOptions.flatMap((attack) =>
        ordinaryAttackActs(state, actorId, attack, undefined),
      ),
    );
  }
  if (!canSpendAttackAction) return;
  // A weapon change can bring an attack into reach that none had before it,
  // so its acts are checked against the state after each change.
  acts.push(...weaponChangeAttackActs(state, actorId));
}

function ordinaryAttackActs(
  state: BattleState,
  actorId: CombatantId,
  attack: ReturnType<typeof attackActionOptionsForActor>[number],
  weaponChange: AttackWeaponChange | undefined,
): BattleActDiscoveryCandidate[] {
  if (!rolledTurnBehaviorAllowsAttackOption(state, actorId, attack)) return [];
  const targetHole = ordinaryAttackTargetHole(state, actorId, attack);
  if (
    targetHole.choices.length === 0 &&
    targetHole.attack?.acceptsObjectTarget !== true
  ) {
    return [];
  }
  const subject = {
    tag: "action" as const,
    actorId,
    action: "attack" as const,
    ...attackSubjectPart(attack),
  };
  return [
    {
      subject:
        weaponChange === undefined || subject.attackAbility === undefined
          ? subject
          : { ...subject, weaponChange },
      initialHoles: [targetHole],
    },
  ];
}

/**
 * The attacks that carry a weapon change before the roll (SRD 5.2.1 Rules
 * Glossary, "Attack [Action]", Equipping and Unequipping Weapons): for each
 * change the character can make, every ordinary attack it could make once the
 * change is done. A weapon equipped first needn't be the one used. A drop
 * frees the same hands as a stow, but has different custody: it cannot be drawn
 * for a throw. Its landing position is asked before resolution.
 */
function weaponChangeAttackActs(
  state: BattleState,
  actorId: CombatantId,
): BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) return [];
  const canFire = (
    attack: ReturnType<typeof attackActionOptionsForActor>[number],
  ) =>
    loadingWeaponFireAllowedForAttackAction(
      state.currentTurnResources,
      actorId,
      attack,
    );
  return ownedWeaponChanges(state, actor, canFire).flatMap((change) => {
    const dropHoles = weaponChangeInitialHoles(actorId, change);
    return (
      attackActionOptionsAfterWeaponChange(state, actorId, change)
        .filter(
          (attack) =>
            attackActionOptionIsOrdinaryAttackAction(state, actorId, attack) &&
            canFire(attack),
        )
        .flatMap((attack) => ordinaryAttackActs(state, actorId, attack, change))
        // Only the character Attack action subject carries a weapon change.
        .filter((act) => "weaponChange" in act.subject)
        .map((act) =>
          dropHoles.length === 0
            ? act
            : { ...act, initialHoles: [...dropHoles, ...act.initialHoles] },
        )
    );
  });
}

const UNARMED_STRIKE_OPTIONS = ["grapple", "shove"] as const;
type UnarmedStrikeOption = (typeof UNARMED_STRIKE_OPTIONS)[number];

/**
 * The Grapples and Shoves the actor can make (SRD 5.2.1 Rules Glossary,
 * "Unarmed Strike"). One that takes the place of an attack of the Attack
 * action can also carry that attack's weapon change before it ("Attack
 * [Action]", Equipping and Unequipping Weapons), such as stowing a weapon to
 * free a hand to grab with. Its targets are the ones it has once the change
 * is done.
 */
function unarmedStrikeOptionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || !actorCanMakeUnarmedStrikeOption(state, actor)) {
    return [];
  }
  const changes = unarmedStrikeOptionTakesAttackActionAttack(state)
    ? ownedWeaponChanges(state, actor)
    : [];
  return [
    ...UNARMED_STRIKE_OPTIONS.flatMap((action) =>
      unarmedStrikeOptionAct(state, actorId, action),
    ),
    ...UNARMED_STRIKE_OPTIONS.flatMap((action) =>
      changes.flatMap((change) =>
        unarmedStrikeOptionWithWeaponChangeAct(state, actorId, action, change),
      ),
    ),
  ];
}

function actorCanMakeUnarmedStrikeOption(
  state: BattleState,
  actor: BattleCreatureState,
): boolean {
  return (
    combatantCanTakeActions(state, actor) &&
    !isPresentSpawnedCompanionCombatant(state, actor.combatantId) &&
    !actorHasStatBlockMultiattackActionResource(state, actor.combatantId) &&
    canSpendUnarmedStrikeActionResource(state.currentTurnResources)
  );
}

function unarmedStrikeOptionAct(
  state: BattleState,
  actorId: CombatantId,
  action: UnarmedStrikeOption,
): readonly BattleActDiscoveryCandidate[] {
  const targetHole = unarmedStrikeOptionTargetHole(state, actorId, action);
  const subject: Extract<
    BattleReadyActionSubject,
    { readonly action: UnarmedStrikeOption }
  > = { tag: "action", actorId, action };
  return targetHole.choices.length === 0
    ? []
    : [{ subject, initialHoles: [targetHole] }];
}

function unarmedStrikeOptionWithWeaponChangeAct(
  state: BattleState,
  actorId: CombatantId,
  action: UnarmedStrikeOption,
  weaponChange: AttackWeaponChange,
): readonly BattleActDiscoveryCandidate[] {
  const changed = stateWithProspectiveWeaponChange(
    state,
    actorId,
    weaponChange,
  );
  if (changed.tag === "invalid") return [];
  const targetHole = unarmedStrikeOptionTargetHole(
    changed.state,
    actorId,
    action,
  );
  const subject: BattleUnarmedStrikeOptionWithWeaponChangeSubject = {
    tag: "action",
    actorId,
    action,
    weaponChange,
  };
  return targetHole.choices.length === 0
    ? []
    : [
        {
          subject,
          initialHoles: [
            ...weaponChangeInitialHoles(actorId, weaponChange),
            targetHole,
          ],
        },
      ];
}

/** One Escape Grapple act for each skill the escaper can choose. */
function escapeGrappleActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const grapple = grappledBy(state, actorId);
  if (
    grapple === undefined ||
    !combatantCanTakeActions(state, state.combatants.get(actorId)) ||
    actorHasStatBlockMultiattackActionResource(state, actorId) ||
    !canSpendEscapeGrappleActionResource(state.currentTurnResources, actorId)
  ) {
    return [];
  }
  return ESCAPE_GRAPPLE_SKILLS.map((skill) => ({
    subject: { tag: "action", actorId, action: "escapeGrapple", skill },
    initialHoles: [escapeGrappleCheck(state, grapple, actorId, skill).hole],
  }));
}

/** The escape a spell lets a grappled creature buy with its movement. */
function escapeGrappleWithMovementActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return grappleMovementEscape(state, actorId) === null
    ? []
    : [
        {
          subject: {
            tag: "runtimeCommand",
            actorId,
            command: "escapeGrappleWithMovement",
          },
          initialHoles: [],
        },
      ];
}

/**
 * What a creature can do on a turn that a compulsion, or its rider's turn
 * before it, has left it without a choice, or null when none did. Off the
 * battlefield, it has nothing to obey one with.
 */
function compelledTurnActs(
  input: Parameters<typeof compelledBehaviorPendingActs>[0] &
    Parameters<typeof turnWithoutMoveOrActionActs>[0],
): readonly BattleActDiscoveryCandidate[] | null {
  return combatantIsAwayFromBattlefield(
    input.state.combatants.get(input.actorId),
  )
    ? null
    : (compelledBehaviorPendingActs(input) ??
        turnWithoutMoveOrActionActs(input));
}

function discoverBattleActsWithoutRouteEvents(
  state: BattleState,
  executionRegistry: SpellProcedureExecutionRegistry | null,
  includeReady: boolean,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const actorId = currentActorId(state);
  const hasOpenStatBlockMultiattackDispatch =
    currentActorHasOpenStatBlockMultiattackDispatch(state);
  const interruptTableEventActs = reportReadyTriggerActs(state, actorId);
  if (state.interruptStack.length > 0) return interruptTableEventActs;
  if (state.subjectResolutionPhase.kind === "subjectContinuation") {
    return interruptTableEventActs;
  }
  // Aura members, the light a creature is in, the creatures inside a ward or
  // crossing it and what a standing area does to a creature are reported only
  // between subjects: a report changes the bonuses, roll modes and creatures that
  // holes already offered would show.
  const tableEventActs = [
    ...interruptTableEventActs,
    ...reportEmanationAuraMembersActs(state, actorId),
    ...reportLightExposureActs(state, actorId),
    ...reportCreatureTypeWardedAreaOccupantsActs(state, actorId),
    ...creatureTypeWardedAreaCrossingSaveActs(state),
    ...reportSoundlessAreaOccupantsActs(state, actorId),
    ...reportIllusoryImageDiscernersActs(state, actorId),
    ...persistentAreaReportActs(state, battleObserverSenses),
  ];
  const acts: BattleActDiscoveryCandidate[] = [
    ...releaseGrappleActs(state),
    ...tableEventActs,
  ];
  acts.push(...spellMitigatedFallLandingActs(state, actorId));
  const actor = state.combatants.get(actorId);
  if (actor === undefined) {
    return acts;
  }
  const compelledActs = compelledTurnActs({
    state,
    actorId,
    acts,
    tableEventActs,
    battleObserverSenses,
  });
  if (compelledActs !== null) return compelledActs;
  acts.push(...selfTransformationModeReplacementActs(state, actorId));
  acts.push(...controlledVerticalSuspensionAltitudeControlActs(state, actorId));
  if (!combatantInsideActiveMagicSuppressionEmanation(state, actorId)) {
    acts.push(...grantedAreaSaveDamageActionActs(state, actorId));
  }
  acts.push(...dealPhantasmDamageActs(state, actorId));
  acts.push(...orderSummonedCreaturesActs(state, actorId));
  acts.push(...moveIllusoryImageActs(state, actorId));
  appendOrdinaryAttackActs(state, actorId, acts);
  acts.push(...companionAttackActs(state, actorId));
  if (hasOpenStatBlockMultiattackDispatch) {
    acts.push(...movementActs(state, actorId, battleObserverSenses));
    acts.push(...escapeGrappleWithMovementActs(state, actorId));
    acts.push(...proneTransitionActs(state, actor));
    acts.push(...detachFromCreatureActs(state, actorId));
    acts.push(...objectInteractionActs(state, actor));
    acts.push(...changeWeaponAfterAttackActs(state, actor));
    acts.push(...persistentAreaSaveConditionEndTurnActs(state, actorId));
    acts.push(...directionalPersistentAreaEndTurnSaveActs(state, actorId));
    acts.push(...ramMovablePersistentAreaEndTurnSaveActs(state, actorId));
    acts.push(...movablePersistentAreaEndTurnSaveActs(state, actorId));
    acts.push({
      subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
      initialHoles: [],
    });
    return actsWithPendingDirectedMove(
      state,
      actorId,
      acts,
      battleObserverSenses,
    );
  }
  acts.push(...statBlockMultiattackActs(state, actorId));
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendAction(state.currentTurnResources, "dash")
  ) {
    acts.push(...dashActsForActor(state, actorId));
  }
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendAction(state.currentTurnResources, "disengage")
  ) {
    acts.push({
      subject: { tag: "action", actorId, action: "disengage" },
      initialHoles: [],
    });
  }
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendAction(state.currentTurnResources, "dodge")
  ) {
    acts.push({
      subject: { tag: "action", actorId, action: "dodge" },
      initialHoles: [],
    });
  }
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendAction(state.currentTurnResources, "help") &&
    helpAttackAllyChoices(state, actorId).length > 0
  ) {
    acts.push({
      subject: { tag: "action", actorId, action: "helpAttack" },
      initialHoles: [helpAttackAllyHole(state, actorId)],
    });
  }
  acts.push(...helpAbilityCheckActCandidates(state, actorId));
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendUnlistedAction(state.currentTurnResources) &&
    conditionShakeTargetChoices(state, actorId, "within5Feet").length > 0
  ) {
    acts.push({
      subject: {
        tag: "action",
        actorId,
        action: "shakeAwakeFromStagedCondition",
      },
      initialHoles: [
        hitPointBudgetConditionShakeAwakeTargetHole(state, actorId),
      ],
    });
  }
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendUnlistedAction(state.currentTurnResources) &&
    conditionShakeTargetChoices(state, actorId, "physicalReach").length > 0
  ) {
    acts.push({
      subject: {
        tag: "action",
        actorId,
        action: "shakeAwakeFromAreaControl",
      },
      initialHoles: [saveGatedAreaControlShakeAwakeTargetHole(state, actorId)],
    });
  }
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendAction(state.currentTurnResources, "hide") &&
    canHideInCurrentCircumstances(state, actorId)
  ) {
    acts.push({
      subject: { tag: "action", actorId, action: "hide" },
      initialHoles: [hideSkillCheck(state, actorId).hole],
    });
  }
  const hiddenTargets = hiddenSearchTargetChoices(state, actorId);
  if (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendAction(state.currentTurnResources, "search") &&
    hiddenTargets.length > 0
  ) {
    acts.push({
      subject: { tag: "action", actorId, action: "search" },
      initialHoles: [searchTargetHole(state, actorId)],
    });
  }
  acts.push(...unarmedStrikeOptionActs(state, actorId));
  acts.push(...escapeGrappleActs(state, actorId));
  acts.push(...stanchWoundActs(state, actorId));
  acts.push(...studyIllusionActs(state, actorId));
  acts.push(...detachMonsterActs(state, actorId));
  acts.push(...extinguishFireActs(state, actorId));
  acts.push(...endMistCloudFormActs(state, actorId));
  acts.push(...rollEnclosingBarrierActs(state, actorId));
  for (const { targetId, effect } of spellRestraintEffectEntries(state)) {
    if (
      effect.end.escape.kind === "abilityCheck" &&
      effect.end.escape.allowedActor === "target" &&
      actorId !== targetId
    ) {
      continue;
    }
    if (
      combatantCanTakeActions(state, state.combatants.get(actorId)) &&
      !actorHasStatBlockMultiattackActionResource(state, actorId) &&
      canSpendAction(state.currentTurnResources, "utilize")
    ) {
      acts.push({
        subject: {
          tag: "action",
          actorId,
          action: "escapeSpellRestraint",
          targetId,
          effectRef: spellActiveEffectExecutionRef(effect),
        },
        initialHoles: [
          escapeSpellRestraintSkillCheck(state, effect, {
            actorId,
            targetId,
          }).hole,
        ],
      });
    }
  }
  acts.push(...offHandExtraAttackActs(state, actorId));
  acts.push(...martialArtsBonusUnarmedStrikeActs(state, actorId));
  acts.push(...bonusActionStandardActionActs(state, actorId));
  acts.push(...monkFocusActs(state, actorId));
  acts.push(...statBlockBonusActionOptionActs(state, actorId));
  acts.push(
    ...statBlockBonusActionEffectActs(state, actorId, battleObserverSenses),
  );
  acts.push(...supportedUnitFeatureActs(state, actorId, battleObserverSenses));
  acts.push(...heldPotionActs(state, actorId));
  acts.push(
    ...heldItemChargeActivationActs(state, actorId, battleObserverSenses),
  );
  acts.push(...wornItemChargeThrowActs(state, actorId));
  acts.push(...weaponBoltThrowActs(state, actorId));
  const spellActs =
    executionRegistry !== null &&
    combatantCanTakeActions(state, state.combatants.get(actorId))
      ? discoverSupportedSpellInvocations(state, actorId, executionRegistry)
      : [];
  acts.push(...companionProtocolActs(state, actorId, spellActs));
  acts.push(...spellActs);
  acts.push(...spellCreatedHeldObjectReleaseActs(state, actorId));
  acts.push(...ramMovablePersistentAreaRepositionActs(state, actorId));
  acts.push(...ramMovablePersistentAreaRamActs(state, actorId));
  acts.push(...movablePersistentAreaRepositionActs(state, actorId));
  acts.push(...casterMovedPackRepositionActs(state, actorId));
  acts.push(...sourceTurnStrikerRepositionActs(state, actorId));
  acts.push(...directionalPersistentAreaDirectionChangeActs(state, actorId));
  acts.push(...designateDirectedMoveActs(state, actorId));
  acts.push(...movementActs(state, actorId, battleObserverSenses));
  acts.push(...mountedCombatActs(state, actorId, battleObserverSenses));
  acts.push(...persistentAreaSaveConditionEntrySaveActs(state, actorId));
  acts.push(...persistentAreaSaveConditionEscapeDepartureActs(state, actorId));
  acts.push(...movablePersistentAreaExitActs(state, actorId));
  acts.push(...protectionRelevantEffectSaveActs(state, actorId));
  acts.push(...escapeGrappleWithMovementActs(state, actorId));
  acts.push(...proneTransitionActs(state, actor));
  acts.push(...detachFromCreatureActs(state, actorId));
  acts.push(...objectInteractionActs(state, actor));
  acts.push(...changeWeaponAfterAttackActs(state, actor));
  acts.push(...weaponGripChangeActs(state, actor));
  acts.push(...spellSlotFeatureUseExchangeActs(state, actor));
  acts.push(...persistentAreaSaveConditionEndTurnActs(state, actorId));
  acts.push(...directionalPersistentAreaEndTurnSaveActs(state, actorId));
  acts.push(...ramMovablePersistentAreaEndTurnSaveActs(state, actorId));
  acts.push(...movablePersistentAreaEndTurnSaveActs(state, actorId));
  acts.push(...environmentEndedPersistentAreaActs(state, actorId));
  acts.push(...environmentEndedPersistentAreaSaveDamageActs(state, actorId));
  acts.push(...endBurningForEnvironmentActs(state, actorId));
  acts.push(...endAttachmentActs(state, actorId));
  acts.push(
    ...persistentAreaSaveConditionEscapeAreaRemovalActs(state, actorId),
  );
  acts.push(
    ...linkedDefenseResistanceDamageShareSeparationActs(state, actorId),
  );
  acts.push(...completeSuggestedActivityActs(state, actorId));
  acts.push(...endConcentrationActs(state, actorId));
  acts.push(...endOngoingFeatureActs(state, actorId));
  const readyResponses = readyResponseChoices(state, actorId, acts);
  if (
    includeReady &&
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    canSpendAction(state.currentTurnResources, "ready") &&
    readyResponses.length > 0
  ) {
    acts.push({
      subject: { tag: "action", actorId, action: "ready" },
      initialHoles: [readyDeclarationHole(actorId, readyResponses)],
    });
  }
  acts.push(endTurnAct(actorId));
  acts.push(...readiedSpellReleaseActs(state, actorId));
  acts.push(...discoverLegendaryActionActs(state));

  return actsWithPendingDirectedMove(
    state,
    actorId,
    acts,
    battleObserverSenses,
  ).filter(
    ({ subject }) =>
      rolledTurnBehaviorSuppressionIssue(state, subject) === null &&
      creatureWithoutOrdersSubjectIssue(state, subject) === null,
  );
}

function companionProtocolActs(
  state: BattleState,
  actorId: CombatantId,
  spellActs: readonly BattleActDiscoveryCandidate[],
): readonly BattleActDiscoveryCandidate[] {
  const familiarEntry = spawnedCompanionEntryForOwner(state, actorId);
  if (familiarEntry === null) {
    return [];
  }
  const familiar = familiarEntry.companion;
  if (familiar.status === "dismissedForever") {
    // A permanently dismissed familiar is a settlement tombstone, not a live
    // companion: it offers no lifecycle acts.
    return [];
  }
  const lifecycle = spawnedCompanionLifecycleExecutionFactsForOwner(
    state,
    actorId,
  );
  if (lifecycle === null) return [];
  const actor = state.combatants.get(actorId);
  const actorCanAct = combatantCanTakeActions(state, actor);
  if (familiar.status !== "present") {
    return absentCompanionProtocolActs({
      state,
      actorId,
      status: familiar.status,
      actorCanAct,
      recallActionCost: lifecycle.lifecycle.recall.actionCost,
    });
  }
  return presentCompanionProtocolActs({
    state,
    actorId,
    familiarId: familiar.combatantId,
    actorCanAct,
    spellActs,
    lifecycle,
  });
}

function absentCompanionProtocolActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly status:
    | "temporarilyDismissed"
    | "awaitingFirstSummon"
    | "disappearedAtZeroHitPoints";
  readonly actorCanAct: boolean;
  readonly recallActionCost: "magicAction";
}): readonly BattleActDiscoveryCandidate[] {
  if (
    !input.actorCanAct ||
    !canSpendAction(
      input.state.currentTurnResources,
      spawnedCompanionMagicActionResource(input.recallActionCost),
    )
  ) {
    return [];
  }
  const permanentlyDismiss: BattleActDiscoveryCandidate = {
    subject: {
      tag: "companionLifecycle",
      actorId: input.actorId,
      action: "permanentlyDismiss",
    },
    initialHoles: [],
  };
  return input.status === "temporarilyDismissed"
    ? [
        {
          subject: {
            tag: "companionLifecycle",
            actorId: input.actorId,
            action: "reappear",
          },
          initialHoles: [
            companionReappearancePlacementHole({ ownerId: input.actorId }),
            companionReappearanceInitiativeHole({ ownerId: input.actorId }),
          ],
        },
        permanentlyDismiss,
      ]
    : [permanentlyDismiss];
}

function presentCompanionProtocolActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly familiarId: CombatantId;
  readonly actorCanAct: boolean;
  readonly spellActs: readonly BattleActDiscoveryCandidate[];
  readonly lifecycle: import("../character-execution.ts").SpawnedCompanionLifecycleExecutionFacts;
}): readonly BattleActDiscoveryCandidate[] {
  const familiarCombatant = input.state.combatants.get(input.familiarId);
  if (familiarCombatant === undefined) return [];
  return [
    ...presentCompanionDismissalActs(input),
    ...presentCompanionSharedSensesActs(input),
    ...(combatantCanTakeReactions(input.state, familiarCombatant)
      ? spawnedCompanionTouchSpellProxyActs({
          state: input.state,
          actorId: input.actorId,
          companionId: input.familiarId,
          spellActs: input.spellActs,
          lifecycle: input.lifecycle,
        })
      : []),
  ];
}

function presentCompanionDismissalActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly familiarId: CombatantId;
  readonly actorCanAct: boolean;
  readonly lifecycle: import("../character-execution.ts").SpawnedCompanionLifecycleExecutionFacts;
}): readonly BattleActDiscoveryCandidate[] {
  if (
    !input.actorCanAct ||
    !canSpendAction(
      input.state.currentTurnResources,
      spawnedCompanionMagicActionResource(
        input.lifecycle.lifecycle.temporaryDismissal.actionCost,
      ),
    )
  ) {
    return [];
  }
  return [
    {
      subject: {
        tag: "companionLifecycle",
        actorId: input.actorId,
        action: "temporarilyDismiss",
      },
      initialHoles: [
        companionHeldObjectFactsHole({ companionId: input.familiarId }),
      ],
    },
    {
      subject: {
        tag: "companionLifecycle",
        actorId: input.actorId,
        action: "permanentlyDismiss",
      },
      initialHoles: [],
    },
  ];
}

function presentCompanionSharedSensesActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly familiarId: CombatantId;
  readonly actorCanAct: boolean;
  readonly lifecycle: import("../character-execution.ts").SpawnedCompanionLifecycleExecutionFacts;
}): readonly BattleActDiscoveryCandidate[] {
  if (
    !input.actorCanAct ||
    input.lifecycle.sharedSensesActionCost !== "bonusAction" ||
    !canSpendBonusAction(input.state.currentTurnResources)
  ) {
    return [];
  }
  return [
    {
      subject: {
        tag: "spawnedCompanionSharedSenses",
        actorId: input.actorId,
        familiarId: input.familiarId,
      },
      initialHoles: [
        spawnedCompanionConnectionHole({
          ownerId: input.actorId,
          companionId: input.familiarId,
          rangeFeet: input.lifecycle.telepathyRangeFeet,
        }),
      ],
    },
  ];
}

function spawnedCompanionMagicActionResource(
  actionCost: "magicAction",
): "magic" {
  return Match.value(actionCost).pipe(
    Match.when("magicAction", () => "magic" as const),
    Match.exhaustive,
  );
}

function spawnedCompanionTouchSpellProxyActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly companionId: CombatantId;
  readonly spellActs: readonly BattleActDiscoveryCandidate[];
  readonly lifecycle: import("../character-execution.ts").SpawnedCompanionLifecycleExecutionFacts;
}): readonly BattleActDiscoveryCandidate[] {
  const actor = input.state.combatants.get(input.actorId);
  if (actor?.origin.kind !== "character") {
    return [];
  }
  const invocations = supportedSpellActs(input.state, actor);
  return input.spellActs.flatMap((act) =>
    spawnedCompanionTouchSpellProxyAct(input, invocations, act),
  );
}

function spawnedCompanionTouchSpellProxyAct(
  input: Parameters<typeof spawnedCompanionTouchSpellProxyActs>[0],
  invocations: readonly BattleExecutableSpellInvocation[],
  act: BattleActDiscoveryCandidate,
): readonly BattleActDiscoveryCandidate[] {
  const subject = act.subject;
  if (
    (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
    subject.mode.tag !== input.lifecycle.touchSpellProxy.timing ||
    subject.procedureRef === undefined
  ) {
    return [];
  }
  const invocation = touchSpellDeliveryInvocation(invocations, subject);
  if (!touchSpellDeliveryIsSupported(input.lifecycle, invocation)) return [];
  const targetChoiceHoles = act.initialHoles.filter(
    (hole) => hole.kind === "targetChoice",
  );
  if (targetChoiceHoles.length !== 1) return [];
  return [
    {
      subject: {
        tag: "spawnedCompanionTouchSpellProxy",
        actorId: input.actorId,
        procedureRef: subject.procedureRef,
        companionId: input.companionId,
        spellAction: subject.tag === "actionSpell" ? "action" : "bonusAction",
        mode: subject.mode,
        ...optionalProperty("metamagic", subject.metamagic),
      },
      initialHoles: [
        spawnedCompanionConnectionHole({
          ownerId: input.actorId,
          companionId: input.companionId,
          rangeFeet: input.lifecycle.touchSpellProxy.companionRangeFeet,
        }),
        ...spawnedCompanionTouchDeliveryTargetHoles(
          act.initialHoles,
          input.companionId,
        ),
      ],
    },
  ];
}

function touchSpellDeliveryIsSupported(
  lifecycle: import("../character-execution.ts").SpawnedCompanionLifecycleExecutionFacts,
  invocation: BattleExecutableSpellInvocation | null,
): invocation is BattleExecutableSpellInvocation {
  return [
    invocation !== null,
    lifecycle.touchSpellProxy.requiredSpellRange === "touch",
    lifecycle.touchSpellProxy.companionActionCost === "reaction",
  ].every(Boolean);
}

function touchSpellDeliveryInvocation(
  invocations: readonly BattleExecutableSpellInvocation[],
  subject: Extract<
    CharacterProcedureBattleSubject,
    { readonly tag: "actionSpell" | "bonusActionSpell" }
  >,
): BattleExecutableSpellInvocation | null {
  const invocation = invocations.find(
    (candidate) => candidate.sourceProcedureRef === subject.procedureRef,
  );
  return invocation !== undefined &&
    spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.range.kind === "touch"
    ? invocation
    : null;
}

function controlledVerticalSuspensionAltitudeControlActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (
    !combatantCanTakeActions(state, actor) ||
    !canSpendAction(state.currentTurnResources, "magic") ||
    combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  ) {
    return [];
  }
  return activeControlledVerticalSuspensionTargetsControlledBy(
    state,
    actorId,
  ).flatMap(({ targetId, effect }) => {
    const sourceProcedure = spellProcedureBoundToActiveEffect(state, effect);
    return sourceProcedure.procedure === "controlledVerticalSuspension"
      ? [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "controlledVerticalSuspensionAltitudeControl" as const,
              effectRef: spellActiveEffectExecutionRef(effect),
              targetId,
            },
            initialHoles: [
              controlledVerticalSuspensionAltitudeChangeHole({
                targetId,
                effect,
                sourceProcedure,
              }),
            ],
          },
        ]
      : [];
  });
}

function spellCreatedHeldObjectReleaseActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  return spellCreatedHeldObjectEffectsForActor(actor)
    .filter((effect) => effect.objectState.kind === "held")
    .map((effect) => ({
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "releaseSpellCreatedHeldObject" as const,
        effectRef: spellActiveEffectExecutionRef(effect),
      },
      initialHoles: [],
    }));
}

function selfTransformationModeReplacementActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  const activeEffect = activeSelfTransformationModeEffect(actor);
  if (
    activeEffect === undefined ||
    activeEffect.sourceCombatantId !== actorId ||
    !combatantCanTakeActions(state, actor) ||
    !canSpendAction(state.currentTurnResources, "magic") ||
    combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  ) {
    return [];
  }
  return SELF_TRANSFORMATION_MODE_KINDS.filter(
    (mode): mode is SelfTransformationModeKind => mode !== activeEffect.mode,
  ).flatMap((mode): readonly BattleActDiscoveryCandidate[] => {
    const baseAct = {
      initialHoles: [],
    };
    return mode === "naturalWeapons"
      ? activeEffect.naturalWeaponFacts.damage.damageTypeChoices.map(
          (naturalWeaponDamageType) => ({
            ...baseAct,
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "replaceSelfTransformationMode" as const,
              effectRef: spellActiveEffectExecutionRef(activeEffect),
              mode,
              naturalWeaponDamageType,
            },
          }),
        )
      : [
          {
            ...baseAct,
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "replaceSelfTransformationMode" as const,
              effectRef: spellActiveEffectExecutionRef(activeEffect),
              mode,
            },
          },
        ];
  });
}

function companionAttackActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !combatantCanTakeActions(state, state.combatants.get(actorId)) ||
    !canSpendAction(state.currentTurnResources, "attack") ||
    !combatantHasPactOfTheChainSpawnedCompanion(state, actorId)
  ) {
    return [];
  }
  const familiarEntry = spawnedCompanionEntryForOwner(state, actorId);
  if (familiarEntry?.companion.status !== "present") {
    return [];
  }
  const familiarId = familiarEntry.companion.combatantId;
  const familiarCombatant = state.combatants.get(familiarId);
  if (
    familiarCombatant?.origin.kind !== "statBlock" ||
    !combatantCanTakeReactions(state, familiarCombatant)
  ) {
    return [];
  }
  return statBlockAttackActionOptions(
    familiarCombatant.origin.execution,
  ).flatMap((attack) => {
    if (
      !ammunitionForAttackIsReady(state, familiarCombatant, attack) ||
      statBlockAttackProcedureSection(
        state,
        familiarId,
        attack.procedureRef,
      ) !== "actions"
    ) {
      return [];
    }
    const targetHole = attackTargetHole(state, familiarId, attack);
    return targetHole.choices.length === 0
      ? []
      : [
          {
            subject: {
              tag: "companionAttack" as const,
              actorId,
              familiarId,
              ...attackExecutionSelectionForOption(attack),
            },
            initialHoles: [targetHole],
          },
        ];
  });
}

function startTurnAct(actorId: CombatantId): BattleActDiscoveryCandidate {
  return {
    subject: { tag: "runtimeCommand", actorId, command: "startTurn" },
    initialHoles: [],
  };
}

function endTurnAct(actorId: CombatantId): BattleActDiscoveryCandidate {
  return {
    subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
    initialHoles: [],
  };
}

// The table may report each aura's members whenever they change, even while
// a procedure waits; the act shows the members it last reported.
function reportEmanationAuraMembersActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return battleEmanationAuras(state).map((aura) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "reportEmanationAuraMembers" as const,
      originId: aura.originId,
      auraRef: aura.auraRef,
      memberIds: reportedEmanationAuraMemberIds(state, aura),
    },
    initialHoles: [],
  }));
}

// The table may report whether each creature with a trait that names a light is
// in it; the act shows what it last reported.
function reportLightExposureActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatantTraitLights(state, combatant).map((light) => ({
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "reportLightExposure" as const,
        creatureId: combatant.combatantId,
        light,
        inLight: combatantIsInLight(combatant, light),
      },
      initialHoles: [],
    })),
  );
}

function reportCreatureTypeWardedAreaOccupantsActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return creatureTypeWardedAreas(state).map((ward) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "reportCreatureTypeWardedAreaOccupants" as const,
      effectOwnerId: ward.sourceCombatantId,
      effectRef: ward.effectRef,
      insideIds: creaturesSeenInsideWard(state, ward),
    },
    initialHoles: [],
  }));
}

function reportSoundlessAreaOccupantsActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return soundlessAreas(state).map((area) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "reportSoundlessAreaOccupants" as const,
      effectOwnerId: area.sourceCombatantId,
      effectRef: area.effectRef,
      insideIds: area.insideIds,
    },
    initialHoles: [],
  }));
}

function reportIllusoryImageDiscernersActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return illusoryImages(state).map((image) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "reportIllusoryImageDiscerners" as const,
      effectOwnerId: image.sourceCombatantId,
      effectRef: image.effectRef,
      discernedByIds: image.discernedByIds,
    },
    initialHoles: [],
  }));
}

function reportReadyTriggerActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.readiedResponses.keys()].flatMap((readiedActorId) => {
    const readiedActor = state.combatants.get(readiedActorId);
    return readiedActor !== undefined &&
      combatantCanTakeReactions(state, readiedActor)
      ? [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "reportReadyTrigger" as const,
              readiedActorId,
            },
            initialHoles: [],
          },
        ]
      : [];
  });
}

function readiedSpellReleaseActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.readiedSpells].flatMap(([casterId, readiedSpell]) => {
    const caster = state.combatants.get(casterId);
    const invocation =
      caster?.origin.kind === "character"
        ? characterSpellProcedure(
            caster.origin.execution,
            readiedSpell.procedureRef,
            caster,
          )
        : undefined;
    return invocation === undefined ||
      !casterCanReleaseReadiedSpell(state, casterId)
      ? []
      : [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "releaseReadiedSpell" as const,
              readiedSpellCasterId: casterId,
              procedureRef: readiedSpell.procedureRef,
            },
            initialHoles: readiedSpellInitialHoles(
              state,
              casterId,
              readiedSpell,
            ),
          },
        ];
  });
}

function endConcentrationActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || actor.concentration === null) {
    return [];
  }
  return [
    {
      subject: { tag: "runtimeCommand", actorId, command: "endConcentration" },
      initialHoles: [],
    },
  ];
}

export function releaseGrappleActs(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return state.grapples.map((grapple) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId: grapple.grapplerId,
      command: "releaseGrapple" as const,
      targetId: grapple.targetId,
    },
    initialHoles: [],
  }));
}

function persistentAreaSaveConditionEntrySaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants].flatMap(([, combatant]) =>
    combatant.activeEffects.flatMap(
      (effect): readonly BattleActDiscoveryCandidate[] => {
        if (effect.kind !== "persistentAreaSaveCondition") {
          return [];
        }
        const boundEffect = boundPersistentAreaSaveConditionEffect(
          state,
          effect,
        );
        if (boundEffect === undefined) {
          return [];
        }
        return [
          persistentAreaSaveConditionSaveAct(
            state,
            actorId,
            boundEffect,
            "entersArea",
          ),
        ];
      },
    ),
  );
}

function persistentAreaSaveConditionEndTurnActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants].flatMap(([, combatant]) =>
    combatant.activeEffects.flatMap(
      (effect): readonly BattleActDiscoveryCandidate[] => {
        if (effect.kind !== "persistentAreaSaveCondition") {
          return [];
        }
        const boundEffect = boundPersistentAreaSaveConditionEffect(
          state,
          effect,
        );
        if (boundEffect === undefined) {
          return [];
        }
        return [
          persistentAreaSaveConditionSaveAct(
            state,
            actorId,
            boundEffect,
            "endsTurnInArea",
          ),
        ];
      },
    ),
  );
}

function persistentAreaSaveConditionSaveAct(
  state: BattleState,
  actorId: CombatantId,
  effect: PersistentAreaSaveConditionEffect,
  trigger: "entersArea" | "endsTurnInArea",
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "persistentAreaSaveConditionSave",
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      trigger,
    },
    initialHoles: [
      persistentAreaSaveConditionSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        trigger,
      ),
    ],
  };
}

function activePersistentAreaSaveConditionEscapeEffects(
  state: BattleState,
): readonly PersistentAreaSaveConditionEscapeEffect[] {
  return [...state.combatants].flatMap(([, combatant]) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "persistentAreaSaveConditionEscape") {
        return [];
      }
      const boundEffect = boundPersistentAreaSaveConditionEscapeEffect(
        state,
        effect,
      );
      return boundEffect === undefined ? [] : [boundEffect];
    }),
  );
}

function persistentAreaSaveConditionEscapeDepartureActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) {
    return [];
  }
  return actor.activeEffects.flatMap(
    (effect): readonly BattleActDiscoveryCandidate[] => {
      if (
        !isConditionActiveEffectEndingBy(effect, "escape") ||
        !givesCondition(effect, "restrained") ||
        effect.end.escape.kind !== "abilityCheck"
      ) {
        return [];
      }
      return activePersistentAreaSaveConditionEscapeEffects(state)
        .filter(
          (areaEffect) =>
            areaEffect.effectRef === effect.end.sourceAreaEffectRef &&
            areaEffect.sourceCombatantId === effect.sourceCombatantId &&
            areaEffect.sourceProcedureRef === effect.sourceProcedureRef,
        )
        .map((areaEffect) => ({
          subject: {
            tag: "runtimeCommand" as const,
            actorId,
            command:
              "endPersistentAreaSaveConditionEscapeForDeparture" as const,
            areaId: areaEffect.areaId,
            effectRef: areaEffect.effectRef,
          },
          initialHoles: [],
        }));
    },
  );
}

function persistentAreaSaveConditionEscapeAreaRemovalActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activePersistentAreaSaveConditionEscapeEffects(state).map(
    (effect) => ({
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "endPersistentAreaSaveConditionEscapeForAreaRemoval" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      },
      initialHoles: [],
    }),
  );
}

function activeDirectionalPersistentAreaEffects(
  state: BattleState,
): readonly DirectionalPersistentAreaEffect[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "directionalPersistentArea") {
        return [];
      }
      const boundEffect = boundDirectionalPersistentAreaEffect(state, effect);
      return boundEffect === undefined ? [] : [boundEffect];
    }),
  );
}

function directionalPersistentAreaEndTurnSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activeDirectionalPersistentAreaEffects(state).map((effect) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "directionalPersistentAreaSave" as const,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      directionId: effect.directionId,
      trigger: "endsTurnInLine" as const,
    },
    initialHoles: [
      directionalPersistentAreaSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        "endsTurnInLine",
      ),
    ],
  }));
}

function directionalPersistentAreaDirectionChangeActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendBonusAction(state.currentTurnResources) ||
    !combatantCanTakeActions(state, state.combatants.get(actorId))
  ) {
    return [];
  }
  return activeDirectionalPersistentAreaEffects(state).flatMap((effect) =>
    effect.sourceCombatantId === actorId &&
    directionalPersistentAreaDirectionChangeIsLaterTurn(state, effect)
      ? [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "directionalPersistentAreaDirectionChange" as const,
              areaId: effect.areaId,
              effectRef: effect.effectRef,
              directionId: effect.directionId,
            },
            initialHoles: [
              directionalPersistentAreaDirectionChoiceHole(effect),
            ],
          },
        ]
      : [],
  );
}

function directionalPersistentAreaDirectionChangeIsLaterTurn(
  state: BattleState,
  effect: DirectionalPersistentAreaEffect,
): boolean {
  return (
    effect.castTurn.actorId !== currentActorId(state) ||
    effect.castTurn.round !== state.initiative.round
  );
}

function ramMovablePersistentAreaEndTurnSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activeRamMovablePersistentAreaEffects(state).map((effect) =>
    ramMovablePersistentAreaSaveAct(state, actorId, effect),
  );
}

function ramMovablePersistentAreaRamActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendBonusAction(state.currentTurnResources) ||
    !combatantCanTakeActions(state, state.combatants.get(actorId))
  ) {
    return [];
  }
  return activeRamMovablePersistentAreaEffects(state).flatMap((effect) =>
    effect.sourceCombatantId === actorId
      ? combatantIdsReachableBy(state, actorId).map((targetId) =>
          ramMovablePersistentAreaRamAct(state, actorId, targetId, effect),
        )
      : [],
  );
}

function ramMovablePersistentAreaRepositionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendBonusAction(state.currentTurnResources) ||
    !combatantCanTakeActions(state, state.combatants.get(actorId))
  ) {
    return [];
  }
  return activeRamMovablePersistentAreaEffects(state).flatMap((effect) =>
    effect.sourceCombatantId === actorId
      ? [ramMovablePersistentAreaRepositionAct(actorId, effect)]
      : [],
  );
}

function activeRamMovablePersistentAreaEffects(
  state: BattleState,
): readonly RamMovablePersistentAreaEffect[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "persistentAreaSaveDamage") return [];
      const bound = boundPersistentAreaSaveDamageEffect(combatant, effect);
      return bound?.kind === "collisionReposition"
        ? [
            {
              ...bound.effect,
              lifecycle: bound.facts.lifecycle,
              save: { ability: bound.facts.ability, dc: bound.facts.dc },
              ramMaxMoveFeet: bound.facts.ramMaxMoveFeet,
              damage: bound.facts.damage,
            },
          ]
        : [];
    }),
  );
}

function ramMovablePersistentAreaSaveAct(
  state: BattleState,
  actorId: CombatantId,
  effect: RamMovablePersistentAreaEffect,
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "movableZoneSave",
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      trigger: "endsTurnWithinFiveFeetOfSphere",
    },
    initialHoles: [
      ramMovablePersistentAreaSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        "endsTurnWithinFiveFeetOfSphere",
      ),
    ],
  };
}

function ramMovablePersistentAreaRepositionAct(
  actorId: CombatantId,
  effect: RamMovablePersistentAreaEffect,
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "movableZoneReposition",
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
    initialHoles: [ramMovablePersistentAreaRepositionMovementHole(effect)],
  };
}

function ramMovablePersistentAreaRamAct(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  effect: RamMovablePersistentAreaEffect,
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "movableZoneRam",
      targetId,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      trigger: "rammedBySphere",
    },
    initialHoles: [
      ramMovablePersistentAreaRamMovementHole(targetId, effect),
      ramMovablePersistentAreaSavingThrowOutcomeHole(
        state,
        targetId,
        effect,
        "rammedBySphere",
      ),
    ],
  };
}

function activeMovablePersistentAreaEffects(
  state: BattleState,
): readonly MovablePersistentAreaEffect[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "persistentAreaSaveDamage") return [];
      const bound = boundPersistentAreaSaveDamageEffect(combatant, effect);
      return bound?.kind === "directedReposition"
        ? [
            {
              ...bound.effect,
              lifecycle: bound.facts.lifecycle,
              save: { ability: bound.facts.ability, dc: bound.facts.dc },
              repositionMaxMoveFeet: bound.facts.repositionMaxMoveFeet,
              damage: bound.facts.damage,
            },
          ]
        : [];
    }),
  );
}

function movablePersistentAreaEndTurnSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activeMovablePersistentAreaEffects(state).map((effect) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "movableZoneSave" as const,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      trigger: "endsTurnInArea" as const,
    },
    initialHoles: [
      movablePersistentAreaSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        "endsTurnInArea",
      ),
    ],
  }));
}

function movablePersistentAreaExitActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activeMovablePersistentAreaEffects(state)
    .filter((effect) => effect.shapeShiftSuppressed.includes(actorId))
    .map((effect) => ({
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "persistentAreaSaveDamageExit" as const,
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      },
      initialHoles: [],
    }));
}

function movablePersistentAreaRepositionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (!canRepositionWithMagicAction(state, actorId)) return [];
  return activeMovablePersistentAreaEffects(state).flatMap((effect) =>
    effect.sourceCombatantId === actorId
      ? [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "movableZoneReposition" as const,
              areaId: effect.areaId,
              effectRef: effect.effectRef,
            },
            initialHoles: [movablePersistentAreaRepositionMovementHole(effect)],
          },
        ]
      : [],
  );
}

function protectionRelevantEffectSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return protectionRelevantEffectsForTarget(state, actorId).map((effect) => {
    const hole = protectionRelevantEffectSavingThrowOutcomeHole(
      state,
      actorId,
      effect,
    );
    const relevantEffect = hole.protectionRelevantEffectSave.relevantEffect;
    return {
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "protectionRelevantEffectSave" as const,
        effectRef: spellActiveEffectExecutionRef(effect),
        relevantEffect,
      },
      initialHoles: [hole],
    };
  });
}

// A creature can try to cross on another's turn, for example with a readied spell.
function creatureTypeWardedAreaCrossingSaveActs(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants.keys()].flatMap((actorId) =>
    creatureTypeWardedAreaCrossingSaveHoles(state, actorId).map((hole) => ({
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "creatureTypeWardedAreaCrossingSave" as const,
        effectRef: hole.creatureTypeWardedAreaCrossing.effectRef,
      },
      initialHoles: [hole],
    })),
  );
}

function environmentEndedPersistentAreaActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap(
      (effect): readonly BattleActDiscoveryCandidate[] =>
        environmentEndsPersistentArea(state, effect)
          ? [environmentEndedPersistentAreaAct(actorId, effect)]
          : [],
    ),
  );
}

function environmentEndedPersistentAreaAct(
  actorId: CombatantId,
  effect: EnvironmentEndedPersistentAreaEffect,
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "endPersistentAreaTraitForEnvironment",
      areaId: effect.areaId,
    },
    initialHoles: [],
  };
}

function environmentEndedPersistentAreaSaveDamageActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants].flatMap(([effectOwnerId, combatant]) =>
    combatant.activeEffects.flatMap(
      (effect): readonly BattleActDiscoveryCandidate[] => {
        if (effect.kind !== "persistentAreaSaveDamage") {
          return [];
        }
        const source = state.combatants.get(effect.sourceCombatantId);
        if (source === undefined) return [];
        const bound = boundPersistentAreaSaveDamageEffect(source, effect);
        if (bound?.kind !== "sourceTurnTranslation") return [];
        return [
          environmentEndedPersistentAreaSaveDamageAct(
            actorId,
            effectOwnerId,
            bound.effect,
          ),
        ];
      },
    ),
  );
}

function environmentEndedPersistentAreaSaveDamageAct(
  actorId: CombatantId,
  effectOwnerId: CombatantId,
  effect: EnvironmentEndedPersistentAreaSaveDamageEffect,
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "endPersistentAreaSaveDamageForEnvironment",
      effectOwnerId,
      effectRef: spellActiveEffectExecutionRef(effect),
    },
    initialHoles: [
      areaWindStrengthHole(
        effect.areaId,
        spellActiveEffectExecutionRef(effect),
      ),
    ],
  };
}

function linkedDefenseResistanceDamageShareSeparationActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants].flatMap(([targetId, combatant]) =>
    combatant.activeEffects.flatMap(
      (effect): readonly BattleActDiscoveryCandidate[] =>
        isLinkedDefenseResistanceDamageShareEffect(effect)
          ? [
              linkedDefenseResistanceDamageShareSeparationAct(
                actorId,
                targetId,
                effect,
              ),
            ]
          : [],
    ),
  );
}

function linkedDefenseResistanceDamageShareSeparationAct(
  actorId: CombatantId,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "linkedDefenseResistanceDamageShare" }
  >,
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "linkedDefenseResistanceDamageShareSeparation",
      effectRef: spellActiveEffectExecutionRef(effect),
      targetId,
    },
    initialHoles: [
      linkedDefenseResistanceDamageShareSeparationFactsHole({
        sourceCombatantId: effect.sourceCombatantId,
        sourceProcedureRef: effect.sourceProcedureRef,
        targetId,
      }),
    ],
  };
}

export function movementActs(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !combatantCanMoveInState(state, actorId) ||
    !canSpendMovement(state.currentTurnResources)
  ) {
    return [];
  }
  const movementHoleForActor = movementHole(
    state,
    actorId,
    battleObserverSenses,
  );

  return [
    {
      subject: { tag: "runtimeCommand", actorId, command: "move" },
      initialHoles: [withCarriedCreature(state, movementHoleForActor)],
    },
    ...fixedCostMovementReplacementActs(state, actorId, movementHoleForActor),
  ];
}

function fixedCostMovementReplacementActs(
  state: BattleState,
  actorId: CombatantId,
  hole: ReturnType<typeof movementHole>,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) {
    return [];
  }
  return actor.activeEffects.flatMap(
    (effect): readonly BattleActDiscoveryCandidate[] => {
      if (
        effect.kind !== "fixedCostMovementReplacement" ||
        effect.usedThisTurn
      ) {
        return [];
      }
      const boundEffect = boundFixedCostMovementReplacementEffect(
        state,
        effect,
      );
      if (
        boundEffect === undefined ||
        Number(hole.movementBudgetFeet) < Number(boundEffect.movementCostFeet)
      ) {
        return [];
      }
      return [
        {
          subject: {
            tag: "runtimeCommand" as const,
            actorId,
            command: "fixedCostMovementReplacement" as const,
            effectRef: spellActiveEffectExecutionRef(effect),
          },
          initialHoles: [
            fixedCostMovementReplacementHole(state, hole, boundEffect),
          ],
        },
      ];
    },
  );
}

export function dashActsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) return [];
  const speedKinds = representedMovementSpeedKinds(state, actor);

  return speedKinds.map((speedKind) => ({
    subject: dashSubjectForSpeedKind(actorId, speedKind),
    initialHoles: [],
  }));
}

export function dashSubjectForSpeedKind(
  actorId: CombatantId,
  speedKind: BattleMovementSpeedKind,
): Extract<BattleSubject, { readonly tag: "action"; readonly action: "dash" }> {
  return { tag: "action", actorId, action: "dash", speedKind };
}

export function statBlockMultiattackActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (
    !isStatBlockBattleCreatureState(actor) ||
    !combatantCanTakeActions(state, actor) ||
    !hasTurnActionResource(state.currentTurnResources)
  ) {
    return [];
  }
  const origin = actor.origin;
  return statBlockMultiattackBindings(origin.execution).flatMap((binding) => {
    const dispatchResourceDemand =
      statBlockMultiattackDispatchResourceDemandForActor(state, actor, binding);
    if (
      !statBlockMultiattackResourcesAvailable(
        origin.execution,
        binding,
        dispatchResourceDemand,
      )
    ) {
      return [];
    }
    return [
      {
        subject: {
          tag: "action" as const,
          actorId,
          action: "multiattack" as const,
          procedureRef: binding.procedureRef,
        },
        initialHoles: [],
      },
    ];
  });
}

export function statBlockBonusActionOptionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (
    actor?.origin.kind !== "statBlock" ||
    !combatantCanTakeActions(state, actor) ||
    !canSpendBonusAction(state.currentTurnResources)
  ) {
    return [];
  }
  const origin = actor.origin;
  return statBlockBonusActionOptionBindings(origin.execution).flatMap(
    (binding) =>
      binding.procedure.standardActions.flatMap((standardAction) => {
        if (
          !statBlockProcedureResourcesAvailable(
            origin.execution,
            binding.procedureRef,
          )
        ) {
          return [];
        }
        if (
          standardAction === "hide" &&
          !canHideInCurrentCircumstances(state, actorId)
        ) {
          return [];
        }
        return [
          {
            subject: {
              tag: "bonusAction" as const,
              actorId,
              action: "statBlockActionOption" as const,
              procedureRef: binding.procedureRef,
              standardAction,
            },
            initialHoles:
              standardAction === "hide"
                ? [hideSkillCheck(state, actorId).hole]
                : [],
          },
        ];
      }),
  );
}

export function actorHasStatBlockMultiattackActionResource(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  const actor = state.combatants.get(actorId);
  const statBlockExecution =
    actor?.origin.kind === "statBlock" ? actor.origin.execution : null;
  if (statBlockExecution === null) return false;
  return hasStatBlockMultiattackContinuationResource(
    state.currentTurnResources.actionResources,
    actorId,
    statBlockExecution,
  );
}

export function currentActorHasOpenStatBlockMultiattackDispatch(
  state: BattleState,
): boolean {
  return actorHasStatBlockMultiattackActionResource(
    state,
    currentActorId(state),
  );
}

export function actorHasClassFeatureExtraAttackActionResource(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  return state.currentTurnResources.actionResources.some((resource) =>
    isClassFeatureExtraAttackActionResource(resource, actorId),
  );
}

/** What a creature can do between the attacks of its own or another's Multiattack. */
const ANY_CREATURES_COMMANDS_DURING_MULTIATTACK = [
  // SRD Grappling, "Ending a Grapple": "the grappler can release the target
  // at any time (no action required)."
  "releaseGrapple",
  // A creature can cross a ward on another's turn, for example with a Reaction.
  "creatureTypeWardedAreaCrossingSave",
] as const satisfies readonly BattleRuntimeCommand[];

const STAT_BLOCK_MULTIATTACK_CONTINUATION_COMMANDS = [
  ...ANY_CREATURES_COMMANDS_DURING_MULTIATTACK,
  "endTurn",
  "move",
  "executeDirectedMove",
  "standFromProne",
  "detachFromCreature",
  "dropProne",
  "escapeGrappleWithMovement",
  // The table's reports, not acts of the monster. A hit can push a creature
  // across a ward's edge between two of the attacks.
  "reportReadyTrigger",
  "reportCreatureTypeWardedAreaOccupants",
  ...OBJECT_INTERACTION_COMMANDS,
] as const satisfies readonly BattleRuntimeCommand[];

export function subjectAllowedDuringStatBlockMultiattackDispatch(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  const actorId = currentActorId(state);
  if (subject.tag === "runtimeCommand") {
    const commands: readonly BattleRuntimeCommand[] =
      subject.actorId === actorId
        ? STAT_BLOCK_MULTIATTACK_CONTINUATION_COMMANDS
        : ANY_CREATURES_COMMANDS_DURING_MULTIATTACK;
    return commands.includes(subject.command);
  }
  if (
    subject.tag !== "action" ||
    subject.actorId !== actorId ||
    subject.action !== "attack"
  ) {
    return false;
  }
  const actor = state.combatants.get(actorId);
  if (!isStatBlockBattleCreatureState(actor)) return false;
  return state.currentTurnResources.actionResources.some(
    (resource): boolean =>
      subject.procedureRef !== undefined &&
      statBlockMultiattackActionResourceMatchesProcedure(
        resource,
        actorId,
        actor.origin.execution,
        subject.procedureRef,
      ),
  );
}

/** Whether the actor still has an action for one that ends an effect. */
function actorCanTakeEffectEndingAction(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  return (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    !actorHasStatBlockMultiattackActionResource(state, actorId) &&
    canSpendUnlistedAction(state.currentTurnResources)
  );
}

/** The actor's action to extinguish the fire on itself. */
function extinguishFireActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  return actor !== undefined &&
    fireCanBeExtinguishedBy(state, actor) &&
    actorCanTakeEffectEndingAction(state, actorId)
    ? [
        {
          subject: { tag: "action", actorId, action: "extinguishFire" },
          initialHoles: [],
        },
      ]
    : [];
}

/** The misty actor's Magic action or Bonus Action to end the form on itself. */
function endMistCloudFormActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (!combatantCanTakeActions(state, actor)) return [];
  const byMagicAction =
    mistCloudFormEndedBy(actor, "magicAction") !== undefined &&
    !actorHasStatBlockMultiattackActionResource(state, actorId) &&
    canSpendAction(state.currentTurnResources, "magic");
  const byBonusAction =
    mistCloudFormEndedBy(actor, "bonusAction") !== undefined &&
    canSpendBonusAction(state.currentTurnResources);
  return [
    ...(byMagicAction
      ? [
          {
            subject: {
              tag: "action" as const,
              actorId,
              action: "endMistCloudForm" as const,
            },
            initialHoles: [],
          },
        ]
      : []),
    ...(byBonusAction
      ? [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "endMistCloudFormWithBonusAction" as const,
            },
            initialHoles: [],
          },
        ]
      : []),
  ];
}

/** The enclosed actor's action to roll the barrier around it. */
function rollEnclosingBarrierActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const hole = rollEnclosingBarrierMovementHole(state, actorId);
  return hole !== null && actorCanTakeEffectEndingAction(state, actorId)
    ? [
        {
          subject: { tag: "action", actorId, action: "rollEnclosingBarrier" },
          initialHoles: [hole],
        },
      ]
    : [];
}

/** The table's rulings that a fire is doused, submerged, or suffocated. */
function endBurningForEnvironmentActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants.values()].flatMap((creature) =>
    fireCanGoOutOn(creature)
      ? [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "endBurningForEnvironment" as const,
              targetId: creature.combatantId,
            },
            initialHoles: [],
          },
        ]
      : [],
  );
}

/** What the actor can spend movement on to detach itself from a creature. */
function detachFromCreatureActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (!canSpendMovement(state.currentTurnResources)) return [];
  return selfDetachableAttachments(state, actorId).map((attachment) => ({
    subject: attachmentRuntimeSubject(
      actorId,
      "detachFromCreature",
      attachment,
    ),
    initialHoles: [],
  }));
}

/** The table's rulings that something moved a monster and its target apart. */
function endAttachmentActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return battleAttachments(state).map((attachment) => ({
    subject: attachmentRuntimeSubject(actorId, "endAttachment", attachment),
    initialHoles: [],
  }));
}

function attachmentRuntimeSubject(
  actorId: CombatantId,
  command: "detachFromCreature" | "endAttachment",
  { hostId, effect }: BattleAttachment,
): BattleActDiscoveryCandidate["subject"] {
  return {
    tag: "runtimeCommand",
    actorId,
    command,
    targetId: hostId,
    effectRef: effect.effectRef,
  };
}

/** The actor's actions to detach monsters from itself or another creature. */
function detachMonsterActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (!actorCanTakeEffectEndingAction(state, actorId)) return [];
  return attachmentsDetachableByAction(state, actorId).map((attachment) => ({
    subject: {
      tag: "action",
      actorId,
      action: "detachCreature",
      targetId: attachment.hostId,
      effectRef: attachment.effect.effectRef,
    },
    initialHoles: Match.value(
      detachMonsterRequest(state, attachment, actorId),
    ).pipe(
      Match.when({ kind: "none" }, () => []),
      Match.when({ kind: "check" }, ({ check }) => [check.hole]),
      Match.when({ kind: "reachFact" }, ({ hole }) => [hole]),
      Match.exhaustive,
    ),
  }));
}

/** The actor's actions to stanch its own wounds or another creature's. */
function stanchWoundActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (!actorCanTakeEffectEndingAction(state, actorId)) return [];
  return [...state.combatants.values()].flatMap((target) =>
    stanchableWounds(target).map((wound) => ({
      subject: {
        tag: "action" as const,
        actorId,
        action: "stanchWound" as const,
        targetId: target.combatantId,
        effectRef: wound.effectRef,
      },
      initialHoles: [
        stanchWoundSkillCheck(state, wound, {
          actorId,
          targetId: target.combatantId,
        }).hole,
      ],
    })),
  );
}

/** The actor's Study actions to see through the illusions that fool it. */
function studyIllusionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (
    !combatantCanTakeActions(state, actor) ||
    actorHasStatBlockMultiattackActionResource(state, actorId) ||
    !canSpendAction(state.currentTurnResources, "study")
  ) {
    return [];
  }
  return [
    ...perceivedPhantasms(state, actor).map((phantasm) => ({
      subject: {
        tag: "action" as const,
        actorId,
        action: "studyPhantasm" as const,
        effectRef: phantasm.effectRef,
      },
      initialHoles: [studyPhantasmSkillCheck(state, actorId, phantasm).hole],
    })),
    ...illusoryImages(state)
      .filter((image) => creatureIsFooledByImage(image, actorId))
      .map((image) => ({
        subject: {
          tag: "action" as const,
          actorId,
          action: "studyIllusoryImage" as const,
          effectOwnerId: image.sourceCombatantId,
          effectRef: image.effectRef,
        },
        initialHoles: [
          studyIllusoryImageSkillCheck(state, actorId, image).hole,
        ],
      })),
  ];
}

/** The Magic action with which the actor moves an image of its own. */
function moveIllusoryImageActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (
    !combatantCanTakeActions(state, actor) ||
    !canSpendAction(state.currentTurnResources, "magic") ||
    combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  ) {
    return [];
  }
  return illusoryImages(state)
    .filter((image) => image.sourceCombatantId === actorId)
    .map((image) => ({
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "moveIllusoryImage" as const,
        areaId: image.areaId,
        effectRef: image.effectRef,
      },
      initialHoles: [illusoryImageMoveFactsHole(image)],
    }));
}

/** The damage the actor's phantasms can deal on its turn, which costs nothing. */
function dealPhantasmDamageActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return phantasmsThatCanDamage(state, actorId).map((damaging) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "dealPhantasmDamage" as const,
      targetId: damaging.targetId,
    },
    initialHoles: [phantasmReachFactsHole(state, damaging)],
  }));
}

export function hasTurnActionResource(state: ActionEconomyState): boolean {
  return (
    canSpendAction(state, "attack") &&
    state.actionResources.some((resource) => resource.source === "turn")
  );
}

export function spendTurnAction<T extends ActionEconomyState>(
  state: T,
): Result.Result<T, "no action resource available"> {
  const turnActionResourceIndex = state.actionResources.findIndex(
    (resource) => resource.source === "turn",
  );
  if (turnActionResourceIndex === -1 || !canSpendAction(state, "attack")) {
    return Result.fail("no action resource available");
  }

  return Result.succeed(
    spendActionResourceAtIndex(state, turnActionResourceIndex),
  );
}

export function isStatBlockBattleCreatureState(
  combatant: BattleCreatureState | undefined,
): combatant is StatBlockBattleCreatureState {
  return combatant?.origin.kind === "statBlock";
}

// KERNEL-COVERAGE: runtime-owner BATTLE.RELATIONSHIP_DISCOVERY

/** Stand from Prone or Drop Prone, whichever the actor can take now. */
function proneTransitionActs(
  state: BattleState,
  actor: BattleCreatureState,
): BattleActDiscoveryCandidate[] {
  const actorId = actor.combatantId;
  if (standFromProneCostFeet(state, actorId) !== null) {
    return [
      {
        subject: { tag: "runtimeCommand", actorId, command: "standFromProne" },
        initialHoles: [],
      },
    ];
  }
  return dropProneAvailable(state, actor)
    ? [
        {
          subject: {
            tag: "runtimeCommand",
            actorId: actor.combatantId,
            command: "dropProne",
          },
          initialHoles: [],
        },
      ]
    : [];
}

/** One Martial Arts Bonus Action Unarmed Strike for each damage type option. */
function martialArtsBonusUnarmedStrikeActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !combatantCanTakeActions(state, state.combatants.get(actorId)) ||
    !canSpendBonusAction(state.currentTurnResources)
  ) {
    return [];
  }
  return martialArtsBonusUnarmedStrikeActionOptionsForActor(
    state,
    actorId,
  ).flatMap((strike) =>
    attackTargetChoices(state, actorId, strike).length === 0
      ? []
      : [
          {
            subject: {
              tag: "bonusAction" as const,
              actorId,
              action: "martialArtsUnarmedStrike" as const,
              ...attackExecutionSelectionForOption(strike),
            },
            initialHoles: [attackTargetHole(state, actorId, strike)],
          },
        ],
  );
}

/**
 * The Light property's extra attack with each off-hand weapon option. With
 * Nick it is part of the Attack action and keeps the Bonus Action, so only
 * that route is offered.
 */
function offHandExtraAttackActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (!combatantCanTakeActions(state, state.combatants.get(actorId))) return [];
  return offHandAttackActionOptionsForActor(state, actorId).flatMap(
    (offHand): readonly BattleActDiscoveryCandidate[] => {
      if (
        !offHandAttackPrerequisiteMet(state, actorId, offHand) ||
        attackTargetChoices(state, actorId, offHand).length === 0
      )
        return [];
      const initialHoles = [attackTargetHole(state, actorId, offHand)];
      const selection = attackExecutionSelectionForOption(offHand);
      if (offHandAttackNickProcedureRef(state, actorId, offHand) !== undefined)
        return [
          {
            subject: {
              tag: "attackActionOffHandAttack",
              actorId,
              ...selection,
            },
            initialHoles,
          },
        ];
      return canSpendBonusAction(state.currentTurnResources)
        ? [
            {
              subject: {
                tag: "bonusAction",
                actorId,
                action: "offHandAttack",
                ...selection,
              },
              initialHoles,
            },
          ]
        : [];
    },
  );
}
