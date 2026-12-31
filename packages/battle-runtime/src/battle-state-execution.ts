import type { DamageDiePosition } from "./battle-reducer/heroic-inspiration-damage-die.ts";
import type { HeldConsumable } from "./held-consumable.ts";
import type { HeldItemChargePool } from "./held-item-charge-pool.ts";
import type { BattleDeferredMarkedSecondaryDamage } from "./battle-reducer/marked-secondary-damage.ts";
import type {
  BoundSupportedAttackActionOption,
  StatBlockAttackForcedMovementRider,
  CharacterAttackExecutionSelection,
} from "./battle-action-options.ts";
import type { WeaponBonusTemplateMagic } from "./character-weapon-execution-schema.ts";
import type { AuthoredSpellInvocationCastingFacts } from "./procedure-execution/spell-invocation-casting-facts.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
import type { AttackPresentationJoinIssue } from "./attack-presentation-contract.ts";
import type {
  AbilityCheckRollModeSpellEffect,
  BrightRadiusIlluminationEmissionFacts,
  DimIlluminationEmissionFacts,
  BattleLightEmission,
  BattleLightEmitterOpaqueCoverInteraction,
  BattleImmediateAreaAudibleBoom,
  CantripSpellAttackSequenceTargeting,
  ConditionImmunityActiveEffectTemplate,
  CreatureTypeProtectionSpellTargeting,
  HealingSpellActionCost,
  HealingSpellTargeting,
  HeldLightHurlMechanicalFacts,
  MarkedDamageRiderCastAbilityCheckBehavior,
  PreparedSpellAttackSequenceTargeting,
  RollModifierSpellTargeting,
  ScalarBuffSpellEffect,
  ScalarBuffSpellTargeting,
  SpellAttackDamagePayload,
  SpellAttackDamageTargeting,
  SpellAttackMissDamage,
  SpellComponent,
  SaveGatedConditionSpellEffect,
  SpellFailedSaveConditionEffect,
  SpellFailedSaveConditionEffectBase,
  SpellFailedSaveConditionRepeatSaveLifecycle,
  SpellFailedSaveFixedConditionNoRepeatLifecycle,
  SpellFailedSavePostDamageRider,
  SpellHostedWeaponAttackBonusDamageApplicability,
  SpellObjectHitEffect,
  SpellPostDamageRider,
  SpellPostSaveAreaEffect,
  SpellAddresseeRequirement,
  SpellSavingThrowRollModeRule,
  SpellCreatureSummoning,
  SpellCreatureReanimation,
  SpellRevival,
  SummonedCreatureDeparture,
  SummonedMountRiders,
  SummoningCast,
  SpellAccompaniedTeleportation,
  SpellTeleportationCompanion,
  SavingThrowAdvantageAndMaximizedHealingEffectTemplates,
  SpellAnyNumberOfTargetsTargeting,
  SpellTargetListTargeting,
  MistCloudFormEffectTemplates,
  UnhinderedMovementEffectTemplates,
} from "./procedure-execution/spell-execution-vocabulary.ts";
export type {
  AbilityCheckRollModeSpellEffect,
  BattleIlluminationEmissionFacts,
  BrightAndDimIlluminationEmissionFacts,
  BrightIlluminationEmissionFacts,
  BrightRadiusIlluminationEmissionFacts,
  DimIlluminationEmissionFacts,
  BattleLightEmission,
  BattleLightEmitterOpaqueCoverInteraction,
  BattleImmediateAreaAudibleBoom,
  CantripSpellAttackSequenceTargeting,
  ConditionImmunityActiveEffectTemplate,
  CreatureTypeProtectionSpellTargeting,
  HealingSpellActionCost,
  HealingSpellTargeting,
  HeldLightHurlMechanicalFacts,
  MarkedDamageRiderCastAbilityCheckBehavior,
  PreparedSpellAttackSequenceTargeting,
  RollModifierSpellTargeting,
  ScalarBuffSpellEffect,
  ScalarBuffSpellTargeting,
  SpellAttackDamagePayload,
  SpellAttackDamageTargeting,
  SpellAttackMissDamage,
  SpellComponent,
  SpellConditionCountedRepeatSave,
  SpellFailedSaveConditionChoiceEffect,
  SaveGatedConditionSpellEffect,
  SpellFailedSaveConditionEffect,
  SpellFailedSaveConditionEffectBase,
  SpellFailedSaveConditionRepeatSaveLifecycle,
  SpellFailedSaveConditionExpiration,
  SpellFailedSaveConditionNoRepeatLifecycle,
  SpellFailedSaveFixedConditionNoRepeatLifecycle,
  SpellFailedSaveFixedConditionEffect,
  SpellFailedSavePostDamageRider,
  SpellHostedWeaponAttackBonusDamageApplicability,
  SpellObjectHitEffect,
  SpellPostDamageRider,
  SpellPostSaveAreaEffect,
  SpellAddresseeRequirement,
  SpellSavingThrowRollModeRule,
  SpellRevival,
  SpellTargetListTargeting,
} from "./procedure-execution/spell-execution-vocabulary.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.retaliation-reaction-attack
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.initiative-proficiency-and-swap
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-ability-check-roll-mode
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.rogue-steady-aim
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ongoing-spell-ending
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-flaming-sphere-hazard-ram
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mirror-image-hit-interception
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spike-growth-movement-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-self-transformation-mode
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dragons-breath-initial
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dragons-breath-granted-action
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-moonbeam-movable-zone
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.monk-focus-battle-options
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-gust-of-wind-line
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy spell.invocation-glyph-stored-summon-object-placement
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-action-interdiction
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-weapon-enhancement
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-web-restraint-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magical-darkness-point-origin
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-duration-and-concentration
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-missed-spell-attack-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature unit-feature.metamagic-damage-dice-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-hypnotic-pattern-control
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-acid-arrow-attack-timing
// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner spell.creature-type-protection-and-charm spell.hit-point-restoration spell.invocation-after-hit-damage spell.invocation-after-hit-damage-illumination spell.invocation-after-hit-restraint-turn-start-damage spell.invocation-after-hit-timed-damage-save spell.invocation-attack-roll-advantage-save spell.invocation-blur-attack-roll-defense spell.invocation-chained-attack-damage spell.invocation-command-approach-route spell.invocation-command-drop-held-object spell.invocation-command-flee-route spell.invocation-command-halt-grovel spell.invocation-condition-immunity-turn-start-temporary-hit-points spell.invocation-condition-removal-protection spell.invocation-condition-save spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-dancing-lights-movable-dim-light spell.invocation-expeditious-retreat-dash spell.invocation-feather-fall-mitigation spell.invocation-fog-cloud-obscurement spell.invocation-forced-reaction-movement spell.invocation-grease-ground-hazard spell.invocation-held-light-emitter spell.invocation-hideous-laughter-repeat-save-lifecycle spell.invocation-independent-attack-sequence spell.invocation-jump-movement-replacement spell.invocation-make-stable spell.invocation-marked-damage-rider spell.invocation-object-light spell.invocation-roll-modifier spell.invocation-sanctuary-targeting-interdiction spell.invocation-save-gated-condition-immunity spell.invocation-see-invisible-observer-sight spell.invocation-self-ability-check-advantage spell.invocation-self-teleport spell.invocation-sleep-repeat-save-lifecycle spell.invocation-sleep-target-admission spell.invocation-spell-hosted-weapon-attack spell.invocation-weapon-damage-rider spell.reaction-counterspell spell.reaction-hellish-rebuke spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bardic-inspiration-failed-d20-test unit-feature.bardic-inspiration-grant unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.innate-sorcery-activation unit-feature.magic-action-save-gated-condition unit-feature.martial-arts-attack-projection unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-saving-throw-roll-mode unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.weapon-mastery-cleave unit-feature.weapon-mastery-sap unit-feature.weapon-mastery-topple unit-feature.zero-hit-point-replacement
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-direct-condition
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DRAGONS_BREATH_GRANTED_ACTION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-direct-condition-removal
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.hide-action-obscurement-permission
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.fighter-tactical-master unit-feature.weapon-mastery-push unit-feature.weapon-mastery-slow
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-die-minimum
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS BATTLE.COMPOSITION.REDUCER_SPINE_CONTRACT BATTLE.COMPOSITION.REDUCER_ROUTE_CONNECTOR BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY BATTLE.SPELL.INVOCATION_RESOURCE_PROCEDURE BATTLE.SPELL.READIED_RESPONSE_PROCEDURE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GREASE_GROUND_HAZARD_LIFECYCLE BATTLE.SPELL.FOG_CLOUD_OBSCUREMENT_LIFECYCLE BATTLE.SPELL.OBJECT_LIGHT_EMITTER_LIFECYCLE BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE BATTLE.SPELL.HELD_LIGHT_EMITTER_LIFECYCLE BATTLE.SPELL.SPELL_CREATED_HELD_OBJECT_LIFECYCLE BATTLE.SPELL.DANCING_LIGHTS_EMITTER_LIFECYCLE BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FEATHER_FALL_MITIGATION_LIFECYCLE BATTLE.SPELL.JUMP_MOVEMENT_REPLACEMENT_LIFECYCLE BATTLE.SPELL.FORCED_REACTION_MOVEMENT_LIFECYCLE BATTLE.SPELL.SELF_TELEPORT_LIFECYCLE BATTLE.SPELL.BLUR_ATTACK_ROLL_DEFENSE_LIFECYCLE BATTLE.SPELL.DRAGONS_BREATH_INITIAL_EFFECT_STATE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MAGICAL_DARKNESS_POINT_ORIGIN_LIFECYCLE BATTLE.SPELL.REACTION_CASTING_TIME
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS BATTLE.SPELL.WEAPON_HOSTED_ATTACK_AND_RIDERS BATTLE.SPELL.MARKED_DAMAGE_RIDER_TRANSFER
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIRROR_IMAGE_HIT_INTERCEPTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECT_CONDITION_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ACID_ARROW_ATTACK_TIMING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_SEEKING_SPELL_ATTACK_REROLL BATTLE.FEATURE.METAMAGIC_EMPOWERED_DAMAGE_DICE_REROLL
import type {
  ActionEconomyState,
  ObjectInteractionRuling,
  ObjectInteractionState,
  RuntimeActionResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import type {
  ArmorClass,
  ArmorClassBaseSource,
  ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import type { WornItemBonus } from "@dnd/shared-algebras/worn-item-algebra";
import type {
  ConditionState,
  StrengthAndDexteritySaveFailingCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import type {
  CoverBenefit,
  SaveCoverBenefit,
} from "@dnd/shared-algebras/cover-algebra";
import type {
  AttackOutcomeEvent,
  AttackOutcomeFacts,
  AttackOutcomeTrigger,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { DeathSaveRuntimeState } from "@dnd/shared-algebras/death-saves-algebra";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { InitiativeStack } from "@dnd/shared-algebras/initiative-algebra";
import type {
  HoleId,
  HoleInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { validateRolledDiceForDiceExpr } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { SpellCombiningKey } from "./procedure-execution/spell-combining-key.ts";
import type { BattleDamageRelationshipQuestionId } from "./battle-reducer/damage-relationship-question-id.ts";
import {
  type ATTACK_ROLL_FEATURE_ACTIVATION_MODES,
  type AttackRollMode,
  type AttackRollResult,
  type D20TestRoll,
  type D20TestRolledDieKey,
  type RolledDiceGroup,
  type RuntimeHole,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  type CreatureType,
  type HeroicInspiration,
} from "@dnd/shared/game-facts";
import {
  AbilityModifier,
  AttackBonus,
  DamageAmount,
  DieRollResult,
  type ClassLevel,
  type D20Roll,
  DifficultyClass,
  Hp,
  MovementFeet,
  movementFeet,
  type Condition,
  type BonusCoverType,
  type CoverType,
  type RuledCoverType,
  type D6RollResult,
  type DamageDieSize,
  type EquipmentHand,
  type ReadonlyNonEmptyArray,
  type Index,
  type ResourceCount,
  type Initiative,
  type Round as RoundType,
  type PositiveInteger as PositiveIntegerType,
  DAMAGE_TYPES,
} from "@dnd/shared/types";
import type { Language } from "@dnd/shared/game-facts";
import type {
  Ability,
  ChallengeRating,
  DamageType,
  DcSource,
  DiceExpr,
  Size,
  Skill,
  SpellMechanics,
  WeaponProficiency,
} from "@dnd/surface/surface/types";
import { SELF_RESTORATION_CONDITIONS } from "@dnd/shared/game-facts";
import type {
  SpellCastingSource,
  SpellDefinitionRuleFacts,
} from "./procedure-execution/spell-rule-facts.ts";
import type {
  BoundCharacterUnarmedStrikeActionOption,
  BoundCharacterWeaponAttackActionOption,
  BattleTraitLight,
  BoundAttackExecutionSelection,
  StatBlockAttackGrappleHold,
  SupportedAttackActionOption,
} from "./battle-action-options.ts";
import type { BattlePendingProcedure } from "./battle-pending-procedure.ts";

export type BattleSpellAdmissionSource = SpellAdmissionIdentity & {
  readonly mechanics: SpellMechanics;
  /** The record's own range, when the caster's features increased it. */
  readonly authoredRange?: SpellMechanics["range"];
  /** Projected exactly once while authored spell admission is still in scope. */
  readonly spellDefinitionRuleFacts: SpellDefinitionRuleFacts;
  readonly castingSource: SpellCastingSource;
  /**
   * Resource pool refs that can free-cast this spell through a class feature.
   * Populated at spell-admission time so reducer execution does not need to
   * dispatch on the spell's authored id.
   */
  readonly spellAccessFreeCastResourcePoolRefs: readonly BattleResourcePoolExecutionRef[];
};

/**
 * Runtime-facing spell source after admission. The authored mechanics shell is
 * intentionally excluded here so consumers can migrate without re-parsing it.
 */
export type BattleSpellExecutionSource = Omit<
  BattleSpellAdmissionSource,
  "mechanics" | "authoredRange"
>;

/**
 * Remove the authored mechanics shell once a spell has crossed admission.
 * Profile admission owns the call site; execution consumers receive only the
 * projected Definition facts and dynamic casting source.
 */
export function battleSpellExecutionSourceFromAdmission<
  S extends BattleSpellAdmissionSource,
>(source: S): Omit<S, "mechanics" | "authoredRange"> {
  const {
    mechanics: _mechanics,
    authoredRange: _authoredRange,
    ...executionSource
  } = source;
  return executionSource;
}
import type {
  AttackDamageDieFloorChoiceFill,
  AttackDamageDieFloorChoiceProcedureRefs,
} from "./battle-reducer/attack-damage-die-floor-choice.ts";
import type {
  AttackDamageAbilityModifierChoice,
  AttackDamageAbilityModifierChoiceFill,
} from "./battle-reducer/attack-damage-ability-modifier-choice.ts";
import type {
  CharacterBattleD20Statistics,
  CharacterBattleInvocationFeature,
  BattleWalkSpeed,
  CharacterBattleLoadoutRef,
  HeldWeaponLoadoutSlot,
} from "./character-creature-execution-facts.ts";
import type { BattleDruidWildShapeKnownFormRuntime } from "./druid-wild-shape-known-form-runtime.ts";
import type { BattlePositiveHpUnconscious } from "./positive-hp-unconscious.ts";
import type {
  BattleStatBlockCombatantMechanics,
  StatBlockBattleOrigin,
} from "./stat-block-combatant-execution-state.ts";
import type { StatBlockCombatantTemplate } from "./stat-block-combatant-template.ts";
import type {
  BattleStatBlockExecutionSource,
  StatBlockExecutionAdmission,
  StatBlockExecutionSnapshot,
  StatBlockResourceGraphAdmissionFailure,
} from "./stat-block-execution-state.ts";
import type {
  StatBlockId,
  SurfaceCondition,
  UnitId,
} from "@dnd/shared/game-facts";
import type { SpellAdmissionIdentity } from "./procedure-execution/spell-combining-key.ts";
import type {
  BattleExhaustionLevel,
  ExhaustionD20TestPenalty,
} from "./battle-reducer/exhaustion.ts";
import type { BattleCompanionDurableId } from "./companion-state.ts";

export type BattleStatBlockExecutionCatalog = {
  readonly getStatBlock: (
    statBlockId: StatBlockId,
  ) => Option.Option<BattleStatBlockExecutionSource>;
};
import {
  type BattleInterruptTrigger,
  type BattleReadiedSpellTrigger,
} from "./battle-interrupt-triggers.ts";
import { Match, Option } from "effect";
import {
  type ActionHideSubject,
  type ActionSearchSubject,
  type BattleAttackExecutionSelection,
  type BattleInterruptAttackExecutionSelection,
  type BattleInterruptSubject,
  type BattleMovementSpeedKind,
  type BattleSubject,
  type BonusActionStandardActionSubject,
  type SpellInvocationRef,
  type MonkFocusFlurryOfBlowsStrikeSubject,
  type ReadiedAttackWeaponChange,
} from "./battle-subjects.ts";
import {
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattleActivationAlternateCost,
  type CharacterBattleSpellSlotForFeatureUseExchange,
  type CharacterBattleMetamagicState,
  type CharacterBattleResourceState,
  type CharacterBattleSpellcastingExecutionState,
} from "./character-battle-resource-execution.ts";
import type {
  CharacterUnitProcedureSource,
  CharacterUnitProcedureExecution,
  CharacterExecutionState,
  CharacterProcedureBindingSnapshot,
  UnitFeatureProcedureExecution,
  UnitSupportProcedureExecution,
} from "./character-execution-vocabulary.ts";
import type {
  SpellExecutableExecutionOf,
  SpellProcedureInput,
  SpellProcedureExecution,
  RuntimeSpellProcedureExecution,
} from "./character-execution.ts";
import type {
  SpawnedCompanionLifecycleExecutionFacts,
  CreateSpatialMeleeSpellAttackProxySpellProcedureExecution,
  DirectConditionSpellProcedureExecution,
  GrantedAreaSaveDamageActionSpellProcedureExecution,
  MeleeHitRetaliatoryDamageMode,
  RepeatableAreaSaveDamageSpellProcedureExecution,
  SaveGatedConditionWithRepeatSpellProcedureExecution,
  SpellRuleExecutionFactsOwner,
  SaveGatedTurnConstraintFacts,
  StagedSaveConditionSpellProcedureExecution,
  TemporaryAbilityCheckRollModeConcurrentDurationModeLimit,
  TemporaryAbilityCheckRollModeSelectedMode,
  SaveGatedDamageCastingTime,
  SpellEmanationAuraSpellProcedureExecution,
  CasterMoveRepositionPersistentAreaDamage,
  CasterMoveRepositionPersistentAreaLifecycle,
  OriginAttachedPersistentAreaCasterBonusAction,
  OriginAttachedPersistentAreaDamage,
  OriginAttachedPersistentAreaLifecycle,
  SourceTurnStrikePersistentAreaDamage,
  SourceTurnStrikePersistentAreaLifecycle,
  SpatialManifestationPersistentAreaDamage,
  SpatialManifestationPersistentAreaLifecycle,
  PersistentAreaSaveCompositeHazard,
  CantripHitPush,
} from "./procedure-execution/spell-procedure-execution.ts";
import type {
  CantripSpellAccess,
  LeveledSpellInvocationResource,
  LeveledSpellAccess,
  SaveGatedConditionSpellTargeting,
  SaveGatedDamageSpellTargeting,
  SpellTargeting,
} from "./procedure-execution/spell-invocation-vocabulary.ts";
import type {
  BattleMagicSuppressionEmanationMembership,
  BattleMagicSuppressionOngoingSpellEffectRef,
  BattleCompelledBehaviorOption,
  BattleD20RollModifierDelta,
  BattleOngoingSpellEffectRef,
  BattleOngoingSpellOccurrenceRef,
  BattleMovementPathActivity,
  BattleMovementPathDifficultTerrain,
  WeaponAttackDamageEnhancementBonus,
  SpellAttackKind,
  SpellConditionRepeatSave,
} from "./active-effect/execution-vocabulary.ts";
export {
  BATTLE_MOVEMENT_PATH_ACTIVITIES,
  BATTLE_MOVEMENT_PATH_DIFFICULT_TERRAIN,
  type BattleMovementPathActivity,
  type BattleMovementPathDifficultTerrain,
  WEAPON_ATTACK_DAMAGE_ENHANCEMENT_BONUSES,
  type BattleMagicSuppressionEmanationMembership,
  type BattleMagicSuppressionOngoingSpellEffectRef,
  type BattleCompelledBehaviorOption,
  type BattleD20RollModifierDelta,
  type BattleD20RollModifierSkillFilter,
  type BattleMovableLight,
  type BattleMovableLightList,
  type BattleOngoingSpellEffectRef,
  type BattleOngoingSpellOccurrenceRef,
  type WeaponAttackDamageEnhancementBonus,
  type SpellAttackKind,
  type SpellConditionRepeatSave,
} from "./active-effect/execution-vocabulary.ts";
export type {
  LeveledSpellInvocationResource,
  LeveledSpellAccess,
  SaveGatedConditionSpellTargeting,
  SaveGatedDamageSpellTargeting,
  SpellAccessFreeCastInvocationResource,
  SpellSlotInvocationResource,
  SpellTargeting,
} from "./procedure-execution/spell-invocation-vocabulary.ts";
import type { CharacterBattleClassLevels } from "./character-class-level.ts";
import type {
  BattleCompanionPlacement,
  BattleCompanionSnapshot,
  BattleCompanions,
} from "./companion-state.ts";
import type { BattleReducerRouteEvents } from "./battle-reducer/reducer-route-protocol.ts";
import type { ZeroHpLifecycle } from "./zero-hp-lifecycle.ts";
import type { BattleActiveEffectSource } from "./active-effect/source.ts";
import type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  BattleCreatureTypeWardDirection,
  BattleEffectOccurrenceIdentity,
  BattleSpellEffectBase,
  BattleSpellActiveEffectTemplate,
  BattleSpellSpeedModifierEffect,
  DirectConditionSpellActiveEffectTemplate,
  MarkedDamageRiderRetargetTiming,
  PersistentArmorSpellActiveEffect,
  SelfTransformationNaturalWeaponFacts,
  SpellCreatedHeldObjectActiveEffect,
  ControlledVerticalSuspensionActiveEffect,
  EnclosingBarrierActiveEffect,
  SpellObjectContactDamageActiveEffect,
  BattleTurnAnchor,
  SpellBonusActionStandardAction,
  SpellCurseDamageRider,
  SpellMeleeHitRetaliatoryDamage,
  TurnEndEtherealPhaseRoll,
  SpellTargetDamageRider,
  SpellTurnEndDamage,
  SpellTurnStartDamage,
  SpellTurnStartDamageSave,
  SpellTurnStartDodgeSave,
  SpellCurse,
  SpellSlotDurationExpiration,
  SpellPhantasmFacts,
  SpellIllusoryImageFacts,
  SpatialMeleeSpellAttackProxyRepeatTargeting,
  TurnAnchoredBattleActiveEffectExpiration,
} from "./active-effect/types.ts";
import type {
  GlyphStoredSpellReleaseProfile,
  GlyphStoredSpellReleaseWitness,
} from "./glyph-durable-occurrence-execution-types.ts";
import { type DamageAmountByTypeEntry } from "./battle-reducer/damage-helpers.ts";
import type { BattleSpellEffectLevel } from "./battle-reducer/spells-effective-level.ts";
import type {
  WildShapeEquipmentDispositionFillValue,
  WildShapeEquipmentObjectRef,
} from "./battle-reducer/wild-shape-equipment.ts";
import {
  BATTLE_ATTACK_RANGE_BANDS,
  BATTLE_GRAPPLE_ENDING_CAUSES,
  BATTLE_GRAPPLE_HOLD_REJECTIONS,
  BATTLE_INITIAL_GRAPPLE_REJECTIONS,
  CRITICAL_HIT_THRESHOLDS,
  type CREATURE_REVEAL_EMISSION_FACTS,
  DIRECT_CONDITION_REMOVAL_CONDITIONS,
  type DuplicateHitInterceptionDuplicateCount as DuplicateHitInterceptionCount,
  OPEN_HAND_TECHNIQUE_DECISION_CHOICES,
  type SelfTransformationModeKind,
  TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS as TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS,
  type BattleMagicSuppressionOngoingSpellEffectSourceKind as BattleMagicSuppressionOngoingSpellEffectSourceKind,
} from "./battle-reducer/domain-constants.ts";
import {
  BRUTAL_STRIKE_EFFECT_DECISION_CHOICES,
  BRUTAL_STRIKE_OPTION_IDS,
  type DamageTypeOptions,
} from "./unit-feature-execution-constants.ts";
import type {
  KnockedOutConditionState,
  KnockedOutOneHp,
} from "./battle-reducer/knocked-out-state.ts";
import {
  spellDamageRollOptionsUnsupportedIssue,
  type BattleSpellDamageRollAbilityModifierFill,
  type BattleSpellDamageRollAbilityModifierOption,
} from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import type {
  BattleEffectExecutionOrdinal,
  BattleEffectExecutionRef,
  BattleAreaId,
  BattleAttackExecutionScopeRef,
  BattleAttackProcedureExecutionRef,
  BattleCharacterExecutionScopeRef,
  BattleCompanionFormId,
  BattleMovableLightId,
  BattleExecutionScopeCursor,
  BattleLineDirectionId,
  BattleObjectId,
  BattleResourcePoolExecutionRef,
  BattleSpellEffectOccurrenceId,
  BattleStatBlockExecutionScopeRef,
  BattleStatBlockProcedureExecutionRef,
  StatBlockSpellInvocationRef,
  BattleTablePositionId,
  CharacterId,
  InitiativeScore,
} from "./identity.ts";
import {
  BattleId,
  BattleProcedureExecutionRef,
  BattleReplayStackDepth,
  CombatantId,
} from "./identity.ts";
import {
  type BattleCunningStrikeSupportProfile,
  CUNNING_STRIKE_SUPPORT_PROFILE,
  type BattlePassiveSpeedBonusSupportProfile,
  type BattlePassiveSpeedKindGrantsSupportProfile,
  type CunningStrikeEndTurnCoverDegree,
  type CunningStrikeOption,
  type CunningStrikeOptionSelectionId,
  TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES,
  type TacticalMasterReplacementDecision,
  RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES,
  type RestoreOrSaveDamageEffect,
} from "./unit-feature-execution-constants.ts";
export {
  BATTLE_SPECIAL_SPEED_KINDS,
  type BattleSpecialSpeedKind,
} from "./battle-subjects.ts";
export type CriticalHitThreshold = (typeof CRITICAL_HIT_THRESHOLDS)[number];
export type BattlePassiveSpeedProfile =
  | BattlePassiveSpeedBonusSupportProfile
  | BattlePassiveSpeedKindGrantsSupportProfile;

export type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  BattlePossessionAttemptDisposition,
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectEnd,
  BattleShapeShiftReplacementFormFacts,
  BattleSpellEffectEarlyEnd,
  BattleTurnAnchor,
  BattleUnitFeatureEffectBase,
  MarkedDamageRiderRetargetTiming,
  MarkedDamageRiderTransferState,
  ObjectContactPenaltyActiveEffect,
  CasterMoveRepositionPersistentAreaSaveDamageActiveEffect,
  OriginAttachedPersistentAreaSaveDamageActiveEffect,
  SourceTurnStrikePersistentAreaSaveDamageActiveEffect,
  SpatialManifestationPersistentAreaSaveDamageActiveEffect,
  CreatureTypeProtectionPreventedCondition,
  SelfTransformationModeEffectPayload,
  SelfTransformationNaturalWeaponFacts,
  SpellConditionAbilityCheckActor,
  SpellConditionAbilityCheckSuccessEnd,
  SpellConditionEscape,
  SpellCreatedHeldObjectActiveEffect,
  SpellCreatedHeldObjectState,
  ControlledVerticalSuspensionActiveEffect,
  EnclosingBarrierActiveEffect,
  SpellObjectContactDamageActiveEffect,
  SpellMeleeHitRetaliatoryDamage,
  TurnEndEtherealPhaseRoll,
  SpellShapeShiftedFormActiveEffect,
  SpellTurnEndDamage,
  SpellTurnStartDamage,
  SpellTurnStartDamageSave,
  SpellTurnStartDodgeSave,
  SpellCurse,
  SpellSlotDurationExpiration,
  SpellPhantasmFacts,
  SpellIllusoryImageFacts,
  SpatialMeleeSpellAttackProxyRepeatTargeting,
} from "./active-effect/types.ts";

export type BattleLongCastingProgress =
  | {
      readonly kind: "casting";
      readonly remainingTurns: PositiveIntegerType;
      readonly lastMagicActionRound: RoundType;
    }
  | {
      readonly kind: "readyToComplete";
      readonly lastMagicActionRound: RoundType;
    };

export type BattleConcentration = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly maintenanceSavingThrowRollMode?: Extract<
    AttackRollMode,
    "advantage"
  >;
} & (
  | { readonly effectKind: "spellEffect" | "readiedSpell" }
  | {
      readonly effectKind: "castingSpell";
      /** The Stat Block invocation being cast; a character's casting has none. */
      readonly invocationRef?: StatBlockSpellInvocationRef;
      readonly progress: BattleLongCastingProgress;
    }
);
export type BattleObjectOutline = BattleSpellEffectBase & {
  readonly kind: "saveGatedTargetProjectionObject";
  readonly objectId: BattleObjectId;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "concentration" }
  >;
};
export type BattleLightEmitterAttachment =
  | {
      readonly kind: "combatant";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "object";
      readonly objectId: BattleObjectId;
    }
  | {
      readonly kind: "movableLight";
      readonly lightId: BattleMovableLightId;
      readonly positionId: BattleTablePositionId;
      readonly form: BattleMovableLightForm;
    }
  | {
      readonly kind: "area";
      readonly areaId: BattleAreaId;
    };
type BattleSpellLightEmitterFacts = BattleActiveEffectSource & {
  readonly kind: "spellLightEmitter";
  readonly attachment: BattleLightEmitterAttachment;
  readonly emission: BattleLightEmission;
  readonly opaqueCoverInteraction: BattleLightEmitterOpaqueCoverInteraction;
  readonly expiresAt: BattleActiveEffectExpiration;
};
type BattleTrackedOngoingSpellLightEmitterFacts = {
  readonly sourceEffectId: BattleSpellEffectOccurrenceId;
  readonly sourceSpellLevel: BattleSpellEffectLevel;
};
export type BattleTrackedOngoingSpellLightEmitterMechanicalFacts =
  BattleSpellLightEmitterFacts & BattleTrackedOngoingSpellLightEmitterFacts;
type BattleSpellLightEmitterVariantFacts =
  | BattleTrackedOngoingSpellLightEmitterFacts
  | {
      readonly sourceEffectId?: never;
      readonly sourceSpellLevel?: never;
    };
export type BattleProjectedSpellLightEmitter = BattleSpellLightEmitterFacts &
  BattleSpellLightEmitterVariantFacts & { readonly effectRef?: never };
export type BattleTrackedOngoingSpellLightEmitter =
  BattleTrackedOngoingSpellLightEmitterMechanicalFacts &
    BattleEffectOccurrenceIdentity;
type BattleCreatureRevealEmitterFacts = BattleSpellLightEmitterFacts &
  typeof CREATURE_REVEAL_EMISSION_FACTS & {
    readonly attachment: Extract<
      BattleLightEmitterAttachment,
      { readonly kind: "combatant" }
    >;
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "endOfTurn" }
    >;
    readonly sourceEffectId?: never;
    readonly sourceSpellLevel?: never;
    readonly revealEffectRef: BattleEffectExecutionRef;
  };
export type BattleSpellLightEmitter = (
  | (BattleSpellLightEmitterFacts &
      BattleSpellLightEmitterVariantFacts & {
        readonly revealEffectRef?: never;
      })
  | BattleCreatureRevealEmitterFacts
) &
  BattleEffectOccurrenceIdentity;
export type BattleUnitFeatureLightEmitter = BattleActiveEffectSource & {
  readonly effectRef?: never;
  readonly kind: "unitFeatureLightEmitter";
  readonly attachment: BattleLightEmitterAttachment;
  readonly emission: BattleLightEmission;
  readonly opaqueCoverInteraction: BattleLightEmitterOpaqueCoverInteraction;
  readonly expiresAt: BattleActiveEffectExpiration;
};
type BattleObjectInvisibleRevealLightEmitterFacts = BattleActiveEffectSource & {
  readonly kind: "objectInvisibleRevealLightEmitter";
  readonly objectId: BattleObjectId;
  readonly emission: Extract<BattleLightEmission, { readonly kind: "dim" }>;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "endOfTurn" }
  >;
};
export type BattleObjectInvisibleRevealLightEmitter =
  BattleObjectInvisibleRevealLightEmitterFacts & BattleEffectOccurrenceIdentity;
export type BattleStoredLightEmitter =
  | BattleSpellLightEmitter
  | BattleObjectInvisibleRevealLightEmitter;
export type BattleStoredLightEmitterTemplate =
  BattleStoredLightEmitter extends infer Emitter
    ? Emitter extends BattleStoredLightEmitter
      ? Omit<Emitter, "effectRef"> & { readonly effectRef?: never }
      : never
    : never;
export type BattleLightEmitterMechanicalFacts =
  | (BattleSpellLightEmitterFacts & BattleSpellLightEmitterVariantFacts)
  | BattleObjectInvisibleRevealLightEmitterFacts
  | (BattleActiveEffectSource & {
      readonly kind: "unitFeatureLightEmitter";
      readonly attachment: BattleLightEmitterAttachment;
      readonly emission: BattleLightEmission;
      readonly opaqueCoverInteraction: BattleLightEmitterOpaqueCoverInteraction;
      readonly expiresAt: BattleActiveEffectExpiration;
    });
export type BattleLightEmitter =
  | BattleProjectedSpellLightEmitter
  | (BattleObjectInvisibleRevealLightEmitterFacts & {
      readonly effectRef?: never;
    })
  | BattleUnitFeatureLightEmitter;
export type BattleOngoingSpellTarget =
  | {
      readonly kind: "combatant";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "object";
      readonly objectId: BattleObjectId;
    }
  | {
      readonly kind: "magicalEffect";
      readonly effect: BattleOngoingSpellEffectRef;
    };
export type BattleOngoingSpellTargetWithinRangeFact = {
  readonly kind: "ongoingSpellTargetWithinRange";
  readonly casterId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly target: BattleOngoingSpellTarget;
  readonly rangeFeet: MovementFeet;
};
type BattleConcentrationOrDurationExpiration =
  | (Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    > & {
      readonly durationTicks: ElapsedTimeTicks;
    })
  | Extract<BattleActiveEffectExpiration, { readonly kind: "duration" }>;
export type BattleSpellObscurementZone = {
  readonly kind: "spellObscurementZone";
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly obscurement: Extract<
    BattleSightObscurement,
    "lightlyObscured" | "heavilyObscured"
  >;
  readonly area:
    | {
        readonly kind: "pointOriginSphere";
        readonly areaId: BattleAreaId;
        readonly radiusFeet: MovementFeet;
      }
    | {
        readonly kind: "pointOriginCube";
        readonly areaId: BattleAreaId;
        readonly sideFeet: MovementFeet;
      }
    | {
        readonly kind: "pointOriginCylinder";
        readonly areaId: BattleAreaId;
        readonly radiusFeet: MovementFeet;
        readonly heightFeet: MovementFeet;
      };
  readonly expiresAt: BattleConcentrationOrDurationExpiration;
};
export type BattleMagicalDarknessZone = {
  readonly kind: "spellMagicalDarknessZone";
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly area: {
    readonly kind: "pointOriginSphere";
    readonly areaId: BattleAreaId;
    readonly radiusFeet: MovementFeet;
  };
  readonly expiresAt: BattleConcentrationOrDurationExpiration;
};
export type BattleObscurementZone =
  | BattleSpellObscurementZone
  | BattleMagicalDarknessZone;
export type BattleMovableLightForm = "separateLights" | "combinedMediumForm";
export type BattleIllumination = "brightLight" | "dimLight" | "darkness";
export type BattleSightObscurement =
  | "unobscured"
  | "lightlyObscured"
  | "heavilyObscured";
export type BattleLightEmitterProjectionFact =
  | {
      readonly kind: "combatant";
      readonly combatantId: CombatantId;
      readonly distanceFeet: MovementFeet;
    }
  | {
      readonly kind: "object";
      readonly objectId: BattleObjectId;
      readonly distanceFeet: MovementFeet;
      readonly opaqueCover: boolean;
    }
  | {
      readonly kind: "movableLight";
      readonly lightId: BattleMovableLightId;
      readonly positionId: BattleTablePositionId;
      readonly form: BattleMovableLightForm;
      readonly distanceFeet: MovementFeet;
    }
  | {
      readonly kind: "area";
      readonly areaId: BattleAreaId;
      readonly distanceFeet: MovementFeet;
    };
export type BattleLightEmitterProjection = {
  readonly emitter: BattleLightEmitter;
  readonly illumination: Exclude<BattleIllumination, "darkness">;
};
export type BattleMagicalDarknessSightProjectionFact = {
  readonly kind: "sightThroughArea";
  readonly areaId: BattleAreaId;
};
export type BattleMagicalDarknessNonmagicalLightProjectionFact = {
  readonly kind: "nonmagicalLightInArea";
  readonly areaId: BattleAreaId;
};
export type BattleLightlyObscuredPerceptionRollMode = "disadvantage";
export type BattleSightObserver =
  | {
      readonly kind: "ordinarySight";
    }
  | {
      readonly kind: "darkvision";
      readonly rangeFeet: MovementFeet;
      readonly distanceFeet: MovementFeet;
    };
export type BattleSeeInvisibleObjectWitness = {
  readonly observerId: CombatantId;
  readonly objectHasInvisibleCondition: boolean;
  readonly hasSightLine: boolean;
  readonly blockedByOpaqueCover: boolean;
};
export type BattleSeeInvisibleEtherealWitness = {
  readonly observerId: CombatantId;
  readonly targetPlane: "material" | "ethereal";
  readonly hasSightLine: boolean;
  readonly blockedByOpaqueCover: boolean;
};
// SRD 5.2.1 Ready [Action]: this is the spell-specific Readied Response
// created by taking Ready with an action-time spell. The caster spends the
// spell's resources immediately, holds the energy with Concentration, and
// releases it later with a Reaction.
export type BattleReadiedSpell = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly trigger: BattleReadiedSpellTrigger;
  readonly expiresAt: TurnAnchoredBattleActiveEffectExpiration;
};
// SRD 5.2.1 Ready [Action]: the trigger is authored at the table rather than
// projected from an engine-event taxonomy. The response is selected when
// Ready is taken and may be released after the table reports that trigger.
export type BattleReadiedResponse = {
  readonly trigger: import("./battle-subjects.ts").ReadyTriggerDescription;
  readonly response: import("./battle-subjects.ts").BattleReadyResponse;
  readonly expiresAt: TurnAnchoredBattleActiveEffectExpiration;
};
// SRD 5.2.1 Help [Action], "Assist an Attack Roll": helper distracts an
// enemy within 5 feet, granting Advantage to one ally's next attack roll
// against that enemy; the benefit expires at the start of the helper's
// next turn. BattleHelpAbilityCheck owns Help's "Assist an Ability Check"
// branch.
export type BattleHelpAttack = {
  readonly helperId: CombatantId;
  readonly allyId: CombatantId;
  readonly targetEnemyId: CombatantId;
  readonly expiresAt: TurnAnchoredBattleActiveEffectExpiration;
};
// The skill-assistance benefit stored by Battle. SRD 5.2.1 Help [Action]
// permits choosing a skill or tool proficiency; this type represents a skill.
// The unused benefit expires at the start of the helper's next turn.
export type BattleHelpAbilityCheck = {
  readonly helperId: CombatantId;
  readonly allyId: CombatantId;
  readonly skill: Skill;
};
/**
 * The creatures besides its origin that the table reported one Emanation
 * aura reaches: those that benefit from a creature's aura, or those a spell's
 * Emanation affects. A creature is listed for at most one aura of a feature;
 * the origin benefits from its own aura unless it is listed for another. An
 * aura the table reported empty has no entry.
 */
export type BattleEmanationAuraMembers = {
  readonly originId: CombatantId;
  readonly auraRef: BattleProcedureExecutionRef;
  readonly memberIds: ReadonlyNonEmptyArray<CombatantId>;
};
export type GlyphStoredSpellReleaseReplayContext = {
  readonly profile: GlyphStoredSpellReleaseProfile;
  readonly witness: Omit<GlyphStoredSpellReleaseWitness, "fills">;
};
export type GlyphStoredSpellReleaseReplayInput = {
  readonly profile: GlyphStoredSpellReleaseProfile;
  readonly witness: GlyphStoredSpellReleaseWitness;
};
export type BattleAttackDamageCriticalConsequence =
  | {
      readonly kind: "nonCritical";
    }
  | {
      readonly kind: "criticalHit";
    };
export type BattleAttackDamageInterruptionContinuationFacts = {
  readonly concentrationSavingThrows: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
  readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly damageDisposition: BattleAttackDamageDisposition;
  readonly attackDamageRiders: readonly AttackDamageRider[];
  readonly relationshipDecisions?: BattleDamageRelationshipDecisions;
  readonly damageRelationships?: {
    readonly damageEventHoleId: BattleHoleId;
    readonly fills: readonly BattleFill[];
  };
  readonly weaponDamageDiceRollChoice?: WeaponDamageDiceRollChoiceFill;
  readonly cunningStrike?: BattleCunningStrikeDamageContinuation;
};
export type BattleAttackDamageInterruptionContinuation =
  | (BattleAttackDamageInterruptionContinuationFacts & {
      readonly kind: "damageOnly";
      readonly hordeBreakerHit?: BattleHordeBreakerHit;
      readonly shovePushesBeforeDamage?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
      readonly vexProcedureRef?: BattleProcedureExecutionRef;
      /**
       * The hit's work still to come after this damage, when it is a
       * follow-up attack's damage: the things ordered after the follow-up
       * attack.
       */
      readonly primaryAttackFollowUp?: BattlePrimaryAttackFollowUp;
    })
  | (BattleAttackDamageInterruptionContinuationFacts & {
      readonly kind: "primaryAttackDamage";
      /**
       * Facts required to resume the primary attack's post-damage feature
       * sequence after an attack-damage interrupt closes. Participant and
       * first target remain on the enclosing frame and are intentionally not
       * copied here.
       */
      readonly attack: BoundSupportedAttackActionOption;
      readonly fills: readonly BattleFill[];
      /** The hit's work for once the damage is dealt. */
      readonly hitAfterDamage: BattleAttackHitAfterDamage;
      readonly shovePushesBeforeDamage?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
    });
export type BattleAttackDamageInterruptionFrame = {
  readonly kind: "attackDamage";
  readonly participant: BattleAttackHostSubject;
  readonly target: {
    readonly combatantId: CombatantId;
    readonly spatialFacts: readonly BattleTargetSpatialFact[];
  };
  readonly attackResult: BattleAttackRollResult;
  readonly damageInput: BattleAttackDamageEvent;
  readonly criticalConsequence: BattleAttackDamageCriticalConsequence;
  readonly phase: "attackDamage";
  readonly continuation: BattleAttackDamageInterruptionContinuation;
};
/**
 * Which command owns a turn-start replay. The persisted `battleStart`
 * discriminator denotes explicit Start Turn, at battle opening or after a
 * death. End Turn owns a start reached as part of that command's replay.
 */
export type BattleTurnStartEntry =
  | { readonly kind: "battleStart" }
  | { readonly kind: "endTurn"; readonly endingActorId: CombatantId };

export const BATTLE_TURN_START_STATUSES = ["pending", "started"] as const;

/**
 * A turn's start procedure can wait at battle opening or after Initiative
 * advances from an actor who died, or who went to another plane for good.
 * After either, retain the round durations
 * that tick when the new actor's start procedure finishes.
 */
export type BattleTurnStartStatus =
  | (typeof BATTLE_TURN_START_STATUSES)[number]
  | {
      readonly kind: "pendingAfterDeath";
      readonly roundDurationCohort: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"];
    };

export type BattleStartTurnOccurrenceSequenceCheckpoint = {
  readonly kind: "startTurnOccurrenceSequence";
  /** How the turn whose start-turn sequence this is was reached. */
  readonly entry: BattleTurnStartEntry;
  readonly sequence:
    | {
        readonly kind: "single";
        readonly occurrenceId: BattleStartTurnOccurrenceOption["occurrenceId"];
      }
    | {
        readonly kind: "ordered";
        readonly occurrenceIds: readonly [
          BattleStartTurnOccurrenceOption["occurrenceId"],
          BattleStartTurnOccurrenceOption["occurrenceId"],
          ...BattleStartTurnOccurrenceOption["occurrenceId"][],
        ];
      };
  readonly sourceTurn: {
    readonly actorId: CombatantId;
    readonly round: RoundType;
  };
  /** Exact child holes completed before the current occurrence; fill values live only in the replay procedure. */
  readonly completedPrefixHoleIds: readonly BattleHoleId[];
  readonly roundDurationCohort: {
    readonly activeEffectRefs: readonly BattleEffectExecutionRef[];
    readonly lightEmitterRefs: readonly BattleEffectExecutionRef[];
  };
  readonly child: {
    readonly kind:
      | "persistentAreaTranslationSaveDamageSequence"
      | "persistentAreaStrikeSaveDamage";
    readonly effectRef: BattleEffectExecutionRef;
    readonly targetId: CombatantId;
  };
};
export type BattleSpatialMeleeSpellAttackProxyCommitCheckpoint = {
  readonly kind: "spatialMeleeSpellAttackProxyCommitApplied";
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly operation: "createAndAttack" | "repositionAndAttack";
};
export type BattleSiphoningSpellCastCommitCheckpoint = {
  readonly kind: "siphoningSpellCastCommitApplied";
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly paidMetamagicApplications: readonly import("./battle-reducer/metamagic-support.ts").SpellMetamagicApplicationFact[];
};
/** A Reaction's reduction of an attack roll or an ability check, keyed to the roll's hole. */
export type BattleReactionRollReduction = {
  readonly holeId: BattleHoleId;
  readonly amount: number;
};

/** A table's report that a reactor is within its reduction's range of the roller. */
export type BattleReactionReductionRangeFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "reactionRollOrDamageReductionTargetWithinRange" }
>;

/**
 * A reactor the table must place for an ability check that stands
 * successful: the reactor's reduction applies only within its range of the
 * roller, and the engine has no positions.
 */
export type BattleReactionReductionRangeFactRequest = {
  readonly reactorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly rangeFeet: MovementFeet;
};

/** An ability check that stands successful against its DC, as its Reaction window meets it. */
export type BattleSucceededAbilityCheck = {
  readonly rollerId: CombatantId;
  readonly holeId: BattleHoleId;
  /** The total that stands after the check's rerolls, added dice and earlier reductions. */
  readonly total: number;
  readonly dc: DifficultyClass;
};

/**
 * What a weapon attack's hit leaves for once its damage is dealt, when the
 * attack waits before that work (ASSUMPTIONS.md A88, A90): the uses its hit's
 * order put after the damage, then its damage-dealt point (Slow). The uses are
 * rebuilt from the attack's fills on the battle as it then stands; these are
 * the facts of the hit they read that the battle no longer shows.
 */
export type BattleAttackHitAfterDamage = {
  readonly criticalHit: boolean;
  /** Whether the attacker chose Brutal Strike for the attack's roll. */
  readonly brutalStrikeChosen: boolean;
  /** The table's facts where the creatures stood at the hit. */
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  /** The creatures the uses ordered before the damage moved or pushed. */
  readonly relocatedCreatureIds: readonly CombatantId[];
  /**
   * The uses the hit offered to join its damage (Sneak Attack's dice), with
   * the choices each offered, whose decisions stay among the hit's fills.
   */
  readonly damageUses: readonly BattleAttackDamageUseOffer[];
  /**
   * The spells the hit offered to cast on the creature it hit (Ensnaring
   * Strike), each a use among the hit's things, whose decisions stay among
   * the hit's fills.
   */
  readonly hitEffectSpellUses: readonly BattleProcedureExecutionRef[];
};

/** The hit's work for after its damage, once the damage it dealt is known. */
export type BattleAttackHitUsesAfterDamage = BattleAttackHitAfterDamage & {
  readonly damageAmount: DamageAmount;
  readonly resumeAfter: BattleHitOrderResumePoint;
};

/**
 * Where a weapon attack's hit's order resumes: right after the damage, right
 * after a use whose step opened a Reaction window (ASSUMPTIONS.md A90), in
 * the casting of a spell a use ordered after the damage casts, or after a
 * follow-up attack ordered after the damage, once that attack has been made.
 */
export type BattleHitOrderResumePoint =
  | { readonly kind: "attackDamage" }
  | {
      readonly kind: "triggeredUse";
      readonly useRef: BattleProcedureExecutionRef;
    }
  | BattleHitSpellCastResumePoint
  | {
      readonly kind: "followUpAttack";
      readonly useRef: BattleProcedureExecutionRef;
    };

/**
 * A weapon attack's roll as it settled, read once from the battle when the
 * roll is resolved: the roll, Critical Hit, and what a hit offers its damage
 * (nothing on a miss).
 */
export type BattleAttackRollRecord = {
  readonly attackRoll: BattleAttackRollResult;
  readonly criticalHit: boolean;
  /** Where the attacker was hidden before the attack revealed it. */
  readonly hiddenBeforeAttack: BattleHiddenState | null;
  /** The damage riders the hit offers, each that just happens and each its owner can deal. */
  readonly damageRiders: readonly OfferedAttackDamageRider[];
  readonly weaponDamageDiceRollChoices: readonly BattleProcedureExecutionRef[];
  readonly damageDieFloorChoices: readonly BattleProcedureExecutionRef[];
  readonly spellWeaponDamageRiders: readonly SpellAttackDamageComponent[];
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  /**
   * The spells the attacker can cast as the attack hits whose damage joins
   * the attack's (Divine Smite), each a use decided when the damage's turn
   * comes.
   */
  readonly damageSpellUses: readonly BattleProcedureExecutionRef[];
  /**
   * The spells the attacker can cast as the attack hits that act on the
   * creature hit (Ensnaring Strike), each a use ordered with the hit's other
   * things.
   */
  readonly hitEffectSpellUses: readonly BattleProcedureExecutionRef[];
};

/**
 * A weapon attack's hit as its attack roll settled it. Each step of the hit's
 * order acts on the battle (a Stunned target, a spent use, an effect on the
 * next attack roll), so once the order has begun the hit is read from here,
 * not from the battle again.
 */
export type BattleAttackHitRecord = BattleAttackRollRecord & {
  readonly hit: true;
};

/**
 * The steps of a use's casting of a spell at a weapon attack's hit where the
 * hit's order can stop for a Reaction window: the window on the casting
 * (Counterspell's) closed with the spell still to take effect, the spell
 * countered there, or the spell cast and the window after it closed.
 */
export const BATTLE_HIT_SPELL_CAST_STEPS = [
  "castWindowClosed",
  "countered",
  "cast",
] as const;

/** A step of a use's casting of a spell at a weapon attack's hit. */
export type BattleHitSpellCastStep =
  (typeof BATTLE_HIT_SPELL_CAST_STEPS)[number];

/**
 * Where a weapon attack's hit's order resumes in the casting of a spell that
 * a use at the hit casts: a smite whose damage joins the attack's, or a spell
 * that acts on the creature hit (Ensnaring Strike).
 */
export type BattleHitSpellCastResumePoint = {
  readonly kind: "spellCastUse";
  readonly useRef: BattleProcedureExecutionRef;
  readonly step: BattleHitSpellCastStep;
};

/**
 * How far a weapon attack's hit's order had gone before the damage when a
 * step of it opened a Reaction window: the replay once the window closes
 * takes the hit from `hit`, keeps what the steps before did, and goes on with
 * the step after `resumeAfter`.
 */
export type BattleAttackHitOrderProgress = {
  readonly hit: BattleAttackHitRecord;
  readonly resumeAfter:
    | Extract<BattleHitOrderResumePoint, { readonly kind: "triggeredUse" }>
    | BattleHitSpellCastResumePoint;
  /** The pushes of the steps already taken. */
  readonly shovePushes: readonly BattleShovePushOutcome[];
  /** The creatures the steps already taken moved or pushed. */
  readonly relocatedCreatureIds: readonly CombatantId[];
};

/** Progress already applied to the retained BattleState before a spell attack hit window. */
export type BattleSpellAttackSequenceProgress = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly partIndex: Index;
  readonly hitWindowHandled: boolean;
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly afterDamageEvents: readonly BattleAfterDamageEvent[];
  readonly completedDamageLifecycleFillHoleIds: readonly BattleFill["holeId"][];
  /** The pushes of the parts already taken (Repelling Blast). */
  readonly shovePushes?: readonly BattleShovePushOutcome[];
};

export type BattleInterruptedProcedure = BattleAcceptedSubjectReplayEvidence &
  (
    | {
        readonly kind: "replay";
        readonly subject: BattleSubject;
        readonly fills: readonly BattleFill[];
        readonly parentPosition?: never;
        readonly glyphStoredSpellReleaseReplay?: never;
        readonly attackDamageReductions?: ReadonlyNonEmptyArray<BattlePendingAttackDamageReduction>;
        readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
        readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: BattleSpatialMeleeSpellAttackProxyCommitCheckpoint;
        readonly siphoningSpellCastCommitCheckpoint?: BattleSiphoningSpellCastCommitCheckpoint;
        readonly spellAttackSequenceProgress?: BattleSpellAttackSequenceProgress;
        readonly attackHitOrderProgress?: BattleAttackHitOrderProgress;
      }
    | {
        readonly kind: "replay";
        readonly subject: BattleSubject;
        readonly fills: readonly BattleFill[];
        readonly parentPosition: BattleStartTurnOccurrenceSequenceCheckpoint;
        readonly glyphStoredSpellReleaseReplay?: never;
        readonly attackDamageReductions?: never;
        readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
        readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: never;
        readonly siphoningSpellCastCommitCheckpoint?: never;
        readonly spellAttackSequenceProgress?: never;
        readonly attackHitOrderProgress?: never;
      }
    | {
        readonly kind: "replay";
        readonly subject: Extract<
          BattleSubject,
          { readonly tag: "actionSpell" }
        >;
        readonly fills: readonly BattleFill[];
        readonly parentPosition?: never;
        readonly glyphStoredSpellReleaseReplay: GlyphStoredSpellReleaseReplayContext;
        readonly attackDamageReductions?: never;
        readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
        readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: never;
        readonly siphoningSpellCastCommitCheckpoint?: never;
        readonly spellAttackSequenceProgress?: never;
        readonly attackHitOrderProgress?: never;
      }
    | {
        readonly kind: "resolved";
        readonly subject: BattleSubject;
        readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
      }
    | {
        readonly kind: "afterDamageSequence";
        /** Continue an already cast spell after this damage's Reactions finish. */
        readonly resumeSpellFills?: readonly BattleFill[];
        readonly resumeGlyphStoredSpellReleaseReplay?: GlyphStoredSpellReleaseReplayContext;
        readonly shovePushesBeforeDamage?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
        readonly subject: BattleSubject;
        readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
        readonly events: readonly BattleAfterDamageEvent[];
        readonly objectDamages: readonly BattleObjectDamageOutcome[];
        readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
        readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
      }
    | {
        readonly kind: "afterDamageSequenceWithPrimaryAttackFollowUp";
        readonly subject: BattleAttackHostSubject;
        readonly firstTargetId: CombatantId;
        readonly attack: BoundSupportedAttackActionOption;
        readonly fills: readonly BattleFill[];
        readonly shovePushesBeforeDamage?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
        readonly hordeBreakerDamage?: BattleHordeBreakerDamage;
        readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
        readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
        readonly events: readonly BattleAfterDamageEvent[];
        readonly objectDamages: readonly BattleObjectDamageOutcome[];
        readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
        readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
      }
    | {
        readonly kind: "weaponMasteryCleave";
        readonly primaryHitAfterHordeBreaker?: BattlePrimaryHitAfterHordeBreaker;
        readonly subject: BattleAttackHostSubject;
        readonly firstTargetId: CombatantId;
        readonly attack: BoundSupportedAttackActionOption;
        readonly fills: readonly BattleFill[];
        /** The hit's work still to come once the follow-up attack is made. */
        readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
      }
    | {
        readonly kind: "huntersPreyHordeBreaker";
        readonly subject: BattleAttackHostSubject;
        readonly firstTargetId: CombatantId;
        readonly attack: BoundSupportedAttackActionOption;
        readonly fills: readonly BattleFill[];
        /** The hit's work still to come once the follow-up attack is made. */
        readonly hordeBreakerDamage?: BattleHordeBreakerDamage;
        readonly shovePushesBeforeDamage?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
        readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
      }
    | {
        readonly kind: "movement";
        readonly subject: BattleSubject;
        readonly movement: BattleResolvedMovement;
      }
    | {
        readonly kind: "movementThenAfterDamageSequence";
        readonly subject: BattleSubject;
        readonly movement: BattleResolvedMovement;
        readonly events: readonly BattleAfterDamageEvent[];
        readonly objectDamages: readonly BattleObjectDamageOutcome[];
        readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
        readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
      }
    | BattleAttackDamageInterruptionFrame
  );
export type BattleAttackHitContinuation = Extract<
  BattleInterruptedProcedure,
  {
    readonly kind:
      | "replay"
      | "weaponMasteryCleave"
      | "huntersPreyHordeBreaker"
      | "resolved";
  }
>;

export type BattleAttackHostSubject =
  | Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "attack" }
    >
  | Extract<BattleSubject, { readonly tag: "companionAttack" }>
  | Extract<
      BattleSubject,
      { readonly tag: "bonusAction"; readonly action: "offHandAttack" }
    >
  | Extract<BattleSubject, { readonly tag: "attackActionOffHandAttack" }>
  | Extract<
      BattleSubject,
      {
        readonly tag: "bonusAction";
        readonly action: "martialArtsUnarmedStrike";
      }
    >
  | MonkFocusFlurryOfBlowsStrikeSubject
  | Extract<BattleSubject, { readonly tag: "actionSpell" | "bonusActionSpell" }>
  | Extract<
      BattleSubject,
      { readonly tag: "runtimeCommand"; readonly command: "opportunityAttack" }
    >
  | Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "releaseReadiedAttack";
      }
    >
  | Extract<
      BattleSubject,
      { readonly tag: "runtimeCommand"; readonly command: "retaliationAttack" }
    >;
export type BattleCunningStrikeSelectedOption = {
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly sourceDamageRiderProcedureRef: BattleProcedureExecutionRef;
  readonly support: {
    readonly kind: typeof CUNNING_STRIKE_SUPPORT_PROFILE;
    readonly cunningStrike: {
      readonly trigger: {
        readonly kind: BattleCunningStrikeSupportProfile["cunningStrike"]["trigger"]["kind"];
        readonly damageRiderProcedureRef: BattleProcedureExecutionRef;
      };
      readonly choice: BattleCunningStrikeSupportProfile["cunningStrike"]["choice"];
      readonly effectSaveDc: BattleCunningStrikeSupportProfile["cunningStrike"]["effectSaveDc"];
      readonly options: BattleCunningStrikeSupportProfile["cunningStrike"]["options"];
    };
  };
  readonly option: CunningStrikeOption;
  readonly hiddenBeforeAttack: BattleCreatureState["hidden"];
};
export type BattleCunningStrikeContinuationFill =
  | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
  | Extract<BattleFill, { readonly kind: "movement" }>
  | Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>
  | Extract<BattleFill, { readonly kind: "cunningStrikeEndTurnCoverFacts" }>;
export type BattleCunningStrikeDamageContinuation = {
  readonly selected: BattleCunningStrikeSelectedOption;
  readonly fills: readonly BattleCunningStrikeContinuationFill[];
};
export type BattleAfterDamageEvent = {
  readonly damageSourceId: CombatantId;
  readonly damagedId: CombatantId;
  readonly damageAmount: DamageAmount;
  /**
   * How far apart a push before the damage left the two creatures, when that is
   * known. The reported facts say where they stood at the hit.
   */
  readonly distanceAfterPushFeet?: MovementFeet;
  readonly reactionSpellTargetFacts: readonly BattleTargetSpatialFact[];
};
export type BattlePendingAttackDamageReduction = {
  readonly reactorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly reduction: Extract<
    BattleReactionModifierChoice,
    { readonly kind: "attackDamageReduction" }
  >["reduction"];
  readonly reductionAmount: number;
  readonly zeroDamageRedirect?: AttackDamageReductionZeroDamageRedirectOffer;
};
export type AttackDamageReductionZeroDamageRedirectAvailableOffer = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly reactorId: CombatantId;
  readonly source: CharacterUnitProcedureSource;
  readonly execution: Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "reactionRollOrDamageReduction" }
  >;
  readonly redirect: AttackDamageReductionZeroDamageRedirectOffer;
};
export type BattleAttackKindForRedirect = "melee" | "ranged";
export type AttackDamageReductionRedirectTargetGate = NonNullable<
  Extract<
    Extract<
      UnitFeatureProcedureExecution,
      { readonly kind: "reactionRollOrDamageReduction" }
    >["modifiers"][number],
    {
      readonly kind: "attackDamageReduction";
      readonly zeroDamageRedirect: unknown;
    }
  >["zeroDamageRedirect"]
>["targetGate"];
export type AttackDamageReductionZeroDamageRedirectOffer = {
  readonly spends: BattleReactionResourceSpend;
  readonly saveAbility: "dex";
  readonly saveDc: DifficultyClass;
  readonly damageDice: {
    readonly dice: 2;
    readonly dieSize: DamageDieSize;
  };
  readonly attackKind: BattleAttackKindForRedirect;
  readonly targetGate: AttackDamageReductionRedirectTargetGate;
  readonly damageAbilityModifier: AbilityModifier;
};
export type AttackDamageReductionZeroDamageRedirectSelection =
  | { readonly tag: "saved"; readonly targetId: CombatantId }
  | {
      readonly tag: "damage";
      readonly targetId: CombatantId;
      readonly damageType: DamageType;
      readonly redirectedDamageRoll: number;
    };
type BattleAttackDamageContinuation = Extract<
  BattleInterruptedProcedure,
  { readonly kind: "attackDamage" }
>;
export type BattleAttackDamageContinuationWithoutConcentration =
  BattleAttackDamageContinuation;
export type BattleReactionModifierChoice =
  | {
      readonly kind:
        | "attackRollReduction"
        | "abilityCheckReduction"
        | "damageRollReduction";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly reduction: BattleReactionRolledResourceReduction;
    }
  | {
      readonly kind: "attackDamageReduction";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly reduction:
        | { readonly kind: "halfDamage" }
        | {
            readonly kind: "rolled";
            readonly flatModifier: number;
            readonly dieSize: 10;
          };
      readonly zeroDamageRedirect?: AttackDamageReductionZeroDamageRedirectOffer;
    }
  | {
      readonly kind: "fallDamageReduction";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly reduction: {
        readonly kind: "flat";
        readonly amount: DamageAmount;
      };
    };
export type BattleReactionResourceSpend = {
  readonly resourcePoolRef: BattleResourcePoolExecutionRef;
  readonly amount: 1;
};
type BattleReactionRolledResourceReduction = {
  readonly kind: "rolled";
  readonly dice: 1;
  readonly dieSize: 6 | 8 | 10 | 12;
  readonly flatModifier: number;
  readonly spends: BattleReactionResourceSpend;
};
export type BattleAttackDamageEvent =
  | {
      readonly kind: "aggregateDamage";
      readonly damageByTypeBeforeTargetAdjustments: readonly DamageAmountByTypeEntry[];
    }
  | {
      readonly kind: "rolledDamage";
      readonly damageRollByType: readonly DamageAmountByTypeEntry[];
    };
export type BattleAttackDamageDisposition =
  | { readonly kind: "ordinaryDamage" }
  | { readonly kind: "knockOut" }
  | {
      readonly kind: "zeroHitPointReplacement";
      readonly procedureRef: BattleProcedureExecutionRef;
    };
export type BattleInterruptProcedureChoice =
  | {
      readonly kind: "nestedProcedure";
      readonly subject: BattleInterruptSubject;
      readonly initialHoles: readonly BattleHole[];
    }
  | {
      readonly kind: "reactionModifier";
      readonly responderId: CombatantId;
      readonly modifier: BattleReactionModifierChoice;
      /** Present when the reduction needs the responder to see another creature. */
      readonly sightRequirement?: BattleReactionSightRequirement;
      readonly initialHoles: readonly BattleHole[];
    };

/**
 * The creature a Reaction's responder must see. The engine has no positions,
 * so the table answers with the selection's `sightFacts`.
 */
export type BattleReactionSightRequirement = {
  readonly targetId: CombatantId;
  /** The Reaction's own range, where its rule gives one. */
  readonly withinFeet?: MovementFeet;
  /**
   * `required` when only the table's facts can settle whether the responder
   * sees the creature. When `optional`, eyesight assumes an open line in good
   * light without them.
   */
  readonly sightFacts: "required" | "optional";
};

type BattleInterruptChoiceResponderInput =
  | {
      readonly kind: "nestedProcedure";
      readonly subject: BattleInterruptSubject;
    }
  | {
      readonly kind: "reactionModifier";
      readonly responderId: CombatantId;
    };

export function interruptChoiceResponderId(
  choice: BattleInterruptChoiceResponderInput,
): CombatantId {
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: ({ subject }) =>
        Match.value(subject).pipe(
          Match.discriminatorsExhaustive("command")({
            releaseReadiedSpell: (value) => value.readiedSpellCasterId,
            releaseReadiedMovement: (value) => value.readiedMovementActorId,
            releaseReadiedAction: (value) => value.reactorId,
            releaseReadiedAttack: (value) => value.reactorId,
            castTriggeredReactionSpell: (value) => value.reactorId,
            opportunityAttack: (value) => value.reactorId,
            retaliationAttack: (value) => value.reactorId,
            retaliationDamage: (value) => value.reactorId,
          }),
        ),
      reactionModifier: ({ responderId }) => responderId,
    }),
  );
}

export type BattleInterruptProcedureModifierChoice = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "reactionModifier" }
>;
export type BattleInterruptProcedureSelection = {
  readonly fills: readonly BattleFill[];
} & (
  | {
      readonly kind: "releaseReadiedSpell";
      readonly procedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "releaseReadiedMovement";
    }
  | {
      readonly kind: "releaseReadiedAction";
      readonly weaponChange?: ReadiedAttackWeaponChange;
    }
  | {
      readonly kind: "releaseReadiedAttack";
      readonly procedureRef: BattleInterruptAttackExecutionSelection["procedureRef"];
      readonly targetId: CombatantId;
      readonly weaponChange?: ReadiedAttackWeaponChange;
    }
  | {
      readonly kind: "castTriggeredReactionSpell";
      readonly procedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "opportunityAttack";
      readonly selection: BattleOpportunityAttackSelection;
    }
  | {
      readonly kind: "retaliationAttack";
      readonly selection: BattleInterruptAttackExecutionSelection;
    }
  | {
      readonly kind: "retaliationDamage";
      readonly procedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "reactionRollOrDamageReduction";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly modifierKind: BattleReactionModifierChoice["kind"];
      /** The table's answer to the choice's `sightRequirement`. */
      readonly sightFacts?: ObserverSightSpatialFacts;
    }
);
export type BattleActiveInterruptProcedure = {
  readonly responderId: CombatantId;
  /** The command that cost its controller's Reaction too, if there was one. */
  readonly reactionCommand?: BattleReactionCommand;
  readonly subject: BattleInterruptSubject;
  readonly fills: readonly BattleFill[];
  readonly handledInterruptOccurrence?: BattleHandledInterruptOccurrence;
  readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: BattleSpatialMeleeSpellAttackProxyCommitCheckpoint;
  readonly pendingAttackDamageReductions?: ReadonlyNonEmptyArray<BattlePendingAttackDamageReduction>;
};
type BattleInterruptCheckpointBase = {
  /** Outcomes already produced before the work this checkpoint resumes. */
  readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
  readonly eligibleResponders: readonly CombatantId[];
  readonly offeredResponders: readonly CombatantId[];
  readonly choices: readonly BattleInterruptProcedureChoice[];
  readonly activeInterrupt?: BattleActiveInterruptProcedure;
};
type BattleInterruptCheckpointWithContinuationBase =
  BattleInterruptCheckpointBase & {
    readonly continuation: BattleInterruptedProcedure;
  };
export type BattleInterruptCheckpoint =
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "attackHit";
      readonly continuation: BattleAttackHitContinuation;
      readonly attackRollHoleId: BattleHoleId;
      readonly attackRollDependentFillHoleIds: readonly BattleHoleId[];
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
      readonly attackRoll: BattleAttackRollResult;
      readonly attackKind: BattleAttackKindForRedirect;
      /** The facts of the attack that hit, which after-hit triggers read. */
      readonly attackOutcomeFacts: AttackOutcomeFacts;
      readonly damageTypes: readonly DamageType[];
    })
  | (BattleInterruptCheckpointBase & {
      readonly trigger: "attackDamage";
      readonly continuation: BattleAttackDamageContinuationWithoutConcentration;
    })
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "abilityCheckSucceeded";
      readonly continuation: BattleAbilityCheckSucceededContinuation;
      readonly abilityCheck: BattleSucceededAbilityCheck;
      /** The fills after the check, which assumed its success. */
      readonly abilityCheckDependentFillHoleIds: readonly BattleHoleId[];
      readonly reactionReductionRangeFacts: readonly BattleReactionReductionRangeFact[];
      /**
       * The occurrence the subject's owners had handled when the check opened
       * this window. The replay hands it back to them, since the window opens
       * before any owner reads the check.
       */
      readonly resumeHandledInterruptOccurrence?: BattleHandledInterruptOccurrence;
    })
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "spellCast";
      readonly casterId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly spellProcedure: SupportedSpellInvocation["procedure"];
      readonly castLevel: number;
      readonly components: readonly SpellComponent[];
      readonly castingResource: BattleSpellCastingTimeResource;
      readonly paymentCommitment: BattleSpellCastPaymentCommitment;
      readonly metamagicCommitment: BattleSpellCastMetamagicCommitment;
      readonly concentrationCommitment: BattleSpellCastConcentrationCommitment;
      readonly targetIds: readonly CombatantId[];
      readonly reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[];
    })
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "saveFailed";
      readonly targetId: CombatantId;
      readonly sourceProcedureRef?: BattleProcedureExecutionRef;
      readonly effectRef?: BattleEffectExecutionRef;
    })
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "afterDamage";
      readonly distanceAfterPushFeet?: BattleAfterDamageEvent["distanceAfterPushFeet"];
      readonly damageSourceId: CombatantId;
      readonly damagedId: CombatantId;
      readonly damageAmount: DamageAmount;
      readonly reactionSpellTargetFacts: readonly BattleTargetSpatialFact[];
    })
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "creatureFalls";
      readonly fallingCreatureId: CombatantId;
      readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
      /** What Reactions such as Slow Fall take off the damage of the fall. */
      readonly fallDamageReductionAmount: DamageAmount;
    })
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "opportunityAttack";
      readonly moverId: CombatantId;
      readonly threats: readonly BattleOpportunityAttackThreat[];
    })
  | (BattleInterruptCheckpointWithContinuationBase & {
      readonly trigger: "reportedReadyTrigger";
      readonly readiedActorId: CombatantId;
      readonly resumeSubjectResolutionPhase: BattleSubjectResolutionPhase;
    });
export type BattleAttackHitReplayCheckpoint = Extract<
  BattleInterruptCheckpoint,
  { readonly trigger: "attackHit" }
> & {
  readonly continuation: Extract<
    BattleInterruptedProcedure,
    {
      readonly kind: "replay";
      readonly parentPosition?: never;
      readonly glyphStoredSpellReleaseReplay?: never;
    }
  >;
};
export type EndedFlySpeedGrant = Extract<
  BattleActiveEffect,
  { readonly kind: "specialSpeedGrant"; readonly speedKind: "fly" }
>;
/**
 * The source of a granted Fly Speed that ended: a spell's active effect, or an
 * ongoing feature (such as a species trait) whose speed grants include Fly.
 */
export type EndedFlySpeedGrantSource =
  | { readonly kind: "activeEffect"; readonly effect: EndedFlySpeedGrant }
  | {
      readonly kind: "ongoingFeature";
      readonly sourceKey: OngoingFeatureSourceKey;
    };
export type BattleFlySpeedGrantEndFallCleanupFrame = {
  readonly kind: "grantedFlightEndFallCleanup";
  readonly targetId: CombatantId;
  readonly endedGrant: EndedFlySpeedGrantSource;
};
/**
 * A reported fall that waits for its landing: the table then says what damage
 * the fall deals, and the creature takes it.
 */
export type BattleFallDamageLandingFrame = {
  readonly kind: "fallDamageLanding";
  readonly targetId: CombatantId;
  readonly reductionAmount: DamageAmount;
};
/**
 * The damage a spell deals back to a creature whose melee attack roll hit the
 * spell's caster. The hit triggered it, so it keeps what it needs from the
 * spell, which can end before it is dealt (ASSUMPTIONS.md A112).
 */
export type BattleMeleeHitRetaliatoryDamageFrame = {
  readonly kind: "meleeHitRetaliatoryDamage";
  /** The creature that hit, which takes the damage. */
  readonly attackerId: CombatantId;
  /** The attack roll that hit. */
  readonly attackRollHoleId: BattleHoleId;
  /** The spell's caster, which was hit. */
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  /** The turn the spell was cast on: with its procedure, its casting. */
  readonly castOn: BattleTurnAnchor;
  readonly damage: SpellMeleeHitRetaliatoryDamage;
  /** The distance the attacker must be within, when the hit's facts leave it open. */
  readonly unreportedAttackerWithinFeet: MovementFeet | null;
  /** The hit's reported facts for a Reaction the attacker may take to the damage. */
  readonly reactionSpellTargetFacts: readonly BattleTargetSpatialFact[];
};
export type BattleInterruptFrame =
  | {
      readonly kind: "interruptCheckpoint";
      readonly frame: BattleInterruptCheckpoint;
    }
  | ((
      | BattleFlySpeedGrantEndFallCleanupFrame
      | BattleFallDamageLandingFrame
      | BattleMeleeHitRetaliatoryDamageFrame
      | BattleReplayContinuationFrame
      | BattleAttackDamageContinuationConcentrationFrame
      | BattleAttackDamageContinuationRepeatSaveFrame
      | BattleAttackDamageContinuationConsequencesFrame
      | BattleAttackDamageContinuationCunningStrikeFrame
      | BattleMarkedSecondaryAfterPrimaryFrame
      | BattlePrimaryAttackFollowUpFrame
      | BattleFollowUpAttackFrame
    ) & {
      /** Outcomes retained until the suspended work finally resolves. */
      readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
    });
export type BattleInterruptCheckpointFrame = Extract<
  BattleInterruptFrame,
  { readonly kind: "interruptCheckpoint" }
>;
export type BattleSpellCastingTimeResource =
  | { readonly kind: "magicAction" }
  | { readonly kind: "bonusAction" }
  | { readonly kind: "reaction" }
  | { readonly kind: "alreadySpent" };
export type SpellInvocationCastingTime =
  | { readonly kind: "action" }
  | { readonly kind: "bonusAction" }
  | { readonly kind: "reaction" };
export type BattleSpellCastPaymentCommitment =
  | { readonly kind: "none" }
  | { readonly kind: "pendingCasterSpellSlot" }
  | {
      readonly kind: "spellAccessFreeCast";
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    }
  | {
      readonly kind: "statBlockLimited";
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    };
export type BattleSpellCastMetamagicCommitment =
  | { readonly kind: "none" }
  | {
      readonly kind: "applications";
      readonly applications: readonly [
        CharacterBattleMetamagicOptionFact,
        ...CharacterBattleMetamagicOptionFact[],
      ];
    };
export type BattleSpellCastConcentrationCommitment =
  | { readonly kind: "none" }
  | { readonly kind: "breakExisting" };
/** The replay an ability check's success window resumes: the subject with its fills. */
export type BattleAbilityCheckSucceededContinuation = Extract<
  BattleInterruptedProcedure,
  {
    readonly kind: "replay";
    readonly glyphStoredSpellReleaseReplay?: never;
  }
>;
export type BattleHandledInterruptOccurrence =
  | {
      readonly trigger: "saveFailed";
      readonly targetId: CombatantId;
      readonly sourceProcedureRef?: BattleProcedureExecutionRef;
      readonly effectRef?: BattleEffectExecutionRef;
    }
  | {
      readonly trigger: "attackHit";
      readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: BattleSpatialMeleeSpellAttackProxyCommitCheckpoint;
      readonly siphoningSpellCastCommitCheckpoint?: BattleSiphoningSpellCastCommitCheckpoint;
    }
  | {
      [T in Exclude<BattleInterruptTrigger, "saveFailed" | "attackHit">]: {
        readonly trigger: T;
      };
    }[Exclude<BattleInterruptTrigger, "saveFailed" | "attackHit">];

export type BattleHandledInterruptRouteProjection =
  | {
      readonly handledInterruptOccurrence?: never;
    }
  | {
      readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
    };

export type BattleReplayContinuationFrame = {
  readonly kind: "replayContinuation";
  readonly continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "replay" }
  >;
  readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
};
export type BattleAttackDamageContinuationConcentrationFrame = {
  readonly kind: "attackDamageContinuationConcentration";
  readonly continuation: BattleAttackDamageContinuationWithoutConcentration;
  readonly handledInterruptTrigger: BattleInterruptTrigger;
};
export type BattleAttackDamageContinuationRepeatSaveFrame = {
  readonly kind: "attackDamageContinuationRepeatSave";
  readonly continuation: BattleAttackDamageContinuationWithoutConcentration;
  readonly handledInterruptTrigger: BattleInterruptTrigger;
};
// Keep the retained checkpoint tag compatible; this frame owns both marked
// secondary damage and damage relationship/Temporary HP receipt answers.
export type BattleAttackDamageContinuationConsequencesFrame = {
  readonly kind: "attackDamageContinuationMarkedSecondary";
  readonly continuation: BattleAttackDamageContinuationWithoutConcentration;
  readonly acceptedFills: readonly BattleFill[];
  readonly handledInterruptTrigger: BattleInterruptTrigger;
};
export type BattleAttackDamageContinuationCunningStrikeFrame = {
  readonly kind: "attackDamageContinuationCunningStrike";
  readonly continuation: BattleAttackDamageContinuationWithoutConcentration;
  readonly afterDamageEvent: BattleAfterDamageEvent;
  readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
  readonly handledInterruptTrigger: BattleInterruptTrigger;
};
export type BattleAfterDamageSequence = Extract<
  BattleInterruptedProcedure,
  {
    readonly kind:
      | "afterDamageSequence"
      | "afterDamageSequenceWithPrimaryAttackFollowUp";
  }
>;
/**
 * The primary attack's work after its damage (the hit's uses for after the
 * damage, Slow, Cleave and Horde Breaker) while it asks a question, once a
 * Reaction to that damage has had its turn. The work resumes from the battle
 * as it stood when it began, with the answers accepted so far, so answering
 * never replays the spent attack.
 */
export type BattlePrimaryAttackFollowUpFrame = {
  readonly kind: "primaryAttackFollowUp";
  readonly continuation: BattlePrimaryAttackFollowUp;
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
};
/**
 * Cleave's or Horde Breaker's attack while it asks a question, once a Reaction
 * window in that attack (`handledInterruptTrigger`) has had its turn. The
 * attack resumes from the battle as it stood when it resumed, with the answers
 * accepted so far, so answering never replays the spent attack that set it
 * off.
 */
export type BattleFollowUpAttackFrame = {
  readonly kind: "followUpAttack";
  readonly continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "weaponMasteryCleave" | "huntersPreyHordeBreaker" }
  >;
  readonly handledInterruptTrigger: BattleInterruptTrigger;
};
/** The admitted additional weapon attack, before its actual damage is known. */
export type BattleHordeBreakerHit = {
  readonly attack: BoundSupportedAttackActionOption;
  readonly targetId: CombatantId;
  readonly attackRollHoleId: BattleHoleId;
  readonly hitAfterDamage: BattleAttackHitAfterDamage;
  readonly parent: BattlePrimaryAttackFollowUp;
};

export type BattleHordeBreakerDamage = Omit<BattleHordeBreakerHit, "parent"> & {
  readonly damageAmount: DamageAmount;
};

/** The primary attack's work after its damage, once its damage is dealt. */
export type BattlePrimaryAttackFollowUp = {
  readonly subject: BattleAttackHostSubject;
  readonly firstTargetId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly fills: readonly BattleFill[];
  readonly shovePushesBeforeDamage?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
  readonly hordeBreakerDamage?: BattleHordeBreakerDamage;
  readonly hitUsesAfterDamage?: BattleAttackHitUsesAfterDamage;
};
/** The primary hit's remaining work when Horde Breaker opens a Cleave attack. */
export type BattlePrimaryHitAfterHordeBreaker = Omit<
  BattlePrimaryAttackFollowUp,
  "hordeBreakerDamage"
> & {
  readonly hitUsesAfterDamage: BattleAttackHitUsesAfterDamage;
};
export type BattleMarkedSecondaryAfterPrimaryFrame = {
  readonly kind: "markedSecondaryAfterPrimary";
  readonly continuation: BattleAfterDamageSequence & {
    readonly deferredMarkedSecondary: BattleDeferredMarkedSecondaryDamage;
  };
};
export type BattleInterruptCheckpointInput =
  BattleInterruptCheckpoint extends infer T
    ? T extends BattleInterruptCheckpoint
      ? Omit<
          T,
          | "eligibleResponders"
          | "offeredResponders"
          | "choices"
          | "activeInterrupt"
        >
      : never
    : never;
/** The table confirms this Reaction follows this active controller's command. */
export type BattleReactionCommand = {
  readonly controllerId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
export type BattleInterruptDecision =
  | {
      readonly kind: "decline";
      readonly responderId: CombatantId;
    }
  | {
      readonly kind: "resolve";
      readonly responderId: CombatantId;
      readonly choice: BattleInterruptProcedureSelection;
      readonly reactionCommand?: BattleReactionCommand;
    };
export type AttackTargetConstraint =
  | { readonly kind: "meleeReach"; readonly reachFeet: MovementFeet }
  | {
      readonly kind: "rangedRange";
      readonly normalFeet: MovementFeet;
      readonly longFeet: MovementFeet;
    };
export type BattleAttackRangeBand = (typeof BATTLE_ATTACK_RANGE_BANDS)[number];
export type BattleHand = EquipmentHand;
type BattleGrappleLinkCommon = {
  readonly grapplerId: CombatantId;
  readonly targetId: CombatantId;
  readonly escapeDc: DifficultyClass;
  readonly reachFeet: MovementFeet;
};
/** A grapple held in a hand (SRD Grappling, "One Grapple per Hand"). */
export type BattleHandGrappleLink = BattleGrappleLinkCommon & {
  readonly hand: BattleHand;
};
/** A grapple the hit of the grappler's own stat block attack holds. */
export type BattleStatBlockAttackGrappleLink = BattleGrappleLinkCommon &
  StatBlockAttackGrappleHold & {
    readonly attackProcedureRef: BattleStatBlockProcedureExecutionRef;
  };
export type BattleGrappleLink =
  | BattleHandGrappleLink
  | BattleStatBlockAttackGrappleLink;
/** Why one combatant can't take hold of another in a grapple. */
export type BattleGrappleHoldRejection =
  (typeof BATTLE_GRAPPLE_HOLD_REJECTIONS)[number];
/** Why a grapple that holds ends on its own. */
export type BattleGrappleEndingCause =
  (typeof BATTLE_GRAPPLE_ENDING_CAUSES)[number];
/**
 * A hand-held grapple already in place within 5 feet when Battle starts.
 * The table supplies the participants and actual escape DC and declares this
 * supported hold. Battle uses the first free hand and the canonical 5-foot
 * link; other anatomy and longer-range holds are outside this input contract.
 * Initiation's save and size restriction are not reapplied to an existing hold.
 */
export type BattleInitialHandGrapple = {
  readonly grapplerId: CombatantId;
  readonly targetId: CombatantId;
  readonly escapeDc: DifficultyClass;
};
/** Why a battle can't start with an initial grapple. */
export type BattleInitialHandGrappleRejection =
  (typeof BATTLE_INITIAL_GRAPPLE_REJECTIONS)[number];
export type BattleHiddenState = {
  readonly discoveryDc: DifficultyClass;
};
export type BattleHidePrerequisite =
  | {
      readonly kind: "heavilyObscuredOutOfEnemyLineOfSight";
    }
  | {
      readonly kind: "coverOutOfEnemyLineOfSight";
      readonly cover: "threeQuarters" | "total";
    }
  | {
      readonly kind: "obscuredOnlyByCreatureOutOfEnemyLineOfSight";
      readonly obscuringCreatureId: CombatantId;
    };
/**
 * One part of a move's path, as the table adjudicates it. The runtime prices
 * every foot of the move from these parts: the distance, the activity
 * (climbing, crawling and swimming cost extra), Difficult Terrain, moving
 * closer through a directional persistent area, and dragging Grappled
 * creatures. A move's total distance is the sum of its parts.
 */
export type BattleMovementPathSegment = {
  readonly distanceFeet: MovementFeet;
  readonly activity: BattleMovementPathActivity;
  readonly difficultTerrain: BattleMovementPathDifficultTerrain;
  readonly movesCloserThroughDirectionalArea: boolean;
  readonly draggedGrappledTargetIds: readonly CombatantId[];
};
export type BattleMovementPath =
  ReadonlyNonEmptyArray<BattleMovementPathSegment>;
/**
 * Whether a Frightened creature's move brings it closer to a source of its
 * fear, as the table measures the route. One that does is refused.
 */
export type BattleFrightenedSourceApproachFact = {
  readonly sourceId: CombatantId;
  readonly movesCloser: boolean;
};
export type BattleMovementFillValueCommon = {
  readonly speedKind: BattleMovementSpeedKind;
  readonly path: BattleMovementPath;
  readonly provokedOpportunityAttacks: readonly BattleOpportunityAttackThreatReport[];
  readonly acrobaticMovement?: BattleAcrobaticMovementFact;
  readonly areaDifficultTerrain?: BattleAreaDifficultTerrainMovementFact;
  readonly directionalPersistentAreaMovement?: BattleDirectionalPersistentAreaMovementFact;
  readonly movementCostArea?: BattleMovementCostAreaMovementFact;
  readonly creatureSpaceTraversal?: BattleCreatureSpaceTraversalMovementFact;
  /** Required for each of the movement hole's `frightenedSourceIds`. */
  readonly frightenedSourceApproaches?: readonly BattleFrightenedSourceApproachFact[];
};
export type BattleCarriedCreaturePlacement = {
  readonly combatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly destinationId: BattleTablePositionId;
  readonly areaCrossing:
    | "none"
    | {
        readonly kind: "movementDistanceDamage";
        readonly sources: readonly [
          Extract<
            BattleAreaDifficultTerrainSource,
            { readonly kind: "areaMovementDistanceDamage" }
          >,
          ...Extract<
            BattleAreaDifficultTerrainSource,
            { readonly kind: "areaMovementDistanceDamage" }
          >[],
        ];
      };
};
export type BattleOrdinaryMovementFillValue = BattleMovementFillValueCommon & {
  readonly carriedCreaturePlacement?: BattleCarriedCreaturePlacement;
  readonly fixedCostMovementReplacement?: BattleFixedCostMovementReplacementFact;
  readonly controlledVerticalSuspensionMovement?: BattleControlledVerticalSuspensionMovementFact;
  readonly compelledApproach?: BattleCompelledApproachMovementFact;
  readonly compelledFlee?: BattleCompelledFleeMovementFact;
  readonly directedMove?: BattleDirectedMoveMovementFact;
  readonly brutalStrikeForcefulBlow?: never;
  readonly additionalSpeedSegments?: never;
};
export type BattleBrutalStrikeForcefulBlowMovementFillValue =
  BattleMovementFillValueCommon & {
    readonly carriedCreaturePlacement?: never;
    readonly fixedCostMovementReplacement?: never;
    readonly controlledVerticalSuspensionMovement?: never;
    readonly compelledApproach?: never;
    readonly compelledFlee?: never;
    readonly directedMove?: never;
    // The first segment is represented by the common fields above. Later
    // segments make RAW switching between represented Speeds explicit without
    // duplicating the first segment or a derived total distance.
    readonly additionalSpeedSegments: readonly BattleMovementFillValueCommon[];
    readonly brutalStrikeForcefulBlow: BattleBrutalStrikeForcefulBlowMovementFact;
  };
export type BattleMovementFillValue =
  | BattleOrdinaryMovementFillValue
  | BattleBrutalStrikeForcefulBlowMovementFillValue;
export type BattleAcrobaticMovementPath =
  | "alongVerticalSurface"
  | "acrossLiquid";
export type BattleAcrobaticMovementFact = {
  readonly kind: "acrobaticMovement";
  readonly paths: readonly [
    BattleAcrobaticMovementPath,
    ...BattleAcrobaticMovementPath[],
  ];
  readonly withoutFallingDuringMovement: true;
};
export type BattleAreaDifficultTerrainSource =
  | {
      readonly kind: "persistentAreaSaveCondition";
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly areaId: BattleAreaId;
    }
  | {
      readonly kind: "persistentAreaSaveConditionEscape";
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly areaId: BattleAreaId;
    }
  | {
      readonly kind: "persistentAreaSaveComposite";
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly areaId: BattleAreaId;
    }
  | {
      readonly kind: "persistentAreaSaveDamage";
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly areaId: BattleAreaId;
    }
  | {
      readonly kind: "areaMovementDistanceDamage";
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly areaId: BattleAreaId;
      readonly damageDistanceFeet: MovementFeet;
    };
/** A spell's area of Difficult Terrain, as a movement's fact names it. */
export type BattleAreaDifficultTerrainArea = Pick<
  BattleAreaDifficultTerrainSource,
  "kind" | "effectRef" | "sourceCombatantId" | "sourceProcedureRef" | "areaId"
>;
export type BattleAreaDifficultTerrainMovementFact = {
  readonly kind: "areaDifficultTerrain";
  readonly sources: readonly BattleAreaDifficultTerrainSource[];
};
export type BattleDirectionalPersistentAreaMovementFact = {
  readonly kind: "directionalPersistentAreaMovement";
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly areaId: BattleAreaId;
  readonly directionId: BattleLineDirectionId;
};
/**
 * How much of the route is inside areas where each foot costs more. A foot
 * inside two of them counts in one.
 */
export type BattleMovementCostAreaMovementFact = {
  readonly kind: "movementCostArea";
  readonly crossings: ReadonlyNonEmptyArray<{
    readonly areaId: BattleAreaId;
    readonly distanceFeet: MovementFeet;
  }>;
};
export type BattleCreatureSpaceTraversalMovementFact = {
  readonly kind: "occupiedCreatureSpaceTraversal";
  readonly occupiedSpaces: ReadonlyNonEmptyArray<{
    readonly occupantId: CombatantId;
    readonly positionId: BattleTablePositionId;
  }>;
  readonly destination:
    | {
        readonly kind: "unoccupiedSpace";
        readonly positionId: BattleTablePositionId;
      }
    | {
        readonly kind: "occupiedCreatureSpace";
        readonly occupantId: CombatantId;
        readonly positionId: BattleTablePositionId;
      };
};
export type BattleCompelledApproachMovementFact = {
  readonly kind: "compelledApproachShortestDirectRouteTowardSource";
  readonly movedWithinFiveFeetOfSource: boolean;
};
/**
 * The table's ruling that the route moves the creature away from the source
 * compelling it: by the fastest available means (Command's Flee), or as far
 * from the source as it can get (Turn Undead), or by the safest route (Fear).
 */
export type BattleCompelledFleeMovementFact = {
  readonly kind: "compelledFleeFastestAvailableRouteAwayFromSource";
  /** The route ends short of the creature's movement because it can get no farther. */
  readonly canGoNoFarther?: true;
};
/**
 * The table's ruling that the route goes in the designated direction by the
 * safest way, as far as the creature's movement can take it.
 */
export type BattleDirectedMoveMovementFact = {
  readonly kind: "directedMoveSafestRouteInDirection";
  readonly directionId: BattleLineDirectionId;
};
export type BattleBrutalStrikeForcefulBlowMovementFact = {
  readonly kind: "brutalStrikeForcefulBlowStraightTowardTarget";
  readonly targetId: CombatantId;
};
export type BattleFixedCostMovementReplacementFact = {
  readonly kind: "fixedCostMovementReplacement";
  readonly landing: BattleJumpLandingFact;
};
export type BattleVerticalSuspensionAltitudeDirection = "up" | "down";
export type BattleControlledVerticalSuspensionMovementFact = {
  readonly kind: "controlledVerticalSuspensionMovement";
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
} & (
  | {
      readonly movementMode?: never;
      readonly fixedObjectOrSurfaceWithinReach: true;
      readonly altitudeChange?: {
        readonly direction: BattleVerticalSuspensionAltitudeDirection;
        readonly distanceFeet: MovementFeet;
      };
    }
  | {
      readonly movementMode: "selfAltitude";
      readonly fixedObjectOrSurfaceWithinReach?: never;
      readonly altitudeChange: {
        readonly direction: BattleVerticalSuspensionAltitudeDirection;
        readonly distanceFeet: MovementFeet;
      };
    }
);
export type BattleJumpLandingFact =
  | {
      readonly kind: "legalLanding";
      readonly difficultTerrainAcrobatics: "notRequired";
    }
  | {
      readonly kind: "legalLanding";
      readonly difficultTerrainAcrobatics: "passed";
    }
  | {
      readonly kind: "legalLanding";
      readonly difficultTerrainAcrobatics: "failed";
    };
/**
 * Whether the teleporting creature must see where it goes: "The description of
 * a teleportation effect tells you if you must see the teleportation's
 * destination" (SRD 5.2.1 rules-glossary.md, "Teleportation").
 */
export const BATTLE_ARRIVAL_SPACE_KINDS = [
  "unoccupiedVisibleDestination",
  "unoccupiedDestination",
] as const;
export type BattleArrivalSpaceKind =
  (typeof BATTLE_ARRIVAL_SPACE_KINDS)[number];
export type BattleTeleportDestination = {
  readonly kind: BattleArrivalSpaceKind;
  readonly destinationId: BattleTablePositionId;
  readonly distanceFeet: MovementFeet;
};
export type BattleTeleportDestinationFact = BattleTeleportDestination & {
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly magicSuppressionTransit: readonly BattleMagicSuppressionTransitWitness[];
};
/** The creature the caster summons, with the id the table gives it. */
export type BattleSummonedCreaturePlacement = {
  readonly combatantId: CombatantId;
  readonly formOrdinal: PositiveIntegerType;
  readonly positionId: BattleTablePositionId;
  readonly distanceFeet: MovementFeet;
  readonly occupancy: "unoccupied";
  /** The caster's view of the space, where the caster must see it. */
  readonly casterSightFacts?: ObserverSightSpatialFacts;
  /** Its Initiative roll, when it has a count of its own. */
  readonly initiativeD20?: D20Roll;
};

/**
 * The remains a creature is made from: the body of a creature that died in the
 * battle, or a corpse or pile of bones that only the table knows of.
 */
export type BattleReanimatedRemains =
  | { readonly kind: "combatantBody"; readonly combatantId: CombatantId }
  | { readonly kind: "otherRemains" };
/** The creatures the caster makes, with the ids the table gives them. */
export type BattleReanimatedCreatures = {
  readonly creatures: ReadonlyNonEmptyArray<{
    readonly combatantId: CombatantId;
    readonly formOrdinal: PositiveIntegerType;
    readonly remains: BattleReanimatedRemains;
    readonly distanceFeet: MovementFeet;
    readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  }>;
  /** One Initiative roll for each form among them (ASSUMPTIONS.md A216). */
  readonly initiativeRolls: ReadonlyNonEmptyArray<{
    readonly formOrdinal: PositiveIntegerType;
    readonly d20: D20Roll;
  }>;
};
/**
 * What a creature that its summoner can give orders has been told. An order for
 * its next turn ends with that turn; a general one stands until another
 * replaces it, since only the table knows when its task is complete.
 */
export const SUMMONED_CREATURE_GIVEN_ORDERS = [
  "nextTurn",
  "untilComplete",
] as const;
export const SUMMONED_CREATURE_ORDERS_STATUSES = [
  "none",
  ...SUMMONED_CREATURE_GIVEN_ORDERS,
] as const;
export type SummonedCreatureOrdersStatus =
  (typeof SUMMONED_CREATURE_ORDERS_STATUSES)[number];

/** The orders a summoner gives to some of its creatures, the same to each. */
export type BattleSummonedCreatureOrders = {
  readonly creatures: ReadonlyNonEmptyArray<{
    readonly combatantId: CombatantId;
    readonly distanceFeet: MovementFeet;
  }>;
  readonly orders: (typeof SUMMONED_CREATURE_GIVEN_ORDERS)[number];
};

/** Where one of a teleport's two travellers arrives, as the table answers. */
type BattleTravellerArrival = {
  readonly destinationId: BattleTablePositionId;
  readonly magicSuppressionTransit: readonly BattleMagicSuppressionTransitWitness[];
};
/** The caster's destination, and the willing creature it brings, if any. */
export type BattleAccompaniedTeleportationFact = BattleTravellerArrival & {
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly distanceFeet: MovementFeet;
  readonly companion:
    | (BattleTravellerArrival & {
        readonly combatantId: CombatantId;
        readonly disposition: "willing";
        readonly distanceFromCasterFeet: MovementFeet;
        readonly distanceFromDestinationFeet: MovementFeet;
      })
    | null;
  /**
   * Whether either traveller would arrive in a space occupied by a creature or
   * completely filled by objects.
   */
  readonly arrival: "clear" | "blocked";
};
export type BattleSpatialMeleeSpellAttackProxyPosition = {
  readonly positionId: BattleTablePositionId;
} & (
  | {
      readonly mode: "cast";
      readonly distanceFromCasterFeet: MovementFeet;
    }
  | {
      readonly mode: "reposition";
      readonly moveDistanceFeet: MovementFeet;
    }
);
export type BattleOpportunityAttackSelection =
  BattleInterruptAttackExecutionSelection;
type BattleOpportunityAttackThreatFacts = {
  readonly reactorId: CombatantId;
  /** Distance at the reach-leaving trigger, before the mover's step. */
  readonly distanceFeet: MovementFeet;
  /**
   * The degree of cover the table rules between the reactor and the mover.
   * Without it, no cover applies.
   */
  readonly cover?: RuledCoverType;
  /**
   * What the reactor's sight of the mover turns on beyond `distanceFeet` and
   * `cover`. Without it, eyesight assumes an open line in good light and
   * Truesight can't be decided.
   */
  readonly moverSightFacts?: ObserverSightLineFacts;
};
export type BattleOpportunityAttackThreat = BattleOpportunityAttackThreatFacts &
  BattleOpportunityAttackSelection;
/**
 * The table's report that a route leaves a creature's reach. Without an
 * attack, the reactor chooses one of its melee attacks when it takes the
 * Reaction.
 */
export type BattleOpportunityAttackThreatReport =
  | BattleOpportunityAttackThreat
  | (BattleOpportunityAttackThreatFacts & { readonly procedureRef?: never });
export type BattleTargetSpatialFact =
  | {
      readonly kind: "attackObjectTarget";
      readonly actorId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly range:
        | { readonly kind: "meleeReach" }
        | {
            readonly kind: "rangedRange";
            readonly band: BattleAttackRangeBand;
            readonly enemyWithin5FeetCanSeeAttacker: boolean;
          };
      readonly attackerCanSeeObject: boolean;
      readonly cover: CoverType;
      /** As for a creature target (`attackTargetDistance`). */
      readonly projectileDeflectedBy?: BattleEffectExecutionRef;
      readonly armorClass: ArmorClass;
      readonly damageDisposition: BattleObjectDamageDisposition;
      /** Whether the object can burn, for an attack that starts fires. */
      readonly flammability?: BattleObjectFlammability;
    }
  | {
      readonly kind: "cleaveSecondTargetWithin5FeetOfFirstTarget";
      readonly attackerId: CombatantId;
      readonly firstTargetId: CombatantId;
      readonly secondTargetId: CombatantId;
    }
  | ({
      readonly kind: "attackTargetDistance";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
      readonly distanceFeet: MovementFeet;
      /**
       * The degree of cover the table rules between the actor and the target.
       * Without it, no cover applies.
       */
      readonly cover?: RuledCoverType;
      /**
       * The attacker's cover from the target. Without it, no cover applies,
       * unless an `attackTargetCannotSeeAttacker` fact says that the target
       * can't see the attacker.
       */
      readonly attackerCover?: CoverType;
      /**
       * What the attacker's sight of the target turns on beyond `distanceFeet`
       * and `cover`. Without it, the line is open and in good light, unless an
       * `attackAttackerCannotSeeTarget` fact closes it.
       */
      readonly targetSightFacts?: ObserverSightLineFacts;
      /**
       * The active wall of wind that deflects this ranged attack: the table
       * rules that the target is behind it and that the attack launches an
       * ordinary projectile. The attack then misses, whatever its roll.
       */
      readonly projectileDeflectedBy?: BattleEffectExecutionRef;
    } & BattleAttackExecutionSelection)
  | {
      readonly kind: "attackAttackerCannotSeeTarget";
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "attackTargetCannotSeeAttacker";
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "spellTarget";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly distanceFeet?: MovementFeet;
      /**
       * The degree of cover the table rules between the caster and the target.
       * Ordinary spell attacks treat omission as no cover; Blindsight requires an explicit degree, including none.
       */
      readonly cover?: CoverType;
      readonly attackerCover?: CoverType;
      /**
       * On a spell attack, what the caster's sight of the target turns on
       * beyond `distanceFeet` and `cover`, as for `attackTargetDistance`. It
       * needs the exact distance.
       */
      readonly targetSightFacts?: ObserverSightLineFacts;
    }
  | {
      /**
       * Complete table-supplied enemy qualification for a ranged Spell Attack.
       * An empty enemies array means checked-none; omission is unqualified.
       * Enemies are contextual and independent of the selected target.
       */
      readonly kind: "rangedAttackEnemyProximity";
      readonly attackerId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly enemies: readonly {
        readonly enemyId: CombatantId;
        readonly distanceFeet: MovementFeet;
        readonly enemyCanSeeAttacker: boolean;
      }[];
    }
  | {
      /**
       * Table-supplied ground position where a thrown weapon comes to rest
       * once its attack roll is accepted, hit or miss.
       */
      readonly kind: "thrownWeaponLanding";
      readonly attackerId: CombatantId;
      readonly procedureRef: BattleAttackProcedureExecutionRef;
      readonly positionId: BattleTablePositionId;
    }
  | {
      readonly kind: "unitFeatureVisibleTargetWithinRange";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      /**
       * What the user's sight of the target turns on. Without it, eyesight assumes an
       * open line in good light, and a special sense can't be decided.
       */
      readonly sightFacts?: ObserverSightSpatialFacts;
    }
  | {
      /**
       * Table-supplied evidence that a feature's target is within its range,
       * whether or not the user sees it.
       */
      readonly kind: "unitFeatureTargetWithinRange";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "visibleSecondaryDamageTarget";
      readonly observerId: CombatantId;
      readonly originalTargetId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly distanceFromOriginalTargetFeet: MovementFeet;
      /**
       * What the observer's sight of the target turns on. Without it, eyesight assumes an
       * open line in good light, and a special sense can't be decided.
       */
      readonly sightFacts?: ObserverSightSpatialFacts;
    }
  | {
      readonly kind: "spawnedCompanionTouchSpellTarget";
      readonly ownerId: CombatantId;
      readonly familiarId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      /**
       * The degree of cover the table rules between the familiar and the target.
       * Without it, no cover applies.
       */
      readonly cover?: RuledCoverType;
    }
  | {
      readonly kind: "spellTargetKnownWilling";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      /** The caster's words reach the target: it hears and understands them. */
      readonly kind: "spellTargetHearsAndUnderstandsCaster";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      /**
       * What a dead creature's spirit answers the caster calling it back:
       * "the spirit knows who is casting it and can refuse" (SRD 5.2.1
       * rules-glossary.md, "Dead").
       */
      readonly kind: "spellTargetSpiritDecision";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly decision: BattleSpiritDecision;
    }
  | {
      readonly kind: "heightenedStepOfTheWindCarryEligible";
      readonly carrierId: CombatantId;
      readonly carriedCreatureId: CombatantId;
    }
  | {
      readonly kind: "spatialMeleeSpellAttackProxyTargetWithinReach";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly forcePositionId: BattleTablePositionId;
      readonly reachFeet: MovementFeet;
      /**
       * The degree of cover the table rules between the force and the target.
       * Without it, no cover applies.
       */
      readonly cover?: RuledCoverType;
    }
  | {
      readonly kind: "linkedEffectPairedWornComponents";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      /**
       * The table's answer whether the space around a creature is big enough
       * for the size an ongoing feature it is starting would give it.
       */
      readonly kind: "ongoingFeatureSizeChangeSpace";
      readonly actorId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly size: Size;
      readonly bigEnough: boolean;
    }
  | {
      /**
       * The table's answer how far a creature is from a creature its melee
       * attack roll hit.
       */
      readonly kind: "meleeAttackerDistance";
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
      readonly distanceFeet: MovementFeet;
    }
  | {
      /**
       * The table's answer about what the target of a phantasm perceives: whether it
       * is a dangerous creature or a hazard, and how far the target is from it,
       * or 0 in its area.
       */
      readonly kind: "phantasmReach";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly dangerous: boolean;
      readonly distanceFeet: MovementFeet;
    }
  | {
      /**
       * The table's answer how far an image is from its caster, and how far the
       * spot is that the caster moves it to.
       */
      readonly kind: "illusoryImageMove";
      readonly casterId: CombatantId;
      readonly areaId: BattleAreaId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly imageDistanceFeet: MovementFeet;
      readonly newSpotDistanceFeet: MovementFeet;
    }
  | {
      readonly kind: "linkedEffectCreaturesDistance";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly distanceFeet: MovementFeet;
    }
  | {
      readonly kind: "spellObjectTarget";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      readonly distanceFeet: MovementFeet;
      /**
       * The degree of cover the table rules between the caster and the object.
       * Without it, no cover applies.
       */
      readonly cover?: RuledCoverType;
      readonly armorClass: ArmorClass;
      readonly damageDisposition: BattleObjectDamageDisposition;
    }
  | {
      readonly kind: "spellObjectIgnition";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly disposition: BattleObjectIgnitionDisposition;
    }
  | {
      readonly kind: "spellObjectTargetSight";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly attackerCanSeeObject: boolean;
    }
  | {
      readonly kind: "spellObjectLightTarget";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly size: Size;
      readonly wornOrCarried:
        | { readonly kind: "nobody" }
        | { readonly kind: "caster" }
        | {
            readonly kind: "someoneElse";
            readonly relation: "worn" | "carried";
          };
    }
  | {
      readonly kind: "spellDistantObjectLightTarget";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      readonly size: Size;
      readonly wornOrCarried:
        | { readonly kind: "nobody" }
        | { readonly kind: "caster" }
        | {
            readonly kind: "someoneElse";
            readonly relation: "worn" | "carried";
          };
    }
  | {
      readonly kind: "spellTouchedObjectTarget";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "spellDistantTouchedObjectTarget";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "spellManufacturedMetalObjectTarget";
      readonly casterId: CombatantId;
      readonly objectId: BattleObjectId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      readonly casterCanSeeObject: true;
    }
  | {
      readonly kind: "spellObjectPhysicalContact";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly objectId: BattleObjectId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "spellObjectWithinSpellRange";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly objectId: BattleObjectId;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "spellObjectHoldingOrWearing";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly objectId: BattleObjectId;
      readonly targetId: CombatantId;
      readonly relation: "holding" | "wearing";
    }
  | {
      readonly kind: "spellLeapTargetWithinRange";
      readonly previousTargetId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      /**
       * The degree of cover the table rules between the previous target and this one.
       * Without it, no cover applies.
       */
      readonly cover?: RuledCoverType;
    }
  | {
      /**
       * Except the caster, no creature that the spell can still target is within
       * `rangeFeet` of the previous target without Total Cover from it.
       */
      readonly kind: "noSpellLeapTargetWithinRange";
      readonly casterId: CombatantId;
      readonly previousTargetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "spellTargetsInPointOriginSphere";
      readonly casterId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly areaId: BattleAreaId;
      readonly radiusFeet: MovementFeet;
      readonly targetIds: readonly CombatantId[];
    }
  | {
      readonly kind: "helpAttackTargetWithin5Feet";
      readonly helperId: CombatantId;
      readonly targetEnemyId: CombatantId;
    }
  | {
      readonly kind: "meleeRedirectTargetWithin5Feet";
      readonly sourceId: CombatantId;
      readonly targetId: CombatantId;
      /**
       * What the user's sight of the target turns on. Without it, eyesight assumes an
       * open line in good light, and a special sense can't be decided.
       */
      readonly sightFacts?: ObserverSightSpatialFacts;
    }
  | {
      readonly kind: "rangedRedirectTargetWithin60FeetWithoutTotalCover";
      readonly sourceId: CombatantId;
      readonly targetId: CombatantId;
      /**
       * What the user's sight of the target turns on. Without it, eyesight assumes an
       * open line in good light, and a special sense can't be decided.
       */
      readonly sightFacts?: ObserverSightSpatialFacts;
    }
  | {
      readonly kind: "bardicInspirationTargetWithinRange";
      readonly bardId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      /**
       * What the target's sight of the Bard turns on. Without it, eyesight assumes an
       * open line in good light, and a special sense can't be decided.
       */
      readonly sightFacts?: ObserverSightSpatialFacts;
    }
  | {
      readonly kind: "bardicInspirationTargetCanHear";
      readonly bardId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "reactionRollOrDamageReductionTargetWithinRange";
      readonly reactorId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
    }
  | {
      /**
       * The table's report that the creature that damaged a reactor is within
       * the range of the reactor's damage-taken Reaction (sourceProcedureRef),
       * and whether the reactor can see it. The Reaction's trigger decides
       * whether sight is required.
       */
      readonly kind: "damageSourceWithinReactionRange";
      readonly reactorId: CombatantId;
      readonly damageSourceId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      readonly reactorCanSeeSource: boolean;
    }
  | {
      readonly kind: "magicActionHealingPoolTargetWithinRange";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "magicActionAreaSaveDamageHealingTargetsInSphere";
      readonly actorId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly originWithinRangeFeet: MovementFeet;
      readonly radiusFeet: MovementFeet;
      readonly targetIds: readonly CombatantId[];
    }
  | {
      readonly kind: "fallingCreatureTargetWithinRange";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "controlledVerticalSuspensionTargetWithinRange";
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly targetId: CombatantId;
      readonly rangeFeet: MovementFeet;
    }
  | {
      /**
       * The table's report that a spell's caster is within the range of the
       * reactor's spell-cast Reaction (sourceProcedureRef), and whether the
       * reactor can see it. The Reaction's trigger decides whether sight is
       * required.
       */
      readonly kind: "spellCasterWithinReactionRange";
      readonly reactorId: CombatantId;
      readonly casterId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      readonly reactorCanSeeCaster: boolean;
    }
  | {
      readonly kind: "grappleTargetWithinReach";
      readonly grapplerId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "shoveTargetWithinReach";
      readonly shoverId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "spellRestraintEscapeActorWithinTargetReach";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "woundStancherWithin5Feet";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
    }
  /** The creature is within 5 feet of the attached monster (`targetId`). */
  | {
      readonly kind: "monsterDetacherWithin5Feet";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
    }
  /** The rider is within 5 feet of the creature it mounts (`targetId`). */
  | {
      readonly kind: "mountWithin5Feet";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
      /** Its summoner, who chose the rider, when that is somebody else. */
      readonly chosenBySummonerId?: CombatantId;
    }
  | {
      readonly kind: "stagedConditionShakeAwakeActorWithin5Feet";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "areaControlShakeAwakePhysicalReachability";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly kind: "attackerAllyWithin5FeetOfTarget";
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
      readonly allyId: CombatantId;
    }
  /**
   * How far the attacker moved straight toward the target immediately before
   * the attack (SRD Elk, Ram). Without it the attacker made no such move.
   */
  | {
      readonly kind: "attackerMovedStraightTowardTarget";
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
      readonly movedFeet: MovementFeet;
    }
  /**
   * Where the attack's hit pushes or pulls its target (SRD Satyr, Hooves;
   * Merrow, Harpoon). Without it the hit doesn't move the target.
   */
  | {
      readonly kind: "attackForcedMovement";
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
      readonly disposition: BattleForcedMovementDisposition;
    }
  | {
      readonly kind: "hordeBreakerSecondTargetEligible";
      readonly attackerId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly originalTargetId: CombatantId;
      readonly secondTargetId: CombatantId;
    }
  /** Whether a push left this grapple within its range (BattlePushRequest). */
  | (BattleGrappleRangeAfterPushRequest & {
      readonly withinRange: boolean;
    });
export type BattleFallingCreatureMitigationTriggerFact = {
  readonly kind: "fallingCreatureMitigationTrigger";
  readonly reactorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly witness:
    | { readonly kind: "reactorFalls" }
    | {
        readonly kind: "visibleCreatureFalls";
        readonly fallingCreatureId: CombatantId;
        readonly distanceFeet: MovementFeet;
      };
};
export type BattleProcedureRelationshipFact =
  | {
      readonly kind: "attackRollTargetIsEnemy";
      readonly attackerId: CombatantId;
      readonly targetId: CombatantId;
      readonly targetIsEnemy: boolean;
    }
  | {
      readonly kind: "savingThrowTargetIsEnemy";
      readonly actorId: CombatantId;
      readonly targetId: CombatantId;
      readonly targetIsEnemy: boolean;
    }
  | {
      readonly kind: "spellTargetIsHostileToCaster";
      readonly casterId: CombatantId;
      readonly targetId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly targetIsHostileToCaster: boolean;
    };
export type BattleAttackRollRelationshipFact = Extract<
  BattleProcedureRelationshipFact,
  { readonly kind: "attackRollTargetIsEnemy" }
>;
export type BattleSavingThrowRelationshipFact = Extract<
  BattleProcedureRelationshipFact,
  { readonly kind: "savingThrowTargetIsEnemy" }
>;
export type BattleTargetChoiceRelationshipFact = Exclude<
  BattleProcedureRelationshipFact,
  { readonly kind: "spellTargetIsHostileToCaster" }
>;
export type BattleSpellTargetListRelationshipFact = Extract<
  BattleProcedureRelationshipFact,
  { readonly kind: "spellTargetIsHostileToCaster" }
>;
export type BattleTargetChoiceRelationshipFactRequest =
  | {
      readonly kind: "attackRollTargetIsEnemy";
      readonly attackerId: CombatantId;
    }
  | {
      readonly kind: "savingThrowTargetIsEnemy";
      readonly actorId: CombatantId;
    };
export type BattleAttackRollRelationshipFactRequest = {
  readonly kind: "attackRollTargetIsEnemy";
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
};
export type BattleSpellTargetListRelationshipFactRequest = {
  readonly kind: "spellTargetIsHostileToCaster";
  readonly casterId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
export type BattleSavingThrowRelationshipFactRequest = {
  readonly kind: "savingThrowTargetIsEnemy";
  readonly actorId: CombatantId;
};
export type BattleSpellCastReactionFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellCasterWithinReactionRange" }
>;
export type BattleDamageRelationshipQuestionFacts =
  | {
      readonly kind: "targetDamagedByCasterOrAlly";
      readonly targetId: CombatantId;
      readonly effectSourceId: CombatantId;
    }
  | {
      /** Whether the target is the beneficiary's enemy. */
      readonly kind: "enemyZeroHitPointTemporaryHitPoints";
      readonly beneficiaryId: CombatantId;
      readonly targetId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
      /**
       * Present when another creature dropped the target: the answer is yes only
       * if the target is also within this many feet of the beneficiary.
       */
      readonly targetWithinFeetOfBeneficiary?: MovementFeet;
    };
export type BattleDamageRelationshipQuestion =
  BattleDamageRelationshipQuestionFacts & {
    readonly questionId: BattleDamageRelationshipQuestionId;
  };
export type BattleDamageRelationshipDecisionFacts =
  | (Extract<
      BattleDamageRelationshipQuestionFacts,
      { readonly kind: "targetDamagedByCasterOrAlly" }
    > & { readonly sourceIsAlly: boolean })
  | (Extract<
      BattleDamageRelationshipQuestionFacts,
      { readonly kind: "enemyZeroHitPointTemporaryHitPoints" }
    > & { readonly qualifies: boolean });
export type BattleDamageRelationshipDecision =
  | Extract<
      BattleDamageRelationshipDecisionFacts,
      { readonly kind: "targetDamagedByCasterOrAlly" }
    >
  | (Extract<
      BattleDamageRelationshipDecisionFacts,
      { readonly kind: "enemyZeroHitPointTemporaryHitPoints" }
    > &
      (
        | { readonly qualifies: false }
        | {
            readonly qualifies: true;
            readonly temporaryHitPointReceipt: {
              readonly tag: "settled";
              readonly choice: BattleTemporaryHitPointChoice;
            };
          }
      ));
export type BattleDamageRelationshipDecisions = readonly [
  BattleDamageRelationshipDecision,
  ...BattleDamageRelationshipDecision[],
];
export type BattleDamageRelationshipDecisionHole = {
  readonly holeInstanceKey: BattleHoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "damageRelationshipDecisions";
  readonly label: string;
  readonly damageEventHoleId: BattleHoleId;
  readonly damageSourceId: CombatantId;
  readonly questions: readonly [
    BattleDamageRelationshipQuestion,
    ...BattleDamageRelationshipQuestion[],
  ];
};
export type BattleDamageRelationshipAnswer = {
  readonly questionId: BattleDamageRelationshipQuestionId;
  readonly answer: boolean;
};
export type BattleDamageRelationshipDecisionFill = {
  readonly kind: "damageRelationshipDecisions";
  readonly holeId: BattleHoleId;
  readonly answers: readonly [
    BattleDamageRelationshipAnswer,
    ...BattleDamageRelationshipAnswer[],
  ];
};
export type BattleImmediateAreaPushDisposition =
  | {
      readonly kind: "pushed";
      readonly distanceFeet: MovementFeet;
      readonly destinationId: BattleTablePositionId;
      readonly provokesOpportunityAttacks: false;
    }
  | {
      readonly kind: "blocked";
      readonly distanceFeet: MovementFeet;
      readonly reason: "blocked" | "noLegalDestination";
      readonly provokesOpportunityAttacks: false;
    };
export type BattleImmediateAreaCreaturePushOutcome = {
  readonly targetId: CombatantId;
  readonly disposition: BattleImmediateAreaPushDisposition;
};
export type BattleImmediateAreaUnsecuredObjectPushOutcome = {
  readonly objectId: BattleObjectId;
  readonly disposition: BattleImmediateAreaPushDisposition;
};
export type BattleDirectionalPersistentAreaPushDisposition =
  | {
      readonly kind: "pushed";
      readonly distanceFeet: MovementFeet;
      readonly destinationId: BattleTablePositionId;
      readonly provokesOpportunityAttacks: false;
    }
  | {
      readonly kind: "blocked";
      readonly distanceFeet: MovementFeet;
      readonly reason: "blocked" | "noLegalDestination";
      readonly provokesOpportunityAttacks: false;
    };
export type BattleDirectionalPersistentAreaCreaturePushOutcome = {
  readonly targetId: CombatantId;
  readonly disposition: BattleDirectionalPersistentAreaPushDisposition;
};
export type BattleShovePushDisposition =
  | {
      readonly kind: "pushed";
      readonly distanceFeet: MovementFeet;
      readonly destinationId: BattleTablePositionId;
      readonly provokesOpportunityAttacks: false;
    }
  | {
      readonly kind: "blocked";
      readonly distanceFeet: MovementFeet;
      readonly reason: "blocked" | "noLegalDestination";
      readonly provokesOpportunityAttacks: false;
    };
/** A push, or a pull the same way, as the table places the creature. */
export type BattleForcedMovementDisposition =
  | BattleShovePushDisposition
  | {
      readonly kind: "pulled";
      readonly distanceFeet: MovementFeet;
      readonly destinationId: BattleTablePositionId;
      readonly provokesOpportunityAttacks: false;
    };
/** A creature pushed away, as Open Hand Technique's Push states it. */
export type BattlePushAwayOutcome = {
  readonly targetId: CombatantId;
  readonly disposition: BattleShovePushDisposition;
};
/** A creature a Shove or a hit pushed, or a hit pulled. */
export type BattleShovePushOutcome = {
  readonly targetId: CombatantId;
  readonly disposition: BattleForcedMovementDisposition;
};
export type BattleTeleportOutcome = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly spendsMovement: false;
  readonly provokesOpportunityAttacks: false;
  readonly transportsWornAndCarriedEquipment: true;
} & (
  | {
      readonly kind: "selfTeleport";
      readonly actorId: CombatantId;
      /** The rider it takes along, which stays mounted. */
      readonly riderId?: CombatantId;
      readonly destination: BattleTeleportDestination;
    }
  | {
      /** One traveller of a teleport that can bring a companion. */
      readonly kind: "accompaniedTeleportation";
      readonly casterId: CombatantId;
      readonly travellerId: CombatantId;
      readonly destinationId: BattleTablePositionId;
    }
);
export type BattleAbilityCheckSpatialFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind:
      | "spellRestraintEscapeActorWithinTargetReach"
      | "woundStancherWithin5Feet"
      | "monsterDetacherWithin5Feet";
  }
>;
export type BattleResolvedMovement = {
  readonly carriedCreaturePlacement?: BattleCarriedCreaturePlacement;
  readonly moverId: CombatantId;
  readonly speedKind: BattleMovementSpeedKind;
  readonly movementCostFeet: MovementFeet;
  /** The whole path is crawled, the only one a Prone mover can take. */
  readonly crawled?: true;
  /** The creatures the mover's grapples drag along. */
  readonly draggedCreatureIds?: ReadonlyNonEmptyArray<CombatantId>;
  readonly provokedOpportunityAttacks: readonly BattleOpportunityAttackThreat[];
  readonly spendsTurnMovement: boolean;
  readonly acrobaticMovement?: BattleAcrobaticMovementFact;
  readonly areaDifficultTerrain?: BattleAreaDifficultTerrainMovementFact;
  readonly creatureSpaceTraversal?: BattleCreatureSpaceTraversalMovementFact;
  readonly fixedCostMovementReplacement?: BattleFixedCostMovementReplacementFact;
  readonly controlledVerticalSuspensionMovement?: BattleControlledVerticalSuspensionMovementFact;
};
/**
 * What Divine Sense tells its user: every creature of its types in the
 * battle, with its creature type. The runtime keeps no positions, so the table
 * says which of them are within the radius.
 */
export type BattleDivineSenseOutcome = {
  readonly radiusFeet: MovementFeet;
  readonly creatures: readonly {
    readonly combatantId: CombatantId;
    readonly creatureType: CreatureType;
  }[];
};

export type BattleMovementOutcome = Omit<
  BattleResolvedMovement,
  "carriedCreaturePlacement"
> & {
  readonly carriedCreature?: BattleCarriedCreaturePlacement & {
    readonly provokesOpportunityAttacks: false;
  };
};
type ArmorOfShadowsSpellAccess = { readonly tag: "armorOfShadows" };
type SpellEffectSpellAccess = {
  readonly tag: "spellEffect";
  readonly sourceCombatantId: CombatantId;
};
type NoSpellInvocationResource =
  import("./procedure-execution/spell-invocation-vocabulary.ts").NoSpellInvocationResource;
type CantripSpellInvocationResource =
  import("./procedure-execution/spell-invocation-vocabulary.ts").CantripSpellInvocationResource;
type PreparedLeveledSpellSource = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
};
type CantripDamageSpellSource = {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
};
export type PreparedDamageSpellSource = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
};
export type DamageSpellSource =
  | CantripDamageSpellSource
  | PreparedDamageSpellSource;
export type SpellActivationPhase = Extract<
  BattleSpellAdmissionSource["mechanics"],
  { readonly family: "activation" }
>["phases"][number];
export type SpellAttackHitEffect = Extract<
  SpellActivationPhase,
  { readonly kind: "attack_roll" }
>["onHit"][number];
export type SaveGateFailureEffect = Extract<
  SpellActivationPhase,
  { readonly kind: "save_gate" }
>["onFail"];
export type BattlePersistentAreaTraitChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "persistentAreaTraitArea" }
>;
export type BattleMagicalDarknessAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "magicalDarknessArea" }
>;
export type BattleSpellCreatedLightAreaOverlap = {
  readonly kind: "spellCreatedLightOverlapsArea";
  readonly effectRef: BattleEffectExecutionRef;
};
export type BattleSunlightAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "sunlightArea" }
>;
export type BattleSpellCreatedDarknessAreaOverlap = {
  readonly kind: "spellCreatedDarknessOverlapsArea";
  readonly effectRef: BattleEffectExecutionRef;
};
export type BattleSpellAreaOriginAnchor =
  | {
      readonly kind: "tableSelectedPoint";
    }
  | {
      readonly kind: "combatant";
      readonly combatantId: CombatantId;
    };
export type BattleMagicSuppressionAffectedOngoingSpellEffect = {
  readonly kind: "magicSuppressionAffectedOngoingSpellEffect";
  readonly effect: BattleMagicSuppressionOngoingSpellEffectRef;
  readonly sourceKind: BattleMagicSuppressionOngoingSpellEffectSourceKind;
};
export type BattleMagicSuppressionTransitWitness = {
  readonly kind: "magicSuppressionTransit";
  readonly areaId: BattleAreaId;
  readonly sourceCombatantId: CombatantId;
  readonly originInsideAura: boolean;
  readonly destinationInsideAura: boolean;
};
export type BattleMagicSuppressionAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "magicSuppressionSelfEmanation" }
>;
export type BattleCasterDesignatedSelfEmanationAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "casterDesignatedSelfEmanationArea" }
>;
export type BattleSelfEmanationAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "selfEmanationArea" }
>;
export type BattlePointOriginCubeAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "pointOriginCubeArea" }
>;
export type BattlePointOriginCylinderAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  {
    readonly kind:
      | "anchoredPointOriginCylinderArea"
      | "unanchoredPointOriginCylinderArea";
  }
>;
export type BattlePointOriginSphereDiameterAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "pointOriginSphereDiameterArea" }
>;
export type BattlePointOriginSphereAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  {
    readonly kind:
      | "anchoredPointOriginSphereArea"
      | "unanchoredPointOriginSphereArea";
  }
>;
export type BattleCreatureTypeWardedAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "creatureTypeWardedArea" }
>;
export type BattleSoundlessAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "soundlessArea" }
>;
export type BattleIllusoryImageChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "illusoryImage" }
>;
export type BattleDirectionalPersistentAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  { readonly kind: "directionalPersistentAreaArea" }
>;
export type BattleSpellAreaIdentityChoice =
  | {
      readonly kind: "persistentAreaTraitArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
    }
  | {
      readonly kind: "magicalDarknessArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
      readonly spellCreatedLightOverlaps: readonly BattleSpellCreatedLightAreaOverlap[];
    }
  | {
      // A ward against the chosen creature types: whether it keeps them out or
      // in, and the creatures inside its area as it appears.
      readonly kind: "creatureTypeWardedArea";
      readonly areaId: BattleAreaId;
      readonly casterSightFacts: ObserverSightSpatialFacts;
      readonly creatureTypes: ReadonlyNonEmptyArray<CreatureType>;
      readonly direction: BattleCreatureTypeWardDirection;
      readonly insideIds: readonly CombatantId[];
    }
  | {
      // Where the sunlight comes from, and the magical Darkness its Bright
      // Light reaches as it appears.
      readonly kind: "sunlightArea";
      readonly origin:
        | { readonly kind: "point"; readonly areaId: BattleAreaId }
        | {
            readonly kind: "object";
            readonly objectId: BattleObjectId;
            readonly wornOrCarried: false;
          };
      readonly spellCreatedDarknessOverlaps: readonly BattleSpellCreatedDarknessAreaOverlap[];
    }
  | {
      // A soundless area, and the creatures entirely inside it as it appears.
      readonly kind: "soundlessArea";
      readonly areaId: BattleAreaId;
      readonly insideIds: readonly CombatantId[];
    }
  | {
      // The part of the spell's area that slows movement, without the areas
      // that the caster excluded.
      readonly kind: "movementCostArea";
      readonly areaId: BattleAreaId;
    }
  | {
      // An illusory image, and what the caster sees of the spot it appears at.
      readonly kind: "illusoryImage";
      readonly areaId: BattleAreaId;
      readonly casterSightFacts: ObserverSightSpatialFacts;
    }
  | {
      // A self-origin Emanation and the creatures its caster designated, at
      // casting, to be unaffected by it (Spirit Guardians).
      readonly kind: "casterDesignatedSelfEmanationArea";
      readonly areaId: BattleAreaId;
      readonly unaffectedCreatureIds: readonly CombatantId[];
    }
  | {
      // A self-origin Emanation whose caster designates no creature to be
      // unaffected by it (Conjure Woodland Beings).
      readonly kind: "selfEmanationArea";
      readonly areaId: BattleAreaId;
    }
  | {
      readonly kind: "magicSuppressionSelfEmanation";
      readonly areaId: BattleAreaId;
      readonly auraMembership: BattleMagicSuppressionEmanationMembership;
      readonly affectedOngoingSpellEffects: readonly BattleMagicSuppressionAffectedOngoingSpellEffect[];
    }
  | {
      readonly kind: "pointOriginCubeArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
    }
  | {
      // A Cylinder at a point its caster must see (Call Lightning's storm
      // cloud), with the table's facts about the caster's view of the point.
      readonly kind: "unanchoredPointOriginCylinderArea";
      readonly areaId: BattleAreaId;
      readonly casterSightFacts: ObserverSightSpatialFacts;
    }
  | {
      readonly kind: "unanchoredPointOriginSphereArea";
      readonly areaId: BattleAreaId;
    }
  | {
      // The Emanation around something the spell puts in an unoccupied space
      // its caster must see (Guardian of Faith, Conjure Animals), with the table's facts about
      // the caster's view of the space.
      readonly kind: "unoccupiedSpaceOriginEmanationArea";
      readonly areaId: BattleAreaId;
      readonly casterSightFacts: ObserverSightSpatialFacts;
    }
  | {
      // A square of ground its caster must see (Black Tentacles), with the
      // table's facts about the caster's view of it.
      readonly kind: "unanchoredPointOriginGroundSquareArea";
      readonly areaId: BattleAreaId;
      readonly casterSightFacts: ObserverSightSpatialFacts;
    }
  | {
      // A square of ground a stored spell's release centers on a creature,
      // which its caster needn't see.
      readonly kind: "anchoredPointOriginGroundSquareArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
    }
  | {
      // A wall, straight, ringed or along a path. The table keeps its shape,
      // its place and the side its caster chose, if it has one.
      readonly kind: "anchoredPointOriginWallArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
    }
  | {
      readonly kind: "pointOriginSphereDiameterArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
    }
  | {
      readonly kind: "anchoredPointOriginSphereArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
    }
  | {
      readonly kind: "anchoredPointOriginCylinderArea";
      readonly areaId: BattleAreaId;
      readonly originAnchor: BattleSpellAreaOriginAnchor;
    }
  | {
      readonly kind: "directionalPersistentAreaArea";
      readonly areaId: BattleAreaId;
      readonly directionId: BattleLineDirectionId;
    };
export type SpellActiveEffectPostDamageRider = Exclude<
  SpellPostDamageRider,
  { readonly kind: "lightEmission" }
>;
export type SpellLightEmissionPostDamageRider = Extract<
  SpellPostDamageRider,
  { readonly kind: "lightEmission" }
>;
export type SpellPostDamageRiderExpiration = Exclude<
  SpellActiveEffectPostDamageRider,
  { readonly kind: "speedDelta" }
>["expiresAt"];
export type SpellSelectedFailedSaveConditionEffect =
  SpellFailedSaveConditionEffectBase &
    (
      | SpellFailedSaveFixedConditionNoRepeatLifecycle
      | SpellFailedSaveConditionRepeatSaveLifecycle
    ) & {
      readonly condition: Condition;
      /** The creature Dashes away from the caster on each of its turns (Fear). */
      readonly dashesAway?: true;
    };
export type SpellFailedSaveAttackRollEffect = BattleSpellActiveEffectTemplate<
  Extract<BattleActiveEffect, { readonly kind: "saveGatedTargetProjection" }>
>;
type StatBlockInitialAuthoredCastingFacts = {
  readonly access: { readonly tag: "statBlockCantrip" | "statBlockLeveled" };
};
type AuthoredInvocationWithCastingFacts<Invocation, Facts> =
  Invocation extends {
    readonly actionCost: infer NativeCost;
  }
    ? Omit<Invocation, "spell" | "access" | "resource" | "actionCost"> &
        (
          | (Extract<Facts, StatBlockInitialAuthoredCastingFacts> & {
              readonly actionCost: "magicAction" | "bonusAction";
            })
          | (Exclude<Facts, StatBlockInitialAuthoredCastingFacts> & {
              readonly actionCost: NativeCost;
            })
        )
    : Omit<Invocation, "spell" | "access" | "resource"> & Facts;
type CanonicalAuthoredSpellInvocation<Invocation> = Invocation extends {
  readonly spell: infer Spell;
  readonly access: infer Access;
  readonly resource: infer Resource;
}
  ? AuthoredInvocationWithCastingFacts<
      Invocation,
      Extract<
        AuthoredSpellInvocationCastingFacts<Spell>,
        { readonly access: Access; readonly resource: Resource }
      >
    >
  : Invocation;

type LinkedDefenseResistanceDamageShareSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "linkedDefenseResistanceDamageShare";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      { readonly kind: "linkedDefenseResistanceDamageShare" }
    >
  >;
  readonly rangeFeet: MovementFeet;
  readonly connectionRangeFeet: MovementFeet;
};
export type LinkedDefenseResistanceDamageShareSpellInvocation =
  CanonicalAuthoredSpellInvocation<LinkedDefenseResistanceDamageShareSpellInvocationShape>;
type SpellTargetListTargetingKind =
  | "targetList"
  | "pointOriginSphereTargetList"
  | "selfAndChosenLegalTargets";

export type TargetListSpellInvocationOf<Invocation> = Invocation extends {
  readonly targeting: infer Targeting;
}
  ? Extract<
      Targeting,
      { readonly kind: SpellTargetListTargetingKind }
    > extends infer TargetListTargeting
    ? [TargetListTargeting] extends [never]
      ? never
      : Exclude<
            Targeting,
            { readonly kind: SpellTargetListTargetingKind }
          > extends never
        ? Invocation
        : Invocation & { readonly targeting: TargetListTargeting }
    : never
  : never;

export type TargetListSpellInvocation =
  TargetListSpellInvocationOf<SupportedSpellInvocation>;
export type D20RollModifierSpellEffect = BattleSpellActiveEffectTemplate<
  Extract<BattleActiveEffect, { readonly kind: "d20RollModifier" }>
>;
export type RollModifierSpellEffect =
  | D20RollModifierSpellEffect
  | BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "abilityCheckRollMode" }>
    >;
export type SelectedRollModifierSpellEffect = BattleSpellActiveEffectTemplate<
  Extract<
    BattleActiveEffect,
    { readonly kind: "d20RollModifier" | "abilityCheckRollMode" }
  >
>;
type TemporaryAbilityCheckRollModeSpellInvocationShape = {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
  readonly procedure: "temporaryAbilityCheckRollMode";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      { readonly kind: "temporaryAbilityCheckRollMode" }
    >
  >;
  readonly rangeFeet: MovementFeet;
  readonly selectedMode: TemporaryAbilityCheckRollModeSelectedMode;
  readonly concurrentDurationModeLimit: TemporaryAbilityCheckRollModeConcurrentDurationModeLimit;
};
export type TemporaryAbilityCheckRollModeSpellInvocation =
  CanonicalAuthoredSpellInvocation<TemporaryAbilityCheckRollModeSpellInvocationShape>;

type SpawnedCompanionLifecycleSpellInvocationShape =
  SpawnedCompanionLifecycleExecutionFacts & {
    readonly spell: BattleSpellAdmissionSource;
  };
export type SpawnedCompanionLifecycleSpellInvocation =
  CanonicalAuthoredSpellInvocation<SpawnedCompanionLifecycleSpellInvocationShape>;
type RollModifierSpellSaveGate = {
  readonly ability: Ability;
  readonly dc: DcSource;
};
type RollModifierSpellInvocationBase = {
  readonly procedure: "rollModifier";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: RollModifierSpellTargeting;
  readonly rangeFeet: MovementFeet;
  readonly saveGate: RollModifierSpellSaveGate | null;
};
type RollModifierSpellInvocationShape = (
  | CantripDamageSpellSource
  | PreparedLeveledSpellSource
) &
  RollModifierSpellInvocationBase &
  (
    | {
        readonly effect: D20RollModifierSpellEffect;
        readonly abilityChoices: null;
      }
    | {
        readonly effect: AbilityCheckRollModeSpellEffect;
        readonly abilityChoices: readonly Ability[];
        readonly abilityChoiceApplication: "single" | "perTarget";
      }
  );
export type RollModifierSpellInvocation =
  CanonicalAuthoredSpellInvocation<RollModifierSpellInvocationShape>;
type CreatureTypeProtectionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "creatureTypeProtection";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: CreatureTypeProtectionSpellTargeting;
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "creatureTypeProtection" }>
  >;
  readonly rangeFeet: MovementFeet;
};
export type CreatureTypeProtectionSpellInvocation =
  CanonicalAuthoredSpellInvocation<CreatureTypeProtectionSpellInvocationShape>;
type CreatureSizeChangeSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "creatureSizeIncrease" | "creatureSizeDecrease";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Extract<Ability, "con">;
  readonly dc: DcSource;
  readonly targeting: SpellTargetListTargeting;
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "spellCreatureSizeChange" }>
  >;
  readonly rangeFeet: MovementFeet;
};
export type CreatureSizeChangeSpellInvocation =
  CanonicalAuthoredSpellInvocation<CreatureSizeChangeSpellInvocationShape>;
type ControlledVerticalSuspensionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "controlledVerticalSuspension";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Extract<Ability, "con">;
  readonly dc: DcSource;
  readonly targeting: SpellTargetListTargeting;
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Omit<
      ControlledVerticalSuspensionActiveEffect,
      "altitudeFeet" | "targetIsWilling"
    >
  >;
  readonly maxAltitudeChangeFeet: MovementFeet;
  readonly maxInitialRiseFeet: MovementFeet;
  readonly rangeFeet: MovementFeet;
};
export type ControlledVerticalSuspensionSpellInvocation =
  CanonicalAuthoredSpellInvocation<ControlledVerticalSuspensionSpellInvocationShape>;
type EnclosingBarrierSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "enclosingBarrier";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Extract<Ability, "dex">;
  readonly dc: DcSource;
  readonly targeting: SpellTargetListTargeting;
  readonly maxTargetSize: Size;
  readonly activeEffect: BattleSpellActiveEffectTemplate<EnclosingBarrierActiveEffect>;
  readonly rangeFeet: MovementFeet;
};
export type EnclosingBarrierSpellInvocation =
  CanonicalAuthoredSpellInvocation<EnclosingBarrierSpellInvocationShape>;
type PerceptionGatedAttackRollDefenseSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "perceptionGatedAttackRollDefense";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      { readonly kind: "perceptionGatedAttackRollDefense" }
    >
  >;
};
export type PerceptionGatedAttackRollDefenseSpellInvocation =
  CanonicalAuthoredSpellInvocation<PerceptionGatedAttackRollDefenseSpellInvocationShape>;
type SeeInvisibleObserverSightSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "seeInvisibleObserverSight";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "seeInvisibleAndEthereal" }>
  >;
};
export type SeeInvisibleObserverSightSpellInvocation =
  CanonicalAuthoredSpellInvocation<SeeInvisibleObserverSightSpellInvocationShape>;
type DuplicateHitInterceptionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "duplicateHitInterception";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "duplicateHitInterception" }>
  >;
};
export type DuplicateHitInterceptionSpellInvocation =
  CanonicalAuthoredSpellInvocation<DuplicateHitInterceptionSpellInvocationShape>;
type SpellDamageZeroHitPointProtectionInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "spellDamageZeroHitPointProtection";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting;
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      { readonly kind: "spellDamageZeroHitPointProtection" }
    >
  >;
  readonly rangeFeet: MovementFeet;
};
export type SpellDamageZeroHitPointProtectionInvocation =
  CanonicalAuthoredSpellInvocation<SpellDamageZeroHitPointProtectionInvocationShape>;
type ReviveDeadCreatureSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "reviveDeadCreature";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly revival: SpellRevival;
  readonly rangeFeet: MovementFeet;
};
export type ReviveDeadCreatureSpellInvocation =
  CanonicalAuthoredSpellInvocation<ReviveDeadCreatureSpellInvocationShape>;

type CurseRemovalSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "curseRemoval";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: { readonly kind: "singleCreatureOrObject" };
  readonly rangeFeet: MovementFeet;
};
export type CurseRemovalSpellInvocation =
  CanonicalAuthoredSpellInvocation<CurseRemovalSpellInvocationShape>;

type UnhinderedMovementSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "unhinderedMovement";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting & {
    readonly requiredTargetDisposition: "willing";
  };
  readonly activeEffects: UnhinderedMovementEffectTemplates;
  readonly rangeFeet: MovementFeet;
};
export type UnhinderedMovementSpellInvocation =
  CanonicalAuthoredSpellInvocation<UnhinderedMovementSpellInvocationShape>;
type MistCloudFormSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "mistCloudForm";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting & {
    readonly requiredTargetDisposition: "willing";
  };
  readonly activeEffects: MistCloudFormEffectTemplates;
  readonly rangeFeet: MovementFeet;
};
export type MistCloudFormSpellInvocation =
  CanonicalAuthoredSpellInvocation<MistCloudFormSpellInvocationShape>;
type SaveGatedCurseSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "saveGatedCurse";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly targeting: { readonly kind: "singleCombatant" };
  readonly rangeFeet: MovementFeet;
  /** The curses the caster chooses from when the target fails its save. */
  readonly curses: ReadonlyNonEmptyArray<SpellCurse>;
  readonly expiresAt: SpellSlotDurationExpiration;
};
export type SaveGatedCurseSpellInvocation =
  CanonicalAuthoredSpellInvocation<SaveGatedCurseSpellInvocationShape>;
type IllusoryImageSpellInvocationShape = SpellIllusoryImageFacts & {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "illusoryImage";
  readonly spell: BattleSpellExecutionSource;
  readonly targeting: Extract<
    SpellTargeting,
    { readonly kind: "visibleSpotCube" }
  >;
  readonly expiresAt: SpellSlotDurationExpiration;
};
type SaveGatedPhantasmSpellInvocationShape = SpellPhantasmFacts & {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "saveGatedPhantasm";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly targeting: { readonly kind: "singleCombatant" };
  readonly visibility: "caster_can_see";
  readonly rangeFeet: MovementFeet;
  readonly durationTicks: ElapsedTimeTicks;
};
export type SaveGatedPhantasmSpellInvocation =
  CanonicalAuthoredSpellInvocation<SaveGatedPhantasmSpellInvocationShape>;
type SaveGatedShapeShiftSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "saveGatedShapeShift";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly targeting: { readonly kind: "singleCombatant" };
  readonly visibility: "caster_can_see";
  readonly rangeFeet: MovementFeet;
  readonly durationTicks: ElapsedTimeTicks;
};
export type SaveGatedShapeShiftSpellInvocation =
  CanonicalAuthoredSpellInvocation<SaveGatedShapeShiftSpellInvocationShape>;
type SavingThrowAdvantageAndMaximizedHealingSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "savingThrowAdvantageAndMaximizedHealing";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellAnyNumberOfTargetsTargeting;
  readonly activeEffects: SavingThrowAdvantageAndMaximizedHealingEffectTemplates;
  readonly rangeFeet: MovementFeet;
};
export type SavingThrowAdvantageAndMaximizedHealingSpellInvocation =
  CanonicalAuthoredSpellInvocation<SavingThrowAdvantageAndMaximizedHealingSpellInvocationShape>;
type ConditionRemovalProtectionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "conditionRemovalProtection";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting;
  readonly protection: {
    readonly conditionSaveRollMode: BattleSpellActiveEffectTemplate<
      Extract<
        BattleActiveEffect,
        { readonly kind: "conditionSavingThrowRollMode" }
      >
    >;
    readonly damageResistance: BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "damageResistance" }>
    >;
  };
  readonly rangeFeet: MovementFeet;
};
export type ConditionRemovalProtectionSpellInvocation =
  CanonicalAuthoredSpellInvocation<ConditionRemovalProtectionSpellInvocationShape>;
type MeleeHitRetaliatoryDamageSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "meleeHitRetaliatoryDamage";
  readonly spell: BattleSpellAdmissionSource;
  readonly spellCombiningKey: SpellCombiningKey;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly damageExpr: DiceExpr;
  readonly modes: readonly MeleeHitRetaliatoryDamageMode[];
  readonly attackerWithinFeet: MovementFeet;
  readonly light: {
    readonly brightRadiusFeet: MovementFeet;
    readonly dimAdditionalFeet: MovementFeet;
  };
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "duration" }
  >;
};
export type MeleeHitRetaliatoryDamageSpellInvocation =
  CanonicalAuthoredSpellInvocation<MeleeHitRetaliatoryDamageSpellInvocationShape>;
type TurnEndEtherealPhaseSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "turnEndEtherealPhase";
  readonly spell: BattleSpellAdmissionSource;
  readonly spellCombiningKey: SpellCombiningKey;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly phaseRoll: TurnEndEtherealPhaseRoll;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "duration" }
  >;
};
export type TurnEndEtherealPhaseSpellInvocation =
  CanonicalAuthoredSpellInvocation<TurnEndEtherealPhaseSpellInvocationShape>;
type ChosenDamageResistanceSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "chosenDamageResistance";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting & {
    readonly requiredTargetDisposition: "willing";
  };
  readonly damageTypeChoices: readonly DamageType[];
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "concentration" }
  > & { readonly durationTicks: ElapsedTimeTicks };
  readonly rangeFeet: MovementFeet;
};
export type ChosenDamageResistanceSpellInvocation =
  CanonicalAuthoredSpellInvocation<ChosenDamageResistanceSpellInvocationShape>;
type SpellEmanationAuraSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "spellEmanationAura";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly originRole: SpellEmanationAuraSpellProcedureExecution["originRole"];
  readonly targeting: {
    readonly kind: "selfOriginEmanation";
    readonly radiusFeet: MovementFeet;
  };
  readonly memberGrants: SpellEmanationAuraSpellProcedureExecution["memberGrants"];
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "concentration" }
  > & { readonly durationTicks: ElapsedTimeTicks };
  readonly rangeFeet: MovementFeet;
};
export type SpellEmanationAuraSpellInvocation =
  CanonicalAuthoredSpellInvocation<SpellEmanationAuraSpellInvocationShape>;
type DirectConditionRemovalSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "directConditionRemoval";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting;
  readonly conditionChoices: typeof DIRECT_CONDITION_REMOVAL_CONDITIONS;
  readonly rangeFeet: MovementFeet;
};
export type DirectConditionRemovalSpellInvocation =
  CanonicalAuthoredSpellInvocation<DirectConditionRemovalSpellInvocationShape>;
type DamageReductionSpellInvocationShape = {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
  readonly procedure: "damageReduction";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting & {
    readonly requiredTargetDisposition: "willing";
  };
  readonly damageTypeChoices: readonly DamageType[];
  readonly amount: {
    readonly dice: 1;
    readonly dieSize: 4;
  };
  readonly expiresAt: BattleActiveEffectExpiration;
  readonly rangeFeet: MovementFeet;
};
export type DamageReductionSpellInvocation =
  CanonicalAuthoredSpellInvocation<DamageReductionSpellInvocationShape>;
type ConditionImmunityAndTurnStartTemporaryHitPointsSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "conditionImmunityAndTurnStartTemporaryHitPoints";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting & {
    readonly requiredTargetDisposition: "willing";
  };
  readonly activeEffects: readonly [
    ConditionImmunityActiveEffectTemplate,
    BattleSpellActiveEffectTemplate<
      Extract<
        BattleActiveEffect,
        { readonly kind: "turnStartTemporaryHitPoints" }
      >
    >,
  ];
  readonly rangeFeet: MovementFeet;
};
export type ConditionImmunityAndTurnStartTemporaryHitPointsSpellInvocation =
  CanonicalAuthoredSpellInvocation<ConditionImmunityAndTurnStartTemporaryHitPointsSpellInvocationShape>;
type SelfTransformationModeSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "selfTransformationMode";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly modeChoices: readonly [
    SelfTransformationModeKind,
    ...SelfTransformationModeKind[],
  ];
  readonly naturalWeaponFacts: SelfTransformationNaturalWeaponFacts;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "concentration" }
  > & { readonly durationTicks: ElapsedTimeTicks };
};
export type SelfTransformationModeSpellInvocation =
  CanonicalAuthoredSpellInvocation<SelfTransformationModeSpellInvocationShape>;
type SaveGatedConditionImmunitySpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "saveGatedConditionImmunity";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly targeting: Extract<
    SpellTargeting,
    { readonly kind: "pointOriginSphere" }
  >;
  readonly targetCreatureTypes: readonly CreatureType[];
  readonly activeEffects: readonly [
    ConditionImmunityActiveEffectTemplate,
    ConditionImmunityActiveEffectTemplate,
  ];
  readonly rangeFeet: MovementFeet;
};
export type SaveGatedConditionImmunitySpellInvocation =
  CanonicalAuthoredSpellInvocation<SaveGatedConditionImmunitySpellInvocationShape>;
type FixedCostMovementReplacementSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "fixedCostMovementReplacement";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: {
    readonly kind: "targetList";
    readonly minTargets: 1;
    readonly maxTargets: number;
    readonly requiredTargetDisposition: "willing";
  };
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      { readonly kind: "fixedCostMovementReplacement" }
    >
  > & {
    readonly movementCostFeet: MovementFeet;
    readonly maxJumpDistanceFeet: MovementFeet;
  };
  readonly rangeFeet: MovementFeet;
};
export type FixedCostMovementReplacementSpellInvocation =
  CanonicalAuthoredSpellInvocation<FixedCostMovementReplacementSpellInvocationShape>;
type GrantedAreaSaveDamageActionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "grantedAreaSaveDamageAction";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: GrantedAreaSaveDamageActionSpellProcedureExecution["actionCost"];
  readonly ability: GrantedAreaSaveDamageActionSpellProcedureExecution["ability"];
  readonly targeting: GrantedAreaSaveDamageActionSpellProcedureExecution["targeting"];
  readonly activeEffect: Omit<
    BattleSpellActiveEffectTemplate<
      Extract<
        BattleActiveEffect,
        { readonly kind: "grantedAreaSaveDamageAction" }
      >
    >,
    "damageType" | "castOn"
  >;
  readonly dc: DcSource;
  readonly coneLengthFeet: GrantedAreaSaveDamageActionSpellProcedureExecution["coneLengthFeet"];
  readonly damageDice: GrantedAreaSaveDamageActionSpellProcedureExecution["damageDice"];
  readonly damageDieSize: GrantedAreaSaveDamageActionSpellProcedureExecution["damageDieSize"];
  readonly damageTypeChoices: GrantedAreaSaveDamageActionSpellProcedureExecution["damageTypeChoices"];
  readonly rangeFeet: MovementFeet;
};
export type GrantedAreaSaveDamageActionSpellInvocation =
  CanonicalAuthoredSpellInvocation<GrantedAreaSaveDamageActionSpellInvocationShape>;
type RepeatableAreaSaveDamageSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "repeatableAreaSaveDamage";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: RepeatableAreaSaveDamageSpellProcedureExecution["actionCost"];
  readonly ability: RepeatableAreaSaveDamageSpellProcedureExecution["ability"];
  readonly activeEffect: RepeatableAreaSaveDamageSpellProcedureExecution["activeEffect"];
  readonly dc: DcSource;
  readonly targeting: RepeatableAreaSaveDamageSpellProcedureExecution["targeting"];
  readonly strikeRadiusFeet: RepeatableAreaSaveDamageSpellProcedureExecution["strikeRadiusFeet"];
  readonly damageType: DamageType;
  readonly damageDice: RepeatableAreaSaveDamageSpellProcedureExecution["damageDice"];
  readonly damageDieSize: RepeatableAreaSaveDamageSpellProcedureExecution["damageDieSize"];
  readonly rangeFeet: MovementFeet;
};
export type RepeatableAreaSaveDamageSpellInvocation =
  CanonicalAuthoredSpellInvocation<RepeatableAreaSaveDamageSpellInvocationShape>;
type CompositeTargetBuffWithAftermathSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "compositeTargetBuffWithAftermath";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: SpellTargetListTargeting & {
    readonly maxTargets: 1;
    readonly requiredTargetDisposition: "willing";
  };
  readonly activeEffects: {
    readonly speedRatio: BattleSpellActiveEffectTemplate<
      BattleSpellSpeedModifierEffect<"ratio">
    >;
    readonly armorClassBonus: BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "spellArmorClassBonus" }>
    >;
    readonly dexteritySavingThrowAdvantage: BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "savingThrowRollMode" }>
    >;
    readonly grantedActionResource: BattleSpellActiveEffectTemplate<
      Extract<
        BattleActiveEffect,
        { readonly kind: "spellGrantedActionResource" }
      >
    >;
    readonly spellEndTargetState: BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "spellEndTargetState" }>
    >;
  };
  readonly rangeFeet: MovementFeet;
};
export type CompositeTargetBuffWithAftermathSpellInvocation =
  CanonicalAuthoredSpellInvocation<CompositeTargetBuffWithAftermathSpellInvocationShape>;
type SelfTeleportSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "selfTeleport";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly maxDistanceFeet: MovementFeet;
};
export type SelfTeleportSpellInvocation =
  CanonicalAuthoredSpellInvocation<SelfTeleportSpellInvocationShape>;
type CreatureSummoningSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "creatureSummoning";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly summoning: SpellCreatureSummoning;
  readonly summoningCast: SummoningCast;
};
export type CreatureSummoningSpellInvocation =
  CanonicalAuthoredSpellInvocation<CreatureSummoningSpellInvocationShape>;
type CreatureReanimationSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "creatureReanimation";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly reanimation: SpellCreatureReanimation;
};
export type CreatureReanimationSpellInvocation =
  CanonicalAuthoredSpellInvocation<CreatureReanimationSpellInvocationShape>;
type AccompaniedTeleportationSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "accompaniedTeleportation";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly teleportation: SpellAccompaniedTeleportation;
};
export type AccompaniedTeleportationSpellInvocation =
  CanonicalAuthoredSpellInvocation<AccompaniedTeleportationSpellInvocationShape>;
type TargetingSaveInterdictionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "targetingSaveInterdiction";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: {
    readonly kind: "targetList";
    readonly minTargets: 1;
    readonly maxTargets: 1;
  };
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "targetingSaveInterdiction" }>
  > & {
    readonly save: {
      readonly ability: "wis";
      readonly dc: DcSource;
    };
  };
  readonly rangeFeet: MovementFeet;
};
export type TargetingSaveInterdictionSpellInvocation =
  CanonicalAuthoredSpellInvocation<TargetingSaveInterdictionSpellInvocationShape>;
type DirectConditionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "directCondition";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly targeting: DirectConditionSpellProcedureExecution["targeting"];
  readonly activeEffect: DirectConditionSpellActiveEffectTemplate;
  readonly rangeFeet: MovementFeet;
};
export type DirectConditionSpellInvocation =
  CanonicalAuthoredSpellInvocation<DirectConditionSpellInvocationShape>;
type WeaponDamageRiderSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "weaponDamageRider";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  /** The rider's facts; the casting's turn is bound when it is cast. */
  readonly activeEffect: Omit<
    BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "spellWeaponDamageRider" }>
    >,
    "castOn"
  >;
};
export type WeaponDamageRiderSpellInvocation =
  CanonicalAuthoredSpellInvocation<WeaponDamageRiderSpellInvocationShape>;
type WeaponAttackDamageEnhancementSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "weaponAttackDamageEnhancement";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly bonus: WeaponAttackDamageEnhancementBonus;
  readonly durationTicks: ElapsedTimeTicks;
};
export type WeaponAttackDamageEnhancementSpellInvocation =
  CanonicalAuthoredSpellInvocation<WeaponAttackDamageEnhancementSpellInvocationShape>;
type AfterHitDamageSpellInvocationShape = PreparedLeveledSpellSource & {
  readonly procedure: "afterHitDamage";
  /** The hit this spell is cast after: its event and the attacks it fires for. */
  readonly trigger: AttackOutcomeTrigger;
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly conditionalBonusDamage: {
    readonly targetCreatureTypes: readonly CreatureType[];
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
};
export type AfterHitDamageSpellInvocation =
  CanonicalAuthoredSpellInvocation<AfterHitDamageSpellInvocationShape>;
type AfterHitSaveGatedConditionSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "afterHitSaveGatedCondition";
  /** The hit this spell is cast after: its event and the attacks it fires for. */
  readonly trigger: AttackOutcomeTrigger;
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly targeting: Extract<
    SpellTargeting,
    { readonly kind: "singleCombatant" }
  >;
  readonly effect: SpellFailedSaveConditionEffect;
};
export type AfterHitSaveGatedConditionSpellInvocation =
  CanonicalAuthoredSpellInvocation<AfterHitSaveGatedConditionSpellInvocationShape>;
type AfterHitTimedDamageAndSaveSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "afterHitTimedDamageAndSave";
  /** The hit this spell is cast after: its event and the attacks it fires for. */
  readonly trigger: AttackOutcomeTrigger;
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly immediateDamage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  /** The effect's facts; the casting's turn is bound when it is cast. */
  readonly activeEffect: Omit<
    BattleSpellActiveEffectTemplate<
      Extract<
        BattleActiveEffect,
        { readonly kind: "spellTurnStartDamageAndSave" }
      >
    >,
    "castOn"
  >;
};
export type AfterHitTimedDamageAndSaveSpellInvocation =
  CanonicalAuthoredSpellInvocation<AfterHitTimedDamageAndSaveSpellInvocationShape>;
type AfterHitDamageAndIlluminationSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "afterHitDamageAndIllumination";
  /** The hit this spell is cast after: its event and the attacks it fires for. */
  readonly trigger: AttackOutcomeTrigger;
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly illumination: BrightRadiusIlluminationEmissionFacts;
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      { readonly kind: "afterHitDamageAndIllumination" }
    >
  >;
};
export type AfterHitDamageAndIlluminationSpellInvocation =
  CanonicalAuthoredSpellInvocation<AfterHitDamageAndIlluminationSpellInvocationShape>;
type MarkedDamageRiderSpellInvocationShape =
  | (PreparedLeveledSpellSource & {
      readonly procedure: "markedDamageRider";
      readonly action: "cast";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "bonusAction";
      readonly targeting: { readonly kind: "singleCombatant" };
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly abilityCheckBehavior: MarkedDamageRiderCastAbilityCheckBehavior;
      readonly retargetTiming: MarkedDamageRiderRetargetTiming;
      readonly rangeFeet: MovementFeet;
      readonly expiresAt: BattleActiveEffectExpiration;
      readonly isCurse?: true;
    })
  | {
      readonly access: SpellEffectSpellAccess;
      readonly resource: NoSpellInvocationResource;
      readonly procedure: "markedDamageRider";
      readonly action: "transfer";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "bonusAction";
      readonly targeting: { readonly kind: "singleCombatant" };
      readonly rangeFeet: MovementFeet;
      readonly activeEffect: Extract<
        BattleActiveEffect,
        { readonly kind: "spellMarkedDamageRider" }
      >;
    };
export type MarkedDamageRiderSpellInvocation =
  CanonicalAuthoredSpellInvocation<MarkedDamageRiderSpellInvocationShape>;
type HeldLightSpellInvocationShape = {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
  readonly procedure: "heldLight";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly light: {
    readonly brightRadiusFeet: MovementFeet;
    readonly dimAdditionalFeet: MovementFeet;
  };
  readonly hurl: HeldLightHurlMechanicalFacts;
  readonly expiresAt: BattleActiveEffectExpiration;
};
export type HeldLightSpellInvocation =
  CanonicalAuthoredSpellInvocation<HeldLightSpellInvocationShape>;
type ObjectLightSpellCantripSource = {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
  readonly targeting: {
    readonly kind: "singleObject";
    readonly object: {
      readonly kind: "lightCantripObject";
      readonly maxSize: Size;
    };
  };
};
type ObjectLightSpellSlotSource = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly targeting: {
    readonly kind: "singleObject";
    readonly object: {
      readonly kind: "touchedObject";
    };
  };
};
type ObjectLightSpellSource =
  | ObjectLightSpellCantripSource
  | ObjectLightSpellSlotSource;
type ObjectLightSpellInvocationBase = {
  readonly procedure: "objectLight";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly light: Extract<
    BattleLightEmission,
    { readonly kind: "brightAndDim" }
  >;
  readonly expiresAt: BattleActiveEffectExpiration;
};
type ObjectLightSpellInvocationShape = ObjectLightSpellInvocationBase &
  ObjectLightSpellSource;
export type ObjectLightSpellInvocation =
  CanonicalAuthoredSpellInvocation<ObjectLightSpellInvocationShape>;
type OngoingSpellEndSpellInvocationShape = {
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
  readonly procedure: "ongoingSpellEnd";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly rangeFeet: MovementFeet;
  readonly abilityCheckDcBase: DifficultyClass;
};
export type OngoingSpellEndSpellInvocation =
  CanonicalAuthoredSpellInvocation<OngoingSpellEndSpellInvocationShape>;
type HeldLightHurlSpellInvocationShape = HeldLightHurlMechanicalFacts & {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
  readonly procedure: "heldLightHurl";
  readonly sourceEffectRef: BattleEffectExecutionRef;
  readonly sourceHeldLightProcedureRef: BattleProcedureExecutionRef;
  readonly spell: BattleSpellAdmissionSource;
};
export type HeldLightHurlSpellInvocation =
  CanonicalAuthoredSpellInvocation<HeldLightHurlSpellInvocationShape>;
type MovableLightManifestationSpellInvocationShape =
  | {
      readonly access: CantripSpellAccess;
      readonly resource: CantripSpellInvocationResource;
      readonly procedure: "movableLightManifestation";
      readonly operation: "create";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "magicAction";
      readonly form: "separateLights";
      readonly dimRadiusFeet: MovementFeet;
      readonly rangeFeet: MovementFeet;
      readonly maxMoveFeet: MovementFeet;
      readonly spacingFeet: MovementFeet;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & { readonly durationTicks: ElapsedTimeTicks };
    }
  | {
      readonly access: CantripSpellAccess;
      readonly resource: CantripSpellInvocationResource;
      readonly procedure: "movableLightManifestation";
      readonly operation: "create";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "magicAction";
      readonly form: "combinedMediumForm";
      readonly dimRadiusFeet: MovementFeet;
      readonly rangeFeet: MovementFeet;
      readonly maxMoveFeet: MovementFeet;
      readonly spacingFeet: MovementFeet;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & { readonly durationTicks: ElapsedTimeTicks };
    }
  | {
      readonly access: CantripSpellAccess | SpellEffectSpellAccess;
      readonly resource:
        | CantripSpellInvocationResource
        | NoSpellInvocationResource;
      readonly procedure: "movableLightManifestation";
      readonly operation: "reposition";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "bonusAction";
      readonly activeEffectRef: BattleEffectExecutionRef;
      readonly sourceManifestationProcedureRef: BattleProcedureExecutionRef;
      readonly maxMoveFeet: MovementFeet;
      readonly rangeFeet: MovementFeet;
      readonly spacingFeet: MovementFeet;
    };
export type MovableLightManifestationSpellInvocation =
  CanonicalAuthoredSpellInvocation<MovableLightManifestationSpellInvocationShape>;
type SpellCreatedHeldObjectSpellInvocationShape =
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "spellCreatedHeldObject";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "bonusAction";
      readonly activeEffect: BattleSpellActiveEffectTemplate<SpellCreatedHeldObjectActiveEffect> & {
        readonly objectState: { readonly kind: "held" };
      };
    }
  | {
      readonly access: SpellEffectSpellAccess;
      readonly resource: NoSpellInvocationResource;
      readonly procedure: "spellCreatedHeldObjectAttack";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "singleCombatant" }
      >;
      readonly damage: SpellCreatedHeldObjectActiveEffect["attack"]["damage"];
      readonly rangeFeet: MovementFeet;
      readonly attackKind: SpellCreatedHeldObjectActiveEffect["attack"]["attackKind"];
      readonly attackBonus: SpellCreatedHeldObjectActiveEffect["attack"]["attackBonus"];
      readonly sourceEffectRef: BattleEffectExecutionRef;
      readonly sourceHeldObjectProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly access: SpellEffectSpellAccess;
      readonly resource: NoSpellInvocationResource;
      readonly procedure: "spellCreatedHeldObjectReEvoke";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "bonusAction";
      readonly sourceEffectRef: BattleEffectExecutionRef;
      readonly sourceHeldObjectProcedureRef: BattleProcedureExecutionRef;
    };
export type SpellCreatedHeldObjectSpellInvocation =
  CanonicalAuthoredSpellInvocation<SpellCreatedHeldObjectSpellInvocationShape>;
type ObjectContactDamageSpellInvocationShape =
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "objectContactDamage";
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: "magicAction";
      readonly targeting: { readonly kind: "singleManufacturedMetalObject" };
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly rangeFeet: MovementFeet;
      readonly durationTicks: ElapsedTimeTicks;
    }
  | {
      readonly access: SpellEffectSpellAccess;
      readonly resource: NoSpellInvocationResource;
      readonly procedure: "objectContactDamageRepeat";
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: "bonusAction";
      readonly activeEffect: SpellObjectContactDamageActiveEffect;
    };
export type ObjectContactDamageSpellInvocation =
  CanonicalAuthoredSpellInvocation<ObjectContactDamageSpellInvocationShape>;
export type RepeatSpatialMeleeSpellAttackProxyInvocation = {
  readonly access: SpellEffectSpellAccess;
  readonly resource: NoSpellInvocationResource;
  readonly procedure: "spatialMeleeSpellAttackProxy";
  readonly operation: "repositionAndAttack";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly activeEffect: Extract<
    BattleActiveEffect,
    { readonly kind: "spatialMeleeSpellAttackProxy" }
  >;
  readonly repeatTargeting: SpatialMeleeSpellAttackProxyRepeatTargeting;
  readonly targeting: Extract<
    SpellTargeting,
    { readonly kind: "singleCombatant" }
  >;
  readonly damage: Extract<
    CreateSpatialMeleeSpellAttackProxySpellProcedureExecution,
    { readonly operation: "createAndAttack" }
  >["damage"];
  readonly attackKind: Extract<SpellAttackKind, "melee_spell_attack">;
  readonly attackBonus: AttackBonus;
  readonly forceReachFeet: MovementFeet;
  readonly repeatMoveMaxFeet: MovementFeet;
};
export type SpellAttackSequenceTargeting =
  | CantripSpellAttackSequenceTargeting
  | PreparedSpellAttackSequenceTargeting;
type SpellHostedWeaponAttackInvocationShape = {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
  readonly procedure: "spellHostedWeaponAttack";
  readonly spell: BattleSpellExecutionSource;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly componentWeapon: {
    readonly objectId: BattleObjectId;
    readonly attack: BoundCharacterWeaponAttackActionOption;
  };
  readonly spellcastingAbilityModifier: AbilityModifier;
  readonly attackBonus: AttackBonus;
  readonly damageTypeChoices: readonly DamageType[];
  readonly bonusDamage: SpellHostedWeaponAttackBonusDamageApplicability;
};
export type SpellHostedWeaponAttackInvocation =
  CanonicalAuthoredSpellInvocation<SpellHostedWeaponAttackInvocationShape>;
type WeaponAttackOverrideSpellInvocationShape = {
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
  readonly procedure: "weaponAttackOverride";
  readonly spell: BattleSpellAdmissionSource;
  readonly actionCost: import("./procedure-facts/weapon-attack-override.ts").WeaponAttackOverrideProcedureFacts["actionCost"];
  readonly attachedWeaponSlot: HeldWeaponLoadoutSlot;
  readonly attachedWeapon: {
    readonly attack: BoundCharacterWeaponAttackActionOption;
  };
  readonly activeEffect: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "spellWeaponAttackOverride" }>
  >;
};
export type WeaponAttackOverrideSpellInvocation =
  CanonicalAuthoredSpellInvocation<WeaponAttackOverrideSpellInvocationShape>;
type PersistentArmorSpellInvocationShape =
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentArmorEffect";
      readonly spell: BattleSpellAdmissionSource;
      readonly rangeFeet: MovementFeet;
      readonly activeEffect: BattleSpellActiveEffectTemplate<PersistentArmorSpellActiveEffect>;
    }
  | {
      readonly access: ArmorOfShadowsSpellAccess;
      readonly resource: NoSpellInvocationResource;
      readonly procedure: "persistentArmorEffect";
      readonly spell: BattleSpellAdmissionSource;
      readonly rangeFeet: MovementFeet;
      readonly activeEffect: BattleSpellActiveEffectTemplate<PersistentArmorSpellActiveEffect>;
    };
export type PersistentArmorSpellInvocation =
  CanonicalAuthoredSpellInvocation<PersistentArmorSpellInvocationShape>;

export type ResolvedSpellAttackDamagePayload = Extract<
  SpellAttackDamagePayload,
  {
    readonly kind: "fixedSpellAttackDamage" | "selectedSpellAttackDamage";
  }
>;

export function spellAttackDamagePayloadIsResolved(
  damage: SpellAttackDamagePayload,
): damage is ResolvedSpellAttackDamagePayload {
  return (
    damage.kind === "fixedSpellAttackDamage" ||
    damage.kind === "selectedSpellAttackDamage"
  );
}

// SupportedAttackActionOption is a currently executable option for spending an
// immediate attack made as part of the Attack action. It is narrower than all
type SupportedSpellInvocationShape =
  | HeldLightSpellInvocation
  | ObjectLightSpellInvocation
  | OngoingSpellEndSpellInvocation
  | HeldLightHurlSpellInvocation
  | MovableLightManifestationSpellInvocation
  | SpellCreatedHeldObjectSpellInvocation
  | ObjectContactDamageSpellInvocation
  | RepeatSpatialMeleeSpellAttackProxyInvocation
  | SpellHostedWeaponAttackInvocation
  | WeaponAttackOverrideSpellInvocation
  | ChosenDamageResistanceSpellInvocation
  | MeleeHitRetaliatoryDamageSpellInvocation
  | TurnEndEtherealPhaseSpellInvocation
  | SpellEmanationAuraSpellInvocation
  | DamageReductionSpellInvocation
  | LinkedDefenseResistanceDamageShareSpellInvocation
  | TemporaryAbilityCheckRollModeSpellInvocation
  | SeeInvisibleObserverSightSpellInvocation
  | GrantedAreaSaveDamageActionSpellInvocation
  | RepeatableAreaSaveDamageSpellInvocation
  | CompositeTargetBuffWithAftermathSpellInvocation
  | SpawnedCompanionLifecycleSpellInvocation
  | {
      readonly access: CantripSpellAccess;
      readonly resource: CantripSpellInvocationResource;
      readonly procedure: "makeStable";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "magicAction";
      readonly rangeFeet: MovementFeet;
    }
  | ReviveDeadCreatureSpellInvocation
  | CurseRemovalSpellInvocation
  | FixedCostMovementReplacementSpellInvocation
  | SelfTeleportSpellInvocation
  | CreatureSummoningSpellInvocation
  | CreatureReanimationSpellInvocation
  | AccompaniedTeleportationSpellInvocation
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "repeatedDamageAllocation";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: {
        readonly kind: "repeatedEffectTargetAllocation";
        readonly repeatedEffectCount: number;
      };
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly rangeFeet: MovementFeet;
    }
  | (DamageSpellSource & {
      readonly procedure: "spellAttackDamage";
      readonly spell: BattleSpellAdmissionSource;
      readonly targeting: SpellAttackDamageTargeting;
      readonly damage: SpellAttackDamagePayload;
      readonly rangeFeet: MovementFeet;
      readonly attackKind: SpellAttackKind;
      readonly attackBonus: AttackBonus;
      readonly missDamage: SpellAttackMissDamage;
      readonly laterDamage: SpellTurnEndDamage | null;
      readonly postDamageRiders: readonly SpellPostDamageRider[];
      readonly objectHitEffect: SpellObjectHitEffect;
      readonly repeatSiphonDurationTicks?: ElapsedTimeTicks;
      readonly hitPush?: CantripHitPush;
    })
  | (CantripDamageSpellSource & {
      readonly procedure: "spellAttackSequence";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: CantripSpellAttackSequenceTargeting;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly rangeFeet: MovementFeet;
      readonly attackKind: Extract<SpellAttackKind, "ranged_spell_attack">;
      readonly attackBonus: AttackBonus;
      readonly hitPush?: CantripHitPush;
    })
  | (PreparedDamageSpellSource & {
      readonly procedure: "spellAttackSequence";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: PreparedSpellAttackSequenceTargeting;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly rangeFeet: MovementFeet;
      readonly attackKind: Extract<SpellAttackKind, "ranged_spell_attack">;
      readonly attackBonus: AttackBonus;
    })
  | (PreparedDamageSpellSource & {
      readonly procedure: "chainedSpellAttackDamage";
      readonly spell: BattleSpellAdmissionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "singleCombatant" }
      >;
      readonly damage: {
        readonly expr: DiceExpr;
      };
      readonly damageTypeChoices: readonly DamageType[];
      readonly rangeFeet: MovementFeet;
      readonly leapRangeFeet: MovementFeet;
      readonly attackKind: SpellAttackKind;
      readonly attackBonus: AttackBonus;
    })
  | (DamageSpellSource & {
      readonly procedure: "saveGatedDamage";
      readonly spell: BattleSpellAdmissionSource;
      readonly castingTime: SaveGatedDamageCastingTime;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly targeting: SaveGatedDamageSpellTargeting;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly additionalDamageComponents: readonly {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      }[];
      readonly successDamage: "none" | "half";
      readonly rangeFeet: MovementFeet;
      readonly failedSavePostDamageRiders: readonly SpellFailedSavePostDamageRider[];
      readonly failedSaveConditionEffects: readonly SpellFailedSaveConditionEffect[];
      readonly failedSaveAbilityChoices: readonly Ability[] | null;
      readonly saveRollModeRule: SpellSavingThrowRollModeRule | null;
      /** Whether the save takes the target's cover. */
      readonly saveCoverBenefit: SaveCoverBenefit;
      readonly postSaveAreaEffect?: SpellPostSaveAreaEffect;
    })
  | (PreparedDamageSpellSource & {
      readonly procedure: "attackBurstSaveDamage";
      readonly spell: BattleSpellAdmissionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "singleCombatant" }
      >;
      readonly attackKind: SpellAttackKind;
      readonly attackBonus: AttackBonus;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly burst: {
        readonly ability: Ability;
        readonly dc: DcSource;
        readonly targeting: Extract<
          SpellTargeting,
          { readonly kind: "primaryTargetOriginEmanation" }
        >;
        readonly damage: {
          readonly expr: DiceExpr;
          readonly damageType: DamageType;
        };
        readonly successDamage: "none";
      };
      readonly rangeFeet: MovementFeet;
    })
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "saveGatedCondition";
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly targeting: SaveGatedConditionSpellTargeting;
      readonly targetCreatureTypes: readonly CreatureType[] | null;
      readonly effect: SaveGatedConditionSpellEffect;
      readonly saveRollModeRule: SpellSavingThrowRollModeRule | null;
      readonly addressee?: SpellAddresseeRequirement;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "saveGatedAttackRollAdvantage";
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly targeting: SpellTargeting;
      readonly effect: SpellFailedSaveAttackRollEffect;
      readonly illumination: DimIlluminationEmissionFacts;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "abilityD20TestRollModeSaveGate";
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: "magicAction";
      readonly ability: Extract<Ability, "con">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "targetList" }
      >;
      readonly rangeFeet: MovementFeet;
      readonly successEffect: BattleSpellActiveEffectTemplate<
        Extract<
          Extract<BattleActiveEffect, BattleSpellEffectBase>,
          { readonly kind: "nextAttackRollBySelf" }
        >
      >;
      readonly failedSaveEffect: BattleSpellActiveEffectTemplate<
        Extract<
          BattleActiveEffect,
          { readonly kind: "abilityD20TestRollModeEndTurnSave" }
        >
      >;
      readonly failedSaveDamagePenaltyEffect: BattleSpellActiveEffectTemplate<
        Extract<
          BattleActiveEffect,
          { readonly kind: "sourceDamageRollPenalty" }
        >
      >;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "stagedSaveCondition";
      readonly durationTicks: ElapsedTimeTicks;
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: StagedSaveConditionSpellProcedureExecution["ability"];
      readonly dc: DcSource;
      readonly targeting: StagedSaveConditionSpellProcedureExecution["targeting"];
      readonly rangeFeet: MovementFeet;
      readonly automaticSuccessPredicates: StagedSaveConditionSpellProcedureExecution["automaticSuccessPredicates"];
      readonly escapeAction: StagedSaveConditionSpellProcedureExecution["escapeAction"];
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "saveGatedConditionWithRepeat";
      readonly rangeFeet: MovementFeet;
      readonly durationTicks: ElapsedTimeTicks;
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: SaveGatedConditionWithRepeatSpellProcedureExecution["actionCost"];
      readonly ability: SaveGatedConditionWithRepeatSpellProcedureExecution["ability"];
      readonly dc: DcSource;
      readonly targeting: SaveGatedConditionWithRepeatSpellProcedureExecution["targeting"];
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "saveGatedAreaControl";
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: "magicAction";
      readonly ability: Extract<Ability, "wis">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginCube" }
      >;
      readonly rangeFeet: MovementFeet;
      readonly durationTicks: ElapsedTimeTicks;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "saveGatedRolledTurnBehavior";
      readonly turnBehavior: RolledTurnBehaviorTable;
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: "magicAction";
      readonly ability: Extract<Ability, "wis">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly rangeFeet: MovementFeet;
      readonly durationTicks: ElapsedTimeTicks;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "saveGatedTurnConstraintBundle";
      readonly constraints: SaveGatedTurnConstraintFacts;
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: "magicAction";
      readonly ability: Extract<Ability, "wis">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginCube" }
      >;
      readonly maxTargets: 6;
      readonly rangeFeet: MovementFeet;
      readonly durationTicks: ElapsedTimeTicks;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveCondition";
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginGroundSquare" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveConditionEscape";
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginCube" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
    }
  | ({
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveComposite";
      readonly spell: BattleSpellAdmissionSource;
      readonly dc: DcSource;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
    } & PersistentAreaSaveCompositeHazard)
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "stationary" };
      readonly hazard: { readonly kind: "damageHalvedOnSave" };
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "con">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "piercing">;
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "stationary" };
      readonly hazard: { readonly kind: "damageAndRestrained" };
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "str">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginGroundSquare" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "bludgeoning">;
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "stationary" };
      readonly hazard: { readonly kind: "damageWithoutSaveAfterAppearance" };
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginWall" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "fire">;
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "stationary" };
      readonly hazard: { readonly kind: "deflectingWindAfterAppearance" };
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "str">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginDeflectingWall" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "bludgeoning">;
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "sourceTurnTranslation";
        readonly distanceFeet: MovementFeet;
        readonly direction: "awayFromSource";
        readonly movedAreaOperation: "saveDamage";
        readonly environmentalEnd: "strongWind";
      };
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "con">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "poison">;
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: OriginAttachedPersistentAreaLifecycle;
      readonly casterBonusAction: OriginAttachedPersistentAreaCasterBonusAction;
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "wis">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "selfOriginEmanation" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: OriginAttachedPersistentAreaDamage;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: SpatialManifestationPersistentAreaLifecycle;
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "unoccupiedSpaceOriginEmanation" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: SpatialManifestationPersistentAreaDamage;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: CasterMoveRepositionPersistentAreaLifecycle;
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "unoccupiedSpaceOriginEmanation" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: CasterMoveRepositionPersistentAreaDamage;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: SourceTurnStrikePersistentAreaLifecycle;
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "unoccupiedSpaceOriginEmanation" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: SourceTurnStrikePersistentAreaDamage;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "directionalPersistentArea";
      readonly spell: BattleSpellExecutionSource;
      readonly ability: Extract<Ability, "str">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "selfOriginLine" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly pushDistanceFeet: MovementFeet;
      readonly movementCost: {
        readonly multiplier: 2;
        readonly appliesTo: "towardSource";
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaTrait";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "magicalDarknessPointOrigin";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly dispelledSpellCreatedLightMaxSpellLevel: BattleSpellEffectLevel;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "creatureTypeWardedArea";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "creatureTypeWardedCylinder" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly magicalCrossingSave: RollModifierSpellSaveGate;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "sunlightEmission";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOrObjectOriginSphere" }
      >;
      readonly dimAdditionalFeet: MovementFeet;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly dispelledSpellCreatedDarknessMaxSpellLevel: BattleSpellEffectLevel;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "soundlessArea";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
    }
  | IllusoryImageSpellInvocationShape
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "movementCostArea";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly feetPerFoot: PositiveIntegerType;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "magicSuppressionEmanation";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "selfOriginEmanation" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly exceptSources: readonly ["artifact", "deity"];
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "bonusAction";
        readonly movedAreaOperation: "saveDamage";
        readonly collisionDisposition: "stopAndAffectAdjacent";
      };
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphereDiameter" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly ramMaxMoveFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "fire">;
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "spatialMeleeSpellAttackProxy";
      readonly operation: "createAndAttack";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "bonusAction";
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "singleCombatant" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly forceReachFeet: MovementFeet;
      readonly repeatMoveMaxFeet: MovementFeet;
      readonly damage: {
        readonly kind: "fixedSpellAttackDamage";
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "force">;
      };
      readonly attackKind: Extract<SpellAttackKind, "melee_spell_attack">;
      readonly attackBonus: AttackBonus;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "areaMovementDistanceDamage";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginSphere" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "piercing">;
      };
      readonly damagePerFeet: MovementFeet;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "magicAction";
        readonly movedAreaOperation: "saveDamage";
        readonly collisionDisposition: "ignoreObstacles";
      };
      readonly spell: BattleSpellAdmissionSource;
      readonly ability: Extract<Ability, "con">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "pointOriginCylinder" }
      >;
      readonly durationTicks: ElapsedTimeTicks;
      readonly rangeFeet: MovementFeet;
      readonly repositionMaxMoveFeet: MovementFeet;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "radiant">;
      };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "compelledNextTurnBehavior";
      readonly spell: BattleSpellExecutionSource;
      readonly actionCost: "magicAction";
      readonly ability: Extract<Ability, "wis">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "targetList" }
      >;
      readonly visibility: "caster_can_see";
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "scalarBuff";
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: HealingSpellActionCost;
      readonly targeting: ScalarBuffSpellTargeting;
      readonly effect: ScalarBuffSpellEffect;
      readonly rangeFeet: MovementFeet;
    }
  | RollModifierSpellInvocation
  | CreatureTypeProtectionSpellInvocation
  | CreatureSizeChangeSpellInvocation
  | ControlledVerticalSuspensionSpellInvocation
  | EnclosingBarrierSpellInvocation
  | PerceptionGatedAttackRollDefenseSpellInvocation
  | DuplicateHitInterceptionSpellInvocation
  | ConditionRemovalProtectionSpellInvocation
  | SpellDamageZeroHitPointProtectionInvocation
  | UnhinderedMovementSpellInvocation
  | SaveGatedCurseSpellInvocation
  | SaveGatedPhantasmSpellInvocation
  | SaveGatedShapeShiftSpellInvocation
  | SavingThrowAdvantageAndMaximizedHealingSpellInvocation
  | MistCloudFormSpellInvocation
  | DirectConditionRemovalSpellInvocation
  | ConditionImmunityAndTurnStartTemporaryHitPointsSpellInvocation
  | SelfTransformationModeSpellInvocation
  | SaveGatedConditionImmunitySpellInvocation
  | WeaponDamageRiderSpellInvocation
  | WeaponAttackDamageEnhancementSpellInvocation
  | AfterHitDamageSpellInvocation
  | AfterHitSaveGatedConditionSpellInvocation
  | AfterHitTimedDamageAndSaveSpellInvocation
  | AfterHitDamageAndIlluminationSpellInvocation
  | MarkedDamageRiderSpellInvocation
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "grantedAlternateActionCost";
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: "bonusAction";
      readonly activeEffect: BattleSpellActiveEffectTemplate<
        Extract<
          BattleActiveEffect,
          { readonly kind: "spellBonusActionStandardAction" }
        >
      > & { readonly action: "dash" };
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "fallingCreatureMitigationReaction";
      readonly spell: BattleSpellExecutionSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "targetList" }
      >;
      readonly activeEffect: BattleSpellActiveEffectTemplate<
        Extract<
          BattleActiveEffect,
          { readonly kind: "fallingCreatureMitigationReaction" }
        >
      >;
      readonly rangeFeet: MovementFeet;
    }
  | TargetingSaveInterdictionSpellInvocation
  | DirectConditionSpellInvocation
  | PersistentArmorSpellInvocation
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "triggeredArmorDefense";
      readonly spell: BattleSpellExecutionSource;
      readonly armorClassBonus: number;
      readonly negatesRepeatedDamageAllocation: true;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "spellCastInterruptionReaction";
      readonly spell: BattleSpellExecutionSource;
      readonly triggerComponents: readonly SpellComponent[];
      readonly triggerRequiresVisibleCaster: boolean;
      readonly ability: Extract<Ability, "con">;
      readonly dc: DcSource;
      readonly targeting: Extract<
        SpellTargeting,
        { readonly kind: "singleCombatant" }
      >;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "directHitPointRestoration";
      readonly spell: BattleSpellAdmissionSource;
      readonly actionCost: HealingSpellActionCost;
      readonly targeting: HealingSpellTargeting;
      readonly healing: {
        readonly expr: DiceExpr;
      };
      readonly rangeFeet: MovementFeet;
    };

type SupportedSpellInvocationSource =
  CanonicalAuthoredSpellInvocation<SupportedSpellInvocationShape>;

type SupportedSpellProcedure = SupportedSpellInvocationSource["procedure"];

/**
 * The executable spell catalog, distributed by procedure so every member has
 * exactly one discriminant. Source aliases may group procedures that own the
 * same fields, but reducer dispatch must remain exhaustive per procedure.
 */
export type SupportedSpellInvocation = {
  readonly [Procedure in SupportedSpellProcedure]: SupportedSpellInvocationSource extends infer Invocation
    ? Invocation extends {
        readonly procedure: SupportedSpellProcedure;
        readonly spell: infer Spell extends
          | BattleSpellAdmissionSource
          | BattleSpellExecutionSource;
      }
      ? Procedure extends Invocation["procedure"]
        ? Omit<Invocation, "spell" | "procedure"> & {
            readonly procedure: Procedure;
            readonly spell: Pick<
              Spell,
              | "id"
              | "name"
              | "spellCombiningKey"
              | "spellDefinitionRuleFacts"
              | "castingSource"
              | "spellAccessFreeCastResourcePoolRefs"
            >;
          }
        : never
      : never
    : never;
}[SupportedSpellProcedure];

/** A selected execution invocation paired with its stable procedure reference. */
export type SelectableSpellProcedureExecution =
  SpellProcedureExecution<SupportedSpellInvocation> extends infer Execution
    ? Execution extends SpellRuleExecutionFactsOwner
      ? Execution
      : never
    : never;
export type BattleSelectedSpellInvocation =
  SelectableSpellProcedureExecution & {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
  };

/** A reducer-safe procedure containing typed mechanics and no authored spell. */
export type BattleExecutableSpellInvocation<
  I extends SpellProcedureInput = never,
> = ([I] extends [never]
  ? RuntimeSpellProcedureExecution
  : SpellExecutableExecutionOf<I>) & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};

/** An executable cast of an Emanation that moves with its caster. */
export type BattleOriginAttachedPersistentAreaSaveDamageInvocation = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "originAttached" };
  }
>;

/** An executable cast of a manifestation that stays where it appears. */
export type BattleSpatialManifestationPersistentAreaSaveDamageInvocation =
  Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "spatialManifestation" };
    }
  >;

/** An executable cast of something that strikes at the start of its caster's turns. */
export type BattleSourceTurnStrikePersistentAreaSaveDamageInvocation = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "sourceTurnStrike" };
  }
>;

/** An executable cast of a pack its caster moves along with their own movement. */
export type BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation =
  Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "casterMoveReposition" };
    }
  >;

type AnySupportedDamageSpellInvocation = Exclude<
  SupportedSpellInvocation,
  {
    readonly procedure:
      | "persistentArmorEffect"
      | "directHitPointRestoration"
      | "makeStable"
      | "reviveDeadCreature"
      | "curseRemoval"
      | "damageReduction"
      | "linkedDefenseResistanceDamageShare"
      | "spawnedCompanionLifecycle"
      | "temporaryAbilityCheckRollMode"
      | "spellHostedWeaponAttack"
      | "weaponAttackOverride"
      | "rollModifier"
      | "creatureTypeProtection"
      | "creatureSizeIncrease"
      | "creatureSizeDecrease"
      | "controlledVerticalSuspension"
      | "enclosingBarrier"
      | "perceptionGatedAttackRollDefense"
      | "seeInvisibleObserverSight"
      | "duplicateHitInterception"
      | "conditionRemovalProtection"
      | "spellDamageZeroHitPointProtection"
      | "unhinderedMovement"
      | "mistCloudForm"
      | "savingThrowAdvantageAndMaximizedHealing"
      | "chosenDamageResistance"
      | "meleeHitRetaliatoryDamage"
      | "turnEndEtherealPhase"
      | "spellEmanationAura"
      | "conditionImmunityAndTurnStartTemporaryHitPoints"
      | "selfTransformationMode"
      | "scalarBuff"
      | "weaponDamageRider"
      | "weaponAttackDamageEnhancement"
      | "afterHitDamage"
      | "afterHitSaveGatedCondition"
      | "afterHitTimedDamageAndSave"
      | "afterHitDamageAndIllumination"
      | "markedDamageRider"
      | "grantedAlternateActionCost"
      | "fixedCostMovementReplacement"
      | "grantedAreaSaveDamageAction"
      | "repeatableAreaSaveDamage"
      | "compositeTargetBuffWithAftermath"
      | "selfTeleport"
      | "creatureSummoning"
      | "creatureReanimation"
      | "accompaniedTeleportation"
      | "targetingSaveInterdiction"
      | "directCondition"
      | "directConditionRemoval"
      | "fallingCreatureMitigationReaction"
      | "heldLight"
      | "objectLight"
      | "ongoingSpellEnd"
      | "spellCreatedHeldObject"
      | "spellCreatedHeldObjectReEvoke"
      | "movableLightManifestation"
      | "triggeredArmorDefense"
      | "spellCastInterruptionReaction"
      | "saveGatedCondition"
      | "saveGatedConditionImmunity"
      | "saveGatedAttackRollAdvantage"
      | "abilityD20TestRollModeSaveGate"
      | "stagedSaveCondition"
      | "saveGatedConditionWithRepeat"
      | "saveGatedAreaControl"
      | "saveGatedTurnConstraintBundle"
      | "saveGatedRolledTurnBehavior"
      | "compelledNextTurnBehavior"
      | "saveGatedCurse"
      | "saveGatedPhantasm"
      | "saveGatedShapeShift"
      | "persistentAreaSaveCondition"
      | "persistentAreaSaveConditionEscape"
      | "persistentAreaSaveComposite"
      | "persistentAreaSaveDamage"
      | "directionalPersistentArea"
      | "persistentAreaTrait"
      | "magicalDarknessPointOrigin"
      | "creatureTypeWardedArea"
      | "sunlightEmission"
      | "soundlessArea"
      | "movementCostArea"
      | "illusoryImage"
      | "magicSuppressionEmanation"
      | "areaMovementDistanceDamage"
      | "chainedSpellAttackDamage";
  }
>;
export type SupportedDamageSpellInvocation =
  | Exclude<
      AnySupportedDamageSpellInvocation,
      { readonly procedure: "spellAttackDamage" }
    >
  | (Extract<
      AnySupportedDamageSpellInvocation,
      { readonly procedure: "spellAttackDamage" }
    > & {
      readonly damage: ResolvedSpellAttackDamagePayload;
    });
export type ReadiedSpellInvocation =
  | Exclude<
      SupportedDamageSpellInvocation,
      {
        readonly procedure:
          | "heldLightHurl"
          | "objectContactDamage"
          | "objectContactDamageRepeat"
          | "spatialMeleeSpellAttackProxy"
          | "spellCreatedHeldObjectAttack";
      }
    >
  | Extract<
      SupportedSpellInvocation,
      { readonly procedure: "chainedSpellAttackDamage" }
    >;

type WeaponDamageDiceRollChoiceSelection = "first" | "second";
type WeaponDamageDiceRollCandidate = RolledDiceGroup & {
  readonly results: ReadonlyNonEmptyArray<DieRollResult>;
};
export type WeaponDamageDiceRollChoiceFill = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly selection: WeaponDamageDiceRollChoiceSelection;
  readonly candidates: readonly [
    WeaponDamageDiceRollCandidate,
    WeaponDamageDiceRollCandidate,
  ];
};
export type WeaponDamageDiceRollChoiceUsage = {
  readonly attackerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
};
export type RecklessAttackWhileRagingUsage = {
  readonly attackerId: CombatantId;
  readonly recklessAttackSourceKey: OngoingFeatureSourceKey;
  readonly rageSourceKey: OngoingFeatureSourceKey;
};
type AttackRollMissToHitReplacementUsage = {
  readonly procedureRef: BattleProcedureExecutionRef;
};
export type PendingAttackRollMissToHitReplacementContext = {
  readonly subject: BattleSubject;
  readonly targetId: CombatantId;
  readonly attackRoll: BattleAttackRollResult;
};
/**
 * One D20 Test roll within a subject: the creature that rolled it and the hole
 * it filled. A save hole names several creatures' rolls, one each.
 */
export type BattleD20TestRollKey = {
  readonly rollerId: CombatantId;
  readonly holeId: HoleId;
};

type PendingAttackRollMissToHitReplacementSelection = {
  readonly attackerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly context: PendingAttackRollMissToHitReplacementContext;
};
export type BattleCompelledHaltTurnSuppression = {
  readonly kind: "compelledHalt";
};
export type BattleJumpDistanceMultiplier = {
  readonly multiplier: 2;
};

/**
 * Whether the creature can still equip or unequip a weapon after the Attack
 * action attack it just made. An attack that changed a weapon before its roll
 * leaves none.
 */
export const WEAPON_CHANGE_AFTER_ATTACK_STATES = [
  "unavailable",
  "available",
] as const;
export type WeaponChangeAfterAttackState =
  (typeof WEAPON_CHANGE_AFTER_ATTACK_STATES)[number];

export type BattleTurnResources = ActionEconomyState & {
  /** Absolute magical self-altitude travel this turn, across replacement casts. */
  readonly selfAltitudeMovementSpentFeet?: MovementFeet;
  readonly actionResources: readonly RuntimeActionResource[];
  readonly currentHasBonusAction: boolean;
  readonly compelledHalt: BattleCompelledHaltTurnSuppression | null;
  /** What the current actor rolled to do this turn. */
  readonly rolledTurnBehavior: RolledTurnBehavior | null;
  readonly jumpDistanceMultiplier: BattleJumpDistanceMultiplier | null;
  readonly heightenedStepOfTheWindCarriedCreatures: readonly HeightenedStepOfTheWindCarriedCreature[];
  readonly spellSlotUsesThisTurn: readonly BattleTurnSpellSlotUse[];
  readonly levelOnePlusSpellCastsThisTurn: readonly CombatantId[];
  readonly quickenedLevelOnePlusSpellCastsThisTurn: readonly CombatantId[];
  readonly attackRollMadeThisTurn: boolean;
  readonly weaponChangeAfterAttack: WeaponChangeAfterAttackState;
  readonly brutalStrike:
    | { readonly kind: "available" }
    | {
        readonly kind: "pending";
        readonly subject: BattleAttackHostSubject;
        readonly targetId: CombatantId;
      }
    | { readonly kind: "spent" };
  readonly attackDamageRidersUsedThisTurn: readonly AttackDamageRiderUsage[];
  readonly markedDamageSecondaryTargetUses?: ReadonlyNonEmptyArray<BattleProcedureExecutionRef>;
  readonly stunningStrikesUsedThisTurn: readonly StunningStrikeUsage[];
  readonly recklessAttackWhileRagingUsedThisTurn: readonly RecklessAttackWhileRagingUsage[];
  readonly weaponDamageDiceRollChoicesUsedThisTurn: readonly WeaponDamageDiceRollChoiceUsage[];
  readonly weaponMasteryCleaveAttackersUsedThisTurn: readonly CombatantId[];
  readonly attackRollDefensesTriggeredThisTurn: readonly import("./battle-reducer/attack-roll-defense.ts").AttackRollDefenseTurnEffect[];
  readonly huntersPreyHordeBreakerUsedThisTurn: readonly AttackDamageRiderUsage[];
  readonly grapplerPunchAndGrabUsedThisTurn: readonly CombatantId[];
  readonly pendingAttackRollMissToHitReplacementSelection?: PendingAttackRollMissToHitReplacementSelection;
  readonly lightWeaponAttackMade?: {
    readonly weaponItemId: BattleObjectId;
    /**
     * The Light property's one extra attack this turn has been made, as a
     * Bonus Action or, with Nick, as part of the Attack action.
     */
    readonly extraAttackMade?: true;
  };
  readonly dashMovementBonusFeet: MovementFeet;
  readonly disengaged: boolean;
};

export type HeightenedStepOfTheWindCarriedCreature = {
  readonly carrierId: CombatantId;
  readonly carriedCreatureId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly movementDoesNotProvokeOpportunityAttacks: true;
  readonly expires: "endOfCarrierTurn";
};

export type BattleTurnSpellSlotUse =
  | {
      readonly kind: "pending";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "committed";
      readonly combatantId: CombatantId;
    };

export type OngoingFeatureExpiration =
  | {
      readonly kind: "startOfTurn";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "endOfTurn";
      readonly combatantId: CombatantId;
      readonly round: RoundType;
    };
export type EndOfTurnOngoingFeatureExpiration = Extract<
  OngoingFeatureExpiration,
  { readonly kind: "endOfTurn" }
>;
export type AttackDamageRider = {
  readonly attackerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly optional: boolean;
  readonly damage: {
    readonly dice: number;
    readonly dieSize: number;
    readonly damageType: DamageType;
  };
};
/**
 * A damage rider a hit offers, before its owner decides on it: its extra
 * damage has a settled type, or a type its owner chooses as they deal it.
 */
export type OfferedAttackDamageRider =
  | (AttackDamageRider & {
      readonly damageTypeOptions?: never;
      /** What the decision on an optional rider says it adds, if not just damage. */
      readonly useLabel?: string;
    })
  | DamageTypeChoiceAttackDamageRider;
/**
 * An optional damage rider whose extra damage takes the type its owner
 * chooses from its options as they deal it (Divine Strike's "Necrotic or
 * Radiant damage (your choice)").
 */
export type DamageTypeChoiceAttackDamageRider = Omit<
  AttackDamageRider,
  "optional" | "damage"
> & {
  readonly optional: true;
  readonly damage: Omit<AttackDamageRider["damage"], "damageType">;
  readonly damageTypeOptions: DamageTypeOptions;
  readonly useLabel?: never;
};
export type SpellWeaponDamageRider = Extract<
  BattleActiveEffect,
  { readonly kind: "spellWeaponDamageRider" }
>;
export type SpellAttackDamageComponent = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  /**
   * The turn the spell was cast on, when this is the spell's own damage (a
   * smite's, Divine Favor's), so a modifier on "one damage roll of that
   * spell" can name the casting; null when the spell changes the attack's own
   * damage instead (Enlarge/Reduce's 1d4).
   */
  readonly castOn: BattleTurnAnchor | null;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly operation?: "add" | "subtract";
  readonly minimumDamageTotal?: 1;
};
/** The spell procedures whose damage joins the hit's damage roll. */
export const ATTACK_SPELL_DAMAGE_ADDITION_SOURCE_PROCEDURES = [
  "afterHitDamage",
  "afterHitTimedDamageAndSave",
  "afterHitDamageAndIllumination",
  "spellHostedWeaponAttack",
] as const;
export type AttackSpellDamageAddition = SpellAttackDamageComponent & {
  readonly kind: "attackSpellDamageAddition";
  readonly sourceProcedure: (typeof ATTACK_SPELL_DAMAGE_ADDITION_SOURCE_PROCEDURES)[number];
};
export type {
  MarkedDamageRiderAbilityCheckBehavior,
  MarkedDamageRiderFindingAdvantage,
  SpellCurseDamageRider,
  SpellEmanationTargetDamageRider,
  SpellMarkedDamageRider,
  SpellTargetDamageRider,
} from "./active-effect/types.ts";
export type AttackDamageRiderUsage = {
  readonly attackerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
};
export type StunningStrikeUsage = {
  readonly attackerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
};
export type OngoingFeatureSourceKey = BattleProcedureExecutionRef;
export const OngoingFeatureSourceKey = BattleProcedureExecutionRef;
export type ActiveOngoingFeatureOccurrence =
  | {
      readonly kind: "turnBoundary";
      readonly expiresAt: OngoingFeatureExpiration;
    }
  | {
      readonly kind: "roundExtended";
      readonly expiresAt: EndOfTurnOngoingFeatureExpiration;
      readonly maxExpiresAt: EndOfTurnOngoingFeatureExpiration;
    }
  | {
      readonly kind: "fixedDuration";
      readonly expiresAt: EndOfTurnOngoingFeatureExpiration;
    };
export type ActiveOngoingFeatureOccurrenceSnapshot =
  ActiveOngoingFeatureOccurrence & {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
  };
type OngoingFeatureExpirationEncoded =
  | {
      readonly kind: "startOfTurn";
      readonly combatantId: string;
    }
  | {
      readonly kind: "endOfTurn";
      readonly combatantId: string;
      readonly round: number;
    };
type EndOfTurnOngoingFeatureExpirationEncoded = Extract<
  OngoingFeatureExpirationEncoded,
  { readonly kind: "endOfTurn" }
>;
export type ActiveOngoingFeatureOccurrenceSnapshotEncoded =
  | {
      readonly kind: "turnBoundary";
      readonly expiresAt: OngoingFeatureExpirationEncoded;
      readonly sourceProcedureRef: string;
    }
  | {
      readonly kind: "roundExtended";
      readonly expiresAt: EndOfTurnOngoingFeatureExpirationEncoded;
      readonly maxExpiresAt: EndOfTurnOngoingFeatureExpirationEncoded;
      readonly sourceProcedureRef: string;
    }
  | {
      readonly kind: "fixedDuration";
      readonly expiresAt: EndOfTurnOngoingFeatureExpirationEncoded;
      readonly sourceProcedureRef: string;
    };

type KnockOutEligibleZeroHpLifecycle =
  | Extract<ZeroHpLifecycle, { readonly policy: "diesAtZeroHp" }>
  | (Extract<ZeroHpLifecycle, { readonly policy: "usesDeathSavingThrows" }> & {
      readonly deathSaves: Exclude<
        DeathSaveRuntimeState,
        { readonly tag: "dead" }
      >;
    });
export type KnockOutEligibleBattleCreatureState = BattleCreatureState & {
  readonly zeroHpLifecycle: KnockOutEligibleZeroHpLifecycle;
};

/**
 * A creature's Hit Points with its standalone conditions: the conditions that
 * no active effect, grapple link or hiding gives, such as Prone from Topple
 * or a fall, Unconscious at 0 Hit Points, or a condition the battle starts
 * with. They last until a rule ends them, such as standing up. A knocked-out
 * creature is Unconscious at 1 Hit Point. Its effects' conditions are derived
 * from its active effects (`combatantConditions`).
 */
export type BattleCreatureKnockOutLifecycle =
  | {
      readonly hp: Hp;
      readonly standaloneConditions: ConditionState;
      readonly positiveHpUnconscious: null;
    }
  | {
      readonly hp: KnockedOutOneHp;
      readonly standaloneConditions: KnockedOutConditionState;
      readonly positiveHpUnconscious: BattlePositiveHpUnconscious;
    };

export type CharacterBattleUnarmoredArmorClassBases = {
  readonly shielded: Extract<
    ArmorClassBaseSource,
    { readonly kind: "ability_sum" }
  >;
  readonly unshielded: Extract<
    ArmorClassBaseSource,
    { readonly kind: "ability_sum" }
  >;
};

/**
 * One casting of a spell: the caster's spell procedure and the turn it was
 * cast on, which its lasting effects record as the turn they started on. A
 * caster can expend only one spell slot on a turn (SRD 5.2.1 spells.md), so a
 * leveled spell's procedure and turn name one casting.
 */
export type BattleSpellCasting = {
  readonly spellProcedureRef: BattleProcedureExecutionRef;
  readonly castOn: BattleTurnAnchor;
};
/**
 * A feature's spell damage roll modifier taken by one damage roll of a
 * casting: "one damage roll of that spell" (SRD 5.2.1 classes.md: Elemental
 * Affinity, Empowered Evocation; ASSUMPTIONS.md A95).
 */
export type BattleSpellDamageRollAbilityModifierUse = {
  readonly featureProcedureRef: BattleProcedureExecutionRef;
  readonly casting: BattleSpellCasting;
};
/** Whether a dead creature's spirit agrees to return to life. */
export const BATTLE_SPIRIT_DECISIONS = ["returns", "refuses"] as const;
export type BattleSpiritDecision = (typeof BATTLE_SPIRIT_DECISIONS)[number];
/**
 * When a dead creature died: on a turn of this battle, or before it entered
 * the battle, at a time the battle doesn't know.
 */
export type BattleCreatureDeathTime =
  | { readonly kind: "beforeBattle" }
  | {
      readonly kind: "onTurn";
      readonly round: RoundType;
      /** The Initiative score of the creature whose turn it was. */
      readonly initiative: Initiative;
      /**
       * Whose turn it was, which orders creatures with the same score. Once
       * that creature has left the battle, the one just ahead of it in the
       * Initiative order, or null if nobody was.
       */
      readonly actorId: CombatantId | null;
    };
/** The spell that brought a creature into the battle, and what ends its stay. */
export type BattleCreatureSummoning = {
  readonly summonerId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly formOrdinal: PositiveIntegerType;
  readonly spellCombiningKey: SpellCombiningKey;
  readonly departure: SummonedCreatureDeparture;
  /** Its orders, when its summoner has to give it some. */
  readonly command?: {
    readonly withinFeet: MovementFeet;
    readonly orders: SummonedCreatureOrdersStatus;
  };
  readonly riders: SummonedMountRiders;
  /** Its spell is over, and it fades until it is gone. */
  readonly fading?: { readonly goneInRound: RoundType; readonly gone: boolean };
};

/**
 * The mount a creature rides, and what the saves against falling off it have
 * settled: a Prone condition asks for one save, not for one after another.
 */
export type BattleRiding = {
  readonly mountId: CombatantId;
  readonly riderProneSettled: boolean;
  readonly mountProneSettled: boolean;
  /** Something moved the mount against its will since the last save. */
  readonly mountMoved: boolean;
};

/**
 * What a controlled mount has of its turn, which it takes on its rider's
 * (SRD 5.2.1 "Controlling a Mount"). It stays until the mount's own place in
 * the Initiative order has passed, where a mount that used it does nothing
 * more (ASSUMPTIONS.md A213).
 */
export type BattleTurnAsMount = {
  readonly used: boolean;
  /** Its place in this round had passed when it was mounted. */
  readonly ownPlacePassed: boolean;
  readonly actionTaken: boolean;
  readonly bonusActionTaken: boolean;
  readonly dashMovementBonusFeet: MovementFeet;
  readonly disengaged: boolean;
};

/**
 * What a creature that a spell put in another form is without it. The form
 * replaces its game statistics, so they wait here for it to turn back.
 */
export type BattleCreatureTrueForm = Pick<
  BattleCreatureStateCommon,
  "origin" | "armorClass" | "size" | "ammunitionStocks" | "inLights"
> & {
  /** Whether its Temporary Hit Points came with the form and vanish with it. */
  readonly formGaveTemporaryHitPoints: boolean;
};

/** A Beast that a spell can turn a creature into, ready for any creature to take. */
export type BattleShapeShiftForm = {
  readonly challengeRating: ChallengeRating;
  readonly template: StatBlockCombatantTemplate;
};

type BattleCreatureStateCommon = {
  readonly combatantId: CombatantId;
  readonly initiative: InitiativeScore;
  readonly maxHp: Hp;
  /**
   * How much this battle has reduced the creature's Hit Point maximum below
   * `maxHp` (SRD 5.2.1 playing-the-game.md, "Hit Point Maximum of 0":
   * "Certain effects drain life energy, reducing a creature's Hit Point
   * maximum"). A character's settlement adds it to its sheet's reduction.
   */
  readonly hitPointMaximumReduction: Hp;
  readonly tempHp: Hp;
  readonly activeEffects: readonly BattleActiveEffect[];
  readonly nextEffectOrdinal: BattleEffectExecutionOrdinal;
  readonly activeOngoingFeatureOccurrences: ReadonlyMap<
    OngoingFeatureSourceKey,
    ActiveOngoingFeatureOccurrence
  >;
  readonly attackRollMissToHitReplacementsUsedSinceTurnStart: readonly AttackRollMissToHitReplacementUsage[];
  readonly concentration: BattleConcentration | null;
  readonly dodging: boolean;
  readonly hidden: BattleHiddenState | null;
  /**
   * A spell sent the creature to another plane for good (Banishment lasting
   * its full duration). It keeps its place in the battle, but its turns pass
   * until the table removes it.
   */
  readonly onAnotherPlane?: true;
  /** The spell that brought the creature into the battle, if one did. */
  readonly summoning?: BattleCreatureSummoning;
  /** The dead creature's body became another creature, so it isn't there. */
  readonly bodyReanimated?: true;
  /** The mount the creature is on, if any. */
  readonly riding?: BattleRiding;
  readonly turnAsMount?: BattleTurnAsMount;
  /**
   * What spells have restored to the creature that one it summoned may share,
   * once the act that restored it is over.
   */
  readonly spellHitPointsToShare?: Hp;
  /** Present while a spell keeps the creature in another form. */
  readonly trueForm?: BattleCreatureTrueForm;
  /**
   * The lights the table last reported the creature in, of those its traits
   * name (Sunlight Sensitivity). Absent while it is in none.
   */
  readonly inLights?: ReadonlyNonEmptyArray<BattleTraitLight>;
  readonly armorClass: ArmorClassState;
  readonly size: Size;
  readonly zeroHpLifecycle: ZeroHpLifecycle;
  /** When the creature died, or null while it lives. */
  readonly deathTime: BattleCreatureDeathTime | null;
  /**
   * The creature's Exhaustion level, which only suffocating, returning to life
   * and an item change in a battle.
   */
  readonly exhaustionLevel: BattleExhaustionLevel;
  readonly reactionAvailable: boolean;
  readonly movementSpentFeet: MovementFeet;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly origin:
    | {
        readonly kind: "character";
        // Authored identity retained for settlement / catalog reference. The
        // reducer never dispatches on characterId.
        readonly characterId: CharacterId;
        readonly attunement?: import("./attunement-end.ts").BattleAttunement;
        readonly execution: CharacterExecutionState;
        readonly classLevels: CharacterBattleClassLevels;
        readonly knownLanguages: ReadonlyNonEmptyArray<Language>;
        readonly d20Statistics: CharacterBattleD20Statistics;
        readonly druidWildShapeAvailableForms?: readonly StatBlockExecutionAdmission<BattleDruidWildShapeKnownFormRuntime>[];
        readonly weaponProficiencies: readonly WeaponProficiency[];
        readonly selectedLoadout: CharacterBattleLoadoutRef;
        readonly heldItemChargePool?: HeldItemChargePool;
        readonly heldConsumable?: HeldConsumable;
        readonly unarmoredArmorClassBases: CharacterBattleUnarmoredArmorClassBases;
        readonly invocationFeatures: readonly CharacterBattleInvocationFeature[];
        readonly speed: BattleWalkSpeed;
        readonly attack: BoundCharacterWeaponAttackActionOption | null;
        readonly unarmedStrike: BoundCharacterUnarmedStrikeActionOption;
        readonly offHandAttack?: BoundCharacterWeaponAttackActionOption;
        /**
         * The bindings of the owned weapons outside the selected loadout.
         * Equipping one into a hand slot moves its binding to `attack` or
         * `offHandAttack`, and the slot's previous weapon here.
         */
        readonly otherOwnedWeaponAttacks: readonly BoundCharacterWeaponAttackActionOption[];
        readonly resources: readonly CharacterBattleResourceState[];
        readonly heroicInspiration: HeroicInspiration;
        readonly metamagic?: CharacterBattleMetamagicState;
        readonly activationAlternateCosts?: readonly CharacterBattleActivationAlternateCost[];
        readonly spellSlotForFeatureUseExchanges?: ReadonlyNonEmptyArray<CharacterBattleSpellSlotForFeatureUseExchange>;
        readonly spellcasting?: CharacterBattleSpellcastingExecutionState;
        /**
         * The castings whose damage roll took a feature's spell damage roll
         * modifier: that casting's later rolls don't offer it again.
         */
        readonly spellDamageRollAbilityModifierUses: readonly BattleSpellDamageRollAbilityModifierUse[];
      }
    // Authored identity retained for companion settlement and snapshot
    // restoration. Mechanics are taken from StatBlockBattleOrigin.mechanics;
    // the reducer never dispatches on statBlockId.
    | ({ readonly kind: "statBlock" } & StatBlockBattleOrigin);
};

export type BattleAmmunitionKind =
  import("@dnd/shared/game-facts").AmmunitionKind;

/**
 * The pieces of one kind of ammunition with the same magic bonus. A creature
 * has at most one stock per kind and bonus.
 */
export type BattleAmmunitionStock = {
  readonly ammunition: BattleAmmunitionKind;
  /** Omission means nonmagical ammunition. */
  readonly magic?: WeaponBonusTemplateMagic;
  readonly remaining: ResourceCount;
};

export type BattleCreatureState = BattleCreatureStateCommon &
  BattleCreatureKnockOutLifecycle;

export type BattleExecutionScopeAllocation =
  | {
      readonly kind: "active";
      readonly nextScopeOrdinal: BattleExecutionScopeCursor;
    }
  | {
      readonly kind: "retired";
      readonly nextScopeOrdinal: BattleExecutionScopeCursor;
      readonly ownership: BattleRetiredExecutionScopeOwnership;
    };

export type BattleRetiredExecutionScopeOwnership =
  | {
      readonly kind: "statBlock";
      readonly statBlockScopeRef: BattleStatBlockExecutionScopeRef;
    }
  | {
      readonly kind: "character";
      readonly characterScopeRef: BattleCharacterExecutionScopeRef;
      readonly attackScopeRef: BattleAttackExecutionScopeRef;
      readonly formScopeRefs: readonly BattleStatBlockExecutionScopeRef[];
    };

export type LegendaryActionWindow = {
  readonly afterTurnActorId: CombatantId;
  readonly consumed: boolean;
};

/** A roll that expended its roller's Bardic Inspiration die, and the die's size. */
export type BattleExpendedBardicInspirationDie = BattleD20TestRollKey & {
  readonly dieSize: DamageDieSize;
};

/** A failed saving throw that a reactor's Reaction had rerolled (Countercharm). */
export type BattleTakenFailedSavingThrowReactionReroll =
  BattleD20TestRollKey & {
    readonly reactorId: CombatantId;
  };

/** A roll that took its roller's D20 Test feature die. */
export type BattleTakenD20TestFeatureDie = BattleD20TestRollKey & {
  readonly procedureRef: BattleProcedureExecutionRef;
  /** Refunded checks also retain the procedure to preserve the decision on replay. */
  readonly useSpent: boolean;
};

/** Accepted roll and attack outcomes owned by a subject while its resolution can replay. */
export type BattleFrightenedSourceSightFact = {
  readonly sourceId: CombatantId;
  readonly spatial: import("./battle-reducer/observer-sight.ts").ObserverSightSpatialFacts;
};
export type BattleFrightenedSourceSightWitness = {
  readonly sourceFacts: readonly BattleFrightenedSourceSightFact[];
  readonly rollerId: CombatantId;
  readonly rollHoleId: BattleHoleId;
  readonly rollHoleInstanceKey: HoleInstanceKey;
  readonly sourceIds: readonly CombatantId[];
  readonly withinLineOfSight: boolean;
};

export type BattleFrightenedSourceSightHole = {
  readonly kind: "frightenedSourceSight";
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly label: string;
  readonly rollerId: CombatantId;
  readonly rollHoleId: BattleHoleId;
  readonly rollHoleInstanceKey: HoleInstanceKey;
  readonly sourceIds: readonly CombatantId[];
};

/** The effect that an act comes from, as it was when a Reaction window opened. */
export type BattleActSource = {
  /** The creature that has the effect. */
  readonly holderId: CombatantId;
  readonly effect: BattleActiveEffect;
  /** What the holder concentrated on, which the next Vampiric Touch needs. */
  readonly concentration: BattleConcentration | null;
};

/** The form that an act comes from, as it was when a Reaction window opened. */
export type BattleActForm = {
  /** The creature that the spell put in the form. */
  readonly creatureId: CombatantId;
  readonly statistics: Omit<
    BattleCreatureTrueForm,
    "formGaveTemporaryHitPoints"
  >;
  readonly effect: Extract<
    BattleActiveEffect,
    { readonly kind: "spellShapeShiftedForm" }
  >;
  /** The attacks that the form's Stat Block still left to the turn. */
  readonly actionResources: readonly RuntimeActionResource[];
};

/** An action that a spell effect adds to a turn, as Haste does. */
export type BattleSpellEffectAction = Extract<
  RuntimeActionResource,
  { readonly source: "spellEffect" }
>;

export type BattleAcceptedSubjectReplayEvidence = {
  /** The attack that a Reaction window interrupted, whatever has ended since. */
  readonly acceptedAttack?: BoundSupportedAttackActionOption;
  /** The effect that the interrupted act comes from, though it may have ended. */
  readonly acceptedActSource?: BattleActSource;
  /** The form whose Stat Block gives the interrupted act, if a spell gave it. */
  readonly acceptedActForm?: BattleActForm;
  /** The action from a spell effect that pays for the interrupted attack. */
  readonly acceptedEffectAction?: BattleSpellEffectAction;
  readonly acceptedAttackBurstAttack?: {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly resource: Extract<
      BattleExecutableSpellInvocation,
      { readonly procedure: "attackBurstSaveDamage" }
    >["resource"];
    readonly actorId: CombatantId;
    readonly targetId: CombatantId;
    readonly attackOutcome:
      | { readonly kind: "hit"; readonly damageRoll: BattleRolledDiceFill }
      | { readonly kind: "missedOrIntercepted" };
    readonly completedLifecycleFillHoleIds: readonly BattleFill["holeId"][];
    readonly castResourcesSpent: boolean;
    readonly paidMetamagicApplications: readonly import("./battle-reducer/metamagic-support.ts").SpellMetamagicApplicationFact[];
    /** Accepted attack-stage answers cannot be replaced by the burst replay. */
    readonly fills: ReadonlyNonEmptyArray<BattleFill>;
  };
  readonly acceptedFrightenedSourceSight?: ReadonlyNonEmptyArray<BattleFrightenedSourceSightWitness>;
  /** Reaction reductions owned by the subject, keyed to their triggering roll. Raw fills stay unchanged. */
  readonly acceptedReactionRollReductions?: ReadonlyNonEmptyArray<BattleReactionRollReduction>;
  /**
   * The ability check holes of this subject whose success already opened its
   * Reaction window, whether a reactor took it or every reactor declined.
   */
  readonly acceptedAbilityCheckSuccessWindows?: ReadonlyNonEmptyArray<BattleHoleId>;
  /** The accepted physical damage die replacement owned by this subject. */
  readonly acceptedHeroicInspirationDamageReroll?: {
    readonly rollerId: CombatantId;
    readonly damageHoleId: BattleHoleId;
    readonly position: DamageDiePosition;
    readonly replacement: DieRollResult;
  };
  /** The rolls of this subject that spent their roller's Heroic Inspiration. */
  readonly acceptedHeroicInspirationRerolls?: ReadonlyNonEmptyArray<BattleD20TestRollKey>;
  /** The rolls of this subject that spent a use of a failed saving throw reroll. */
  readonly acceptedFailedSavingThrowRerolls?: ReadonlyNonEmptyArray<BattleD20TestRollKey>;
  /** The saving throws of this subject that spent a use of a trait to succeed on a failure. */
  readonly acceptedFailedSavingThrowSuccesses?: ReadonlyNonEmptyArray<BattleD20TestRollKey>;
  /** The failed saving throws of this subject that a reactor spent its Reaction to have rerolled. */
  readonly acceptedFailedSavingThrowReactionRerolls?: ReadonlyNonEmptyArray<BattleTakenFailedSavingThrowReactionReroll>;
  /**
   * The saving throw holes of this subject whose after-roll decisions were
   * accepted, a decline included. Once a Reaction interrupted the subject, it
   * can go on without asking for one of them again.
   */
  readonly acceptedSavingThrowDecisions?: ReadonlyNonEmptyArray<BattleHoleId>;
  /**
   * The rolls of this subject that expended their roller's Bardic Inspiration
   * die, with the die's size, which the roller no longer holds.
   */
  readonly acceptedBardicInspirationDice?: ReadonlyNonEmptyArray<BattleExpendedBardicInspirationDie>;
  /**
   * The feature procedures that added a die to each roll of this subject.
   * A refunded use is recorded too, so replay keeps the same choice.
   */
  readonly acceptedD20TestFeatureDice?: ReadonlyNonEmptyArray<BattleTakenD20TestFeatureDie>;
  readonly acceptedOrdinaryObjectAttackRoll?: BattleAcceptedOrdinaryObjectAttackRoll;
  readonly acceptedAttackAmmunitionSpend?: BattleAcceptedAttackAmmunitionSpend;
  readonly acceptedThrownWeaponRelease?: BattleAcceptedThrownWeaponRelease;
  /**
   * The answer for the creature that wards turned a reaction attack to, once
   * the attack is rolled. The ward that turned it may have ended since.
   */
  readonly acceptedNewTarget?: Extract<
    BattleFill,
    { readonly kind: "targetChoice" }
  >;
};

export type BattleSubjectResolutionPhase =
  | { readonly kind: "subjectSelection" }
  | (BattleAcceptedSubjectReplayEvidence & {
      readonly kind: "subjectContinuation";
      readonly subject: BattleSubject;
      readonly handledInterruptTrigger?: BattleInterruptTrigger;
      /**
       * What the Reactions that interrupted the subject did, reported once it
       * resolves, while it waits on a question with no frame of its own.
       */
      readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
      readonly admittedMovement?: Extract<
        BattleInterruptedProcedure,
        { readonly kind: "movement" }
      >["movement"];
    });

export type BattleAcceptedOrdinaryObjectAttackRoll = {
  readonly target: Extract<
    BattleTargetSpatialFact,
    { kind: "attackObjectTarget" }
  >;
  readonly roll: BattleAttackRollResult;
  readonly effectiveRoll: BattleAttackRollResult;
};

export type BattleAcceptedAttackAmmunitionSpend = {
  readonly actorId: CombatantId;
  readonly attackSelection: BoundAttackExecutionSelection;
};

/**
 * The thrown weapon that the pending subject's accepted attack roll put on the
 * ground. Resuming the subject replays that roll, so the replay starts with the
 * weapon back in its thrower's hand and the accepted roll throws it again.
 */
export type BattleAcceptedThrownWeaponRelease = {
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
};

export type BattleState = {
  readonly battleId: BattleId;
  readonly initiative: InitiativeStack<CombatantId>;
  readonly combatants: ReadonlyMap<CombatantId, BattleCreatureState>;
  readonly executionScopeCursors: ReadonlyMap<
    CombatantId,
    BattleExecutionScopeAllocation
  >;
  readonly companions: BattleCompanions;
  /**
   * Each creature's objects that aren't where its loadout puts them: on the
   * ground, or, for a selected-loadout weapon, sheathed or stowed. One entry
   * per object, so no object is in two places at once. A loadout weapon with
   * no entry is in hand.
   */
  readonly objectCustody: ReadonlyMap<CombatantId, BattleActorObjectCustody>;
  readonly objectOutlines: readonly BattleObjectOutline[];
  readonly lightEmitters: readonly BattleStoredLightEmitter[];
  readonly hidePrerequisites: ReadonlyMap<CombatantId, BattleHidePrerequisite>;
  readonly currentTurnResources: BattleTurnResources;
  /** Whether the current actor's start-of-turn procedure has run. */
  readonly currentTurnStart: BattleTurnStartStatus;
  readonly subjectResolutionPhase: BattleSubjectResolutionPhase;
  readonly readiedSpells: ReadonlyMap<CombatantId, BattleReadiedSpell>;
  readonly readiedResponses: ReadonlyMap<CombatantId, BattleReadiedResponse>;
  readonly helpAttacks: readonly BattleHelpAttack[];
  readonly helpAbilityChecks: readonly BattleHelpAbilityCheck[];
  readonly grapples: readonly BattleGrappleLink[];
  /**
   * The members the table last reported for each Emanation aura, one entry
   * per aura. An aura with no entry has only its origin in it.
   */
  readonly emanationAuraMembers: readonly BattleEmanationAuraMembers[];
  /**
   * The areas that each cost a creature extra feet to move through, for good:
   * the spells that made them were instantaneous.
   */
  readonly movementCostAreas: readonly BattleMovementCostArea[];
  readonly interruptStack: readonly BattleInterruptFrame[];
  /**
   * The damage spells deal back for hits of an attack that isn't over yet.
   * Once it is, each becomes a frame of `interruptStack`.
   */
  readonly pendingMeleeHitRetaliatoryDamage: readonly BattleMeleeHitRetaliatoryDamageFrame[];
  readonly legendaryActionWindow: LegendaryActionWindow | null;
  /** The forms that the spells of this battle can put a creature in, if any. */
  readonly shapeShiftForms?: ReadonlyNonEmptyArray<BattleShapeShiftForm>;
};

/** An area where each foot of any movement costs `feetPerFoot` feet. */
export type BattleMovementCostArea = {
  readonly areaId: BattleAreaId;
  readonly feetPerFoot: PositiveIntegerType;
};

export type BattleStateInitIssueFacts =
  | { readonly kind: "emptyRoster" }
  | {
      readonly kind: "duplicateCombatantId";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "ammunitionStockInvalid";
      readonly combatantId: CombatantId;
      readonly ammunition: BattleAmmunitionKind;
    }
  | {
      readonly kind: "currentHpExceedsMaximum";
      readonly combatantId: CombatantId;
      readonly currentHp: Hp;
      readonly maximumHp: Hp;
    }
  | {
      readonly kind: "positiveHpUnconsciousInvalid";
      readonly combatantId: CombatantId;
      readonly requirement: "oneCurrentHp" | "unconsciousCondition";
    }
  | {
      readonly kind: "zeroHpLifecycleInvalid";
      readonly combatantId: CombatantId;
      readonly requirement: "absentAtPositiveHp" | "notDeadAtAdmission";
    }
  | {
      readonly kind: "initialConditionImmune";
      readonly combatantId: CombatantId;
      /** The condition, or Exhaustion when the creature starts with a level. */
      readonly condition: SurfaceCondition;
    }
  | {
      /**
       * A creature input named the Grappled condition: a combatant starts
       * Grappled only through `BattleStartInput.initialHandGrapples`.
       */
      readonly kind: "initialGrappledWithoutGrapple";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "initialGrappleInvalid";
      readonly grappleIndex: number;
      readonly grapplerId: CombatantId;
      readonly targetId: CombatantId;
      readonly rejection: BattleInitialHandGrappleRejection;
    }
  | {
      readonly kind: "statBlockSourceInvalid";
      readonly statBlockId: StatBlockId;
      readonly constraint:
        | "literalArmorClassRequired"
        | "literalMaximumHitPointsRequired"
        | "positiveMaximumHitPointsRequired"
        | "concreteSizeRequired";
    }
  | {
      readonly kind: "statBlockCombatantInvalid";
      readonly combatantId: CombatantId;
      readonly constraint:
        | "concreteCreatureTypeRequired"
        | "resolvedResistanceChoiceRequired";
    }
  | {
      readonly kind: "characterClassLevelsInvalid";
      readonly combatantId: CombatantId;
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterSupportProjectionInvalid";
      readonly combatantId: CombatantId;
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterResourceInvalid";
      readonly combatantId: CombatantId;
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterFeatureInvalid";
      readonly combatantId: CombatantId;
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterSpellcastingInvalid";
      readonly combatantId: CombatantId;
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterAdmissionInvalid";
      readonly combatantId: CombatantId;
      readonly phase:
        | "weaponExecution"
        | "resourceExecution"
        | "spellExecution"
        | "executionBindings";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "executionScopeUnavailable";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "runtimeContextMissing";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "weaponPresentationUnavailable";
      readonly combatantId: CombatantId;
      readonly weaponUnitId: UnitId;
      readonly availability: "missing" | "ambiguous";
    }
  | {
      readonly kind: "hidePrerequisiteReferencesUnknownCombatant";
      readonly combatantId: CombatantId;
      readonly referencedCombatantId: CombatantId;
    }
  | {
      readonly kind: "hidePrerequisiteSelfReference";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "initialCombatantOrderMissing";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "initialInitiativeInvalid";
      readonly initializationReason: "emptyRoster" | "stackConstruction";
    }
  | {
      readonly kind: "runtimeAdmissionInvalid";
      readonly combatantId: CombatantId;
      readonly origin: "character" | "statBlock";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "openingTurnStartInvalid";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "companionOwnerMissing";
      readonly ownerId: CombatantId;
    }
  | {
      readonly kind: "companionDurableIdentityMissing";
      readonly ownerId: CombatantId;
    }
  | {
      readonly kind: "companionOwnerAlreadyHasCompanion";
      readonly ownerId: CombatantId;
    }
  | {
      readonly kind: "companionDurableIdentityInUse";
      readonly ownerId: CombatantId;
      readonly durableCompanionId: BattleCompanionDurableId;
      readonly existingOwnerId: CombatantId;
    }
  | {
      readonly kind: "companionManifestationInvalid";
      readonly ownerId: CombatantId;
      readonly requirement: "embodiedOutsideBattle" | "retainedIdentity";
    }
  | {
      readonly kind: "companionFormStatBlockMissing";
      readonly formAccess: "spawnedCompanion" | "pactOfTheChain";
      readonly resolvedStatBlockId: StatBlockId;
    }
  | {
      readonly kind: "companionFormAccessMismatch";
      readonly storedFormAccess: "spawnedCompanion" | "pactOfTheChain";
      readonly eligibilityFormAccess: "spawnedCompanion" | "pactOfTheChain";
    }
  | {
      readonly kind: "companionFormResolvedStatBlockMismatch";
      readonly formAccess: "spawnedCompanion" | "pactOfTheChain";
      readonly expectedStatBlockId: StatBlockId;
      readonly resolvedStatBlockId: StatBlockId;
    }
  | {
      readonly kind: "companionFormSelectionStatBlockMissing";
      readonly formAccess: "spawnedCompanion" | "pactOfTheChain";
      readonly selectedStatBlockId: StatBlockId;
    }
  | {
      readonly kind: "companionFormSelectionStatBlockInvalid";
      readonly formAccess: "spawnedCompanion" | "pactOfTheChain";
      readonly selectedStatBlockId: StatBlockId;
      readonly expectedCreatureType: "beast";
      readonly expectedChallengeRating: 0;
    }
  | {
      readonly kind: "companionFormSpecialFormUnknown";
      readonly formAccess: "pactOfTheChain";
      readonly formId: BattleCompanionFormId;
    }
  | {
      readonly kind: "companionFormNormalFormIneligible";
      readonly formAccess: "spawnedCompanion" | "pactOfTheChain";
      readonly formId: BattleCompanionFormId;
    }
  | {
      readonly kind: "companionCombatantAdmissionInvalid";
      readonly ownerId: CombatantId;
      readonly companionCombatantId: CombatantId;
    }
  | {
      readonly kind: "companionInitialInitiativeInvalid";
      readonly ownerId: CombatantId;
      readonly companionCombatantId: CombatantId;
      readonly requirement:
        | "initialCombatantOrder"
        | "nonEmptyRoster"
        | "stackConstruction";
    }
  | {
      readonly kind: "companionOwnerRuntimeContextMissing";
      readonly ownerId: CombatantId;
    }
  | {
      readonly kind: "companionPresentationStatBlockMissing";
      readonly companionCombatantId: CombatantId;
      readonly statBlockId: StatBlockId;
    }
  | {
      readonly kind: "companionPresentationCombatantMissing";
      readonly companionCombatantId: CombatantId;
      readonly statBlockId: StatBlockId;
    };

export type BattleStateInitLeafIssue =
  | ({
      readonly tag: "battleStateInitIssue";
      readonly message: string;
      readonly ownerPath?: readonly (string | number)[];
    } & BattleStateInitIssueFacts)
  | {
      readonly tag: "battleStateInitIssue";
      readonly message: string;
      readonly ownerPath?: readonly (string | number)[];
    }
  | {
      readonly tag: "statBlockResourceGraphIssue";
      readonly issues: ReadonlyNonEmptyArray<StatBlockResourceGraphAdmissionFailure>;
    }
  | {
      readonly tag: "weaponLoadoutMismatch";
      readonly slot: "main-hand" | "off-hand";
      readonly ownerPath?: readonly (string | number)[];
    };

/** Initialization issues emitted while admitting a Stat Block combatant. */
export type BattleStatBlockInitializationIssue = Extract<
  BattleStateInitLeafIssue,
  { readonly tag: "battleStateInitIssue" }
>;

export type BattleStateInitIssue =
  | BattleStateInitLeafIssue
  | {
      readonly tag: "battleStateInitIssues";
      readonly issues: readonly [
        BattleStateInitLeafIssue,
        BattleStateInitLeafIssue,
        ...BattleStateInitLeafIssue[],
      ];
    };

// battleStateInitIssue and battleStateInitIssueMessage moved to ./battle-reducer/domain-helpers.ts

export const SUPPORTED_POINT_SPHERE_SAVE_GATE_RADIUS_FEET = movementFeet(5);
export const SUPPORTED_SELF_CONE_SAVE_GATE_LENGTH_FEET = movementFeet(15);
export const SUPPORTED_POINT_CUBE_SAVE_GATE_SIDE_FEET = movementFeet(20);
export const FAILED_SAVE_BLINDED_CONDITION = "blinded" satisfies Condition;
export const FAILED_SAVE_RESTRAINED_CONDITION =
  "restrained" satisfies Condition;

type BattleActExecution<TSubject extends BattleSubject> = {
  readonly subject: TSubject;
  readonly initialHoles: readonly BattleHole[];
  readonly routeEvents?: BattleReducerRouteEvents;
};

export {
  ATTACK_PRESENTATION_JOIN_ISSUE_REASONS,
  type AttackPresentationJoinIssue,
  type AttackPresentationJoinIssueReason,
} from "./attack-presentation-contract.ts";

export type BattleActPresentation =
  | { readonly kind: "intrinsic" }
  | {
      readonly kind: "presentationIssue";
      readonly issue: AttackPresentationJoinIssue;
    }
  | {
      readonly kind: "attack";
      readonly procedureRef:
        | BattleAttackProcedureExecutionRef
        | BattleStatBlockProcedureExecutionRef;
      readonly name: string;
    }
  | {
      readonly kind: "spell";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly invocation: SpellInvocationRef;
    }
  | {
      readonly kind: "unit";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly unitId: string;
    }
  | {
      readonly kind: "druidWildShapeForm";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly formExecutionRef: BattleStatBlockExecutionScopeRef;
      readonly unitId: string;
      readonly formStatBlockId: BattleDruidWildShapeKnownFormRuntime["id"];
    };

export type BattleActDiscoveryCandidate = BattleActExecution<BattleSubject>;

export type BattleActExecutionCandidate = BattleActExecution<BattleSubject>;

export type AvailableBattleAct = BattleActExecutionCandidate & {
  readonly label: string;
  readonly summary: string;
  readonly presentation: BattleActPresentation;
};

export type BattleHoleId = HoleId;
export type BattleHoleInstanceKey = HoleInstanceKey;
export const RANGED_SPELL_ATTACK_TARGET_SPATIAL_FACT_KINDS = [
  "spellTarget",
  "spellObjectTarget",
  "spellObjectTargetSight",
  "spellObjectIgnition",
  "rangedAttackEnemyProximity",
  "spellLeapTargetWithinRange",
  "spellTargetKnownWilling",
  "damageSourceWithinReactionRange",
  "attackAttackerCannotSeeTarget",
  "attackTargetCannotSeeAttacker",
] as const satisfies readonly BattleTargetSpatialFact["kind"][];

export type BattleSpellTargetSpatialFactRequest = {
  readonly casterId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly rangeFeet: MovementFeet;
  readonly visibility: "requiresSight" | "notSpecifiedByProcedure";
  /**
   * The spell makes no attack roll: the `spellTarget` fact takes the target's
   * `cover` from the caster, if it has any. Total Cover refuses the target, and
   * less adds to a Dexterity save. A spell's attack asks for it on its own.
   */
  readonly asksForCover?: true;
  readonly requiresKnownWillingTarget?: true;
  /** Only an unwilling creature saves: a spellTargetKnownWilling fact spares a willing one the save. */
  readonly asksWhetherTargetIsWilling?: true;
  /** The spell returns a dead creature to life if its spirit agrees. */
  readonly requiresSpiritDecision?: true;
  /** Ranged spell attacks must carry the exact caster-to-target distance. */
  readonly requiresExactDistance?: true;
  readonly requiresEnemyProximityQualification?: true;
  /**
   * A readied spell is being released: a true fact that rules the chosen
   * target out (its distance, or Total Cover) ends the release. The Reaction
   * stays unspent and the spell readied.
   */
  readonly endsReactionIfImpossible?: true;
};
/**
 * What the table has to report before a creature that this question can damage
 * may react to it (Retaliation, Hellish Rebuke): a damageSourceWithinReactionRange
 * fact, if the creature that deals the damage is within `rangeFeet` of the
 * reactor and, with `requiresVisibleSource`, the reactor can see it. Without the
 * fact the Reaction isn't offered.
 */
export type BattleDamageTakenReactionRequest = Omit<
  Extract<
    BattleTargetSpatialFact,
    { readonly kind: "damageSourceWithinReactionRange" }
  >,
  "reactorCanSeeSource"
> & {
  readonly requiresVisibleSource: boolean;
};
type BattleDamageTakenReactionRequests = {
  readonly damageTakenReactionRequests?: ReadonlyNonEmptyArray<BattleDamageTakenReactionRequest>;
};
/**
 * A fact that can change a spell's attack roll against the chosen target and
 * that the engine doesn't know. Without it nothing gets in the way: nobody has
 * cover, and the two see each other as far as their conditions let them.
 */
export type BattleSpellAttackFactRequest =
  | {
      /**
       * The `spellTarget` fact takes this field. A melee spell attack asks how
       * far the caster is, because a Prone, Paralyzed or Unconscious target
       * turns on 5 feet. Where the line, light or obscurement can keep the
       * caster from seeing the target, the fact also takes them. The target's
       * cover raises its Armor Class, and Total Cover refuses it. A target with
       * Blindsight needs the caster's cover from it, even if it is none.
       */
      readonly kind: "spellTarget";
      readonly field: keyof Pick<
        Extract<BattleTargetSpatialFact, { readonly kind: "spellTarget" }>,
        "distanceFeet" | "targetSightFacts" | "cover" | "attackerCover"
      >;
      /** The caster could have Blindsight: the fact needs its cover, even none. */
      readonly required?: true;
      readonly casterId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      /** The target could see the caster: the fill says so if it can't. */
      readonly kind: "attackTargetCannotSeeAttacker";
      readonly attackerId: CombatantId;
    };
/** The second fact adds the target's `distanceFeet`, at most `maxDistanceFeet`. */
export type BattleLinkedEffectFactRequests = readonly [
  BattleChosenTargetFactRequest<"linkedEffectPairedWornComponents">,
  Omit<
    BattleChosenTargetFactRequest<"linkedEffectCreaturesDistance">,
    "distanceFeet"
  > & { readonly maxDistanceFeet: MovementFeet },
];
export type BattlePushRequest = {
  readonly pusherId: CombatantId;
  readonly targetId: CombatantId;
  readonly upToFeet: MovementFeet;
  /**
   * The grapples between the target and creatures other than the pusher. The
   * engine has no positions: a fill that pushes the target states for each
   * whether it is still within its range, in a grappleRangeAfterPush fact.
   */
  readonly grappleRangeRequests?: ReadonlyNonEmptyArray<BattleGrappleRangeAfterPushRequest>;
};
/** A grapple that a push can take out of its range. */
export type BattleGrappleRangeAfterPushRequest = {
  readonly kind: "grappleRangeAfterPush";
  readonly grapplerId: CombatantId;
  readonly targetId: CombatantId;
  /** The grapple's range: farther apart, the grapple ends. */
  readonly rangeFeet: MovementFeet;
};
export type BattleSpellLeapTargetSpatialFactRequest = {
  readonly previousTargetId: CombatantId;
  readonly rangeFeet: MovementFeet;
};
/** The table facts a spell attack against an object asks for. */
export type BattleSpellObjectTargetSpatialFactRequest = {
  readonly casterId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly rangeFeet: MovementFeet;
  /** Every spell attack against an object asks whether the caster sees it. */
  readonly requiresAttackerSight: true;
  /** A hit sets a flammable object on fire: a spellObjectIgnition fact says if it is one. */
  readonly requiresObjectIgnition?: true;
  /** As for a creature, in {@link BattleSpellTargetSpatialFactRequest}. */
  readonly endsReactionIfImpossible?: true;
} & (
  | {
      readonly requiresExactDistance?: never;
      readonly requiresEnemyProximityQualification?: never;
    }
  | {
      readonly requiresExactDistance: true;
      readonly requiresEnemyProximityQualification: true;
    }
);
/**
 * A fact that an attack's target question asks for, by the kind of the spatial
 * fact that answers it. A fill without that fact says no.
 */
export type BattleAttackTargetFactRequest =
  /**
   * The attacker has Pack Tactics or an unspent Sneak Attack: the fill names
   * each ally that is within 5 feet of the target.
   */
  | RequestedSpatialFact<"attackerAllyWithin5FeetOfTarget">
  /**
   * A field that the fill adds to the target's distance:
   * - `cover`, if the target has any;
   * - `targetSightFacts`, where the line, light or obscurement can keep the
   *   attacker from seeing the target;
   * - `attackerCover`, if a target with Blindsight has the attacker behind some.
   */
  | (RequestedSpatialFact<"attackTargetDistance"> & {
      readonly field: "cover" | "targetSightFacts" | "attackerCover";
    })
  /** The target could see the attacker: the fill says so if it can't. */
  | RequestedSpatialFact<"attackTargetCannotSeeAttacker">;
type RequestedSpatialFact<Kind extends BattleTargetSpatialFact["kind"]> = {
  readonly kind: Kind;
};
export type BattleAttackTargetRequest = {
  readonly actorId: CombatantId;
  readonly selection: BattleAttackExecutionSelection;
  readonly targetConstraint: AttackTargetConstraint;
  /**
   * The standing areas that can deflect this ranged attack: the target's fact
   * names one in projectileDeflectedBy if the target is behind it and the
   * projectile is ordinary.
   */
  readonly projectileDeflectingEffectRefs?: ReadonlyNonEmptyArray<BattleEffectExecutionRef>;
  /**
   * The attack's hit does something else after this many feet moved straight
   * toward the target: the fill states such a move in an attackerMovedStraightTowardTarget
   * fact.
   */
  readonly straightMovementRiderMinimumFeet?: MovementFeet;
  /**
   * The attack's hit pushes or pulls the target this way: the fill states
   * where the target ends in an attackForcedMovement fact.
   */
  readonly forcedMovementRider?: StatBlockAttackForcedMovementRider;
  /** What else about the target can change this attack and only the table knows. */
  readonly factRequests?: ReadonlyNonEmptyArray<BattleAttackTargetFactRequest>;
  /**
   * The attack is a chosen Reaction whose target can have moved since: a true
   * fact that rules the attack out (its distance, or Total Cover) ends the
   * Reaction, unspent, with no attack.
   */
  readonly endsReactionIfImpossible?: true;
};
/**
 * The sight a feature's targets turn on. The engine has no positions, so the
 * table answers with `sightFacts` on the chosen target's spatial fact.
 */
export type BattleTargetSightRequest = {
  readonly kind: /** The user must see the target. */
    | "actorSeesTarget"
    /** The target must see or hear the user; the table's word that it hears is enough. */
    | "targetSeesOrHearsActor";
  readonly actorId: CombatantId;
  /**
   * The targets whose sight only the table's facts can settle. For the others
   * eyesight assumes an open line in good light without them.
   */
  readonly sightFactsRequiredFor: readonly CombatantId[];
};
/**
 * A fact that a question asks of the table about each target chosen for it, as
 * the table gives it back with the target's id.
 */
export type BattleChosenTargetFactRequest<
  Kind extends BattleTargetSpatialFact["kind"],
> = Kind extends unknown
  ? Omit<
      Extract<BattleTargetSpatialFact, { readonly kind: Kind }>,
      | "targetId"
      | "secondTargetId"
      | "carriedCreatureId"
      | "objectId"
      | "sightFacts"
      | "forcePositionId"
      | "cover"
      | "size"
      | "wornOrCarried"
    >
  : never;
/**
 * The sources of a Frightened creature's fear. Its attack rolls and ability
 * checks have Disadvantage while one is within its line of sight, so the table
 * answers with one `frightenedSourceSight` fact for each. On an attack roll, a source
 * that is the target is already placed by the attack's own facts.
 */
/**
 * How far an Unarmed Strike's target is now, once a creature has moved since the
 * hit (Punch and Grab): the attack's own distance fact, with the `targetId` and
 * the `distanceFeet`, which may be out of reach.
 */
export type BattleUnarmedStrikeDistanceRequest = {
  readonly kind: "attackTargetDistance";
  readonly actorId: CombatantId;
} & Pick<
  CharacterAttackExecutionSelection,
  "procedureRef" | "attackAbility" | "attackDamageType"
>;
/**
 * What the table says of a second creature that takes a mark's extra damage: the
 * same fact, with its `targetId` and its distance from the marked creature.
 */
export type BattleSecondaryDamageTargetRequest = Omit<
  BattleChosenTargetFactRequest<"visibleSecondaryDamageTarget">,
  "distanceFromOriginalTargetFeet"
> & { readonly rangeFromOriginalTargetFeet: MovementFeet };
/** Spiritual Weapon: the target is within the reach of the force. */
export type BattleForceTargetFactRequest =
  BattleChosenTargetFactRequest<"spatialMeleeSpellAttackProxyTargetWithinReach">;
/** What a ward's question asks of a new target besides its distance. */
export type BattleWardNewTargetFactRequest =
  | BattleForceTargetFactRequest
  | BattleChosenTargetFactRequest<
      | "cleaveSecondTargetWithin5FeetOfFirstTarget"
      | "hordeBreakerSecondTargetEligible"
      | "spawnedCompanionTouchSpellTarget"
    >;
export type BattleTargetChoiceHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "targetChoice" }
> &
  BattleDamageTakenReactionRequests & {
    readonly choices: readonly CombatantId[];
    /**
     * The question of a use already chosen, for which the table may find no
     * target within reach. A `unitFeatureDecision` fill that declines answers
     * it too: the use counts as declined, unspent.
     */
    readonly acceptsDecline?: true;
    readonly procedureRef?: BattleProcedureExecutionRef;
    readonly requiresTableSpatialFact?: boolean;
    /**
     * What a Touch spell that a familiar delivers asks of its target, as
     * `spellTargetSpatialFactRequest` says for a spell that the caster delivers.
     */
    readonly requiresKnownWillingTarget?: true;
    readonly asksWhetherTargetIsWilling?: true;
    readonly requiresSpiritDecision?: true;
    readonly relationshipFactRequest?: BattleTargetChoiceRelationshipFactRequest;
    readonly spellTargetSpatialFactRequest?: BattleSpellTargetSpatialFactRequest;
    readonly spellLeapTargetSpatialFactRequest?: BattleSpellLeapTargetSpatialFactRequest;
    readonly spellAttackFactRequests?: ReadonlyNonEmptyArray<BattleSpellAttackFactRequest>;
    /**
     * A chosen push of the target straight away from `pusherId` (Repelling
     * Blast, the Push mastery property): the fill states where the target ends in one
     * attackForcedMovement fact, pushed at most `upToFeet`, or blocked.
     */
    readonly pushRequest?: BattlePushRequest;
    readonly targetSightRequest?: BattleTargetSightRequest;
    /** Present when the target needs a fact of the table that no other request names. */
    readonly targetSpatialFactRequest?:
      | BattleUnarmedStrikeDistanceRequest
      | BattleChosenTargetFactRequest<
          | "bardicInspirationTargetWithinRange"
          | "grappleTargetWithinReach"
          | "shoveTargetWithinReach"
          | "stagedConditionShakeAwakeActorWithin5Feet"
          | "areaControlShakeAwakePhysicalReachability"
          | "heightenedStepOfTheWindCarryEligible"
          | "unitFeatureVisibleTargetWithinRange"
          | "unitFeatureTargetWithinRange"
          | "spatialMeleeSpellAttackProxyTargetWithinReach"
          | "cleaveSecondTargetWithin5FeetOfFirstTarget"
          | "hordeBreakerSecondTargetEligible"
          | "meleeRedirectTargetWithin5Feet"
          | "rangedRedirectTargetWithin60FeetWithoutTotalCover"
          | "spawnedCompanionTouchSpellTarget"
        >;
    /**
     * The fact that the target hears the user, which answers a
     * `targetSightRequest` for sight or hearing without `sightFacts`.
     */
    readonly targetHearingFactRequest?: BattleChosenTargetFactRequest<"bardicInspirationTargetCanHear">;
    /** The bond of Warding Bond: the fill needs both facts about the target. */
    readonly linkedEffectFactRequests?: BattleLinkedEffectFactRequests;
    /** The attack is optional: `notTaken` says that none is made. */
    readonly acceptsNotTaken?: true;
    readonly visibleSecondaryDamageTargetRequest?: BattleSecondaryDamageTargetRequest;
    readonly attack?: BattleAttackTargetRequest & {
      readonly acceptsObjectTarget?: true;
      /**
       * The attack starts fires: an object's attackObjectTarget fact needs its
       * flammability.
       */
      readonly requiresObjectFlammability?: true;
      /** The attack throws its weapon: the fill needs a thrownWeaponLanding fact. */
      readonly requiresThrownWeaponLanding?: true;
    };
  };
export type BattleHelpAttackAllyDecisionHole = {
  readonly kind: "helpAttackAllyDecision";
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: BattleHoleInstanceKey;
  readonly label: string;
  readonly helperId: CombatantId;
  readonly choices: readonly CombatantId[];
};
export type BattleHelpAttackEnemyDecisionHole = {
  readonly kind: "helpAttackEnemyDecision";
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: BattleHoleInstanceKey;
  readonly label: string;
  readonly helperId: CombatantId;
  readonly allyId: CombatantId;
  readonly choices: readonly CombatantId[];
};
export type BattleHelpAbilityCheckDecisionHole = {
  readonly kind: "helpAbilityCheckDecision";
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: BattleHoleInstanceKey;
  readonly label: string;
  readonly helperId: CombatantId;
  readonly allyChoices: ReadonlyNonEmptyArray<CombatantId>;
  readonly skillChoices: ReadonlyNonEmptyArray<Skill>;
};
/**
 * What Light or Continual Flame asks about its object. Light's fact adds the
 * object's `size`, at most `maxSize`, and `wornOrCarried`, by nobody else.
 */
export type BattleObjectLightTargetFactRequest =
  | BattleChosenTargetFactRequest<
      "spellTouchedObjectTarget" | "spellDistantTouchedObjectTarget"
    >
  | (BattleChosenTargetFactRequest<
      "spellObjectLightTarget" | "spellDistantObjectLightTarget"
    > & { readonly maxSize: Size });
export type BattleObjectTargetChoiceHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "objectTargetChoice";
  readonly label: string;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly requiresTableSpatialFact: true;
  readonly spellObjectTargetSpatialFactRequest?: BattleSpellObjectTargetSpatialFactRequest;
  /** Heat Metal's object, one that a spell makes glow, or one it touches. */
  readonly targetSpatialFactRequest?:
    | BattleChosenTargetFactRequest<"spellManufacturedMetalObjectTarget">
    | BattleObjectLightTargetFactRequest;
};
export type BattleObjectContactTargetSpatialFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind:
      | "spellObjectPhysicalContact"
      | "spellObjectWithinSpellRange"
      | "spellObjectHoldingOrWearing";
  }
>;
export type BattleObjectContactTargetsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "objectContactTargets";
  readonly label: string;
  readonly objectContact: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly objectId: BattleObjectId;
    readonly rangeFeet: MovementFeet;
    readonly requiresObjectWithinRange: boolean;
    /**
     * The table says which of the chosen creatures hold or wear the object, each
     * in a spellObjectHoldingOrWearing fact. A creature without one only touches
     * it: it takes the damage and nothing makes it drop the object.
     */
    readonly requestsHoldingOrWearing: true;
  };
  readonly choices: readonly CombatantId[];
  readonly requiresTableSpatialFact: true;
};
/**
 * The rerolls a D20 Test hole offers its roller, outside attack-only sources.
 * Every D20 Test hole declares them, so a hole asked again with an undecided
 * reroll carries the option in its own type and codec.
 */
export type BattleD20TestRerollHoleOptions = {
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
};
/**
 * The rerolls a saving throw hole offers its roller: the D20 Test rerolls,
 * and on a save that stands failed, a failed saving throw reroll.
 */
export type BattleSavingThrowRerollHoleOptions =
  BattleD20TestRerollHoleOptions & {
    readonly failedSavingThrowRerolls?: readonly [
      BattleFailedSavingThrowRerollOption,
    ];
    readonly failedSavingThrowReactionRerolls?: ReadonlyNonEmptyArray<BattleFailedSavingThrowReactionRerollOption>;
  };
/**
 * The dice a D20 Test hole offers to add to a test that stands failed, once
 * its rerolls are decided (ASSUMPTIONS.md A68).
 */
export type BattleD20TestAddedDieHoleOptions = {
  readonly bardicInspirationDice?: readonly [BattleBardicInspirationDieOption];
};
/**
 * The dice an ability check or a saving throw hole offers to add to a test:
 * the D20 Test dice while it stands failed, and the roller's D20 Test feature
 * die on the rolls its feature is offered on.
 */
export type BattleCheckOrSaveAddedDieHoleOptions =
  BattleD20TestAddedDieHoleOptions & {
    readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
  };
/**
 * The choice a saving throw hole offers a creature whose trait lets it succeed
 * on a save that stands failed.
 */
export type BattleFailedSavingThrowSuccessHoleOptions = {
  readonly failedSavingThrowSuccesses?: readonly [
    BattleFailedSavingThrowSuccessOption,
  ];
};
/**
 * What a saving throw hole offers its roller after the roll: its rerolls,
 * then the dice it can add to a save that stands failed, then the choice to
 * succeed on it instead.
 */
export type BattleSavingThrowAfterRollHoleOptions =
  BattleSavingThrowRerollHoleOptions &
    BattleCheckOrSaveAddedDieHoleOptions &
    BattleFailedSavingThrowSuccessHoleOptions &
    BattleUndecidedRollersHoleField;
/**
 * Who still has something to decide about their roll, on a question that
 * several creatures' saving throws answer. What the question offers is the
 * first one's.
 */
export type BattleUndecidedRollersHoleField = {
  readonly undecidedRollerIds?: ReadonlyNonEmptyArray<CombatantId>;
};
export type BattleObjectContactSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly outcomeTargeting: "targetList";
  readonly objectContactSave: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly objectId: BattleObjectId;
    readonly targetIds: readonly CombatantId[];
  };
  readonly ability: Extract<Ability, "con">;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleObjectDropResolution =
  | {
      readonly targetId: CombatantId;
      readonly capability: { readonly kind: "canDrop" };
      readonly result: { readonly kind: "dropped" };
    }
  | {
      readonly targetId: CombatantId;
      readonly capability: { readonly kind: "cannotDrop" };
      readonly result: { readonly kind: "notDropped" };
    };
export type BattleObjectDropResolutionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "objectDropResolution";
  readonly label: string;
  readonly objectDrop: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly objectId: BattleObjectId;
    readonly targetIds: readonly CombatantId[];
  };
};
export type BattleCunningStrikeEndTurnCoverFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "cunningStrikeEndTurnCoverFacts";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly coverDegrees: readonly CunningStrikeEndTurnCoverDegree[];
};
/**
 * What the table has to report before this creature may react to the casting
 * (Counterspell): a spellCasterWithinReactionRange fact, if the caster is
 * within `rangeFeet` of the reactor and, with `requiresVisibleCaster`, the
 * reactor sees it. Without the fact the Reaction isn't offered.
 */
export type BattleSpellCastReactionRequest = Omit<
  BattleSpellCastReactionFact,
  "reactorCanSeeCaster"
> & { readonly requiresVisibleCaster: boolean };
export type BattleSpellCastReactionFactsHole = {
  readonly spellCastReactionRequests: ReadonlyNonEmptyArray<BattleSpellCastReactionRequest>;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly spellBeingCast: {
    readonly casterId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly castLevel: number;
    readonly components: readonly SpellComponent[];
  };
  readonly requiresTableSpatialFact: true;
};
export type BattleTurnConstraintSomaticSpellFailureOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "turnConstraintSomaticSpellFailureOutcome";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly failurePercent: SaveGatedTurnConstraintFacts["somaticFailurePercent"];
  readonly activeEffectSources: readonly {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
  }[];
};
export type BattleUnitFeatureSphereFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly sphereFactRequest: Omit<
    Extract<
      BattleTargetSpatialFact,
      {
        readonly kind: "magicActionAreaSaveDamageHealingTargetsInSphere";
      }
    >,
    "targetIds"
  >;
};
/**
 * Asks the table whether a creature starting an ongoing feature that sets its
 * size has a big enough space for that size.
 */
export type BattleOngoingFeatureSizeChangeSpaceFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly sizeChangeSpaceRequest: Omit<
    Extract<
      BattleTargetSpatialFact,
      { readonly kind: "ongoingFeatureSizeChangeSpace" }
    >,
    "bigEnough"
  >;
};
/**
 * Asks the table where the sources of a Frightened creature's fear are, before
 * an ability check it makes.
 */
/**
 * Asks the table how far a creature is from the creature its melee attack roll
 * hit, for damage dealt back only within a distance.
 */
export type BattleMeleeAttackerDistanceFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly meleeAttackerDistanceRequest: Omit<
    Extract<
      BattleTargetSpatialFact,
      { readonly kind: "meleeAttackerDistance" }
    >,
    "distanceFeet"
  >;
};
/** Asks the table for what lets a caster's phantasm damage its target. */
export type BattlePhantasmReachFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly phantasmReachRequest: Omit<
    Extract<BattleTargetSpatialFact, { readonly kind: "phantasmReach" }>,
    "dangerous" | "distanceFeet"
  >;
  readonly damageTakenReactionRequests?: ReadonlyNonEmptyArray<BattleDamageTakenReactionRequest>;
};
/** Asks the table for what lets a caster move its illusory image. */
export type BattleIllusoryImageMoveFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly illusoryImageMoveRequest: Omit<
    Extract<BattleTargetSpatialFact, { readonly kind: "illusoryImageMove" }>,
    "imageDistanceFeet" | "newSpotDistanceFeet"
  >;
};
export type BattleLinkedEffectSeparationFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  /**
   * The fact adds `distanceFeet`: more than `maxDistanceFeet` ends a Warding
   * Bond, and lets a Life Bond share nothing.
   */
  readonly linkedEffectSeparation: Omit<
    Extract<
      BattleTargetSpatialFact,
      { readonly kind: "linkedEffectCreaturesDistance" }
    >,
    "distanceFeet"
  > & { readonly maxDistanceFeet: MovementFeet };
  readonly requiresTableSpatialFact: true;
};
/**
 * Asks the table whether a creature is close enough to a monster attached to
 * another creature to take an action to detach it.
 */
export type BattleAttachedMonsterReachFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly attachedMonsterReachRequest: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "monsterDetacherWithin5Feet" }
  >;
};
/** Asks the table whether a creature is close enough to its mount to mount it. */
export type BattleMountReachFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly mountReachRequest: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "mountWithin5Feet" }
  >;
};
/**
 * Asked beside a leap's target: the table's other answer, that nobody is near
 * enough to leap to, which ends the spell.
 */
export type BattleNoSpellLeapTargetFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetSpatialFacts";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly noLeapTargetRequest: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "noSpellLeapTargetWithinRange" }
  >;
};
export type BattleAreaWindStrength =
  | { readonly kind: "strong" }
  | { readonly kind: "notStrong" };
export type BattleAreaWindStrengthHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "areaWindStrength";
  readonly label: string;
  readonly areaId: BattleAreaId;
};
export type BattleSpellAreaChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "spellAreaChoice";
  readonly label: string;
  /** The caster must see the point or the space: the area takes `casterSightFacts`. */
  readonly requiresCasterSight?: true;
  /** The caster can leave parts of the area out: the answer is what remains. */
  readonly casterMayExcludeAreas?: true;
  readonly area: BattleSpellAreaChoiceArea;
  // The standing areas and lights the table is asked about: those the new area
  // would dispel, or be dispelled by, where they overlap.
  readonly spellCreatedDarknessOverlapChoices?: ReadonlyNonEmptyArray<{
    readonly effectRef: BattleEffectExecutionRef;
    readonly areaId: BattleAreaId;
  }>;
  readonly spellCreatedLightOverlapChoices?: ReadonlyNonEmptyArray<{
    readonly effectRef: BattleEffectExecutionRef;
    readonly attachment: BattleLightEmitterAttachment;
  }>;
};
type BattleSpellAreaChoiceArea =
  | (Extract<
      SpellTargeting,
      { readonly kind: "creatureTypeWardedCylinder" | "visibleSpotCube" }
    > & {
      /** How far from the caster the area's point can be. */
      readonly rangeFeet: MovementFeet;
    })
  | Extract<
      SpellTargeting,
      {
        readonly kind:
          | "pointOriginSphere"
          | "pointOrObjectOriginSphere"
          | "pointOriginSphereDiameter"
          | "pointOriginCylinder"
          | "pointOriginCube"
          | "pointOriginGroundSquare"
          | "pointOriginWall"
          | "pointOriginDeflectingWall"
          | "selfOriginEmanation"
          | "unoccupiedSpaceOriginEmanation";
      }
    >;
export type BattleTeleportDestinationHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "teleportDestination";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly destinationKind: BattleArrivalSpaceKind;
  readonly maxDistanceFeet: MovementFeet;
  readonly requiresTableSpatialFact: true;
};
/** Which creature the spell brings into the battle, and where. */
export type BattleSummonedCreaturePlacementHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "summonedCreaturePlacement";
  readonly label: string;
  readonly summonerId: CombatantId;
  readonly rangeFeet: MovementFeet;
  /** The caster must see the space: the answer takes `casterSightFacts`. */
  readonly requiresCasterSight?: true;
  readonly forms: ReadonlyNonEmptyArray<
    SpellCreatureSummoning["forms"][number] & {
      /** Present when the creature rolls an Initiative of its own. */
      readonly initiativeModifier?: BattleStatBlockCombatantMechanics["initiativeModifier"];
    }
  >;
  readonly requiresTableSpatialFact: true;
};
/** Which creatures the spell makes, from what remains, and when they act. */
export type BattleReanimatedCreaturesHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "reanimatedCreatures";
  readonly label: string;
  readonly summonerId: CombatantId;
  readonly rangeFeet: MovementFeet;
  readonly maxCreatures: PositiveIntegerType;
  readonly forms: ReadonlyNonEmptyArray<
    SpellCreatureReanimation["forms"][number] & {
      readonly initiativeModifier: BattleStatBlockCombatantMechanics["initiativeModifier"];
      /** The ammunition it needs a stock of. */
      readonly ammunitionKinds: readonly BattleAmmunitionKind[];
    }
  >;
  /** The dead creatures of the battle whose body the spell can use. */
  readonly bodyChoices: readonly CombatantId[];
  readonly requiresTableSpatialFact: true;
};
/** Which of its creatures a summoner gives orders, and for how long. */
export type BattleSummonedCreatureOrdersHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "summonedCreatureOrders";
  readonly label: string;
  readonly summonerId: CombatantId;
  readonly creatureChoices: ReadonlyNonEmptyArray<{
    readonly combatantId: CombatantId;
    readonly withinFeet: MovementFeet;
    readonly orders: SummonedCreatureOrdersStatus;
  }>;
  readonly requiresTableSpatialFact: true;
};
export type BattleAccompaniedTeleportationHole =
  BattleDamageTakenReactionRequests & {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "accompaniedTeleportation";
    readonly label: string;
    readonly actorId: CombatantId;
    readonly maxDistanceFeet: MovementFeet;
    /** The creatures the caster can bring, if the table finds one near enough. */
    readonly companion: SpellTeleportationCompanion & {
      readonly choices: readonly CombatantId[];
    };
    readonly requiresTableSpatialFact: true;
  };
export type BattleSpatialMeleeSpellAttackProxyPositionHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "spatialMeleeSpellAttackProxyPosition";
  readonly label: string;
  readonly mode: BattleSpatialMeleeSpellAttackProxyPosition["mode"];
  readonly maxDistanceFeet: MovementFeet;
  readonly requiresTableSpatialFact: true;
};
export type BattleHeldObjectFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "heldObjectFacts";
  readonly label: string;
  readonly actorId: CombatantId;
  /** Finite Gear stocks; the table reports only the weapons actually held. */
  readonly countedThrownGear?: readonly {
    readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    readonly remaining: ResourceCount;
  }[];
};
/**
 * Asks the table to rule on one object interaction: whether the object needs
 * an action for its use. Battle then charges the free object interaction or
 * the Utilize action.
 */
export type BattleObjectInteractionRulingHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "objectInteractionRuling";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly objectInteraction: ObjectInteractionState;
};
/**
 * Asks the table where a weapon dropped with an attack lands. The table
 * places it; Battle keeps it on the ground there for its owner.
 */
export type BattleWeaponDropPositionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "weaponDropPosition";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
};

/** Table position in the compelled actor's space for an admitted held item. */
export type BattleCompelledDropPositionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "compelledDropPosition";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
};
export type BattleToolPossessionFactsHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "toolPossessionFacts";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly toolIds: readonly ["poisoners_kit"];
};
export type BattleSpawnedCompanionConnectionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "spawnedCompanionConnection";
  readonly label: string;
  readonly ownerId: CombatantId;
  readonly companionId: CombatantId;
  readonly rangeFeet: MovementFeet;
  readonly requiresTableSpatialFact: true;
};
export type BattleCompanionReappearancePlacementHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "companionReappearancePlacement";
  readonly label: string;
  readonly ownerId: CombatantId;
};
export type BattleCompanionReappearanceInitiativeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "companionReappearanceInitiative";
  readonly label: string;
  readonly ownerId: CombatantId;
};
export type BattleWeaponEnhancementTargetItemFact = {
  readonly kind: "nonmagicalWeaponItem";
  readonly holderCombatantId: CombatantId;
  readonly itemId: BattleObjectId;
};
export type BattleWeaponEnhancementTargetItemHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "weaponAttackDamageEnhancementTargetItem";
  readonly label: string;
  readonly requiresTableItemFact: true;
};
export type BattleSpellTargetAllocation = {
  readonly targetId: CombatantId;
  readonly count: number;
};
export type BattleObjectDamageDisposition =
  | {
      readonly kind: "hitPoints";
      readonly hitPoints: Hp;
    }
  | {
      readonly kind: "hitPointsWithDamageThreshold";
      readonly hitPoints: Hp;
      readonly damageThreshold: DamageAmount;
    }
  | {
      readonly kind: "tableResolved";
    };
/** Whether a spell sets the object on fire: never one that is worn or carried. */
export type BattleObjectIgnitionDisposition =
  | { readonly kind: "flammableUnattended" }
  | { readonly kind: "notFlammable" }
  | { readonly kind: "wornOrCarried" };
/**
 * Whether an attack can set the object on fire. Some monsters' attacks also
 * light what is worn or carried, so here the table says if such an object is
 * flammable, which a spell's `BattleObjectIgnitionDisposition` leaves out.
 */
export type BattleObjectFlammability =
  | Exclude<BattleObjectIgnitionDisposition, { readonly kind: "wornOrCarried" }>
  | { readonly kind: "flammableWornOrCarried" };
export type BattleObjectDamageComponent = {
  readonly damageType: DamageType;
  readonly rolledDamage: DamageAmount;
};
export type BattleObjectDamageOutcome =
  | {
      readonly kind: "hitPoints";
      readonly objectId: BattleObjectId;
      readonly components: ReadonlyNonEmptyArray<BattleObjectDamageComponent>;
      readonly rolledDamage: DamageAmount;
      readonly damageAfterImmunities: DamageAmount;
      readonly damageThreshold: DamageAmount | null;
      readonly effectiveDamage: DamageAmount;
      readonly priorHitPoints: Hp;
      readonly nextHitPoints: Hp;
      readonly destroyed: boolean;
    }
  | {
      readonly kind: "tableResolved";
      readonly objectId: BattleObjectId;
      readonly components: ReadonlyNonEmptyArray<BattleObjectDamageComponent>;
      readonly rolledDamage: DamageAmount;
    };
export type BattleObjectIgnitionOutcome = {
  readonly kind: "startsBurning";
  readonly objectId: BattleObjectId;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
/**
 * What finished work did that the state does not record: damaged, ignited and
 * dropped objects, and the creatures its hits pushed or pulled. Interrupted
 * work keeps a Reaction's outcomes until it resolves.
 */
export type BattleObjectOutcomeAccumulation =
  | {
      readonly objectDamages: ReadonlyNonEmptyArray<BattleObjectDamageOutcome>;
      readonly objectIgnitions?: ReadonlyNonEmptyArray<BattleObjectIgnitionOutcome>;
      readonly droppedObjects?: readonly BattleDroppedObjectOutcome[];
      readonly shovePushes?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
    }
  | {
      readonly objectDamages?: ReadonlyNonEmptyArray<BattleObjectDamageOutcome>;
      readonly objectIgnitions: ReadonlyNonEmptyArray<BattleObjectIgnitionOutcome>;
      readonly droppedObjects?: readonly BattleDroppedObjectOutcome[];
      readonly shovePushes?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
    }
  | {
      readonly objectDamages?: ReadonlyNonEmptyArray<BattleObjectDamageOutcome>;
      readonly objectIgnitions?: ReadonlyNonEmptyArray<BattleObjectIgnitionOutcome>;
      readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
      readonly shovePushes?: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
    }
  | {
      readonly objectDamages?: ReadonlyNonEmptyArray<BattleObjectDamageOutcome>;
      readonly objectIgnitions?: ReadonlyNonEmptyArray<BattleObjectIgnitionOutcome>;
      readonly droppedObjects?: readonly BattleDroppedObjectOutcome[];
      readonly shovePushes: ReadonlyNonEmptyArray<BattleShovePushOutcome>;
    };
export type BattleAreaDamageObjectIgnitionFact = {
  readonly objectId: BattleObjectId;
  readonly disposition: BattleObjectIgnitionDisposition;
};
export type BattleAreaDamageNonmagicalUnattendedObjectDamageFact = {
  readonly objectId: BattleObjectId;
  readonly disposition: BattleObjectDamageDisposition;
};
export type BattleDroppedObjectSource =
  | {
      readonly kind: "spell";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "companionDisappearance";
      readonly ownerId: CombatantId;
      readonly companionId: CombatantId;
    }
  | {
      readonly kind: "druidWildShape";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly formExecutionRef: BattleStatBlockExecutionScopeRef;
    }
  | { readonly kind: "attackWeaponChange" }
  | {
      /** SRD 5.2.1 "Thrown": the weapon left its owner's hand in an attack. */
      readonly kind: "thrownWeaponAttack";
      readonly procedureRef: BattleAttackProcedureExecutionRef;
    };
export type BattleGroundObjectState = {
  readonly positionId: BattleTablePositionId;
  readonly source: BattleDroppedObjectSource;
};
/**
 * Where one of a creature's objects is instead of where its loadout puts it:
 * lying on the ground, or sheathed or stowed.
 */
export type BattleObjectCustody =
  | ({ readonly kind: "onGround" } & BattleGroundObjectState)
  | { readonly kind: "stowed" };
declare const battleActorObjectCustodyNonEmpty: unique symbol;
export type BattleActorObjectCustody = ReadonlyMap<
  BattleObjectId,
  BattleObjectCustody
> & {
  readonly [battleActorObjectCustodyNonEmpty]: true;
};
export type BattleDroppedObjectOutcome = {
  readonly kind: "objectDropped";
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
  readonly source: BattleDroppedObjectSource;
};
export type BattleDamageTypeChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "damageTypeChoice";
  readonly label: string;
  readonly choices: readonly DamageType[];
};
type BattleSpellTargetSpatialFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellTarget" }
>;
type BattlePointOriginSphereSpellTargetsSpatialFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellTargetsInPointOriginSphere" }
>;
type BattleKnownWillingSpellTargetSpatialFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellTargetKnownWilling" }
>;
type BattleSpellAddresseeSpatialFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellTargetHearsAndUnderstandsCaster" }
>;
export type BattleSpellTargetAllocationSpatialFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind: "spellTarget" | "damageSourceWithinReactionRange";
  }
>;
type BattleFallingCreatureTargetSpatialFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "fallingCreatureTargetWithinRange" }
>;
export type BattleSpellTargetListSpatialFact =
  | BattleSpellTargetSpatialFact
  | BattlePointOriginSphereSpellTargetsSpatialFact
  | BattleKnownWillingSpellTargetSpatialFact
  | BattleSpellAddresseeSpatialFact
  | BattleFallingCreatureTargetSpatialFact;
export type BattleSpellTargetAllocationHole =
  BattleDamageTakenReactionRequests & {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "spellTargetAllocation";
    readonly label: string;
    readonly allocationCount: number;
    readonly choices: readonly CombatantId[];
    readonly requiresTableSpatialFact: true;
    readonly spellTargetSpatialFactRequest: {
      readonly casterId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly rangeFeet: MovementFeet;
      readonly visibility: "requiresSight";
      /** As in {@link BattleSpellTargetSpatialFactRequest}, for each target. */
      readonly asksForCover?: true;
      readonly requiresExactDistance?: true;
      readonly requiresEnemyProximityQualification?: true;
      /**
       * A readied spell is being released: an allocation to nobody ends the
       * release, as in {@link BattleSpellTargetSpatialFactRequest}.
       */
      readonly endsReactionIfImpossible?: true;
    };
  };
export type BattleSpellTargetListHole = BattleDamageTakenReactionRequests & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "spellTargetList";
  readonly label: string;
  /** 0 when choosing no creature is a choice (Sculpt Spells). */
  readonly minTargets: 0 | 1;
  readonly maxTargets: number;
  readonly spatialTargeting:
    | { readonly kind: "individualTargets" }
    | {
        readonly kind: "pointOriginSphere";
        readonly radiusFeet: MovementFeet;
      };
  readonly choices: readonly CombatantId[];
  readonly requiresTableSpatialFact: true;
  readonly spellTargetSpatialFactRequest?: {
    readonly casterId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly rangeFeet: MovementFeet;
    readonly visibility: "requiresSight" | "notSpecifiedByProcedure";
    /** As in {@link BattleSpellTargetSpatialFactRequest}, for each target. */
    readonly asksForCover?: true;
    readonly requiresExactDistance?: true;
    readonly requiresEnemyProximityQualification?: true;
  };
  readonly requiresKnownWillingTargets?: true;
  /** The spell speaks to its target, which must hear and understand the caster. */
  readonly targetHearingFactRequest?: BattleChosenTargetFactRequest<"spellTargetHearsAndUnderstandsCaster">;
  /** The spell always covers its caster (Pass without Trace): the answer names it too. */
  readonly requiresCasterAmongTargets?: true;
  readonly relationshipFactRequest?: BattleSpellTargetListRelationshipFactRequest;
  /** Feather Fall: the creature is within range as it falls. */
  readonly targetSpatialFactRequest?: BattleChosenTargetFactRequest<"fallingCreatureTargetWithinRange">;
  /** Present when the chosen creatures must be ones the caster sees (Sculpt Spells). */
  readonly targetSightRequest?: BattleTargetSightRequest;
  /**
   * Present for a point-origin Sphere: one fact with the table's `areaId` for the
   * Sphere and the `targetIds` of every chosen creature in it.
   */
  readonly sphereTargetsFactRequest?: Omit<
    BattlePointOriginSphereSpellTargetsSpatialFact,
    "areaId" | "targetIds"
  >;
};
export type BattleAttackRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "attackRoll" }
> & {
  readonly label: string;
  readonly attack: SupportedAttackActionOption;
  readonly attackBonus: AttackBonus;
  readonly rollMode?: AttackRollMode;
  /** The roll modifier effects that reach this roll, when any does. */
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
  readonly forfeitsAdvantage?: true;
  readonly ongoingFeatureActivations?: ReadonlyNonEmptyArray<AttackRollFeatureActivation>;
  readonly missToHitReplacements?: ReadonlyNonEmptyArray<AttackRollMissToHitReplacement>;
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
  readonly relationshipFactRequest?: BattleAttackRollRelationshipFactRequest;
} & BattleD20TestAddedDieHoleOptions;
export type AttackRollFeatureActivation = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly rollMode: (typeof ATTACK_ROLL_FEATURE_ACTIVATION_MODES)[number];
};
export type AttackRollMissToHitReplacement = {
  readonly procedureRef: BattleProcedureExecutionRef;
};
export type BattleSpellAttackRerollOption = {
  readonly effectKind: "missed_spell_attack_reroll";
  readonly label: string;
  readonly sorceryPointCost: ResourceCount;
};
/**
 * Seeking Spell's decision on a missed spell attack roll. It rerolls the whole
 * roll, so it has no chosen-die form.
 */
export type BattleSpellAttackRerollDecision = Exclude<
  BattleD20TestRollRerollDecision<BattleSpellAttackRerollOption["effectKind"]>,
  { readonly kind: "rerollRolledDie" }
>;
export const D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND =
  "d20_test_natural_one_reroll";
export type BattleD20TestNaturalOneRerollOption = {
  readonly effectKind: typeof D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND;
  readonly label: string;
};
export type BattleD20TestRoll = D20TestRoll;
export type BattleD20TestMultipleRoll = Extract<
  BattleD20TestRoll,
  { readonly tag: "multiple" }
>;
export type BattleD20TestRolledDieKey = D20TestRolledDieKey;
export type BattleD20TestRollReplacement = AttackRollResult;
export type BattleD20TestRolledDieRollReplacement = {
  readonly die: BattleD20TestRolledDieKey;
  /** The final pair: only the chosen die may differ from the preceding roll. */
  readonly result: Omit<BattleD20TestRollReplacement, "d20TestRoll"> & {
    readonly d20TestRoll: BattleD20TestMultipleRoll;
  };
};
/**
 * A decision on one D20 Test reroll source after a roll: decline it, replace
 * the roll, or (under Advantage or Disadvantage) replace one rolled die.
 * `EffectKind` names the source.
 */
export type BattleD20TestRollRerollDecision<EffectKind extends string> =
  | {
      readonly kind: "decline";
      readonly effectKind: EffectKind;
    }
  | {
      readonly kind: "reroll";
      readonly effectKind: EffectKind;
      readonly replacement: BattleD20TestRollReplacement;
    }
  | {
      readonly kind: "rerollRolledDie";
      readonly effectKind: EffectKind;
      readonly replacement: BattleD20TestRolledDieRollReplacement;
    };
export type BattleD20TestNaturalOneRerollDecision =
  BattleD20TestRollRerollDecision<
    typeof D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND
  >;
export const HEROIC_INSPIRATION_REROLL_EFFECT_KIND =
  "heroic_inspiration_reroll";
export type BattleHeroicInspirationRerollOption = {
  readonly effectKind: typeof HEROIC_INSPIRATION_REROLL_EFFECT_KIND;
  readonly label: string;
};
export type BattleHeroicInspirationRerollDecision =
  BattleD20TestRollRerollDecision<typeof HEROIC_INSPIRATION_REROLL_EFFECT_KIND>;
export const D20_TEST_DIE_MINIMUM_EFFECT_KIND = "d20_test_die_minimum";
/** What a roller may decide on an offered d20 minimum. */
export const D20_TEST_DIE_MINIMUM_DECISION_KINDS = ["use", "decline"] as const;
/**
 * A d20 minimum the roller may use on this D20 Test: a d20 that shows less
 * than `minimumDieFace` counts as that face. The table's totals count it.
 */
export type BattleD20TestDieMinimumOption = {
  readonly effectKind: typeof D20_TEST_DIE_MINIMUM_EFFECT_KIND;
  readonly label: string;
  readonly minimumDieFace: Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "d20TestDieMinimum" }
  >["dieMinimum"]["minimumDieFace"];
};
/**
 * The roller's decision on an offered d20 minimum. When it is used, every
 * total the fill reports (the roll and each reroll) counts each d20 below the
 * minimum as the minimum.
 */
export type BattleD20TestDieMinimumDecision = {
  readonly kind: (typeof D20_TEST_DIE_MINIMUM_DECISION_KINDS)[number];
  readonly effectKind: typeof D20_TEST_DIE_MINIMUM_EFFECT_KIND;
};
/** One reroll source's decision on an ability check's d20, named by its effect kind. */
export type BattleAbilityCheckD20TestRerollDecision =
  | BattleD20TestNaturalOneRerollDecision
  | BattleHeroicInspirationRerollDecision;
/** An ability check's D20 Test reroll decisions in the order the roller made them. */
export type BattleAbilityCheckD20TestRerollDecisions = readonly [
  BattleAbilityCheckD20TestRerollDecision,
  ...BattleAbilityCheckD20TestRerollDecision[],
];
/** One reroll source's decision on an attack roll's d20, named by its effect kind. */
export type BattleAttackRollD20TestRerollDecision =
  | BattleD20TestNaturalOneRerollDecision
  | BattleHeroicInspirationRerollDecision
  | BattleSpellAttackRerollDecision;
/**
 * An attack roll's D20 Test reroll decisions in the order the roller made
 * them. Each decision applies to the roll as the decisions before it left it.
 * A source that rerolls is used; a source that declines may decide again on a
 * later roll (ASSUMPTIONS.md A55).
 */
export type BattleAttackRollD20TestRerollDecisions = readonly [
  BattleAttackRollD20TestRerollDecision,
  ...BattleAttackRollD20TestRerollDecision[],
];
export type BattleD20TestOutcomeReplacement = {
  readonly succeeded: boolean;
  readonly d20TestRoll: BattleD20TestRoll;
};
export type BattleD20TestRolledDieOutcomeReplacement = {
  readonly die: BattleD20TestRolledDieKey;
  /** The table's outcome and final pair after replacing the chosen die. */
  readonly result: Omit<BattleD20TestOutcomeReplacement, "d20TestRoll"> & {
    readonly d20TestRoll: BattleD20TestMultipleRoll;
  };
};
export type BattleD20TestDieReplacement = D20Roll;
/**
 * A decision on one D20 Test reroll source after a roll whose success the
 * table rules (a saving throw): decline it, replace the roll, or (under
 * Advantage or Disadvantage) replace one rolled die. Each replacement states
 * the new roll and whether it succeeds. `EffectKind` names the source.
 */
export type BattleD20TestOutcomeRerollDecision<EffectKind extends string> =
  | {
      readonly kind: "decline";
      readonly effectKind: EffectKind;
    }
  | {
      readonly kind: "reroll";
      readonly effectKind: EffectKind;
      readonly replacement: BattleD20TestOutcomeReplacement;
    }
  | {
      readonly kind: "rerollRolledDie";
      readonly effectKind: EffectKind;
      readonly replacement: BattleD20TestRolledDieOutcomeReplacement;
    };
export type BattleD20TestNaturalOneRerollOutcomeDecision =
  BattleD20TestOutcomeRerollDecision<
    typeof D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND
  >;
export type BattleHeroicInspirationOutcomeRerollDecision =
  BattleD20TestOutcomeRerollDecision<
    typeof HEROIC_INSPIRATION_REROLL_EFFECT_KIND
  >;
export const FAILED_SAVING_THROW_REROLL_EFFECT_KIND =
  "failed_saving_throw_reroll";
/**
 * A reroll of a saving throw that stands failed, with a bonus on the new roll
 * (Indomitable). The hole offers it to one roller at a time.
 */
export type BattleFailedSavingThrowRerollOption = {
  readonly effectKind: typeof FAILED_SAVING_THROW_REROLL_EFFECT_KIND;
  readonly label: string;
  /** The creature whose failed saving throw it rerolls. */
  readonly rollerId: CombatantId;
  /**
   * What the new roll adds on top of the saving throw's own modifiers: the
   * level of the class the feature names. The table adds it when it rules the
   * new roll.
   */
  readonly bonus: ClassLevel;
};
export const FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND =
  "failed_saving_throw_reaction_reroll";
/**
 * A Reaction another creature, or the roller itself, can take to have a saving
 * throw that stands failed rerolled; the new roll has Advantage (Countercharm).
 * The hole offers one for each creature that could take it.
 */
export type BattleFailedSavingThrowReactionRerollOption = {
  readonly effectKind: typeof FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND;
  readonly label: string;
  /** The creature that takes the Reaction. */
  readonly reactorId: CombatantId;
  /** The creature whose failed saving throw is rerolled. */
  readonly rollerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  /** How near the roller must be to a reactor that isn't the roller. */
  readonly rangeFeet: MovementFeet;
  /**
   * `required` when the reactor isn't the roller: the engine has no
   * positions, so the decision states that the roller is within range.
   */
  readonly reactorWithinRangeFact: "required" | "notRequired";
  /**
   * The mode of the new roll: Advantage, unless a Disadvantage on the save
   * cancels it.
   */
  readonly newRollMode: "advantage" | "normal";
};
/**
 * The decision on a failed saving throw Reaction reroll: no one takes it, or a
 * reactor takes its Reaction and the new roll replaces the save. A reactor
 * that isn't the roller states that the roller is within its range.
 */
export type BattleFailedSavingThrowReactionRerollDecision =
  | {
      readonly kind: "decline";
      readonly effectKind: typeof FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND;
    }
  | {
      readonly kind: "reroll";
      readonly effectKind: typeof FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND;
      readonly reactorId: CombatantId;
      readonly reactorWithinRange?: true;
      readonly replacement: BattleD20TestOutcomeReplacement;
    };
/**
 * A failed saving throw reroll's decision. Under Advantage or Disadvantage it
 * rerolls one chosen die; each replacement states the new roll and the
 * table's ruling with the bonus.
 */
export type BattleFailedSavingThrowRerollDecision =
  BattleD20TestOutcomeRerollDecision<
    typeof FAILED_SAVING_THROW_REROLL_EFFECT_KIND
  >;
export const FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND =
  "failed_saving_throw_success";
/**
 * A creature's choice to succeed on a saving throw that stands failed
 * (Legendary Resistance). The hole offers it to one creature at a time.
 */
export type BattleFailedSavingThrowSuccessOption = {
  readonly effectKind: typeof FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND;
  readonly label: string;
  /** The creature that failed the saving throw. */
  readonly rollerId: CombatantId;
};
/** Whether a creature spends a use to succeed on the saving throw it failed. */
export type BattleFailedSavingThrowSuccessDecision = {
  readonly kind: "decline" | "succeed";
};
export const BARDIC_INSPIRATION_DIE_EFFECT_KIND = "bardic_inspiration_die";
/**
 * The Bardic Inspiration die a creature holds, offered on its D20 Test that
 * stands failed. The hole offers it to one roller at a time.
 */
export type BattleBardicInspirationDieOption = {
  readonly effectKind: typeof BARDIC_INSPIRATION_DIE_EFFECT_KIND;
  readonly label: string;
  /** The creature that holds the die and rolled the D20 Test. */
  readonly rollerId: CombatantId;
  readonly dieSize: DamageDieSize;
};
export const D20_TEST_FEATURE_DIE_EFFECT_KIND = "d20_test_feature_die";
/**
 * A die the roller's own feature adds to its ability check or saving throw,
 * paid with a use of a resource: on one that stands failed (Tactical Mind),
 * or on any roll (Dark One's Own Luck).
 */
export type BattleD20TestFeatureDieOption = {
  readonly effectKind: typeof D20_TEST_FEATURE_DIE_EFFECT_KIND;
  readonly label: string;
  /** The creature whose test it adds to. */
  readonly rollerId: CombatantId;
  readonly dieSize: DamageDieSize;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly refundSpendOnStillFailed: boolean;
};
/**
 * A decision on one die a source may add to a D20 Test with a total (an
 * ability check) that stands failed: decline it, or add the number rolled.
 * The engine judges the new total. `EffectKind` names the source.
 */
export type BattleD20TestAddedDieDecision<EffectKind extends string> =
  | {
      readonly kind: "decline";
      readonly effectKind: EffectKind;
    }
  | {
      readonly kind: "addDie";
      readonly effectKind: EffectKind;
      readonly dieRoll: DieRollResult;
    };
/**
 * A decision on one die a source may add to a D20 Test whose success the
 * table rules (a saving throw): decline it, or add the number rolled and
 * state the table's ruling with the die added.
 */
export type BattleD20TestOutcomeAddedDieDecision<EffectKind extends string> =
  | {
      readonly kind: "decline";
      readonly effectKind: EffectKind;
    }
  | {
      readonly kind: "addDie";
      readonly effectKind: EffectKind;
      readonly dieRoll: DieRollResult;
      readonly succeeded: boolean;
    };
type BattleD20TestFeatureDieDecision<Decision> = Decision & {
  readonly procedureRef: BattleProcedureExecutionRef;
};
/** One source's decision on a die added to an ability check, named by its effect kind. */
export type BattleAbilityCheckAddedDieDecision =
  | BattleD20TestAddedDieDecision<typeof BARDIC_INSPIRATION_DIE_EFFECT_KIND>
  | BattleD20TestFeatureDieDecision<
      BattleD20TestAddedDieDecision<typeof D20_TEST_FEATURE_DIE_EFFECT_KIND>
    >;
/**
 * An ability check's added-die decisions in the order the roller made them,
 * each on the check as the decisions before it left it (ASSUMPTIONS.md A68).
 */
export type BattleAbilityCheckAddedDieDecisions = readonly [
  BattleAbilityCheckAddedDieDecision,
  ...BattleAbilityCheckAddedDieDecision[],
];
/** One source's decision on a die added to a rolled outcome, named by its effect kind. */
export type BattleRolledOutcomeAddedDieDecision =
  | BattleD20TestOutcomeAddedDieDecision<
      typeof BARDIC_INSPIRATION_DIE_EFFECT_KIND
    >
  | BattleD20TestFeatureDieDecision<
      BattleD20TestOutcomeAddedDieDecision<
        typeof D20_TEST_FEATURE_DIE_EFFECT_KIND
      >
    >;
/** A rolled outcome's added-die decisions in the order the roller made them. */
export type BattleRolledOutcomeAddedDieDecisions = readonly [
  BattleRolledOutcomeAddedDieDecision,
  ...BattleRolledOutcomeAddedDieDecision[],
];
/** One reroll source's decision on a rolled outcome's d20, named by its effect kind. */
export type BattleRolledOutcomeD20TestRerollDecision =
  | BattleD20TestNaturalOneRerollOutcomeDecision
  | BattleHeroicInspirationOutcomeRerollDecision
  | BattleFailedSavingThrowRerollDecision
  | BattleFailedSavingThrowReactionRerollDecision;
/**
 * A rolled outcome's D20 Test reroll decisions in the order the roller made
 * them, as on an attack roll (ASSUMPTIONS.md A55).
 */
export type BattleRolledOutcomeD20TestRerollDecisions = readonly [
  BattleRolledOutcomeD20TestRerollDecision,
  ...BattleRolledOutcomeD20TestRerollDecision[],
];
/**
 * A decision on one D20 Test reroll source after a bare d20 roll (a Death
 * Saving Throw): decline it or replace the die.
 */
export type BattleD20TestDieRerollDecision<EffectKind extends string> =
  | {
      readonly kind: "decline";
      readonly effectKind: EffectKind;
    }
  | {
      readonly kind: "reroll";
      readonly effectKind: EffectKind;
      readonly replacement: BattleD20TestDieReplacement;
    };
export type BattleD20TestNaturalOneRerollDieDecision =
  BattleD20TestDieRerollDecision<
    typeof D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND
  >;
export type BattleHeroicInspirationDieRerollDecision =
  BattleD20TestDieRerollDecision<typeof HEROIC_INSPIRATION_REROLL_EFFECT_KIND>;
/**
 * A failed saving throw reroll's decision on a Death Saving Throw's d20: the
 * engine adds the reroll's bonus to the new d20 and judges the result.
 */
export type BattleFailedSavingThrowDieRerollDecision =
  BattleD20TestDieRerollDecision<typeof FAILED_SAVING_THROW_REROLL_EFFECT_KIND>;
/** One reroll source's decision on a Death Saving Throw's d20. */
export type BattleDeathSavingThrowD20TestRerollDecision =
  | BattleD20TestNaturalOneRerollDieDecision
  | BattleHeroicInspirationDieRerollDecision
  | BattleFailedSavingThrowDieRerollDecision;
/** A Death Saving Throw's D20 Test reroll decisions in the order the roller made them. */
export type BattleDeathSavingThrowD20TestRerollDecisions = readonly [
  BattleDeathSavingThrowD20TestRerollDecision,
  ...BattleDeathSavingThrowD20TestRerollDecision[],
];
/**
 * A source's decision on a die added to a Death Saving Throw: the engine adds
 * the number rolled to the d20 and judges the result (ASSUMPTIONS.md A69).
 */
export type BattleDeathSavingThrowAddedDieDecision =
  | BattleD20TestAddedDieDecision<typeof BARDIC_INSPIRATION_DIE_EFFECT_KIND>
  | BattleD20TestFeatureDieDecision<
      BattleD20TestAddedDieDecision<typeof D20_TEST_FEATURE_DIE_EFFECT_KIND>
    >;
/** A Death Saving Throw's added-die decisions in the order the roller made them. */
export type BattleDeathSavingThrowAddedDieDecisions = readonly [
  BattleDeathSavingThrowAddedDieDecision,
  ...BattleDeathSavingThrowAddedDieDecision[],
];
/**
 * A source's decision on a die added to an attack roll that misses: the
 * engine adds the number rolled to the total and judges the hit. The d20
 * stays, so a die can't turn a 1 into a hit or make a Critical Hit.
 */
export type BattleAttackRollAddedDieDecision = BattleD20TestAddedDieDecision<
  typeof BARDIC_INSPIRATION_DIE_EFFECT_KIND
>;
/** An attack roll's added-die decisions in the order the roller made them. */
export type BattleAttackRollAddedDieDecisions = readonly [
  BattleAttackRollAddedDieDecision,
  ...BattleAttackRollAddedDieDecision[],
];
export type BattleSpellDamageRerollOption = {
  readonly effectKind: "damage_dice_reroll";
  readonly label: string;
  readonly sorceryPointCost: ResourceCount;
  readonly maximumSelectedDice: number;
};
export type BattleSpellDamageDieReroll = {
  readonly original: DieRollResult;
  readonly replacement: DieRollResult;
};
export type BattleSpellDamageRerollDecision = {
  readonly kind: "reroll";
  readonly effectKind: "damage_dice_reroll";
  readonly dice: readonly [
    BattleSpellDamageDieReroll,
    ...BattleSpellDamageDieReroll[],
  ];
};
export type BattleSpellAttackRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "attackRoll" }
> & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly attackBonus: AttackBonus;
  readonly rollMode?: AttackRollMode;
  /** The roll modifier effects that reach this roll, when any does. */
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
  readonly ongoingFeatureActivations?: ReadonlyNonEmptyArray<AttackRollFeatureActivation>;
  readonly missToHitReplacements?: ReadonlyNonEmptyArray<AttackRollMissToHitReplacement>;
  readonly spellAttackRerolls?: readonly BattleSpellAttackRerollOption[];
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
} & BattleD20TestAddedDieHoleOptions;
export type BattleCunningStrikeOptionSelection = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly optionId: CunningStrikeOptionSelectionId;
};
export type BattleCunningStrikeOption = BattleCunningStrikeOptionSelection & {
  readonly sourceDamageRiderProcedureRef: BattleProcedureExecutionRef;
  readonly dieCost: {
    readonly dice: 1;
    readonly dieSize: 6;
  };
};
/**
 * The Cunning Strike effect a creature adds to the Sneak Attack it took at a
 * hit, asked before the damage roll since the effect's die cost is removed
 * before rolling (SRD 5.2.1 "Level 5: Cunning Strike").
 */
export type BattleCunningStrikeOptionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "cunningStrikeOption";
  readonly label: string;
  /** The creature whose Sneak Attack it is, who decides. */
  readonly actorId: CombatantId;
  readonly options: ReadonlyNonEmptyArray<BattleCunningStrikeOption>;
};
/** The Cunning Strike effect added, or none. */
export type BattleCunningStrikeOptionChoice =
  | { readonly kind: "decline" }
  | {
      readonly kind: "use";
      readonly option: BattleCunningStrikeOptionSelection;
    };
export type BattleCunningStrikeOptionFill = {
  readonly kind: "cunningStrikeOption";
  readonly holeId: BattleHoleId;
  readonly value: BattleCunningStrikeOptionChoice;
};
export type BattleDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly attack: SupportedAttackActionOption;
  readonly critical: boolean;
  /** The dice to roll, group by group as the fill's `value` gives them. */
  readonly damageDice: {
    readonly groups: readonly Pick<DiceExpr, "dice" | "dieSize">[];
  };
  readonly attackDamageRiders?: readonly AttackDamageRider[];
  readonly spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[];
  readonly spellTargetDamageRiders?: readonly SpellTargetDamageRider[];
  readonly weaponDamageDiceRollChoiceProcedureRefs?: readonly BattleProcedureExecutionRef[];
  readonly attackDamageDieFloorChoiceProcedureRefs?: AttackDamageDieFloorChoiceProcedureRefs;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoice;
  /**
   * The ability modifiers the casters' features can add to the roll groups
   * that are a spell's own damage (a smite's, Divine Favor's, Hex's).
   */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
};
type BattleSpellDamageRollContext = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly critical: boolean;
};
export type BattleSpellDamageRollHole = BattleSpellDamageRollContext & {
  readonly spellTargetDamageRiders?: readonly SpellTargetDamageRider[];
  readonly spellDamageRerolls?: readonly BattleSpellDamageRerollOption[];
  /** The ability modifiers the caster's features can add to this roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  readonly allocatedDamageDice?: never;
};
export type BattleAllocatedSpellDamageRollHole =
  BattleSpellDamageRollContext & {
    readonly allocatedDamageDice: {
      readonly groups: readonly {
        readonly targetId: CombatantId;
        readonly dice: number;
        readonly dieSize: number;
      }[];
    };
    /**
     * The ability modifiers the caster's features can add to one target's
     * roll (one Magic Missile dart), by the target's group index.
     */
    readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
    /** The extra dice of the caster's curses on the creatures it damages. */
    readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
  };
export type BattleGrantedAreaSaveDamageActionDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly grantedAreaSaveDamageAction: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly damageType: DamageType;
    readonly expr: {
      readonly dice: GrantedAreaSaveDamageActionSpellInvocation["damageDice"];
      readonly dieSize:
        | GrantedAreaSaveDamageActionSpellInvocation["damageDieSize"]
        | RepeatableAreaSaveDamageSpellInvocation["damageDieSize"];
    };
  };
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattleGlyphExplosiveRuneDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly glyphExplosiveRune: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly effectRef: BattleEffectExecutionRef;
    readonly damage: {
      readonly expr: DiceExpr;
    };
  };
  /** The modifiers the glyph's caster can add to the rune's damage roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattleSpellDamageReductionRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly spellDamageReduction: SpellDamageReductionRoll;
};
export type BattleSourceDamageRollPenaltyRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly sourceDamageRollPenalty: SourceDamageRollPenaltyRoll;
};
export type BattleDuplicateHitInterceptionRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly duplicateHitInterceptionRoll: {
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly remainingDuplicates: DuplicateHitInterceptionCount;
    readonly dieSize: 6;
    readonly successAtLeast: 3;
  };
};
/** A question about an effect that outlives its source names no source. */
type NoEffectSource = {
  readonly sourceProcedureRef?: never;
  readonly sourceCombatantId?: never;
};
/** What sets off damage at the start of a turn, and who caused it. */
export type SpellTurnStartDamageOrigin =
  | (BattleActiveEffectSource & {
      readonly trigger:
        | {
            readonly kind: "condition";
            readonly conditions: ReadonlyNonEmptyArray<Condition>;
          }
        | {
            readonly kind: "saveToEnd";
            readonly ability: Ability;
            readonly dc: DcSource;
          }
        | { readonly kind: "attachedMonster" }
        | { readonly kind: "smotheringGrapple" };
    })
  | (NoEffectSource & { readonly trigger: { readonly kind: "burning" } });
export type BattleSpellTurnStartDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly spellTurnStartDamage: SpellTurnStartDamageOrigin & {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly damage: SpellTurnStartDamage;
  };
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
/**
 * The roll for a creature's behavior on the turn it is starting, or, when that
 * roll has it move in a random direction, the roll for the direction.
 */
export type BattleRolledTurnBehaviorRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly rolledTurnBehavior: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly roll: RolledTurnBehaviorRoll;
  };
};
export type BattleSpellTurnEndDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly spellTurnEndDamage: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly damage: SpellTurnEndDamage;
  };
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
/** The Hit Points an open wound loses its creature at the start of its turn. */
export type BattleWoundHitPointLossRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly woundHitPointLoss: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly expr: DiceExpr;
  };
};
/**
 * The roll at the end of a creature's turn for whether its spell takes it to
 * the Ethereal Plane.
 */
export type BattleTurnEndEtherealPhaseRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly turnEndEtherealPhase: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly roll: TurnEndEtherealPhaseRoll;
  };
};
export type BattleMeleeHitRetaliatoryDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly meleeHitRetaliatoryDamage: {
    /** The creature that hit, which takes the damage. */
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly damage: SpellMeleeHitRetaliatoryDamage;
  };
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattlePhantasmDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly phantasmDamage: {
    /** The creature that perceives the phantasm, which takes the damage. */
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly damage: SpellPhantasmFacts["damage"];
  };
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the target. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattleSpellTurnStartSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly spellTurnStartSave: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly save: SpellTurnStartDamageSave | SpellTurnStartDodgeSave;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleStagedConditionRepeatSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly stagedConditionRepeatSave: {
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly save: SpellConditionRepeatSave;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleDamageOccurrenceSource =
  | { readonly kind: "untrackedDamage" }
  | {
      readonly kind: "spellTurnEndDamage";
      readonly effectRef: BattleEffectExecutionRef;
    };
export type BattleSaveGatedConditionRepeatSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly damageOccurrence: BattleDamageOccurrenceSource;
  readonly saveGatedConditionRepeatSave: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly save: SpellConditionRepeatSave;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleConditionCountedEndTurnSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly conditionCountedEndTurnSave: {
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly conditions: ReadonlyNonEmptyArray<Condition>;
    readonly save: SpellConditionRepeatSave;
    readonly successes: number;
    readonly failures: number;
    readonly successThreshold: number;
    readonly failureThreshold: number;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattlePersistentAreaSaveConditionTrigger =
  | "entersArea"
  | "endsTurnInArea";
export type BattlePersistentAreaSaveConditionSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly persistentAreaSaveCondition: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattlePersistentAreaSaveConditionTrigger;
    readonly save: {
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
    };
  };
  readonly ability: Extract<Ability, "dex">;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattlePersistentAreaSaveConditionEscapeTrigger =
  | "entersArea"
  | "startsTurnInArea";
export type BattlePersistentAreaSaveConditionEscapeSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly persistentAreaSaveConditionEscape: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattlePersistentAreaSaveConditionEscapeTrigger;
    readonly save: {
      readonly ability: Extract<Ability, "dex">;
      readonly dc: DcSource;
    };
  };
  readonly ability: Extract<Ability, "dex">;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattlePersistentAreaSaveCompositeTrigger =
  | "entersArea"
  | "startsTurnInArea";
export type BattleStationaryPersistentAreaSaveDamageTrigger =
  | "appearsInArea"
  | "entersArea"
  | "endsTurnInArea";
export type BattleTranslatingPersistentAreaSaveDamageTrigger =
  | "appearsInArea"
  | "movesIntoSpace"
  | "entersArea"
  | "endsTurnInArea";
export type BattlePersistentAreaSaveCompositeSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly persistentAreaSaveComposite: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattlePersistentAreaSaveCompositeTrigger;
    readonly save: {
      readonly ability: PersistentAreaSaveCompositeHazard["ability"];
      readonly dc: DcSource;
    };
  };
  readonly ability: PersistentAreaSaveCompositeHazard["ability"];
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleStationaryPersistentAreaSaveDamageSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly persistentAreaSaveDamage: {
    readonly topology: "stationary";
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattleStationaryPersistentAreaSaveDamageTrigger;
    readonly save: {
      readonly ability: Extract<Ability, "con" | "str" | "dex">;
      readonly dc: DcSource;
    };
  };
  readonly ability: Extract<Ability, "con" | "str" | "dex">;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleTranslatingPersistentAreaSaveDamageSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly persistentAreaSaveDamage: {
    readonly topology: "translating";
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattleTranslatingPersistentAreaSaveDamageTrigger;
    readonly save: {
      readonly ability: Extract<Ability, "con">;
      readonly dc: DcSource;
    };
  };
  readonly ability: Extract<Ability, "con">;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleStationaryPersistentAreaSaveDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly persistentAreaSaveDamage: {
    readonly topology: "stationary";
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattleStationaryPersistentAreaSaveDamageTrigger;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: Extract<
        DamageType,
        "piercing" | "bludgeoning" | "fire"
      >;
    };
  };
  readonly critical: false;
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattleTranslatingPersistentAreaSaveDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly persistentAreaSaveDamage: {
    readonly topology: "translating";
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattleTranslatingPersistentAreaSaveDamageTrigger;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: Extract<DamageType, "poison">;
    };
  };
  readonly critical: false;
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
/**
 * The occurrences that make a creature save against a persistent area attached
 * to its origin: the area moving into its space as the origin moves, entering
 * the area, and ending its turn there. The area's appearance gives no save.
 */
export type BattleOriginAttachedPersistentAreaSaveDamageTrigger = Exclude<
  BattleTranslatingPersistentAreaSaveDamageTrigger,
  "appearsInArea"
>;
type BattleOriginAttachedPersistentAreaSaveDamageFacts = {
  readonly topology: "originAttached";
  readonly targetId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger;
};
export type BattleOriginAttachedPersistentAreaSaveDamageSavingThrowOutcomeHole =
  {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "savingThrowOutcome";
    readonly label: string;
    readonly persistentAreaSaveDamage: BattleOriginAttachedPersistentAreaSaveDamageFacts & {
      readonly save: {
        readonly ability: Extract<Ability, "wis">;
        readonly dc: DcSource;
      };
    };
    readonly ability: Extract<Ability, "wis">;
    readonly dc: DcSource;
    readonly areaChoices: readonly [];
    readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
    readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
    readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
    readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  } & BattleSavingThrowAfterRollHoleOptions;
export type BattleOriginAttachedPersistentAreaSaveDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly persistentAreaSaveDamage: BattleOriginAttachedPersistentAreaSaveDamageFacts & {
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
  };
  readonly critical: false;
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
/**
 * The occurrences that make an enemy save against a manifestation that stays
 * where it appears: entering its area, and starting its turn there. Its
 * appearance gives no save.
 */
export type BattleSpatialManifestationPersistentAreaSaveDamageTrigger =
  | "entersArea"
  | "startsTurnInArea";
type BattleSpatialManifestationPersistentAreaSaveDamageFacts = {
  readonly topology: "spatialManifestation";
  readonly targetId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly trigger: BattleSpatialManifestationPersistentAreaSaveDamageTrigger;
};
export type BattleSpatialManifestationPersistentAreaSaveDamageSavingThrowOutcomeHole =
  {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "savingThrowOutcome";
    readonly label: string;
    readonly persistentAreaSaveDamage: BattleSpatialManifestationPersistentAreaSaveDamageFacts & {
      readonly save: {
        readonly ability: Extract<Ability, "dex">;
        readonly dc: DcSource;
      };
    };
    readonly ability: Extract<Ability, "dex">;
    readonly dc: DcSource;
    readonly areaChoices: readonly [];
    readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
    readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
    readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
    readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  } & BattleSavingThrowAfterRollHoleOptions;
/**
 * The dice of the caster's curses on a creature the manifestation damages. Its
 * own damage is a fixed amount, so there is no such roll without a curse.
 */
export type BattleSpatialManifestationPersistentAreaSaveDamageRollHole =
  Extract<
    RuntimeHole & { readonly label: string },
    { readonly kind: "rolledDice" }
  > & {
    readonly persistentAreaSaveDamage: BattleSpatialManifestationPersistentAreaSaveDamageFacts & {
      readonly damage: SpatialManifestationPersistentAreaDamage;
    };
    readonly critical: false;
    readonly spellTargetDamageRiders: readonly SpellCurseDamageRider[];
  };
/**
 * One strike of something a spell put in a space, at the start of a turn of
 * its caster. The strike asks for one creature's save, so it has no trigger to
 * tell apart.
 */
type BattleSourceTurnStrikePersistentAreaSaveDamageFacts = {
  readonly topology: "sourceTurnStrike";
  readonly targetId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly areaId: BattleAreaId;
};
export type BattleSourceTurnStrikePersistentAreaSaveDamageSavingThrowOutcomeHole =
  {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "savingThrowOutcome";
    readonly label: string;
    readonly persistentAreaSaveDamage: BattleSourceTurnStrikePersistentAreaSaveDamageFacts & {
      readonly save: {
        readonly ability: Extract<Ability, "dex">;
        readonly dc: DcSource;
      };
    };
    readonly ability: Extract<Ability, "dex">;
    readonly dc: DcSource;
    readonly areaChoices: readonly [];
    readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
    readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
    readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
    readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  } & BattleSavingThrowAfterRollHoleOptions;
export type BattleSourceTurnStrikePersistentAreaSaveDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly persistentAreaSaveDamage: BattleSourceTurnStrikePersistentAreaSaveDamageFacts & {
    readonly damage: SourceTurnStrikePersistentAreaDamage;
  };
  readonly critical: false;
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
/**
 * The occurrences that let a caster force a creature's save against the pack
 * they move: the pack coming within reach of it, entering the area around the
 * pack, and ending its turn there. The pack's appearance gives no save.
 */
export type BattleCasterMoveRepositionPersistentAreaSaveDamageTrigger = Exclude<
  BattleTranslatingPersistentAreaSaveDamageTrigger,
  "appearsInArea"
>;
type BattleCasterMoveRepositionPersistentAreaSaveDamageFacts = {
  readonly topology: "casterMoveReposition";
  readonly targetId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly trigger: BattleCasterMoveRepositionPersistentAreaSaveDamageTrigger;
};
export type BattleCasterMoveRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole =
  {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "savingThrowOutcome";
    readonly label: string;
    readonly persistentAreaSaveDamage: BattleCasterMoveRepositionPersistentAreaSaveDamageFacts & {
      readonly save: {
        readonly ability: Extract<Ability, "dex">;
        readonly dc: DcSource;
      };
    };
    readonly ability: Extract<Ability, "dex">;
    readonly dc: DcSource;
    readonly areaChoices: readonly [];
    readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
    readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
    readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
    readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  } & BattleSavingThrowAfterRollHoleOptions;
export type BattleCasterMoveRepositionPersistentAreaSaveDamageRollHole =
  Extract<
    RuntimeHole & { readonly label: string },
    { readonly kind: "rolledDice" }
  > & {
    readonly persistentAreaSaveDamage: BattleCasterMoveRepositionPersistentAreaSaveDamageFacts & {
      readonly damage: CasterMoveRepositionPersistentAreaDamage;
    };
    readonly critical: false;
    /** The modifiers the caster's features can add to this later roll. */
    readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
    /** The extra dice of the caster's curses on the creatures it damages. */
    readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
  };
export type BattleDirectionalPersistentAreaTrigger = "endsTurnInLine";
export type BattleDirectionalPersistentAreaSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly directionalPersistentArea: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly directionId: BattleLineDirectionId;
    readonly trigger: BattleDirectionalPersistentAreaTrigger;
    readonly save: {
      readonly ability: Extract<Ability, "str">;
      readonly dc: DcSource;
    };
    readonly pushDistanceFeet: MovementFeet;
  };
  readonly ability: Extract<Ability, "str">;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleDirectionalPersistentAreaDirectionChoiceHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "directionalPersistentAreaDirectionChoice";
  readonly label: string;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly directionId: BattleLineDirectionId;
  readonly requiresTableSpatialFact: true;
};
/**
 * The horizontal direction, as the table names it, that every creature in
 * `targetIds` must move in on its next turn.
 */
export type BattleDirectedMoveDirectionChoiceHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "directedMoveDirectionChoice";
  readonly label: string;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly targetIds: ReadonlyNonEmptyArray<CombatantId>;
  readonly requiresTableSpatialFact: true;
};
/** The save a creature makes once it has moved the way it was directed. */
export type BattleConditionDirectedMoveSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly conditionDirectedMoveSave: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly conditions: ReadonlyNonEmptyArray<Condition>;
    readonly save: SpellConditionRepeatSave;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleConditionEndTurnSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly conditionEndTurnSave: (
    | BattleActiveEffectSource
    | (NoEffectSource & { readonly effectRef: BattleEffectExecutionRef })
  ) & {
    readonly targetId: CombatantId;
    readonly conditions: ReadonlyNonEmptyArray<Condition>;
    readonly save: SpellConditionRepeatSave;
    /**
     * The table says whether the creature has line of sight to the source: it
     * makes the save only without it (Fear).
     */
    readonly onlyWithoutLineOfSightToSource?: true;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleTurnConstraintEndTurnSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly turnConstraintEndTurnSave: {
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly save: {
      readonly ability: Extract<Ability, "wis">;
      readonly dc: DcSource;
    };
  };
  readonly ability: Extract<Ability, "wis">;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleAbilityD20TestRollModeEndTurnSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly abilityD20TestRollModeEndTurnSave: {
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    /**
     * The ability whose D20 Tests the spell affects, or its attack rolls and
     * ability checks whatever their ability.
     */
    readonly affectedAbility: Ability | "attackRollsAndAbilityChecks";
    readonly save: SpellConditionRepeatSave;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleCollisionRepositionPersistentAreaSaveDamageTrigger =
  | "endsTurnWithinFiveFeetOfSphere"
  | "rammedBySphere";
export type BattlePersistentAreaSaveDamageRamMovementHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "movableZoneRamMovement";
  readonly label: string;
  readonly movableZone: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly maxMoveFeet: MovementFeet;
  };
  readonly requiresTableSpatialFact: true;
};
export type BattleMovableZoneRepositionMovementHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "movableZoneRepositionMovement";
  readonly label: string;
  readonly movableZone: {
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly maxMoveFeet: MovementFeet;
    /**
     * Where the move must end, when the spell says: in an unoccupied space its
     * caster sees (Conjure Animals). The fill then holds `casterSightFacts`.
     */
    readonly destination?: "unoccupiedSpaceCasterSees";
  };
  readonly requiresTableSpatialFact: true;
};
export type BattleCollisionRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole =
  {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "savingThrowOutcome";
    readonly label: string;
    readonly movableZone: {
      readonly targetId: CombatantId;
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly areaId: BattleAreaId;
      readonly trigger: BattleCollisionRepositionPersistentAreaSaveDamageTrigger;
      readonly save: {
        readonly ability: Extract<Ability, "dex">;
        readonly dc: DcSource;
      };
    };
    readonly ability: Extract<Ability, "dex">;
    readonly dc: DcSource;
    readonly areaChoices: readonly [];
    readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
    readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
    readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
    readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  } & BattleSavingThrowAfterRollHoleOptions;
export type BattleCollisionRepositionPersistentAreaSaveDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly movableZone: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattleCollisionRepositionPersistentAreaSaveDamageTrigger;
    readonly damage: SpellTurnStartDamage;
  };
  readonly critical: false;
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattleDirectedRepositionPersistentAreaSaveDamageTrigger =
  | "appearsInArea"
  | "areaMovesIntoSpace"
  | "entersArea"
  | "endsTurnInArea";
export type BattleDirectedRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole =
  {
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "savingThrowOutcome";
    readonly label: string;
    readonly movableZone: {
      readonly targetId: CombatantId;
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly areaId: BattleAreaId;
      readonly trigger: BattleDirectedRepositionPersistentAreaSaveDamageTrigger;
      readonly save: {
        readonly ability: Extract<Ability, "con">;
        readonly dc: DcSource;
      };
    };
    readonly ability: Extract<Ability, "con">;
    readonly dc: DcSource;
    readonly areaChoices: readonly [];
    readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
    readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
    readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
    readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  } & BattleSavingThrowAfterRollHoleOptions;
export type BattleDirectedRepositionPersistentAreaSaveDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly movableZone: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly trigger: BattleDirectedRepositionPersistentAreaSaveDamageTrigger;
    readonly damage: SpellTurnStartDamage;
  };
  readonly critical: false;
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattleAreaMovementDistanceDamageRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & {
  readonly areaMovementDistanceDamage: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
    readonly distanceFeet: MovementFeet;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: Extract<DamageType, "piercing">;
    };
  };
  readonly critical: false;
  /** The modifiers the caster's features can add to this later roll. */
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  /** The extra dice of the caster's curses on the creatures it damages. */
  readonly spellTargetDamageRiders?: readonly SpellCurseDamageRider[];
};
export type BattleProtectionRelevantEffectSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly protectionRelevantEffectSave: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly relevantEffect: "charmed" | "frightened" | "possession";
    readonly save: SpellConditionRepeatSave;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
/** The save that lets a creature a ward bars cross its boundary by magic. */
export type BattleCreatureTypeWardedAreaCrossingSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly creatureTypeWardedAreaCrossing: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly sourceCombatantId: CombatantId;
    readonly areaId: BattleAreaId;
  };
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly areaChoices: readonly [];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
} & BattleSavingThrowAfterRollHoleOptions;
export type BattleSpellHealingRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
> & { readonly sourceProcedureRef: BattleProcedureExecutionRef };
export type BattleSpellSkillChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "skillChoice";
  readonly label: string;
  readonly choices: readonly Skill[];
};
export type BattleSpellAbilityChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "abilityChoice";
  readonly label: string;
  readonly choices: readonly Ability[];
};
export type BattleSpellTargetAbilityChoicesHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetAbilityChoices";
  readonly label: string;
  readonly choices: readonly Ability[];
};
export type BattleSpellConditionChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "conditionChoice";
  readonly label: string;
  readonly choices: readonly [Condition, ...Condition[]];
};
export type BattleTemporaryAbilityCheckRollModeActiveEffectCountHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "temporaryAbilityCheckRollModeActiveEffectCount";
  readonly label: string;
  readonly maximumActiveOneMinuteEffects: typeof TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS;
  readonly requiresTableSpellEffectCount: true;
};
export type BattleCompelledBehaviorOptionChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "compelledBehaviorOptionChoice";
  readonly label: string;
  readonly choices: readonly BattleCompelledBehaviorOption[];
};
/** Which curse the caster puts on the creature that failed its save. */
export type BattleSpellCurseChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "spellCurseChoice";
  readonly label: string;
  readonly choices: ReadonlyNonEmptyArray<SpellCurse>;
};
/** A Beast that the target can become. */
export type BattleSpellShapeShiftFormChoice = {
  readonly statBlockId: StatBlockId;
  readonly challengeRating: ChallengeRating;
};
/** Which Beast the creature that failed its save becomes. */
export type BattleSpellShapeShiftFormChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "spellShapeShiftFormChoice";
  readonly label: string;
  readonly choices: ReadonlyNonEmptyArray<BattleSpellShapeShiftFormChoice>;
};
export type BattleSelfTransformationModeChoiceHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "selfTransformationModeChoice";
  readonly label: string;
  readonly choices: readonly [
    SelfTransformationModeKind,
    ...SelfTransformationModeKind[],
  ];
};
export type BattleMovableLightCastPlacement = {
  readonly positionId: BattleTablePositionId;
  readonly distanceFromCasterFeet: MovementFeet;
  readonly nearestSiblingDistanceFeet?: MovementFeet;
};
export type BattleMovableLightRepositionPlacement =
  BattleMovableLightCastPlacement & {
    readonly lightId: BattleMovableLightId;
    readonly moveDistanceFeet: MovementFeet;
  };
export type BattleMovableLightCastPlacementList =
  readonly BattleMovableLightCastPlacement[];
export type BattleMovableLightRepositionPlacementList =
  readonly BattleMovableLightRepositionPlacement[];
export type BattleMovableLightPlacementValue =
  | {
      readonly mode: "cast";
      readonly form: "separateLights";
      readonly lights: BattleMovableLightCastPlacementList;
    }
  | {
      readonly mode: "cast";
      readonly form: "combinedMediumForm";
      readonly light: BattleMovableLightCastPlacement;
    }
  | {
      readonly mode: "reposition";
      readonly form: "separateLights";
      readonly lights: BattleMovableLightRepositionPlacementList;
    }
  | {
      readonly mode: "reposition";
      readonly form: "combinedMediumForm";
      readonly light: BattleMovableLightRepositionPlacement;
    };
export type BattleMovableLightPlacementHole = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "movableLightPlacement";
  readonly label: string;
  readonly mode: BattleMovableLightPlacementValue["mode"];
  readonly form: BattleMovableLightForm;
  readonly activeLightIds: readonly BattleMovableLightId[];
  readonly rangeFeet: MovementFeet;
  readonly maxMoveFeet: MovementFeet;
  readonly spacingFeet: MovementFeet;
  readonly requiresTableSpatialFact: true;
};
export type BattleD20TestRolledOutcome = {
  readonly succeeded: boolean;
  readonly d20TestRoll: BattleD20TestRoll;
  readonly withoutRoll?: never;
  readonly d20TestRerolls?: BattleRolledOutcomeD20TestRerollDecisions;
  /** The dice added to the roll the rerolls leave, while it stands failed. */
  readonly d20TestAddedDice?: BattleRolledOutcomeAddedDieDecisions;
  /** The creature's choice on the failure its rerolls and added dice leave. */
  readonly failedSavingThrowSuccess?: BattleFailedSavingThrowSuccessDecision;
};
export type BattleD20TestWithoutRollOutcome = {
  readonly succeeded: boolean;
  readonly withoutRoll: true;
  readonly d20TestRoll?: never;
  readonly d20TestRerolls?: never;
  readonly d20TestAddedDice?: never;
  /** The creature's choice on a save it fails without a roll. */
  readonly failedSavingThrowSuccess?: BattleFailedSavingThrowSuccessDecision;
};
export type BattleD20TestOutcome =
  | BattleD20TestRolledOutcome
  | BattleD20TestWithoutRollOutcome;
export type BattleRolledSavingThrowOutcome = BattleD20TestRolledOutcome & {
  readonly targetId: CombatantId;
  /**
   * The degree of cover the table rules the target has against the effect,
   * on a saving throw that cover adds to (see `savingThrowCoverRuling`), for a
   * target whose cover the hole didn't already take from its spellTarget
   * fact (see `BattleSpellSaveCover`).
   * Without it, the target has no cover. It declares the degree the table
   * ruled: like every saving throw bonus, its bonus counts in `succeeded`,
   * and the runtime checks the degree against the hole.
   */
  readonly cover?: BonusCoverType;
  /**
   * Whether the roll that stands failed by 5 or more, on a failed saving throw
   * whose hole says that it matters (see `failureByFiveOrMoreIsWorse`). A
   * failure without a roll has no total, so it never says (ASSUMPTIONS A120).
   */
  readonly failedByFiveOrMore?: boolean;
};
export type BattleSavingThrowWithoutRollOutcome =
  BattleD20TestWithoutRollOutcome & {
    readonly targetId: CombatantId;
    readonly cover?: never;
    readonly failedByFiveOrMore?: never;
  };
export type BattleSavingThrowOutcome =
  | BattleRolledSavingThrowOutcome
  | BattleSavingThrowWithoutRollOutcome;
export type BattleConcentrationSavingThrowValue = BattleD20TestOutcome;
export type BattleSpellAreaSavingThrowOutcomeValue = {
  readonly area: BattleSpellAreaChoice;
  readonly outcomes: readonly BattleSavingThrowOutcome[];
};
export type BattleSpellTargetSavingThrowOutcomeValue = {
  readonly outcomes: readonly BattleSavingThrowOutcome[];
};
export type BattleSpellSavingThrowOutcomeValue =
  | BattleSpellAreaSavingThrowOutcomeValue
  | BattleSpellTargetSavingThrowOutcomeValue;
export type BattleUnitFeatureSavingThrowOutcomeValue = {
  readonly outcomes: readonly BattleSavingThrowOutcome[];
  readonly openHandTechniquePush?: BattlePushAwayOutcome;
};
/**
 * The table's ruling on whether the creature ending its turn has line of sight
 * to the effect's source. Within it the creature makes no save, so there are no
 * outcomes.
 */
export type BattleLineOfSightToSourceFact =
  | "withinLineOfSight"
  | "outOfLineOfSight";
export type BattleLineOfSightGatedSavingThrowOutcomeValue = {
  readonly outcomes: readonly BattleSavingThrowOutcome[];
  readonly lineOfSightToSource: BattleLineOfSightToSourceFact;
};
export type BattleSavingThrowOutcomeValue =
  | BattleSpellSavingThrowOutcomeValue
  | BattleUnitFeatureSavingThrowOutcomeValue
  | BattleLineOfSightGatedSavingThrowOutcomeValue;
export type SaveDamageResult = "none" | "half" | "full";
export type BattleSpellAreaChoice = {
  readonly affectedTargetIds: readonly CombatantId[];
} & (
  | {
      readonly kind: "pointOriginSphereSaveDamageArea";
      readonly originAnchor: BattleSpellAreaOriginAnchor;
      readonly objectIgnitionFacts: readonly BattleAreaDamageObjectIgnitionFact[];
    }
  | {
      readonly kind: "pointOriginSphereObjectDamageArea";
      readonly originAnchor: BattleSpellAreaOriginAnchor;
      readonly nonmagicalUnattendedObjectDamageFacts: readonly BattleAreaDamageNonmagicalUnattendedObjectDamageFact[];
    }
  | ({
      readonly originAnchorId: CombatantId;
    } & BattleCombatantOriginAreaChoiceKind)
);
type BattleCombatantOriginAreaChoiceKind =
  | {
      readonly kind?: never;
      readonly stagedConditionAutomaticSuccessFacts?: never;
    }
  | {
      readonly kind?: never;
      readonly stagedConditionAutomaticSuccessFacts: readonly [
        BattleStagedConditionAutomaticSuccessFact,
        ...BattleStagedConditionAutomaticSuccessFact[],
      ];
    }
  | {
      readonly kind: "saveGatedTargetProjectionArea";
      readonly affectedObjectIds: readonly BattleObjectId[];
    }
  | {
      readonly kind: "saveGatedAreaControlArea";
      readonly cubeSideFeet: 30;
      readonly affectedCreatureWitnesses: readonly BattleAreaControlAffectedCreatureWitness[];
    }
  | {
      readonly kind: "saveGatedTurnConstraintBundleArea";
      readonly cubeSideFeet: 40;
      readonly affectedCreatureWitnesses: readonly BattleTurnConstraintBundleAffectedCreatureWitness[];
    }
  | {
      readonly kind: "persistentAreaSaveConditionArea";
      readonly areaId: BattleAreaId;
    }
  | {
      // A Sphere around a point the acting caster must see (Call Lightning's
      // bolt), with the table's facts about the caster's view of the point.
      readonly kind: "visiblePointSphereArea";
      readonly casterSightFacts: ObserverSightSpatialFacts;
    }
  | {
      readonly kind: "selfOriginCubePushArea";
      readonly creaturePushes: readonly BattleImmediateAreaCreaturePushOutcome[];
      readonly unsecuredObjectPushes: readonly BattleImmediateAreaUnsecuredObjectPushOutcome[];
      readonly audibleBoom: BattleImmediateAreaAudibleBoom;
    }
  | {
      readonly kind: "directionalPersistentAreaArea";
      readonly areaId: BattleAreaId;
      readonly directionId: BattleLineDirectionId;
      readonly creaturePushes: readonly BattleDirectionalPersistentAreaCreaturePushOutcome[];
    };
export type BattleStagedConditionAutomaticSuccessFact = {
  readonly kind: "doesNotSleep";
  readonly targetId: CombatantId;
};
export type BattleAreaControlAffectedCreatureWitness = {
  readonly targetId: CombatantId;
  readonly inCube: true;
  readonly canSeePattern: true;
};
export type BattleTurnConstraintBundleAffectedCreatureWitness = {
  readonly targetId: CombatantId;
  readonly inCube: true;
  readonly chosenByCaster: true;
};
export type BattleSavingThrowRollModeProjection = {
  readonly targetId: CombatantId;
  readonly rollMode: AttackRollMode;
};
/**
 * A number or dice the roller adds to or subtracts from a D20 Test, and what
 * gives it:
 * - a roll modifier effect that reaches the roll (Bless's d4, Bane's d4,
 *   Guidance's d4 on its skill, Pass without Trace's +10 on Stealth);
 * - the roller's Exhaustion, which reduces every D20 Test by 2 times its
 *   level;
 * - an Emanation aura the roller is in (Aura of Protection);
 * - a magic item the roller wears (Ring of Protection).
 * The table rolls any dice and includes them in the total it supplies.
 */
export type BattleD20RollModifierTerm =
  | (BattleActiveEffectSource & {
      readonly source: "rollModifierEffect";
      readonly delta: BattleD20RollModifierDelta;
    })
  | {
      readonly source: "exhaustion";
      readonly delta: {
        readonly kind: "fixedNumber";
        readonly sign: "-";
        readonly amount: ExhaustionD20TestPenalty;
      };
    }
  | BattleD20RollModifierEmanationAuraTerm
  | BattleD20RollModifierWornItemTerm;

/** A bonus from a magic item the roller wears, and the item's Unit. */
export type BattleD20RollModifierWornItemTerm = {
  readonly source: "wornItem";
  readonly sourceUnitId: UnitId;
  readonly delta: {
    readonly kind: "fixedNumber";
    readonly sign: "+";
    readonly amount: WornItemBonus;
  };
};

/**
 * The saving throw bonus an active Emanation aura gives a creature in it
 * (Aura of Protection): the aura's origin and procedure, and the bonus.
 */
export type BattleD20RollModifierEmanationAuraTerm = {
  readonly source: "emanationAura";
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly delta: {
    readonly kind: "fixedNumber";
    readonly sign: "+";
    readonly amount: number;
  };
};

/** A term from a roll modifier effect, which names the effect's procedure. */
export type BattleD20RollModifierEffectTerm = Extract<
  BattleD20RollModifierTerm,
  { readonly source: "rollModifierEffect" }
>;
/**
 * The dice the roller rolled for one roll modifier term whose outcome the
 * engine judges (a Death Saving Throw): the term's effect and each face.
 */
export type BattleD20RollModifierDiceRoll = BattleActiveEffectSource & {
  readonly results: ReadonlyNonEmptyArray<DieRollResult>;
};
/**
 * A bonus or penalty the target adds to its saving throw: a flat number from
 * a creature's effect, the degree of cover the table ruled for the target, or
 * a roll modifier effect's number or dice.
 */
export type BattleSavingThrowBonusProjection =
  | ({
      readonly kind: "rollModifier";
      readonly targetId: CombatantId;
    } & BattleD20RollModifierTerm)
  | {
      readonly kind: "effect";
      readonly targetId: CombatantId;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly bonus: number;
    }
  | ({
      readonly kind: "cover";
      readonly targetId: CombatantId;
    } & CoverBenefit);
/**
 * A target that fails this saving throw without rolling, and why: the
 * conditions that make it fail, or else the creature type the spell says
 * fails (Blight's Plants). Its outcome is a failure without a roll.
 */
export type BattleSavingThrowAutomaticFailureProjection =
  | {
      readonly targetId: CombatantId;
      readonly conditions: ReadonlyNonEmptyArray<StrengthAndDexteritySaveFailingCondition>;
    }
  | {
      readonly targetId: CombatantId;
      readonly creatureType: CreatureType;
    };
export type BattleSpellAreaInputRequest = {
  readonly kind:
    | "areaMembership"
    | "stagedConditionAreaMembership"
    | NonNullable<BattleSpellAreaChoice["kind"]>;
};

/**
 * What a spell's saving throw says about cover, when it says anything.
 * - denied: the spell gives its targets no benefit from Half Cover or
 *   Three-Quarters Cover for this save.
 * - ruledOnSpellTargets: the targets whose cover against the effect the
 *   table already ruled on their spellTarget fact, with or without a degree.
 *   Their outcomes carry no cover; a degree's bonus shows in the hole's
 *   targetBonuses.
 */
export type BattleSpellSaveCover =
  | { readonly kind: "denied" }
  | {
      readonly kind: "ruledOnSpellTargets";
      readonly targetIds: ReadonlyNonEmptyArray<CombatantId>;
    };
export type BattleSpellSavingThrowOutcomeHole =
  BattleDamageTakenReactionRequests & {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly holeInstanceKey: HoleInstanceKey;
    readonly holeId: BattleHoleId;
    readonly kind: "savingThrowOutcome";
    readonly label: string;
    readonly ability: Ability;
    readonly dc: DcSource;
    readonly areaChoices: readonly BattleSpellAreaChoice[];
    readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
    readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
    readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
    /**
     * Selected targets that succeed without rolling. Submit an explicit outcome
     * with `withoutRoll: true` for each. Only in a staged condition area, keep a
     * target that doesn't sleep or has Exhaustion Immunity in the area and omit
     * its outcome.
     */
    readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
    /** Without it, cover adds to a Dexterity save on each target's outcome. */
    readonly saveCover?: BattleSpellSaveCover;
    readonly undecidedRollerIds?: ReadonlyNonEmptyArray<CombatantId>;
    readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
    readonly heroicInspirationRerolls?: readonly [
      BattleHeroicInspirationRerollOption,
    ];
    readonly failedSavingThrowRerolls?: readonly [
      BattleFailedSavingThrowRerollOption,
    ];
    readonly failedSavingThrowReactionRerolls?: ReadonlyNonEmptyArray<BattleFailedSavingThrowReactionRerollOption>;
    /**
     * The conditions the save's effect surely applies to a creature that fails
     * it. Without the field the hole doesn't say: the effect can still apply one.
     */
    readonly failedSaveConditions?: ReadonlyNonEmptyArray<Condition>;
    readonly failedSavingThrowSuccesses?: readonly [
      BattleFailedSavingThrowSuccessOption,
    ];
    readonly bardicInspirationDice?: readonly [
      BattleBardicInspirationDieOption,
    ];
    readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
    readonly relationshipFactRequest?: BattleSavingThrowRelationshipFactRequest;
  } & (
      | {
          readonly outcomeTargeting: "singleTarget" | "targetList";
          readonly areaInput?: never;
        }
      | {
          readonly outcomeTargeting: "area";
          readonly areaInput: BattleSpellAreaInputRequest;
        }
    );
/**
 * Where a granted area save-damage action's area falls; the table places it
 * and names the creatures in it:
 * - attachedCreatureCone: a Cone from the creature the spell is attached to
 *   (Dragon's Breath);
 * - pointSphereUnderHostArea: a Sphere around a point the actor picks under
 *   the area the spell set up at casting (Call Lightning's bolt, under its
 *   storm cloud).
 */
export type BattleGrantedAreaSaveDamageActionArea =
  | {
      readonly kind: "attachedCreatureCone";
      readonly lengthFeet: GrantedAreaSaveDamageActionSpellInvocation["coneLengthFeet"];
    }
  | {
      readonly kind: "pointSphereUnderHostArea";
      readonly radiusFeet: RepeatableAreaSaveDamageSpellInvocation["strikeRadiusFeet"];
      readonly hostAreaId: BattleAreaId;
    };
export type BattleGrantedAreaSaveDamageActionSavingThrowOutcomeHole = {
  readonly areaInput: {
    /** A bolt's point must be one its caster sees; a Cone picks no point. */
    readonly kind: "areaMembership" | "visiblePointSphereArea";
    readonly originAnchorId: CombatantId;
  };
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly grantedAreaSaveDamageAction: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly area: BattleGrantedAreaSaveDamageActionArea;
  };
  readonly ability: Extract<Ability, "dex">;
  readonly dc: DcSource;
  readonly areaChoices: readonly BattleSpellAreaChoice[];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  readonly undecidedRollerIds?: ReadonlyNonEmptyArray<CombatantId>;
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
  readonly failedSavingThrowRerolls?: readonly [
    BattleFailedSavingThrowRerollOption,
  ];
  readonly failedSavingThrowSuccesses?: readonly [
    BattleFailedSavingThrowSuccessOption,
  ];
  readonly bardicInspirationDice?: readonly [BattleBardicInspirationDieOption];
  readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
  readonly relationshipFactRequest?: BattleSavingThrowRelationshipFactRequest;
};
export type BattleGlyphExplosiveRuneSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly glyphExplosiveRune: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly effectRef: BattleEffectExecutionRef;
    readonly radiusFeet: 20;
  };
  readonly ability: Extract<Ability, "dex">;
  readonly dc: DcSource;
  readonly targetIds: readonly CombatantId[];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  readonly undecidedRollerIds?: ReadonlyNonEmptyArray<CombatantId>;
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
  readonly failedSavingThrowRerolls?: readonly [
    BattleFailedSavingThrowRerollOption,
  ];
  readonly failedSavingThrowSuccesses?: readonly [
    BattleFailedSavingThrowSuccessOption,
  ];
  readonly bardicInspirationDice?: readonly [BattleBardicInspirationDieOption];
  readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
};
export type BattleUnitFeatureSavingThrowOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "savingThrowOutcome";
  readonly label: string;
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly targetIds: readonly CombatantId[];
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
  readonly targetAutomaticSuccesses?: ReadonlyNonEmptyArray<CombatantId>;
  readonly undecidedRollerIds?: ReadonlyNonEmptyArray<CombatantId>;
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
  readonly failedSavingThrowRerolls?: readonly [
    BattleFailedSavingThrowRerollOption,
  ];
  readonly failedSavingThrowSuccesses?: readonly [
    BattleFailedSavingThrowSuccessOption,
  ];
  readonly bardicInspirationDice?: readonly [BattleBardicInspirationDieOption];
  readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
  readonly relationshipFactRequest?: BattleSavingThrowRelationshipFactRequest;
} & (
  | {
      readonly areaInput: {
        readonly kind: "areaMembership";
        readonly originAnchorId: CombatantId;
        readonly shapeChoices: Extract<
          UnitFeatureProcedureExecution,
          { readonly kind: "attackActionAreaSaveDamageReplacement" }
        >["breath"]["area"]["shapeChoice"];
      };
      readonly targetSpatialFactRequest?: never;
    }
  | ({
      /**
       * A Line from the actor to a target within range. The target and every
       * other creature in the Line are its members.
       */
      readonly areaInput: {
        readonly kind: "areaMembership";
        readonly originAnchorId: CombatantId;
        readonly lineToTarget: {
          readonly targetRangeFeet: MovementFeet;
          readonly widthFeet: MovementFeet;
        };
      };
      readonly targetSpatialFactRequest?: never;
    } & BattleDamageTakenReactionRequests)
  | ({
      /** A Sphere around a point within range that the actor chooses. */
      readonly areaInput: {
        readonly kind: "pointOriginSphereSaveDamageArea";
        readonly rangeFeet: MovementFeet;
        readonly radiusFeet: MovementFeet;
      };
      readonly targetSpatialFactRequest?: never;
    } & BattleDamageTakenReactionRequests)
  | {
      readonly areaInput?: never;
      readonly targetSpatialFactRequest: BattleUnitFeatureTargetSpatialFactRequest;
      /** Present when the feature's targets are creatures its user sees. */
      readonly targetSightRequest?: BattleTargetSightRequest;
    }
  | { readonly areaInput?: never; readonly targetSpatialFactRequest?: never }
);
/**
 * The target evidence a feature's saving throw hole asks the table for: each
 * target visible and within range, or only within range.
 */
export type BattleUnitFeatureTargetSpatialFactRequest =
  | Omit<
      Extract<
        BattleTargetSpatialFact,
        { readonly kind: "unitFeatureVisibleTargetWithinRange" }
      >,
      "targetId" | "sightFacts"
    >
  | Omit<
      Extract<
        BattleTargetSpatialFact,
        { readonly kind: "unitFeatureTargetWithinRange" }
      >,
      "targetId"
    >;
/**
 * The saving throw an attacker makes after hitting a member of a spell's
 * aura with a melee attack roll (Holy Aura): the attacker is its one target,
 * against the aura's caster's spell save DC.
 */
export type BattleEmanationAuraMeleeHitSavingThrowOutcomeHole =
  BattleHitSavingThrowOutcomeHoleFacts & {
    /** The spell whose aura gives the saving throw, and its caster. */
    readonly auraRef: BattleProcedureExecutionRef;
    readonly auraOriginId: CombatantId;
  };
/**
 * The saving throw a Stat Block attack's hit calls for after its damage (SRD
 * Ghoul, Claw): the creature hit is its one target.
 */
export type BattleStatBlockAttackHitSavingThrowOutcomeHole =
  BattleHitSavingThrowOutcomeHoleFacts & {
    /** The attack that calls for the saving throw, and its attacker. */
    readonly statBlockAttackHitSave: {
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly sourceCombatantId: CombatantId;
      /**
       * An elf isn't affected (the Ghoul's Claw). The battle doesn't record who
       * is an elf, so the table answers for one with no outcome.
       */
      readonly elvesAreUnaffected?: true;
      /**
       * A failure by 5 or more does something else (the Homunculus's Bite), so
       * the table says of a failed roll whether it was one.
       */
      readonly failureByFiveOrMoreIsWorse?: true;
    };
  };
/** The one creature's saving throw that a hit calls for. */
export type BattleHitSavingThrowOutcomeHoleFacts = {
  readonly kind: "savingThrowOutcome";
} & Pick<
  BattleUnitFeatureSavingThrowOutcomeHole,
  | "holeInstanceKey"
  | "holeId"
  | "label"
  | "ability"
  | "dc"
  | "targetIds"
  | "targetRollModes"
  | "targetBonuses"
  | "targetAutomaticFailures"
  | "targetAutomaticSuccesses"
  | "relationshipFactRequest"
  | "undecidedRollerIds"
  | "d20TestNaturalOneRerolls"
  | "heroicInspirationRerolls"
  | "failedSavingThrowRerolls"
  | "failedSavingThrowSuccesses"
  | "bardicInspirationDice"
  | "d20TestFeatureDice"
>;
export type BattleUnitFeatureRollHole = Extract<
  RuntimeHole & { readonly label: string },
  { readonly kind: "rolledDice" }
>;
export const BONUS_ACTION_HEALING_MOVEMENT_ORDER_CHOICES = [
  "healFirst",
  "moveFirst",
] as const;
export type BonusActionHealingMovementOrder =
  (typeof BONUS_ACTION_HEALING_MOVEMENT_ORDER_CHOICES)[number];

export type BattleHeroicInspirationDamageDieDecisionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly label: string;
  readonly kind: "heroicInspirationDamageDieDecision";
  readonly dice: ReadonlyNonEmptyArray<
    DamageDiePosition & {
      readonly dieSize: number;
      readonly face: DieRollResult;
    }
  >;
};
export type BattleHeroicInspirationDamageDieReplacementHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly label: string;
  readonly kind: "heroicInspirationDamageDieReplacement";
  readonly position: DamageDiePosition;
  readonly dieSize: number;
};
export type BattleHeroicInspirationDamageDieDecision =
  | { readonly kind: "keep" }
  | { readonly kind: "reroll"; readonly position: DamageDiePosition };

export type BattleUnitFeatureDecisionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "unitFeatureDecision";
  readonly label: string;
  readonly choices:
    | readonly ["use", "decline"]
    | typeof BONUS_ACTION_HEALING_MOVEMENT_ORDER_CHOICES
    | typeof TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES
    | typeof RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES;
};
export type BattleHitPointHealingPoolAllocation = {
  readonly targetId: CombatantId;
  readonly hitPoints: Hp;
};
export type BattleHitPointHealingPoolDistributionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "hitPointHealingDistribution";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly healingPool: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly rangeFeet: MovementFeet;
    readonly poolHitPoints: Hp;
    readonly perTargetCap: "halfHitPointMaximum";
  };
  readonly targetSpatialFactRequest: BattleChosenTargetFactRequest<"magicActionHealingPoolTargetWithinRange">;
  readonly choices: readonly CombatantId[];
};
/**
 * A touch that spends points from a pool of healing (Lay On Hands): the one
 * creature touched, the Hit Points it regains and the conditions it ends. A
 * condition's points restore no Hit Points.
 */
export type BattleHealingPoolTouchHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "healingPoolTouch";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  /** Another creature needs the table's word that it is within reach. */
  readonly targetSpatialFactRequest: BattleChosenTargetFactRequest<"unitFeatureTargetWithinRange">;
  readonly healingPool: {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly rangeFeet: MovementFeet;
    readonly pointsRemaining: ResourceCount;
    readonly conditionRemovals: readonly {
      readonly condition: Condition;
      readonly points: ResourceCount;
    }[];
  };
  readonly choices: readonly CombatantId[];
};
export type BattleDeathSavingThrowHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "deathSavingThrow";
  readonly label: string;
  readonly combatantId: CombatantId;
  readonly rollMode?: AttackRollMode;
  /**
   * The roll modifier effects that reach this roll, when any does. The engine
   * judges a Death Saving Throw, so the fill gives the dice of each term that
   * has them.
   */
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
  readonly failedSavingThrowRerolls?: readonly [
    BattleFailedSavingThrowRerollOption,
  ];
  readonly bardicInspirationDice?: readonly [BattleBardicInspirationDieOption];
  readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
};
export type BattleStatBlockRechargeRollHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "statBlockRechargeRoll";
  readonly label: string;
  readonly combatantId: CombatantId;
  readonly rechargeTargets: readonly BattleResourcePoolExecutionRef[];
};
export type BattleStatBlockRechargeRollResult = {
  readonly target: BattleResourcePoolExecutionRef;
  readonly roll: D6RollResult;
};
export type BattleConcentrationSavingThrowHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "concentrationSavingThrow";
  readonly label: string;
  readonly damageOccurrence: BattleDamageOccurrenceSource;
  readonly combatantId: CombatantId;
  readonly dc: DifficultyClass;
  readonly damageAmount: DamageAmount;
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly rollMode?: AttackRollMode;
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
  readonly failedSavingThrowRerolls?: readonly [
    BattleFailedSavingThrowRerollOption,
  ];
  readonly failedSavingThrowSuccesses?: readonly [
    BattleFailedSavingThrowSuccessOption,
  ];
  readonly bardicInspirationDice?: readonly [BattleBardicInspirationDieOption];
  readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
};
export type BattleInterruptDecisionHole = {
  readonly reactionCommands?: readonly (BattleReactionCommand & {
    readonly responderId: CombatantId;
  })[];
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "interruptDecision";
  readonly label: string;
  readonly trigger: BattleInterruptTrigger;
  readonly eligibleResponders: readonly CombatantId[];
};
export type BattlePersistentAreaSourceTurnTranslationHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "persistentAreaSourceTurnTranslation";
  readonly label: string;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly distanceFeet: MovementFeet;
  readonly directionRequirement: "awayFromSource";
  readonly requiresTableSpatialFact: true;
};
/**
 * What something a spell put in a space does at the start of its caster's
 * turn: which enemy near it, if any, it strikes. The table owns where the
 * creatures are and who is an enemy.
 */
export type BattlePersistentAreaSourceTurnStrikeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "persistentAreaSourceTurnStrike";
  readonly label: string;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  /** How near to it the creature it strikes must be. */
  readonly reachFeet: MovementFeet;
  /** The spell is over once its caster has been farther away from it than this. */
  readonly endsBeyondCasterFeet: MovementFeet;
  /** The creatures it can strike, wherever they are. */
  readonly candidateTargetIds: readonly CombatantId[];
  readonly requiresTableSpatialFact: true;
};
export { SELF_RESTORATION_CONDITIONS };
export type SelfRestorationCondition =
  (typeof SELF_RESTORATION_CONDITIONS)[number];
export type BattleSelfRestorationChoiceHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "selfRestorationChoice";
  readonly label: string;
  readonly sourceTurn: {
    readonly actorId: CombatantId;
    readonly round: RoundType;
  };
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly conditions: ReadonlyNonEmptyArray<SelfRestorationCondition>;
};
export const BATTLE_END_TURN_EFFECT_OCCURRENCE_KINDS = [
  "conditionRepeatSave",
  "stagedConditionRepeatSave",
  "conditionCountedRepeatSave",
  "turnConstraintRepeatSave",
  "abilityD20RollModeRepeatSave",
  "conditionTurnEndExpiry",
  "ongoingFeatureTurnEndExpiry",
  "emitterTurnEndExpiry",
  "creatureRevealTurnEndExpiry",
  "steadyAimTurnEndExpiry",
  "compelledBehaviorTurnEndExpiry",
  "attackRollPenaltyTurnEndExpiry",
  "spellAttackRiderTurnEndExpiry",
  "spellTurnEndDamage",
] as const;
type BattleEndTurnEffectOccurrenceOption = {
  readonly kind: (typeof BATTLE_END_TURN_EFFECT_OCCURRENCE_KINDS)[number];
  readonly occurrenceId: BattleHoleId;
};
export type BattleEndTurnOccurrenceOrderHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "endTurnOccurrenceOrder";
  readonly label: string;
  readonly sourceTurn: BattleSelfRestorationChoiceHole["sourceTurn"];
  readonly occurrences: readonly [
    { readonly kind: "selfRestoration"; readonly occurrenceId: BattleHoleId },
    BattleEndTurnEffectOccurrenceOption,
    ...BattleEndTurnEffectOccurrenceOption[],
  ];
};
/**
 * One effect damages two or more creatures at the same time, so the creature
 * whose turn it is orders the damages (Simultaneous Effects). Each is dealt on
 * the battle that the damage before it left.
 */
export type BattleSimultaneousDamageOrderHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "simultaneousDamageOrder";
  readonly label: string;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  /** The creature whose turn it is, who orders. */
  readonly actorId: CombatantId;
  readonly damagedIds: DamagedTogether;
};
type DamagedTogether = readonly [CombatantId, CombatantId, ...CombatantId[]];
export type BattleStartTurnOccurrenceOrderHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "startTurnOccurrenceOrder";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly occurrences: readonly [
    BattleStartTurnOccurrenceOption,
    BattleStartTurnOccurrenceOption,
    ...BattleStartTurnOccurrenceOption[],
  ];
};
export const BATTLE_TEMPORARY_HIT_POINT_CHOICES = [
  "keepExisting",
  "replaceWithGranted",
] as const;
export type BattleTemporaryHitPointChoice =
  (typeof BATTLE_TEMPORARY_HIT_POINT_CHOICES)[number];
export type BattleConsumableRecipientHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "consumableRecipient";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly choices: readonly CombatantId[];
  readonly administerRangeFeet: MovementFeet;
};
/**
 * Whether, and to whom, a caster gives the Temporary Hit Points their feature
 * grants when a cantrip of their class deals damage to a creature: themselves
 * or another creature within range of themselves (SRD 5.2.1 classes.md:
 * Improved Blessed Strikes, Potent Spellcasting).
 */
export type BattleCantripDamageTemporaryHitPointsRecipientHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "cantripDamageTemporaryHitPointsRecipient";
  readonly label: string;
  readonly casterId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly grantedTemporaryHitPoints: Hp;
  readonly recipientRangeFeet: MovementFeet;
  /** The other creatures that could receive them, if within range. */
  readonly otherCreatureChoices: readonly CombatantId[];
};
export type BattleCantripDamageTemporaryHitPointsRecipientFill = {
  readonly kind: "cantripDamageTemporaryHitPointsRecipient";
  readonly holeId: BattleHoleId;
  readonly value:
    | { readonly kind: "decline" }
    | { readonly kind: "self" }
    | {
        readonly kind: "otherCreature";
        readonly targetId: CombatantId;
        readonly distanceFeet: MovementFeet;
      };
};
export type BattleTemporaryHitPointChoiceHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "temporaryHitPointChoice";
  readonly label: string;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly existingTemporaryHitPoints: Hp;
  readonly grantedTemporaryHitPoints: Hp;
} & (
  | {
      readonly recipientId: CombatantId;
      readonly effectRef?: never;
      readonly sourceTurn?: never;
      readonly occurrenceId?: never;
    }
  | {
      readonly recipientId?: never;
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceTurn: {
        readonly actorId: CombatantId;
        readonly round: RoundType;
      };
      readonly occurrenceId: BattleStartTurnOccurrenceOption["occurrenceId"];
    }
);
export const BATTLE_TURN_START_HEROIC_INSPIRATION_CHOICES = [
  "giveHeroicInspiration",
  "decline",
] as const;
export type BattleTurnStartHeroicInspirationChoice =
  (typeof BATTLE_TURN_START_HEROIC_INSPIRATION_CHOICES)[number];
/**
 * A creature whose feature lets it give itself Heroic Inspiration when it
 * starts its turn without it (Heroic Warrior) chooses whether to.
 */
export type BattleTurnStartHeroicInspirationChoiceHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "turnStartHeroicInspirationChoice";
  readonly label: string;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  /** The turn that starts; its actor is the creature that chooses. */
  readonly sourceTurn: {
    readonly actorId: CombatantId;
    readonly round: RoundType;
  };
  readonly occurrenceId: BattleStartTurnOccurrenceOption["occurrenceId"];
};
/**
 * One outcome of one attack roll: the point a triggered use follows. The attack
 * roll hole names the attack, since one procedure can roll several (a Horde
 * Breaker attack after the first).
 */
export type BattleAttackOutcomePoint = {
  readonly attackRollHoleId: BattleHoleId;
  readonly outcome: AttackOutcomePointEvent;
};
/**
 * The Attack Outcome Trigger events that are Outcome Points: the attack hits,
 * it misses, it deals damage.
 */
export const ATTACK_OUTCOME_POINT_EVENTS = [
  "attackHit",
  "attackMissed",
  "attackDamageDealt",
] as const satisfies readonly AttackOutcomeEvent[];
export type AttackOutcomePointEvent =
  (typeof ATTACK_OUTCOME_POINT_EVENTS)[number];
/** Every choice a triggered use decision can carry. */
export const TRIGGERED_USE_CHOICES = [
  "use",
  ...OPEN_HAND_TECHNIQUE_DECISION_CHOICES,
  ...BRUTAL_STRIKE_OPTION_IDS,
  ...DAMAGE_TYPES,
] as const;
export type TriggeredUseChoice = (typeof TRIGGERED_USE_CHOICES)[number];
/** The choices of a use with one body: take it or decline it. */
export const USE_OR_DECLINE_CHOICES = [
  "use",
  "decline",
] as const satisfies readonly TriggeredUseChoice[];
/**
 * The choices of a damage use whose extra damage takes the type its owner
 * chooses: one of its damage types, or decline (Divine Strike).
 */
export type DamageTypeDecisionChoices = readonly [
  ...DamageTypeOptions,
  "decline",
];
/**
 * The choices one use's decision offers: take it or decline it, or cause one
 * of its body's effects or decline (Open Hand Technique, Brutal Strike), or
 * deal its damage as one of its types or decline.
 */
export type TriggeredUseDecisionChoices =
  | typeof USE_OR_DECLINE_CHOICES
  | typeof OPEN_HAND_TECHNIQUE_DECISION_CHOICES
  | typeof BRUTAL_STRIKE_EFFECT_DECISION_CHOICES
  | DamageTypeDecisionChoices;
/** A use the hit offered to join its damage, with the choices it offered. */
export type BattleAttackDamageUseOffer = {
  readonly useRef: BattleProcedureExecutionRef;
  readonly choices: TriggeredUseDecisionChoices;
};
/**
 * A record whose trigger fired at an attack outcome, and whose rules text says
 * its owner "can" use it, asks whether they do (Stunning Strike, Open Hand
 * Technique, Brutal Strike's effect, Punch and Grab, Push, Topple, Slow,
 * Graze).
 */
export type BattleTriggeredUseDecisionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "triggeredUseDecision";
  readonly label: string;
  /** The record the use belongs to. */
  readonly useRef: BattleProcedureExecutionRef;
  /** The creature whose use it is, who decides. */
  readonly actorId: CombatantId;
  readonly point: BattleAttackOutcomePoint;
  readonly choices: TriggeredUseDecisionChoices;
};
/**
 * One thing that happens at a point, as the point's order hole lists it: a
 * use its trigger offered there, or, at a weapon attack's hit, the attack's
 * own damage (ASSUMPTIONS.md A88).
 */
export type BattleSimultaneousEffectOrderOption =
  | {
      readonly kind: "triggeredUse";
      readonly useRef: BattleProcedureExecutionRef;
      /** The creature whose use it is. */
      readonly actorId: CombatantId;
      readonly label: string;
    }
  | { readonly kind: "attackDamage"; readonly label: string };
/** One thing that happens at a point, as an order fill names it. */
export type BattleSimultaneousEffectRef =
  | {
      readonly kind: "triggeredUse";
      readonly useRef: BattleProcedureExecutionRef;
    }
  | { readonly kind: "attackDamage" };
/**
 * Two or more things that happen at one point of an attack (the uses offered
 * there, and at a weapon attack's hit its damage) happen at the same time, so
 * the creature whose turn it is orders them (Simultaneous Effects), even when
 * the attack is made on that creature's turn by someone else.
 */
export type BattleSimultaneousEffectOrderHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "simultaneousEffectOrder";
  readonly label: string;
  /** The creature whose turn it is, who orders. */
  readonly actorId: CombatantId;
  readonly point: BattleAttackOutcomePoint;
  readonly effects: readonly [
    BattleSimultaneousEffectOrderOption,
    BattleSimultaneousEffectOrderOption,
    ...BattleSimultaneousEffectOrderOption[],
  ];
};
export const BATTLE_START_TURN_OCCURRENCE_KINDS = [
  "deathSavingThrow",
  "statBlockRecharge",
  "turnStartTemporaryHitPoints",
  "turnStartHeroicInspiration",
  "spellAuraTurnStartHealing",
  "conditionTurnStartDamage",
  "spellTurnStartDamageAndSave",
  "woundHitPointLoss",
  "spellCurseTurnStartSave",
  "rolledTurnBehavior",
  "burningDamage",
  "attachedMonsterDamage",
  "smotheringGrappleDamage",
  "persistentAreaSourceTurnTranslation",
  "persistentAreaSourceTurnStrike",
] as const;
export type BattleStartTurnOccurrenceKind =
  (typeof BATTLE_START_TURN_OCCURRENCE_KINDS)[number];
export type BattleStartTurnOccurrenceOption = {
  readonly occurrenceId: import("./identity.ts").BattleStartTurnOccurrenceId;
  readonly kind: BattleStartTurnOccurrenceKind;
  readonly label: string;
};
type BattleMovementHoleCommon = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "movement";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly movementBudgetFeet: MovementFeet;
  readonly speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly movementBudgetFeet: MovementFeet;
  }[];
  /**
   * The sources of a Frightened mover's fear, which it can't willingly move
   * closer to: the movement needs a `frightenedSourceApproaches` fact for each.
   */
  readonly frightenedSourceIds?: ReadonlyNonEmptyArray<CombatantId>;
  /**
   * The creatures that could make an Opportunity Attack against the mover,
   * each with the reaches of its melee attacks, shortest first. The movement's
   * `provokedOpportunityAttacks` has an entry for each reach the route leaves.
   */
  readonly opportunityAttackReactors: readonly BattleOpportunityAttackReactor[];
  /** The other facts of the route that this movement can turn on. */
  readonly factRequests: readonly BattleMovementFactRequest[];
  /** The route that an effect makes the mover take, toward or away from its source. */
  readonly compelledRoute?: BattleCompelledRouteRequest;
  /** The mover has to go as far as it can: `notTaken` says that it can't move at all. */
  readonly acceptsNotTaken?: true;
};
export type BattleOpportunityAttackReactor = {
  readonly reactorId: CombatantId;
  readonly reachesFeet: ReadonlyNonEmptyArray<MovementFeet>;
  /** The fields of a report on this creature that its attack can turn on. */
  readonly factRequests: ReadonlyNonEmptyArray<BattleOpportunityAttackFactRequest>;
};
export type BattleOpportunityAttackFactRequest =
  | { readonly field: "cover" }
  | {
      readonly field: "moverSightFacts";
      /** Only its Truesight could show it the mover: a report needs the field. */
      readonly required?: true;
    };
type MovementValueRequest<
  Request extends { readonly kind: keyof BattleOrdinaryMovementFillValue },
> = Request;
/**
 * A field of the movement's value that its question asks for, by the field's
 * name, with what the fact has to copy. A `required` one is needed on every
 * route, the others when the route turns on them.
 */
export type BattleMovementFactRequest = MovementValueRequest<
  | {
      /** The creatures whose spaces the mover may cross by such a fact. */
      readonly kind: "creatureSpaceTraversal";
      readonly occupantIds: ReadonlyNonEmptyArray<CombatantId>;
    }
  | {
      readonly kind: "acrobaticMovement";
      readonly paths: BattleAcrobaticMovementFact["paths"];
    }
  | {
      readonly kind: "areaDifficultTerrain";
      readonly sources: ReadonlyNonEmptyArray<BattleAreaDifficultTerrainArea>;
    }
  | {
      readonly kind: "directionalPersistentAreaMovement";
      readonly areas: ReadonlyNonEmptyArray<BattleDirectionalPersistentAreaMovementFact>;
    }
  | {
      readonly kind: "movementCostArea";
      readonly areas: ReadonlyNonEmptyArray<BattleMovementCostArea>;
    }
  | {
      /** Surface climbing, or the caster's offered own-turn vertical movement. */
      readonly kind: "controlledVerticalSuspensionMovement";
      readonly required: true;
      readonly effectRef: BattleEffectExecutionRef;
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly maxAltitudeChangeFeet: MovementFeet;
      readonly selfAltitude?: {
        readonly remainingFeet: MovementFeet;
        readonly altitudeFeet: MovementFeet;
      };
    }
  | {
      readonly kind: "fixedCostMovementReplacement";
      readonly required: true;
      readonly movementCostFeet: MovementFeet;
      readonly maxDistanceFeet: MovementFeet;
    }
  | {
      readonly kind: "directedMove";
      readonly required: true;
      readonly directionId: BattleLineDirectionId;
    }
>;
export type BattleCompelledRouteRequest = {
  readonly sourceId: CombatantId;
  /** The field of the movement's value that states the table's ruling on the route. */
  readonly fact: "compelledApproach" | "compelledFlee";
};
export type BattleMovementHole = BattleMovementHoleCommon &
  (
    | {
        readonly brutalStrikeForcefulBlow?: never;
        readonly carriedCreature?: Pick<
          BattleCarriedCreaturePlacement,
          "combatantId" | "sourceProcedureRef"
        >;
      }
    | {
        readonly carriedCreature?: never;
        readonly brutalStrikeForcefulBlow: BattleBrutalStrikeForcefulBlowMovementFact;
      }
  );
export type BattleControlledVerticalSuspensionAltitudeChangeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "controlledVerticalSuspensionAltitudeChange";
  readonly effectRef: BattleEffectExecutionRef;
  readonly label: string;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly maxDistanceFeet: MovementFeet;
  readonly directions: readonly BattleVerticalSuspensionAltitudeDirection[];
  /** The fact to give back if the target is still within the spell's range. */
  readonly targetRangeFactRequest: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "controlledVerticalSuspensionTargetWithinRange" }
  >;
};
export type BattleControlledVerticalSuspensionInitialRiseHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "controlledVerticalSuspensionInitialRise";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly maxDistanceFeet: MovementFeet;
};
export type BattleAbilityCheckHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "abilityCheck";
  readonly label: string;
  readonly ability: Ability;
  readonly skill: Skill;
  readonly dc: DifficultyClass;
  readonly rollMode?: AttackRollMode;
  /** Other abilities the roller can make the check with instead. */
  readonly abilitySubstitutions?: ReadonlyNonEmptyArray<BattleAbilityCheckAbilitySubstitution>;
  /** The roll modifier effects that reach this roll, when any does. */
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
  /** Another creature makes the check: the fill's fact that it is close enough. */
  readonly helperReachRequest?: BattleAbilityCheckSpatialFact;
  /** Present when the roller has a d20 minimum for this check. */
  readonly d20TestDieMinimum?: BattleD20TestDieMinimumOption;
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
} & BattleCheckOrSaveAddedDieHoleOptions &
  BattleAbilityCheckSuccessHoleOptions;
/**
 * An ability the roller can make a skill check with instead of the check's
 * own, the feature that allows it, and the roll mode the check has with it
 * (SRD 5.2.1 classes.md: Primal Knowledge).
 */
export type BattleAbilityCheckAbilitySubstitution = {
  readonly ability: Ability;
  readonly rollMode?: AttackRollMode;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
/**
 * What an ability check's hole asks once the check stands successful and a
 * reactor could lower it.
 */
export type BattleAbilityCheckSuccessHoleOptions = {
  readonly reactionReductionRangeFactRequests?: ReadonlyNonEmptyArray<BattleReactionReductionRangeFactRequest>;
};
export type BattleSpellcastingAbilityCheckHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "spellcastingAbilityCheck";
  readonly label: string;
  readonly dc: DifficultyClass;
  readonly rollMode?: AttackRollMode;
  /** The roll modifier effects that reach this roll, when any does. */
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
  readonly spellcastingAbilityCheck: {
    readonly casterId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly contestedSpellLevel: BattleSpellEffectLevel;
  } & (
    | {
        readonly target: Extract<
          BattleOngoingSpellTarget,
          { readonly kind: "magicalEffect" }
        > & { readonly effect: BattleOngoingSpellOccurrenceRef };
        readonly checkedOccurrence?: never;
      }
    | {
        readonly target: Exclude<
          BattleOngoingSpellTarget,
          { readonly kind: "magicalEffect" }
        >;
        readonly checkedOccurrence: {
          readonly ownerId: CombatantId;
          readonly effect: BattleOngoingSpellOccurrenceRef;
          readonly target?: never;
        };
      }
  );
  readonly d20TestNaturalOneRerolls?: readonly BattleD20TestNaturalOneRerollOption[];
  readonly heroicInspirationRerolls?: readonly [
    BattleHeroicInspirationRerollOption,
  ];
} & BattleCheckOrSaveAddedDieHoleOptions &
  BattleAbilityCheckSuccessHoleOptions;
/**
 * One of the saving throws a target chooses between, with the roll modes,
 * bonuses and automatic failure that reach it.
 */
export type BattleSavingThrowChoice<SaveAbility extends Ability> = {
  readonly ability: SaveAbility;
  readonly targetRollModes: readonly BattleSavingThrowRollModeProjection[];
  readonly targetBonuses: readonly BattleSavingThrowBonusProjection[];
  readonly targetAutomaticFailures: readonly BattleSavingThrowAutomaticFailureProjection[];
};
/**
 * A Grapple or Shove target "must succeed on a Strength or Dexterity saving
 * throw (it chooses which)".
 */
export type BattleStrengthOrDexteritySavingThrowChoices = readonly [
  BattleSavingThrowChoice<"str">,
  BattleSavingThrowChoice<"dex">,
];
export type BattleGrappleOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "grappleOutcome";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly dc: DifficultyClass;
  readonly relationshipFactRequest?: BattleSavingThrowRelationshipFactRequest;
} & (
  | ({
      readonly mode: "grappleSave";
      readonly targetSavingThrowChoices: BattleStrengthOrDexteritySavingThrowChoices;
      readonly rollMode?: never;
    } & BattleSavingThrowAfterRollHoleOptions)
  | {
      readonly mode: "escapeCheck";
      readonly rollMode?: AttackRollMode;
      /** Other abilities the roller can make the check with instead. */
      readonly abilitySubstitutions?: ReadonlyNonEmptyArray<BattleAbilityCheckAbilitySubstitution>;
      /** The roll modifier effects that reach the check, when any does. */
      readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
      readonly targetSavingThrowChoices?: never;
    }
);
/** Whether a check to escape a grapple succeeded, by the table's total. */
export type BattleEscapeGrappleCheckOutcome = {
  readonly succeeded: boolean;
  readonly d20TestRoll?: never;
  readonly withoutRoll?: never;
  readonly d20TestRerolls?: never;
  readonly d20TestAddedDice?: never;
  readonly failedSavingThrowSuccess?: never;
};
/** The target's saving throw against a Grapple, or a check to escape one. */
export type BattleGrappleOutcomeValue =
  | BattleD20TestOutcome
  | BattleEscapeGrappleCheckOutcome;
/** What a Shove does to a target whose saving throw stands failed. */
export type BattleShoveFailedEffect =
  | { readonly kind: "prone" }
  | {
      readonly kind: "pushAway";
      readonly disposition: BattleShovePushDisposition;
    };
export type BattleShoveOutcomeValue = BattleD20TestOutcome & {
  /**
   * Required once the save stands failed, after its rerolls, added dice and
   * choice to succeed. It does nothing on a save that stands successful.
   */
  readonly failedEffect?: BattleShoveFailedEffect;
};
export type BattleShoveOutcomeHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "shoveOutcome";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly dc: DifficultyClass;
  readonly targetSavingThrowChoices: BattleStrengthOrDexteritySavingThrowChoices;
  readonly relationshipFactRequest?: BattleSavingThrowRelationshipFactRequest;
} & BattleSavingThrowAfterRollHoleOptions;
/** What an attack or spell does once its save against the ward stands failed. */
export type BattleTargetingSaveInterdictionFailedOutcome =
  | { readonly kind: "loseAttackOrSpell" }
  | ({
      readonly kind: "newTarget";
      readonly targetId: CombatantId;
      readonly spatialFacts: readonly BattleTargetSpatialFact[];
    } & (
      | {
          readonly replacementTargetKind: "attackRoll";
          readonly relationshipFacts?: ReadonlyNonEmptyArray<BattleAttackRollRelationshipFact>;
        }
      | { readonly replacementTargetKind: "nonAttack" }
    ));
/** The triggering creature's saving throw against the ward. */
export type BattleTargetingSaveInterdictionOutcome = BattleD20TestOutcome & {
  /**
   * Required once the save stands failed, after its rerolls, added dice and
   * choice to succeed. It does nothing on a save that stands successful.
   */
  readonly failedOutcome?: BattleTargetingSaveInterdictionFailedOutcome;
};
type BattleTargetingSaveInterdictionOutcomeHoleBase = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "targetingSaveInterdictionOutcome";
  readonly label: string;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly triggeringProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly wardedCombatantId: CombatantId;
  readonly triggeringCombatantId: CombatantId;
  readonly triggeringTargetEventId: BattleHoleId;
  readonly ability: Extract<Ability, "wis">;
  readonly dc: DcSource;
  readonly choices: readonly CombatantId[];
  /** The roll mode of the triggering creature's saving throw, if anything gives it one. */
  readonly rollMode?: AttackRollMode;
  /** The triggering creature succeeds without rolling (ASSUMPTIONS A153). */
  readonly automaticSuccess?: true;
  /** The terms that reach the triggering creature's saving throw. */
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
} & BattleDamageTakenReactionRequests &
  BattleSavingThrowAfterRollHoleOptions;
export type BattleTargetingSaveInterdictionOutcomeHole =
  BattleTargetingSaveInterdictionOutcomeHoleBase &
    (
      | {
          readonly replacementTargetKind: "attackRoll";
          readonly attack?: BattleAttackTargetRequest;
          readonly relationshipFactRequest?: Extract<
            BattleTargetChoiceRelationshipFactRequest,
            { readonly kind: "attackRollTargetIsEnemy" }
          >;
          readonly targetSpatialFactRequest?: BattleWardNewTargetFactRequest;
          readonly spellTargetSpatialFactRequest?: BattleSpellTargetSpatialFactRequest;
          readonly spellLeapTargetSpatialFactRequest?: BattleSpellLeapTargetSpatialFactRequest;
          readonly spellAttackFactRequests?: ReadonlyNonEmptyArray<BattleSpellAttackFactRequest>;
        }
      | {
          readonly replacementTargetKind: "nonAttack";
          readonly spellTargetSpatialFactRequest?: BattleSpellTargetSpatialFactRequest;
          /** A familiar delivers the Touch spell to the new target. */
          readonly targetSpatialFactRequest?: BattleChosenTargetFactRequest<"spawnedCompanionTouchSpellTarget">;
        }
    );
export type BattleAttackDamageDispositionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "attackDamageDisposition";
  readonly label: string;
  readonly damageOccurrence: BattleDamageOccurrenceSource;
  /** The creature that deals the damage. Absent when none does. */
  readonly attackerId?: CombatantId;
  readonly targetId: CombatantId;
  readonly choices: readonly BattleAttackDamageDisposition[];
};
export type BattleOngoingSpellTargetChoiceHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "ongoingSpellTargetChoice";
  readonly label: string;
  readonly requiresTableSpatialFact: true;
  readonly casterId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly rangeFeet: MovementFeet;
  readonly targetSpatialFactRequest: Omit<
    BattleOngoingSpellTargetWithinRangeFact,
    "target"
  >;
  readonly choices: readonly BattleOngoingSpellTarget[];
};
export type BattleFallDamageLandingHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "fallDamageLanding";
  readonly label: string;
  readonly targetId: CombatantId;
};
export type BattleGrantedFlightEndDispositionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "grantedFlightEndDisposition";
  readonly label: string;
  readonly targetId: CombatantId;
  /**
   * What the table has to report before a creature may react to the fall
   * (Feather Fall), if it is the one that falls, or sees it within `rangeFeet`.
   */
  readonly fallingCreatureReactionRequests?: ReadonlyNonEmptyArray<
    Omit<BattleFallingCreatureMitigationTriggerFact, "witness"> & {
      readonly rangeFeet: MovementFeet;
    }
  >;
};
export type BattleWildShapeEquipmentDispositionHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "wildShapeEquipmentDisposition";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly formExecutionRef: BattleStatBlockExecutionScopeRef;
  readonly candidates: readonly WildShapeEquipmentObjectRef[];
  /**
   * The candidates whose disposition can't be "falls": worn magic items that
   * set an ability score. Omission means that any of them can fall.
   */
  readonly cannotFall?: readonly WildShapeEquipmentObjectRef[];
};
export type BattleReadyDeclarationHole = {
  readonly holeInstanceKey: HoleInstanceKey;
  readonly holeId: BattleHoleId;
  readonly kind: "readyDeclaration";
  readonly label: string;
  readonly actorId: CombatantId;
  readonly responseChoices: readonly import("./battle-subjects.ts").BattleReadyResponse[];
};
export type FlyEndCanStopFallReason = "hovering" | "otherMeans";
export type FlySpeedGrantEndFallWitness =
  | { readonly kind: "notAloft" }
  | { readonly kind: "canStopFall"; readonly reason: FlyEndCanStopFallReason }
  | {
      readonly kind: "cannotStopFall";
      readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
    };
export type BattleHole =
  | BattleFallDamageLandingHole
  | BattleGrantedFlightEndDispositionHole
  | BattleTargetChoiceHole
  | BattleHelpAttackAllyDecisionHole
  | BattleHelpAttackEnemyDecisionHole
  | BattleHelpAbilityCheckDecisionHole
  | BattleSpellCastReactionFactsHole
  | BattleTurnConstraintSomaticSpellFailureOutcomeHole
  | BattleLinkedEffectSeparationFactsHole
  | BattleAttachedMonsterReachFactsHole
  | BattleMountReachFactsHole
  | BattleNoSpellLeapTargetFactsHole
  | BattleUnitFeatureSphereFactsHole
  | BattleOngoingFeatureSizeChangeSpaceFactsHole
  | BattleMeleeAttackerDistanceFactsHole
  | BattlePhantasmReachFactsHole
  | BattleIllusoryImageMoveFactsHole
  | BattleAreaWindStrengthHole
  | BattleObjectTargetChoiceHole
  | BattleObjectContactTargetsHole
  | BattleObjectContactSavingThrowOutcomeHole
  | BattleObjectDropResolutionHole
  | BattleSpellAreaChoiceHole
  | BattleTeleportDestinationHole
  | BattleSummonedCreaturePlacementHole
  | BattleReanimatedCreaturesHole
  | BattleSummonedCreatureOrdersHole
  | BattleAccompaniedTeleportationHole
  | BattleSpatialMeleeSpellAttackProxyPositionHole
  | BattleFrightenedSourceSightHole
  | BattleHeldObjectFactsHole
  | BattleObjectInteractionRulingHole
  | BattleCompelledDropPositionHole
  | BattleWeaponDropPositionHole
  | BattleToolPossessionFactsHole
  | BattleCunningStrikeEndTurnCoverFactsHole
  | BattleSpawnedCompanionConnectionHole
  | BattleCompanionReappearancePlacementHole
  | BattleCompanionReappearanceInitiativeHole
  | BattleWeaponEnhancementTargetItemHole
  | BattleDamageTypeChoiceHole
  | BattleSpellTargetAllocationHole
  | BattleSpellTargetListHole
  | BattleAttackRollHole
  | BattleSpellAttackRollHole
  | BattleDamageRollHole
  | BattleSpellDamageRollHole
  | BattleAllocatedSpellDamageRollHole
  | BattleGrantedAreaSaveDamageActionDamageRollHole
  | BattleGlyphExplosiveRuneDamageRollHole
  | BattleSpellDamageReductionRollHole
  | BattleSourceDamageRollPenaltyRollHole
  | BattleDuplicateHitInterceptionRollHole
  | BattleRolledTurnBehaviorRollHole
  | BattleSpellTurnStartDamageRollHole
  | BattleSpellTurnEndDamageRollHole
  | BattleWoundHitPointLossRollHole
  | BattleTurnEndEtherealPhaseRollHole
  | BattleMeleeHitRetaliatoryDamageRollHole
  | BattlePhantasmDamageRollHole
  | BattleCollisionRepositionPersistentAreaSaveDamageRollHole
  | BattleAreaMovementDistanceDamageRollHole
  | BattleStationaryPersistentAreaSaveDamageRollHole
  | BattleTranslatingPersistentAreaSaveDamageRollHole
  | BattleOriginAttachedPersistentAreaSaveDamageRollHole
  | BattleSpatialManifestationPersistentAreaSaveDamageRollHole
  | BattleCasterMoveRepositionPersistentAreaSaveDamageRollHole
  | BattleSourceTurnStrikePersistentAreaSaveDamageRollHole
  | BattleSpellHealingRollHole
  | BattleSpellSkillChoiceHole
  | BattleSpellAbilityChoiceHole
  | BattleSpellTargetAbilityChoicesHole
  | BattleSpellConditionChoiceHole
  | BattleTemporaryAbilityCheckRollModeActiveEffectCountHole
  | BattleCompelledBehaviorOptionChoiceHole
  | BattleSpellCurseChoiceHole
  | BattleSpellShapeShiftFormChoiceHole
  | BattleSelfTransformationModeChoiceHole
  | BattleMovableLightPlacementHole
  | BattleSpellSavingThrowOutcomeHole
  | BattleGrantedAreaSaveDamageActionSavingThrowOutcomeHole
  | BattleGlyphExplosiveRuneSavingThrowOutcomeHole
  | BattleSpellTurnStartSavingThrowOutcomeHole
  | BattleStagedConditionRepeatSavingThrowOutcomeHole
  | BattleSaveGatedConditionRepeatSavingThrowOutcomeHole
  | BattlePersistentAreaSaveConditionSavingThrowOutcomeHole
  | BattlePersistentAreaSaveConditionEscapeSavingThrowOutcomeHole
  | BattlePersistentAreaSaveCompositeSavingThrowOutcomeHole
  | BattleStationaryPersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleTranslatingPersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleOriginAttachedPersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleSpatialManifestationPersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleCasterMoveRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleSourceTurnStrikePersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleCreatureTypeWardedAreaCrossingSavingThrowOutcomeHole
  | BattleDirectionalPersistentAreaSavingThrowOutcomeHole
  | BattleDirectionalPersistentAreaDirectionChoiceHole
  | BattleDirectedMoveDirectionChoiceHole
  | BattleConditionDirectedMoveSavingThrowOutcomeHole
  | BattleConditionEndTurnSavingThrowOutcomeHole
  | BattleConditionCountedEndTurnSavingThrowOutcomeHole
  | BattleTurnConstraintEndTurnSavingThrowOutcomeHole
  | BattleAbilityD20TestRollModeEndTurnSavingThrowOutcomeHole
  | BattlePersistentAreaSaveDamageRamMovementHole
  | BattleMovableZoneRepositionMovementHole
  | BattleCollisionRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleDirectedRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole
  | BattleDirectedRepositionPersistentAreaSaveDamageRollHole
  | BattleProtectionRelevantEffectSavingThrowOutcomeHole
  | BattleUnitFeatureSavingThrowOutcomeHole
  | BattleEmanationAuraMeleeHitSavingThrowOutcomeHole
  | BattleStatBlockAttackHitSavingThrowOutcomeHole
  | BattleUnitFeatureRollHole
  | BattleUnitFeatureDecisionHole
  | BattleHeroicInspirationDamageDieDecisionHole
  | BattleHeroicInspirationDamageDieReplacementHole
  | BattleHitPointHealingPoolDistributionHole
  | BattleHealingPoolTouchHole
  | BattleDeathSavingThrowHole
  | BattleStatBlockRechargeRollHole
  | BattleConcentrationSavingThrowHole
  | BattleInterruptDecisionHole
  | BattleEndTurnOccurrenceOrderHole
  | BattleSimultaneousDamageOrderHole
  | BattleSelfRestorationChoiceHole
  | BattleStartTurnOccurrenceOrderHole
  | BattleConsumableRecipientHole
  | BattleCantripDamageTemporaryHitPointsRecipientHole
  | BattleTemporaryHitPointChoiceHole
  | BattleTurnStartHeroicInspirationChoiceHole
  | BattleTriggeredUseDecisionHole
  | BattleSimultaneousEffectOrderHole
  | BattleCunningStrikeOptionHole
  | BattlePersistentAreaSourceTurnTranslationHole
  | BattlePersistentAreaSourceTurnStrikeHole
  | BattleMovementHole
  | BattleControlledVerticalSuspensionAltitudeChangeHole
  | BattleControlledVerticalSuspensionInitialRiseHole
  | BattleAbilityCheckHole
  | BattleSpellcastingAbilityCheckHole
  | BattleGrappleOutcomeHole
  | BattleShoveOutcomeHole
  | BattleTargetingSaveInterdictionOutcomeHole
  | BattleAttackDamageDispositionHole
  | BattleDamageRelationshipDecisionHole
  | BattleOngoingSpellTargetChoiceHole
  | BattleWildShapeEquipmentDispositionHole
  | BattleReadyDeclarationHole;

export type BattleAttackRollResult = AttackRollResult & {
  readonly activatedOngoingFeatureProcedureRef?: BattleProcedureExecutionRef;
  readonly missToHitReplacementProcedureRef?: BattleProcedureExecutionRef;
  readonly d20TestRerolls?: BattleAttackRollD20TestRerollDecisions;
  /** The dice added to the roll its rerolls leave, while it misses. */
  readonly d20TestAddedDice?: BattleAttackRollAddedDieDecisions;
};
export type BattleRolledDiceFill = {
  readonly kind: "rolledDice";
  readonly holeId: BattleHoleId;
  readonly value: readonly [RolledDiceGroup, ...RolledDiceGroup[]];
  readonly weaponDamageDiceRollChoice?: WeaponDamageDiceRollChoiceFill;
  readonly attackDamageDieFloorChoice?: AttackDamageDieFloorChoiceFill;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoiceFill;
  readonly spellDamageReroll?: BattleSpellDamageRerollDecision;
  readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierFill>;
};
export const ATTACK_DAMAGE_DIE_FLOOR_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE =
  "Attack damage die floor choices are not available for this damage-roll owner.";
export function attackDamageDieFloorChoiceUnsupportedIssue(
  damageRoll: BattleRolledDiceFill,
): string | null {
  return damageRoll.attackDamageDieFloorChoice === undefined
    ? null
    : ATTACK_DAMAGE_DIE_FLOOR_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE;
}
export const ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE =
  "Attack damage ability modifier choices are not available for this damage-roll owner.";
export function attackDamageAbilityModifierChoiceUnsupportedIssue(
  damageRoll: BattleRolledDiceFill,
): string | null {
  return damageRoll.attackDamageAbilityModifierChoice === undefined
    ? null
    : ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE;
}
export function validateRolledDiceFillForDiceExpr(
  fill: BattleRolledDiceFill,
  expr: DiceExpr,
): string | null {
  const spellDamageRollOptionsIssue =
    spellDamageRollOptionsUnsupportedIssue(fill);
  if (spellDamageRollOptionsIssue !== null) {
    return spellDamageRollOptionsIssue;
  }
  const attackDamageDieFloorChoiceIssue =
    attackDamageDieFloorChoiceUnsupportedIssue(fill);
  if (attackDamageDieFloorChoiceIssue !== null) {
    return attackDamageDieFloorChoiceIssue;
  }
  const attackDamageAbilityModifierChoiceIssue =
    attackDamageAbilityModifierChoiceUnsupportedIssue(fill);
  if (attackDamageAbilityModifierChoiceIssue !== null) {
    return attackDamageAbilityModifierChoiceIssue;
  }
  const validation = validateRolledDiceForDiceExpr(fill.value, expr);
  return validation === null ? null : validation.reason;
}
export type SpellDamageReductionRoll = {
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly targetId: CombatantId;
  readonly damageType: DamageType;
  readonly amount: {
    readonly dice: 1;
    readonly dieSize: 4;
  };
};
export type SourceDamageRollPenaltyFill = {
  readonly effectRef: BattleEffectExecutionRef;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly affectedCombatantId: CombatantId;
  readonly damageRollHoleId: BattleHoleId;
  readonly roll: DieRollResult;
};
export type SourceDamageRollPenaltyRoll = Omit<
  SourceDamageRollPenaltyFill,
  "roll"
> & {
  readonly amount: {
    readonly dice: 1;
    readonly dieSize: 8;
  };
};
export type BattleMovementFill = {
  readonly kind: "movement";
  readonly holeId: BattleHoleId;
  readonly value: BattleMovementFillValue;
};
export type BattlePersistentAreaSourceTurnTranslationFill = {
  readonly kind: "persistentAreaSourceTurnTranslation";
  readonly holeId: BattleHoleId;
  readonly value: {
    readonly affectedCombatantIdsInResolutionOrder: readonly CombatantId[];
    /**
     * For an affected creature, whether the area of each other casting of
     * the spell also holds it as this area moves into it ("Combining Spell
     * Effects"): needed when the battle has another casting of the spell.
     */
    readonly sameSpellAreaMembership?: readonly {
      readonly combatantId: CombatantId;
      readonly areas: import("./battle-subjects.ts").TranslatingAreaMembership;
    }[];
  };
};
export type BattlePersistentAreaSourceTurnStrikeFill = {
  readonly kind: "persistentAreaSourceTurnStrike";
  readonly holeId: BattleHoleId;
  readonly value:
    | {
        readonly kind: "strikesEnemyWithinReach";
        readonly targetId: CombatantId;
      }
    | { readonly kind: "noEnemyWithinReach" }
    /** The two have been farther apart than the spell allows, so it is over. */
    | { readonly kind: "casterTooFarAway" };
};
export type BattleSelfRestorationChoiceFill = {
  readonly kind: "selfRestorationChoice";
  readonly holeId: BattleHoleId;
  readonly value:
    | { readonly kind: "decline" }
    | { readonly kind: "remove"; readonly condition: SelfRestorationCondition };
};
/** Every creature the effect damages, in the order that it takes the damage. */
export type BattleSimultaneousDamageOrderFill = {
  readonly kind: "simultaneousDamageOrder";
  readonly holeId: BattleHoleId;
  readonly value: { readonly damagedIds: DamagedTogether };
};
export type BattleEndTurnOccurrenceOrderFill = {
  readonly kind: "endTurnOccurrenceOrder";
  readonly holeId: BattleHoleId;
  readonly value: {
    readonly occurrenceIds: readonly [
      BattleHoleId,
      BattleHoleId,
      ...BattleHoleId[],
    ];
  };
};
export type BattleStartTurnOccurrenceOrderFill = {
  readonly kind: "startTurnOccurrenceOrder";
  readonly holeId: BattleHoleId;
  readonly value: {
    readonly occurrenceIds: readonly [
      import("./identity.ts").BattleStartTurnOccurrenceId,
      import("./identity.ts").BattleStartTurnOccurrenceId,
      ...import("./identity.ts").BattleStartTurnOccurrenceId[],
    ];
  };
};
export type BattleConsumableRecipientFill = {
  readonly kind: "consumableRecipient";
  readonly holeId: BattleHoleId;
  readonly value: {
    readonly recipient:
      | { readonly kind: "drink" }
      | {
          readonly kind: "administer";
          readonly targetId: CombatantId;
          readonly distanceFeet: MovementFeet;
        };
    readonly swallowed: true;
  };
};
export type BattleTemporaryHitPointChoiceFill = {
  readonly kind: "temporaryHitPointChoice";
  readonly holeId: BattleHoleId;
  readonly value: BattleTemporaryHitPointChoice;
};
export type BattleTurnStartHeroicInspirationChoiceFill = {
  readonly kind: "turnStartHeroicInspirationChoice";
  readonly holeId: BattleHoleId;
  readonly value: BattleTurnStartHeroicInspirationChoice;
};
export type BattleTriggeredUseDecisionFill = {
  readonly kind: "triggeredUseDecision";
  readonly holeId: BattleHoleId;
  readonly value: TriggeredUseChoice;
};
/** The order the turn's creature gives the things that happen at one point. */
export type BattleSimultaneousEffectOrderFill = {
  readonly kind: "simultaneousEffectOrder";
  readonly holeId: BattleHoleId;
  readonly value: {
    readonly effects: readonly [
      BattleSimultaneousEffectRef,
      BattleSimultaneousEffectRef,
      ...BattleSimultaneousEffectRef[],
    ];
  };
};
/**
 * The kinds of fill a chosen use's body can ask for after its decision: a
 * saving throw (Topple's), a further choice (Forceful Blow's move), a move,
 * a grapple's outcome (Punch and Grab's), or a target named again with fresh
 * table facts (Punch and Grab's reach after an earlier use moved a creature).
 */
export const TRIGGERED_USE_FOLLOW_UP_FILL_KINDS = [
  "savingThrowOutcome",
  "unitFeatureDecision",
  "movement",
  "grappleOutcome",
  "targetChoice",
] as const;
export type TriggeredUseFollowUpFillKind =
  (typeof TRIGGERED_USE_FOLLOW_UP_FILL_KINDS)[number];
export type TriggeredUseFollowUpFill = Extract<
  BattleFill,
  { readonly kind: TriggeredUseFollowUpFillKind }
>;
/**
 * The fills an attack received for its triggered uses: the order of each
 * point's uses, decisions, and the follow-ups chosen uses ask for.
 */
export type TriggeredUseFills = {
  readonly orders: readonly BattleSimultaneousEffectOrderFill[];
  readonly decisions: readonly BattleTriggeredUseDecisionFill[];
  readonly followUps: readonly TriggeredUseFollowUpFill[];
};
export type BattleBrutalStrikeForcefulBlowMovementFill = {
  readonly kind: "movement";
  readonly holeId: BattleHoleId;
  readonly value: BattleBrutalStrikeForcefulBlowMovementFillValue;
};
/**
 * The move or the attack that the hole asks for isn't taken: a creature that has
 * to move has nowhere to go, or an attack that a spell allows isn't made. Only a
 * hole with `acceptsNotTaken` takes this answer.
 */
export type BattleNotTakenFill = {
  readonly kind: "notTaken";
  readonly holeId: BattleHoleId;
};
export type BattleFill =
  | {
      readonly kind: "fallDamageLanding";
      readonly holeId: BattleHoleId;
      readonly value: BattleRawFallDamage;
    }
  | {
      readonly kind: "grantedFlightEndDisposition";
      readonly holeId: BattleHoleId;
      readonly value: FlySpeedGrantEndFallWitness;
    }
  | BattleConsumableRecipientFill
  | BattleCantripDamageTemporaryHitPointsRecipientFill
  | BattleTemporaryHitPointChoiceFill
  | BattleTurnStartHeroicInspirationChoiceFill
  | BattleTriggeredUseDecisionFill
  | BattleSimultaneousEffectOrderFill
  | BattleCunningStrikeOptionFill
  | {
      readonly kind: "readyDeclaration";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly trigger: import("./battle-subjects.ts").ReadyTriggerDescription;
        readonly response: import("./battle-subjects.ts").BattleReadyResponse;
      };
    }
  | {
      readonly kind: "helpAttackAllyDecision";
      readonly holeId: BattleHoleId;
      readonly allyId: CombatantId;
    }
  | {
      readonly kind: "helpAttackEnemyDecision";
      readonly holeId: BattleHoleId;
      readonly targetEnemyId: CombatantId;
      readonly targetWithinFiveFeetOfHelper: boolean;
    }
  | {
      readonly kind: "helpAbilityCheckDecision";
      readonly holeId: BattleHoleId;
      readonly allyId: CombatantId;
      readonly skill: Skill;
      readonly allyCanBeAssisted: boolean;
    }
  | {
      readonly kind: "attackRoll";
      readonly holeId: BattleHoleId;
      readonly value: BattleAttackRollResult;
      readonly relationshipFacts?: ReadonlyNonEmptyArray<BattleAttackRollRelationshipFact>;
    }
  | BattleRolledDiceFill
  | {
      readonly kind: "damageTypeChoice";
      readonly holeId: BattleHoleId;
      readonly value: DamageType;
    }
  | {
      readonly kind: "savingThrowOutcome";
      readonly holeId: BattleHoleId;
      readonly value: BattleSavingThrowOutcomeValue;
      readonly spatialFacts?: readonly BattleTargetSpatialFact[];
      readonly relationshipFacts?: ReadonlyNonEmptyArray<BattleSavingThrowRelationshipFact>;
    }
  | {
      readonly kind: "conditionChoice";
      readonly holeId: BattleHoleId;
      readonly value: Condition;
    }
  | {
      readonly kind: "skillChoice";
      readonly holeId: BattleHoleId;
      readonly value: Skill;
    }
  | {
      readonly kind: "abilityChoice";
      readonly holeId: BattleHoleId;
      readonly value: Ability;
    }
  | {
      readonly kind: "targetAbilityChoices";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly choices: readonly {
          readonly targetId: CombatantId;
          readonly ability: Ability;
        }[];
      };
    }
  | {
      readonly kind: "temporaryAbilityCheckRollModeActiveEffectCount";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly activeOneMinuteEffectCount: number;
      };
    }
  | {
      readonly kind: "compelledBehaviorOptionChoice";
      readonly holeId: BattleHoleId;
      readonly value: BattleCompelledBehaviorOption;
    }
  | {
      readonly kind: "spellCurseChoice";
      readonly holeId: BattleHoleId;
      readonly value: SpellCurse;
    }
  | {
      readonly kind: "spellShapeShiftFormChoice";
      readonly holeId: BattleHoleId;
      readonly value: StatBlockId;
    }
  | {
      readonly kind: "selfTransformationModeChoice";
      readonly holeId: BattleHoleId;
      readonly value: SelfTransformationModeKind;
    }
  | {
      readonly kind: "wildShapeEquipmentDisposition";
      readonly holeId: BattleHoleId;
      readonly value: WildShapeEquipmentDispositionFillValue;
    }
  | {
      readonly kind: "movableLightPlacement";
      readonly holeId: BattleHoleId;
      readonly value: BattleMovableLightPlacementValue;
    }
  | {
      readonly kind: "heroicInspirationDamageDieDecision";
      readonly holeId: BattleHoleId;
      readonly value: BattleHeroicInspirationDamageDieDecision;
    }
  | {
      readonly kind: "heroicInspirationDamageDieReplacement";
      readonly holeId: BattleHoleId;
      readonly value: DieRollResult;
    }
  | {
      readonly kind: "unitFeatureDecision";
      readonly holeId: BattleHoleId;
      readonly value:
        | "use"
        | "decline"
        | BonusActionHealingMovementOrder
        | TacticalMasterReplacementDecision
        | RestoreOrSaveDamageEffect;
    }
  | {
      readonly kind: "hitPointHealingDistribution";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly allocations: readonly BattleHitPointHealingPoolAllocation[];
      };
      readonly spatialFacts: readonly BattleTargetSpatialFact[];
    }
  | {
      readonly kind: "healingPoolTouch";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly targetId: CombatantId;
        /** The Hit Points the creature regains, not its new total. */
        readonly hitPoints: Hp;
        readonly removeConditions: readonly Condition[];
      };
      readonly spatialFacts: readonly BattleTargetSpatialFact[];
    }
  | {
      readonly kind: "frightenedSourceSight";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly sourceFacts: readonly {
          readonly sourceId: CombatantId;
          readonly spatial: import("./battle-reducer/observer-sight.ts").ObserverSightSpatialFacts;
        }[];
      };
    }
  | {
      readonly kind: "heldObjectFacts";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly objectIds: readonly BattleObjectId[];
        /** Bind actual dropped objects to offered stocks; an empty list means none. */
        readonly droppedThrownGear?: readonly {
          readonly objectId: BattleObjectId;
          readonly resourcePoolRef: BattleResourcePoolExecutionRef;
          readonly quantity: PositiveIntegerType;
        }[];
      };
    }
  | {
      readonly kind: "objectInteractionRuling";
      readonly holeId: BattleHoleId;
      readonly value: ObjectInteractionRuling;
    }
  | BattleNotTakenFill
  | {
      readonly kind: "compelledDropPosition";
      readonly holeId: BattleHoleId;
      readonly value: { readonly positionId: BattleTablePositionId };
    }
  | {
      readonly kind: "weaponDropPosition";
      readonly holeId: BattleHoleId;
      readonly value: { readonly positionId: BattleTablePositionId };
    }
  | {
      readonly kind: "toolPossessionFacts";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly toolIdsOnPerson: readonly "poisoners_kit"[];
      };
    }
  | {
      readonly kind: "cunningStrikeEndTurnCoverFacts";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly cover: CunningStrikeEndTurnCoverDegree;
      };
    }
  | {
      readonly kind: "spawnedCompanionConnection";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly withinRange: true;
      };
    }
  | {
      readonly kind: "companionReappearancePlacement";
      readonly holeId: BattleHoleId;
      readonly value: BattleCompanionPlacement;
    }
  | {
      readonly kind: "companionReappearanceInitiative";
      readonly holeId: BattleHoleId;
      readonly value: InitiativeScore;
    }
  | {
      readonly kind: "weaponAttackDamageEnhancementTargetItem";
      readonly holeId: BattleHoleId;
      readonly value: BattleWeaponEnhancementTargetItemFact;
    }
  | {
      readonly kind: "targetChoice";
      readonly holeId: BattleHoleId;
      readonly value: CombatantId;
      readonly spatialFacts?: readonly BattleTargetSpatialFact[];
      readonly relationshipFacts?: ReadonlyNonEmptyArray<BattleTargetChoiceRelationshipFact>;
    }
  | BattleDamageRelationshipDecisionFill
  | {
      readonly kind: "targetSpatialFacts";
      readonly holeId: BattleHoleId;
      readonly spatialFacts: readonly BattleTargetSpatialFact[];
    }
  | {
      readonly kind: "areaWindStrength";
      readonly holeId: BattleHoleId;
      readonly value: BattleAreaWindStrength;
    }
  | {
      readonly kind: "turnConstraintSomaticSpellFailureOutcome";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly spellFailed: boolean;
      };
    }
  | {
      readonly kind: "objectTargetChoice";
      readonly holeId: BattleHoleId;
      readonly value: BattleObjectId;
      readonly spatialFacts: readonly Extract<
        BattleTargetSpatialFact,
        {
          readonly kind:
            | "spellObjectLightTarget"
            | "spellDistantObjectLightTarget"
            | "spellTouchedObjectTarget"
            | "spellDistantTouchedObjectTarget"
            | "spellObjectIgnition"
            | "spellManufacturedMetalObjectTarget"
            | "spellObjectTarget"
            | "spellObjectTargetSight"
            | "rangedAttackEnemyProximity"
            | "thrownWeaponLanding"
            | "attackObjectTarget"
            | "frightenedSourceSight";
        }
      >[];
    }
  | {
      readonly kind: "ongoingSpellTargetChoice";
      readonly holeId: BattleHoleId;
      readonly value: BattleOngoingSpellTarget;
      readonly spatialFacts: readonly BattleOngoingSpellTargetWithinRangeFact[];
    }
  | {
      readonly kind: "objectContactTargets";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly targetIds: readonly CombatantId[];
      };
      readonly spatialFacts: readonly BattleObjectContactTargetSpatialFact[];
    }
  | {
      readonly kind: "objectDropResolution";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly outcomes: readonly BattleObjectDropResolution[];
      };
    }
  | {
      readonly kind: "spellAreaChoice";
      readonly holeId: BattleHoleId;
      readonly value: BattleSpellAreaIdentityChoice;
    }
  | {
      readonly kind: "directionalPersistentAreaDirectionChoice";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly directionId: BattleLineDirectionId;
      };
    }
  | {
      readonly kind: "directedMoveDirectionChoice";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly directionId: BattleLineDirectionId;
      };
    }
  | {
      readonly kind: "movableZoneRamMovement";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly moveFeet: MovementFeet;
      };
    }
  | {
      readonly kind: "movableZoneRepositionMovement";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly moveFeet: MovementFeet;
        /** The caster's view of the destination, when the hole names one. */
        readonly casterSightFacts?: ObserverSightSpatialFacts;
      };
    }
  | {
      readonly kind: "teleportDestination";
      readonly holeId: BattleHoleId;
      readonly value: BattleTeleportDestinationFact;
    }
  | {
      readonly kind: "summonedCreaturePlacement";
      readonly holeId: BattleHoleId;
      readonly value: BattleSummonedCreaturePlacement;
    }
  | {
      readonly kind: "reanimatedCreatures";
      readonly holeId: BattleHoleId;
      readonly value: BattleReanimatedCreatures;
    }
  | {
      readonly kind: "summonedCreatureOrders";
      readonly holeId: BattleHoleId;
      readonly value: BattleSummonedCreatureOrders;
    }
  | {
      readonly kind: "accompaniedTeleportation";
      readonly holeId: BattleHoleId;
      readonly value: BattleAccompaniedTeleportationFact;
      /** What the damage of a blocked arrival can set off. */
      readonly spatialFacts?: readonly BattleTargetSpatialFact[];
    }
  | {
      readonly kind: "spatialMeleeSpellAttackProxyPosition";
      readonly holeId: BattleHoleId;
      readonly value: BattleSpatialMeleeSpellAttackProxyPosition;
    }
  | {
      readonly kind: "spellTargetAllocation";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly allocations: readonly BattleSpellTargetAllocation[];
      };
      readonly spatialFacts: readonly BattleSpellTargetAllocationSpatialFact[];
    }
  | {
      readonly kind: "spellTargetList";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly targetIds: readonly CombatantId[];
      };
      readonly spatialFacts: readonly BattleSpellTargetListSpatialFact[];
      readonly relationshipFacts?: ReadonlyNonEmptyArray<BattleSpellTargetListRelationshipFact>;
    }
  | {
      readonly kind: "deathSavingThrow";
      readonly holeId: BattleHoleId;
      readonly value: D20Roll;
      /** One entry for each of the hole's roll modifier terms with dice. */
      readonly d20RollModifierDice?: ReadonlyNonEmptyArray<BattleD20RollModifierDiceRoll>;
      readonly d20TestRerolls?: BattleDeathSavingThrowD20TestRerollDecisions;
      readonly d20TestAddedDice?: BattleDeathSavingThrowAddedDieDecisions;
    }
  | {
      readonly kind: "statBlockRechargeRoll";
      readonly holeId: BattleHoleId;
      readonly value: readonly BattleStatBlockRechargeRollResult[];
    }
  | {
      readonly kind: "concentrationSavingThrow";
      readonly holeId: BattleHoleId;
      readonly value: BattleConcentrationSavingThrowValue;
    }
  | {
      readonly kind: "attackDamageDisposition";
      readonly holeId: BattleHoleId;
      readonly value: BattleAttackDamageDisposition;
    }
  | {
      readonly kind: "targetingSaveInterdictionOutcome";
      readonly holeId: BattleHoleId;
      readonly value: BattleTargetingSaveInterdictionOutcome;
    }
  | {
      readonly kind: "interruptDecision";
      readonly holeId: BattleHoleId;
      readonly value: BattleInterruptDecision;
    }
  | BattlePersistentAreaSourceTurnTranslationFill
  | BattlePersistentAreaSourceTurnStrikeFill
  | BattleEndTurnOccurrenceOrderFill
  | BattleSimultaneousDamageOrderFill
  | BattleSelfRestorationChoiceFill
  | BattleStartTurnOccurrenceOrderFill
  | BattleMovementFill
  | {
      readonly kind: "controlledVerticalSuspensionAltitudeChange";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly direction: BattleVerticalSuspensionAltitudeDirection;
        readonly distanceFeet: MovementFeet;
      };
      readonly spatialFacts: readonly BattleTargetSpatialFact[];
    }
  | {
      readonly kind: "controlledVerticalSuspensionInitialRise";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly distanceFeet: MovementFeet;
      };
    }
  | {
      readonly kind: "abilityCheck";
      readonly holeId: BattleHoleId;
      readonly value: {
        readonly total: number;
        readonly d20TestRoll?: BattleD20TestRoll;
        /** Required exactly when the hole offers a d20 minimum. */
        readonly d20TestDieMinimum?: BattleD20TestDieMinimumDecision;
        readonly d20TestRerolls?: BattleAbilityCheckD20TestRerollDecisions;
        /** The dice added to the total the rerolls leave, while it stands failed. */
        readonly d20TestAddedDice?: BattleAbilityCheckAddedDieDecisions;
      };
      readonly spatialFacts?: readonly BattleAbilityCheckSpatialFact[];
      /**
       * Required exactly when the hole asks for it: which of the reactors the
       * hole lists the table places within range of the roller. Empty when
       * none is.
       */
      readonly reactionReductionRangeFacts?: readonly BattleReactionReductionRangeFact[];
    }
  | {
      readonly kind: "grappleOutcome";
      readonly holeId: BattleHoleId;
      readonly value: BattleGrappleOutcomeValue;
      readonly relationshipFacts?: ReadonlyNonEmptyArray<BattleSavingThrowRelationshipFact>;
    }
  | {
      readonly kind: "shoveOutcome";
      readonly holeId: BattleHoleId;
      readonly value: BattleShoveOutcomeValue;
      readonly relationshipFacts?: ReadonlyNonEmptyArray<BattleSavingThrowRelationshipFact>;
    };

import type {
  BattleObserverSenses,
  ObserverSightLineFacts,
  ObserverSightSpatialFacts,
} from "./battle-reducer/observer-sight.ts";
import type {
  RolledTurnBehavior,
  RolledTurnBehaviorRoll,
  RolledTurnBehaviorTable,
} from "./procedure-execution/rolled-turn-behavior.ts";
export type { BattleObserverSenses };

export type BattleResolutionCandidateInput = {
  readonly battleObserverSenses?: BattleObserverSenses;
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
};
export type BattleResolutionInput = BattleResolutionCandidateInput;
export type BattleResolutionInputForSubject<TSubject extends BattleSubject> =
  Omit<BattleResolutionCandidateInput, "subject"> & {
    readonly subject: TSubject;
  };
declare const admittedBattleResolutionInput: unique symbol;
type AdmittedBattleResolutionBrand = {
  readonly [admittedBattleResolutionInput]: true;
};
type DruidWildShapeSubject = Extract<
  BattleSubject,
  { readonly tag: "druidWildShape" }
>;
type UnitFeatureSubject = Extract<
  BattleSubject,
  { readonly tag: "unitFeature" }
>;
type BonusActionStandardActionAdmissionFacts =
  | {
      readonly admissionKind: "bonusActionStandardActionRejection";
      readonly subject: BonusActionStandardActionSubject;
      readonly bonusActionStandardActionRejection: {
        readonly reason: "staleSubject" | "unsupportedActOption";
        readonly message: string;
      };
    }
  | {
      readonly admissionKind: "bonusActionStandardAction";
      readonly subject: BonusActionStandardActionSubject & {
        readonly action: SpellBonusActionStandardAction;
      };
      readonly bonusActionStandardActionAdmission: {
        readonly actor: CharacterBattleCreatureState;
        readonly procedure: { readonly kind: "grantedAlternateActionCost" };
      };
    }
  | {
      readonly admissionKind: "bonusActionStandardAction";
      readonly subject: BonusActionStandardActionSubject;
      readonly bonusActionStandardActionAdmission: {
        readonly actor: CharacterBattleCreatureState;
        readonly procedure: {
          readonly kind: "supportedAlternateActionCost";
          readonly procedure: Extract<
            CharacterUnitProcedureExecution,
            { readonly kind: "unitSupportProfile" }
          > & {
            readonly execution: Extract<
              UnitSupportProcedureExecution,
              { readonly kind: "alternateActionCost" }
            >;
          };
        };
      };
    }
  | {
      readonly admissionKind: "bonusActionStandardAction";
      readonly subject: Extract<
        BonusActionStandardActionSubject,
        { readonly action: "dash" }
      >;
      readonly bonusActionStandardActionAdmission: {
        readonly actor: CharacterBattleCreatureState;
        readonly procedure: {
          readonly kind: "dashTemporaryHitPoints";
          readonly procedure:
            | (Extract<
                CharacterUnitProcedureExecution,
                { readonly kind: "unitFeature" }
              > & {
                readonly execution: Extract<
                  UnitFeatureProcedureExecution,
                  { readonly kind: "bonusActionDashTemporaryHitPoints" }
                >;
              })
            | (Extract<
                CharacterUnitProcedureExecution,
                { readonly kind: "unitSupportProfile" }
              > & {
                readonly execution: Extract<
                  UnitSupportProcedureExecution,
                  { readonly kind: "bonusActionDashTemporaryHitPoints" }
                >;
              });
        };
      };
    };
type UnitFeatureAdmissionFacts = {
  readonly admissionKind: "unitFeature";
  readonly unitFeatureAdmission: {
    readonly actor: CharacterBattleCreatureState;
    readonly procedure: Extract<
      CharacterUnitProcedureExecution,
      { readonly kind: "unitFeature" }
    >;
  };
};
type DruidWildShapeAdmissionFacts = {
  readonly admissionKind: "druidWildShape";
  readonly wildShapeAdmission: {
    readonly actor: CharacterBattleCreatureState;
    readonly procedure: {
      readonly kind: "unitFeature";
      readonly source: Extract<
        CharacterUnitProcedureSource,
        { readonly kind: "resourcePool" }
      >;
      readonly execution: Extract<
        UnitFeatureProcedureExecution,
        { readonly kind: "druidWildShapeKnownForm" }
      >;
    };
  };
};
type AdmittedBonusActionStandardActionMember<
  TInput extends BattleResolutionInput,
  TFacts extends BonusActionStandardActionAdmissionFacts =
    BonusActionStandardActionAdmissionFacts,
> = TFacts extends BonusActionStandardActionAdmissionFacts
  ? Omit<TInput, "subject"> &
      AdmittedBattleResolutionBrand &
      TFacts & {
        readonly subject: Extract<TInput["subject"], TFacts["subject"]>;
      }
  : never;
export type AdmittedBattleResolutionInputFor<
  TInput extends BattleResolutionInput,
> = TInput extends BattleResolutionInput
  ? AdmittedBattleResolutionInputMember<TInput>
  : never;

type AdmittedBattleResolutionInputMember<TInput extends BattleResolutionInput> =
  | ([
      Exclude<
        TInput["subject"],
        | BonusActionStandardActionSubject
        | DruidWildShapeSubject
        | UnitFeatureSubject
      >,
    ] extends [never]
      ? never
      : Omit<TInput, "subject"> &
          AdmittedBattleResolutionBrand & {
            readonly admissionKind: "general";
            readonly subject: Exclude<
              TInput["subject"],
              | BonusActionStandardActionSubject
              | DruidWildShapeSubject
              | UnitFeatureSubject
            >;
          })
  | ([Extract<TInput["subject"], UnitFeatureSubject>] extends [never]
      ? never
      : Omit<TInput, "subject"> &
          AdmittedBattleResolutionBrand &
          UnitFeatureAdmissionFacts & {
            readonly subject: Extract<TInput["subject"], UnitFeatureSubject>;
          })
  | ([Extract<TInput["subject"], DruidWildShapeSubject>] extends [never]
      ? never
      : Omit<TInput, "subject"> &
          AdmittedBattleResolutionBrand &
          DruidWildShapeAdmissionFacts & {
            readonly subject: Extract<TInput["subject"], DruidWildShapeSubject>;
          })
  | ([Extract<TInput["subject"], BonusActionStandardActionSubject>] extends [
      never,
    ]
      ? never
      : AdmittedBonusActionStandardActionMember<TInput>);
export type AdmittedBattleResolutionInput =
  AdmittedBattleResolutionInputFor<BattleResolutionInput>;
export type AdmittedBonusActionStandardActionBattleResolutionInput = Extract<
  AdmittedBattleResolutionInput,
  { readonly admissionKind: "bonusActionStandardAction" }
>;
export type AdmittedBonusActionStandardActionRejectionBattleResolutionInput =
  Extract<
    AdmittedBattleResolutionInput,
    { readonly admissionKind: "bonusActionStandardActionRejection" }
  >;
export type BattleInterruptRouteOptions =
  | {
      readonly replayingInterruptedProcedure?: never;
      readonly handledInterruptTrigger?: BattleInterruptTrigger;
      readonly handledInterruptOccurrence?: never;
      readonly recordedFills?: never;
      readonly recordedSubject?: never;
      readonly replayParentPosition?: never;
      readonly pendingAttackDamageReductions?: never;
      readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: never;
      readonly siphoningSpellCastCommitCheckpoint?: never;
      readonly spellAttackSequenceProgress?: never;
      readonly attackHitOrderProgress?: never;
    }
  | (BattleHandledInterruptRouteProjection & {
      readonly replayingInterruptedProcedure: true;
      /** The answers the interrupted procedure had accepted before its window. */
      readonly recordedFills?: readonly BattleFill[];
      readonly recordedSubject?: BattleSubject;
      readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
      readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
      readonly pendingAttackDamageReductions?: ReadonlyNonEmptyArray<BattlePendingAttackDamageReduction>;
      readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: BattleSpatialMeleeSpellAttackProxyCommitCheckpoint;
      readonly siphoningSpellCastCommitCheckpoint?: BattleSiphoningSpellCastCommitCheckpoint;
      readonly spellAttackSequenceProgress?: BattleSpellAttackSequenceProgress;
      readonly attackHitOrderProgress?: BattleAttackHitOrderProgress;
    });
/** Runtime-owned evidence for the weapon roll of this exact interrupted subject. */
export type BattleWeaponRollContinuation = {
  readonly subject: BattleSubject;
  readonly accepted: Extract<BattleFill, { readonly kind: "attackRoll" }>;
  readonly target: Extract<BattleFill, { readonly kind: "targetChoice" }>;
} & (
  | { readonly kind: "acceptedRoll" }
  | {
      readonly kind: "settledHit";
      readonly progress: BattleAttackHitOrderProgress;
    }
);

export type BattleInterruptConsumerOptions =
  | {
      readonly replayingInterruptedProcedure?: never;
      readonly weaponRollContinuation?: never;
      readonly handledInterruptTrigger?: BattleInterruptTrigger;
      readonly replayParentPosition?: never;
      readonly pendingAttackDamageReductions?: never;
      readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: never;
      readonly siphoningSpellCastCommitCheckpoint?: never;
      readonly spellAttackSequenceProgress?: never;
      readonly attackHitOrderProgress?: never;
    }
  | {
      readonly replayingInterruptedProcedure: true;
      readonly weaponRollContinuation?: BattleWeaponRollContinuation;
      readonly handledInterruptTrigger: BattleInterruptTrigger;
      readonly replayParentPosition?: BattleStartTurnOccurrenceSequenceCheckpoint;
      readonly pendingAttackDamageReductions?: ReadonlyNonEmptyArray<BattlePendingAttackDamageReduction>;
      readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: BattleSpatialMeleeSpellAttackProxyCommitCheckpoint;
      readonly siphoningSpellCastCommitCheckpoint?: BattleSiphoningSpellCastCommitCheckpoint;
      readonly spellAttackSequenceProgress?: BattleSpellAttackSequenceProgress;
      readonly attackHitOrderProgress?: BattleAttackHitOrderProgress;
    };
export type AttackBattleResolutionInput = BattleResolutionInputForSubject<
  Extract<BattleSubject, { readonly tag: "action"; readonly action: "attack" }>
> &
  BattleInterruptConsumerOptions;
export type MultiattackBattleResolutionInput = BattleResolutionInputForSubject<
  Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "multiattack" }
  >
>;
export type OffHandAttackBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "bonusAction"; readonly action: "offHandAttack" }
    >
  > &
    BattleInterruptConsumerOptions;
export type AttackActionOffHandAttackBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<BattleSubject, { readonly tag: "attackActionOffHandAttack" }>
  > &
    BattleInterruptConsumerOptions;
export type MartialArtsBonusUnarmedStrikeBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "bonusAction";
        readonly action: "martialArtsUnarmedStrike";
      }
    >
  > &
    BattleInterruptConsumerOptions;
export type StatBlockBonusActionOptionBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "bonusAction";
        readonly action: "statBlockActionOption";
      }
    >
  >;
export type HideBattleResolutionInput = BattleResolutionInputForSubject<
  | ActionHideSubject
  | (Extract<BattleSubject, { readonly tag: "bonusActionStandardAction" }> & {
      readonly action: "hide";
    })
>;
export type BonusActionStandardActionBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<BattleSubject, { readonly tag: "bonusActionStandardAction" }>
  >;
export type SearchBattleResolutionInput =
  BattleResolutionInputForSubject<ActionSearchSubject>;
export type GrappleBattleResolutionInput = BattleResolutionInputForSubject<
  Extract<BattleSubject, { readonly tag: "action"; readonly action: "grapple" }>
>;
export type ShoveBattleResolutionInput = BattleResolutionInputForSubject<
  Extract<BattleSubject, { readonly tag: "action"; readonly action: "shove" }>
>;
export type EscapeGrappleBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "escapeGrapple" }
    >
  >;
export type EscapeSpellRestraintBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "escapeSpellRestraint" }
    >
  >;
export type StudyPhantasmBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "studyPhantasm" }
    >
  >;
export type StudyIllusoryImageBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "studyIllusoryImage" }
    >
  >;
export type StanchWoundBattleResolutionInput = BattleResolutionInputForSubject<
  Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "stanchWound" }
  >
>;
export type DetachMonsterBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "detachCreature" }
    >
  >;
export type ExtinguishFireBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "extinguishFire" }
    >
  >;
export type EndMistCloudFormBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "endMistCloudForm" }
    >
  >;
export type EndMistCloudFormWithBonusActionBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "endMistCloudFormWithBonusAction";
      }
    >
  >;
export type RollEnclosingBarrierBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      { readonly tag: "action"; readonly action: "rollEnclosingBarrier" }
    >
  >;
export type ActionSpellBattleResolutionInput = BattleResolutionInputForSubject<
  Extract<BattleSubject, { readonly tag: "actionSpell" }>
> &
  BattleInterruptConsumerOptions &
  (
    | {
        readonly reactionContinuation?: {
          readonly subject: BattleSubject;
          readonly fills: readonly BattleFill[];
        };
        readonly glyphStoredSpellReleaseReplay?: never;
      }
    | {
        readonly reactionContinuation?: never;
        readonly glyphStoredSpellReleaseReplay: GlyphStoredSpellReleaseReplayInput;
      }
  );
export type BonusActionSpellBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<BattleSubject, { readonly tag: "bonusActionSpell" }>
  > &
    BattleInterruptConsumerOptions & {
      readonly reactionContinuation?: {
        readonly subject: BattleSubject;
        readonly fills: readonly BattleFill[];
      };
    };
export type BonusActionDashSpellBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<BattleSubject, { readonly tag: "bonusActionDashSpell" }>
  > & {
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
  };
export type UnitFeatureBattleResolutionInput = BattleResolutionInputForSubject<
  Extract<BattleSubject, { readonly tag: "unitFeature" }>
>;
export type UnitFeatureHeldWeaponActivationBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<BattleSubject, { readonly tag: "unitFeatureHeldWeaponActivation" }>
  >;
export type MonkFocusOptionBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<BattleSubject, { readonly tag: "monkFocusOption" }>
  >;
export type MonkFocusFlurryOfBlowsStrikeBattleResolutionInput =
  BattleResolutionInputForSubject<MonkFocusFlurryOfBlowsStrikeSubject> &
    BattleInterruptConsumerOptions;
export type DruidWildShapeBattleResolutionInput =
  BattleResolutionInputForSubject<
    Extract<BattleSubject, { readonly tag: "druidWildShape" }>
  >;

type WithAdmittedSubject<TInput extends BattleResolutionInput> =
  AdmittedBattleResolutionInputFor<TInput>;

export type AdmittedActionSpellBattleResolutionInput =
  WithAdmittedSubject<ActionSpellBattleResolutionInput>;
export type AdmittedBonusActionSpellBattleResolutionInput =
  WithAdmittedSubject<BonusActionSpellBattleResolutionInput>;
export type AdmittedBonusActionDashSpellBattleResolutionInput =
  WithAdmittedSubject<BonusActionDashSpellBattleResolutionInput>;
export type AdmittedUnitFeatureBattleResolutionInput =
  WithAdmittedSubject<UnitFeatureBattleResolutionInput>;
export type AdmittedUnitFeatureHeldWeaponActivationBattleResolutionInput =
  WithAdmittedSubject<UnitFeatureHeldWeaponActivationBattleResolutionInput>;
export type AdmittedMonkFocusOptionBattleResolutionInput =
  WithAdmittedSubject<MonkFocusOptionBattleResolutionInput>;
export type AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput =
  WithAdmittedSubject<MonkFocusFlurryOfBlowsStrikeBattleResolutionInput>;
export type AdmittedDruidWildShapeBattleResolutionInput =
  WithAdmittedSubject<DruidWildShapeBattleResolutionInput>;

export const BATTLE_INVALID_REASON_CODES = [
  "staleSubject",
  "wrongActor",
  "missingCombatant",
  "invalidFill",
  "unsupportedSubject",
  "unsupportedActOption",
] as const;
export type BattleInvalidReasonCode =
  (typeof BATTLE_INVALID_REASON_CODES)[number];

export type BattleResolutionCheckpointBoundary =
  | { readonly kind: "durableInterruptCheckpoint" }
  | { readonly kind: "durableContinuationCheckpoint" };

export const DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY = {
  kind: "durableContinuationCheckpoint",
} as const satisfies BattleResolutionCheckpointBoundary;

export type BattleOrdinaryHole = Exclude<
  BattleHole,
  { readonly kind: "interruptDecision" }
>;

export type BattleOrdinaryHoleFrontier<
  Holes extends ReadonlyNonEmptyArray<BattleOrdinaryHole> =
    ReadonlyNonEmptyArray<BattleOrdinaryHole>,
  Subject extends BattleSubject = BattleSubject,
  Procedure extends BattlePendingProcedure = BattlePendingProcedure,
> = {
  readonly kind: "holes";
  readonly replaySubject: Subject;
  readonly holes: Holes;
  readonly pendingProcedure: Procedure;
};

export type BattleInputFrontier =
  | BattleOrdinaryHoleFrontier
  | BattleInterruptDecisionFrontier;

export type BattleMarkedSecondaryOutcome = {
  readonly work: BattleDeferredMarkedSecondaryDamage;
} & (
  | { readonly kind: "settled"; readonly event: BattleAfterDamageEvent }
  | { readonly kind: "skipped" }
);

export type BattleResolutionResult =
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly markedSecondaryOutcome?: BattleMarkedSecondaryOutcome;
      readonly routeEvents?: BattleReducerRouteEvents;
      readonly fallLanding?: BattleFallDamageLandingOutcome;
      readonly objectDamages?: readonly BattleObjectDamageOutcome[];
      readonly objectIgnitions?: readonly BattleObjectIgnitionOutcome[];
      readonly droppedObjects?: readonly BattleDroppedObjectOutcome[];
      readonly shovePushes?: readonly BattleShovePushOutcome[];
      readonly teleports?: readonly BattleTeleportOutcome[];
      readonly movements?: readonly BattleMovementOutcome[];
      readonly divineSense?: BattleDivineSenseOutcome;
    }
  | {
      readonly tag: "needsHoles";
      readonly state: BattleState;
      readonly frontier: BattleInputFrontier;
      readonly snapshot: BattleSnapshot;
      /** Set when this result advances the runtime's durable checkpoint. */
      readonly checkpointBoundary?: BattleResolutionCheckpointBoundary;
      readonly spellAttackSequenceProgress?: BattleSpellAttackSequenceProgress;
      readonly markedSecondaryOutcome?: BattleMarkedSecondaryOutcome;
      readonly routeEvents?: BattleReducerRouteEvents;
    }
  | {
      readonly tag: "invalid";
      readonly reason: BattleInvalidReasonCode;
      readonly message: string;
      readonly snapshot: BattleSnapshot;
      readonly routeEvents?: BattleReducerRouteEvents;
      /**
       * The table placed the target of a Reaction attack or of a readied spell
       * where it can't be reached. Once the Reaction was chosen, that ends it
       * (the interrupt lifecycle reads this); before, the choice is refused.
       */
      readonly reactionCannotReachTarget?: true;
    };
/**
 * A result commits its state when it resolves, or when it stops for holes at a
 * durable checkpoint boundary.
 */
export function battleResolutionResultCommitsState(
  result: BattleResolutionResult,
): boolean {
  return (
    result.tag === "resolved" ||
    (result.tag === "needsHoles" && result.checkpointBoundary !== undefined)
  );
}

export type BattleOrdinaryNeedsHolesResult<
  Holes extends ReadonlyNonEmptyArray<BattleOrdinaryHole> =
    ReadonlyNonEmptyArray<BattleOrdinaryHole>,
  Subject extends BattleSubject = BattleSubject,
  Procedure extends BattlePendingProcedure = BattlePendingProcedure,
> = Omit<
  Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
  "frontier"
> & {
  readonly frontier: BattleOrdinaryHoleFrontier<Holes, Subject, Procedure>;
};

/** A procedure outcome that cannot request additional execution input. */
export type BattleTerminalResolutionResult = Exclude<
  BattleResolutionResult,
  { readonly tag: "needsHoles" }
>;

export type BattleFallingCreatureMitigationLandingResult =
  | {
      readonly tag: "mitigated";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly routeEvents?: BattleReducerRouteEvents;
      readonly targetId: CombatantId;
      readonly fallDamagePrevented: true;
      readonly fallingPronePrevented: true;
    }
  | {
      readonly tag: "unmitigated";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly routeEvents?: BattleReducerRouteEvents;
      readonly targetId: CombatantId;
      readonly fallDamagePrevented: false;
      readonly fallingPronePrevented: false;
    }
  | {
      readonly tag: "invalid";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly routeEvents?: BattleReducerRouteEvents;
      readonly reason: "missingCombatant";
      readonly message: string;
    };
export type BattleRawFallDamage = {
  readonly kind: "rawFallDamage";
  readonly amount: DamageAmount;
};
/** What the creature that landed took from the fall. */
export type BattleFallDamageLandingOutcome = {
  readonly targetId: CombatantId;
  /** After Slow Fall, Resistance and the like; 0 if it avoided all of it. */
  readonly effectiveFallDamage: DamageAmount;
  readonly fallingPronePrevented: boolean;
};

/**
 * Durable committed mechanical checkpoint for a Battle Runtime state.
 * Continuation frontiers, allocation/replay bookkeeping, and presentation
 * joins are projected separately.
 */
export type BattleSnapshot = {
  readonly battleId: BattleId;
  readonly round: RoundType;
  readonly currentActorId: CombatantId;
  readonly turnOrder: readonly CombatantId[];
  readonly combatants: readonly BattleCreatureSnapshot[];
  readonly companions: readonly BattleCompanionSnapshot[];
  readonly storedLightEmitters: readonly BattleStoredLightEmitter[];
  readonly lightEmitters: readonly BattleLightEmitter[];
  readonly obscurementZones: readonly BattleObscurementZone[];
  readonly turn: BattleTurnSnapshot;
  readonly readiedResponses: {
    readonly spells: readonly BattleReadiedSpellSnapshot[];
    readonly actionsOrMovements: readonly BattleReadiedResponseSnapshot[];
  };
  readonly helpAttackMarkers: readonly BattleHelpAttackSnapshot[];
  readonly helpAbilityCheckMarkers: readonly BattleHelpAbilityCheckSnapshot[];
  readonly emanationAuras: readonly BattleEmanationAuraSnapshot[];
  readonly creatureTypeWardedAreas: readonly BattleCreatureTypeWardedAreaSnapshot[];
  readonly soundlessAreas: readonly BattleSoundlessAreaSnapshot[];
  readonly movementCostAreas: readonly BattleMovementCostArea[];
  readonly illusoryImages: readonly BattleIllusoryImageSnapshot[];
};

/**
 * One ward against creature types in the battle: whose spell it is, the types
 * it hampers, whether it keeps them out or in, and the creatures the table last
 * reported inside it.
 */
export type BattleCreatureTypeWardedAreaSnapshot = {
  readonly sourceCombatantId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly creatureTypes: ReadonlyNonEmptyArray<CreatureType>;
  readonly direction: BattleCreatureTypeWardDirection;
  readonly insideIds: readonly CombatantId[];
};

/**
 * One soundless area in the battle: whose spell it is, and the creatures the
 * table last reported entirely inside it.
 */
export type BattleSoundlessAreaSnapshot = {
  readonly sourceCombatantId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly insideIds: readonly CombatantId[];
};

/**
 * One illusory image in the battle: whose spell it is, and the creatures that
 * know it for an illusion and see through it.
 */
export type BattleIllusoryImageSnapshot = {
  readonly sourceCombatantId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly discernedByIds: readonly CombatantId[];
};

/**
 * One Emanation aura in the battle: its origin and procedure, its size, whether
 * it gives its grants now, and the creatures besides its origin the table last
 * reported it reaches.
 */
export type BattleEmanationAuraSnapshot = {
  readonly originId: CombatantId;
  readonly auraRef: BattleProcedureExecutionRef;
  readonly radiusFeet: MovementFeet;
  /**
   * The persistent area it surrounds, when it surrounds one instead of its
   * origin: the pack of Conjure Animals, near which only its origin benefits.
   */
  readonly aroundAreaId?: BattleAreaId;
  readonly active: boolean;
  readonly memberIds: readonly CombatantId[];
};

/**
 * The mechanical frontier for choosing an interrupt procedure.
 *
 * This is intentionally not part of BattleSnapshot: a frontier describes an
 * open decision in an in-flight execution, while BattleSnapshot is the
 * durable committed mechanical checkpoint callers can persist.
 */
export type BattleInterruptDecisionFrontier = {
  readonly kind: "interruptDecision";
  readonly trigger: BattleInterruptTrigger;
  readonly decisionHole: BattleInterruptDecisionHole;
  readonly choices: ReadonlyNonEmptyArray<BattleInterruptProcedureChoice>;
  readonly stackDepth: BattleReplayStackDepth;
};

/**
 * Where a creature that isn't on the battlefield is: in the demiplane a spell
 * holds it in, on the Ethereal Plane until its next turn or the end of the
 * spell, or on another plane for good.
 */
export const BATTLE_CREATURE_AWAY_PLACES = [
  "etherealPlane",
  "harmlessDemiplane",
  "anotherPlane",
] as const;
export type BattleCreatureAwayPlace =
  (typeof BATTLE_CREATURE_AWAY_PLACES)[number];

type BattleCreatureSnapshotCommon = {
  readonly combatantId: CombatantId;
  /**
   * What the creature is without the form a spell gave it. Present only while
   * it has one: `origin` is then the form's Stat Block.
   */
  readonly trueFormOrigin?: BattleCreatureOriginSnapshot;
  /** Whose spell brought the creature into the battle, if one did. */
  readonly summonerId?: CombatantId;
  /** What its summoner told it, for a creature that takes orders. */
  readonly orders?: SummonedCreatureOrdersStatus;
  /** Its spell is over, and it disappears as this round starts. */
  readonly fadesUntilRound?: RoundType;
  /** Its body became another creature. */
  readonly bodyReanimated?: true;
  /** The mount the creature rides, if any. */
  readonly mountId?: CombatantId;
  readonly initiative: InitiativeScore;
  readonly hp: Hp;
  readonly maxHp: Hp;
  readonly tempHp: Hp;
  readonly nextEffectOrdinal: BattleEffectExecutionOrdinal;
  readonly activeEffectOccurrences: readonly {
    readonly kind: "activeEffect";
    readonly effectRef: BattleEffectExecutionRef;
    readonly activeEffectKind: BattleActiveEffect["kind"];
    readonly location: BattleActiveEffectOccurrenceLocation;
  }[];
  readonly armorClass: ArmorClass;
  readonly size: Size;
  readonly exhaustionLevel: BattleExhaustionLevel;
  readonly zeroHpLifecycle: BattleCreatureZeroHpLifecycleSnapshot;
  readonly conditions: readonly Condition[];
  /** Present only while the creature isn't on the battlefield. */
  readonly awayFromBattlefield?: BattleCreatureAwayPlace;
  readonly concentrating: boolean;
  readonly dodging: boolean;
  readonly reactionAvailable: boolean;
  readonly movement: {
    readonly speedFeet: MovementFeet;
    readonly spentFeet: MovementFeet;
    readonly remainingFeet: MovementFeet;
    readonly speedKinds: readonly {
      readonly kind: BattleMovementSpeedKind;
      readonly speedFeet: MovementFeet;
      readonly remainingFeet: MovementFeet;
    }[];
  };
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
};

export type BattleActiveEffectOccurrenceLocation =
  | { readonly kind: "nonSpatial" }
  | { readonly kind: "area"; readonly areaId: BattleAreaId }
  | {
      readonly kind: "line";
      readonly areaId: BattleAreaId;
      readonly directionId: BattleLineDirectionId;
    }
  | { readonly kind: "object"; readonly objectId: BattleObjectId };

export type BattleCreatureSnapshot = BattleCreatureSnapshotCommon &
  (
    | {
        readonly origin: Extract<
          BattleCreatureOriginSnapshot,
          { readonly kind: "character" }
        >;
      }
    | {
        readonly origin: Extract<
          BattleCreatureOriginSnapshot,
          { readonly kind: "statBlock" }
        >;
      }
  );

export type BattlePresentedCreatureSnapshot = BattleCreatureSnapshot & {
  readonly displayName: import("./battle-creature-display-name.ts").BattleCreatureDisplayName;
};

export type BattlePresentedSnapshot = Omit<BattleSnapshot, "combatants"> & {
  readonly combatants: readonly BattlePresentedCreatureSnapshot[];
};

export type BattleSnapshotPresentationIssue = {
  readonly tag: "battleSnapshotPresentationIssue";
  readonly reason: "missingStatBlockPresentation" | "invalidDisplayName";
  readonly combatantId: CombatantId;
};

export type BattleInterruptChoicePresentationIssue = {
  readonly tag: "battleInterruptChoicePresentationIssue";
  readonly reason: "missingSubjectPresentation";
  readonly responderId: CombatantId;
  readonly choiceKind: Exclude<
    BattleInterruptProcedureChoice,
    { readonly kind: "reactionModifier" }
  >["kind"];
  readonly subject: BattleSubject;
};

export type BattlePresentationIssue =
  | BattleSnapshotPresentationIssue
  | BattleInterruptChoicePresentationIssue;

export type BattleSnapshotPresentationIssues =
  ReadonlyNonEmptyArray<BattleSnapshotPresentationIssue>;

export type BattleInterruptChoicePresentationIssues =
  ReadonlyNonEmptyArray<BattleInterruptChoicePresentationIssue>;

export type BattlePresentationIssues =
  ReadonlyNonEmptyArray<BattlePresentationIssue>;

export type BattleTurnSnapshot = {
  readonly actionResources: readonly RuntimeActionResource[];
  readonly actionTakenThisTurn: boolean;
  /** The current turn's unspent Bonus Action quota, not discovered action availability. */
  readonly bonusActionQuotaAvailable: boolean;
  /** What the current actor's roll for its turn makes it do, while that lasts. */
  /** What the current actor rolled to do this turn. */
  readonly rolledTurnBehavior: RolledTurnBehavior | null;
  /** The current turn's free object interaction. */
  readonly objectInteraction: ObjectInteractionState;
  readonly jumpDistanceMultiplier: BattleJumpDistanceMultiplier | null;
  readonly heightenedStepOfTheWindCarriedCreatures: readonly HeightenedStepOfTheWindCarriedCreature[];
  readonly spellSlotUsesThisTurn: readonly BattleTurnSpellSlotUse[];
  readonly levelOnePlusSpellCastsThisTurn: readonly CombatantId[];
  readonly quickenedLevelOnePlusSpellCastsThisTurn: readonly CombatantId[];
  readonly attackRollMadeThisTurn: boolean;
  /** Whether a weapon change is left from the last Attack action attack. */
  readonly weaponChangeAfterAttack: WeaponChangeAfterAttackState;
  readonly brutalStrikeChosenThisTurn: boolean;
  readonly selfAltitudeMovementSpentFeet?: MovementFeet;
  readonly attackDamageRidersUsedThisTurn: readonly AttackDamageRiderUsage[];
  readonly markedDamageSecondaryTargetUses?: ReadonlyNonEmptyArray<BattleProcedureExecutionRef>;
  readonly stunningStrikesUsedThisTurn: readonly StunningStrikeUsage[];
  readonly recklessAttackWhileRagingUsedThisTurn: readonly RecklessAttackWhileRagingUsage[];
  readonly weaponDamageDiceRollChoicesUsedThisTurn: readonly WeaponDamageDiceRollChoiceUsage[];
  readonly weaponMasteryCleaveAttackersUsedThisTurn: readonly CombatantId[];
  readonly attackRollDefensesTriggeredThisTurn: readonly import("./battle-reducer/attack-roll-defense.ts").AttackRollDefenseTurnEffect[];
  readonly huntersPreyHordeBreakerUsedThisTurn: readonly AttackDamageRiderUsage[];
  readonly grapplerPunchAndGrabUsedThisTurn: readonly CombatantId[];
  readonly lightWeaponAttackMade?: {
    readonly weaponItemId: BattleObjectId;
    /**
     * The Light property's one extra attack this turn has been made, as a
     * Bonus Action or, with Nick, as part of the Attack action.
     */
    readonly extraAttackMade?: true;
  };
  readonly dashMovementBonusFeet: MovementFeet;
  readonly disengaged: boolean;
};

export type BattleReadiedSpellSnapshot = BattleReadiedSpell & {
  readonly casterId: CombatantId;
};

export type BattleReadiedResponseSnapshot = Omit<
  BattleReadiedResponse,
  "response"
> & {
  readonly actorId: CombatantId;
  readonly response: import("./battle-subjects.ts").BattleReadyResponseSnapshot;
};

export type BattleHelpAttackSnapshot = BattleHelpAttack;

export type BattleHelpAbilityCheckSnapshot = BattleHelpAbilityCheck;

export type BattleCreatureOriginSnapshot =
  | {
      readonly kind: "character";
      // Authored identity retained for settlement / catalog reference. Not an
      // execution or replay key.
      readonly characterId: CharacterId;
      readonly attunement?: { readonly kind: "available" | "ended" };
      readonly execution: {
        readonly scopeRef: BattleCharacterExecutionScopeRef;
        readonly procedureBindings: readonly CharacterProcedureBindingSnapshot[];
      };
      readonly attackExecution: {
        readonly scopeRef: BattleAttackExecutionScopeRef;
        readonly attackProcedureRef: BattleAttackProcedureExecutionRef | null;
        readonly unarmedStrikeProcedureRef: BattleAttackProcedureExecutionRef;
        readonly offHandAttackProcedureRef: BattleAttackProcedureExecutionRef | null;
        readonly otherOwnedWeaponAttackProcedureRefs: readonly BattleAttackProcedureExecutionRef[];
      };
      readonly resources: readonly BattleCharacterResourceSnapshot[];
      readonly heroicInspiration: HeroicInspiration;
      readonly druidWildShapeAvailableForms: readonly {
        readonly statBlockId: StatBlockId;
        readonly execution: StatBlockExecutionSnapshot;
      }[];
      readonly spellcasting: {
        readonly spellSlots: CharacterBattleSpellcastingExecutionState["spellSlots"];
      } | null;
    }
  | {
      readonly kind: "statBlock";
      // Authored identity retained for settlement / companion reappearance. Not
      // an execution or replay key.
      readonly statBlockId: StatBlockId;
      readonly execution: StatBlockExecutionSnapshot;
    };

export type BattleCharacterResourceSnapshot =
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly usage: "unlimited";
      readonly usedThisTurn: boolean;
    }
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly usage: "limited";
      readonly usesRemaining: number;
      readonly usedThisTurn: boolean;
    }
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly usage: "pointPool";
      readonly pointsRemaining: number;
    };
export type CharacterBattleCreatureState = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "character" }
  >;
};
export type StatBlockBattleCreatureState = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "statBlock" }
  >;
};

export type BattleCreatureZeroHpLifecycleSnapshot =
  | {
      readonly policy: "diesAtZeroHp";
      readonly dead: boolean;
    }
  | {
      readonly policy: "usesDeathSavingThrows";
      readonly deathSaves: DeathSaveRuntimeState;
    };

export type { BattleAttackExecutionSelection } from "./battle-subjects.ts";

export type {
  GlyphDurableOccurrenceActiveEffect,
  GlyphDurableOccurrenceAnchor,
} from "./active-effect/types.ts";

export type {
  GlyphStoredSpellInvocation,
  GlyphStoredSpellInvocationCandidate,
} from "./glyph-stored-spell-invocation.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE
