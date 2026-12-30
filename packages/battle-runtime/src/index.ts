export type {
  HeldItemChargePool,
  HeldItemChargePoolInit,
  HeldItemLastChargeDestruction,
} from "./held-item-charge-pool.ts";

export { RANGED_SPELL_ATTACK_TARGET_SPATIAL_FACT_KINDS } from "./battle-state-execution.ts";
export { D20_TEST_DIE_MINIMUM_EFFECT_KIND } from "./battle-state-execution.ts";
export {
  ATTACK_DAMAGE_USE_LABEL,
  isAttackDamageUseLabel,
  namedAttackDamageUseLabel,
} from "./battle-reducer/attack-damage-use-label.ts";
export { frontierWithPresentedTriggeredUses } from "./battle-triggered-use-presentation.ts";
export { spellCastingCost } from "./spell-casting-cost.ts";
export { creatureSpellProcedure } from "./creature-spell-procedure.ts";
export { characterSpellProcedure } from "./character-execution-queries.ts";
export * from "./consumer-protocol.ts";

export {
  BattleMechanicalFrontierSchema,
  BattleMechanicalHoleSchema,
  BattleMechanicalInterruptDecisionHoleSchema,
  BattleMechanicalInterruptChoiceSchema,
  BattleMechanicalOrdinaryHoleSchema,
  battleMechanicalFrontier,
  type BattleMechanicalFrontier,
  type BattleMechanicalFrontierResult,
  type BattleMechanicalFrontierIssue,
  type BattleMechanicalHole,
  type BattleMechanicalInterruptDecisionHole,
  type BattleMechanicalInterruptChoice,
  type BattleMechanicalOrdinaryHole,
} from "./battle-mechanical-frontier.ts";

export {
  BattleAttackExecutionScopeRef,
  BattleAttackProcedureExecutionRef,
  BattleCharacterExecutionScopeRef,
  BattleCompanionFormId,
  BattleMovableLightId,
  BattleLineDirectionId,
  BattleReplayStackDepth,
  BattleResourcePoolExecutionRef,
  BattleSpellAccessExecutionRef,
  SpellId,
  battleAttackExecutionScopeRef,
  battleAttackProcedureExecutionRef,
  battleAreaId,
  battleCharacterExecutionScopeRef,
  battleCompanionFormId,
  battleExecutionScopeOrdinal,
  battleProcedureExecutionRef,
  battleProcedureExecutionRefBelongsToCombatant,
  battleStatBlockExecutionScopeRef,
  battleResourcePoolExecutionRef,
  battleSpellAccessExecutionRef,
  battleMovableLightId,
  battleLineDirectionId,
  battleReplayStackDepth,
  battleSpellEffectOccurrenceId,
  characterId,
  spellId,
  BattleAreaId,
  BattleEffectExecutionRef,
  BattleEffectExecutionOrdinal,
  BattleExecutionScopeCursor,
  BattleProcedureExecutionCursor,
  BattleStartTurnOccurrenceId,
  BattleStatBlockExecutionScopeRef,
  StatBlockSpellcastingGroupOrdinal,
  StatBlockSpellcastingInvocationOrdinal,
  BattleSpellEffectOccurrenceId,
} from "./identity.ts";

export {
  BattleInitiativePositionSchema,
  battleInitiativePosition,
  type BattleInitiativePosition,
} from "./battle-initiative-position.ts";

export {
  BATTLE_REDUCER_ROUTE_FILL_KINDS,
  BATTLE_REDUCER_ROUTE_HOLE_KINDS,
} from "./battle-reducer/reducer-route-protocol.ts";
export type {
  CharacterExecutionAdmission,
  CharacterExecutionState,
  CharacterProcedureBinding,
  CharacterUnitProcedureOwnership,
} from "./character-execution-admission.ts";

export {
  battleRuntimeSessionDescendsFrom,
  emptyBattleRuntimeContext,
  type BattleRuntimeContext,
  type CharacterBattleRuntimeContext,
  type SpellPresentationSource,
  type RetainedCompanionBattleSelection,
} from "./battle-runtime-context.ts";

export {
  D20_TEST_KINDS,
  D20_TEST_ROLL_MODES,
  TABLE_D20_TEST_CIRCUMSTANCE_SOURCES,
  combineD20TestRollMode,
  mechanicalD20TestRollModeSources,
  mechanicalD20TestRollMode,
  proneAttackRollModeSources,
  effectiveD20TestRollMode,
  type BattleD20TestRequestRef,
  type D20TestKind,
  type D20TestRollMode,
  type D20TestRollModeSources,
  type D20TestOrdinal,
  type TableD20TestCircumstanceDecisionAdmissionIssue,
  type TableD20TestCircumstanceDecisionIssue,
} from "./d20-test-circumstance.ts";

export {
  characterProcedureBinding,
  characterProcedureBindingSnapshots,
} from "./character-execution-admission.ts";

export type {
  BattleStatBlockExecutionSource,
  StatBlockExecutionAdmission,
  StatBlockExecutionRestoreIssue,
  StatBlockExecutionRestoration,
  StatBlockExecutionSnapshot,
  StatBlockExecutionState,
  StatBlockProcedureBinding,
  StatBlockProcedureBindingSnapshot,
  StatBlockResourcePoolState,
} from "./stat-block-execution.ts";

export {
  restoreStatBlockExecutionAdmission,
  restoreAuthoredStatBlockExecutionAdmission,
  restoreStatBlockExecutionAdmissions,
  statBlockExecutionSnapshot,
} from "./stat-block-execution.ts";

export {
  projectAuthoredStatBlock,
  statBlockUsesDependOnLair,
  type AuthoredStatBlockProjection,
} from "./stat-block-authored-projection.ts";
export {
  battleStatBlockProjectionFailureMessage,
  type BattleStatBlockProjectionFailure,
} from "./stat-block-projection-failure.ts";

export type { ZeroHpLifecycle } from "./zero-hp-lifecycle.ts";

export {
  BATTLE_TRACE_HOLE_KINDS,
  battleActTraceCheckpoint,
  battleResolutionTraceCheckpoint,
  battleTraceHoleKinds,
  type BattleTraceCheckpoint,
  type BattleTraceHoleKind,
} from "./battle-trace-contract.ts";

export { objectInvisibleBenefitDenied } from "./battle-reducer/attack-roll.ts";
export { sameSpellAreaRivals } from "./battle-reducer/same-spell-area-overlap.ts";
export { SameSpellAreaMembershipSchema } from "./battle-subjects.ts";

export {
  BattleActPresentationSchema,
  BattleInterruptDecisionFillSchema,
  battleInterruptDecisionFillSchema,
  BattleCheckpointFrontierEnvelopeSchema,
  BattleFallingCreatureMitigationTriggerFactSchema,
  BattleInterruptProcedureChoiceSchema,
  BattleInterruptDecisionFrontierSchema,
  BattlePendingProcedureSchema,
  BattleSpellPresentationSchema,
  BattleSpellAreaChoiceSchema,
  BattleSpellAreaMembershipChoiceSchema,
  BattleSpellStagedConditionAreaMembershipChoiceSchema,
  BattleHoleIdSchema,
  BattleUnitSupportSourceSchema,
} from "./battle-reducer/battle-codecs.ts";

export { interruptChoiceResponderId } from "./battle-state-execution.ts";
export { ALLOCATED_SPELL_DAMAGE_CHOICE_REJECTION_PRIORITY } from "./battle-reducer/spells-damage-fills.ts";
export {
  SpellCombiningKeySchema,
  type SpellCombiningKey,
} from "./procedure-execution/spell-combining-key.ts";
export {
  SAVING_THROW_COVER_RULINGS,
  savingThrowCoverRuling,
  type SavingThrowCoverRuling,
} from "./battle-reducer/saving-throw-cover.ts";
export {
  UNOWNED_SPELL_MECHANICS_FACETS,
  type UnownedSpellMechanicsFacet,
} from "./battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts";

export {
  spellActiveEffectExecutionRef,
  spellActiveEffectForExecutionRef,
} from "./effect-execution-ref.ts";

export {
  battleActSpellPresentation,
  battleActDruidWildShapePresentation,
  battleActSpellSlotPresentation,
  battleActUnitPresentation,
  battleAdmittedSpellPresentations,
  battleSelectedSpellInvocationForProcedure,
  battleSubjectPresentation,
  discoverBattleActsWithStatBlockProjectionIssues,
  presentBattleActs,
} from "./battle-act-composition.ts";

export type { BattleStatBlockActDiscovery } from "./battle-act-composition.ts";

export {
  battleDeparture,
  battleWithCharacterAfterBattle,
  type BattleAmmunitionLeft,
  type BattleDeparture,
  type BattleHitPointsCut,
  type BattleLastingEffect,
  type BattleParticipant,
} from "./battle-departure.ts";
export { cannotRightItselfAfterBattle } from "./battle-reducer/battle-departure.ts";

export {
  BattlePresentedCheckpointFrontierEnvelopeSchema,
  battlePresentedCheckpointFrontierEnvelope,
  presentBattleCheckpointFrontierEnvelope,
  presentBattleInterruptChoices,
  withAreaReportsGrouped,
} from "./battle-snapshot-presentation.ts";
export type {
  BattlePresentedCheckpointFrontierEnvelope,
  BattlePresentedInterruptChoice,
} from "./battle-snapshot-presentation.ts";

export {
  combatantCanSee,
  combatantHasSeeInvisibleAndEtherealEffect,
  seeInvisibleRevealsEtherealWitness,
  seeInvisibleRevealsInvisibleObject,
} from "./battle-reducer/creature-state-leaves.ts";

export {
  battleWeaponItemHasWeaponAttackDamageEnhancement,
  battleWeaponItemWeaponAttackDamageEnhancementBonus,
} from "./battle-reducer/attack-damage-apply.ts";

export {
  battleHoleAcceptsFill,
  battleHoleAcceptsNotTaken,
  battleHoleFamilyKind,
  climbingSkillCheck,
  temporaryAbilityCheckRollModeInfluenceSkillCheck,
  type BattleSkillCheck,
  type BattleHoleFamilyKind,
} from "./battle-reducer/hole-helpers.ts";

export {
  battleFillKind,
  battleSubjectKind,
  type BattleFillKind,
  type BattleSubjectKind,
} from "./battle-protocol-kinds.ts";

export type {
  CharacterBattleClassLevel,
  CharacterBattleClassLevelInits,
} from "./character-class-level.ts";

export {
  CHARACTER_BATTLE_METAMAGIC_EFFECT_KINDS,
  PACT_OF_THE_CHAIN_FIND_FAMILIAR_INVOCATION_MODE,
  characterBattleResourceUsage,
  characterBattleResourceMaxUses,
  characterBattleResourceMaxPoints,
  characterBattleResourceIsPointPool,
  characterBattleResourceIsUseCount,
  classFeatureSpellFreeCastGrantsForResource,
  characterResourceIsSpellAccessFreeCastForSpell,
  effectiveCharacterBattleCantrips,
  effectiveCharacterBattlePreparedSpells,
  spendCharacterPointPoolResource,
  type CharacterBattleClassLevelsIssue,
  type CharacterBattleInvocationSpellAccessState,
  type CharacterBattleMetamagicEffectKind,
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattleMetamagicState,
  type CharacterBattlePointPoolResourceState,
  type CharacterBattlePointPoolSpendIssue,
  type CharacterBattleResourceOwnership,
  type CharacterBattleResourceState,
  type CharacterBattleUseCountResourceState,
  type CharacterBattleSpellSlotInit,
  type CharacterBattleSpellSlotExpenditureInit,
  type CharacterBattleSpellcastingInit,
  type CharacterBattleSpellcastingExecutionState,
  type CharacterBattleSpellcastingState,
  type CompanionReactionInvocationMode,
} from "./character-battle-resources.ts";

export {
  type AdmittedResourceFeature,
  type ResourceFeatureAdmissionIssue,
  type UnboundResourceFeatureProcedure,
} from "./procedure-admission/resource-feature-admission.ts";

export {
  creatureReturnedToTrueForm,
  trueFormOrigin,
} from "./active-effect/assumed-form.ts";
export { type DruidWildShapeClassLevelProjection } from "./procedure-admission/druid-wild-shape.ts";

export {
  admitCompanionToBattle,
  applySpawnedCompanionZeroHitPointDisappearance,
  castSpawnedCompanion,
  castWildCompanion,
  permanentlyDismissSpawnedCompanion,
  reappearTemporarilyDismissedSpawnedCompanion,
  retainedStoredFormForPresentCompanion,
  temporarilyDismissSpawnedCompanion,
  type CompanionBattleAdmissionInput,
  type CompanionBattleEmbodiedAdmissionManifestation,
  type CompanionBattleAdmissionFormEligibility,
  type CompanionBattleAdmissionManifestation,
  type CompanionBattleStoredAdmissionManifestation,
  type SpawnedCompanionCastInput,
  type SpawnedCompanionLifecycleInputBase,
  type SpawnedCompanionReappearanceInput,
  type WildCompanionCastInput,
  type WildCompanionSpend,
} from "./companion-lifecycle.ts";
export {
  admitCompanionToBattleRuntime,
  castRetainedSpawnedCompanionRuntime,
  type RetainedCompanionRuntimeCastResult,
} from "./companion-presentation.ts";

export type {
  BattleCompanionAbsentState,
  BattleCompanionPlacement,
  BattleCompanionDurableId,
  BattleCompanionIdentity,
  BattleCompanionPresentState,
  BattleCompanionSnapshot,
  BattleCompanionState,
  BattleCompanionStoredForm,
} from "./companion-state.ts";

export {
  spawnedCompanionEntryForOwner,
  spawnedCompanionForOwner,
  spawnedCompanionCreatureTypeOverrideForOwner,
} from "./spawned-companion-state.ts";

export {
  spawnedCompanionTelepathicConnection,
  type CompanionSharedSensesEffect,
  type SpawnedCompanionTelepathicConnection,
  type SpawnedCompanionWithinCommunicationRangeFact,
} from "./companion-communication.ts";

export {
  deliverTouchSpellThroughSpawnedCompanion,
  shareSpawnedCompanionSenses,
} from "./battle-execution-composition.ts";

export type { PactOfTheChainFamiliarAttackSubject } from "./companion-reaction-attack.ts";

export {
  battleCreaturePresentationDisplayName,
  statBlockProjectionIssuesForActor,
  statBlockProcedurePresentations,
} from "./stat-block-presentation.ts";

export {
  combatantCanSeeWithBlindsight,
  combatantPerceptionCommunicationProjection,
  combatantSightOfTarget,
  type BattleCharacterSpeechProjection,
  type BattleCreatureCommunicationProjection,
  type BattleCreaturePerceptionCommunicationProjection,
  type BattleCreatureSpecialSense,
  type BattleStatBlockCommunicationText,
} from "./creature-perception-communication.ts";
export {
  resolveObserverLineOfSight,
  resolveObserverLocation,
  resolveObserverSight,
  resolveObserverSightBy,
  type BattleObserverSense,
  type BattleObserverSenses,
  type ObserverLineOfSightDecision,
  type ObserverLocationDecision,
  type ObserverLocationSpatialFacts,
  type ObserverSightDecision,
  type ObserverSightFacts,
  type ObserverSightLineFacts,
  type ObserverSightMeans,
  type ObserverSightSpatialFacts,
} from "./battle-reducer/observer-sight.ts";

export {
  BATTLE_INTERRUPT_TRIGGERS,
  BATTLE_READIED_SPELL_TRIGGERS,
  type BattleInterruptTrigger,
  type BattleReadiedSpellTrigger,
} from "./battle-interrupt-triggers.ts";

export {
  BATTLE_RUNTIME_COMMANDS,
  BATTLE_MOVEMENT_SPEED_KINDS,
  BATTLE_SUBJECT_ACTIONS,
  BATTLE_SUBJECT_BONUS_ACTIONS,
  CANTRIP_SPELL_PROCEDURES,
  ESCAPE_GRAPPLE_SKILLS,
  BattleInterruptSubjectSchema,
  READIED_WEAPON_CHANGE_ACTIONS,
  isReadiedWeaponChangeActionSubject,
  BattleSubjectSchema,
  BattleReadyResponseSchema,
  ReadyTriggerDescription,
  readyTriggerDescription,
  SPELL_SLOT_PROCEDURES,
  SpellInvocationRefSchema,
  SpellMetamagicSelectionSchema,
  SpellSubjectModeSchema,
  armorOfShadowsSpellInvocationRef,
  cantripSpellInvocationRef,
  spellAccessFreeCastSpellInvocationRef,
  isCharacterProcedureBattleSubject,
  battleSubjectProcedureRefsBelongToOwners,
  spellSlotInvocationRef,
  isBattleReadyTriggerReportSubject,
  type BattleRuntimeCommand,
  type BattleInterruptSubject,
  type BattleReadyTriggerReportSubject,
  type BattleSubjectAction,
  type EscapeGrappleSkill,
  type BattleSubjectBonusAction,
  type CantripSpellProcedure,
  type SpellInvocationRef,
  type SpellInvocationRefEncoded,
  type SpellMetamagicSelection,
  type SpellSlotProcedure,
  type SpellSubjectMode,
} from "./battle-subjects.ts";

export type {
  BattleWeaponDamage,
  CharacterAttackActionOption,
  StatBlockAttackActionOption,
  SupportedAttackActionOption,
  UnarmedStrikeDamageEffect,
  UnarmedStrikeDamageProfile,
} from "./battle-action-options.ts";

export type { StatBlockAttackDamageComponentRef } from "./stat-block-attack-damage-selection.ts";

export type {
  BattleDruidWildShapeKnownFormIssue,
  BattleDruidWildShapeKnownFormsIssue,
  CharacterBattleCombatantInit,
  CharacterInitialCondition,
  BattlePositiveHpUnconscious,
  BattleWalkSpeed,
  CharacterBattleD20Statistics,
  StatBlockBattleInitIssue,
  StatBlockInitialCondition,
} from "./battle-init.ts";

export type {
  StatBlockActionProjectionSection,
  StatBlockAuthoredProcedurePresentationKind,
  StatBlockExecutableProcedureKind,
  StatBlockProcedurePresentationJoinIssue,
  StatBlockProcedurePresentationKind,
} from "./stat-block-presentation-contract.ts";

export type {
  StatBlockActionProjectionShape,
  StatBlockProjectionIssue,
  StatBlockSpellcastingActionCost,
} from "./stat-block-execution-state.ts";

export { statBlockSpellcastingActionCost } from "./stat-block-execution-state.ts";

export {
  KNOCKED_OUT_UNCONSCIOUS,
  STAT_BLOCK_INITIAL_CONDITIONS,
} from "./battle-init.ts";

export {
  WILD_SHAPE_FORM_ACTION_SURFACE_CATEGORIES,
  wildShapeFormActionSurfaceInventory,
  type WildShapeFormActionSurfaceCategory,
  type WildShapeFormActionSurfaceInventoryEntry,
} from "./statblock-action-support.ts";

