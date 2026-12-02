import { Array as Arr, Order, Schema } from "effect";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  CREATURE_TYPES as SHARED_CREATURE_TYPES,
  SURFACE_CONDITIONS,
  SURFACE_SKILLS,
  UnitId,
  type CreatureType as SharedCreatureType,
  type SurfaceCondition as SharedSurfaceCondition,
} from "@dnd/shared/game-facts";
import {
  ARMOR_TRAINING_CATEGORIES as SCHEMA_ARMOR_TRAINING_CATEGORIES,
  TOOL_PROFICIENCY_CATEGORIES as SCHEMA_TOOL_PROFICIENCY_CATEGORIES,
  WEAPON_PROFICIENCY_CATEGORIES as SCHEMA_WEAPON_PROFICIENCY_CATEGORIES,
} from "./schema-base.ts";
import * as SurfaceSchema from "./schema.ts";
import { SRD_PROVENANCE_KIND } from "./srd-provenance.ts";
import type { StatBlockRecord } from "./stat-block-types.ts";
import type { FeatMechanics, UnitRecord } from "./schema-nonspell.ts";

export type { SrdSurface, SrdUnitRecord } from "./srd-surface-types.ts";
export type { SrdProvenance } from "./srd-provenance.ts";

export type {
  AuthoredExecutableProcedure,
  AuthoredStatBlockReactionTrigger,
  ChallengeRating,
  SrdStatBlockRecord,
  StandaloneCreatureSpeed,
  StandaloneStatBlock,
  StandaloneStatBlockSpeedEntry,
  StatBlockCommunication,
  StatBlockProcedureAreaShape,
  StatBlockProcedureDcSource,
  StatBlockProcedureEntry,
  StatBlockProcedureOrdinal,
  StatBlockProcedureResource,
  StatBlockProcedureResourceLimit,
  StatBlockProcedureResourceOrdinal,
  StatBlockProcedureResourceRefs,
  StatBlockProcedureSection,
  StatBlockReactionSection,
  StatBlockRecord,
  StatBlockSpellInvocationDelta,
  StatBlockSpellInvocationRestriction,
  StatBlockSpellcastingGroup,
  StatBlockSpellReference,
  StatBlockTextOnlyReason,
} from "./stat-block-types.ts";
export type {
  ActivatedAbilityMechanics,
  ArmorTemplateRecord,
  BarbarianClassFeatureMechanics,
  BarbarianClassFeatureRecord,
  UseCountResourceRecoveryMechanics,
  ChosenPreparedSpellAccessMechanics,
  PreparedSpellRestReplacementMechanics,
  BardClassFeatureMechanics,
  BardClassFeatureRecord,
  ClassFeatureAcquisitionChoiceMechanics,
  ClassFeatureActivationMechanics,
  ClassFeatureComponentMechanics,
  ClassFeatureMechanics,
  ClassFeatureRecord,
  ClassGeneralFeatureMechanics,
  ClericClassFeatureMechanics,
  ClericClassFeatureRecord,
  CompositeClassFeatureMechanics,
  CompositeMagicItemMechanics,
  DruidClassFeatureMechanics,
  DruidClassFeatureRecord,
  FeatMechanics,
  FeatRecord,
  FighterClassFeatureMechanics,
  FighterClassFeatureRecord,
  MagicEquipmentTrait,
  MagicEquipmentVariant,
  MagicItemComponentMechanics,
  MagicItemMechanics,
  MagicItemRecord,
  MagicItemSpawnedCreatureMechanics,
  MagicItemVariant,
  MonkClassFeatureMechanics,
  MonkClassFeatureRecord,
  PaladinClassFeatureMechanics,
  PaladinClassFeatureRecord,
  PassiveMechanics,
  PassiveOperation,
  RangerClassFeatureMechanics,
  RangerClassFeatureRecord,
  RogueClassFeatureMechanics,
  RogueClassFeatureRecord,
  ShieldTemplateRecord,
  SorcererClassFeatureMechanics,
  SorcererClassFeatureRecord,
  SpeciesTraitMechanics,
  SpeciesTraitRecord,
  TriggeredReactionAbilityMechanics,
  UnitRecord,
  WarlockClassFeatureMechanics,
  WarlockClassFeatureRecord,
  WeaponTemplateRecord,
  WizardClassFeatureMechanics,
  WizardClassFeatureRecord,
} from "./schema-nonspell.ts";

// Shared canonical vocabulary owns applicable literal values and types; other concrete surface types remain schema-derived.
export const SKILLS = SURFACE_SKILLS satisfies ReadonlyArray<Skill>;
export const WEAPON_PROFICIENCY_CATEGORIES =
  SCHEMA_WEAPON_PROFICIENCY_CATEGORIES satisfies ReadonlyArray<WeaponProficiencyCategory>;
export const ARMOR_TRAINING_CATEGORIES =
  SCHEMA_ARMOR_TRAINING_CATEGORIES satisfies ReadonlyArray<ArmorTrainingCategory>;
export const TOOL_PROFICIENCY_CATEGORIES =
  SCHEMA_TOOL_PROFICIENCY_CATEGORIES satisfies ReadonlyArray<ToolProficiencyCategory>;
export const CONDITIONS = SURFACE_CONDITIONS satisfies ReadonlyArray<Condition>;
export const AREA_SHAPES = [
  "sphere",
  "cone",
  "cube",
  "cylinder",
  "emanation",
  "line",
] as const satisfies ReadonlyArray<AreaShape>;
export const CREATURE_TYPES =
  SHARED_CREATURE_TYPES satisfies ReadonlyArray<CreatureType>;
export const ILLUSION_SENSORY_CHANNELS = [
  "visual",
  "sound",
  "smell",
  "temperature",
] as const satisfies ReadonlyArray<IllusionSensoryChannel>;
export const OBJECT_MATERIALS = [
  "metal",
  "flammable",
  "stone",
] as const satisfies ReadonlyArray<ObjectMaterial>;

// Generic type-level utilities retained for authored-surface helper composition.
export type CastTimeChoice<T> = {
  readonly kind: "choice";
  readonly label: string;
  readonly options: ReadonlyNonEmptyArray<T>;
};
export type LinearPerLevel<T> = {
  readonly kind: "linear_per_level";
  readonly axis: LevelAxis;
  readonly base: T;
  readonly perLevel: T;
  readonly startingAtLevel: number;
};
export type ThresholdTiers<T> = {
  readonly kind: "threshold_tiers";
  readonly axis: LevelAxis;
  readonly base: T;
  readonly tiers: ReadonlyNonEmptyArray<{
    readonly atLevel: number;
    readonly value: T;
  }>;
};
export type SlotScaling<T> = {
  readonly kind: "linear";
  readonly base: T;
  readonly perSlotAboveBase: T;
  readonly baseLevel: number;
};

export type RollKind = Schema.Schema.Type<typeof SurfaceSchema.RollKindSchema>;
export type WeaponProperty = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponPropertySchema
>;
export type ArmorCategory = Schema.Schema.Type<
  typeof SurfaceSchema.ArmorCategorySchema
>;
export type LightArmorAcFormula = Schema.Schema.Type<
  typeof SurfaceSchema.LightArmorAcFormulaSchema
>;
export type MediumArmorAcFormula = Schema.Schema.Type<
  typeof SurfaceSchema.MediumArmorAcFormulaSchema
>;
export type HeavyArmorAcFormula = Schema.Schema.Type<
  typeof SurfaceSchema.HeavyArmorAcFormulaSchema
>;
export type ArmorAcFormula = Schema.Schema.Type<
  typeof SurfaceSchema.ArmorAcFormulaSchema
>;
export type WeaponCategory = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponCategorySchema
>;
export type WeaponUsage = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponUsageSchema
>;
export type WeaponDamage = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponDamageSchema
>;
export type WeaponRange = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponRangeSchema
>;
export type WeaponPropertyDetail = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponPropertyDetailSchema
>;
export type WeaponMasteryName = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponMasteryNameSchema
>;
export type WeaponFilter = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponFilterSchema
>;
export type ResistanceSourceFilter = Schema.Schema.Type<
  typeof SurfaceSchema.ResistanceSourceFilterSchema
>;
export type SavingThrowSourceFilter = Schema.Schema.Type<
  typeof SurfaceSchema.SavingThrowSourceFilterSchema
>;
export type Ability = Schema.Schema.Type<typeof SurfaceSchema.AbilitySchema>;
export type AbilityFilter = Schema.Schema.Type<
  typeof SurfaceSchema.AbilityFilterSchema
>;
export type DamageType = Schema.Schema.Type<
  typeof SurfaceSchema.DamageTypeSchema
>;
export type CastTimeEffectModeChoice = Schema.Schema.Type<
  typeof SurfaceSchema.CastTimeEffectModeChoiceSchema
>;
export type DamageTypeRef = Schema.Schema.Type<
  typeof SurfaceSchema.DamageTypeRefSchema
>;
export type AttackKind = Schema.Schema.Type<
  typeof SurfaceSchema.AttackKindSchema
>;
export type ExileDestination = Schema.Schema.Type<
  typeof SurfaceSchema.ExileDestinationSchema
>;
export type ContainerStorageProfile = Schema.Schema.Type<
  typeof SurfaceSchema.ContainerStorageProfileSchema
>;
export type StandardActionKind = Schema.Schema.Type<
  typeof SurfaceSchema.StandardActionKindSchema
>;
export type ClassName = Schema.Schema.Type<
  typeof SurfaceSchema.ClassNameSchema
>;
export type ClassRecordKind = Schema.Schema.Type<
  typeof SurfaceSchema.ClassRecordKindSchema
>;
export type SubclassRecordKind = Schema.Schema.Type<
  typeof SurfaceSchema.SubclassRecordKindSchema
>;
export type BackgroundRecordKind = Schema.Schema.Type<
  typeof SurfaceSchema.BackgroundRecordKindSchema
>;
export type SpeciesRecordKind = Schema.Schema.Type<
  typeof SurfaceSchema.SpeciesRecordKindSchema
>;
export type RestKind = Schema.Schema.Type<typeof SurfaceSchema.RestKindSchema>;
export type FeatCategory = Schema.Schema.Type<
  typeof SurfaceSchema.FeatCategorySchema
>;
export type DiceDelta = Schema.Schema.Type<
  typeof SurfaceSchema.DiceDeltaSchema
>;
export type DurationUpcastTier = Schema.Schema.Type<
  typeof SurfaceSchema.DurationUpcastTierSchema
>;
export type TimeSpanDurationValue = Schema.Schema.Type<
  typeof SurfaceSchema.TimeSpanDurationValueSchema
>;
export type HalfClassLevelRoundedDownHoursDurationValue = Schema.Schema.Type<
  typeof SurfaceSchema.HalfClassLevelRoundedDownHoursDurationValueSchema
>;
export type DurationValue = Schema.Schema.Type<
  typeof SurfaceSchema.DurationValueSchema
>;
export type Skill = Schema.Schema.Type<typeof SurfaceSchema.SkillSchema>;
export type SkillFilter = Schema.Schema.Type<
  typeof SurfaceSchema.SkillFilterSchema
>;
export type WeaponProficiencyCategory = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponProficiencyCategorySchema
>;
export type ToolProficiencyCategory = Schema.Schema.Type<
  typeof SurfaceSchema.ToolProficiencyCategorySchema
>;
export type ToolProficiencyGrantSubject = Schema.Schema.Type<
  typeof SurfaceSchema.ToolProficiencyGrantSubjectSchema
>;
export type ToolProficiencyGrant = Schema.Schema.Type<
  typeof SurfaceSchema.ToolProficiencyGrantSchema
>;
export type WeaponProficiency = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponProficiencySchema
>;
export type ArmorTrainingCategory = Schema.Schema.Type<
  typeof SurfaceSchema.ArmorTrainingCategorySchema
>;
export type ProficiencyGrantSubject = Schema.Schema.Type<
  typeof SurfaceSchema.ProficiencyGrantSubjectSchema
>;
export type ProficiencyGrant = Schema.Schema.Type<
  typeof SurfaceSchema.ProficiencyGrantSchema
>;
type SurfaceCondition = SharedSurfaceCondition;
export type Condition = SurfaceCondition;
export type AreaShape = Schema.Schema.Type<
  typeof SurfaceSchema.AreaShapeSchema
>;
export type SenseKind = Schema.Schema.Type<
  typeof SurfaceSchema.SenseKindSchema
>;
export type CreatureType = SharedCreatureType;
export type LevelAxis = Schema.Schema.Type<
  typeof SurfaceSchema.LevelAxisSchema
>;
export type DiceExpr = Schema.Schema.Type<typeof SurfaceSchema.DiceExprSchema>;
export type DiceExprDelta = Schema.Schema.Type<
  typeof SurfaceSchema.DiceExprDeltaSchema
>;
export type DiceAmount = Schema.Schema.Type<
  typeof SurfaceSchema.DiceAmountSchema
>;
export type ClassLevelChoiceCount = Schema.Schema.Type<
  typeof SurfaceSchema.ClassLevelChoiceCountSchema
>;
export type LinkedSpeed = Schema.Schema.Type<
  typeof SurfaceSchema.LinkedSpeedSchema
>;
export type LinkedDamage = Schema.Schema.Type<
  typeof SurfaceSchema.LinkedDamageSchema
>;
export type SpellAccessMode = Schema.Schema.Type<
  typeof SurfaceSchema.SpellAccessModeSchema
>;
export type GrantedSpellTargetRestriction = Schema.Schema.Type<
  typeof SurfaceSchema.GrantedSpellTargetRestrictionSchema
>;
export type GrantedSpellDurationOverride = Schema.Schema.Type<
  typeof SurfaceSchema.GrantedSpellDurationOverrideSchema
>;
export type CommandTargetNextTurnOptions = Schema.Schema.Type<
  typeof SurfaceSchema.CommandTargetNextTurnOptionsSchema
>;
export type ForcedReactionMovement = Schema.Schema.Type<
  typeof SurfaceSchema.ForcedReactionMovementSchema
>;
export type JumpMovementReplacement = Schema.Schema.Type<
  typeof SurfaceSchema.JumpMovementReplacementSchema
>;
export type FeatherFallMitigation = Schema.Schema.Type<
  typeof SurfaceSchema.FeatherFallMitigationSchema
>;
export type LiquidSurfaceTraversal = Schema.Schema.Type<
  typeof SurfaceSchema.LiquidSurfaceTraversalSchema
>;
export type MentalMessageDeliveryEffect = Schema.Schema.Type<
  typeof SurfaceSchema.MentalMessageDeliveryEffectSchema
>;
export type EtherealPhaseEffect = Schema.Schema.Type<
  typeof SurfaceSchema.EtherealPhaseEffectSchema
>;
export type ForceMoveEffect = Schema.Schema.Type<
  typeof SurfaceSchema.ForceMoveEffectSchema
>;
export type ActionBonusActionChoiceEffect = Schema.Schema.Type<
  typeof SurfaceSchema.ActionBonusActionChoiceEffectSchema
>;
export type AttackActionAttackCapEffect = Schema.Schema.Type<
  typeof SurfaceSchema.AttackActionAttackCapEffectSchema
>;
export type SomaticSpellFailureChanceEffect = Schema.Schema.Type<
  typeof SurfaceSchema.SomaticSpellFailureChanceEffectSchema
>;
export type AudibleEffect = Schema.Schema.Type<
  typeof SurfaceSchema.AudibleEffectSchema
>;
export type AreaPushUnsecuredObjects = Schema.Schema.Type<
  typeof SurfaceSchema.AreaPushUnsecuredObjectsSchema
>;
export type AreaScopedEffectAtom = Schema.Schema.Type<
  typeof SurfaceSchema.AreaScopedEffectAtomSchema
>;
export type AreaDirectEffectAtom = Schema.Schema.Type<
  typeof SurfaceSchema.AreaDirectEffectAtomSchema
>;
export type EffectAtom = Schema.Schema.Type<
  typeof SurfaceSchema.EffectAtomSchema
>;
export type CreatureTypeProtection = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureTypeProtectionSchema
>;
export type CreatureTypeWard = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureTypeWardSchema
>;
export type EffectEndTargetState = Schema.Schema.Type<
  typeof SurfaceSchema.EffectEndTargetStateSchema
>;

export function isAreaScopedEffectAtom(
  effect: AreaDirectEffectAtom,
): effect is AreaScopedEffectAtom {
  return effect.kind === "push_unsecured_objects";
}

export function isEffectAtom(
  effect: AreaDirectEffectAtom,
): effect is EffectAtom {
  return !isAreaScopedEffectAtom(effect);
}
export type SpellLevel = Schema.Schema.Type<
  typeof SurfaceSchema.SpellLevelSchema
>;
export type SpellSchool = Schema.Schema.Type<
  typeof SurfaceSchema.SpellSchoolSchema
>;
export type ReactionTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.ReactionTriggerSchema
>;
export type CastingTime = Schema.Schema.Type<
  typeof SurfaceSchema.CastingTimeSchema
>;
export type Range = Schema.Schema.Type<typeof SurfaceSchema.RangeSchema>;
export type PointRange = Extract<Range, { readonly kind: "point" }>;
export type FixedDistancePointRange = Omit<PointRange, "feet"> & {
  readonly feet: number;
};
export type ThresholdTierPointRange = Omit<PointRange, "feet"> & {
  readonly feet: ThresholdTiers<number>;
};

export function isFixedDistancePointRange(
  range: Range,
): range is FixedDistancePointRange {
  return range.kind === "point" && typeof range.feet === "number";
}

export function isThresholdTierPointRange(
  range: Range,
): range is ThresholdTierPointRange {
  return (
    range.kind === "point" &&
    typeof range.feet !== "number" &&
    range.feet.kind === "threshold_tiers"
  );
}
export type Components = Schema.Schema.Type<
  typeof SurfaceSchema.ComponentsSchema
>;
export type DurationEndTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.DurationEndTriggerSchema
>;
export type TimedPermanentAfter = Schema.Schema.Type<
  typeof SurfaceSchema.TimedPermanentAfterSchema
>;
export type Duration = Schema.Schema.Type<typeof SurfaceSchema.DurationSchema>;
export type RepeatSaveSpec = Schema.Schema.Type<
  typeof SurfaceSchema.RepeatSaveSpecSchema
>;
export type TargetTypeFilter = Schema.Schema.Type<
  typeof SurfaceSchema.TargetTypeFilterSchema
>;
export type AreaOccupantDispositionFilter = Schema.Schema.Type<
  typeof SurfaceSchema.AreaOccupantDispositionFilterSchema
>;
export type AreaOccupantPerceptionFilter = Schema.Schema.Type<
  typeof SurfaceSchema.AreaOccupantPerceptionFilterSchema
>;
export type AreaExclusion = Schema.Schema.Type<
  typeof SurfaceSchema.AreaExclusionSchema
>;
export type TargetCastingRequirement = Schema.Schema.Type<
  typeof SurfaceSchema.TargetCastingRequirementSchema
>;
export type TargetRelativePosition = Schema.Schema.Type<
  typeof SurfaceSchema.TargetRelativePositionSchema
>;
export type TargetSelection = Schema.Schema.Type<
  typeof SurfaceSchema.TargetSelectionSchema
>;
export type TargetVisibilityRequirement = Schema.Schema.Type<
  typeof SurfaceSchema.TargetVisibilityRequirementSchema
>;
export type AreaOrigin = Schema.Schema.Type<
  typeof SurfaceSchema.AreaOriginSchema
>;
export type AreaShapeDescriptor = Schema.Schema.Type<
  typeof SurfaceSchema.AreaShapeDescriptorSchema
>;
export type AreaShapeSpec = Schema.Schema.Type<
  typeof SurfaceSchema.AreaShapeSpecSchema
>;
export type MarkTransferEvent = Schema.Schema.Type<
  typeof SurfaceSchema.MarkTransferEventSchema
>;
export type MarkTransferCost = Schema.Schema.Type<
  typeof SurfaceSchema.MarkTransferCostSchema
>;
export type MarkTransfer = Schema.Schema.Type<
  typeof SurfaceSchema.MarkTransferSchema
>;
export type AttachmentRangeOrigin = Schema.Schema.Type<
  typeof SurfaceSchema.AttachmentRangeOriginSchema
>;
export type Attachment = Schema.Schema.Type<
  typeof SurfaceSchema.AttachmentSchema
>;
export type ExtradimensionalSpaceEffect = Schema.Schema.Type<
  typeof SurfaceSchema.ExtradimensionalSpaceEffectSchema
>;
export type CreatedObjectDurability = Schema.Schema.Type<
  typeof SurfaceSchema.CreatedObjectDurabilitySchema
>;
export type IllusionSensoryChannel = Schema.Schema.Type<
  typeof SurfaceSchema.IllusionSensoryChannelSchema
>;
export type ObjectMaterial = Schema.Schema.Type<
  typeof SurfaceSchema.ObjectMaterialSchema
>;
export type ObjectFilter = Schema.Schema.Type<
  typeof SurfaceSchema.ObjectFilterSchema
>;
export type DcSource = Schema.Schema.Type<typeof SurfaceSchema.DcSourceSchema>;
export type OngoingTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingTriggerSchema
>;
export type OngoingActionCost = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingActionCostSchema
>;
export type OngoingPredicate = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingPredicateSchema
>;
export type AuthoredConditionalMechanic = Schema.Schema.Type<
  typeof SurfaceSchema.AuthoredConditionalMechanicSchema
>;
export type ModifyAcSetBaseEffect = Schema.Schema.Type<
  typeof SurfaceSchema.ModifyAcSetBaseEffectSchema
>;
export type ModifyAcSetFloorEffect = Schema.Schema.Type<
  typeof SurfaceSchema.ModifyAcSetFloorEffectSchema
>;
export type OngoingEffect = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingEffectSchema
>;
export type OngoingOperation = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingOperationSchema
>;
export type OngoingSpecialFunction = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingSpecialFunctionSchema
>;
export type OngoingEffectMechanicsOperation = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingEffectMechanicsOperationSchema
>;
export type ActionRestriction = Schema.Schema.Type<
  typeof SurfaceSchema.ActionRestrictionSchema
>;
export type ActionRestrictionAllowedAction = Schema.Schema.Type<
  typeof SurfaceSchema.ActionRestrictionAllowedActionSchema
>;
export type SaveSuccessOutcome = Schema.Schema.Type<
  typeof SurfaceSchema.SaveSuccessOutcomeSchema
>;
export type RandomTableRoll = Schema.Schema.Type<
  typeof SurfaceSchema.RandomTableRollSchema
>;
export type RandomTableOutcome = Schema.Schema.Type<
  typeof SurfaceSchema.RandomTableOutcomeSchema
>;
export type OngoingRandomTableOutcome = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingRandomTableOutcomeSchema
>;
export type ActivationPhase = Schema.Schema.Type<
  typeof SurfaceSchema.ActivationPhaseSchema
>;
export type PhaseContinuation = Schema.Schema.Type<
  typeof SurfaceSchema.PhaseContinuationSchema
>;
export type OngoingEffectMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.OngoingEffectMechanicsSchema
>;
export type ModalOngoingEffectMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ModalOngoingEffectMechanicsSchema
>;
export type ActivationMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ActivationMechanicsSchema
>;
export type ModalActivationMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ModalActivationMechanicsSchema
>;
export type AlternateActionCostMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.AlternateActionCostMechanicsSchema
>;
export type TriggeredReactionMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.TriggeredReactionMechanicsSchema
>;
export type PassiveHitInterceptMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.PassiveHitInterceptMechanicsSchema
>;
export type AnchorTarget = Schema.Schema.Type<
  typeof SurfaceSchema.AnchorTargetSchema
>;
export type AnchoredEvent = Schema.Schema.Type<
  typeof SurfaceSchema.AnchoredEventSchema
>;
export type AnchoredFilter = Schema.Schema.Type<
  typeof SurfaceSchema.AnchoredFilterSchema
>;
export type AnchoredSignal = Schema.Schema.Type<
  typeof SurfaceSchema.AnchoredSignalSchema
>;
export type AnchoredTriggerMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.AnchoredTriggerMechanicsSchema
>;
export type MagicCircleAffectedCreatureType = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleAffectedCreatureTypeSchema
>;
export type MagicCircleAffectedCreatureTypeChoice = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleAffectedCreatureTypeChoiceSchema
>;
export type MagicCircleWardedCylinderOccurrence = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleWardedCylinderOccurrenceSchema
>;
export type MagicCircleMagicalCrossingGate = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleMagicalCrossingGateSchema
>;
export type MagicCircleProtectedTargetEffects = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleProtectedTargetEffectsSchema
>;
export type MagicCircleNormalWardDirection = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleNormalWardDirectionSchema
>;
export type MagicCircleReversedWardDirection = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleReversedWardDirectionSchema
>;
export type MagicCircleWardDirectionChoice = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleWardDirectionChoiceSchema
>;
export type MagicCircleWardMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.MagicCircleWardMechanicsSchema
>;
export type StoneMergeAnchorChoice = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergeAnchorChoiceSchema
>;
export type StoneMergeTarget = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergeTargetSchema
>;
export type StoneMergeOccupancy = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergeOccupancySchema
>;
export type StoneMergeExpulsion = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergeExpulsionSchema
>;
export type StoneMergePartialExpulsionDamage = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergePartialExpulsionDamageSchema
>;
export type StoneMergeCompleteExpulsionDamage = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergeCompleteExpulsionDamageSchema
>;
export type StoneMergeStoneEventResponses = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergeStoneEventResponsesSchema
>;
export type StoneMergeMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.StoneMergeMechanicsSchema
>;
export type GlyphWardingInscriptionAnchorChoice = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingInscriptionAnchorChoiceSchema
>;
export type GlyphWardingOccurrence = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingOccurrenceSchema
>;
export type GlyphWardingTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingTriggerSchema
>;
export type GlyphWardingExplosiveRuneDamageTypeRef = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingExplosiveRuneDamageTypeRefSchema
>;
export type GlyphWardingExplosiveRuneDamageAmount = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingExplosiveRuneDamageAmountSchema
>;
export type GlyphWardingExplosiveRuneBranch = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingExplosiveRuneBranchSchema
>;
export type GlyphWardingStoredSpellEligibility = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingStoredSpellEligibilitySchema
>;
export type GlyphWardingSpellGlyphBranch = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingSpellGlyphBranchSchema
>;
export type GlyphWardingReleaseChoice = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingReleaseChoiceSchema
>;
export type GlyphWardingMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.GlyphWardingMechanicsSchema
>;
export type StatBlockValue = Schema.Schema.Type<
  typeof SurfaceSchema.StatBlockValueSchema
>;
export type StatBlockLiteralValue = Schema.Schema.Type<
  typeof SurfaceSchema.StatBlockLiteralValueSchema
>;
export type Size = Schema.Schema.Type<typeof SurfaceSchema.SizeSchema>;
export type SixAbilityScores = Schema.Schema.Type<
  typeof SurfaceSchema.SixAbilityScoresSchema
>;
export type CreatureSpeed = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureSpeedSchema
>;
export type CreatureResistanceList = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureResistanceListSchema
>;
export type CreatureVulnerabilityList = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureVulnerabilityListSchema
>;
export type CreatureImmunityList = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureImmunityListSchema
>;
export type CreatureSense = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureSenseSchema
>;
export type StandaloneCreatureSense = Schema.Schema.Type<
  typeof SurfaceSchema.StandaloneCreatureSenseSchema
>;
export type StandaloneStatBlockAbilityScores = Schema.Schema.Type<
  typeof SurfaceSchema.StandaloneStatBlockAbilityScoresSchema
>;
export type CreatureNamedAttackRoll = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureNamedAttackRollSchema
>;
export type CreatureAttackRollMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureAttackRollMechanicsSchema
>;
export type CreatureNamedSaveGate = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureNamedSaveGateSchema
>;
export type CreatureNamedSupport = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureNamedSupportSchema
>;
export type CreatureNamedMultiattack = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureNamedMultiattackSchema
>;
export type CreatureNamedActionOption = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureNamedActionOptionSchema
>;
export type CreatureActions = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureActionsSchema
>;
export type CreatureRechargeMinimumRoll = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureRechargeMinimumRollSchema
>;
export type CreatureLimitedUse = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureLimitedUseSchema
>;
export type CreatureLegendaryActions = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureLegendaryActionsSchema
>;
export type CreatureSavingThrowModifier = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureSavingThrowModifierSchema
>;
export type CreatureSkillModifier = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureSkillModifierSchema
>;
export type CreatureTraitEffect = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureTraitEffectSchema
>;
export type CreatureTrait = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureTraitSchema
>;
export type CreatureStatBlock = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureStatBlockSchema
>;
export type StatBlockCreatureProjection = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureStatBlockProjectionSchema
>;
export type StandaloneStatBlockSizeAndSwarm = Schema.Schema.Type<
  typeof SurfaceSchema.StandaloneStatBlockSizeAndSwarmSchema
>;
export type StandaloneStatBlockValue = Schema.Schema.Type<
  typeof SurfaceSchema.StandaloneStatBlockValueSchema
>;
export type StatBlockSpellInvocationDeltaKind =
  (typeof SurfaceSchema.STAT_BLOCK_SPELL_INVOCATION_DELTA_KINDS)[number];
export type StatBlockSpellInvocationDeltas = Schema.Schema.Type<
  typeof SurfaceSchema.StatBlockSpellInvocationDeltasSchema
>;
export type StatBlockInitiativeModifier = Schema.Schema.Type<
  typeof SurfaceSchema.StatBlockInitiativeModifierSchema
>;
export type StatBlockInitiative = Schema.Schema.Type<
  typeof SurfaceSchema.StatBlockInitiativeSchema
>;
export type CreatureStatBlockOverrides = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureStatBlockOverridesSchema
>;
export type CreatureMode = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureModeSchema
>;
export type CreatureControl = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureControlSchema
>;
export type CreatureDismissal = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureDismissalSchema
>;
export type ShapeShiftFormSource = Schema.Schema.Type<
  typeof SurfaceSchema.ShapeShiftFormSourceSchema
>;
export type ShapeShiftStatBlockFormSource = Schema.Schema.Type<
  typeof SurfaceSchema.ShapeShiftStatBlockFormSourceSchema
>;
export type ShapeShiftRetainedField = Schema.Schema.Type<
  typeof SurfaceSchema.ShapeShiftRetainedFieldSchema
>;
export type ShapeShiftActionRestriction = Schema.Schema.Type<
  typeof SurfaceSchema.ShapeShiftActionRestrictionSchema
>;
export type ShapeShiftRevertTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.ShapeShiftRevertTriggerSchema
>;
export type TransformTargetEffect = Schema.Schema.Type<
  typeof SurfaceSchema.TransformTargetEffectSchema
>;
export type StatBlockTransformTargetEffect = Extract<
  TransformTargetEffect,
  { readonly newForm: ShapeShiftStatBlockFormSource }
>;
function isShapeShiftStatBlockFormSource(
  form: ShapeShiftFormSource,
): form is ShapeShiftStatBlockFormSource {
  return form.kind === "catalog_ref" || form.kind === "known_forms_roster";
}
export function isStatBlockTransformTargetEffect(
  effect: TransformTargetEffect,
): effect is StatBlockTransformTargetEffect {
  return isShapeShiftStatBlockFormSource(effect.newForm);
}
export type TemplatedCapacity = Schema.Schema.Type<
  typeof SurfaceSchema.TemplatedCapacitySchema