export {
  BATTLE_INVALID_REASON_CODES,
  type ActiveOngoingFeatureOccurrence,
  type ActiveOngoingFeatureOccurrenceSnapshot,
  type ActiveOngoingFeatureOccurrenceSnapshotEncoded,
  type BattleAttackDamageDisposition,
  type AttackDamageRider,
  type AttackDamageRiderUsage,
  type AttackRollFeatureActivation,
  type BattleActDiscoveryCandidate,
  type BattleActPresentation,
  type BattleAbilityCheckHole,
  type BattleActiveEffect,
  type BattleActorObjectCustody,
  type BattleObjectCustody,
  type BattleActiveEffectExpiration,
  type BattleAcrobaticMovementFact,
  type BattleAcrobaticMovementPath,
  type BattleAttackRollHole,
  type BattleAttackRollResult,
  type BattleConcentration,
  type BattleConcentrationSavingThrowHole,
  type BattleCreatureSnapshot,
  type BattleCreatureState,
  type BattleD20TestRoll,
  type BattleCreatureZeroHpLifecycleSnapshot,
  type CharacterBattleCreatureState,
  type BattleDamageRollHole,
  type BattleDeathSavingThrowHole,
  type BattleDamageRelationshipDecision,
  type BattleDamageRelationshipDecisionFill,
  type BattleDamageRelationshipDecisions,
  type BattleFallingCreatureMitigationLandingResult,
  type BattleGrappleLink,
  type BattleGrappleOutcomeHole,
  type BattleInitialHandGrapple,
  type BattleInitialHandGrappleRejection,
  type BattleHand,
  type BattleHelpAttack,
  type BattleHiddenState,
  type BattleHidePrerequisite,
  type BattleHitPointHealingPoolAllocation,
  type BattleHitPointHealingPoolDistributionHole,
  type BattleHoleId,
  type BattleHoleInstanceKey,
  type BattleFlySpeedGrantEndFallCleanupFrame,
  type BattleInterruptFrame,
  type BattleInterruptedProcedure,
  type BattleInvalidReasonCode,
  type BattleIlluminationEmissionFacts,
  type BrightAndDimIlluminationEmissionFacts,
  type BrightIlluminationEmissionFacts,
  type BrightRadiusIlluminationEmissionFacts,
  type DimIlluminationEmissionFacts,
  type BattleLightEmission,
  type BattleLightEmitterOpaqueCoverInteraction,
  type BattleSeeInvisibleEtherealWitness,
  type BattleSeeInvisibleObjectWitness,
  type BattleLightEmitter,
  type BattleLightEmitterAttachment,
  type BattleLightEmitterProjection,
  type BattleLightEmitterProjectionFact,
  type BattleLightlyObscuredPerceptionRollMode,
  type BattleMagicalDarknessNonmagicalLightProjectionFact,
  type BattleMagicalDarknessSightProjectionFact,
  type BattleMagicalDarknessZone,
  type BattleWeaponEnhancementTargetItemFact,
  type BattleWeaponEnhancementTargetItemHole,
  type BattleMagicSuppressionAffectedOngoingSpellEffect,
  type BattleMagicSuppressionOngoingSpellEffectRef,
  type BattleObscurementZone,
  type BattleMovementFillValue,
  type BattleMovementHole,
  type BattleMovementPathActivity,
  type BattleMovementPathDifficultTerrain,
  type BattleObjectDamageComponent,
  type BattleObjectFlammability,
  type BattleObjectIgnitionDisposition,
  type BattleObjectIgnitionOutcome,
  type BattleObjectOutline,
  type BattleObjectTargetChoiceHole,
  type BattleMagicSuppressionEmanationMembership,
  type BattleMagicSuppressionTransitWitness,
  type BattlePossessionAttemptDisposition,
  type BattleInterruptDecision,
  type BattleReactionCommand,
  type BattleInterruptDecisionFrontier,
  type BattleInterruptDecisionHole,
  type BattleInterruptCheckpoint,
  type BattleInterruptProcedureChoice,
  type BattleInterruptProcedureSelection,
  type BattleReadiedResponse,
  type BattleReadiedSpell,
  type AdmittedBattleResolutionInput,
  type BattleResolutionCandidateInput,
  type BattleResolutionInput,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleSavingThrowOutcome,
  type BattleSavingThrowRollModeProjection,
  type BattleSightObserver,
  type BattleSightObscurement,
  type BattleSnapshot,
  type BattlePresentedCreatureSnapshot,
  type BattlePresentedSnapshot,
  type BattleInterruptChoicePresentationIssue,
  type BattleInterruptChoicePresentationIssues,
  type BattlePresentationIssue,
  type BattlePresentationIssues,
  type BattleSnapshotPresentationIssue,
  type BattleSnapshotPresentationIssues,
  type BattleStoredLightEmitter,
  type BattleSpellAreaChoice,
  type BattleSpellAreaOriginAnchor,
  type BattleSpellAttackRollHole,
  type BattleSpellConditionChoiceHole,
  type BattleConditionEndTurnSavingThrowOutcomeHole,
  type BattleSpellDamageRollHole,
  type BattleAllocatedSpellDamageRollHole,
  type BattleFrightenedSourceApproachFact,
  type BattleDamageTypeChoiceHole,
  type BattleSpellHealingRollHole,
  type BattleSpellEffectEarlyEnd,
  type BattleSpellSavingThrowOutcomeHole,
  type BattleSpellAreaInputRequest,
  type BattleSelfTransformationModeChoiceHole,
  type BattleStatBlockRechargeRollHole,
  type BattleStatBlockRechargeRollResult,
  type BattleState,
  type BattleStatBlockInitializationIssue,
  type BattleStateInitIssueFacts,
  type BattleStateInitLeafIssue,
  type BattleFallingCreatureMitigationTriggerFact,
  type BattleAttackExecutionSelection,
  type BattleSelectedSpellInvocation,
  type BattleTemporaryAbilityCheckRollModeActiveEffectCountHole,
  type BattleTrackedOngoingSpellLightEmitter,
  type BattleTurnResources,
  type BattleUnitFeatureRollHole,
  type BattleWildShapeEquipmentDispositionHole,
  type EndedFlySpeedGrant,
  type EndedFlySpeedGrantSource,
  type LegendaryActionWindow,
  type OngoingFeatureExpiration,
  type OngoingFeatureSourceKey,
  type SelfTransformationModeSpellInvocation,
  type SupportedSpellInvocation,
  type WeaponAttackDamageEnhancementBonus,
  type WeaponAttackDamageEnhancementSpellInvocation,
  type TemporaryAbilityCheckRollModeSpellInvocation,
} from "./battle-state-execution.ts";
export type {
  BattleInitializationIssue,
  BattleInitializationIssueFact,
  BattleInitializationIssueFacts,
  BattleInitializationLeafIssue,
  BattleInvocationSpellAccessInitializationCause,
} from "./battle-initialization-issue.ts";
export {
  ActiveOngoingFeatureOccurrenceSnapshotSchema,
  BattleCarriedCreaturePlacementOutcomeSchema,
  BattleDroppedObjectOutcomeSchema,
  type BattleFillCodec,
  BattleFillSchema,
  BattleHoleSchema,
  BattleOrdinaryHoleSchema,
  BattleObjectDamageOutcomeSchema,
  BattleObjectIgnitionOutcomeSchema,
  BattleShovePushOutcomeSchema,
  BattleDivineSenseOutcomeSchema,
  BattleSnapshotSchema,
  BattlePresentedSnapshotSchema,
  StatBlockExecutionSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
export {
  BattleCreatureDisplayNameSchema,
  type BattleCreatureDisplayName,
} from "./battle-creature-display-name.ts";
export {
  battlePresentedSnapshot,
  presentBattleSnapshot,
} from "./battle-snapshot-presentation.ts";
export {
  addBattleRuntimeCombatant,
  createInitialInitiativeForCombatants,
  applyInitiativeSwap,
  battleInitializationIssueFactFields,
  battleInitializationIssueLeaves,
  battleInitializationIssueMessage,
  removeBattleRuntimeCombatants,
  requiredInitiativeRollModeForCombatant,
  initiativeItemBonusForCombatant,
  startBattleWithInitialInitiativeSetup,
  type InitialInitiativeSetup,
  type InitiativeSwapCandidateWitness,
} from "./battle-reducer/api-lifecycle.ts";
export {
  admitBattle,
  finishInitialInitiativeSetup,
  startBattle,
  startBattleOpeningTurn,
} from "./battle-start.ts";
export {
  activeFallingCreatureMitigationDescentRateCapFeetPerRound,
  activeSelfTransformationModeEffect,
  battleIlluminationFromLightEmitters,
  battleMagicalDarknessNonmagicalLightIllumination,
  battleMagicalDarknessSightObscurement,
  battleCreatureCanBreatheUnderwater,
  battleLightEmitterProjection,
  battleLightEmitters,
  battleObscurementZones,
  battlePerceptionRollModeForObscurement,
  battlePerceptionRollModeForSight,
  battleSightObscurement,
  FALLING_CREATURE_MITIGATION_DESCENT_RATE_CAP_FEET_PER_ROUND,
} from "./battle-reducer/spells-active-effects.ts";
export { activeFeatureSpellSaveDcRouteEvents } from "./battle-reducer/active-feature-spell-routes.ts";
export { battleReducerStartRouteEvent } from "./battle-reducer/reducer-route.ts";
export { passiveSavingThrowRollModeRouteEvents } from "./battle-reducer/passive-projection-routes.ts";
export type {
  BattleReducerRouteEvent,
  BattleReducerRouteEvents,
  BattleReducerRouteFill,
  BattleReducerRouteHole,
  BattleReducerRouteOwnerGroup,
  BattleReducerRouteSubjectFamily,
} from "./battle-reducer/reducer-route-protocol.ts";

export type {
  BattleAmmunitionKind,
  BattleD20TestDieMinimumDecision,
  BattleD20TestDieMinimumOption,
} from "./battle-state-execution.ts";
export { spellSaveDcForCaster } from "./battle-reducer/spell-save-dc.ts";
export {
  breakBattleConcentration,
  resolveBattleConcentrationDamage,
} from "./battle-reducer/damage-apply.ts";
export { combatantKnockedOutUnconscious } from "./battle-reducer/creature-state.ts";
export {
  battleStateInitIssueLeaves,
  battleStateInitIssueMessage,
  concentrationSavingThrowDc,
} from "./battle-reducer/domain-helpers.ts";
export { discoverBattleActCandidates } from "./battle-execution-composition.ts";
export { openBattleInterruptWindow } from "./battle-reducer/dispatcher.ts";
export {
  type FlyEndCanStopFallReason,
  type FlySpeedGrantEndFallWitness,
  type FlySpeedGrantEndFallWitnessResult,
} from "./battle-reducer/environmental-fall-procedures.ts";
export {
  battleSnapshotProjection,
  endTurn,
  openCreatureFallsInterruptWindow,
  resolveBattleInterrupt,
  resolveFallingCreatureMitigationLanding,
  resolveFlySpeedGrantEndFallCleanup,
  snapshotBattle,
} from "./battle-execution-composition.ts";
export {
  PRONE_ATTACK_ADVANTAGE_DISTANCE_FEET,
  SHOVE_PUSH_DISTANCE_FEET,
  STANDARD_CREATURE_MELEE_REACH_FEET,
  SPELL_CREATED_HELD_OBJECT_MELEE_REACH_FEET,
  SELF_TRANSFORMATION_MODE_KINDS,
  type SelfTransformationModeKind,
} from "./battle-reducer/domain-constants.ts";
export {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
} from "./battle-reducer/battle-runtime-protocol.ts";
export {
  validateWildShapeEquipmentDispositionFill,
  wildShapeLoadoutObjectRefs,
  wildShapeEquipmentObjectRefs,
  type ActiveWildShapeEquipmentDisposition,
  type WildShapeEquipmentDispositionChoice,
  type WildShapeEquipmentDispositionFillValue,
  type WildShapeLoadoutObjectRef,
  type WildShapeEquipmentObjectRef,
} from "./battle-reducer/wild-shape-equipment.ts";
export {
  battleStateWithGroundObjects,
  type BattleGroundObjectPlacement,
  type BattleGroundObjectPlacementResult,
} from "./battle-reducer/battle-object-lifecycle.ts";
export { characterBoundWeaponAttacks } from "./battle-reducer/creature-state-queries.ts";
export { battleObjectIsOnGround } from "./battle-reducer/object-custody-queries.ts";
export {
  characterEffectiveLoadout,
  characterEffectiveLoadoutFromOrigin,
  heldItemBattleObjectId,
} from "./battle-reducer/character-effective-loadout.ts";
export {
  type AttackDamageAbilityModifierChoice,
  type AttackDamageAbilityModifierChoiceFill,
  type AttackDamageAbilityModifierChoiceSelection,
  type AttackDamageAbilityModifierChoiceProcedureRefs,
} from "./battle-reducer/attack-damage-ability-modifier-choice.ts";
export {
  type BattleSpellDamageRollAbilityModifierFill,
  type BattleSpellDamageRollAbilityModifierOption,
} from "./battle-reducer/spell-damage-roll-ability-modifier.ts";

export {
  endBattleRuntimeTurnWithTableD20TestCircumstances,
  openCreatureFallsRuntimeInterruptWindow,
  resolveBattleRuntimeSubjectWithTableD20TestCircumstances,
  battleCheckpointFrontierEnvelope,
  battleFrontierHoles,
  battleFrontierInterruptDecision,
  battleFrontierInterruptDecisionForState,
  currentBattleCheckpointFrontierEnvelope,
  type BattleCheckpointFrontierEnvelope,
  type BattleResolvedCheckpointFrontierEnvelope,
  resolveBattleSubject,
  type BattleRuntimeResolutionInput,
} from "./battle-session-execution.ts";

export {
  settleBattleRuntimeTransaction,
  settleCreatureFallsRuntimeTransaction,
  admitBattleRuntimeTransactionOperation,
  battlePendingActionCancellationForSession,
  BATTLE_ACTION_CANCELLATION_UNAVAILABLE_REASONS,
  type BattleActionCancellation,
  type BattleActionCancellationUnavailableReason,
  battlePendingTransactionView,
  battlePendingTransactionViewForSession,
  battlePendingTransactionReplaySessionForSession,
  battlePendingTransactionReplayContextCompatibility,
  type BattlePendingTransactionReplayContextCompatibility,
  battlePendingTransactionEnvelopeForSession,
  type BattlePendingTransaction,
  type BattlePendingTransactionEnvelopeSessionView,
  type BattlePendingTransactionFrontier,
  type BattlePendingTransactionSessionView,
  type BattlePendingTransactionView,
  type BattleRuntimeTransactionDefect,
  type BattleRuntimeTransactionOperationAdmission,
  type BattleRuntimeTransactionOperationAdmissionIssue,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";

export {
  resolveBattlePossessionAttempt,
  type BattlePossessionAttemptInput,
} from "./battle-reducer/spell-condition-effects-helpers.ts";

export {
  FAILED_SAVING_THROW_REROLL_EFFECT_KIND,
  type BattleFailedSavingThrowRerollDecision,
  type BattleFailedSavingThrowRerollOption,
  FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
  type BattleFailedSavingThrowReactionRerollDecision,
  type BattleFailedSavingThrowReactionRerollOption,
  FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
  type BattleFailedSavingThrowSuccessDecision,
  type BattleFailedSavingThrowSuccessOption,
} from "./battle-state-execution.ts";

export {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  type BattleAbilityCheckAddedDieDecision,
  type BattleBardicInspirationDieOption,
  type BattleD20TestFeatureDieOption,
  type BattleRolledOutcomeAddedDieDecision,
} from "./battle-state-execution.ts";

export {
  deriveCreatureSpaceTraversalMovementFactFromTableRoute,
  type BattleOrdinaryMovementTableRouteResult,
  type BattleCreatureSpaceOccupantFootprintFact,
  type BattleCreatureSpaceSizeRelationToMover,
  type BattleCreatureSpaceTableRoute,
  type BattleCreatureSpaceTableRouteDerivationInput,
  type BattleCreatureSpaceTableRouteDerivationInvalidReason,
  type BattleCreatureSpaceTableRouteDerivationResult,
  type BattleRouteDerivedCreatureSpaceTraversalMovementFact,
} from "./battle-reducer/creature-space-table-route.ts";

export { type BattleOpportunityAttackExecutionCandidate } from "./battle-reducer/movement-speed.ts";

export {
  ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  ATTACK_ACTION_AREA_SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE,
  ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
  BATTLE_UNIT_SUPPORT_PROFILES,
  ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE,
  BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE,
  DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE,
  DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE,
  D20_TEST_FEATURE_DIE_SUPPORT_PROFILE,
  FAILED_SAVING_THROW_REROLL_SUPPORT_PROFILE,
  PASSIVE_ABILITY_CHECK_ROLL_MODE_SUPPORT_PROFILE,
  PASSIVE_ARMOR_CLASS_BONUS_SUPPORT_PROFILE,
  PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE,
  PASSIVE_SAVING_THROW_ROLL_MODE_SUPPORT_PROFILE,
  PASSIVE_SPEED_BONUS_SUPPORT_PROFILE,
  ACROBATIC_MOVEMENT_SUPPORT_PROFILE,
  COMBAT_TURN_START_HEROIC_INSPIRATION_SUPPORT_PROFILE,
  CREATURE_SPACE_MOVEMENT_PERMISSION_SUPPORT_PROFILE,
  HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE,
  REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
  SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE,
  WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  WEAPON_OR_UNARMED_CRITICAL_RANGE_19_SUPPORT_PROFILE,
  LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE,
  MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE,
  MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  battleAttackDamageRiderSupportForUnit,
  battleAttackActionAttackCountScalingSupportForUnit,
  battleBonusActionStandardActionSupportForUnit,
  battleBardicInspirationGrantSupportForUnit,
  battleDruidWildCompanionSpellCastSupportForUnit,
  battleDruidWildShapeKnownFormSupportForUnit,
  battleAttackRollMissToHitReplacementSupportForUnit,
  battleD20TestFeatureDieSupportForUnit,
  battleFailedSavingThrowRerollSupportForUnit,
  battlePassiveAbilityCheckRollModeSupportForUnit,
  battlePassiveArmorClassBonusSupportForUnit,
  battlePassiveDamageResistanceSupportForUnit,
  battlePassiveRangedAttackRollBonusSupportForUnit,
  battlePassiveSavingThrowRollModeSupportForUnit,
  battlePassiveSpeedBonusSupportForUnit,
  battleAcrobaticMovementSupportForUnit,
  battleCreatureSpaceMovementPermissionSupportForUnit,
  battleHideActionObscurementPermissionSupportForUnit,
  battleReactionRollOrDamageReductionSupportForUnit,
  battleSaveDamageReplacementSupportForUnit,
  battleUnitSupportProfilesForUnit,
  battleAttackDamageDieFloorSupportForUnit,
  failedSavingThrowRerollProfileForUnit,
  battleLightExtraAttackDamageAbilityModifierSupportForUnit,
  battleWeaponDamageDiceRollChoiceSupportForUnit,
  battleWeaponMasteryCleaveSupportForUnit,
  battleWeaponMasteryGrazeSupportForUnit,
  battleWeaponMasteryPushSupportForUnit,
  battleWeaponMasterySapSupportForUnit,
  battleWeaponMasterySlowSupportForUnit,
  battleWeaponMasteryToppleSupportForUnit,
  battleTacticalMasterReplacementSupportForUnit,
  battleMartialArtsAttackProjectionSupportForUnit,
  battleMonkFocusBattleOptionsSupportForUnit,
  battleStunningStrikeSupportForUnit,
  battleInitiativeProficiencyAndSwapSupportForUnit,
  battleWeaponOrUnarmedCriticalRange19SupportForUnit,
  battleZeroHitPointReplacementSupportForUnit,
  attackActionAttackCountScalingProfileForUnit,
  ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE,
  STUNNING_STRIKE_SUPPORT_PROFILE,
  TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES,
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
  WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
  initiativeProficiencyAndSwapProfileForUnit,
  PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE,
  passiveAbilityCheckRollModeProfileForUnit,
  creatureSpaceMovementPermissionProfileForUnit,
  hideActionObscurementPermissionProfileForUnit,
  attackDamageDieFloorProfileForUnit,
  lightExtraAttackDamageAbilityModifierProfileForUnit,
  passiveRangedAttackRollBonusProfileForUnit,
  passiveSavingThrowRollModeProfileForUnit,
  passiveSpeedBonusProfileForUnit,
  acrobaticMovementProfileForUnit,
  type AcrobaticMovementProfile,
  type BattleAttackDamageRiderSupport,
  type BattleAttackDamageDieFloorSupport,
  type BattleLightExtraAttackDamageAbilityModifierSupport,
  type BattleLightExtraAttackDamageAbilityModifierSupportProfile,
  type BattleAttackActionAttackCountScalingSupport,
  type BattleAttackActionAttackCountScalingSupportProfile,
  type BattleAttackActionAreaSaveDamageReplacementSupport,
  type BattleHideActionObscurementPermissionSupportProfile,
  type BattleAttackActionAreaSaveDamageReplacementSupportProfile,
  type BattleAttackRollMissToHitReplacementSupport,
  type BattleAttackRollMissToHitReplacementSupportProfile,
  type BattleBonusActionStandardActionSupport,
  type BattleDruidWildShapeKnownFormSupport,
  type BattleDruidWildShapeKnownFormSupportProfile,
  type BattleD20TestFeatureDieSupport,
  type BattleD20TestFeatureDieSupportProfile,
  type BattleInitiativeProficiencyAndSwapSupport,
  type BattleInitiativeProficiencyAndSwapSupportProfile,
  type BattlePassiveArmorClassBonusSupport,
  type BattlePassiveAbilityCheckRollModeSupport,
  type BattlePassiveAbilityCheckRollModeSupportProfile,
  type BattlePassiveDamageResistanceSupport,
  type BattlePassiveDamageResistanceSupportProfile,
  type BattlePassiveRangedAttackRollBonusSupport,
  type BattlePassiveRangedAttackRollBonusSupportProfile,
  type BattlePassiveSavingThrowRollModeSupport,
  type BattlePassiveSavingThrowRollModeSupportProfile,
  type BattlePassiveSpeedBonusSupport,
  type BattleAcrobaticMovementSupport,
  type BattleAcrobaticMovementSupportProfile,
  type BattleCreatureSpaceMovementPermissionSupport,
  type BattleCreatureSpaceMovementPermissionSupportProfile,
  type CreatureSpaceMovementPermissionProfile,
  type BattleMonkFocusBattleOptionsSupport,
  type BattleMonkFocusBattleOptionsSupportProfile,
  type BattleStunningStrikeSupport,
  type BattleStunningStrikeSupportProfile,
  type BattleReactionRollOrDamageReductionSupport,
  type BattleSaveDamageReplacementSupport,
  type BattleUnitSupportProfile,
  type BattleUnitSupportProfileIssue,
  type BattleWeaponOrUnarmedCriticalRange19Support,
  type BattleWeaponDamageDiceRollChoiceSupport,
  type BattleWeaponMasteryCleaveSupport,
  type BattleWeaponMasteryGrazeSupport,
  type BattleWeaponMasterySapSupport,
  type BattleWeaponMasteryToppleSupport,
  type BattleMartialArtsAttackProjectionSupport,
  type BattleZeroHitPointReplacementSupport,
  type D20TestFeatureDieProfile,
  type InitiativeProficiencyAndSwapProfile,
  type PassiveAbilityCheckRollModeProfile,
  type PassiveDamageResistanceProfile,
  type AttackRollMissToHitReplacementProfile,
  type AttackDamageDieFloorProfile,
  type LightExtraAttackDamageAbilityModifierProfile,
  type PassiveRangedAttackRollBonusProfile,
  type PassiveSavingThrowRollModeProfile,
  type PassiveSpeedBonusProfile,
  type MartialArtsAttackProjectionProfile,
  type StunningStrikeProfile,
  type WeaponDamageDiceRollChoiceProfile,
} from "./unit-feature-support.ts";
export type { PassiveArmorClassBonusProfile } from "@dnd/surface/surface/passive-armor-class-bonus";

export {
  activeDruidWildShapeEffect,
  activeDruidWildShapeForm,
  combatantAbilityCheckModifier,
  combatantD20AbilityModifier,
  combatantD20AbilityScore,
  combatantD20ProficiencyBonus,
  combatantDruidWildShapeArmorClassState,
  combatantHasActiveDruidWildShape,
  combatantSavingThrowModifier,
  combatantSkillModifier,
  revertDruidWildShapeForm,
  removeEndedDruidWildShapeEffects,
} from "./battle-reducer/druid-wild-shape.ts";

export {
  battleShapeShiftedRuntimeState,
  combatantIsShapeShifted,
  combatantShapeShiftingSuppressed,
  spellShapeShiftedRuntimeState,
  shapeShiftedRuntimeState,
  revertShapeShiftedCombatantToTrueForm,
  revertShapeShiftedRuntimeState,
  trueFormRuntimeState,
  type BattleShapeShiftReplacementFormFacts,
  type BattleShapeShiftReversionOwner,
  type BattleShapeShiftReversionResult,
  type BattleShapeShiftSource,
  type BattleShapeShiftRuntimeOwner,
  type BattleShapeShiftedRuntimeState,
  type BattleShapeShiftTrueFormFacts,
  type SpellShapeShiftedFormActiveEffect,
} from "./battle-reducer/shape-shifting.ts";

export { bindCharacterWeaponAttackExecutionWeapon } from "./character-weapon-execution-admission.ts";

export {
  discloseMarkedCreatureDefenses,
  type MarkedCreatureDefensesDisclosure,
} from "./marked-creature-defenses.ts";
export {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  type BattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
export {
  retainBattleRuntimeSession,
  restoreBattleRuntimeSession,
  type BattleRuntimeSessionContinuation,
} from "./battle-runtime-context.ts";
export {
  retainInitialInitiativeSetup,
  restoreInitialInitiativeSetup,
} from "./battle-reducer/api-lifecycle.ts";

export { BattleSpellEffectLevel } from "./procedure-execution/spell-effect-level.ts";
export { KnockedOutOneHp } from "./battle-reducer/knocked-out-state.ts";
export { StatBlockBaseDamageComponentOrdinal } from "./stat-block-attack-damage-selection.ts";
export { BattleDamageRelationshipQuestionIdSchema } from "./battle-reducer/damage-relationship-question-id.ts";