>;
export type TemplatedSizeTier = Schema.Schema.Type<
  typeof SurfaceSchema.TemplatedSizeTierSchema
>;
export type TemplatedMultiSpawnMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.TemplatedMultiSpawnMechanicsSchema
>;
export type ReanimationTargetKind = Schema.Schema.Type<
  typeof SurfaceSchema.ReanimationTargetKindSchema
>;
export type ReanimationSlotOption = Schema.Schema.Type<
  typeof SurfaceSchema.ReanimationSlotOptionSchema
>;
export type ReanimationSlotEntry = Schema.Schema.Type<
  typeof SurfaceSchema.ReanimationSlotEntrySchema
>;
export type ReanimationMenu = Schema.Schema.Type<
  typeof SurfaceSchema.ReanimationMenuSchema
>;
export type ReanimationReassertWindow = Schema.Schema.Type<
  typeof SurfaceSchema.ReanimationReassertWindowSchema
>;
export type ReanimatedCreatureMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ReanimatedCreatureMechanicsSchema
>;
export type SpawnedCreatureStatBlock = Schema.Schema.Type<
  typeof SurfaceSchema.SpawnedCreatureStatBlockSchema
>;
export type SpawnedCreaturePayload = Schema.Schema.Type<
  typeof SurfaceSchema.SpawnedCreaturePayloadSchema
>;
export type SpawnedCreatureMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SpawnedCreatureMechanicsSchema
>;
export type SpellMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SpellMechanicsSchema
>;
export type ClassFeatureActivationCost = Schema.Schema.Type<
  typeof SurfaceSchema.ClassFeatureActivationCostSchema
>;
export type UseCountCap = Schema.Schema.Type<
  typeof SurfaceSchema.UseCountCapSchema
>;
export type UseCountResource = Schema.Schema.Type<
  typeof SurfaceSchema.UseCountResourceSchema
>;
export type ChargePoolResource = Schema.Schema.Type<
  typeof SurfaceSchema.ChargePoolResourceSchema
>;
export type PointPoolResource = Schema.Schema.Type<
  typeof SurfaceSchema.PointPoolResourceSchema
>;
export type ActivationResource = Schema.Schema.Type<
  typeof SurfaceSchema.ActivationResourceSchema
>;
export type RelativeDayResetTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.RelativeDayResetTriggerSchema
>;
export type RestResetCadence = Schema.Schema.Type<
  typeof SurfaceSchema.RestResetCadenceSchema
>;
export type TimeResetCadence = Schema.Schema.Type<
  typeof SurfaceSchema.TimeResetCadenceSchema
>;
export type ResetCadence = Schema.Schema.Type<
  typeof SurfaceSchema.ResetCadenceSchema
>;
export type ClassFeatureDuration = Schema.Schema.Type<
  typeof SurfaceSchema.ClassFeatureDurationSchema
>;
export type CombatTurnStartHeroicInspirationMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.CombatTurnStartHeroicInspirationMechanicsSchema
>;

/**
 * Whether feature mechanics give Heroic Inspiration at the start of a combat
 * turn begun without it. A parsed mechanics value's family names its whole
 * shape, so the guard narrows a union of parsed mechanics to its combat
 * turn-start member; a value whose type holds no such member narrows to
 * `never`. The Character Sheet and the battle admit the feature through this
 * one guard.
 */
export function isCombatTurnStartHeroicInspirationMechanics<
  Mechanics extends { readonly family: string },
>(
  mechanics: Mechanics,
): mechanics is Extract<Mechanics, CombatTurnStartHeroicInspirationMechanics> {
  return mechanics.family === "combat_turn_start_heroic_inspiration";
}
export type ClassFeatureResourceContainerMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ClassFeatureResourceContainerMechanicsSchema
>;
export type ResourcePoolOperation = Schema.Schema.Type<
  typeof SurfaceSchema.ResourcePoolOperationSchema
>;
export type ClassFeatureResourcePoolMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ClassFeatureResourcePoolMechanicsSchema
>;
export type MonkInitiativeFocusRecoveryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.MonkInitiativeFocusRecoveryMechanicsSchema
>;
export type FeatureChoiceMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.FeatureChoiceMechanicsSchema
>;
export type ClassSpellcastingProjectionMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ClassSpellcastingProjectionMechanicsSchema
>;
export type DruidWildCompanionSpellCastMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.DruidWildCompanionSpellCastMechanicsSchema
>;
export type WarlockPactSlotRecoveryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.WarlockPactSlotRecoveryMechanicsSchema
>;
export type SorcererSorcerousRestorationMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SorcererSorcerousRestorationMechanicsSchema
>;
export type WeaponMasteryChoiceMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponMasteryChoiceMechanicsSchema
>;
export type EquipmentPredicate = Schema.Schema.Type<
  typeof SurfaceSchema.EquipmentPredicateSchema
>;
export type PassiveSuppressor = Schema.Schema.Type<
  typeof SurfaceSchema.PassiveSuppressorSchema
>;
export type PreparedSpellListExpansionMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.PreparedSpellListExpansionMechanicsSchema
>;
export type SpellDamageRollAbilityModifierMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SpellDamageRollAbilityModifierMechanicsSchema
>;
export type RiderExpiry = Schema.Schema.Type<
  typeof SurfaceSchema.RiderExpirySchema
>;
export type AttackOutcomeFacets = Schema.Schema.Type<
  typeof SurfaceSchema.AttackOutcomeFacetsSchema
>;
export type AttackOutcomeTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.AttackOutcomeTriggerSchema
>;
export type AttackDamageRiderTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.AttackDamageRiderTriggerSchema
>;
export type WeaponAttackDamageDieFloorTrigger = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponAttackDamageDieFloorTriggerSchema
>;
export type WeaponAttackDamageDieFloorEffect = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponAttackDamageDieFloorEffectSchema
>;
export type SecondaryTargetSelection = Schema.Schema.Type<
  typeof SurfaceSchema.SecondaryTargetSelectionSchema
>;
export type GrantWeaponAttackRider = Schema.Schema.Type<
  typeof SurfaceSchema.GrantWeaponAttackRiderSchema
>;
export type ModifyRollAdvantageRider = Schema.Schema.Type<
  typeof SurfaceSchema.ModifyRollAdvantageRiderSchema
>;
export type SaveGateRiderResult = Schema.Schema.Type<
  typeof SurfaceSchema.SaveGateRiderResultSchema
>;
export type SaveGateRider = Schema.Schema.Type<
  typeof SurfaceSchema.SaveGateRiderSchema
>;
export type RerollWeaponDamageDiceRider = Schema.Schema.Type<
  typeof SurfaceSchema.RerollWeaponDamageDiceRiderSchema
>;
export type SapMasteryEffect = Schema.Schema.Type<
  typeof SurfaceSchema.SapMasteryEffectSchema
>;
export type ToppleMasteryEffect = Schema.Schema.Type<
  typeof SurfaceSchema.ToppleMasteryEffectSchema
>;
export type VexMasteryEffect = Schema.Schema.Type<
  typeof SurfaceSchema.VexMasteryEffectSchema
>;
export type WeaponHitMasteryEffect = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponHitMasteryEffectSchema
>;
export type MasteryEffect = Schema.Schema.Type<
  typeof SurfaceSchema.MasteryEffectSchema
>;
export type OnHitRiderEffect = Schema.Schema.Type<
  typeof SurfaceSchema.OnHitRiderEffectSchema
>;
export type UsageLimit = Schema.Schema.Type<
  typeof SurfaceSchema.UsageLimitSchema
>;
export type AttackDamageRiderMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.AttackDamageRiderMechanicsSchema
>;
export type WeaponDamageDiceRerollMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponDamageDiceRerollMechanicsSchema
>;
export type WeaponAttackDamageDieFloorMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponAttackDamageDieFloorMechanicsSchema
>;
export type SapMasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SapMasteryMechanicsSchema
>;
export type ToppleMasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ToppleMasteryMechanicsSchema
>;
export type VexMasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.VexMasteryMechanicsSchema
>;
export type CleaveMasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.CleaveMasteryMechanicsSchema
>;
export type GrazeMasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.GrazeMasteryMechanicsSchema
>;
export type NickMasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.NickMasteryMechanicsSchema
>;
export type OnHitTriggerMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.OnHitTriggerMechanicsSchema
>;
export type OnHitMasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.OnHitMasteryMechanicsSchema
>;
export type OnHitMasteryOrWeaponDamageDiceRerollMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.OnHitMasteryOrWeaponDamageDiceRerollMechanicsSchema
>;
export type MasteryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.MasteryMechanicsSchema
>;
export type TriggeredReplacementMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.TriggeredReplacementMechanicsSchema
>;
export type Provenance = Schema.Schema.Type<
  typeof SurfaceSchema.ProvenanceSchema
>;
export type SpellRecord = Schema.Schema.Type<
  typeof SurfaceSchema.SpellRecordSchema
>;
export type SpellMechanicsWithTopLevelCastingTime = Extract<
  SpellRecord["mechanics"],
  { readonly castingTime: CastingTime }
>;
export type TopLevelSpellCastingTime =
  SpellMechanicsWithTopLevelCastingTime["castingTime"];
export function topLevelSpellCastingTime(
  mechanics: SpellRecord["mechanics"],
): TopLevelSpellCastingTime | null {
  return "castingTime" in mechanics ? mechanics.castingTime : null;
}
export function spellHasTopLevelCastingTime(
  spell: SpellRecord,
): spell is SpellRecord & {
  readonly mechanics: SpellMechanicsWithTopLevelCastingTime;
} {
  return topLevelSpellCastingTime(spell.mechanics) !== null;
}
export function spellHasTopLevelRitualTag(spell: SpellRecord): boolean {
  const castingTime = topLevelSpellCastingTime(spell.mechanics);
  return castingTime !== null && "ritual" in castingTime
    ? castingTime.ritual === true
    : false;
}
export type StartingEquipmentChoice = Schema.Schema.Type<
  typeof SurfaceSchema.StartingEquipmentChoiceSchema
>;
export type StartingEquipmentItemRef = Schema.Schema.Type<
  typeof SurfaceSchema.StartingEquipmentItemRefSchema
>;
export type ClassFeatureGrant = Schema.Schema.Type<
  typeof SurfaceSchema.ClassFeatureGrantSchema
>;
export type PrimaryAbilityExpression = Schema.Schema.Type<
  typeof SurfaceSchema.PrimaryAbilityExpressionSchema
>;
export type ArmorTraining = Schema.Schema.Type<
  typeof SurfaceSchema.ArmorTrainingSchema
>;
export type WizardSpellcastingCreation = Schema.Schema.Type<
  typeof SurfaceSchema.WizardSpellcastingCreationSchema
>;
export type ListPreparedSpellcastingCreation = Schema.Schema.Type<
  typeof SurfaceSchema.ListPreparedSpellcastingCreationSchema
>;
export type ListPreparedSpellcastingProgressionCreation = Schema.Schema.Type<
  typeof SurfaceSchema.ListPreparedSpellcastingProgressionCreationSchema
>;
export type PactMagicSpellcastingCreation = Schema.Schema.Type<
  typeof SurfaceSchema.PactMagicSpellcastingCreationSchema
>;
export type ClassSpellcastingCreation = Schema.Schema.Type<
  typeof SurfaceSchema.ClassSpellcastingCreationSchema
>;
export type SpellbookRitualAccessMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SpellbookRitualAccessMechanicsSchema
>;
export type RestSpellSlotRecoveryMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.RestSpellSlotRecoveryMechanicsSchema
>;
export type FailedAbilityCheckResourceBoostMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.FailedAbilityCheckResourceBoostMechanicsSchema
>;
export type D20TestFeatureDieMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.D20TestFeatureDieMechanicsSchema
>;
export type SpellSlotHealingModifierMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SpellSlotHealingModifierMechanicsSchema
>;
export type MagicActionHealingPoolMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.MagicActionHealingPoolMechanicsSchema
>;
export type MagicActionAreaSaveDamageHealingMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.MagicActionAreaSaveDamageHealingMechanicsSchema
>;
export type EnemyZeroHitPointTemporaryHitPointsMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.EnemyZeroHitPointTemporaryHitPointsMechanicsSchema
>;
export type RemarkableAthleteMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.RemarkableAthleteMechanicsSchema
>;
export type OpenHandTechniqueMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.OpenHandTechniqueMechanicsSchema
>;
export type StunningStrikeMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.StunningStrikeMechanicsSchema
>;
export type CunningStrikeMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.CunningStrikeMechanicsSchema
>;
export type BrutalStrikeMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.BrutalStrikeMechanicsSchema
>;
export type IndomitableMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.IndomitableMechanicsSchema
>;
export type TacticalMasterMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.TacticalMasterMechanicsSchema
>;
export type AbjureFoesMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.AbjureFoesMechanicsSchema
>;
export type AcrobaticMovementMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.AcrobaticMovementMechanicsSchema
>;
export type SupremeSneakMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SupremeSneakMechanicsSchema
>;
export type SacredWeaponMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SacredWeaponMechanicsSchema
>;
export type HuntersPreyMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.HuntersPreyMechanicsSchema
>;
export type SteadyAimMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SteadyAimMechanicsSchema
>;
export type D20TestDieMinimumMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.D20TestDieMinimumMechanicsSchema
>;
export type PotentCantripMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.PotentCantripMechanicsSchema
>;
export type ClassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.ClassRecordSchema
>;
export type SubclassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.SubclassRecordSchema
>;
export type WizardClassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.WizardClassRecordSchema
>;
export type ListPreparedSpellcastingClassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.ListPreparedSpellcastingClassRecordSchema
>;
export type PactMagicClassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.PactMagicClassRecordSchema
>;
export type SpellcastingClassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.SpellcastingClassRecordSchema
>;
export type NonSpellcastingClassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.NonSpellcastingClassRecordSchema
>;
export type NonWizardClassRecord = Schema.Schema.Type<
  typeof SurfaceSchema.NonWizardClassRecordSchema
>;
export type BackgroundToolProficiency = Schema.Schema.Type<
  typeof SurfaceSchema.BackgroundToolProficiencySchema
>;
export type BackgroundAbilityScoreIncrease = Schema.Schema.Type<
  typeof SurfaceSchema.BackgroundAbilityScoreIncreaseSchema
>;
export type BackgroundRecord = Schema.Schema.Type<
  typeof SurfaceSchema.BackgroundRecordSchema
>;
export type MasteryRecord = Schema.Schema.Type<
  typeof SurfaceSchema.MasteryRecordSchema
>;
export type MagicInitiateMechanics = Extract<
  FeatMechanics,
  { readonly family: "magic_initiate" }
>;
export type GrapplerFeatMechanics = Extract<
  FeatMechanics,
  { readonly family: "grappler" }
>;
export type WeaponAttackDamageDieFloorFeatMechanics = Extract<
  FeatMechanics,
  { readonly family: "damage_die_floor" }
>;
export type LightExtraAttackDamageAbilityModifierFeatMechanics = Extract<
  FeatMechanics,
  { readonly family: "light_extra_attack_damage_ability_modifier" }
>;
export type D20TestNaturalOneRerollMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.D20TestNaturalOneRerollMechanicsSchema
>;
export type CreatureSpaceMovementPermissionMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.CreatureSpaceMovementPermissionMechanicsSchema
>;
export type HideActionObscurementPermissionMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.HideActionObscurementPermissionMechanicsSchema
>;
export type RestTriggeredHeroicInspirationMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.RestTriggeredHeroicInspirationMechanicsSchema
>;
export type SleeplessTranceMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SleeplessTranceMechanicsSchema
>;
export type DragonbornSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.DragonbornSpeciesTraitsSchema
>;
export type DragonbornSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.DragonbornSpeciesRecordSchema
>;
export type DwarfSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.DwarfSpeciesTraitsSchema
>;
export type DwarfSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.DwarfSpeciesRecordSchema
>;
export type ElfSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.ElfSpeciesTraitsSchema
>;
export type ElfSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.ElfSpeciesRecordSchema
>;
export type GnomishLineageMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.GnomishLineageMechanicsSchema
>;
export type ElvenLineageMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.ElvenLineageMechanicsSchema
>;
export type FiendishLegacyMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.FiendishLegacyMechanicsSchema
>;
/** Any species trait that offers a lineage or legacy choice. */
export type SpeciesLineageChoiceMechanics =
  | GnomishLineageMechanics
  | ElvenLineageMechanics
  | FiendishLegacyMechanics;
export type SpeciesLineageAbilitySpellAccessMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.SpeciesLineageAbilitySpellAccessMechanicsSchema
>;
/** One option of a species lineage choice trait. */
export type SpeciesLineageOption =
  SpeciesLineageChoiceMechanics["options"][number];
type SpeciesLineageOptionGrant =
  | SpeciesLineageOption["mechanics"]["grants"][number]
  | Extract<
      SpeciesLineageOption,
      { readonly characterLevelGrants: unknown }
    >["characterLevelGrants"][number]["grants"][number];
type SpeciesTraitSpellGrantSourceGrant =
  | SpeciesLineageOptionGrant
  | SpeciesLineageAbilitySpellAccessMechanics["grants"][number];
type SpeciesTraitSpellFreeCastGrant = Extract<
  SpeciesLineageOptionGrant,
  { readonly kind: "grant_spell_free_casts" }
>;

/**
 * A spell a species trait grants: a cantrip it teaches (`known`) or a spell it
 * keeps always prepared (`prepared`), with the casts it allows without a
 * spell slot.
 */
export type SpeciesTraitSpellGrant = {
  readonly spellId: Extract<
    SpeciesTraitSpellGrantSourceGrant,
    { readonly kind: "grant_spell_access" }
  >["spellId"];
  readonly mode: Extract<
    SpeciesTraitSpellGrantSourceGrant,
    { readonly kind: "grant_spell_access" }
  >["mode"];
  readonly freeCasts?: Pick<
    SpeciesTraitSpellFreeCastGrant,
    "count" | "resetCadence"
  >;
};

/**
 * Which of a species trait's spells a character has: those of the lineage
 * option it selected, or the fixed spells of a trait cast with the lineage's
 * spellcasting ability (SRD 5.2.1 character-origins.md: Otherworldly
 * Presence).
 */
export type SpeciesTraitSpellGrantSelection =
  | {
      readonly tag: "lineageOption";
      readonly lineageOptionId: SpeciesLineageOption["id"];
    }
  | { readonly tag: "lineageAbilitySpells" };

/**
 * The spells a selected lineage option grants at a character level: its
 * level 1 spells and the spells of each character-level tier reached (SRD
 * 5.2.1 character-origins.md: Elven Lineage, Fiendish Legacy, Gnomish
 * Lineage).
 */
export function speciesLineageOptionSpellGrants(
  option: SpeciesLineageOption,
  characterLevel: number,
): readonly SpeciesTraitSpellGrant[] {
  return speciesTraitSpellGrants([
    ...option.mechanics.grants,
    ...("characterLevelGrants" in option
      ? option.characterLevelGrants
          .filter((tier) => tier.characterLevel <= characterLevel)
          .flatMap((tier) => tier.grants)
      : []),
  ]);
}

/**
 * The spells a list of species trait grants teaches or keeps prepared, each
 * with the free casts granted for it.
 */
export function speciesTraitSpellGrants(
  grants: readonly SpeciesTraitSpellGrantSourceGrant[],
): readonly SpeciesTraitSpellGrant[] {
  return grants.flatMap((grant): readonly SpeciesTraitSpellGrant[] => {
    if (grant.kind !== "grant_spell_access") return [];
    const freeCasts = grants.find(
      (candidate): candidate is SpeciesTraitSpellFreeCastGrant =>
        candidate.kind === "grant_spell_free_casts" &&
        candidate.spellId === grant.spellId,
    );
    return [
      {
        spellId: grant.spellId,
        mode: grant.mode,
        ...(freeCasts === undefined
          ? {}
          : {
              freeCasts: {
                count: freeCasts.count,
                resetCadence: freeCasts.resetCadence,
              },
            }),
      },
    ];
  });
}
export type GnomeSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.GnomeSpeciesTraitsSchema
>;
export type GnomeSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.GnomeSpeciesRecordSchema
>;
export type HalflingSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.HalflingSpeciesTraitsSchema
>;
export type HalflingSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.HalflingSpeciesRecordSchema
>;
export type HumanSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.HumanSpeciesTraitsSchema
>;
export type HumanSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.HumanSpeciesRecordSchema
>;
export type GoliathSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.GoliathSpeciesTraitsSchema
>;
export type GoliathSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.GoliathSpeciesRecordSchema
>;
export type OrcSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.OrcSpeciesTraitsSchema
>;
export type OrcSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.OrcSpeciesRecordSchema
>;
export type TieflingSpeciesTraits = Schema.Schema.Type<
  typeof SurfaceSchema.TieflingSpeciesTraitsSchema
>;
export type TieflingSpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.TieflingSpeciesRecordSchema
>;
export type SpeciesRecord = Schema.Schema.Type<
  typeof SurfaceSchema.SpeciesRecordSchema
>;
export type MagicItemRarity = Schema.Schema.Type<
  typeof SurfaceSchema.MagicItemRaritySchema
>;
export type MagicItemAttunementRestriction = Schema.Schema.Type<
  typeof SurfaceSchema.MagicItemAttunementRestrictionSchema
>;
export type ItemDestructionPolicy = Schema.Schema.Type<
  typeof SurfaceSchema.ItemDestructionPolicySchema
>;
export type MagicItemAttunement = Schema.Schema.Type<
  typeof SurfaceSchema.MagicItemAttunementSchema
>;
export type ArmorRecord = Schema.Schema.Type<
  typeof SurfaceSchema.ArmorRecordSchema
>;
export type ShieldRecord = Schema.Schema.Type<
  typeof SurfaceSchema.ShieldRecordSchema
>;
export type WeaponRecord = Schema.Schema.Type<
  typeof SurfaceSchema.WeaponRecordSchema
>;
export type AuthoredSpellSource = SpellRecord;
export type AuthoredUnitSource = UnitRecord;
export type DragonbornSpeciesSource = DragonbornSpeciesRecord;
export type StatBlockId = StatBlockRecord["id"];

export type SpellFreeCastGrant = Extract<
  EffectAtom,
  { readonly kind: "grant_spell_free_casts" }
>;
export type NumericSpellFreeCastGrant = SpellFreeCastGrant & {
  readonly count: number;
};
export function numericSpellFreeCastCap(
  grant: Pick<NumericSpellFreeCastGrant, "count" | "scaling">,
):
  | Extract<UseCountCap, { readonly kind: "fixed" }>
  | (ThresholdTiers<number> & { readonly axis: "class" }) {
  if (grant.scaling === undefined) {
    return { kind: "fixed", uses: grant.count };
  }
  return {
    kind: "threshold_tiers",
    axis: grant.scaling.axis,
    base: grant.count,
    tiers: Arr.sortWith(
      Arr.map(grant.scaling.tiers, ({ atLevel, count }) => ({
        atLevel,
        value: count,
      })),
      (tier) => tier.atLevel,
      Order.Number,
    ),
  };
}

export type PreparedSpellAccessGrant = Extract<
  EffectAtom,
  { readonly kind: "grant_spell_access"; readonly mode: "prepared" }
>;
export type ClassLevelPreparedSpellAccessGrant = Extract<
  EffectAtom,
  { readonly kind: "grant_class_level_prepared_spell_access" }
>;
export type LandChoicePreparedSpellAccessGrant = Extract<
  EffectAtom,
  { readonly kind: "grant_land_choice_prepared_spell_access" }
>;
export const DRUID_CIRCLE_LAND_CHOICES = [
  "arid",
  "polar",
  "temperate",
  "tropical",
] as const;
export type DruidCircleLandChoice = (typeof DRUID_CIRCLE_LAND_CHOICES)[number];
export function unitOwnsCircleSpellRecovery(unit: UnitRecord): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "circle_spell_recovery"
  );
}

export function circleLandPreparedSpellIds(
  grant: LandChoicePreparedSpellAccessGrant,
  land: DruidCircleLandChoice,
  druidLevel: number,
): readonly string[] {
  return grant.spellsByLand[land]
    .filter((tier) => tier.minimumClassLevel <= druidLevel)
    .flatMap((tier) => tier.spellIds);
}

type ClassFeatureUnitRecord = Extract<
  UnitRecord,
  { readonly kind: "class_feature" }
>;
type PassiveClassFeatureUnitRecord = ClassFeatureUnitRecord & {
  readonly mechanics: Extract<
    ClassFeatureUnitRecord["mechanics"],
    { readonly family: "passive" }
  >;
};

export const FAVORED_ENEMY_HUNTERS_MARK_SPELL_ID = UnitId.make("hunters_mark");
export const PALADINS_SMITE_DIVINE_SMITE_SPELL_ID = UnitId.make("divine_smite");
export const CONTACT_PATRON_CONTACT_OTHER_PLANE_SPELL_ID = UnitId.make(
  "contact_other_plane",
);
export const CONTACT_PATRON_CONTACT_OTHER_PLANE_FREE_CAST_RESOURCE_TAG =
  "contactPatronContactOtherPlaneFreeCast" as const;

// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-spell-free-cast-resource
export const SUPPORTED_CLASS_FEATURE_SPELL_FREE_CAST_RESOURCE_TAGS = [
  "favoredEnemyHuntersMarkFreeCasts",
  "paladinsSmiteDivineSmiteFreeCast",
  CONTACT_PATRON_CONTACT_OTHER_PLANE_FREE_CAST_RESOURCE_TAG,
] as const;
export type SupportedClassFeatureSpellFreeCastResourceTag =
  (typeof SUPPORTED_CLASS_FEATURE_SPELL_FREE_CAST_RESOURCE_TAGS)[number];

const SUPPORTED_CLASS_FEATURE_SPELL_FREE_CAST_PROFILES = [
  {
    resourceTag: "favoredEnemyHuntersMarkFreeCasts",
    unitId: UnitId.make("ranger_favored_enemy"),
    unitName: "Favored Enemy",
    className: "ranger",
    acquiredAtLevel: 1,
    provenanceSection:
      "classes.md#Ranger Class Features; classes.md#Level 1: Favored Enemy",
    spellId: FAVORED_ENEMY_HUNTERS_MARK_SPELL_ID,
    count: 2,
    resetCadence: "long_rest",
  },
  {
    resourceTag: "paladinsSmiteDivineSmiteFreeCast",
    unitId: UnitId.make("paladin_paladins_smite"),
    unitName: "Paladin's Smite",
    className: "paladin",
    acquiredAtLevel: 2,
    provenanceSection: "classes.md#Level 2: Paladin's Smite",
    spellId: PALADINS_SMITE_DIVINE_SMITE_SPELL_ID,
    count: 1,
    resetCadence: "long_rest",
  },
  {
    resourceTag: CONTACT_PATRON_CONTACT_OTHER_PLANE_FREE_CAST_RESOURCE_TAG,
    unitId: UnitId.make("warlock_contact_patron"),
    unitName: "Contact Patron",
    className: "warlock",
    acquiredAtLevel: 9,
    provenanceSection: "classes.md#Level 9: Contact Patron",
    spellId: CONTACT_PATRON_CONTACT_OTHER_PLANE_SPELL_ID,
    count: 1,
    resetCadence: "long_rest",
  },
] as const satisfies ReadonlyArray<{
  readonly resourceTag: SupportedClassFeatureSpellFreeCastResourceTag;
  readonly unitId: UnitRecord["id"];
  readonly unitName: UnitRecord["name"];
  readonly className: ClassName;
  readonly acquiredAtLevel: number;
  readonly provenanceSection: string;
  readonly spellId: SpellRecord["id"];
  readonly count: number;
  readonly resetCadence: SpellFreeCastGrant["resetCadence"];
}>;
export type SupportedClassFeatureSpellFreeCastProfile =
  (typeof SUPPORTED_CLASS_FEATURE_SPELL_FREE_CAST_PROFILES)[number];

export function isSupportedClassFeatureSpellFreeCastResourceTag(
  value: unknown,
): value is SupportedClassFeatureSpellFreeCastResourceTag {
  return (
    typeof value === "string" &&
    SUPPORTED_CLASS_FEATURE_SPELL_FREE_CAST_RESOURCE_TAGS.some(
      (tag) => tag === value,
    )
  );
}

export function supportedClassFeatureSpellFreeCastGrantsForUnit(
  unit: UnitRecord,
): {
  readonly profile: SupportedClassFeatureSpellFreeCastProfile;
  readonly preparedSpellGrant: PreparedSpellAccessGrant;
  readonly freeCastGrant: NumericSpellFreeCastGrant;
} | null {
  if (!isPassiveClassFeatureUnitRecord(unit)) {
    return null;
  }
  const profile = supportedClassFeatureSpellFreeCastProfileForUnit(unit);
  if (profile === null) {
    return null;
  }
  const preparedSpellGrant = unit.mechanics.grants.find(
    (grant): grant is PreparedSpellAccessGrant =>
      grant.kind === "grant_spell_access" &&
      grant.mode === "prepared" &&
      grant.spellId === profile.spellId,
  );
  const freeCastGrant = unit.mechanics.grants.find(
    (grant): grant is NumericSpellFreeCastGrant =>
      grant.kind === "grant_spell_free_casts" &&
      grant.spellId === profile.spellId &&
      typeof grant.count === "number" &&
      grant.count === profile.count &&
      grant.resetCadence === profile.resetCadence,
  );
  return preparedSpellGrant === undefined || freeCastGrant === undefined
    ? null
    : { profile, preparedSpellGrant, freeCastGrant };
}

export function favoredEnemyHuntersMarkFreeCastGrantsForUnit(
  unit: UnitRecord,
): {
  readonly preparedSpellGrant: PreparedSpellAccessGrant;
  readonly freeCastGrant: NumericSpellFreeCastGrant;
} | null {
  const grants = supportedClassFeatureSpellFreeCastGrantsForUnit(unit);
  return grants?.profile.resourceTag === "favoredEnemyHuntersMarkFreeCasts"
    ? {
        preparedSpellGrant: grants.preparedSpellGrant,
        freeCastGrant: grants.freeCastGrant,
      }
    : null;
}

function supportedClassFeatureSpellFreeCastProfileForUnit(
  unit: PassiveClassFeatureUnitRecord,
): SupportedClassFeatureSpellFreeCastProfile | null {
  if (unit.provenance.kind !== SRD_PROVENANCE_KIND) {
    return null;
  }
  return (
    SUPPORTED_CLASS_FEATURE_SPELL_FREE_CAST_PROFILES.find(
      (profile) =>
        unit.id === profile.unitId &&
        unit.name === profile.unitName &&
        unit.className === profile.className &&
        unit.acquiredAtLevel === profile.acquiredAtLevel &&
        unit.provenance.section === profile.provenanceSection,
    ) ?? null
  );
}

function isPassiveClassFeatureUnitRecord(
  unit: UnitRecord,
): unit is PassiveClassFeatureUnitRecord {
  return unit.kind === "class_feature" && unit.mechanics.family === "passive";
}

export type MarkedCreatureDefensesDisclosureMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.MarkedCreatureDefensesDisclosureMechanicsSchema
>;
export type MarkedDamageSecondaryTargetMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.MarkedDamageSecondaryTargetMechanicsSchema
>;
export type AttackRollDefenseChoiceMechanics = Schema.Schema.Type<
  typeof SurfaceSchema.AttackRollDefenseChoiceMechanicsSchema
>;
