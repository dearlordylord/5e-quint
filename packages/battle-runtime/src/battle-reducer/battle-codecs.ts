import { CHARACTER_HELD_ITEM_PROCEDURE_KINDS } from "../character-execution-vocabulary.ts";
import {
  RolledTurnBehaviorRollSchema,
  RolledTurnBehaviorSchema,
} from "../procedure-execution/rolled-turn-behavior.ts";
import {
  BATTLE_EXHAUSTION_LEVELS,
  EXHAUSTION_D20_TEST_PENALTIES,
} from "./exhaustion.ts";
import { BattleHoleIdSchema } from "../identity.ts";
import { StatBlockSpellInvocationDeltasSchema } from "@dnd/surface/surface/schema";
import { statBlockSpellDispatchBindingsAreValid } from "../stat-block-spell-invocation-selection.ts";
import { statBlockSpellInvocationProcedureRef } from "../identity.ts";
import { statBlockSpellChildSelector } from "../stat-block-spell-invocation-dispatch.ts";
import {
  StatBlockSpellcastingGroupOrdinal,
  StatBlockSpellcastingInvocationOrdinal,
} from "../identity.ts";
import {
  STAT_BLOCK_BONUS_ACTION_CONDITION_ENDS,
  STAT_BLOCK_BONUS_ACTION_CONDITIONS,
  statBlockSpellcastingGroupPoolRefs,
} from "../stat-block-execution-state.ts";
import {
  STAT_BLOCK_SPELL_INVOCATION_UNSUPPORTED_REASONS,
  isStatBlockSpellCastProcedureExecution,
} from "../stat-block-spell-invocation-dispatch.ts";
import { registeredSpellProcedureDeclarations } from "./spell-procedure-profiles/registry.ts";
// Runtime codecs for battle reducer public payloads.
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-MULTIATTACK-001
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-missed-spell-attack-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-dice-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-acid-arrow-attack-timing
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties stat-block.multiattack
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.brutal-strike
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-die-minimum
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_SEEKING_SPELL_ATTACK_REROLL BATTLE.FEATURE.METAMAGIC_EMPOWERED_DAMAGE_DICE_REROLL
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.MULTIATTACK
// This module owns Effect Schema values for battle state execution.

import {
  ATTACK_ROLL_FEATURE_ACTIVATION_MODES,
  ATTACK_ROLL_MODES,
  D20_TEST_MULTIPLE_ROLL_MODES,
  D20_TEST_ROLLED_DIE_KEYS,
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { ArmorClassSchema as BattleArmorClassSchema } from "@dnd/shared-algebras/armor-class-algebra";
import { COVER_BONUS_BY_DEGREE } from "@dnd/shared-algebras/cover-algebra";
import { WORN_ITEM_BONUSES } from "@dnd/shared-algebras/worn-item-algebra";
import { STRENGTH_AND_DEXTERITY_SAVE_FAILING_CONDITIONS } from "@dnd/shared-algebras/conditions-algebra";
import {
  AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema,
  BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS,
  OBJECT_INTERACTION_STATES,
} from "@dnd/shared-algebras/action-economy-algebra";
import { RETAINED_COMPANION_PROTOCOL_TAGS } from "@dnd/shared-algebras/companion-protocol-algebra";
import {
  AmmunitionKindSchema,
  CREATURE_TYPES,
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
  ActionRestrictionSchema,
  STANDARD_ACTION_KINDS,
  StatBlockId,
  UnitId,
} from "@dnd/shared/game-facts";
import {
  CONDITIONS as ALL_CONDITIONS,
  BONUS_COVER_TYPES,
  COVER_TYPES,
  RULED_COVER_TYPES,
  ClassLevel,
  CreatureId,
  DeathSavingThrowCount,
  D20Roll,
  DieRollResultSchema,
  OwnedItemInstanceIdSchema,
  ResourceCount,
  SIZES,
  SpellSlotPool,
} from "@dnd/shared/types";
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import { BattleCreatureDisplayNameSchema } from "../battle-creature-display-name.ts";
import { EFFECT_OCCURRENCE_SOURCE_KINDS } from "../effect-occurrence-source-vocabulary.ts";
import { isUnitFeatureProcedureOwner } from "../unit-procedure-kind.ts";
import {
  BATTLE_ACTIVE_EFFECT_KINDS,
  type BattleActiveEffect,
  BATTLE_CREATURE_TYPE_WARD_DIRECTIONS,
} from "../active-effect/types.ts";
import {
  ChallengeRatingSchema,
  CreatureAttackRollMechanicsSchema,
  CreatureRechargeMinimumRollSchema,
  D20_TEST_DIE_MINIMUM_FACE,
  DiceExprSchema,
  StatBlockProcedureOrdinalSchema,
  UnitRecordSchema,
} from "@dnd/surface/surface/schema";
import {
  BattleActiveEffectExpirationSchema,
  BattleTurnAnchorSchema,
  SpellCurseDamageRiderSchema,
  SpellTargetDamageRiderSchema,
  SpellWeaponDamageRiderSchema,
  SpellCurseSchema,
  SpellTurnStartDodgeSaveSchema,
} from "../active-effect/codecs.ts";
import { BattleRoundSchema } from "../active-effect/round-codec.ts";
import {
  BATTLE_MOVEMENT_PATH_ACTIVITIES,
  BATTLE_MOVEMENT_PATH_DIFFICULT_TERRAIN,
  DISPELLED_EFFECT_KINDS_ON_THEIR_TARGET,
} from "../active-effect/execution-vocabulary.ts";
import {
  BATTLE_CUNNING_STRIKE_OPTION_SELECTION_IDS,
  CUNNING_STRIKE_END_TURN_COVER_DEGREES,
  MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE,
  REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
} from "../unit-feature-support.ts";
import { Match, Schema, type Brand } from "effect";
import { SpellExecutionFactsSchema } from "./spell-execution-facts-codec.ts";
import { battleActiveEffectOccurrenceSpatialClass } from "./creature-state-execution.ts";
import { grantedAttackProcedureRef } from "./stat-block-hit-granted-attack.ts";
import {
  actionResourceCollectionOwnershipActivityAndUniquenessAreValid,
  statBlockMultiattackContinuationActionResourcesAreValid,
} from "./action-resource-kinds.ts";
import {
  AttackActionAreaSaveDamageReplacementProcedureExecutionSchema,
  EmanationAuraSchema,
  UnitFeatureProcedureExecutionSchema,
  UnitSupportProcedureExecutionSchema,
} from "./procedure-execution-codecs.ts";
import { SUPPORTED_STAT_BLOCK_BONUS_ACTION_STANDARD_ACTIONS } from "./battle-runtime-protocol.ts";
import {
  escapeSpellRestraintAbilityCheckHoleKey,
  detachMonsterAbilityCheckHoleKey,
  detachMonsterReachFactsHoleKey,
  stanchWoundAbilityCheckHoleKey,
  studyPhantasmAbilityCheckHoleKey,
  studyIllusoryImageAbilityCheckHoleKey,
  grantedAreaSaveDamageActionHoleKey,
} from "./selected-effect-hole-key.ts";
import {
  characterAttackExecutionProcedureRefs,
  characterAttackExecutionRefsMatchLayout,
} from "../attack-execution.ts";
import type { SupportedCreatureAttackRollMechanics } from "../battle-action-options.ts";
import { carriedAmmunitionStockIssues } from "../ammunition-stock.ts";
import {
  WeaponBonusTemplateMagicSchema,
  WeaponMagicBonusSchema,
} from "../character-weapon-execution-schema.ts";
import type { BattlePendingProcedure } from "../battle-pending-procedure.ts";
import {
  BATTLE_INTERRUPT_TRIGGERS,
  BATTLE_READIED_SPELL_TRIGGERS,
} from "../battle-interrupt-triggers.ts";
import {
  WILD_SHAPE_FORM_LIMB_OBJECT_HANDLING_WITNESSES,
  type WildShapeEquipmentObjectRef,
} from "./wild-shape-equipment.ts";
import {
  BATTLE_MOVEMENT_SPEED_KINDS,
  BattleSubjectSchema,
  battleSubjectBoundExecutionReferences,
  battleSubjectProcedureRefs,
  BattleAttackExecutionAbilitySchema,
  BattleAttackExecutionSelectionSchema,
  StatBlockChosenAttackTypeSchema,
  WeaponAttackDeliverySchema,
  BattleReadyResponseSnapshotSchema,
  BattleReadyResponseSchema,
  BattleInterruptAttackExecutionSelectionSchema,
  BattleInterruptSubjectSchema,
  battleInterruptAttackExecutionSelectionWithFields,
  ObserverSightLineFactsSchema,
  ObserverSightSpatialFactsSchema,
  ReadyTriggerDescription,
  ReadiedAttackWeaponChangeSchema,
  SpellInvocationRefSchema,
  TranslatingAreaMembershipSchema,
} from "../battle-subjects.ts";
import {
  BattleAreaId,
  BattleEffectExecutionRef,
  BattleEffectExecutionOrdinal,
  BattleAttackExecutionScopeRef,
  BattleAttackProcedureExecutionRef,
  BattleCharacterExecutionScopeRef,
  BattleMovableLightId,
  BattleId,
  BattleLineDirectionId,
  BattleObjectId,
  BattleResourcePoolExecutionRef,
  BattleStatBlockExecutionScopeRef,
  BattleStatBlockProcedureExecutionRef,
  BattleProcedureExecutionRef,
  BattleReplayStackDepth,
  battleProcedureExecutionRefBelongsToScope,
  battleEffectExecutionRefBelongsToScope,
  battleEffectExecutionRefOrdinalIsBefore,
  battleCharacterExecutionScopeRefBelongsToBattle,
  battleCharacterExecutionScopeRefBelongsToCombatant,
  battleAttackExecutionScopeRefBelongsToBattle,
  battleAttackExecutionScopeRefBelongsToCombatant,
  battleResourcePoolExecutionRefBelongsToScope,
  battleStatBlockExecutionScopeRefBelongsToBattle,
  battleStatBlockExecutionScopeRefBelongsToCombatant,
  battleStatBlockExecutionScopeRefIsWellFormed,
  BattleSpellEffectOccurrenceId,
  BattleStartTurnOccurrenceId,
  BattleTablePositionId,
  CharacterIdSchema,
  CombatantId,
} from "../identity.ts";
import type { BattleExecutionScopeRef } from "../identity.ts";
import { creatureAttackRollMechanicsAreSupported } from "../statblock-action-support.ts";
import { StatBlockAttackDamageSelection } from "../stat-block-attack-damage-selection.ts";
import { ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_SELECTIONS } from "./attack-damage-ability-modifier-choice.ts";
import { ATTACK_DAMAGE_DIE_FLOOR_CHOICE_SELECTIONS } from "./attack-damage-die-floor-choice.ts";
import {
  BATTLE_MAGIC_SUPPRESSION_ONGOING_SPELL_EFFECT_SOURCE_KINDS,
  BATTLE_ATTACK_RANGE_BANDS,
  COMPELLED_BEHAVIOR_OPTIONS,
  CreatureRevealEmissionFactsSchema,
  DUPLICATE_HIT_INTERCEPTION_DUPLICATE_COUNTS,
  DUPLICATE_HIT_INTERCEPTION_DIE_SIZE,
  DUPLICATE_HIT_INTERCEPTION_SUCCESS_AT_LEAST,
  GRANTED_AREA_SAVE_DAMAGE_CONE_LENGTH_FEET,
  GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE,
  GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS,
  REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS,
  OPEN_HAND_TECHNIQUE_DECISION_CHOICES,
  SAVE_GATED_TURN_CONSTRAINT_SOMATIC_FAILURE_PERCENT,
  SELF_TRANSFORMATION_MODE_KINDS,
  STAGED_SAVE_CONDITION_EXECUTION_FACTS,
  TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS,
} from "./domain-constants.ts";
import { BattleDamageRelationshipQuestionIdSchema } from "./damage-relationship-question-id.ts";
import {
  AbilityModifier,
  AbilitySchema,
  AttackBonus,
  BATTLE_SURFACE_SKILLS,
  BattleAudibleBoomSchema,
  BattleD20RollModifierDeltaSchema,
  DimIlluminationEmissionSchema,
  IlluminationEmissionSchema,
  EmitterOpaqueCoverInteractionSchema,
  DamageAmount,
  DamageDieSizeSchema,
  DamageTypeSchema,
  DcSourceSchema,
  DifficultyClass,
  MovementFeet,
  PositiveIntegerSchema,
  SPELL_REANIMATION_FORM_FIELDS,
  SPELL_SUMMONING_FORM_FIELDS,
  MechanicalSupportedAttackActionOptionSchema,
  SpellSlotLevel,
  StatBlockAttackForcedMovementRiderSchema,
  SupportedAttackActionOptionSchema,
  TurnEndEtherealPhaseRollSchema,
  PointOriginWallTargetingSchema,
  PointOriginDeflectingWallTargetingSchema,
} from "./codec-building-blocks.ts";
import { BattleSpellEffectLevel } from "./spells-effective-level.ts";
import {
  BRUTAL_STRIKE_EFFECT_DECISION_CHOICES,
  RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES,
  TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES,
} from "../unit-feature-support.ts";
import {
  ATTACK_SPELL_DAMAGE_ADDITION_SOURCE_PROCEDURES,
  BATTLE_SPIRIT_DECISIONS,
  BONUS_ACTION_HEALING_MOVEMENT_ORDER_CHOICES,
  WEAPON_CHANGE_AFTER_ATTACK_STATES,
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  BATTLE_CREATURE_AWAY_PLACES,
  BATTLE_ARRIVAL_SPACE_KINDS,
  SUMMONED_CREATURE_GIVEN_ORDERS,
  SUMMONED_CREATURE_ORDERS_STATUSES,
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
  FAILED_SAVING_THROW_REROLL_EFFECT_KIND,
  FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  D20_TEST_DIE_MINIMUM_DECISION_KINDS,
  D20_TEST_DIE_MINIMUM_EFFECT_KIND,
} from "../battle-state-execution.ts";
import type {
  BattleCreatureOriginSnapshot,
  BattleCreatureSnapshot,
  BattleFill,
  BattleHole,
  BattleSpellTurnStartDamageRollHole,
  BattleOrdinaryHole,
  BattlePresentedCreatureSnapshot,
  BattlePresentedSnapshot,
  BattleSnapshot,
  SpellTargetDamageRider,
  BattleTurnSnapshot,
} from "../battle-state-execution.ts";
import type { StatBlockExecutionSnapshot } from "../stat-block-execution-state.ts";
import {
  BATTLE_START_TURN_OCCURRENCE_KINDS,
  BATTLE_END_TURN_EFFECT_OCCURRENCE_KINDS,
  SELF_RESTORATION_CONDITIONS,
  BATTLE_TEMPORARY_HIT_POINT_CHOICES,
  BATTLE_TURN_START_HEROIC_INSPIRATION_CHOICES,
  ATTACK_OUTCOME_POINT_EVENTS,
  TRIGGERED_USE_CHOICES,
  USE_OR_DECLINE_CHOICES,
} from "../battle-state-execution.ts";
import {
  ATTACK_PRESENTATION_SIMPLE_JOIN_ISSUE_REASONS,
  type AttackPresentationJoinIssue,
} from "../attack-presentation-contract.ts";
import {
  STAT_BLOCK_ACTION_PROJECTION_SECTIONS,
  STAT_BLOCK_EXECUTABLE_PROCEDURE_KINDS,
  STAT_BLOCK_PROCEDURE_PRESENTATION_KINDS,
} from "../stat-block-presentation-contract.ts";
const NonEmptyTrimmedStringSchema = Schema.Trimmed.pipe(
  Schema.check(Schema.isNonEmpty()),
);
const BattleCompanionResolvedStatBlockIdSchema = StatBlockId;
const BattleCompanionDurableIdSchema = NonEmptyTrimmedStringSchema;
const BattleCompanionIdentitySchema = Schema.Union([
  Schema.Struct({ tag: Schema.Literal("battleOnly") }),
  Schema.Struct({
    tag: Schema.Literal("retainedBetweenBattles"),
    durableCompanionId: BattleCompanionDurableIdSchema,
  }),
]);
const BattleCompanionProtocolSchema = Schema.Struct({
  tag: Schema.Literals(RETAINED_COMPANION_PROTOCOL_TAGS),
});
const SpawnedCompanionCreatureTypeOverrideSchema = Schema.Literals([
  "celestial",
  "fey",
  "fiend",
]);
const BattleCompanionPlacementSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("unoccupiedSpaceWithinSpellRange"),
    positionId: Schema.optionalKey(BattleTablePositionId),
  }),
  Schema.Struct({
    kind: Schema.Literal("unoccupiedSpaceWithin30Feet"),
    positionId: Schema.optionalKey(BattleTablePositionId),
  }),
]);
const DamageDieIndexSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("NonNegativeInteger"),
  Schema.brand("Index"),
);
const DamageDiePositionFields = {
  groupIndex: DamageDieIndexSchema,
  dieIndex: DamageDieIndexSchema,
};
const DamageDiePositionSchema = Schema.Struct(DamageDiePositionFields);
const DamageDieSidesSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
);
const HpSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.check(Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("NonNegativeInteger"),
  Schema.brand("Hp"),
);
const PositiveHpSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.check(Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("NonNegativeInteger"),
  Schema.brand("Hp"),
  Schema.brand("PositiveInteger"),
);
const SaveGatedTurnConstraintSomaticFailurePercentSchema = Schema.Literal(
  SAVE_GATED_TURN_CONSTRAINT_SOMATIC_FAILURE_PERCENT,
).pipe(Schema.brand("PositiveInteger"));
const GrantedAreaSaveDamageConeLengthFeetSchema = Schema.Literal(
  GRANTED_AREA_SAVE_DAMAGE_CONE_LENGTH_FEET,
).pipe(Schema.brand("MovementFeet"));
const GrantedAreaSaveDamageDieSizeSchema = Schema.Literals([
  GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE,
  REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS.damage.dieSize,
]);
const GrantedAreaSaveDamageActionAreaSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("attachedCreatureCone"),
    lengthFeet: GrantedAreaSaveDamageConeLengthFeetSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("pointSphereUnderHostArea"),
    radiusFeet: Schema.Literal(
      REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS.strike.radiusFeet,
    ).pipe(Schema.brand("MovementFeet")),
    hostAreaId: BattleAreaId,
  }),
]);
const InitiativeScoreSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.brand("Integer"),
  Schema.brand("Initiative"),
  Schema.brand("InitiativeScore"),
);
const BattleAmmunitionStocksSchema = Schema.Array(
  Schema.Struct({
    ammunition: AmmunitionKindSchema,
    magic: Schema.optionalKey(WeaponBonusTemplateMagicSchema),
    remaining: ResourceCount,
  }),
);
const IntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.brand("Integer"),
);
const BattleCompanionHitPointsSchema = Schema.Struct({
  currentHp: PositiveHpSchema,
  tempHp: HpSchema,
});
const AttackDamageDieFloorChoiceSelectionSchema = Schema.Literals(
  ATTACK_DAMAGE_DIE_FLOOR_CHOICE_SELECTIONS,
);
const AttackDamageAbilityModifierChoiceSelectionSchema = Schema.Literals(
  ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_SELECTIONS,
);

const OngoingFeatureExpirationSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("startOfTurn"),
    combatantId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("endOfTurn"),
    combatantId: CombatantId,
    round: BattleRoundSchema,
  }),
]);
const EndOfTurnOngoingFeatureExpirationSchema = Schema.Struct({
  kind: Schema.Literal("endOfTurn"),
  combatantId: CombatantId,
  round: BattleRoundSchema,
});

export const ActiveOngoingFeatureOccurrenceSnapshotSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("turnBoundary"),
    expiresAt: OngoingFeatureExpirationSchema,
    sourceProcedureRef: BattleProcedureExecutionRef,
    source: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    kind: Schema.Literal("roundExtended"),
    expiresAt: EndOfTurnOngoingFeatureExpirationSchema,
    maxExpiresAt: EndOfTurnOngoingFeatureExpirationSchema,
    sourceProcedureRef: BattleProcedureExecutionRef,
    source: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    kind: Schema.Literal("fixedDuration"),
    expiresAt: EndOfTurnOngoingFeatureExpirationSchema,
    sourceProcedureRef: BattleProcedureExecutionRef,
    source: Schema.optionalKey(Schema.Never),
  }),
]);

export { BattleHoleIdSchema } from "../identity.ts";
const BattleHoleInstanceKeySchema = NonEmptyTrimmedStringSchema.pipe(
  Schema.brand("HoleInstanceKey"),
);

const BattleHoleBaseSchema = {
  holeInstanceKey: BattleHoleInstanceKeySchema,
  holeId: BattleHoleIdSchema,
  label: Schema.String,
  spell: Schema.optionalKey(Schema.Never),
  unit: Schema.optionalKey(Schema.Never),
} as const;
const BattleStartTurnOccurrenceOptionSchema = Schema.Struct({
  occurrenceId: BattleStartTurnOccurrenceId,
  kind: Schema.Literals(BATTLE_START_TURN_OCCURRENCE_KINDS),
  label: Schema.String,
});
const BattleStartTurnSourceTurnSchema = Schema.Struct({
  actorId: CombatantId,
  round: BattleRoundSchema,
});
const BattleMechanicalStartTurnOccurrenceOptionSchema = Schema.Struct({
  occurrenceId: BattleStartTurnOccurrenceId,
  kind: Schema.Literals(BATTLE_START_TURN_OCCURRENCE_KINDS),
});
const BattlePendingStartTurnOccurrenceSchema = Schema.Struct({
  occurrenceId: BattleStartTurnOccurrenceId,
  kind: Schema.Literals(BATTLE_START_TURN_OCCURRENCE_KINDS),
});
const BattlePendingTurnStartRequestMemberSchemas = [
  Schema.Struct({ kind: Schema.Literal("startTurnOccurrenceOrder") }),
  Schema.Struct({
    kind: Schema.Literal("startTurnOccurrence"),
    occurrence: BattlePendingStartTurnOccurrenceSchema,
  }),
] as const;
const BattlePendingTurnBoundaryRequestSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("outgoingEndTurn") }),
  ...BattlePendingTurnStartRequestMemberSchemas,
]);
export const BattlePendingProcedureSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("subjectResolution") }),
  Schema.Struct({
    kind: Schema.Literal("turnBoundary"),
    endingActorId: CombatantId,
    sourceTurn: BattleStartTurnSourceTurnSchema,
    request: BattlePendingTurnBoundaryRequestSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("turnStart"),
    sourceTurn: BattleStartTurnSourceTurnSchema,
    request: Schema.Union(BattlePendingTurnStartRequestMemberSchemas),
  }),
]).annotate({ identifier: "BattlePendingProcedure" }) satisfies Schema.Codec<
  BattlePendingProcedure,
  unknown
>;
const BattleAreaWindStrengthSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("strong") }),
  Schema.Struct({ kind: Schema.Literal("notStrong") }),
]);

const BattleBrutalStrikeForcefulBlowMovementFactSchema = Schema.Struct({
  kind: Schema.Literal("brutalStrikeForcefulBlowStraightTowardTarget"),
  targetId: CombatantId,
});

const BattleAreaDifficultTerrainAreaFields = {
  effectRef: BattleEffectExecutionRef,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  areaId: BattleAreaId,
} as const;
const BattleDirectionalPersistentAreaMovementFactSchema = Schema.Struct({
  kind: Schema.Literal("directionalPersistentAreaMovement"),
  effectRef: BattleEffectExecutionRef,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  areaId: BattleAreaId,
  directionId: BattleLineDirectionId,
});

const BattleMovementCostAreaSchema = Schema.Struct({
  areaId: BattleAreaId,
  feetPerFoot: PositiveIntegerSchema,
});

const BattleMovementFactRequestSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("creatureSpaceTraversal"),
    occupantIds: Schema.NonEmptyArray(CombatantId),
  }),
  Schema.Struct({
    kind: Schema.Literal("acrobaticMovement"),
    paths: Schema.NonEmptyArray(
      Schema.Literals(["alongVerticalSurface", "acrossLiquid"]),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("areaDifficultTerrain"),
    sources: Schema.NonEmptyArray(
      Schema.Struct({
        kind: Schema.Literals([
          "persistentAreaSaveCondition",
          "persistentAreaSaveConditionEscape",
          "persistentAreaSaveComposite",
          "persistentAreaSaveDamage",
          "areaMovementDistanceDamage",
        ]),
        ...BattleAreaDifficultTerrainAreaFields,
      }),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("directionalPersistentAreaMovement"),
    areas: Schema.NonEmptyArray(
      BattleDirectionalPersistentAreaMovementFactSchema,
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("movementCostArea"),
    areas: Schema.NonEmptyArray(BattleMovementCostAreaSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("controlledVerticalSuspensionMovement"),
    required: Schema.Literal(true),
    effectRef: BattleEffectExecutionRef,
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    maxAltitudeChangeFeet: MovementFeet,
    selfAltitude: Schema.optionalKey(
      Schema.Struct({
        remainingFeet: MovementFeet,
        altitudeFeet: MovementFeet,
      }),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("fixedCostMovementReplacement"),
    required: Schema.Literal(true),
    movementCostFeet: MovementFeet,
    maxDistanceFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("directedMove"),
    required: Schema.Literal(true),
    directionId: BattleLineDirectionId,
  }),
]);

const BattleMovementHoleCommonSchema = {
  ...BattleHoleBaseSchema,
  kind: Schema.Literal("movement"),
  label: Schema.String,
  actorId: CombatantId,
  movementBudgetFeet: MovementFeet,
  speedKinds: Schema.Array(
    Schema.Struct({
      kind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
      movementBudgetFeet: MovementFeet,
    }),
  ),
  frightenedSourceIds: Schema.optionalKey(Schema.NonEmptyArray(CombatantId)),
  opportunityAttackReactors: Schema.Array(
    Schema.Struct({
      reactorId: CombatantId,
      reachesFeet: Schema.NonEmptyArray(MovementFeet),
      factRequests: Schema.NonEmptyArray(
        Schema.Union([
          Schema.Struct({ field: Schema.Literal("cover") }),
          Schema.Struct({
            field: Schema.Literal("moverSightFacts"),
            required: Schema.optionalKey(Schema.Literal(true)),
          }),
        ]),
      ),
    }),
  ),
  factRequests: Schema.Array(BattleMovementFactRequestSchema),
  compelledRoute: Schema.optionalKey(
    Schema.Struct({
      sourceId: CombatantId,
      fact: Schema.Literals(["compelledApproach", "compelledFlee"]),
    }),
  ),
  acceptsNotTaken: Schema.optionalKey(Schema.Literal(true)),
} as const;

// Effect Schema infers branded ids as their encoded string representation;
// these local schemas brand objectId before runtime use.
const WildShapeArmorLoadoutObjectRefSchema = Schema.Struct({
  kind: Schema.Literal("armor"),
  objectId: BattleObjectId,
});
const WildShapeShieldLoadoutObjectRefSchema = Schema.Struct({
  kind: Schema.Literal("shield"),
  objectId: BattleObjectId,
});
const WildShapeMainWeaponLoadoutObjectRefSchema = Schema.Struct({
  kind: Schema.Literal("mainWeapon"),
  objectId: BattleObjectId,
});
const WildShapeOffHandWeaponLoadoutObjectRefSchema = Schema.Struct({
  kind: Schema.Literal("offHandWeapon"),
  objectId: BattleObjectId,
});

const WildShapeEquipmentObjectRefSchemaByKind = {
  armor: WildShapeArmorLoadoutObjectRefSchema,
  shield: WildShapeShieldLoadoutObjectRefSchema,
  mainWeapon: WildShapeMainWeaponLoadoutObjectRefSchema,
  offHandWeapon: WildShapeOffHandWeaponLoadoutObjectRefSchema,
  ownedItem: Schema.Struct({
    kind: Schema.Literal("ownedItem"),
    objectId: BattleObjectId,
  }),
  carriedWeapon: Schema.Struct({
    kind: Schema.Literal("carriedWeapon"),
    objectId: BattleObjectId,
  }),
} as const satisfies Record<
  WildShapeEquipmentObjectRef["kind"],
  Schema.Constraint
>;

const WildShapeEquipmentObjectRefSchema = Schema.Union([
  ...Object.values(WildShapeEquipmentObjectRefSchemaByKind),
]);

const WildShapeFallInActorSpaceWitnessSchema = Schema.Struct({
  kind: Schema.Literal("actorSpace"),
  positionId: BattleTablePositionId,
});

const WildShapeEquipmentDispositionChoiceSchema = Schema.Union([
  Schema.Struct({
    item: WildShapeEquipmentObjectRefSchema,
    disposition: Schema.Literal("falls"),
    fallInActorSpace: WildShapeFallInActorSpaceWitnessSchema,
  }),
  Schema.Struct({
    item: WildShapeEquipmentObjectRefSchema,
    disposition: Schema.Literal("merges"),
  }),
  Schema.Struct({
    item: WildShapeEquipmentObjectRefSchema,
    disposition: Schema.Literal("worn"),
    practicality: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("practicalToWear"),
      }),
      Schema.Struct({
        kind: Schema.Literal("notPracticalToWear"),
        fallback: Schema.Union([
          Schema.Struct({
            disposition: Schema.Literal("falls"),
            fallInActorSpace: WildShapeFallInActorSpaceWitnessSchema,
          }),
          Schema.Struct({
            disposition: Schema.Literal("merges"),
          }),
        ]),
      }),
    ]),
  }),
]);

const WildShapeFormLimbObjectHandlingWitnessSchema = Schema.Struct({
  kind: Schema.Literals(WILD_SHAPE_FORM_LIMB_OBJECT_HANDLING_WITNESSES),
});

const BattleMovableLightCastPlacementSchema = Schema.Struct({
  positionId: BattleTablePositionId,
  distanceFromCasterFeet: MovementFeet,
  nearestSiblingDistanceFeet: Schema.optionalKey(MovementFeet),
});
const BattleMovableLightRepositionPlacementSchema = Schema.Struct({
  positionId: BattleTablePositionId,
  distanceFromCasterFeet: MovementFeet,
  nearestSiblingDistanceFeet: Schema.optionalKey(MovementFeet),
  lightId: BattleMovableLightId,
  moveDistanceFeet: MovementFeet,
});
const BattleMovableLightPlacementValueSchema = Schema.Union([
  Schema.Struct({
    mode: Schema.Literal("cast"),
    form: Schema.Literal("separateLights"),
    lights: Schema.Array(BattleMovableLightCastPlacementSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("cast"),
    form: Schema.Literal("combinedMediumForm"),
    light: BattleMovableLightCastPlacementSchema,
  }),
  Schema.Struct({
    mode: Schema.Literal("reposition"),
    form: Schema.Literal("separateLights"),
    lights: Schema.Array(BattleMovableLightRepositionPlacementSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("reposition"),
    form: Schema.Literal("combinedMediumForm"),
    light: BattleMovableLightRepositionPlacementSchema,
  }),
]);

const BattleStagedConditionAutomaticSuccessFactSchema = Schema.Struct({
  kind: Schema.Literal(
    STAGED_SAVE_CONDITION_EXECUTION_FACTS.automaticSuccessPredicates[0].kind,
  ),
  targetId: CombatantId,
});
const BattleImmediateAreaPushDispositionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("pushed"),
    distanceFeet: MovementFeet,
    destinationId: BattleTablePositionId,
    provokesOpportunityAttacks: Schema.Literal(false),
  }),
  Schema.Struct({
    kind: Schema.Literal("blocked"),
    distanceFeet: MovementFeet,
    reason: Schema.Literals(["blocked", "noLegalDestination"]),
    provokesOpportunityAttacks: Schema.Literal(false),
  }),
]);
const BattleForcedMovementDispositionSchema = Schema.Union([
  ...BattleImmediateAreaPushDispositionSchema.members,
  Schema.Struct({
    kind: Schema.Literal("pulled"),
    distanceFeet: MovementFeet,
    destinationId: BattleTablePositionId,
    provokesOpportunityAttacks: Schema.Literal(false),
  }),
]);
const BattleDirectionalPersistentAreaPushDispositionSchema =
  BattleImmediateAreaPushDispositionSchema;

const BattleSpellAreaOriginAnchorSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("tableSelectedPoint"),
  }),
  Schema.Struct({
    kind: Schema.Literal("combatant"),
    combatantId: CombatantId,
  }),
]);

const BattleSpellAreaChoiceBaseSchema = {
  originAnchorId: CombatantId,
  affectedTargetIds: Schema.Array(CombatantId),
} as const;

const BattleObjectDamageDispositionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("hitPoints"),
    hitPoints: HpSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("hitPointsWithDamageThreshold"),
    hitPoints: HpSchema,
    damageThreshold: DamageAmount,
  }),
  Schema.Struct({
    kind: Schema.Literal("tableResolved"),
  }),
]);

export const BattleSpellAreaMembershipChoiceSchema = Schema.Struct({
  ...BattleSpellAreaChoiceBaseSchema,
  kind: Schema.optionalKey(Schema.Never),
  areaId: Schema.optionalKey(Schema.Never),
  stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
});
export const BattleSpellStagedConditionAreaMembershipChoiceSchema =
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.optionalKey(Schema.Never),
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.NonEmptyArray(
      BattleStagedConditionAutomaticSuccessFactSchema,
    ),
  });

export const BattleSpellAreaChoiceSchema = Schema.Union([
  BattleSpellAreaMembershipChoiceSchema,
  BattleSpellStagedConditionAreaMembershipChoiceSchema,
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.Literal("visiblePointSphereArea"),
    casterSightFacts: ObserverSightSpatialFactsSchema,
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.Literal("saveGatedTargetProjectionArea"),
    affectedObjectIds: Schema.Array(BattleObjectId),
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.Literal("saveGatedAreaControlArea"),
    cubeSideFeet: Schema.Literal(30),
    affectedCreatureWitnesses: Schema.Array(
      Schema.Struct({
        targetId: CombatantId,
        inCube: Schema.Literal(true),
        canSeePattern: Schema.Literal(true),
      }),
    ),
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.Literal("saveGatedTurnConstraintBundleArea"),
    cubeSideFeet: Schema.Literal(40),
    affectedCreatureWitnesses: Schema.Array(
      Schema.Struct({
        targetId: CombatantId,
        inCube: Schema.Literal(true),
        chosenByCaster: Schema.Literal(true),
      }),
    ),
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.Literal("persistentAreaSaveConditionArea"),
    areaId: BattleAreaId,
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.Literal("directionalPersistentAreaArea"),
    areaId: BattleAreaId,
    directionId: BattleLineDirectionId,
    creaturePushes: Schema.Array(
      Schema.Struct({
        targetId: CombatantId,
        disposition: BattleDirectionalPersistentAreaPushDispositionSchema,
      }),
    ),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    kind: Schema.Literal("pointOriginSphereSaveDamageArea"),
    originAnchor: BattleSpellAreaOriginAnchorSchema,
    affectedTargetIds: BattleSpellAreaChoiceBaseSchema.affectedTargetIds,
    objectIgnitionFacts: Schema.Array(
      Schema.Struct({
        objectId: BattleObjectId,
        disposition: Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("flammableUnattended"),
          }),
          Schema.Struct({
            kind: Schema.Literal("notFlammable"),
          }),
          Schema.Struct({
            kind: Schema.Literal("wornOrCarried"),
          }),
        ]),
      }),
    ),
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    kind: Schema.Literal("pointOriginSphereObjectDamageArea"),
    originAnchor: BattleSpellAreaOriginAnchorSchema,
    affectedTargetIds: BattleSpellAreaChoiceBaseSchema.affectedTargetIds,
    nonmagicalUnattendedObjectDamageFacts: Schema.Array(
      Schema.Struct({
        objectId: BattleObjectId,
        disposition: BattleObjectDamageDispositionSchema,
      }),
    ),
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleSpellAreaChoiceBaseSchema,
    kind: Schema.Literal("selfOriginCubePushArea"),
    creaturePushes: Schema.Array(
      Schema.Struct({
        targetId: CombatantId,
        disposition: BattleImmediateAreaPushDispositionSchema,
      }),
    ),
    unsecuredObjectPushes: Schema.Array(
      Schema.Struct({
        objectId: BattleObjectId,
        disposition: BattleImmediateAreaPushDispositionSchema,
      }),
    ),
    audibleBoom: BattleAudibleBoomSchema,
    areaId: Schema.optionalKey(Schema.Never),
    stagedConditionAutomaticSuccessFacts: Schema.optionalKey(Schema.Never),
  }),
]);

const BattleSpellAreaInputRequestSchema = Schema.Struct({
  kind: Schema.Union([
    Schema.Literals(["areaMembership", "stagedConditionAreaMembership"]),
    ...BattleSpellAreaChoiceSchema.members.flatMap((member) =>
      "literal" in member.fields.kind ? [member.fields.kind] : [],
    ),
  ]),
});

const BattleObjectIgnitionDispositionSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("flammableUnattended") }),
  Schema.Struct({ kind: Schema.Literal("notFlammable") }),
  Schema.Struct({ kind: Schema.Literal("wornOrCarried") }),
]);

const BattleObjectFlammabilitySchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("notFlammable") }),
  Schema.Struct({ kind: Schema.Literal("flammableUnattended") }),
  Schema.Struct({ kind: Schema.Literal("flammableWornOrCarried") }),
]);

const BattleAttackObjectTargetSpatialFactSchema = Schema.Struct({
  kind: Schema.Literal("attackObjectTarget"),
  actorId: CombatantId,
  objectId: BattleObjectId,
  range: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("meleeReach") }),
    Schema.Struct({
      kind: Schema.Literal("rangedRange"),
      band: Schema.Literals(BATTLE_ATTACK_RANGE_BANDS),
      enemyWithin5FeetCanSeeAttacker: Schema.Boolean,
    }),
  ]),
  attackerCanSeeObject: Schema.Boolean,
  cover: Schema.Literals(COVER_TYPES),
  projectileDeflectedBy: Schema.optionalKey(BattleEffectExecutionRef),
  armorClass: BattleArmorClassSchema,
  damageDisposition: BattleObjectDamageDispositionSchema,
  flammability: Schema.optionalKey(BattleObjectFlammabilitySchema),
});

export const BattleFallingCreatureMitigationTriggerFactSchema = Schema.Struct({
  kind: Schema.Literal("fallingCreatureMitigationTrigger"),
  reactorId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  witness: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("reactorFalls") }),
    Schema.Struct({
      kind: Schema.Literal("visibleCreatureFalls"),
      fallingCreatureId: CombatantId,
      distanceFeet: MovementFeet,
    }),
  ]),
});
const BattleRawFallDamageSchema = Schema.Struct({
  kind: Schema.Literal("rawFallDamage"),
  amount: DamageAmount,
});
const GrantedFlightEndFallWitnessSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("notAloft") }),
  Schema.Struct({
    kind: Schema.Literal("canStopFall"),
    reason: Schema.Literals(["hovering", "otherMeans"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("cannotStopFall"),
    reactionSpellTargetFacts: Schema.Array(
      BattleFallingCreatureMitigationTriggerFactSchema,
    ),
  }),
]);
const UnitFeatureSphereFactRequestFields = {
  kind: Schema.Literal("magicActionAreaSaveDamageHealingTargetsInSphere"),
  actorId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  originWithinRangeFeet: MovementFeet,
  radiusFeet: MovementFeet,
};
const UnitFeatureVisibleTargetFactRequestFields = {
  kind: Schema.Literal("unitFeatureVisibleTargetWithinRange"),
  actorId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  rangeFeet: MovementFeet,
};
const UnitFeatureTargetWithinRangeFactRequestFields = {
  ...UnitFeatureVisibleTargetFactRequestFields,
  kind: Schema.Literal("unitFeatureTargetWithinRange"),
};
const BattleTargetSightRequestSchema = Schema.Struct({
  kind: Schema.Literals(["actorSeesTarget", "targetSeesOrHearsActor"]),
  actorId: CombatantId,
  sightFactsRequiredFor: Schema.Array(CombatantId),
});
const VisibleSecondaryDamageTargetRequest = Schema.Struct({
  kind: Schema.Literal("visibleSecondaryDamageTarget"),
  sourceProcedureRef: BattleProcedureExecutionRef,
  observerId: CombatantId,
  originalTargetId: CombatantId,
  rangeFromOriginalTargetFeet: MovementFeet,
});
const UnitFeatureAreaInputRequestSchema = Schema.Struct({
  kind: Schema.Literal("areaMembership"),
  originAnchorId: CombatantId,
  shapeChoices:
    AttackActionAreaSaveDamageReplacementProcedureExecutionSchema.fields.breath
      .fields.area.fields.shapeChoice,
});
const UnitFeatureLineToTargetAreaInputRequestSchema = Schema.Struct({
  kind: Schema.Literal("areaMembership"),
  originAnchorId: CombatantId,
  lineToTarget: Schema.Struct({
    targetRangeFeet: MovementFeet,
    widthFeet: MovementFeet,
  }),
});
const UnitFeaturePointOriginSphereAreaInputRequestSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginSphereSaveDamageArea"),
  rangeFeet: MovementFeet,
  radiusFeet: MovementFeet,
});
const ThrownWeaponLandingFactSchema = Schema.Struct({
  kind: Schema.Literal("thrownWeaponLanding"),
  attackerId: CombatantId,
  procedureRef: BattleAttackProcedureExecutionRef,
  positionId: BattleTablePositionId,
});

/** The table's report of the magic-suppressing areas a teleport leaves or enters. */
const BattleMagicSuppressionTransitWitnessesSchema = Schema.Array(
  Schema.Struct({
    kind: Schema.Literal("magicSuppressionTransit"),
    areaId: BattleAreaId,
    sourceCombatantId: CombatantId,
    originInsideAura: Schema.Boolean,
    destinationInsideAura: Schema.Boolean,
  }),
);

/** The table's report that a damage source is within a damage-taken Reaction's range. */
const BattleDamageSourceWithinReactionRangeFactSchema = Schema.Struct({
  kind: Schema.Literal("damageSourceWithinReactionRange"),
  reactorId: CombatantId,
  damageSourceId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  rangeFeet: MovementFeet,
  reactorCanSeeSource: Schema.Boolean,
});

/** The table's report that a reactor is within its Reaction's range of a roller. */
const BattleReactionReductionRangeFactSchema = Schema.Struct({
  kind: Schema.Literal("reactionRollOrDamageReductionTargetWithinRange"),
  reactorId: CombatantId,
  targetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  rangeFeet: MovementFeet,
});

const MOUNT_REACH_FACT_FIELDS = {
  kind: Schema.Literal("mountWithin5Feet"),
  actorId: CombatantId,
  targetId: CombatantId,
  chosenBySummonerId: Schema.optionalKey(CombatantId),
};
const NoSpellLeapTargetFactFields = {
  kind: Schema.Literal("noSpellLeapTargetWithinRange"),
  casterId: CombatantId,
  previousTargetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  rangeFeet: MovementFeet,
};
const PhantasmReachRequestFields = {
  kind: Schema.Literal("phantasmReach"),
  casterId: CombatantId,
  targetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
};
const IllusoryImageMoveRequestFields = {
  kind: Schema.Literal("illusoryImageMove"),
  casterId: CombatantId,
  areaId: BattleAreaId,
  sourceProcedureRef: BattleProcedureExecutionRef,
};
const GrappleRangeAfterPushRequestSchema = Schema.Struct({
  kind: Schema.Literal("grappleRangeAfterPush"),
  grapplerId: CombatantId,
  targetId: CombatantId,
  rangeFeet: MovementFeet,
});
const BattleTargetSpatialFactSchema = Schema.Union([
  BattleAttackObjectTargetSpatialFactSchema,
  BattleDamageSourceWithinReactionRangeFactSchema,
  Schema.Struct({
    kind: Schema.Literal("cleaveSecondTargetWithin5FeetOfFirstTarget"),
    attackerId: CombatantId,
    firstTargetId: CombatantId,
    secondTargetId: CombatantId,
  }),
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("attackTargetDistance"),
      actorId: CombatantId,
      targetId: CombatantId,
      procedureRef: BattleAttackProcedureExecutionRef,
      attackAbility: BattleAttackExecutionAbilitySchema,
      attackDamageType: DamageTypeSchema,
      weaponDelivery: Schema.optionalKey(WeaponAttackDeliverySchema),
      ammunitionMagicBonus: Schema.optionalKey(WeaponMagicBonusSchema),
      attackName: Schema.optionalKey(Schema.Never),
      statBlockDamageSelection: Schema.optionalKey(Schema.Never),
      distanceFeet: MovementFeet,
      cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
      attackerCover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
      targetSightFacts: Schema.optionalKey(ObserverSightLineFactsSchema),
      projectileDeflectedBy: Schema.optionalKey(BattleEffectExecutionRef),
    }),
    Schema.Struct({
      kind: Schema.Literal("attackTargetDistance"),
      actorId: CombatantId,
      targetId: CombatantId,
      procedureRef: BattleStatBlockProcedureExecutionRef,
      attackAbility: Schema.optionalKey(Schema.Never),
      attackDamageType: Schema.optionalKey(DamageTypeSchema),
      attackName: Schema.optionalKey(Schema.Never),
      statBlockDamageSelection: StatBlockAttackDamageSelection,
      statBlockAttackType: Schema.optionalKey(StatBlockChosenAttackTypeSchema),
      distanceFeet: MovementFeet,
      cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
      attackerCover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
      targetSightFacts: Schema.optionalKey(ObserverSightLineFactsSchema),
      projectileDeflectedBy: Schema.optionalKey(BattleEffectExecutionRef),
    }),
  ]),
  Schema.Struct({
    kind: Schema.Literal("attackAttackerCannotSeeTarget"),
    attackerId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("attackTargetCannotSeeAttacker"),
    attackerId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellTarget"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    distanceFeet: Schema.optionalKey(MovementFeet),
    cover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
    attackerCover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
    targetSightFacts: Schema.optionalKey(ObserverSightLineFactsSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("rangedAttackEnemyProximity"),
    attackerId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    enemies: Schema.Array(
      Schema.Struct({
        enemyId: CombatantId,
        distanceFeet: MovementFeet,
        enemyCanSeeAttacker: Schema.Boolean,
      }),
    ),
  }),
  ThrownWeaponLandingFactSchema,
  Schema.Struct({
    ...UnitFeatureVisibleTargetFactRequestFields,
    targetId: CombatantId,
    sightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
  }),
  Schema.Struct({
    ...UnitFeatureTargetWithinRangeFactRequestFields,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("visibleSecondaryDamageTarget"),
    observerId: CombatantId,
    originalTargetId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    distanceFromOriginalTargetFeet: MovementFeet,
    sightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("spawnedCompanionTouchSpellTarget"),
    ownerId: CombatantId,
    familiarId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
  }),
  Schema.Struct({
    kind: Schema.Literal("spellTargetKnownWilling"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellTargetHearsAndUnderstandsCaster"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellTargetSpiritDecision"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    decision: Schema.Literals(BATTLE_SPIRIT_DECISIONS),
  }),
  Schema.Struct({
    kind: Schema.Literal("heightenedStepOfTheWindCarryEligible"),
    carrierId: CombatantId,
    carriedCreatureId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("spatialMeleeSpellAttackProxyTargetWithinReach"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    forcePositionId: BattleTablePositionId,
    reachFeet: MovementFeet,
    cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
  }),
  Schema.Struct({
    kind: Schema.Literal("linkedEffectPairedWornComponents"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
  }),
  Schema.Struct({
    kind: Schema.Literal("ongoingFeatureSizeChangeSpace"),
    actorId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    size: Schema.Literals(SIZES),
    bigEnough: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("meleeAttackerDistance"),
    attackerId: CombatantId,
    targetId: CombatantId,
    distanceFeet: MovementFeet,
  }),
  Schema.Struct({
    ...PhantasmReachRequestFields,
    dangerous: Schema.Boolean,
    distanceFeet: MovementFeet,
  }),
  Schema.Struct({
    ...IllusoryImageMoveRequestFields,
    imageDistanceFeet: MovementFeet,
    newSpotDistanceFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("linkedEffectCreaturesDistance"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    distanceFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellObjectTarget"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    distanceFeet: MovementFeet,
    cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
    armorClass: BattleArmorClassSchema,
    damageDisposition: BattleObjectDamageDispositionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellObjectIgnition"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    disposition: BattleObjectIgnitionDispositionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellObjectTargetSight"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    attackerCanSeeObject: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellObjectLightTarget"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    size: Schema.Literals([
      "tiny",
      "small",
      "medium",
      "large",
      "huge",
      "gargantuan",
    ]),
    wornOrCarried: Schema.Union([
      Schema.Struct({ kind: Schema.Literal("nobody") }),
      Schema.Struct({ kind: Schema.Literal("caster") }),
      Schema.Struct({
        kind: Schema.Literal("someoneElse"),
        relation: Schema.Literals(["worn", "carried"]),
      }),
    ]),
  }),
  Schema.Struct({
    kind: Schema.Literal("spellDistantObjectLightTarget"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    size: Schema.Literals([
      "tiny",
      "small",
      "medium",
      "large",
      "huge",
      "gargantuan",
    ]),
    wornOrCarried: Schema.Union([
      Schema.Struct({ kind: Schema.Literal("nobody") }),
      Schema.Struct({ kind: Schema.Literal("caster") }),
      Schema.Struct({
        kind: Schema.Literal("someoneElse"),
        relation: Schema.Literals(["worn", "carried"]),
      }),
    ]),
  }),
  Schema.Struct({
    kind: Schema.Literal("spellTouchedObjectTarget"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellDistantTouchedObjectTarget"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellManufacturedMetalObjectTarget"),
    casterId: CombatantId,
    objectId: BattleObjectId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    casterCanSeeObject: Schema.Literal(true),
  }),
  Schema.Struct({
    kind: Schema.Literal("spellObjectPhysicalContact"),
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    objectId: BattleObjectId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellObjectWithinSpellRange"),
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    objectId: BattleObjectId,
    rangeFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellObjectHoldingOrWearing"),
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    objectId: BattleObjectId,
    targetId: CombatantId,
    relation: Schema.Literals(["holding", "wearing"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("spellLeapTargetWithinRange"),
    previousTargetId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
  }),
  Schema.Struct(NoSpellLeapTargetFactFields),
  Schema.Struct({
    kind: Schema.Literal("spellTargetsInPointOriginSphere"),
    casterId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    areaId: BattleAreaId,
    radiusFeet: MovementFeet,
    targetIds: Schema.Array(CombatantId),
  }),
  Schema.Struct({
    kind: Schema.Literal("helpAttackTargetWithin5Feet"),
    helperId: CombatantId,
    targetEnemyId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("meleeRedirectTargetWithin5Feet"),
    sourceId: CombatantId,
    targetId: CombatantId,
    sightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("rangedRedirectTargetWithin60FeetWithoutTotalCover"),
    sourceId: CombatantId,
    targetId: CombatantId,
    sightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("bardicInspirationTargetWithinRange"),
    bardId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    sightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("bardicInspirationTargetCanHear"),
    bardId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
  }),
  BattleReactionReductionRangeFactSchema,
  Schema.Struct({
    kind: Schema.Literal("magicActionHealingPoolTargetWithinRange"),
    actorId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
  }),
  Schema.Struct({
    ...UnitFeatureSphereFactRequestFields,
    targetIds: Schema.Array(CombatantId).check(Schema.isMinLength(1)),
  }),
  Schema.Struct({
    kind: Schema.Literal("fallingCreatureTargetWithinRange"),
    casterId: CombatantId,
    targetId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("controlledVerticalSuspensionTargetWithinRange"),
    effectRef: BattleEffectExecutionRef,
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    targetId: CombatantId,
    rangeFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellCasterWithinReactionRange"),
    reactorId: CombatantId,
    casterId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    reactorCanSeeCaster: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("grappleTargetWithinReach"),
    grapplerId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("shoveTargetWithinReach"),
    shoverId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellRestraintEscapeActorWithinTargetReach"),
    actorId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("monsterDetacherWithin5Feet"),
    actorId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    ...MOUNT_REACH_FACT_FIELDS,
  }),
  Schema.Struct({
    kind: Schema.Literal("woundStancherWithin5Feet"),
    actorId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("stagedConditionShakeAwakeActorWithin5Feet"),
    actorId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("areaControlShakeAwakePhysicalReachability"),
    actorId: CombatantId,
    targetId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("attackerAllyWithin5FeetOfTarget"),
    attackerId: CombatantId,
    targetId: CombatantId,
    allyId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("attackerMovedStraightTowardTarget"),
    attackerId: CombatantId,
    targetId: CombatantId,
    movedFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("attackForcedMovement"),
    attackerId: CombatantId,
    targetId: CombatantId,
    disposition: BattleForcedMovementDispositionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("hordeBreakerSecondTargetEligible"),
    attackerId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    originalTargetId: CombatantId,
    secondTargetId: CombatantId,
  }),
  Schema.Struct({
    ...GrappleRangeAfterPushRequestSchema.fields,
    withinRange: Schema.Boolean,
  }),
]);
const BattleTargetSpatialFactsSchema = Schema.Array(
  BattleTargetSpatialFactSchema,
);
const BattleDamageRelationshipQuestionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("targetDamagedByCasterOrAlly"),
    questionId: BattleDamageRelationshipQuestionIdSchema,
    targetId: CombatantId,
    effectSourceId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("enemyZeroHitPointTemporaryHitPoints"),
    questionId: BattleDamageRelationshipQuestionIdSchema,
    beneficiaryId: CombatantId,
    targetId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    targetWithinFeetOfBeneficiary: Schema.optionalKey(MovementFeet),
  }),
]);
const BattleDamageRelationshipDecisionsSchema = Schema.NonEmptyArray(
  Schema.Struct({
    questionId: BattleDamageRelationshipQuestionIdSchema,
    answer: Schema.Boolean,
  }),
);
const BattleAttackRollRelationshipFactSchema = Schema.Struct({
  kind: Schema.Literal("attackRollTargetIsEnemy"),
  attackerId: CombatantId,
  targetId: CombatantId,
  targetIsEnemy: Schema.Boolean,
});
const BattleSavingThrowRelationshipFactSchema = Schema.Struct({
  kind: Schema.Literal("savingThrowTargetIsEnemy"),
  actorId: CombatantId,
  targetId: CombatantId,
  targetIsEnemy: Schema.Boolean,
});
const BattleSpellTargetListRelationshipFactSchema = Schema.Struct({
  kind: Schema.Literal("spellTargetIsHostileToCaster"),
  casterId: CombatantId,
  targetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  targetIsHostileToCaster: Schema.Boolean,
});
const BattleTargetChoiceRelationshipFactSchema = Schema.Union([
  BattleAttackRollRelationshipFactSchema,
  BattleSavingThrowRelationshipFactSchema,
]);
const BattleAttackRollRelationshipFactsSchema = Schema.NonEmptyArray(
  BattleAttackRollRelationshipFactSchema,
);
const BattleSavingThrowRelationshipFactsSchema = Schema.NonEmptyArray(
  BattleSavingThrowRelationshipFactSchema,
);
const BattleTargetChoiceRelationshipFactsSchema = Schema.NonEmptyArray(
  BattleTargetChoiceRelationshipFactSchema,
);
const BattleSpellTargetListRelationshipFactsSchema = Schema.NonEmptyArray(
  BattleSpellTargetListRelationshipFactSchema,
);
const BattleTargetChoiceRelationshipFactRequestSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("attackRollTargetIsEnemy"),
    attackerId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("savingThrowTargetIsEnemy"),
    actorId: CombatantId,
  }),
]);
const BattleAttackRollRelationshipFactRequestSchema = Schema.Struct({
  kind: Schema.Literal("attackRollTargetIsEnemy"),
  attackerId: CombatantId,
  targetId: CombatantId,
});
const BattleSpellTargetListRelationshipFactRequestSchema = Schema.Struct({
  kind: Schema.Literal("spellTargetIsHostileToCaster"),
  casterId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
});
const BattleSavingThrowRelationshipFactRequestSchema = Schema.Struct({
  kind: Schema.Literal("savingThrowTargetIsEnemy"),
  actorId: CombatantId,
});

const BattleObjectDamageOutcomeFieldsSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("hitPoints"),
    objectId: BattleObjectId,
    components: Schema.NonEmptyArray(
      Schema.Struct({
        damageType: DamageTypeSchema,
        rolledDamage: DamageAmount,
      }),
    ),
    rolledDamage: DamageAmount,
    damageAfterImmunities: DamageAmount,
    damageThreshold: Schema.NullOr(DamageAmount),
    effectiveDamage: DamageAmount,
    priorHitPoints: HpSchema,
    nextHitPoints: HpSchema,
    destroyed: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("tableResolved"),
    objectId: BattleObjectId,
    components: Schema.NonEmptyArray(
      Schema.Struct({
        damageType: DamageTypeSchema,
        rolledDamage: DamageAmount,
      }),
    ),
    rolledDamage: DamageAmount,
  }),
]);

export const BattleObjectDamageOutcomeSchema =
  BattleObjectDamageOutcomeFieldsSchema.pipe(
    Schema.check(
      Schema.makeFilter(battleObjectDamageOutcomeIsConsistent, {
        message:
          "Object damage components, totals, Hit Point transition, and destruction state must agree.",
      }),
    ),
  );

function battleObjectDamageOutcomeIsConsistent(
  outcome: typeof BattleObjectDamageOutcomeFieldsSchema.Type,
): boolean {
  const rolledDamage = outcome.components.reduce(
    (total, component) => total + Number(component.rolledDamage),
    0,
  );
  if (Number(outcome.rolledDamage) !== rolledDamage) return false;
  if (outcome.kind === "tableResolved") return true;
  const damageAfterImmunities = outcome.components.reduce(
    (total, component) =>
      component.damageType === "poison" || component.damageType === "psychic"
        ? total
        : total + Number(component.rolledDamage),
    0,
  );
  const effectiveDamage = Number(outcome.effectiveDamage);
  const thresholdBlocksDamage =
    outcome.damageThreshold !== null &&
    damageAfterImmunities < Number(outcome.damageThreshold);
  const expectedEffectiveDamage = thresholdBlocksDamage
    ? 0
    : damageAfterImmunities;
  const nextHitPoints = Math.max(
    0,
    Number(outcome.priorHitPoints) - effectiveDamage,
  );
  return (
    Number(outcome.damageAfterImmunities) === damageAfterImmunities &&
    effectiveDamage === expectedEffectiveDamage &&
    Number(outcome.nextHitPoints) === nextHitPoints &&
    outcome.destroyed === (nextHitPoints === 0)
  );
}

export const BattleObjectIgnitionOutcomeSchema = Schema.Struct({
  kind: Schema.Literal("startsBurning"),
  objectId: BattleObjectId,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
});

export const BattleDroppedObjectOutcomeSchema = Schema.Struct({
  kind: Schema.Literal("objectDropped"),
  actorId: CombatantId,
  objectId: BattleObjectId,
  source: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("spell"),
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
    }),
    Schema.Struct({
      kind: Schema.Literal("companionDisappearance"),
      ownerId: CombatantId,
      companionId: CombatantId,
    }),
    Schema.Struct({
      kind: Schema.Literal("druidWildShape"),
      procedureRef: BattleProcedureExecutionRef,
      formExecutionRef: BattleStatBlockExecutionScopeRef,
    }),
    Schema.Struct({ kind: Schema.Literal("attackWeaponChange") }),
    Schema.Struct({
      kind: Schema.Literal("thrownWeaponAttack"),
      procedureRef: BattleAttackProcedureExecutionRef,
    }),
  ]),
});

export const BattleShovePushOutcomeSchema = Schema.Struct({
  targetId: CombatantId,
  disposition: BattleForcedMovementDispositionSchema,
});

export const BattleDivineSenseOutcomeSchema = Schema.Struct({
  radiusFeet: MovementFeet,
  creatures: Schema.Array(
    Schema.Struct({
      combatantId: CombatantId,
      creatureType: Schema.Literals(CREATURE_TYPES),
    }),
  ),
});

const BattleSavingThrowRollModeProjectionSchema = Schema.Struct({
  targetId: CombatantId,
  rollMode: Schema.Literals(ATTACK_ROLL_MODES),
});

// One that outlives its source, such as a Potion of Heroism's, names no source.
const BattleD20RollModifierLastingEffectTermFields = {
  source: Schema.Literal("rollModifierEffect"),
  effectRef: BattleEffectExecutionRef,
  delta: BattleD20RollModifierDeltaSchema,
};
const BattleD20RollModifierEffectTermFields = {
  source: Schema.Literal("rollModifierEffect"),
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  delta: BattleD20RollModifierDeltaSchema,
};
const BattleD20RollModifierExhaustionTermFields = {
  source: Schema.Literal("exhaustion"),
  delta: Schema.Struct({
    kind: Schema.Literal("fixedNumber"),
    sign: Schema.Literal("-"),
    amount: Schema.Literals(EXHAUSTION_D20_TEST_PENALTIES),
  }),
};
const BattleD20RollModifierEmanationAuraTermFields = {
  source: Schema.Literal("emanationAura"),
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  delta: Schema.Struct({
    kind: Schema.Literal("fixedNumber"),
    sign: Schema.Literal("+"),
    amount: Schema.Number.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
    ),
  }),
};
const BattleD20RollModifierWornItemTermFields = {
  source: Schema.Literal("wornItem"),
  sourceUnitId: UnitId,
  delta: Schema.Struct({
    kind: Schema.Literal("fixedNumber"),
    sign: Schema.Literal("+"),
    amount: Schema.Literals(WORN_ITEM_BONUSES),
  }),
};
const BattleD20RollModifierTermSchema = Schema.Union([
  Schema.Struct(BattleD20RollModifierEffectTermFields),
  Schema.Struct(BattleD20RollModifierLastingEffectTermFields),
  Schema.Struct(BattleD20RollModifierExhaustionTermFields),
  Schema.Struct(BattleD20RollModifierEmanationAuraTermFields),
  Schema.Struct(BattleD20RollModifierWornItemTermFields),
]);
const BattleD20RollModifierTermsField = {
  d20RollModifiers: Schema.optionalKey(
    Schema.NonEmptyArray(BattleD20RollModifierTermSchema),
  ),
};

const BattleAbilityCheckAbilitySubstitutionsField = {
  abilitySubstitutions: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        ability: AbilitySchema,
        rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
        sourceProcedureRef: BattleProcedureExecutionRef,
      }),
    ),
  ),
};

const BattleSavingThrowBonusProjectionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("rollModifier"),
    targetId: CombatantId,
    ...BattleD20RollModifierEffectTermFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("rollModifier"),
    targetId: CombatantId,
    ...BattleD20RollModifierLastingEffectTermFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("rollModifier"),
    targetId: CombatantId,
    ...BattleD20RollModifierExhaustionTermFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("rollModifier"),
    targetId: CombatantId,
    ...BattleD20RollModifierEmanationAuraTermFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("rollModifier"),
    targetId: CombatantId,
    ...BattleD20RollModifierWornItemTermFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("effect"),
    targetId: CombatantId,
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    bonus: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("cover"),
    targetId: CombatantId,
    cover: Schema.Literal("half"),
    bonus: Schema.Literal(COVER_BONUS_BY_DEGREE.half),
  }),
  Schema.Struct({
    kind: Schema.Literal("cover"),
    targetId: CombatantId,
    cover: Schema.Literal("threeQuarters"),
    bonus: Schema.Literal(COVER_BONUS_BY_DEGREE.threeQuarters),
  }),
]);

const BattleSavingThrowAutomaticFailureProjectionSchema = Schema.Union([
  Schema.Struct({
    targetId: CombatantId,
    conditions: Schema.NonEmptyArray(
      Schema.Literals(STRENGTH_AND_DEXTERITY_SAVE_FAILING_CONDITIONS),
    ),
  }),
  Schema.Struct({
    targetId: CombatantId,
    creatureType: Schema.Literals(CREATURE_TYPES),
  }),
]);

function battleSavingThrowChoiceSchema<const SaveAbility extends "str" | "dex">(
  ability: SaveAbility,
) {
  return Schema.Struct({
    ability: Schema.Literal(ability),
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
  });
}

const BattleStrengthOrDexteritySavingThrowChoicesSchema = Schema.Tuple([
  battleSavingThrowChoiceSchema("str"),
  battleSavingThrowChoiceSchema("dex"),
]);

const BattleDamageOccurrenceSourceSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("untrackedDamage") }),
  Schema.Struct({
    kind: Schema.Literal("spellTurnEndDamage"),
    effectRef: BattleEffectExecutionRef,
  }),
]);

const BattleLightEmitterAttachmentSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("combatant"),
    combatantId: CombatantId,
  }),
  Schema.Struct({
    kind: Schema.Literal("object"),
    objectId: BattleObjectId,
  }),
  Schema.Struct({
    kind: Schema.Literal("movableLight"),
    lightId: BattleMovableLightId,
    positionId: BattleTablePositionId,
    form: Schema.Literals(["separateLights", "combinedMediumForm"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("area"),
    areaId: BattleAreaId,
  }),
]);

const BattleOngoingSpellIlluminationEmitterRefSchema = Schema.Struct({
  kind: Schema.Literal("spellLightEmitter"),
  effectRef: BattleEffectExecutionRef,
});
const BattleMagicSuppressionActiveEffectKinds = [
  "spellObjectContactDamage",
  "spatialMeleeSpellAttackProxy",
  "spellDamageZeroHitPointProtection",
] as const;
const BattleOngoingSpellActiveEffectRefFields = {
  kind: Schema.Literal("spellActiveEffect"),
  effectRef: BattleEffectExecutionRef,
};
const BattleMagicSuppressionOngoingSpellEffectRefSchema = Schema.Union([
  BattleOngoingSpellIlluminationEmitterRefSchema,
  Schema.Struct({
    ...BattleOngoingSpellActiveEffectRefFields,
    activeEffectKind: Schema.Literals(BattleMagicSuppressionActiveEffectKinds),
  }),
]);
/** The effects that Dispel Magic ends by targeting the creature they are on. */
const EffectKindsDispelledFromTheirTarget = [
  ...DISPELLED_EFFECT_KINDS_ON_THEIR_TARGET,
  "spellEndTargetState",
  "condition",
] as const;
const BattleOngoingSpellActiveEffectRefSchema = Schema.Struct({
  ...BattleOngoingSpellActiveEffectRefFields,
  activeEffectKind: Schema.Literals([
    ...BattleMagicSuppressionActiveEffectKinds,
    ...EffectKindsDispelledFromTheirTarget,
    "creatureTypeWardedArea",
    "soundlessArea",
    "illusoryImage",
  ]),
});
const BattleOngoingSpellOccurrenceRefSchema = Schema.Union([
  BattleOngoingSpellIlluminationEmitterRefSchema,
  BattleOngoingSpellActiveEffectRefSchema,
]);
const BattleOngoingSpellEffectRefSchema = Schema.Union([
  BattleOngoingSpellIlluminationEmitterRefSchema,
  BattleOngoingSpellActiveEffectRefSchema,
  Schema.Struct({
    kind: Schema.Literal("magicSuppressionEmanation"),
    effectRef: BattleEffectExecutionRef,
    areaId: BattleAreaId,
    sourceCombatantId: CombatantId,
  }),
]);

const BattleOngoingSpellCombatantTargetSchema = Schema.Struct({
  kind: Schema.Literal("combatant"),
  combatantId: CombatantId,
});
const BattleOngoingSpellObjectTargetSchema = Schema.Struct({
  kind: Schema.Literal("object"),
  objectId: BattleObjectId,
});
const BattleOngoingSpellMagicalEffectTargetSchema = Schema.Struct({
  kind: Schema.Literal("magicalEffect"),
  effect: BattleOngoingSpellEffectRefSchema,
});
const BattleOngoingSpellTargetSchema = Schema.Union([
  BattleOngoingSpellCombatantTargetSchema,
  BattleOngoingSpellObjectTargetSchema,
  BattleOngoingSpellMagicalEffectTargetSchema,
]);

const BattleOngoingSpellTargetWithinRangeFactSchema = Schema.Struct({
  kind: Schema.Literal("ongoingSpellTargetWithinRange"),
  casterId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  target: BattleOngoingSpellTargetSchema,
  rangeFeet: MovementFeet,
});

const BattleExecutionSourceSchema = {
  sourceProcedureRef: BattleProcedureExecutionRef,
  sourceCombatantId: CombatantId,
} as const;

const BattleProcedureSourceSchema = {
  targetId: CombatantId,
  ...BattleExecutionSourceSchema,
} as const;

const SpellTurnDamageSchema = Schema.Struct({
  expr: DiceExprSchema,
  damageType: DamageTypeSchema,
});

const BattleSpellTurnStartDamageSourceSchema = Schema.Union([
  Schema.Struct({
    ...BattleProcedureSourceSchema,
    effectRef: BattleEffectExecutionRef,
    trigger: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("condition"),
        conditions: Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
      }),
      Schema.Struct({
        kind: Schema.Literal("saveToEnd"),
        ability: AbilitySchema,
        dc: DcSourceSchema,
      }),
      Schema.Struct({ kind: Schema.Literal("attachedMonster") }),
      Schema.Struct({ kind: Schema.Literal("smotheringGrapple") }),
    ]),
    damage: SpellTurnDamageSchema,
  }),
  // The Burning hazard outlives whoever started it, so it names no source.
  Schema.Struct({
    targetId: CombatantId,
    effectRef: BattleEffectExecutionRef,
    trigger: Schema.Struct({ kind: Schema.Literal("burning") }),
    damage: SpellTurnDamageSchema,
  }),
]);

/** The effect each start-of-turn damage roll comes from, by what sets it off. */
const SPELL_TURN_START_DAMAGE_EFFECT_KINDS = {
  condition: "condition",
  saveToEnd: "spellTurnStartDamageAndSave",
  burning: "burning",
  attachedMonster: "attachedMonster",
  smotheringGrapple: "smotheringGrapple",
} as const satisfies Record<
  BattleSpellTurnStartDamageRollHole["spellTurnStartDamage"]["trigger"]["kind"],
  BattleActiveEffect["kind"]
>;

const BattleSpellTurnEndDamageSourceSchema = Schema.Struct({
  ...BattleProcedureSourceSchema,
  effectRef: BattleEffectExecutionRef,
  damage: SpellTurnDamageSchema,
});

const SpellConditionRepeatSaveSchema = Schema.Struct({
  ability: AbilitySchema,
  dc: DcSourceSchema,
});

const ConditionEndTurnSaveFieldsSchema = {
  conditions: Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
  save: SpellConditionRepeatSaveSchema,
  onlyWithoutLineOfSightToSource: Schema.optionalKey(Schema.Literal(true)),
} as const;

/** An effect that outlives its source names itself instead. */
const ConditionEndTurnSaveSchema = Schema.Union([
  Schema.Struct({
    ...BattleProcedureSourceSchema,
    ...ConditionEndTurnSaveFieldsSchema,
  }),
  Schema.Struct({
    targetId: CombatantId,
    effectRef: BattleEffectExecutionRef,
    ...ConditionEndTurnSaveFieldsSchema,
  }),
]);

const EmptySpellAreaChoicesSchema = Schema.Tuple([]);

type FieldOfEach<Hole> = Hole extends unknown ? keyof Hole & string : never;

/**
 * The optional fields of a hole or fill kind that its schema doesn't know. MCP
 * can't carry a hole or fill with one of them.
 * Only top level fields: a forgotten optional field of a nested object passes.
 */
type FieldWithoutSchema<All extends { readonly kind: string }, Known> = {
  [Kind in All["kind"]]: `${Kind}.${Exclude<
    FieldOfEach<Extract<All, { readonly kind: Kind }>>,
    FieldOfEach<Extract<Known, { readonly kind: Kind }>>
  >}`;
}[All["kind"]];

function exhaustiveBattleHoleSchema<S extends Schema.Schema<BattleHole>>(
  schema: S,
  allBattleHolesAreRepresented: (hole: BattleHole) => S["Type"],
  // Holy Aura still asks with these.
  otherFieldsAreRepresented: (
    field: FieldWithoutSchema<BattleHole, S["Type"]>,
  ) => "savingThrowOutcome.auraRef" | "savingThrowOutcome.auraOriginId",
): S {
  void allBattleHolesAreRepresented;
  void otherFieldsAreRepresented;
  return schema;
}

/**
 * The encoded fill has no brands. The schema alone holds the faces of a d20 to
 * 1 through 20, the type takes any die result.
 */
function exhaustiveBattleFillSchema<
  S extends Schema.Codec<BattleFill, SnapshotEncoded<BattleFill>>,
>(
  schema: S,
  allBattleFillsAreRepresented: (
    fill: SnapshotEncoded<BattleFill>,
  ) => S["Encoded"],
  allFieldsAreRepresented: (
    field: FieldWithoutSchema<BattleFill, S["Type"]>,
  ) => never,
): S {
  void allBattleFillsAreRepresented;
  void allFieldsAreRepresented;
  return schema;
}

type BattleHoleFieldSchemas = Schema.Struct.Fields & {
  readonly label?: never;
};

function pairedBattleHoleNestedMember<
  const Fields extends Schema.Struct.Fields,
>(fields: Fields) {
  return {
    labeled: Schema.Struct({ ...fields, label: Schema.String }),
    mechanical: Schema.Struct(fields),
  };
}

function pairedBattleHoleNestedMemberVariants<
  const LabeledFields extends Schema.Struct.Fields,
  const MechanicalFields extends Schema.Struct.Fields,
>(labeledFields: LabeledFields, mechanicalFields: MechanicalFields) {
  return {
    labeled: Schema.Struct(labeledFields),
    mechanical: Schema.Struct(mechanicalFields),
  };
}

function pairedBattleHoleNestedArrayField<
  const Fields extends Schema.Struct.Fields,
>(fields: Fields) {
  const member = pairedBattleHoleNestedMember(fields);
  return {
    labeled: Schema.optionalKey(Schema.Array(member.labeled)),
    mechanical: Schema.optionalKey(Schema.Array(member.mechanical)),
  };
}

function mergeBattleHoleFieldPairs<
  const LeftLabeledFields extends Schema.Struct.Fields,
  const LeftMechanicalFields extends Schema.Struct.Fields,
  const RightLabeledFields extends Schema.Struct.Fields,
  const RightMechanicalFields extends Schema.Struct.Fields,
>(
  left: {
    readonly labeled: LeftLabeledFields;
    readonly mechanical: LeftMechanicalFields;
  },
  right: {
    readonly labeled: RightLabeledFields;
    readonly mechanical: RightMechanicalFields;
  },
): {
  readonly labeled: LeftLabeledFields & RightLabeledFields;
  readonly mechanical: LeftMechanicalFields & RightMechanicalFields;
} {
  return {
    labeled: { ...left.labeled, ...right.labeled },
    mechanical: { ...left.mechanical, ...right.mechanical },
  };
}

function pairedBattleHoleMember<const Fields extends BattleHoleFieldSchemas>(
  fields: Fields,
) {
  return pairedBattleHoleMemberVariants(fields, fields);
}

function pairedUnqualifiedBattleHoleMember<
  const Fields extends BattleHoleFieldSchemas,
>(fields: Fields) {
  const pair = pairedBattleHoleMember(fields);
  return {
    ...pair,
    labeled: pair.labeled,
  };
}

function pairedBattleHoleMemberVariants<
  const LabeledFields extends BattleHoleFieldSchemas,
  const MechanicalFields extends BattleHoleFieldSchemas,
>(labeledFields: LabeledFields, mechanicalFields: MechanicalFields) {
  return {
    labeled: Schema.Struct({ ...labeledFields, label: Schema.String }),
    mechanical: Schema.Struct(mechanicalFields),
  };
}

function pairedBattleHoleMemberWithFields<
  const Fields extends BattleHoleFieldSchemas,
  const LabeledFields extends Schema.Struct.Fields,
  const MechanicalFields extends Schema.Struct.Fields,
>(
  fields: Fields,
  pairedFields: {
    readonly labeled: LabeledFields;
    readonly mechanical: MechanicalFields;
  },
) {
  return {
    labeled: Schema.Struct({ ...fields, label: Schema.String }).pipe(
      Schema.fieldsAssign(pairedFields.labeled),
    ),
    mechanical: Schema.Struct(fields).pipe(
      Schema.fieldsAssign(pairedFields.mechanical),
      Schema.annotate({}),
    ),
  };
}

function withoutBattleHoleLabel<
  const Fields extends Schema.Struct.Fields & {
    readonly label: Schema.Top;
  },
>(fields: Fields) {
  const { label, ...fieldsWithoutLabel } = fields;
  void label;
  return fieldsWithoutLabel;
}

function mechanicalBattleHoleSchemaFromLabeled<
  const Fields extends Schema.Struct.Fields & {
    readonly label: Schema.Top;
  },
>(schema: Schema.Struct<Fields>) {
  return Schema.Struct(withoutBattleHoleLabel(schema.fields));
}

const BattleHoleBaseFieldsSchema = withoutBattleHoleLabel(BattleHoleBaseSchema);
const BattleMovementHoleCommonFieldsSchema = withoutBattleHoleLabel(
  BattleMovementHoleCommonSchema,
);

const D20TestNaturalOneRerollHoleOptionsFields = (() => {
  const schemas = pairedBattleHoleNestedArrayField({
    effectKind: Schema.Literal("d20_test_natural_one_reroll"),
  });
  return {
    labeled: { d20TestNaturalOneRerolls: schemas.labeled },
    mechanical: { d20TestNaturalOneRerolls: schemas.mechanical },
  };
})();

const HeroicInspirationRerollHoleOptionsFields = (() => {
  const member = pairedBattleHoleNestedMember({
    effectKind: Schema.Literal(HEROIC_INSPIRATION_REROLL_EFFECT_KIND),
  });
  return {
    labeled: {
      heroicInspirationRerolls: Schema.optionalKey(
        Schema.Tuple([member.labeled]),
      ),
    },
    mechanical: {
      heroicInspirationRerolls: Schema.optionalKey(
        Schema.Tuple([member.mechanical]),
      ),
    },
  };
})();

/** The d20 minimum an ability check hole offers its roller. */
const D20TestDieMinimumHoleOptionFields = (() => {
  const member = pairedBattleHoleNestedMember({
    effectKind: Schema.Literal(D20_TEST_DIE_MINIMUM_EFFECT_KIND),
    minimumDieFace: Schema.Literal(D20_TEST_DIE_MINIMUM_FACE),
  });
  return {
    labeled: { d20TestDieMinimum: Schema.optionalKey(member.labeled) },
    mechanical: { d20TestDieMinimum: Schema.optionalKey(member.mechanical) },
  };
})();

/** Every reroll a D20 Test hole can offer, outside attack-only sources. */
const D20TestRerollHoleOptionsFields = mergeBattleHoleFieldPairs(
  D20TestNaturalOneRerollHoleOptionsFields,
  HeroicInspirationRerollHoleOptionsFields,
);

const FailedSavingThrowRerollHoleOptionsFields = (() => {
  const member = pairedBattleHoleNestedMember({
    effectKind: Schema.Literal(FAILED_SAVING_THROW_REROLL_EFFECT_KIND),
    rollerId: CombatantId,
    bonus: ClassLevel,
  });
  return {
    labeled: {
      failedSavingThrowRerolls: Schema.optionalKey(
        Schema.Tuple([member.labeled]),
      ),
    },
    mechanical: {
      failedSavingThrowRerolls: Schema.optionalKey(
        Schema.Tuple([member.mechanical]),
      ),
    },
  };
})();

const FailedSavingThrowReactionRerollHoleOptionsFields = (() => {
  const member = pairedBattleHoleNestedMember({
    effectKind: Schema.Literal(FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND),
    reactorId: CombatantId,
    rollerId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    reactorWithinRangeFact: Schema.Literals(["required", "notRequired"]),
    newRollMode: Schema.Literals(["advantage", "normal"]),
  });
  return {
    labeled: {
      failedSavingThrowReactionRerolls: Schema.optionalKey(
        Schema.NonEmptyArray(member.labeled),
      ),
    },
    mechanical: {
      failedSavingThrowReactionRerolls: Schema.optionalKey(
        Schema.NonEmptyArray(member.mechanical),
      ),
    },
  };
})();

/** Every reroll a saving throw hole can offer. */
const SavingThrowRerollHoleOptionsFields = mergeBattleHoleFieldPairs(
  mergeBattleHoleFieldPairs(
    D20TestRerollHoleOptionsFields,
    FailedSavingThrowRerollHoleOptionsFields,
  ),
  FailedSavingThrowReactionRerollHoleOptionsFields,
);

const FailedSavingThrowSuccessHoleOptionsFields = (() => {
  const member = pairedBattleHoleNestedMember({
    effectKind: Schema.Literal(FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND),
    rollerId: CombatantId,
  });
  return {
    labeled: {
      failedSavingThrowSuccesses: Schema.optionalKey(
        Schema.Tuple([member.labeled]),
      ),
    },
    mechanical: {
      failedSavingThrowSuccesses: Schema.optionalKey(
        Schema.Tuple([member.mechanical]),
      ),
    },
  };
})();

const BardicInspirationDieHoleOptionsFields = (() => {
  const member = pairedBattleHoleNestedMember({
    effectKind: Schema.Literal(BARDIC_INSPIRATION_DIE_EFFECT_KIND),
    rollerId: CombatantId,
    dieSize: DamageDieSizeSchema,
  });
  return {
    labeled: {
      bardicInspirationDice: Schema.optionalKey(Schema.Tuple([member.labeled])),
    },
    mechanical: {
      bardicInspirationDice: Schema.optionalKey(
        Schema.Tuple([member.mechanical]),
      ),
    },
  };
})();

const D20TestFeatureDieHoleOptionsFields = (() => {
  const member = pairedBattleHoleNestedMember({
    effectKind: Schema.Literal(D20_TEST_FEATURE_DIE_EFFECT_KIND),
    rollerId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    refundSpendOnStillFailed: Schema.Boolean,
    dieSize: DamageDieSizeSchema,
  });
  return {
    labeled: {
      d20TestFeatureDice: Schema.optionalKey(
        Schema.NonEmptyArray(member.labeled),
      ),
    },
    mechanical: {
      d20TestFeatureDice: Schema.optionalKey(
        Schema.NonEmptyArray(member.mechanical),
      ),
    },
  };
})();

/** The dice an ability check or a saving throw hole can offer to add. */
const CheckOrSaveAddedDieHoleOptionsFields = mergeBattleHoleFieldPairs(
  BardicInspirationDieHoleOptionsFields,
  D20TestFeatureDieHoleOptionsFields,
);

/** What a Death Saving Throw hole can offer after the roll: rerolls, then added dice. */
const DeathSavingThrowAfterRollHoleOptionsFields = mergeBattleHoleFieldPairs(
  SavingThrowRerollHoleOptionsFields,
  CheckOrSaveAddedDieHoleOptionsFields,
);

/** Who still has something to decide about their roll. */
const UndecidedRollersHoleFields = (() => {
  const undecidedRollerIds = Schema.optionalKey(
    Schema.NonEmptyArray(CombatantId),
  );
  return {
    labeled: { undecidedRollerIds },
    mechanical: { undecidedRollerIds },
  };
})();

/**
 * What a saving throw hole can offer after the roll: rerolls, then added dice,
 * then the choice to succeed on a failure.
 */
const SavingThrowAfterRollHoleOptionsFields = mergeBattleHoleFieldPairs(
  mergeBattleHoleFieldPairs(
    DeathSavingThrowAfterRollHoleOptionsFields,
    FailedSavingThrowSuccessHoleOptionsFields,
  ),
  UndecidedRollersHoleFields,
);

/** The reactors whose range a successful ability check asks the table for. */
const AbilityCheckSuccessHoleOptionsFields = (() => {
  const requests = Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        reactorId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        rangeFeet: MovementFeet,
      }),
    ),
  );
  return {
    labeled: { reactionReductionRangeFactRequests: requests },
    mechanical: { reactionReductionRangeFactRequests: requests },
  };
})();

/**
 * What an ability check hole can offer after the roll: rerolls, then added
 * dice, then the range a Reaction that lowers a success needs.
 */
const AbilityCheckAfterRollHoleOptionsFields = mergeBattleHoleFieldPairs(
  mergeBattleHoleFieldPairs(
    D20TestRerollHoleOptionsFields,
    CheckOrSaveAddedDieHoleOptionsFields,
  ),
  AbilityCheckSuccessHoleOptionsFields,
);

/** A labeled saving throw hole member with what it can offer after the roll. */
function withSavingThrowAfterRollLabeledHoleOptions<
  const Fields extends Schema.Struct.Fields,
>(schema: Schema.Struct<Fields>) {
  return schema.pipe(
    Schema.fieldsAssign(SavingThrowAfterRollHoleOptionsFields.labeled),
  );
}

/** The mechanical saving throw hole member with what it can offer after the roll. */
function withSavingThrowAfterRollMechanicalHoleOptions<
  const Fields extends Schema.Struct.Fields & {
    readonly label: Schema.Top;
  },
>(schema: Schema.Struct<Fields>) {
  return mechanicalBattleHoleSchemaFromLabeled(schema).pipe(
    Schema.fieldsAssign(SavingThrowAfterRollHoleOptionsFields.mechanical),
    Schema.annotate({}),
  );
}

const AttackRollFeatureActivationFields = (() => {
  const schemas = pairedBattleHoleNestedMemberVariants(
    {
      procedureRef: BattleProcedureExecutionRef,
      unitId: Schema.optionalKey(Schema.Never),
      label: Schema.optionalKey(Schema.Never),
      rollMode: Schema.Literals(ATTACK_ROLL_FEATURE_ACTIVATION_MODES),
    },
    {
      procedureRef: BattleProcedureExecutionRef,
      rollMode: Schema.Literals(ATTACK_ROLL_FEATURE_ACTIVATION_MODES),
    },
  );
  return {
    labeled: {
      ongoingFeatureActivations: Schema.optionalKey(
        Schema.NonEmptyArray(schemas.labeled),
      ),
    },
    mechanical: {
      ongoingFeatureActivations: Schema.optionalKey(
        Schema.NonEmptyArray(schemas.mechanical),
      ),
    },
  };
})();

const AttackRollMissToHitReplacementFields = (() => {
  const schemas = pairedBattleHoleNestedMemberVariants(
    {
      procedureRef: BattleProcedureExecutionRef,
      unitId: Schema.optionalKey(Schema.Never),
      label: Schema.optionalKey(Schema.Never),
    },
    { procedureRef: BattleProcedureExecutionRef },
  );
  return {
    labeled: {
      missToHitReplacements: Schema.optionalKey(
        Schema.NonEmptyArray(schemas.labeled),
      ),
    },
    mechanical: {
      missToHitReplacements: Schema.optionalKey(
        Schema.NonEmptyArray(schemas.mechanical),
      ),
    },
  };
})();

const AttackDamageAbilityModifierChoiceHoleFields = (() => {
  const schemas = pairedBattleHoleNestedMemberVariants(
    {
      procedureRefs: Schema.NonEmptyArray(BattleProcedureExecutionRef),
      unitIds: Schema.optionalKey(Schema.Never),
      appliedDamageAbilityModifier: AbilityModifier,
      declinedDamageAbilityModifier: AbilityModifier,
    },
    {
      procedureRefs: Schema.NonEmptyArray(BattleProcedureExecutionRef),
      appliedDamageAbilityModifier: AbilityModifier,
      declinedDamageAbilityModifier: AbilityModifier,
    },
  );
  return {
    labeled: {
      attackDamageAbilityModifierChoice: Schema.optionalKey(schemas.labeled),
    },
    mechanical: {
      attackDamageAbilityModifierChoice: Schema.optionalKey(schemas.mechanical),
    },
  };
})();

const AttackDamageDispositionChoiceFields = (() => {
  const labeled = Schema.Struct({
    kind: Schema.Literal("zeroHitPointReplacement"),
    procedureRef: BattleProcedureExecutionRef,
    unitId: Schema.optionalKey(Schema.Never),
  });
  const mechanical = Schema.Struct({
    kind: Schema.Literal("zeroHitPointReplacement"),
    procedureRef: BattleProcedureExecutionRef,
  });
  return {
    labeled: {
      choices: Schema.Array(
        Schema.Union([
          Schema.Struct({ kind: Schema.Literal("ordinaryDamage") }),
          Schema.Struct({ kind: Schema.Literal("knockOut") }),
          labeled,
        ]),
      ),
    },
    mechanical: {
      choices: Schema.Array(
        Schema.Union([
          Schema.Struct({ kind: Schema.Literal("ordinaryDamage") }),
          Schema.Struct({ kind: Schema.Literal("knockOut") }),
          mechanical,
        ]),
      ),
    },
  };
})();

const SpellAttackRerollHoleOptionsFields = (() => {
  const schemas = pairedBattleHoleNestedArrayField({
    effectKind: Schema.Literal("missed_spell_attack_reroll"),
    sorceryPointCost: ResourceCount,
  });
  return {
    labeled: { spellAttackRerolls: schemas.labeled },
    mechanical: { spellAttackRerolls: schemas.mechanical },
  };
})();

const SpellDamageRerollHoleOptionsFields = (() => {
  const schemas = pairedBattleHoleNestedArrayField({
    effectKind: Schema.Literal("damage_dice_reroll"),
    sorceryPointCost: ResourceCount,
    maximumSelectedDice: Schema.Number.pipe(Schema.check(Schema.isInt())),
  });
  return {
    labeled: { spellDamageRerolls: schemas.labeled },
    mechanical: { spellDamageRerolls: schemas.mechanical },
  };
})();

/**
 * A spell's damage on a weapon attack's damage roll: a lasting rider effect's
 * (Divine Favor's), one a spell cast at the hit adds (a smite's), or a change
 * to the attack's own damage (Enlarge/Reduce's).
 */
const SpellAttackDamageFields = {
  damage: Schema.Struct({
    expr: DiceExprSchema,
    damageType: DamageTypeSchema,
  }),
  operation: Schema.optionalKey(Schema.Literals(["add", "subtract"])),
  minimumDamageTotal: Schema.optionalKey(Schema.Literal(1)),
};
const SpellAttackDamageComponentFields = {
  ...SpellAttackDamageFields,
  sourceProcedureRef: BattleProcedureExecutionRef,
  sourceCombatantId: CombatantId,
  castOn: Schema.NullOr(BattleTurnAnchorSchema),
};
const SpellAttackDamageComponentSchema = Schema.Union([
  SpellWeaponDamageRiderSchema,
  Schema.Struct({
    ...SpellAttackDamageComponentFields,
    kind: Schema.Literal("attackSpellDamageAddition"),
    sourceProcedure: Schema.Literals(
      ATTACK_SPELL_DAMAGE_ADDITION_SOURCE_PROCEDURES,
    ),
  }),
  // A change to the attack's own damage has no kind: one that names a kind
  // the members above refuse fails rather than decoding as this.
  Schema.Struct({
    ...SpellAttackDamageComponentFields,
    kind: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...SpellAttackDamageFields,
    effectRef: BattleEffectExecutionRef,
    castOn: Schema.Null,
    kind: Schema.optionalKey(Schema.Never),
  }),
]);

const SpellDamageRollAbilityModifierHoleOptionsFields = (() => {
  const member = pairedBattleHoleNestedMember({
    procedureRef: BattleProcedureExecutionRef,
    groupIndex: DamageDieIndexSchema,
    riderSourceProcedureRef: Schema.optionalKey(BattleProcedureExecutionRef),
    ability: AbilitySchema,
    abilityModifier: AbilityModifier,
  });
  return {
    labeled: {
      spellDamageRollAbilityModifiers: Schema.optionalKey(
        Schema.NonEmptyArray(member.labeled),
      ),
    },
    mechanical: {
      spellDamageRollAbilityModifiers: Schema.optionalKey(
        Schema.NonEmptyArray(member.mechanical),
      ),
    },
  };
})();

// A spell's damage roll without an attack roll can take the extra dice of the
// caster's curses on the creatures it damages, and no other rider.
const SpellCurseDamageRiderHoleFields = {
  spellTargetDamageRiders: Schema.optionalKey(
    Schema.Array(SpellCurseDamageRiderSchema),
  ),
};
const SpellDamageRollWithCursesHoleOptionsFields = mergeBattleHoleFieldPairs(
  {
    labeled: SpellCurseDamageRiderHoleFields,
    mechanical: SpellCurseDamageRiderHoleFields,
  },
  SpellDamageRollAbilityModifierHoleOptionsFields,
);

const BattleInterruptDecisionHolePayloadMember = pairedBattleHoleMember({
  ...BattleHoleBaseFieldsSchema,
  kind: Schema.Literal("interruptDecision"),
  trigger: Schema.Literals(BATTLE_INTERRUPT_TRIGGERS),
  eligibleResponders: Schema.Array(CombatantId),
  reactionCommands: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        responderId: CombatantId,
        controllerId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
      }),
    ),
  ),
});

/** The direction a directional persistent area moves in: not a D20 Test. */
const DirectionalPersistentAreaDirectionChoiceHolePayloadMember = Schema.Struct(
  {
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("directionalPersistentAreaDirectionChoice"),
    label: Schema.String,
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    effectRef: BattleEffectExecutionRef,
    areaId: BattleAreaId,
    directionId: BattleLineDirectionId,
    requiresTableSpatialFact: Schema.Literal(true),
  },
);

/** What a spell effect's save at the start of its creature's turn decides. */
const SpellTurnStartSaveSchema = Schema.Union([
  Schema.Struct({
    ability: AbilitySchema,
    dc: DcSourceSchema,
    successEnds: Schema.Literal("spell"),
  }),
  SpellTurnStartDodgeSaveSchema,
]);
/** The direction creatures must move in on their next turns. */
const DirectedMoveDirectionChoiceHolePayloadMember = Schema.Struct({
  ...BattleHoleBaseSchema,
  kind: Schema.Literal("directedMoveDirectionChoice"),
  label: Schema.String,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  targetIds: Schema.NonEmptyArray(CombatantId),
  requiresTableSpatialFact: Schema.Literal(true),
});

/** Saving Throw holes: each a D20 Test that declares its reroll options. */
const GenericSavingThrowHoleBaseMembers = [
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    spellTurnStartSave: Schema.Struct({
      targetId: CombatantId,
      effectRef: BattleEffectExecutionRef,
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      save: SpellTurnStartSaveSchema,
    }),
    ability: AbilitySchema,
    dc: DcSourceSchema,
    areaChoices: Schema.Tuple([]),
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    damageOccurrence: BattleDamageOccurrenceSourceSchema,
    saveGatedConditionRepeatSave: Schema.Struct({
      targetId: CombatantId,
      effectRef: BattleEffectExecutionRef,
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      save: SpellConditionRepeatSaveSchema,
    }),
    ability: AbilitySchema,
    dc: DcSourceSchema,
    areaChoices: Schema.Tuple([]),
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    stagedConditionRepeatSave: Schema.Struct({
      targetId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      save: SpellConditionRepeatSaveSchema,
    }),
    ability: AbilitySchema,
    dc: DcSourceSchema,
    areaChoices: Schema.Tuple([]),
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveCondition: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals(["entersArea", "endsTurnInArea"]),
      save: Schema.Struct({
        ability: Schema.Literal("dex"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveConditionEscape: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals(["entersArea", "startsTurnInArea"]),
      save: Schema.Struct({
        ability: Schema.Literal("dex"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveComposite: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals(["entersArea", "startsTurnInArea"]),
      save: Schema.Struct({
        ability: Schema.Literals(["dex", "con"]),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literals(["dex", "con"]),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveDamage: Schema.Struct({
      topology: Schema.Literal("stationary"),
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals([
        "appearsInArea",
        "entersArea",
        "endsTurnInArea",
      ]),
      save: Schema.Struct({
        ability: Schema.Literals(["con", "str", "dex"]),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literals(["con", "str", "dex"]),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveDamage: Schema.Struct({
      topology: Schema.Literal("translating"),
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals([
        "appearsInArea",
        "movesIntoSpace",
        "entersArea",
        "endsTurnInArea",
      ]),
      save: Schema.Struct({
        ability: Schema.Literal("con"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("con"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveDamage: Schema.Struct({
      topology: Schema.Literal("originAttached"),
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals([
        "movesIntoSpace",
        "entersArea",
        "endsTurnInArea",
      ]),
      save: Schema.Struct({
        ability: Schema.Literal("wis"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("wis"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveDamage: Schema.Struct({
      topology: Schema.Literal("casterMoveReposition"),
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals([
        "movesIntoSpace",
        "entersArea",
        "endsTurnInArea",
      ]),
      save: Schema.Struct({
        ability: Schema.Literal("dex"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveDamage: Schema.Struct({
      topology: Schema.Literal("sourceTurnStrike"),
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      save: Schema.Struct({
        ability: Schema.Literal("dex"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    persistentAreaSaveDamage: Schema.Struct({
      topology: Schema.Literal("spatialManifestation"),
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals(["entersArea", "startsTurnInArea"]),
      save: Schema.Struct({
        ability: Schema.Literal("dex"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    directionalPersistentArea: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      directionId: BattleLineDirectionId,
      trigger: Schema.Literal("endsTurnInLine"),
      save: Schema.Struct({
        ability: Schema.Literal("str"),
        dc: DcSourceSchema,
      }),
      pushDistanceFeet: MovementFeet,
    }),
    ability: Schema.Literal("str"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    conditionDirectedMoveSave: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      conditions: Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
      save: SpellConditionRepeatSaveSchema,
    }),
    ability: AbilitySchema,
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    conditionEndTurnSave: ConditionEndTurnSaveSchema,
    ability: AbilitySchema,
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    conditionCountedEndTurnSave: Schema.Struct({
      ...BattleProcedureSourceSchema,
      conditions: Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
      save: SpellConditionRepeatSaveSchema,
      successes: Schema.Finite,
      failures: Schema.Finite,
      successThreshold: Schema.Finite,
      failureThreshold: Schema.Finite,
    }),
    ability: AbilitySchema,
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    turnConstraintEndTurnSave: Schema.Struct({
      ...BattleProcedureSourceSchema,
      save: Schema.Struct({
        ability: Schema.Literal("wis"),
        dc: DcSourceSchema,
      }),
    }),
    ability: Schema.Literal("wis"),
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
  Schema.Struct({
    ...BattleHoleBaseSchema,
    kind: Schema.Literal("savingThrowOutcome"),
    label: Schema.String,
    abilityD20TestRollModeEndTurnSave: Schema.Struct({
      ...BattleProcedureSourceSchema,
      affectedAbility: Schema.Union([
        AbilitySchema,
        Schema.Literal("attackRollsAndAbilityChecks"),
      ]),
      save: SpellConditionRepeatSaveSchema,
    }),
    ability: AbilitySchema,
    dc: DcSourceSchema,
    areaChoices: EmptySpellAreaChoicesSchema,
    targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
    targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
    targetAutomaticFailures: Schema.Array(
      BattleSavingThrowAutomaticFailureProjectionSchema,
    ),
    targetAutomaticSuccesses: Schema.optionalKey(
      Schema.NonEmptyArray(CombatantId),
    ),
  }),
] as const;

const GenericSavingThrowHolePayloadMembers = [
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[0],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[1],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[2],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[3],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[4],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[5],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[6],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[7],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[8],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[9],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[10],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[11],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[12],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[13],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[14],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[15],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[16],
  ),
  withSavingThrowAfterRollLabeledHoleOptions(
    GenericSavingThrowHoleBaseMembers[17],
  ),
] as const satisfies {
  readonly length: (typeof GenericSavingThrowHoleBaseMembers)["length"];
};

const GenericSavingThrowMechanicalHolePayloadMembers = [
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[0],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[1],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[2],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[3],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[4],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[5],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[6],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[7],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[8],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[9],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[10],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[11],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[12],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[13],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[14],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[15],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[16],
  ),
  withSavingThrowAfterRollMechanicalHoleOptions(
    GenericSavingThrowHoleBaseMembers[17],
  ),
] as const satisfies {
  readonly length: (typeof GenericSavingThrowHoleBaseMembers)["length"];
};

const BattleAttackOutcomePointSchema = Schema.Struct({
  attackRollHoleId: BattleHoleIdSchema,
  outcome: Schema.Literals(ATTACK_OUTCOME_POINT_EVENTS),
});

const BattleCunningStrikeOptionSchema = Schema.Struct({
  procedureRef: BattleProcedureExecutionRef,
  optionId: Schema.Literals(BATTLE_CUNNING_STRIKE_OPTION_SELECTION_IDS),
  sourceDamageRiderProcedureRef: BattleProcedureExecutionRef,
  dieCost: Schema.Struct({
    dice: Schema.Literal(1),
    dieSize: Schema.Literal(6),
  }),
});

const BattleSimultaneousEffectOrderOptionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("triggeredUse"),
    useRef: BattleProcedureExecutionRef,
    actorId: CombatantId,
    label: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal("attackDamage"),
    label: Schema.String,
  }),
]);
const BattleMechanicalSimultaneousEffectOrderOptionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("triggeredUse"),
    useRef: BattleProcedureExecutionRef,
    actorId: CombatantId,
  }),
  Schema.Struct({ kind: Schema.Literal("attackDamage") }),
]);
const BattleSimultaneousEffectRefSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("triggeredUse"),
    useRef: BattleProcedureExecutionRef,
  }),
  Schema.Struct({ kind: Schema.Literal("attackDamage") }),
]);
const SelfRestorationConditionSchema = Schema.Literals(
  SELF_RESTORATION_CONDITIONS,
);
const SelfRestorationChoiceValueSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("decline") }),
  Schema.Struct({
    kind: Schema.Literal("remove"),
    condition: SelfRestorationConditionSchema,
  }),
]);
const EndTurnEffectOccurrenceOptionSchema = Schema.Struct({
  kind: Schema.Literals(BATTLE_END_TURN_EFFECT_OCCURRENCE_KINDS),
  occurrenceId: BattleHoleIdSchema,
});
const DamagedTogetherSchema = Schema.TupleWithRest(
  Schema.Tuple([CombatantId, CombatantId]),
  [CombatantId],
);
const SimultaneousDamageOrderHoleSchema = Schema.Struct({
  ...BattleHoleBaseSchema,
  kind: Schema.Literal("simultaneousDamageOrder"),
  sourceProcedureRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
  damagedIds: DamagedTogetherSchema,
});
const EndTurnOccurrenceOrderHoleSchema = Schema.Struct({
  ...BattleHoleBaseSchema,
  kind: Schema.Literal("endTurnOccurrenceOrder"),
  sourceTurn: BattleStartTurnSourceTurnSchema,
  occurrences: Schema.TupleWithRest(
    Schema.Tuple([
      Schema.Struct({
        kind: Schema.Literal("selfRestoration"),
        occurrenceId: BattleHoleIdSchema,
      }),
      EndTurnEffectOccurrenceOptionSchema,
    ]),
    [EndTurnEffectOccurrenceOptionSchema],
  ),
});
const SelfRestorationChoiceHoleSchema = Schema.Struct({
  ...BattleHoleBaseSchema,
  kind: Schema.Literal("selfRestorationChoice"),
  sourceTurn: BattleStartTurnSourceTurnSchema,
  sourceProcedureRef: BattleProcedureExecutionRef,
  conditions: Schema.NonEmptyArray(SelfRestorationConditionSchema),
});

const ConsumableRecipientValueSchema = Schema.Struct({
  recipient: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("drink") }),
    Schema.Struct({
      kind: Schema.Literal("administer"),
      targetId: CombatantId,
      distanceFeet: MovementFeet,
    }),
  ]),
  swallowed: Schema.Literal(true),
});

const ConsumableRecipientHoleSchema = Schema.Struct({
  ...BattleHoleBaseSchema,
  kind: Schema.Literal("consumableRecipient"),
  actorId: CombatantId,
  choices: Schema.Array(CombatantId),
  administerRangeFeet: MovementFeet,
});

const CantripDamageTemporaryHitPointsRecipientValueSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("decline") }),
  Schema.Struct({ kind: Schema.Literal("self") }),
  Schema.Struct({
    kind: Schema.Literal("otherCreature"),
    targetId: CombatantId,
    distanceFeet: MovementFeet,
  }),
]);

const CantripDamageTemporaryHitPointsRecipientHoleSchema = Schema.Struct({
  ...BattleHoleBaseSchema,
  kind: Schema.Literal("cantripDamageTemporaryHitPointsRecipient"),
  casterId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  grantedTemporaryHitPoints: HpSchema,
  recipientRangeFeet: MovementFeet,
  otherCreatureChoices: Schema.Array(CombatantId),
});

function pairedBattleHoleSchemaFromLabeled<
  const Fields extends Schema.Struct.Fields & { readonly label: Schema.Top },
>(labeled: Schema.Struct<Fields>) {
  return {
    labeled,
    mechanical: mechanicalBattleHoleSchemaFromLabeled(labeled),
  };
}

const AdditionalStructuralHolePayloadMembers = [
  {
    labeled: Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("startTurnOccurrenceOrder"),
      actorId: CombatantId,
      occurrences: Schema.TupleWithRest(
        Schema.Tuple([
          BattleStartTurnOccurrenceOptionSchema,
          BattleStartTurnOccurrenceOptionSchema,
        ]),
        [BattleStartTurnOccurrenceOptionSchema],
      ),
    }),
    mechanical: Schema.Struct({
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("startTurnOccurrenceOrder"),
      actorId: CombatantId,
      occurrences: Schema.TupleWithRest(
        Schema.Tuple([
          BattleMechanicalStartTurnOccurrenceOptionSchema,
          BattleMechanicalStartTurnOccurrenceOptionSchema,
        ]),
        [BattleMechanicalStartTurnOccurrenceOptionSchema],
      ),
    }),
  },
  pairedBattleHoleSchemaFromLabeled(
    Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("temporaryHitPointChoice"),
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      effectRef: BattleEffectExecutionRef,
      sourceTurn: BattleStartTurnSourceTurnSchema,
      occurrenceId: BattleStartTurnOccurrenceId,
      recipientId: Schema.optionalKey(Schema.Never),
      existingTemporaryHitPoints: HpSchema,
      grantedTemporaryHitPoints: HpSchema,
    }),
  ),
  pairedBattleHoleSchemaFromLabeled(
    Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("temporaryHitPointChoice"),
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      recipientId: CombatantId,
      effectRef: Schema.optionalKey(Schema.Never),
      sourceTurn: Schema.optionalKey(Schema.Never),
      occurrenceId: Schema.optionalKey(Schema.Never),
      existingTemporaryHitPoints: HpSchema,
      grantedTemporaryHitPoints: HpSchema,
    }),
  ),
  pairedBattleHoleSchemaFromLabeled(
    Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("persistentAreaSourceTurnTranslation"),
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      distanceFeet: MovementFeet,
      directionRequirement: Schema.Literal("awayFromSource"),
      requiresTableSpatialFact: Schema.Literal(true),
    }),
  ),
  pairedBattleHoleSchemaFromLabeled(
    Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("persistentAreaSourceTurnStrike"),
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      reachFeet: MovementFeet,
      endsBeyondCasterFeet: MovementFeet,
      candidateTargetIds: Schema.Array(CombatantId),
      requiresTableSpatialFact: Schema.Literal(true),
    }),
  ),
  pairedBattleHoleSchemaFromLabeled(
    Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("turnStartHeroicInspirationChoice"),
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceTurn: BattleStartTurnSourceTurnSchema,
      occurrenceId: BattleStartTurnOccurrenceId,
    }),
  ),
  pairedBattleHoleSchemaFromLabeled(
    Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("triggeredUseDecision"),
      useRef: BattleProcedureExecutionRef,
      actorId: CombatantId,
      point: BattleAttackOutcomePointSchema,
      choices: Schema.Union([
        Schema.Tuple([
          Schema.Literal(USE_OR_DECLINE_CHOICES[0]),
          Schema.Literal(USE_OR_DECLINE_CHOICES[1]),
        ]),
        Schema.Tuple([
          Schema.Literal(OPEN_HAND_TECHNIQUE_DECISION_CHOICES[0]),
          Schema.Literal(OPEN_HAND_TECHNIQUE_DECISION_CHOICES[1]),
          Schema.Literal(OPEN_HAND_TECHNIQUE_DECISION_CHOICES[2]),
          Schema.Literal(OPEN_HAND_TECHNIQUE_DECISION_CHOICES[3]),
        ]),
        Schema.Tuple([
          Schema.Literal(BRUTAL_STRIKE_EFFECT_DECISION_CHOICES[0]),
          Schema.Literal(BRUTAL_STRIKE_EFFECT_DECISION_CHOICES[1]),
          Schema.Literal(BRUTAL_STRIKE_EFFECT_DECISION_CHOICES[2]),
        ]),
        Schema.TupleWithRest(
          Schema.Tuple([DamageTypeSchema, DamageTypeSchema]),
          [DamageTypeSchema, Schema.Literal("decline")],
        ),
      ]),
    }),
  ),
  {
    labeled: Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("simultaneousEffectOrder"),
      actorId: CombatantId,
      point: BattleAttackOutcomePointSchema,
      effects: Schema.TupleWithRest(
        Schema.Tuple([
          BattleSimultaneousEffectOrderOptionSchema,
          BattleSimultaneousEffectOrderOptionSchema,
        ]),
        [BattleSimultaneousEffectOrderOptionSchema],
      ),
    }),
    mechanical: Schema.Struct({
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("simultaneousEffectOrder"),
      actorId: CombatantId,
      point: BattleAttackOutcomePointSchema,
      effects: Schema.TupleWithRest(
        Schema.Tuple([
          BattleMechanicalSimultaneousEffectOrderOptionSchema,
          BattleMechanicalSimultaneousEffectOrderOptionSchema,
        ]),
        [BattleMechanicalSimultaneousEffectOrderOptionSchema],
      ),
    }),
  },
  pairedBattleHoleSchemaFromLabeled(
    Schema.Struct({
      ...BattleHoleBaseSchema,
      kind: Schema.Literal("cunningStrikeOption"),
      actorId: CombatantId,
      options: Schema.NonEmptyArray(BattleCunningStrikeOptionSchema),
    }),
  ),
  pairedBattleHoleSchemaFromLabeled(EndTurnOccurrenceOrderHoleSchema),
  pairedBattleHoleSchemaFromLabeled(SimultaneousDamageOrderHoleSchema),
  pairedBattleHoleSchemaFromLabeled(SelfRestorationChoiceHoleSchema),
  pairedBattleHoleSchemaFromLabeled(ConsumableRecipientHoleSchema),
  pairedBattleHoleSchemaFromLabeled(
    CantripDamageTemporaryHitPointsRecipientHoleSchema,
  ),
] as const;

const BattleSpellSaveCoverSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("denied") }),
  Schema.Struct({
    kind: Schema.Literal("ruledOnSpellTargets"),
    targetIds: Schema.NonEmptyArray(CombatantId),
  }),
]);

const SpellObjectTargetSpatialFactRequestFields = {
  casterId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  rangeFeet: MovementFeet,
  requiresAttackerSight: Schema.Literal(true),
  requiresObjectIgnition: Schema.optionalKey(Schema.Literal(true)),
  endsReactionIfImpossible: Schema.optionalKey(Schema.Literal(true)),
};

const BattleDamageTakenReactionRequestsFields = {
  damageTakenReactionRequests: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        kind: Schema.Literal("damageSourceWithinReactionRange"),
        reactorId: CombatantId,
        damageSourceId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        rangeFeet: MovementFeet,
        requiresVisibleSource: Schema.Boolean,
      }),
    ),
  ),
} as const;

const BattleSpellSavingThrowOutcomeHoleFieldsSchema = {
  ...BattleHoleBaseFieldsSchema,
  ...BattleDamageTakenReactionRequestsFields,
  kind: Schema.Literal("savingThrowOutcome"),
  sourceProcedureRef: BattleProcedureExecutionRef,
  ability: AbilitySchema,
  dc: DcSourceSchema,
  areaChoices: Schema.Array(BattleSpellAreaChoiceSchema),
  targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
  targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
  targetAutomaticFailures: Schema.Array(
    BattleSavingThrowAutomaticFailureProjectionSchema,
  ),
  targetAutomaticSuccesses: Schema.optionalKey(
    Schema.NonEmptyArray(CombatantId),
  ),
  saveCover: Schema.optionalKey(BattleSpellSaveCoverSchema),
  failedSaveConditions: Schema.optionalKey(
    Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
  ),
  relationshipFactRequest: Schema.optionalKey(
    BattleSavingThrowRelationshipFactRequestSchema,
  ),
} as const;

/** What a spell asks about its one target, or about the target that takes its place. */
const SpellTargetFactRequestField = {
  spellTargetSpatialFactRequest: Schema.optionalKey(
    Schema.Struct({
      casterId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      rangeFeet: MovementFeet,
      visibility: Schema.Literals(["requiresSight", "notSpecifiedByProcedure"]),
      asksForCover: Schema.optionalKey(Schema.Literal(true)),
      requiresKnownWillingTarget: Schema.optionalKey(Schema.Literal(true)),
      asksWhetherTargetIsWilling: Schema.optionalKey(Schema.Literal(true)),
      requiresSpiritDecision: Schema.optionalKey(Schema.Literal(true)),
      requiresExactDistance: Schema.optionalKey(Schema.Literal(true)),
      requiresEnemyProximityQualification: Schema.optionalKey(
        Schema.Literal(true),
      ),
    }),
  ),
};

const SpellAttackFactRequestsSchema = Schema.NonEmptyArray(
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("spellTarget"),
      field: Schema.Literals([
        "distanceFeet",
        "targetSightFacts",
        "cover",
        "attackerCover",
      ]),
      required: Schema.optionalKey(Schema.Literal(true)),
      casterId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
    }),
    Schema.Struct({
      kind: Schema.Literal("attackTargetCannotSeeAttacker"),
      attackerId: CombatantId,
    }),
  ]),
);

const ForceTargetFactRequestSchema = Schema.Struct({
  kind: Schema.Literal("spatialMeleeSpellAttackProxyTargetWithinReach"),
  casterId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  reachFeet: MovementFeet,
});
const CleaveSecondTargetFactRequestSchema = Schema.Struct({
  kind: Schema.Literal("cleaveSecondTargetWithin5FeetOfFirstTarget"),
  attackerId: CombatantId,
  firstTargetId: CombatantId,
});
const SpawnedCompanionTouchTargetFactRequestSchema = Schema.Struct({
  kind: Schema.Literal("spawnedCompanionTouchSpellTarget"),
  ownerId: CombatantId,
  familiarId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
});
const HordeBreakerSecondTargetFactRequestSchema = Schema.Struct({
  kind: Schema.Literal("hordeBreakerSecondTargetEligible"),
  attackerId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  originalTargetId: CombatantId,
});

const BattleAttackTargetRequestFields = {
  actorId: CombatantId,
  selection: BattleAttackExecutionSelectionSchema,
  targetConstraint: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("meleeReach"),
      reachFeet: MovementFeet,
    }),
    Schema.Struct({
      kind: Schema.Literal("rangedRange"),
      normalFeet: MovementFeet,
      longFeet: MovementFeet,
    }),
  ]),
  projectileDeflectingEffectRefs: Schema.optionalKey(
    Schema.NonEmptyArray(BattleEffectExecutionRef),
  ),
  straightMovementRiderMinimumFeet: Schema.optionalKey(MovementFeet),
  forcedMovementRider: Schema.optionalKey(
    StatBlockAttackForcedMovementRiderSchema,
  ),
  factRequests: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("attackerAllyWithin5FeetOfTarget"),
        }),
        Schema.Struct({
          kind: Schema.Literal("attackTargetDistance"),
          field: Schema.Literals([
            "cover",
            "targetSightFacts",
            "attackerCover",
          ]),
        }),
        Schema.Struct({
          kind: Schema.Literal("attackTargetCannotSeeAttacker"),
        }),
      ]),
    ),
  ),
  endsReactionIfImpossible: Schema.optionalKey(Schema.Literal(true)),
} as const;

const BattleAbilityCheckSpatialFactSchema = Schema.Struct({
  kind: Schema.Literals([
    "spellRestraintEscapeActorWithinTargetReach",
    "woundStancherWithin5Feet",
    "monsterDetacherWithin5Feet",
  ]),
  actorId: CombatantId,
  targetId: CombatantId,
});

const BattleHolePayloadMembers = [
  BattleInterruptDecisionHolePayloadMember,
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("readyDeclaration"),
    actorId: CombatantId,
    responseChoices: Schema.Array(BattleReadyResponseSchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("helpAttackAllyDecision"),
    helperId: CombatantId,
    choices: Schema.Array(CombatantId),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("helpAttackEnemyDecision"),
    helperId: CombatantId,
    allyId: CombatantId,
    choices: Schema.Array(CombatantId),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("helpAbilityCheckDecision"),
    helperId: CombatantId,
    allyChoices: Schema.NonEmptyArray(CombatantId),
    skillChoices: Schema.NonEmptyArray(Schema.Literals(BATTLE_SURFACE_SKILLS)),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("damageRelationshipDecisions"),
    damageEventHoleId: BattleHoleIdSchema,
    damageSourceId: CombatantId,
    questions: Schema.NonEmptyArray(BattleDamageRelationshipQuestionSchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetChoice"),
    ...BattleDamageTakenReactionRequestsFields,
    choices: Schema.Array(CombatantId),
    acceptsDecline: Schema.optionalKey(Schema.Literal(true)),
    procedureRef: Schema.optionalKey(BattleProcedureExecutionRef),
    requiresTableSpatialFact: Schema.optionalKey(Schema.Boolean),
    requiresKnownWillingTarget: Schema.optionalKey(Schema.Literal(true)),
    asksWhetherTargetIsWilling: Schema.optionalKey(Schema.Literal(true)),
    requiresSpiritDecision: Schema.optionalKey(Schema.Literal(true)),
    relationshipFactRequest: Schema.optionalKey(
      BattleTargetChoiceRelationshipFactRequestSchema,
    ),
    spellTargetSpatialFactRequest: Schema.optionalKey(
      Schema.Struct({
        casterId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        rangeFeet: MovementFeet,
        visibility: Schema.Literals([
          "requiresSight",
          "notSpecifiedByProcedure",
        ]),
        asksForCover: Schema.optionalKey(Schema.Literal(true)),
        requiresKnownWillingTarget: Schema.optionalKey(Schema.Literal(true)),
        asksWhetherTargetIsWilling: Schema.optionalKey(Schema.Literal(true)),
        requiresSpiritDecision: Schema.optionalKey(Schema.Literal(true)),
        requiresExactDistance: Schema.optionalKey(Schema.Literal(true)),
        requiresEnemyProximityQualification: Schema.optionalKey(
          Schema.Literal(true),
        ),
        endsReactionIfImpossible: Schema.optionalKey(Schema.Literal(true)),
      }),
    ),
    targetSightRequest: Schema.optionalKey(BattleTargetSightRequestSchema),
    targetSpatialFactRequest: Schema.optionalKey(
      Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("bardicInspirationTargetWithinRange"),
          bardId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          rangeFeet: MovementFeet,
        }),
        ForceTargetFactRequestSchema,
        Schema.Struct({
          kind: Schema.Literal("grappleTargetWithinReach"),
          grapplerId: CombatantId,
        }),
        Schema.Struct({
          kind: Schema.Literal("shoveTargetWithinReach"),
          shoverId: CombatantId,
        }),
        Schema.Struct({
          kind: Schema.Literals([
            "stagedConditionShakeAwakeActorWithin5Feet",
            "areaControlShakeAwakePhysicalReachability",
          ]),
          actorId: CombatantId,
        }),
        Schema.Struct({
          kind: Schema.Literal("heightenedStepOfTheWindCarryEligible"),
          carrierId: CombatantId,
        }),
        CleaveSecondTargetFactRequestSchema,
        Schema.Struct({
          kind: Schema.Literal("attackTargetDistance"),
          actorId: CombatantId,
          procedureRef: BattleAttackProcedureExecutionRef,
          attackAbility: BattleAttackExecutionAbilitySchema,
          attackDamageType: DamageTypeSchema,
        }),
        HordeBreakerSecondTargetFactRequestSchema,
        Schema.Struct({
          kind: Schema.Literals([
            "meleeRedirectTargetWithin5Feet",
            "rangedRedirectTargetWithin60FeetWithoutTotalCover",
          ]),
          sourceId: CombatantId,
        }),
        SpawnedCompanionTouchTargetFactRequestSchema,
        Schema.Struct(UnitFeatureVisibleTargetFactRequestFields),
        Schema.Struct(UnitFeatureTargetWithinRangeFactRequestFields),
      ]),
    ),
    targetHearingFactRequest: Schema.optionalKey(
      Schema.Struct({
        kind: Schema.Literal("bardicInspirationTargetCanHear"),
        bardId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
      }),
    ),
    linkedEffectFactRequests: Schema.optionalKey(
      Schema.Tuple([
        Schema.Struct({
          kind: Schema.Literal("linkedEffectPairedWornComponents"),
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
        }),
        Schema.Struct({
          kind: Schema.Literal("linkedEffectCreaturesDistance"),
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          maxDistanceFeet: MovementFeet,
        }),
      ]),
    ),
    acceptsNotTaken: Schema.optionalKey(Schema.Literal(true)),
    visibleSecondaryDamageTargetRequest: Schema.optionalKey(
      VisibleSecondaryDamageTargetRequest,
    ),
    spellAttackFactRequests: Schema.optionalKey(SpellAttackFactRequestsSchema),
    spellLeapTargetSpatialFactRequest: Schema.optionalKey(
      Schema.Struct({
        previousTargetId: CombatantId,
        rangeFeet: MovementFeet,
      }),
    ),
    pushRequest: Schema.optionalKey(
      Schema.Struct({
        pusherId: CombatantId,
        targetId: CombatantId,
        upToFeet: MovementFeet,
        grappleRangeRequests: Schema.optionalKey(
          Schema.NonEmptyArray(GrappleRangeAfterPushRequestSchema),
        ),
      }),
    ),
    attack: Schema.optionalKey(
      Schema.Struct({
        ...BattleAttackTargetRequestFields,
        acceptsObjectTarget: Schema.optionalKey(Schema.Literal(true)),
        requiresObjectFlammability: Schema.optionalKey(Schema.Literal(true)),
        requiresThrownWeaponLanding: Schema.optionalKey(Schema.Literal(true)),
      }),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    sphereFactRequest: Schema.Struct(UnitFeatureSphereFactRequestFields),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    sizeChangeSpaceRequest: Schema.Struct({
      kind: Schema.Literal("ongoingFeatureSizeChangeSpace"),
      actorId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      size: Schema.Literals(SIZES),
    }),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    attachedMonsterReachRequest: Schema.Struct({
      kind: Schema.Literal("monsterDetacherWithin5Feet"),
      actorId: CombatantId,
      targetId: CombatantId,
    }),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    mountReachRequest: Schema.Struct(MOUNT_REACH_FACT_FIELDS),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    noLeapTargetRequest: Schema.Struct(NoSpellLeapTargetFactFields),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    meleeAttackerDistanceRequest: Schema.Struct({
      kind: Schema.Literal("meleeAttackerDistance"),
      attackerId: CombatantId,
      targetId: CombatantId,
    }),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    phantasmReachRequest: Schema.Struct(PhantasmReachRequestFields),
    ...BattleDamageTakenReactionRequestsFields,
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    illusoryImageMoveRequest: Schema.Struct(IllusoryImageMoveRequestFields),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    linkedEffectSeparation: Schema.Struct({
      kind: Schema.Literal("linkedEffectCreaturesDistance"),
      casterId: CombatantId,
      targetId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      maxDistanceFeet: MovementFeet,
    }),
    requiresTableSpatialFact: Schema.Literal(true),
    requiresKnownWillingTargets: Schema.optionalKey(Schema.Literal(true)),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetSpatialFacts"),
    spellBeingCast: Schema.Struct({
      casterId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      castLevel: Schema.Finite,
      components: Schema.Array(Schema.Literals(["V", "S", "M"])),
    }),
    spellCastReactionRequests: Schema.NonEmptyArray(
      Schema.Struct({
        kind: Schema.Literal("spellCasterWithinReactionRange"),
        reactorId: CombatantId,
        casterId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        rangeFeet: MovementFeet,
        requiresVisibleCaster: Schema.Boolean,
      }),
    ),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("areaWindStrength"),
    areaId: BattleAreaId,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("turnConstraintSomaticSpellFailureOutcome"),
    actorId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    failurePercent: SaveGatedTurnConstraintSomaticFailurePercentSchema,
    activeEffectSources: Schema.Array(
      Schema.Struct({
        sourceProcedureRef: BattleProcedureExecutionRef,
        sourceCombatantId: CombatantId,
      }),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("objectTargetChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    requiresTableSpatialFact: Schema.Literal(true),
    spellObjectTargetSpatialFactRequest: Schema.optionalKey(
      Schema.Union([
        Schema.Struct({
          ...SpellObjectTargetSpatialFactRequestFields,
          requiresExactDistance: Schema.optionalKey(Schema.Never),
          requiresEnemyProximityQualification: Schema.optionalKey(Schema.Never),
        }),
        Schema.Struct({
          ...SpellObjectTargetSpatialFactRequestFields,
          requiresExactDistance: Schema.Literal(true),
          requiresEnemyProximityQualification: Schema.Literal(true),
        }),
      ]),
    ),
    targetSpatialFactRequest: Schema.optionalKey(
      Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("spellManufacturedMetalObjectTarget"),
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          rangeFeet: MovementFeet,
          casterCanSeeObject: Schema.Literal(true),
        }),
        Schema.Struct({
          kind: Schema.Literal("spellObjectLightTarget"),
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          maxSize: Schema.Literals(SIZES),
        }),
        Schema.Struct({
          kind: Schema.Literal("spellDistantObjectLightTarget"),
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          rangeFeet: MovementFeet,
          maxSize: Schema.Literals(SIZES),
        }),
        Schema.Struct({
          kind: Schema.Literal("spellTouchedObjectTarget"),
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
        }),
        Schema.Struct({
          kind: Schema.Literal("spellDistantTouchedObjectTarget"),
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          rangeFeet: MovementFeet,
        }),
      ]),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("fallDamageLanding"),
    targetId: CombatantId,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("grantedFlightEndDisposition"),
    targetId: CombatantId,
    fallingCreatureReactionRequests: Schema.optionalKey(
      Schema.NonEmptyArray(
        Schema.Struct({
          kind: Schema.Literal("fallingCreatureMitigationTrigger"),
          reactorId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          rangeFeet: MovementFeet,
        }),
      ),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("wildShapeEquipmentDisposition"),
    actorId: CombatantId,
    formExecutionRef: BattleStatBlockExecutionScopeRef,
    candidates: Schema.Array(WildShapeEquipmentObjectRefSchema),
    cannotFall: Schema.optionalKey(
      Schema.Array(WildShapeEquipmentObjectRefSchema),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("hitPointHealingDistribution"),
    requiresTableSpatialFact: Schema.Literal(true),
    healingPool: Schema.Struct({
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      unitId: Schema.optionalKey(Schema.Never),
      rangeFeet: MovementFeet,
      poolHitPoints: HpSchema,
      perTargetCap: Schema.Literal("halfHitPointMaximum"),
    }),
    targetSpatialFactRequest: Schema.Struct({
      kind: Schema.Literal("magicActionHealingPoolTargetWithinRange"),
      actorId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      rangeFeet: MovementFeet,
    }),
    choices: Schema.Array(CombatantId),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("healingPoolTouch"),
    requiresTableSpatialFact: Schema.Literal(true),
    targetSpatialFactRequest: Schema.Struct(
      UnitFeatureTargetWithinRangeFactRequestFields,
    ),
    healingPool: Schema.Struct({
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      rangeFeet: MovementFeet,
      pointsRemaining: ResourceCount,
      conditionRemovals: Schema.Array(
        Schema.Struct({
          condition: Schema.Literals(ALL_CONDITIONS),
          points: ResourceCount,
        }),
      ),
    }),
    choices: Schema.Array(CombatantId),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("ongoingSpellTargetChoice"),
    requiresTableSpatialFact: Schema.Literal(true),
    casterId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    targetSpatialFactRequest: Schema.Struct({
      kind: Schema.Literal("ongoingSpellTargetWithinRange"),
      casterId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      rangeFeet: MovementFeet,
    }),
    choices: Schema.Array(BattleOngoingSpellTargetSchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("objectContactTargets"),
    objectContact: Schema.Struct({
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      objectId: BattleObjectId,
      rangeFeet: MovementFeet,
      requiresObjectWithinRange: Schema.Boolean,
      requestsHoldingOrWearing: Schema.Literal(true),
    }),
    choices: Schema.Array(CombatantId),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      outcomeTargeting: Schema.Literal("targetList"),
      objectContactSave: Schema.Struct({
        sourceCombatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        objectId: BattleObjectId,
        targetIds: Schema.Array(CombatantId),
      }),
      ability: Schema.Literal("con"),
      dc: DcSourceSchema,
      areaChoices: Schema.Tuple([]),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("objectDropResolution"),
    objectDrop: Schema.Struct({
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      objectId: BattleObjectId,
      targetIds: Schema.Array(CombatantId),
    }),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("frightenedSourceSight"),
    rollerId: CombatantId,
    rollHoleId: BattleHoleIdSchema,
    rollHoleInstanceKey: BattleHoleInstanceKeySchema,
    sourceIds: Schema.Array(CombatantId),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("heldObjectFacts"),
    actorId: CombatantId,
    countedThrownGear: Schema.optionalKey(
      Schema.Array(
        Schema.Struct({
          resourcePoolRef: BattleResourcePoolExecutionRef,
          remaining: ResourceCount,
        }),
      ),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("objectInteractionRuling"),
    actorId: CombatantId,
    objectInteraction: Schema.Literals(OBJECT_INTERACTION_STATES),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("compelledDropPosition"),
    actorId: CombatantId,
    objectId: BattleObjectId,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("weaponDropPosition"),
    actorId: CombatantId,
    objectId: BattleObjectId,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("toolPossessionFacts"),
    actorId: CombatantId,
    toolIds: Schema.Tuple([Schema.Literal("poisoners_kit")]),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("cunningStrikeEndTurnCoverFacts"),
    actorId: CombatantId,
    coverDegrees: Schema.Array(
      Schema.Literals(CUNNING_STRIKE_END_TURN_COVER_DEGREES),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("spawnedCompanionConnection"),
    ownerId: CombatantId,
    companionId: CombatantId,
    rangeFeet: MovementFeet,
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("companionReappearancePlacement"),
    ownerId: CombatantId,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("companionReappearanceInitiative"),
    ownerId: CombatantId,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("weaponAttackDamageEnhancementTargetItem"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    requiresTableItemFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("damageTypeChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.Array(DamageTypeSchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("spellTargetAllocation"),
    ...BattleDamageTakenReactionRequestsFields,
    sourceProcedureRef: BattleProcedureExecutionRef,
    allocationCount: Schema.Finite,
    choices: Schema.Array(CombatantId),
    requiresTableSpatialFact: Schema.Literal(true),
    spellTargetSpatialFactRequest: Schema.Struct({
      casterId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      rangeFeet: MovementFeet,
      visibility: Schema.Literal("requiresSight"),
      asksForCover: Schema.optionalKey(Schema.Literal(true)),
      requiresExactDistance: Schema.optionalKey(Schema.Literal(true)),
      requiresEnemyProximityQualification: Schema.optionalKey(
        Schema.Literal(true),
      ),
      endsReactionIfImpossible: Schema.optionalKey(Schema.Literal(true)),
    }),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("spellTargetList"),
    ...BattleDamageTakenReactionRequestsFields,
    sourceProcedureRef: BattleProcedureExecutionRef,
    procedure: Schema.optionalKey(Schema.Never),
    minTargets: Schema.Literals([0, 1]),
    maxTargets: Schema.Finite,
    spatialTargeting: Schema.Union([
      Schema.Struct({ kind: Schema.Literal("individualTargets") }),
      Schema.Struct({
        kind: Schema.Literal("pointOriginSphere"),
        radiusFeet: MovementFeet,
      }),
    ]),
    choices: Schema.Array(CombatantId),
    requiresTableSpatialFact: Schema.Literal(true),
    spellTargetSpatialFactRequest: Schema.optionalKey(
      Schema.Struct({
        casterId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        rangeFeet: MovementFeet,
        visibility: Schema.Literals([
          "requiresSight",
          "notSpecifiedByProcedure",
        ]),
        asksForCover: Schema.optionalKey(Schema.Literal(true)),
        requiresExactDistance: Schema.optionalKey(Schema.Literal(true)),
        requiresEnemyProximityQualification: Schema.optionalKey(
          Schema.Literal(true),
        ),
      }),
    ),
    requiresKnownWillingTargets: Schema.optionalKey(Schema.Literal(true)),
    targetHearingFactRequest: Schema.optionalKey(
      Schema.Struct({
        kind: Schema.Literal("spellTargetHearsAndUnderstandsCaster"),
        casterId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
      }),
    ),
    requiresCasterAmongTargets: Schema.optionalKey(Schema.Literal(true)),
    targetSpatialFactRequest: Schema.optionalKey(
      Schema.Struct({
        kind: Schema.Literal("fallingCreatureTargetWithinRange"),
        casterId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        rangeFeet: MovementFeet,
      }),
    ),
    relationshipFactRequest: Schema.optionalKey(
      BattleSpellTargetListRelationshipFactRequestSchema,
    ),
    targetSightRequest: Schema.optionalKey(BattleTargetSightRequestSchema),
    sphereTargetsFactRequest: Schema.optionalKey(
      Schema.Struct({
        kind: Schema.Literal("spellTargetsInPointOriginSphere"),
        casterId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        radiusFeet: MovementFeet,
      }),
    ),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("attackRoll"),
      attack: SupportedAttackActionOptionSchema,
      attackBonus: AttackBonus,
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
      ...BattleD20RollModifierTermsField,
      forfeitsAdvantage: Schema.optionalKey(Schema.Literal(true)),
      relationshipFactRequest: Schema.optionalKey(
        BattleAttackRollRelationshipFactRequestSchema,
      ),
    },
    mergeBattleHoleFieldPairs(
      mergeBattleHoleFieldPairs(
        {
          labeled: {},
          mechanical: { attack: MechanicalSupportedAttackActionOptionSchema },
        },
        AttackRollFeatureActivationFields,
      ),
      mergeBattleHoleFieldPairs(
        AttackRollMissToHitReplacementFields,
        mergeBattleHoleFieldPairs(
          D20TestRerollHoleOptionsFields,
          BardicInspirationDieHoleOptionsFields,
        ),
      ),
    ),
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("attackRoll"),
      attackBonus: AttackBonus,
      sourceProcedureRef: BattleProcedureExecutionRef,
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
      ...BattleD20RollModifierTermsField,
    },
    mergeBattleHoleFieldPairs(
      mergeBattleHoleFieldPairs(
        AttackRollFeatureActivationFields,
        AttackRollMissToHitReplacementFields,
      ),
      mergeBattleHoleFieldPairs(
        SpellAttackRerollHoleOptionsFields,
        mergeBattleHoleFieldPairs(
          D20TestRerollHoleOptionsFields,
          BardicInspirationDieHoleOptionsFields,
        ),
      ),
    ),
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      attack: SupportedAttackActionOptionSchema,
      critical: Schema.Boolean,
      damageDice: Schema.Struct({
        groups: Schema.Array(
          Schema.Struct({
            dice: DiceExprSchema.fields.dice,
            dieSize: DiceExprSchema.fields.dieSize,
          }),
        ),
      }),
      attackDamageRiders: Schema.optionalKey(
        Schema.Array(
          Schema.Struct({
            attackerId: CombatantId,
            procedureRef: BattleProcedureExecutionRef,
            optional: Schema.Boolean,
            damage: Schema.Struct({
              dice: Schema.Finite,
              dieSize: Schema.Finite,
              damageType: DamageTypeSchema,
            }),
          }),
        ),
      ),
      spellWeaponDamageRiders: Schema.optionalKey(
        Schema.Array(SpellAttackDamageComponentSchema),
      ),
      spellTargetDamageRiders: Schema.optionalKey(
        Schema.Array(SpellTargetDamageRiderSchema),
      ),
      weaponDamageDiceRollChoiceProcedureRefs: Schema.optionalKey(
        Schema.Array(BattleProcedureExecutionRef),
      ),
      attackDamageDieFloorChoiceProcedureRefs: Schema.optionalKey(
        Schema.NonEmptyArray(BattleProcedureExecutionRef),
      ),
    },
    mergeBattleHoleFieldPairs(
      {
        labeled: {},
        mechanical: { attack: MechanicalSupportedAttackActionOptionSchema },
      },
      mergeBattleHoleFieldPairs(
        AttackDamageAbilityModifierChoiceHoleFields,
        SpellDamageRollAbilityModifierHoleOptionsFields,
      ),
    ),
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      critical: Schema.Boolean,
      sourceProcedureRef: BattleProcedureExecutionRef,
      allocatedDamageDice: Schema.optionalKey(Schema.Never),
      spellTargetDamageRiders: Schema.optionalKey(
        Schema.Array(SpellTargetDamageRiderSchema),
      ),
    },
    mergeBattleHoleFieldPairs(
      SpellDamageRerollHoleOptionsFields,
      SpellDamageRollAbilityModifierHoleOptionsFields,
    ),
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      critical: Schema.Boolean,
      sourceProcedureRef: BattleProcedureExecutionRef,
      allocatedDamageDice: Schema.Struct({
        groups: Schema.Array(
          Schema.Struct({
            targetId: CombatantId,
            dice: PositiveIntegerSchema,
            dieSize: PositiveIntegerSchema,
          }),
        ),
      }),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      grantedAreaSaveDamageAction: Schema.Struct({
        sourceCombatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        damageType: DamageTypeSchema,
        expr: Schema.Struct({
          dice: PositiveIntegerSchema,
          dieSize: GrantedAreaSaveDamageDieSizeSchema,
        }),
      }),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      glyphExplosiveRune: Schema.Struct({
        sourceCombatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        effectRef: BattleEffectExecutionRef,
        damage: Schema.Struct({
          expr: DiceExprSchema,
        }),
      }),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    spellDamageReduction: Schema.Struct({
      effectRef: BattleEffectExecutionRef,
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      targetId: CombatantId,
      damageType: DamageTypeSchema,
      amount: Schema.Struct({
        dice: Schema.Literal(1),
        dieSize: Schema.Literal(4),
      }),
    }),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    sourceDamageRollPenalty: Schema.Struct({
      effectRef: BattleEffectExecutionRef,
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      affectedCombatantId: CombatantId,
      damageRollHoleId: BattleHoleIdSchema,
      amount: Schema.Struct({
        dice: Schema.Literal(1),
        dieSize: Schema.Literal(8),
      }),
    }),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    duplicateHitInterceptionRoll: Schema.Struct({
      targetId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      remainingDuplicates: Schema.Literals(
        DUPLICATE_HIT_INTERCEPTION_DUPLICATE_COUNTS,
      ),
      dieSize: Schema.Literal(DUPLICATE_HIT_INTERCEPTION_DIE_SIZE),
      successAtLeast: Schema.Literal(
        DUPLICATE_HIT_INTERCEPTION_SUCCESS_AT_LEAST,
      ),
    }),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    rolledTurnBehavior: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      roll: RolledTurnBehaviorRollSchema,
    }),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      spellTurnStartDamage: BattleSpellTurnStartDamageSourceSchema,
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      spellTurnEndDamage: BattleSpellTurnEndDamageSourceSchema,
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    turnEndEtherealPhase: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      roll: TurnEndEtherealPhaseRollSchema,
    }),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    woundHitPointLoss: Schema.Struct({
      targetId: CombatantId,
      effectRef: BattleEffectExecutionRef,
      expr: DiceExprSchema,
    }),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      meleeHitRetaliatoryDamage: Schema.Struct({
        ...BattleProcedureSourceSchema,
        damage: SpellTurnDamageSchema,
      }),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      phantasmDamage: Schema.Struct({
        ...BattleProcedureSourceSchema,
        damage: SpellTurnDamageSchema,
      }),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      movableZone: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "endsTurnWithinFiveFeetOfSphere",
          "rammedBySphere",
        ]),
        damage: SpellTurnDamageSchema,
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      movableZone: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "appearsInArea",
          "areaMovesIntoSpace",
          "entersArea",
          "endsTurnInArea",
        ]),
        damage: SpellTurnDamageSchema,
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      areaMovementDistanceDamage: Schema.Struct({
        targetId: CombatantId,
        effectRef: BattleEffectExecutionRef,
        sourceProcedureRef: BattleProcedureExecutionRef,
        sourceCombatantId: CombatantId,
        areaId: BattleAreaId,
        distanceFeet: MovementFeet,
        damage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: Schema.Literal("piercing"),
        }),
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      persistentAreaSaveDamage: Schema.Struct({
        topology: Schema.Literal("stationary"),
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "appearsInArea",
          "entersArea",
          "endsTurnInArea",
        ]),
        damage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: Schema.Literals(["piercing", "bludgeoning", "fire"]),
        }),
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      persistentAreaSaveDamage: Schema.Struct({
        topology: Schema.Literal("translating"),
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "appearsInArea",
          "movesIntoSpace",
          "entersArea",
          "endsTurnInArea",
        ]),
        damage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: Schema.Literal("poison"),
        }),
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      persistentAreaSaveDamage: Schema.Struct({
        topology: Schema.Literal("casterMoveReposition"),
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "movesIntoSpace",
          "entersArea",
          "endsTurnInArea",
        ]),
        damage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: DamageTypeSchema,
        }),
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      persistentAreaSaveDamage: Schema.Struct({
        topology: Schema.Literal("originAttached"),
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "movesIntoSpace",
          "entersArea",
          "endsTurnInArea",
        ]),
        damage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: DamageTypeSchema,
        }),
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("rolledDice"),
      persistentAreaSaveDamage: Schema.Struct({
        topology: Schema.Literal("sourceTurnStrike"),
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        damage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: DamageTypeSchema,
        }),
      }),
      critical: Schema.Literal(false),
    },
    SpellDamageRollWithCursesHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    persistentAreaSaveDamage: Schema.Struct({
      topology: Schema.Literal("spatialManifestation"),
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      trigger: Schema.Literals(["entersArea", "startsTurnInArea"]),
      damage: Schema.Struct({
        amount: PositiveIntegerSchema,
        damageType: DamageTypeSchema,
      }),
    }),
    critical: Schema.Literal(false),
    spellTargetDamageRiders: Schema.Array(SpellCurseDamageRiderSchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("skillChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.Array(Schema.Literals(BATTLE_SURFACE_SKILLS)),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("abilityChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.Array(AbilitySchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("targetAbilityChoices"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.Array(AbilitySchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("conditionChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("temporaryAbilityCheckRollModeActiveEffectCount"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    maximumActiveOneMinuteEffects: Schema.Literal(
      TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS,
    ),
    requiresTableSpellEffectCount: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("compelledBehaviorOptionChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.Array(Schema.Literals(COMPELLED_BEHAVIOR_OPTIONS)),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("spellCurseChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.NonEmptyArray(SpellCurseSchema),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("spellShapeShiftFormChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.NonEmptyArray(
      Schema.Struct({
        statBlockId: StatBlockId,
        challengeRating: ChallengeRatingSchema,
      }),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("selfTransformationModeChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    choices: Schema.NonEmptyArray(
      Schema.Literals(SELF_TRANSFORMATION_MODE_KINDS),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("movableLightPlacement"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    mode: Schema.Literals(["cast", "reposition"]),
    form: Schema.Literals(["separateLights", "combinedMediumForm"]),
    activeLightIds: Schema.Array(BattleMovableLightId),
    rangeFeet: MovementFeet,
    maxMoveFeet: MovementFeet,
    spacingFeet: MovementFeet,
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("spellAreaChoice"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    requiresCasterSight: Schema.optionalKey(Schema.Literal(true)),
    casterMayExcludeAreas: Schema.optionalKey(Schema.Literal(true)),
    area: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("pointOriginSphere"),
        radiusFeet: MovementFeet,
      }),
      Schema.Struct({
        kind: Schema.Literal("pointOrObjectOriginSphere"),
        radiusFeet: MovementFeet,
      }),
      Schema.Struct({
        kind: Schema.Literal("pointOriginSphereDiameter"),
        diameterFeet: MovementFeet,
      }),
      Schema.Struct({
        kind: Schema.Literal("pointOriginCylinder"),
        radiusFeet: MovementFeet,
        heightFeet: MovementFeet,
      }),
      Schema.Struct({
        kind: Schema.Literal("creatureTypeWardedCylinder"),
        radiusFeet: MovementFeet,
        heightFeet: MovementFeet,
        rangeFeet: MovementFeet,
        creatureTypeChoices: Schema.NonEmptyArray(
          Schema.Literals(CREATURE_TYPES),
        ),
      }),
      Schema.Struct({
        kind: Schema.Literal("visibleSpotCube"),
        sideFeet: MovementFeet,
        rangeFeet: MovementFeet,
      }),
      Schema.Struct({
        kind: Schema.Literal("pointOriginCube"),
        sideFeet: MovementFeet,
      }),
      Schema.Struct({
        kind: Schema.Literal("pointOriginGroundSquare"),
        sideFeet: MovementFeet,
      }),
      PointOriginWallTargetingSchema,
      PointOriginDeflectingWallTargetingSchema,
      Schema.Struct({
        kind: Schema.Literal("selfOriginEmanation"),
        radiusFeet: MovementFeet,
      }),
      Schema.Struct({
        kind: Schema.Literal("unoccupiedSpaceOriginEmanation"),
        occupantSize: Schema.optionalKey(Schema.Literal("large")),
        radiusFeet: MovementFeet,
      }),
    ]),
    spellCreatedDarknessOverlapChoices: Schema.optionalKey(
      Schema.NonEmptyArray(
        Schema.Struct({
          effectRef: BattleEffectExecutionRef,
          areaId: BattleAreaId,
        }),
      ),
    ),
    spellCreatedLightOverlapChoices: Schema.optionalKey(
      Schema.NonEmptyArray(
        Schema.Struct({
          effectRef: BattleEffectExecutionRef,
          attachment: BattleLightEmitterAttachmentSchema,
        }),
      ),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("teleportDestination"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    actorId: CombatantId,
    destinationKind: Schema.Literals(BATTLE_ARRIVAL_SPACE_KINDS),
    maxDistanceFeet: MovementFeet,
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("summonedCreaturePlacement"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    summonerId: CombatantId,
    rangeFeet: MovementFeet,
    requiresCasterSight: Schema.optionalKey(Schema.Literal(true)),
    forms: Schema.NonEmptyArray(
      Schema.Struct({
        ...SPELL_SUMMONING_FORM_FIELDS,
        initiativeModifier: Schema.optionalKey(IntegerSchema),
      }),
    ),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("reanimatedCreatures"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    summonerId: CombatantId,
    rangeFeet: MovementFeet,
    maxCreatures: PositiveIntegerSchema,
    forms: Schema.NonEmptyArray(
      Schema.Struct({
        ...SPELL_REANIMATION_FORM_FIELDS,
        initiativeModifier: IntegerSchema,
        ammunitionKinds: Schema.Array(AmmunitionKindSchema),
      }),
    ),
    bodyChoices: Schema.Array(CombatantId),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("summonedCreatureOrders"),
    summonerId: CombatantId,
    creatureChoices: Schema.NonEmptyArray(
      Schema.Struct({
        combatantId: CombatantId,
        withinFeet: MovementFeet,
        orders: Schema.Literals(SUMMONED_CREATURE_ORDERS_STATUSES),
      }),
    ),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    ...BattleDamageTakenReactionRequestsFields,
    kind: Schema.Literal("accompaniedTeleportation"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    actorId: CombatantId,
    maxDistanceFeet: MovementFeet,
    companion: Schema.Struct({
      withinFeet: MovementFeet,
      arrivesWithinFeet: MovementFeet,
      choices: Schema.Array(CombatantId),
    }),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("spatialMeleeSpellAttackProxyPosition"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    mode: Schema.Literals(["cast", "reposition"]),
    maxDistanceFeet: MovementFeet,
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      spellTurnStartSave: Schema.Struct({
        targetId: CombatantId,
        effectRef: BattleEffectExecutionRef,
        sourceProcedureRef: BattleProcedureExecutionRef,
        sourceCombatantId: CombatantId,
        save: SpellTurnStartSaveSchema,
      }),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaChoices: Schema.Tuple([]),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      directionalPersistentArea: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        directionId: BattleLineDirectionId,
        trigger: Schema.Literal("endsTurnInLine"),
        save: Schema.Struct({
          ability: Schema.Literal("str"),
          dc: DcSourceSchema,
        }),
        pushDistanceFeet: MovementFeet,
      }),
      ability: Schema.Literal("str"),
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("directionalPersistentAreaDirectionChoice"),
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    effectRef: BattleEffectExecutionRef,
    areaId: BattleAreaId,
    directionId: BattleLineDirectionId,
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("directedMoveDirectionChoice"),
    sourceCombatantId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    targetIds: Schema.NonEmptyArray(CombatantId),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      conditionDirectedMoveSave: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        conditions: Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
        save: SpellConditionRepeatSaveSchema,
      }),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      conditionEndTurnSave: ConditionEndTurnSaveSchema,
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      conditionCountedEndTurnSave: Schema.Struct({
        ...BattleProcedureSourceSchema,
        conditions: Schema.NonEmptyArray(Schema.Literals(ALL_CONDITIONS)),
        save: SpellConditionRepeatSaveSchema,
        successes: Schema.Finite,
        failures: Schema.Finite,
        successThreshold: Schema.Finite,
        failureThreshold: Schema.Finite,
      }),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      abilityD20TestRollModeEndTurnSave: Schema.Struct({
        ...BattleProcedureSourceSchema,
        affectedAbility: Schema.Union([
          AbilitySchema,
          Schema.Literal("attackRollsAndAbilityChecks"),
        ]),
        save: SpellConditionRepeatSaveSchema,
      }),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      movableZone: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "endsTurnWithinFiveFeetOfSphere",
          "rammedBySphere",
        ]),
        save: Schema.Struct({
          ability: Schema.Literal("dex"),
          dc: DcSourceSchema,
        }),
      }),
      ability: Schema.Literal("dex"),
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(
        Schema.Struct({
          targetId: CombatantId,
          rollMode: Schema.Literals(ATTACK_ROLL_MODES),
        }),
      ),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      movableZone: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
        trigger: Schema.Literals([
          "appearsInArea",
          "areaMovesIntoSpace",
          "entersArea",
          "endsTurnInArea",
        ]),
        save: Schema.Struct({
          ability: Schema.Literal("con"),
          dc: DcSourceSchema,
        }),
      }),
      ability: Schema.Literal("con"),
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(
        Schema.Struct({
          targetId: CombatantId,
          rollMode: Schema.Literals(ATTACK_ROLL_MODES),
        }),
      ),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("movableZoneRamMovement"),
    movableZone: Schema.Struct({
      ...BattleProcedureSourceSchema,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      maxMoveFeet: MovementFeet,
    }),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("movableZoneRepositionMovement"),
    movableZone: Schema.Struct({
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      maxMoveFeet: MovementFeet,
      destination: Schema.optionalKey(
        Schema.Literal("unoccupiedSpaceCasterSees"),
      ),
    }),
    requiresTableSpatialFact: Schema.Literal(true),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      creatureTypeWardedAreaCrossing: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        areaId: BattleAreaId,
      }),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      protectionRelevantEffectSave: Schema.Struct({
        ...BattleProcedureSourceSchema,
        effectRef: BattleEffectExecutionRef,
        relevantEffect: Schema.Literals([
          "charmed",
          "frightened",
          "possession",
        ]),
        save: SpellConditionRepeatSaveSchema,
      }),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaChoices: EmptySpellAreaChoicesSchema,
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      areaInput: Schema.Struct({
        kind: Schema.Literals(["areaMembership", "visiblePointSphereArea"]),
        originAnchorId: CombatantId,
      }),
      grantedAreaSaveDamageAction: Schema.Struct({
        sourceCombatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        area: GrantedAreaSaveDamageActionAreaSchema,
      }),
      ability: Schema.Literal(GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS.ability),
      dc: DcSourceSchema,
      areaChoices: Schema.Array(BattleSpellAreaChoiceSchema),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      glyphExplosiveRune: Schema.Struct({
        sourceCombatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        effectRef: BattleEffectExecutionRef,
      }),
      ability: Schema.Literal("dex"),
      dc: DcSourceSchema,
      targetIds: Schema.Array(CombatantId),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleSpellSavingThrowOutcomeHoleFieldsSchema,
      outcomeTargeting: Schema.Literals(["singleTarget", "targetList"]),
      areaInput: Schema.optionalKey(Schema.Never),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleSpellSavingThrowOutcomeHoleFieldsSchema,
      outcomeTargeting: Schema.Literal("area"),
      areaInput: BattleSpellAreaInputRequestSchema,
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      statBlockAttackHitSave: Schema.Struct({
        ...BattleExecutionSourceSchema,
        elvesAreUnaffected: Schema.optionalKey(Schema.Literal(true)),
        failureByFiveOrMoreIsWorse: Schema.optionalKey(Schema.Literal(true)),
      }),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      targetIds: Schema.Array(CombatantId),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaInput: UnitFeatureAreaInputRequestSchema,
      targetSpatialFactRequest: Schema.optionalKey(Schema.Never),
      targetIds: Schema.Array(CombatantId),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      ...BattleDamageTakenReactionRequestsFields,
      kind: Schema.Literal("savingThrowOutcome"),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaInput: UnitFeatureLineToTargetAreaInputRequestSchema,
      targetSpatialFactRequest: Schema.optionalKey(Schema.Never),
      targetIds: Schema.Array(CombatantId),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      ...BattleDamageTakenReactionRequestsFields,
      kind: Schema.Literal("savingThrowOutcome"),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaInput: UnitFeaturePointOriginSphereAreaInputRequestSchema,
      ...BattleDamageTakenReactionRequestsFields,
      targetSpatialFactRequest: Schema.optionalKey(Schema.Never),
      targetIds: Schema.Array(CombatantId),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaInput: Schema.optionalKey(Schema.Never),
      targetSpatialFactRequest: Schema.Union([
        Schema.Struct(UnitFeatureVisibleTargetFactRequestFields),
        Schema.Struct(UnitFeatureTargetWithinRangeFactRequestFields),
      ]),
      targetSightRequest: Schema.optionalKey(BattleTargetSightRequestSchema),
      targetIds: Schema.Array(CombatantId),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("savingThrowOutcome"),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      areaInput: Schema.optionalKey(Schema.Never),
      targetSpatialFactRequest: Schema.optionalKey(Schema.Never),
      targetIds: Schema.Array(CombatantId),
      targetRollModes: Schema.Array(BattleSavingThrowRollModeProjectionSchema),
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      targetAutomaticFailures: Schema.Array(
        BattleSavingThrowAutomaticFailureProjectionSchema,
      ),
      targetAutomaticSuccesses: Schema.optionalKey(
        Schema.NonEmptyArray(CombatantId),
      ),
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedUnqualifiedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("rolledDice"),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("heroicInspirationDamageDieDecision"),
    dice: Schema.NonEmptyArray(
      Schema.Struct({
        ...DamageDiePositionFields,
        dieSize: DamageDieSidesSchema,
        face: DieRollResultSchema,
      }),
    ),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("heroicInspirationDamageDieReplacement"),
    position: DamageDiePositionSchema,
    dieSize: DamageDieSidesSchema,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("unitFeatureDecision"),
    choices: Schema.Union([
      Schema.Tuple([Schema.Literal("use"), Schema.Literal("decline")]),
      Schema.Tuple([
        Schema.Literal(BONUS_ACTION_HEALING_MOVEMENT_ORDER_CHOICES[0]),
        Schema.Literal(BONUS_ACTION_HEALING_MOVEMENT_ORDER_CHOICES[1]),
      ]),
      Schema.Tuple([
        Schema.Literal(TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES[0]),
        Schema.Literal(TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES[1]),
        Schema.Literal(TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES[2]),
        Schema.Literal(TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES[3]),
      ]),
      Schema.Tuple([
        Schema.Literal(RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES[0]),
        Schema.Literal(RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES[1]),
        Schema.Literal(RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES[2]),
      ]),
    ]),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("deathSavingThrow"),
      combatantId: CombatantId,
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
      ...BattleD20RollModifierTermsField,
    },
    DeathSavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("statBlockRechargeRoll"),
    combatantId: CombatantId,
    rechargeTargets: Schema.Array(BattleResourcePoolExecutionRef),
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("concentrationSavingThrow"),
      damageOccurrence: BattleDamageOccurrenceSourceSchema,
      combatantId: CombatantId,
      dc: DifficultyClass,
      damageAmount: DamageAmount,
      targetBonuses: Schema.Array(BattleSavingThrowBonusProjectionSchema),
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleMovementHoleCommonFieldsSchema,
    carriedCreature: Schema.optionalKey(
      Schema.Struct({
        combatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
      }),
    ),
    brutalStrikeForcefulBlow: Schema.optionalKey(Schema.Never),
  }),
  pairedBattleHoleMember({
    ...BattleMovementHoleCommonFieldsSchema,
    brutalStrikeForcefulBlow: BattleBrutalStrikeForcefulBlowMovementFactSchema,
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("controlledVerticalSuspensionAltitudeChange"),
    effectRef: BattleEffectExecutionRef,
    actorId: CombatantId,
    targetId: CombatantId,
    maxDistanceFeet: MovementFeet,
    directions: Schema.Array(Schema.Literals(["up", "down"])),
    targetRangeFactRequest: Schema.Struct({
      kind: Schema.Literal("controlledVerticalSuspensionTargetWithinRange"),
      effectRef: BattleEffectExecutionRef,
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      targetId: CombatantId,
      rangeFeet: MovementFeet,
    }),
  }),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("controlledVerticalSuspensionInitialRise"),
    actorId: CombatantId,
    targetId: CombatantId,
    maxDistanceFeet: MovementFeet,
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("abilityCheck"),
      ability: AbilitySchema,
      skill: Schema.Literals(BATTLE_SURFACE_SKILLS),
      dc: DifficultyClass,
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
      ...BattleAbilityCheckAbilitySubstitutionsField,
      ...BattleD20RollModifierTermsField,
      helperReachRequest: Schema.optionalKey(
        BattleAbilityCheckSpatialFactSchema,
      ),
    },
    mergeBattleHoleFieldPairs(
      D20TestDieMinimumHoleOptionFields,
      AbilityCheckAfterRollHoleOptionsFields,
    ),
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("spellcastingAbilityCheck"),
      dc: DifficultyClass,
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
      ...BattleD20RollModifierTermsField,
      spellcastingAbilityCheck: Schema.Union([
        Schema.Struct({
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          target: Schema.Struct({
            kind: Schema.Literal("magicalEffect"),
            effect: BattleOngoingSpellOccurrenceRefSchema,
          }),
          checkedOccurrence: Schema.optionalKey(Schema.Never),
          contestedSpellLevel: BattleSpellEffectLevel,
        }),
        Schema.Struct({
          casterId: CombatantId,
          sourceProcedureRef: BattleProcedureExecutionRef,
          target: Schema.Union([
            BattleOngoingSpellCombatantTargetSchema,
            BattleOngoingSpellObjectTargetSchema,
          ]),
          checkedOccurrence: Schema.Struct({
            ownerId: CombatantId,
            effect: BattleOngoingSpellOccurrenceRefSchema,
            target: Schema.optionalKey(Schema.Never),
          }),
          contestedSpellLevel: BattleSpellEffectLevel,
        }),
      ]),
    },
    AbilityCheckAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("grappleOutcome"),
      actorId: CombatantId,
      targetId: CombatantId,
      dc: DifficultyClass,
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
      mode: Schema.Literal("grappleSave"),
      targetSavingThrowChoices:
        BattleStrengthOrDexteritySavingThrowChoicesSchema,
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMember({
    ...BattleHoleBaseFieldsSchema,
    kind: Schema.Literal("grappleOutcome"),
    actorId: CombatantId,
    targetId: CombatantId,
    dc: DifficultyClass,
    relationshipFactRequest: Schema.optionalKey(
      BattleSavingThrowRelationshipFactRequestSchema,
    ),
    mode: Schema.Literal("escapeCheck"),
    rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
    ...BattleAbilityCheckAbilitySubstitutionsField,
    ...BattleD20RollModifierTermsField,
  }),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("shoveOutcome"),
      actorId: CombatantId,
      targetId: CombatantId,
      dc: DifficultyClass,
      relationshipFactRequest: Schema.optionalKey(
        BattleSavingThrowRelationshipFactRequestSchema,
      ),
      targetSavingThrowChoices:
        BattleStrengthOrDexteritySavingThrowChoicesSchema,
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("targetingSaveInterdictionOutcome"),
      ...BattleDamageTakenReactionRequestsFields,
      sourceProcedureRef: BattleProcedureExecutionRef,
      triggeringProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      wardedCombatantId: CombatantId,
      triggeringCombatantId: CombatantId,
      triggeringTargetEventId: BattleHoleIdSchema,
      ability: Schema.Literal("wis"),
      dc: DcSourceSchema,
      choices: Schema.Array(CombatantId),
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
      automaticSuccess: Schema.optionalKey(Schema.Literal(true)),
      ...BattleD20RollModifierTermsField,
      replacementTargetKind: Schema.Literal("attackRoll"),
      attack: Schema.optionalKey(
        Schema.Struct(BattleAttackTargetRequestFields),
      ),
      relationshipFactRequest: Schema.optionalKey(
        Schema.Struct({
          kind: Schema.Literal("attackRollTargetIsEnemy"),
          attackerId: CombatantId,
        }),
      ),
      ...SpellTargetFactRequestField,
      targetSpatialFactRequest: Schema.optionalKey(
        Schema.Union([
          ForceTargetFactRequestSchema,
          CleaveSecondTargetFactRequestSchema,
          HordeBreakerSecondTargetFactRequestSchema,
          SpawnedCompanionTouchTargetFactRequestSchema,
        ]),
      ),
      spellAttackFactRequests: Schema.optionalKey(
        SpellAttackFactRequestsSchema,
      ),
      spellLeapTargetSpatialFactRequest: Schema.optionalKey(
        Schema.Struct({
          previousTargetId: CombatantId,
          rangeFeet: MovementFeet,
        }),
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("targetingSaveInterdictionOutcome"),
      ...BattleDamageTakenReactionRequestsFields,
      sourceProcedureRef: BattleProcedureExecutionRef,
      triggeringProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      wardedCombatantId: CombatantId,
      triggeringCombatantId: CombatantId,
      triggeringTargetEventId: BattleHoleIdSchema,
      ability: Schema.Literal("wis"),
      dc: DcSourceSchema,
      choices: Schema.Array(CombatantId),
      rollMode: Schema.optionalKey(Schema.Literals(ATTACK_ROLL_MODES)),
      automaticSuccess: Schema.optionalKey(Schema.Literal(true)),
      ...BattleD20RollModifierTermsField,
      replacementTargetKind: Schema.Literal("nonAttack"),
      ...SpellTargetFactRequestField,
      targetSpatialFactRequest: Schema.optionalKey(
        SpawnedCompanionTouchTargetFactRequestSchema,
      ),
    },
    SavingThrowAfterRollHoleOptionsFields,
  ),
  pairedBattleHoleMemberWithFields(
    {
      ...BattleHoleBaseFieldsSchema,
      kind: Schema.Literal("attackDamageDisposition"),
      damageOccurrence: BattleDamageOccurrenceSourceSchema,
      attackerId: Schema.optionalKey(CombatantId),
      targetId: CombatantId,
    },
    AttackDamageDispositionChoiceFields,
  ),
] as const;

const [
  BattleInterruptDecisionHolePayloadMemberFromTuple,
  FirstBattleHolePayloadMember,
  ...RemainingBattleHolePayloadMembers
] = BattleHolePayloadMembers;
const BattleHolePayloadUnionSchema = Schema.Union([
  BattleInterruptDecisionHolePayloadMemberFromTuple.labeled,
  FirstBattleHolePayloadMember.labeled,
  ...RemainingBattleHolePayloadMembers.map(({ labeled }) => labeled),
  ...GenericSavingThrowHolePayloadMembers,
  DirectionalPersistentAreaDirectionChoiceHolePayloadMember,
  DirectedMoveDirectionChoiceHolePayloadMember,
  ...AdditionalStructuralHolePayloadMembers.map(({ labeled }) => labeled),
]);

const BattleHolePayloadSchema = exhaustiveBattleHoleSchema(
  BattleHolePayloadUnionSchema,
  (hole) => hole,
  (field) => field,
);

export const BattleHoleSchema: Schema.Codec<
  BattleHole,
  SnapshotEncoded<BattleHole>,
  never,
  never
> = exactCodec<BattleHole, SnapshotEncoded<BattleHole>>()(
  BattleHolePayloadSchema.pipe(Schema.annotate({ identifier: "BattleHole" })),
);

const BattleOrdinaryHolePayloadUnionSchema = Schema.Union([
  FirstBattleHolePayloadMember.labeled,
  ...RemainingBattleHolePayloadMembers.map(({ labeled }) => labeled),
  ...GenericSavingThrowHolePayloadMembers,
  DirectionalPersistentAreaDirectionChoiceHolePayloadMember,
  DirectedMoveDirectionChoiceHolePayloadMember,
  ...AdditionalStructuralHolePayloadMembers.map(({ labeled }) => labeled),
]);
export const BattleOrdinaryHoleSchema: Schema.Codec<
  BattleOrdinaryHole,
  SnapshotEncoded<BattleOrdinaryHole>,
  never,
  never
> = exactCodec<BattleOrdinaryHole, SnapshotEncoded<BattleOrdinaryHole>>()(
  BattleOrdinaryHolePayloadUnionSchema.pipe(
    Schema.annotate({ identifier: "BattleOrdinaryHole" }),
  ),
);

const [
  FirstBattleMechanicalOrdinaryHoleMember,
  ...RemainingBattleMechanicalOrdinaryHoleMembers
] = [
  FirstBattleHolePayloadMember,
  ...RemainingBattleHolePayloadMembers,
] as const;
const BattleMechanicalOrdinaryHoleCodecSchema = Schema.Union([
  FirstBattleMechanicalOrdinaryHoleMember.mechanical,
  ...RemainingBattleMechanicalOrdinaryHoleMembers.map(
    ({ mechanical }) => mechanical,
  ),
  ...GenericSavingThrowMechanicalHolePayloadMembers,
  mechanicalBattleHoleSchemaFromLabeled(
    DirectionalPersistentAreaDirectionChoiceHolePayloadMember,
  ),
  mechanicalBattleHoleSchemaFromLabeled(
    DirectedMoveDirectionChoiceHolePayloadMember,
  ),
  ...AdditionalStructuralHolePayloadMembers.map(({ mechanical }) => mechanical),
]);
export const BattleMechanicalOrdinaryHoleSchema: typeof BattleMechanicalOrdinaryHoleCodecSchema =
  BattleMechanicalOrdinaryHoleCodecSchema.annotate({
    identifier: "BattleMechanicalOrdinaryHole",
  });
export const BattleMechanicalInterruptDecisionHoleSchema: typeof BattleInterruptDecisionHolePayloadMemberFromTuple.mechanical =
  BattleInterruptDecisionHolePayloadMemberFromTuple.mechanical.annotate({
    identifier: "BattleMechanicalInterruptDecisionHole",
  });
type BattleMechanicalHoleCodec = Schema.Union<
  readonly [
    typeof BattleMechanicalInterruptDecisionHoleSchema,
    typeof BattleMechanicalOrdinaryHoleSchema,
  ]
>;
export const BattleMechanicalHoleSchema: BattleMechanicalHoleCodec =
  Schema.Union([
    BattleMechanicalInterruptDecisionHoleSchema,
    BattleMechanicalOrdinaryHoleSchema,
  ]).annotate({ identifier: "BattleMechanicalHole" });

const BattleDieRollResultSchema = DieRollResultSchema;

const BattleD6RollResultSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 6 })),
  Schema.brand("PositiveInteger"),
  Schema.brand("DieRollResult"),
  Schema.brand("D6RollResult"),
);

const BattleD20DieRollResultSchema = D20Roll;

const BattleD20TestSingleRollSchema = Schema.Struct({
  tag: Schema.Literal("single"),
  naturalD20: BattleD20DieRollResultSchema,
});

const BattleD20TestMultipleRollSchema = Schema.Struct({
  tag: Schema.Literal("multiple"),
  first: BattleD20DieRollResultSchema,
  second: BattleD20DieRollResultSchema,
  rollMode: Schema.Literals(D20_TEST_MULTIPLE_ROLL_MODES),
});

const BattleD20TestRollSchema = Schema.Union([
  BattleD20TestSingleRollSchema,
  BattleD20TestMultipleRollSchema,
]);

const BattleD20TestRollReplacementSchema = Schema.Struct({
  total: Schema.Number.pipe(Schema.check(Schema.isInt())),
  d20TestRoll: BattleD20TestRollSchema,
});

const BattleD20TestRolledDieRollReplacementSchema = Schema.Struct({
  die: Schema.Literals(D20_TEST_ROLLED_DIE_KEYS),
  result: Schema.Struct({
    ...BattleD20TestRollReplacementSchema.fields,
    d20TestRoll: BattleD20TestMultipleRollSchema,
  }),
});

function battleD20TestRollRerollDecisionSchema<const EffectKind extends string>(
  effectKind: EffectKind,
) {
  return Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("decline"),
      effectKind: Schema.Literal(effectKind),
    }),
    Schema.Struct({
      kind: Schema.Literal("reroll"),
      effectKind: Schema.Literal(effectKind),
      replacement: BattleD20TestRollReplacementSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("rerollRolledDie"),
      effectKind: Schema.Literal(effectKind),
      replacement: BattleD20TestRolledDieRollReplacementSchema,
    }),
  ]);
}

const BattleD20TestNaturalOneRerollDecisionSchema =
  battleD20TestRollRerollDecisionSchema("d20_test_natural_one_reroll");
const BattleHeroicInspirationRerollDecisionSchema =
  battleD20TestRollRerollDecisionSchema(HEROIC_INSPIRATION_REROLL_EFFECT_KIND);
const BattleSpellAttackRerollDecisionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("decline"),
    effectKind: Schema.Literal("missed_spell_attack_reroll"),
  }),
  Schema.Struct({
    kind: Schema.Literal("reroll"),
    effectKind: Schema.Literal("missed_spell_attack_reroll"),
    replacement: BattleD20TestRollReplacementSchema,
  }),
]);

const BattleD20TestRolledDieOutcomeReplacementSchema = Schema.Struct({
  die: Schema.Literals(D20_TEST_ROLLED_DIE_KEYS),
  result: Schema.Struct({
    succeeded: Schema.Boolean,
    d20TestRoll: BattleD20TestMultipleRollSchema,
  }),
});

function battleD20TestOutcomeRerollDecisionSchema<
  const EffectKind extends string,
>(effectKind: EffectKind) {
  return Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("decline"),
      effectKind: Schema.Literal(effectKind),
    }),
    Schema.Struct({
      kind: Schema.Literal("reroll"),
      effectKind: Schema.Literal(effectKind),
      replacement: Schema.Struct({
        succeeded: Schema.Boolean,
        d20TestRoll: BattleD20TestRollSchema,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("rerollRolledDie"),
      effectKind: Schema.Literal(effectKind),
      replacement: BattleD20TestRolledDieOutcomeReplacementSchema,
    }),
  ]);
}

function battleD20TestDieRerollDecisionSchema<const EffectKind extends string>(
  effectKind: EffectKind,
) {
  return Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("decline"),
      effectKind: Schema.Literal(effectKind),
    }),
    Schema.Struct({
      kind: Schema.Literal("reroll"),
      effectKind: Schema.Literal(effectKind),
      replacement: D20Roll,
    }),
  ]);
}

const BattleRolledOutcomeD20TestRerollDecisionsSchema = Schema.NonEmptyArray(
  Schema.Union([
    battleD20TestOutcomeRerollDecisionSchema("d20_test_natural_one_reroll"),
    battleD20TestOutcomeRerollDecisionSchema(
      HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
    ),
    battleD20TestOutcomeRerollDecisionSchema(
      FAILED_SAVING_THROW_REROLL_EFFECT_KIND,
    ),
    Schema.Struct({
      kind: Schema.Literal("decline"),
      effectKind: Schema.Literal(
        FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("reroll"),
      effectKind: Schema.Literal(
        FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
      ),
      reactorId: CombatantId,
      reactorWithinRange: Schema.optionalKey(Schema.Literal(true)),
      replacement: Schema.Struct({
        succeeded: Schema.Boolean,
        d20TestRoll: BattleD20TestRollSchema,
      }),
    }),
  ]),
);

const BattleDeathSavingThrowD20TestRerollDecisionsSchema = Schema.NonEmptyArray(
  Schema.Union([
    battleD20TestDieRerollDecisionSchema("d20_test_natural_one_reroll"),
    battleD20TestDieRerollDecisionSchema(HEROIC_INSPIRATION_REROLL_EFFECT_KIND),
    battleD20TestDieRerollDecisionSchema(
      FAILED_SAVING_THROW_REROLL_EFFECT_KIND,
    ),
  ]),
);

function battleD20TestAddedDieDecisionSchema<const EffectKind extends string>(
  effectKind: EffectKind,
) {
  return Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("decline"),
      effectKind: Schema.Literal(effectKind),
    }),
    Schema.Struct({
      kind: Schema.Literal("addDie"),
      effectKind: Schema.Literal(effectKind),
      dieRoll: BattleDieRollResultSchema,
    }),
  ]);
}

function battleD20TestOutcomeAddedDieDecisionSchema<
  const EffectKind extends string,
>(effectKind: EffectKind) {
  return Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("decline"),
      effectKind: Schema.Literal(effectKind),
    }),
    Schema.Struct({
      kind: Schema.Literal("addDie"),
      effectKind: Schema.Literal(effectKind),
      dieRoll: BattleDieRollResultSchema,
      succeeded: Schema.Boolean,
    }),
  ]);
}

const D20TestFeatureDieDecisionFields = {
  effectKind: Schema.Literal(D20_TEST_FEATURE_DIE_EFFECT_KIND),
  procedureRef: BattleProcedureExecutionRef,
} as const;
const D20TestFeatureDieDeclineSchema = Schema.Struct({
  ...D20TestFeatureDieDecisionFields,
  kind: Schema.Literal("decline"),
});
const D20TestFeatureDieRollFields = {
  ...D20TestFeatureDieDecisionFields,
  kind: Schema.Literal("addDie"),
  dieRoll: BattleDieRollResultSchema,
} as const;
const D20TestFeatureDieDecisionSchema = Schema.Union([
  D20TestFeatureDieDeclineSchema,
  Schema.Struct(D20TestFeatureDieRollFields),
]);
const D20TestOutcomeFeatureDieDecisionSchema = Schema.Union([
  D20TestFeatureDieDeclineSchema,
  Schema.Struct({ ...D20TestFeatureDieRollFields, succeeded: Schema.Boolean }),
]);

const BattleAbilityCheckAddedDieDecisionsSchema = Schema.NonEmptyArray(
  Schema.Union([
    battleD20TestAddedDieDecisionSchema(BARDIC_INSPIRATION_DIE_EFFECT_KIND),
    D20TestFeatureDieDecisionSchema,
  ]),
);

const BattleDeathSavingThrowAddedDieDecisionsSchema = Schema.NonEmptyArray(
  Schema.Union([
    battleD20TestAddedDieDecisionSchema(BARDIC_INSPIRATION_DIE_EFFECT_KIND),
    D20TestFeatureDieDecisionSchema,
  ]),
);

const BattleAttackRollAddedDieDecisionsSchema = Schema.NonEmptyArray(
  battleD20TestAddedDieDecisionSchema(BARDIC_INSPIRATION_DIE_EFFECT_KIND),
);

const BattleRolledOutcomeAddedDieDecisionsSchema = Schema.NonEmptyArray(
  Schema.Union([
    battleD20TestOutcomeAddedDieDecisionSchema(
      BARDIC_INSPIRATION_DIE_EFFECT_KIND,
    ),
    D20TestOutcomeFeatureDieDecisionSchema,
  ]),
);

const BattleAbilityCheckD20TestRerollDecisionsSchema = Schema.NonEmptyArray(
  Schema.Union([
    BattleD20TestNaturalOneRerollDecisionSchema,
    BattleHeroicInspirationRerollDecisionSchema,
  ]),
);

const BattleFailedSavingThrowSuccessField = {
  failedSavingThrowSuccess: Schema.optionalKey(
    Schema.Struct({ kind: Schema.Literals(["decline", "succeed"]) }),
  ),
} as const;
const BattleD20TestRolledOutcomeFields = {
  succeeded: Schema.Boolean,
  d20TestRoll: BattleD20TestRollSchema,
  withoutRoll: Schema.optionalKey(Schema.Never),
  d20TestRerolls: Schema.optionalKey(
    BattleRolledOutcomeD20TestRerollDecisionsSchema,
  ),
  d20TestAddedDice: Schema.optionalKey(
    BattleRolledOutcomeAddedDieDecisionsSchema,
  ),
  ...BattleFailedSavingThrowSuccessField,
} as const;
const BattleD20TestWithoutRollOutcomeFields = {
  succeeded: Schema.Boolean,
  withoutRoll: Schema.Literal(true),
  d20TestRoll: Schema.optionalKey(Schema.Never),
  d20TestRerolls: Schema.optionalKey(Schema.Never),
  d20TestAddedDice: Schema.optionalKey(Schema.Never),
  ...BattleFailedSavingThrowSuccessField,
} as const;
const BattleD20TestRolledOutcomeSchema = Schema.Struct(
  BattleD20TestRolledOutcomeFields,
);
const BattleD20TestWithoutRollOutcomeSchema = Schema.Struct(
  BattleD20TestWithoutRollOutcomeFields,
);
const BattleD20TestOutcomeSchema = Schema.Union([
  BattleD20TestRolledOutcomeSchema,
  BattleD20TestWithoutRollOutcomeSchema,
]);
const BattleGrappleOutcomeValueSchema = Schema.Union([
  BattleD20TestRolledOutcomeSchema,
  BattleD20TestWithoutRollOutcomeSchema,
  Schema.Struct({
    succeeded: Schema.Boolean,
    d20TestRoll: Schema.optionalKey(Schema.Never),
    withoutRoll: Schema.optionalKey(Schema.Never),
    d20TestRerolls: Schema.optionalKey(Schema.Never),
    d20TestAddedDice: Schema.optionalKey(Schema.Never),
    failedSavingThrowSuccess: Schema.optionalKey(Schema.Never),
  }),
]);
const BattleShoveFailedEffectField = {
  failedEffect: Schema.optionalKey(
    Schema.Union([
      Schema.Struct({ kind: Schema.Literal("prone") }),
      Schema.Struct({
        kind: Schema.Literal("pushAway"),
        disposition: BattleImmediateAreaPushDispositionSchema,
      }),
    ]),
  ),
} as const;
const BattleShoveOutcomeValueSchema = Schema.Union([
  Schema.Struct({
    ...BattleD20TestRolledOutcomeFields,
    ...BattleShoveFailedEffectField,
  }),
  Schema.Struct({
    ...BattleD20TestWithoutRollOutcomeFields,
    ...BattleShoveFailedEffectField,
  }),
]);
const BattleTargetingSaveInterdictionFailedOutcomeField = {
  failedOutcome: Schema.optionalKey(
    Schema.Union([
      Schema.Struct({ kind: Schema.Literal("loseAttackOrSpell") }),
      Schema.Struct({
        kind: Schema.Literal("newTarget"),
        targetId: CombatantId,
        spatialFacts: BattleTargetSpatialFactsSchema,
        replacementTargetKind: Schema.Literal("attackRoll"),
        relationshipFacts: Schema.optionalKey(
          BattleAttackRollRelationshipFactsSchema,
        ),
      }),
      Schema.Struct({
        kind: Schema.Literal("newTarget"),
        targetId: CombatantId,
        spatialFacts: BattleTargetSpatialFactsSchema,
        replacementTargetKind: Schema.Literal("nonAttack"),
      }),
    ]),
  ),
} as const;
const BattleTargetingSaveInterdictionOutcomeSchema = Schema.Union([
  Schema.Struct({
    ...BattleD20TestRolledOutcomeFields,
    ...BattleTargetingSaveInterdictionFailedOutcomeField,
  }),
  Schema.Struct({
    ...BattleD20TestWithoutRollOutcomeFields,
    ...BattleTargetingSaveInterdictionFailedOutcomeField,
  }),
]);
const BattleSavingThrowOutcomeSchema = Schema.Union([
  Schema.Struct({
    targetId: CombatantId,
    ...BattleD20TestRolledOutcomeFields,
    cover: Schema.optionalKey(Schema.Literals(BONUS_COVER_TYPES)),
    failedByFiveOrMore: Schema.optionalKey(Schema.Boolean),
  }),
  Schema.Struct({
    targetId: CombatantId,
    ...BattleD20TestWithoutRollOutcomeFields,
    cover: Schema.optionalKey(Schema.Never),
    failedByFiveOrMore: Schema.optionalKey(Schema.Never),
  }),
]);

const BattleAttackRollResultSchema = Schema.Struct({
  total: Schema.Number.pipe(Schema.check(Schema.isInt())),
  d20TestRoll: BattleD20TestRollSchema,
  activatedOngoingFeatureProcedureRef: Schema.optionalKey(
    BattleProcedureExecutionRef,
  ),
  activatedOngoingFeatureUnitId: Schema.optionalKey(Schema.Never),
  missToHitReplacementProcedureRef: Schema.optionalKey(
    BattleProcedureExecutionRef,
  ),
  missToHitReplacementUnitId: Schema.optionalKey(Schema.Never),
  d20TestRerolls: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Union([
        BattleD20TestNaturalOneRerollDecisionSchema,
        BattleHeroicInspirationRerollDecisionSchema,
        BattleSpellAttackRerollDecisionSchema,
      ]),
    ),
  ),
  d20TestAddedDice: Schema.optionalKey(BattleAttackRollAddedDieDecisionsSchema),
});

const BattleRolledDiceGroupSchema = Schema.Struct({
  results: Schema.Array(BattleDieRollResultSchema),
});
const BattleNonEmptyRolledDiceGroupSchema = Schema.Struct({
  results: Schema.NonEmptyArray(BattleDieRollResultSchema),
});

const BattleMovementPathSegmentSchema = Schema.Struct({
  distanceFeet: MovementFeet,
  activity: Schema.Literals(BATTLE_MOVEMENT_PATH_ACTIVITIES),
  difficultTerrain: Schema.Literals(BATTLE_MOVEMENT_PATH_DIFFICULT_TERRAIN),
  movesCloserThroughDirectionalArea: Schema.Boolean,
  draggedGrappledTargetIds: Schema.Array(CombatantId),
});

const BattleMovementDistanceDamageSourceSchema = Schema.Struct({
  kind: Schema.Literal("areaMovementDistanceDamage"),
  effectRef: BattleEffectExecutionRef,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  areaId: BattleAreaId,
  damageDistanceFeet: MovementFeet,
});

const BattleOpportunityAttackThreatFactsSchemaFields = {
  reactorId: CombatantId,
  distanceFeet: MovementFeet,
  cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
  moverSightFacts: Schema.optionalKey(ObserverSightLineFactsSchema),
};

const BattleMovementFillValueCommonSchemaFields = {
  speedKind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
  path: Schema.NonEmptyArray(BattleMovementPathSegmentSchema),
  provokedOpportunityAttacks: Schema.Array(
    Schema.Union([
      ...battleInterruptAttackExecutionSelectionWithFields(
        BattleOpportunityAttackThreatFactsSchemaFields,
      ).members,
      Schema.Struct({
        ...BattleOpportunityAttackThreatFactsSchemaFields,
        procedureRef: Schema.optionalKey(Schema.Never),
      }),
    ]),
  ),
  acrobaticMovement: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("acrobaticMovement"),
      paths: Schema.NonEmptyArray(
        Schema.Literals(["alongVerticalSurface", "acrossLiquid"]),
      ),
      withoutFallingDuringMovement: Schema.Literal(true),
    }),
  ),
  areaDifficultTerrain: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("areaDifficultTerrain"),
      sources: Schema.Array(
        Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("persistentAreaSaveCondition"),
            effectRef: BattleEffectExecutionRef,
            sourceCombatantId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            areaId: BattleAreaId,
          }),
          Schema.Struct({
            kind: Schema.Literal("persistentAreaSaveConditionEscape"),
            effectRef: BattleEffectExecutionRef,
            sourceCombatantId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            areaId: BattleAreaId,
          }),
          Schema.Struct({
            kind: Schema.Literal("persistentAreaSaveComposite"),
            effectRef: BattleEffectExecutionRef,
            sourceCombatantId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            areaId: BattleAreaId,
          }),
          Schema.Struct({
            kind: Schema.Literal("persistentAreaSaveDamage"),
            effectRef: BattleEffectExecutionRef,
            sourceCombatantId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            areaId: BattleAreaId,
          }),
          BattleMovementDistanceDamageSourceSchema,
        ]),
      ),
    }),
  ),
  directionalPersistentAreaMovement: Schema.optionalKey(
    BattleDirectionalPersistentAreaMovementFactSchema,
  ),
  movementCostArea: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("movementCostArea"),
      crossings: Schema.NonEmptyArray(
        Schema.Struct({ areaId: BattleAreaId, distanceFeet: MovementFeet }),
      ),
    }),
  ),
  creatureSpaceTraversal: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("occupiedCreatureSpaceTraversal"),
      occupiedSpaces: Schema.NonEmptyArray(
        Schema.Struct({
          occupantId: CombatantId,
          positionId: BattleTablePositionId,
        }),
      ),
      destination: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("unoccupiedSpace"),
          positionId: BattleTablePositionId,
        }),
        Schema.Struct({
          kind: Schema.Literal("occupiedCreatureSpace"),
          occupantId: CombatantId,
          positionId: BattleTablePositionId,
        }),
      ]),
    }),
  ),
  frightenedSourceApproaches: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({ sourceId: CombatantId, movesCloser: Schema.Boolean }),
    ),
  ),
} as const;
const BattleMovementFillValueCommonSchema = Schema.Struct(
  BattleMovementFillValueCommonSchemaFields,
);

const BattleCarriedCreaturePlacementFields = {
  combatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  destinationId: BattleTablePositionId,
  areaCrossing: Schema.Union([
    Schema.Literal("none"),
    Schema.Struct({
      kind: Schema.Literal("movementDistanceDamage"),
      sources: Schema.NonEmptyArray(BattleMovementDistanceDamageSourceSchema),
    }),
  ]),
} as const;

export const BattleCarriedCreaturePlacementOutcomeSchema = Schema.Struct({
  ...BattleCarriedCreaturePlacementFields,
  provokesOpportunityAttacks: Schema.Literal(false),
});

const BattleOrdinaryMovementFillValueSchema = Schema.Struct({
  carriedCreaturePlacement: Schema.optionalKey(
    Schema.Struct(BattleCarriedCreaturePlacementFields),
  ),
  ...BattleMovementFillValueCommonSchemaFields,
  compelledApproach: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("compelledApproachShortestDirectRouteTowardSource"),
      movedWithinFiveFeetOfSource: Schema.Boolean,
    }),
  ),
  compelledFlee: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("compelledFleeFastestAvailableRouteAwayFromSource"),
      canGoNoFarther: Schema.optionalKey(Schema.Literal(true)),
    }),
  ),
  directedMove: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("directedMoveSafestRouteInDirection"),
      directionId: BattleLineDirectionId,
    }),
  ),
  fixedCostMovementReplacement: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.Literal("fixedCostMovementReplacement"),
      landing: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("legalLanding"),
          difficultTerrainAcrobatics: Schema.Literal("notRequired"),
        }),
        Schema.Struct({
          kind: Schema.Literal("legalLanding"),
          difficultTerrainAcrobatics: Schema.Literal("passed"),
        }),
        Schema.Struct({
          kind: Schema.Literal("legalLanding"),
          difficultTerrainAcrobatics: Schema.Literal("failed"),
        }),
      ]),
    }),
  ),
  controlledVerticalSuspensionMovement: Schema.optionalKey(
    Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("controlledVerticalSuspensionMovement"),
        effectRef: BattleEffectExecutionRef,
        sourceCombatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        movementMode: Schema.optionalKey(Schema.Never),
        fixedObjectOrSurfaceWithinReach: Schema.Literal(true),
        altitudeChange: Schema.optionalKey(
          Schema.Struct({
            direction: Schema.Literals(["up", "down"]),
            distanceFeet: MovementFeet,
          }),
        ),
      }),
      Schema.Struct({
        kind: Schema.Literal("controlledVerticalSuspensionMovement"),
        effectRef: BattleEffectExecutionRef,
        sourceCombatantId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        movementMode: Schema.Literal("selfAltitude"),
        fixedObjectOrSurfaceWithinReach: Schema.optionalKey(Schema.Never),
        altitudeChange: Schema.Struct({
          direction: Schema.Literals(["up", "down"]),
          distanceFeet: MovementFeet,
        }),
      }),
    ]),
  ),
  brutalStrikeForcefulBlow: Schema.optionalKey(Schema.Never),
  additionalSpeedSegments: Schema.optionalKey(Schema.Never),
});

const BattleBrutalStrikeForcefulBlowMovementValueSchema = Schema.Struct({
  carriedCreaturePlacement: Schema.optionalKey(Schema.Never),
  ...BattleMovementFillValueCommonSchemaFields,
  compelledApproach: Schema.optionalKey(Schema.Never),
  compelledFlee: Schema.optionalKey(Schema.Never),
  directedMove: Schema.optionalKey(Schema.Never),
  fixedCostMovementReplacement: Schema.optionalKey(Schema.Never),
  controlledVerticalSuspensionMovement: Schema.optionalKey(Schema.Never),
  brutalStrikeForcefulBlow: BattleBrutalStrikeForcefulBlowMovementFactSchema,
  additionalSpeedSegments: Schema.Array(BattleMovementFillValueCommonSchema),
});

const BattleMovementFillValueSchema = Schema.Union([
  BattleOrdinaryMovementFillValueSchema,
  BattleBrutalStrikeForcefulBlowMovementValueSchema,
]);

export function battleInterruptDecisionFillSchema() {
  return Schema.Struct({
    kind: Schema.Literal("interruptDecision"),
    holeId: BattleHoleIdSchema,
    value: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("decline"),
        responderId: CombatantId,
      }),
      Schema.Struct({
        kind: Schema.Literal("resolve"),
        responderId: CombatantId,
        reactionCommand: Schema.optionalKey(
          Schema.Struct({
            controllerId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
          }),
        ),
        choice: Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("releaseReadiedSpell"),
            procedureRef: BattleProcedureExecutionRef,
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("releaseReadiedMovement"),
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("releaseReadiedAction"),
            weaponChange: Schema.optionalKey(ReadiedAttackWeaponChangeSchema),
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("releaseReadiedAttack"),
            targetId: CombatantId,
            procedureRef: Schema.Union([
              BattleAttackProcedureExecutionRef,
              BattleStatBlockProcedureExecutionRef,
            ]),
            weaponChange: Schema.optionalKey(ReadiedAttackWeaponChangeSchema),
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("castTriggeredReactionSpell"),
            procedureRef: BattleProcedureExecutionRef,
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("opportunityAttack"),
            selection: BattleInterruptAttackExecutionSelectionSchema,
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("retaliationAttack"),
            selection: BattleInterruptAttackExecutionSelectionSchema,
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("retaliationDamage"),
            procedureRef: BattleProcedureExecutionRef,
            fills: Schema.Array(BattleFillSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("reactionRollOrDamageReduction"),
            procedureRef: BattleProcedureExecutionRef,
            modifierKind: Schema.Literals([
              "attackRollReduction",
              "abilityCheckReduction",
              "damageRollReduction",
              "attackDamageReduction",
              "fallDamageReduction",
            ]),
            sightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
            fills: Schema.Array(BattleFillSchema),
          }),
        ]),
      }),
    ]),
  }).annotate({
    identifier: "BattleInterruptDecisionFill",
  });
}

export const BattleInterruptDecisionFillSchema = Schema.suspend(
  battleInterruptDecisionFillSchema,
).annotate({ identifier: "BattleInterruptDecisionFill" });

const battleFillUnionSchema = () =>
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("readyDeclaration"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        trigger: ReadyTriggerDescription,
        response: BattleReadyResponseSchema,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("helpAttackAllyDecision"),
      holeId: BattleHoleIdSchema,
      allyId: CombatantId,
    }),
    Schema.Struct({
      kind: Schema.Literal("helpAttackEnemyDecision"),
      holeId: BattleHoleIdSchema,
      targetEnemyId: CombatantId,
      targetWithinFiveFeetOfHelper: Schema.Boolean,
    }),
    Schema.Struct({
      kind: Schema.Literal("helpAbilityCheckDecision"),
      holeId: BattleHoleIdSchema,
      allyId: CombatantId,
      skill: Schema.Literals(BATTLE_SURFACE_SKILLS),
      allyCanBeAssisted: Schema.Boolean,
    }),
    Schema.Struct({
      kind: Schema.Literal("targetChoice"),
      holeId: BattleHoleIdSchema,
      value: CombatantId,
      spatialFacts: Schema.optionalKey(BattleTargetSpatialFactsSchema),
      relationshipFacts: Schema.optionalKey(
        BattleTargetChoiceRelationshipFactsSchema,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("damageRelationshipDecisions"),
      holeId: BattleHoleIdSchema,
      answers: BattleDamageRelationshipDecisionsSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("targetSpatialFacts"),
      holeId: BattleHoleIdSchema,
      spatialFacts: BattleTargetSpatialFactsSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("areaWindStrength"),
      holeId: BattleHoleIdSchema,
      value: BattleAreaWindStrengthSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("turnConstraintSomaticSpellFailureOutcome"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        spellFailed: Schema.Boolean,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("hitPointHealingDistribution"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        allocations: Schema.Array(
          Schema.Struct({
            targetId: CombatantId,
            hitPoints: HpSchema,
          }),
        ),
      }),
      spatialFacts: BattleTargetSpatialFactsSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("healingPoolTouch"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        targetId: CombatantId,
        hitPoints: HpSchema,
        removeConditions: Schema.Array(Schema.Literals(ALL_CONDITIONS)),
      }),
      spatialFacts: BattleTargetSpatialFactsSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("objectTargetChoice"),
      holeId: BattleHoleIdSchema,
      value: BattleObjectId,
      spatialFacts: Schema.Array(
        Schema.Union([
          BattleAttackObjectTargetSpatialFactSchema,
          Schema.Struct({
            kind: Schema.Literal("spellObjectTarget"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            rangeFeet: MovementFeet,
            distanceFeet: MovementFeet,
            cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
            armorClass: BattleArmorClassSchema,
            damageDisposition: BattleObjectDamageDispositionSchema,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellObjectIgnition"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            disposition: BattleObjectIgnitionDispositionSchema,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellObjectTargetSight"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            attackerCanSeeObject: Schema.Boolean,
          }),
          Schema.Struct({
            kind: Schema.Literal("rangedAttackEnemyProximity"),
            attackerId: CombatantId,
            procedureRef: BattleProcedureExecutionRef,
            enemies: Schema.Array(
              Schema.Struct({
                enemyId: CombatantId,
                distanceFeet: MovementFeet,
                enemyCanSeeAttacker: Schema.Boolean,
              }),
            ),
          }),
          ThrownWeaponLandingFactSchema,
          Schema.Struct({
            kind: Schema.Literal("spellObjectLightTarget"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            size: Schema.Literals([
              "tiny",
              "small",
              "medium",
              "large",
              "huge",
              "gargantuan",
            ]),
            wornOrCarried: Schema.Union([
              Schema.Struct({ kind: Schema.Literal("nobody") }),
              Schema.Struct({ kind: Schema.Literal("caster") }),
              Schema.Struct({
                kind: Schema.Literal("someoneElse"),
                relation: Schema.Literals(["worn", "carried"]),
              }),
            ]),
          }),
          Schema.Struct({
            kind: Schema.Literal("spellDistantObjectLightTarget"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            rangeFeet: MovementFeet,
            size: Schema.Literals([
              "tiny",
              "small",
              "medium",
              "large",
              "huge",
              "gargantuan",
            ]),
            wornOrCarried: Schema.Union([
              Schema.Struct({ kind: Schema.Literal("nobody") }),
              Schema.Struct({ kind: Schema.Literal("caster") }),
              Schema.Struct({
                kind: Schema.Literal("someoneElse"),
                relation: Schema.Literals(["worn", "carried"]),
              }),
            ]),
          }),
          Schema.Struct({
            kind: Schema.Literal("spellTouchedObjectTarget"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellDistantTouchedObjectTarget"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            rangeFeet: MovementFeet,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellManufacturedMetalObjectTarget"),
            casterId: CombatantId,
            objectId: BattleObjectId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            rangeFeet: MovementFeet,
            casterCanSeeObject: Schema.Literal(true),
          }),
        ]),
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("fallDamageLanding"),
      holeId: BattleHoleIdSchema,
      value: BattleRawFallDamageSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("grantedFlightEndDisposition"),
      holeId: BattleHoleIdSchema,
      value: GrantedFlightEndFallWitnessSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("wildShapeEquipmentDisposition"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        formLimbs: WildShapeFormLimbObjectHandlingWitnessSchema,
        choices: Schema.Array(WildShapeEquipmentDispositionChoiceSchema),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("ongoingSpellTargetChoice"),
      holeId: BattleHoleIdSchema,
      value: BattleOngoingSpellTargetSchema,
      spatialFacts: Schema.Array(BattleOngoingSpellTargetWithinRangeFactSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("objectContactTargets"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        targetIds: Schema.Array(CombatantId),
      }),
      spatialFacts: Schema.Array(
        Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("spellObjectPhysicalContact"),
            sourceCombatantId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            objectId: BattleObjectId,
            targetId: CombatantId,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellObjectWithinSpellRange"),
            sourceCombatantId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            objectId: BattleObjectId,
            rangeFeet: MovementFeet,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellObjectHoldingOrWearing"),
            sourceCombatantId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            objectId: BattleObjectId,
            targetId: CombatantId,
            relation: Schema.Literals(["holding", "wearing"]),
          }),
        ]),
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("objectDropResolution"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        outcomes: Schema.Array(
          Schema.Union([
            Schema.Struct({
              targetId: CombatantId,
              capability: Schema.Struct({
                kind: Schema.Literal("canDrop"),
              }),
              result: Schema.Struct({
                kind: Schema.Literal("dropped"),
              }),
            }),
            Schema.Struct({
              targetId: CombatantId,
              capability: Schema.Struct({
                kind: Schema.Literal("cannotDrop"),
              }),
              result: Schema.Struct({
                kind: Schema.Literal("notDropped"),
              }),
            }),
          ]),
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("weaponAttackDamageEnhancementTargetItem"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        kind: Schema.Literal("nonmagicalWeaponItem"),
        holderCombatantId: CombatantId,
        itemId: BattleObjectId,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("spellTargetAllocation"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        allocations: Schema.Array(
          Schema.Struct({
            targetId: CombatantId,
            count: Schema.Number.pipe(
              Schema.check(Schema.isInt()),
              Schema.check(Schema.isGreaterThan(0)),
            ),
          }),
        ),
      }),
      spatialFacts: Schema.Array(
        Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("spellTarget"),
            casterId: CombatantId,
            targetId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            distanceFeet: Schema.optionalKey(MovementFeet),
            cover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
            attackerCover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
            targetSightFacts: Schema.optionalKey(ObserverSightLineFactsSchema),
          }),
          BattleDamageSourceWithinReactionRangeFactSchema,
        ]),
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("spellTargetList"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        targetIds: Schema.Array(CombatantId),
      }),
      spatialFacts: Schema.Array(
        Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("spellTarget"),
            casterId: CombatantId,
            targetId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            distanceFeet: Schema.optionalKey(MovementFeet),
            cover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
            attackerCover: Schema.optionalKey(Schema.Literals(COVER_TYPES)),
            targetSightFacts: Schema.optionalKey(ObserverSightLineFactsSchema),
          }),
          Schema.Struct({
            kind: Schema.Literal("spellTargetKnownWilling"),
            casterId: CombatantId,
            targetId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellTargetHearsAndUnderstandsCaster"),
            casterId: CombatantId,
            targetId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
          }),
          Schema.Struct({
            kind: Schema.Literal("spellTargetsInPointOriginSphere"),
            casterId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            areaId: BattleAreaId,
            radiusFeet: MovementFeet,
            targetIds: Schema.Array(CombatantId),
          }),
          Schema.Struct({
            kind: Schema.Literal("fallingCreatureTargetWithinRange"),
            casterId: CombatantId,
            targetId: CombatantId,
            sourceProcedureRef: BattleProcedureExecutionRef,
            rangeFeet: MovementFeet,
          }),
        ]),
      ),
      relationshipFacts: Schema.optionalKey(
        BattleSpellTargetListRelationshipFactsSchema,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("attackRoll"),
      holeId: BattleHoleIdSchema,
      value: BattleAttackRollResultSchema,
      relationshipFacts: Schema.optionalKey(
        BattleAttackRollRelationshipFactsSchema,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("damageTypeChoice"),
      holeId: BattleHoleIdSchema,
      value: DamageTypeSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("conditionChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals(ALL_CONDITIONS),
    }),
    Schema.Struct({
      kind: Schema.Literal("spellAreaChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("persistentAreaTraitArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("magicalDarknessArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
          spellCreatedLightOverlaps: Schema.Array(
            Schema.Struct({
              kind: Schema.Literal("spellCreatedLightOverlapsArea"),
              effectRef: BattleEffectExecutionRef,
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("creatureTypeWardedArea"),
          areaId: BattleAreaId,
          casterSightFacts: ObserverSightSpatialFactsSchema,
          creatureTypes: Schema.NonEmptyArray(Schema.Literals(CREATURE_TYPES)),
          direction: Schema.Literals(BATTLE_CREATURE_TYPE_WARD_DIRECTIONS),
          insideIds: Schema.Array(CombatantId),
        }),
        Schema.Struct({
          kind: Schema.Literal("sunlightArea"),
          origin: Schema.Union([
            Schema.Struct({
              kind: Schema.Literal("point"),
              areaId: BattleAreaId,
            }),
            Schema.Struct({
              kind: Schema.Literal("object"),
              objectId: BattleObjectId,
              wornOrCarried: Schema.Literal(false),
            }),
          ]),
          spellCreatedDarknessOverlaps: Schema.Array(
            Schema.Struct({
              kind: Schema.Literal("spellCreatedDarknessOverlapsArea"),
              effectRef: BattleEffectExecutionRef,
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("soundlessArea"),
          areaId: BattleAreaId,
          insideIds: Schema.Array(CombatantId),
        }),
        Schema.Struct({
          kind: Schema.Literal("movementCostArea"),
          areaId: BattleAreaId,
        }),
        Schema.Struct({
          kind: Schema.Literal("illusoryImage"),
          areaId: BattleAreaId,
          casterSightFacts: ObserverSightSpatialFactsSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("casterDesignatedSelfEmanationArea"),
          areaId: BattleAreaId,
          unaffectedCreatureIds: Schema.Array(CombatantId),
        }),
        Schema.Struct({
          kind: Schema.Literal("selfEmanationArea"),
          areaId: BattleAreaId,
        }),
        Schema.Struct({
          kind: Schema.Literal("magicSuppressionSelfEmanation"),
          areaId: BattleAreaId,
          auraMembership: Schema.Struct({
            kind: Schema.Literal("magicSuppressionEmanationMembership"),
            originIncluded: Schema.Boolean,
            nonOriginCombatantIds: Schema.Array(CombatantId),
          }),
          affectedOngoingSpellEffects: Schema.Array(
            Schema.Struct({
              kind: Schema.Literal(
                "magicSuppressionAffectedOngoingSpellEffect",
              ),
              effect: BattleMagicSuppressionOngoingSpellEffectRefSchema,
              sourceKind: Schema.Literals(
                BATTLE_MAGIC_SUPPRESSION_ONGOING_SPELL_EFFECT_SOURCE_KINDS,
              ),
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("pointOriginCubeArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("unanchoredPointOriginCylinderArea"),
          areaId: BattleAreaId,
          casterSightFacts: ObserverSightSpatialFactsSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("unanchoredPointOriginSphereArea"),
          areaId: BattleAreaId,
        }),
        Schema.Struct({
          kind: Schema.Literal("unoccupiedSpaceOriginEmanationArea"),
          areaId: BattleAreaId,
          casterSightFacts: ObserverSightSpatialFactsSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("unanchoredPointOriginGroundSquareArea"),
          areaId: BattleAreaId,
          casterSightFacts: ObserverSightSpatialFactsSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("anchoredPointOriginGroundSquareArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("anchoredPointOriginWallArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("pointOriginSphereDiameterArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("anchoredPointOriginSphereArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("anchoredPointOriginCylinderArea"),
          areaId: BattleAreaId,
          originAnchor: BattleSpellAreaOriginAnchorSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("directionalPersistentAreaArea"),
          areaId: BattleAreaId,
          directionId: BattleLineDirectionId,
        }),
      ]),
    }),
    Schema.Struct({
      kind: Schema.Literal("directionalPersistentAreaDirectionChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        directionId: BattleLineDirectionId,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("directedMoveDirectionChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        directionId: BattleLineDirectionId,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("movableZoneRamMovement"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        moveFeet: MovementFeet,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("movableZoneRepositionMovement"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        moveFeet: MovementFeet,
        casterSightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("simultaneousDamageOrder"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({ damagedIds: DamagedTogetherSchema }),
    }),
    Schema.Struct({
      kind: Schema.Literal("endTurnOccurrenceOrder"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        occurrenceIds: Schema.TupleWithRest(
          Schema.Tuple([BattleHoleIdSchema, BattleHoleIdSchema]),
          [BattleHoleIdSchema],
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("selfRestorationChoice"),
      holeId: BattleHoleIdSchema,
      value: SelfRestorationChoiceValueSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("startTurnOccurrenceOrder"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        occurrenceIds: Schema.TupleWithRest(
          Schema.Tuple([
            BattleStartTurnOccurrenceId,
            BattleStartTurnOccurrenceId,
          ]),
          [BattleStartTurnOccurrenceId],
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("consumableRecipient"),
      holeId: BattleHoleIdSchema,
      value: ConsumableRecipientValueSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("cantripDamageTemporaryHitPointsRecipient"),
      holeId: BattleHoleIdSchema,
      value: CantripDamageTemporaryHitPointsRecipientValueSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("temporaryHitPointChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals(BATTLE_TEMPORARY_HIT_POINT_CHOICES),
    }),
    Schema.Struct({
      kind: Schema.Literal("turnStartHeroicInspirationChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals(BATTLE_TURN_START_HEROIC_INSPIRATION_CHOICES),
    }),
    Schema.Struct({
      kind: Schema.Literal("simultaneousEffectOrder"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        effects: Schema.TupleWithRest(
          Schema.Tuple([
            BattleSimultaneousEffectRefSchema,
            BattleSimultaneousEffectRefSchema,
          ]),
          [BattleSimultaneousEffectRefSchema],
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("triggeredUseDecision"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals(TRIGGERED_USE_CHOICES),
    }),
    Schema.Struct({
      kind: Schema.Literal("cunningStrikeOption"),
      holeId: BattleHoleIdSchema,
      value: Schema.Union([
        Schema.Struct({ kind: Schema.Literal("decline") }),
        Schema.Struct({
          kind: Schema.Literal("use"),
          option: Schema.Struct({
            procedureRef: BattleProcedureExecutionRef,
            optionId: Schema.Literals(
              BATTLE_CUNNING_STRIKE_OPTION_SELECTION_IDS,
            ),
          }),
        }),
      ]),
    }),
    Schema.Struct({
      kind: Schema.Literal("persistentAreaSourceTurnTranslation"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        affectedCombatantIdsInResolutionOrder: Schema.Array(CombatantId),
        sameSpellAreaMembership: Schema.optionalKey(
          Schema.Array(
            Schema.Struct({
              combatantId: CombatantId,
              areas: TranslatingAreaMembershipSchema,
            }),
          ),
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("persistentAreaSourceTurnStrike"),
      holeId: BattleHoleIdSchema,
      value: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("strikesEnemyWithinReach"),
          targetId: CombatantId,
        }),
        Schema.Struct({ kind: Schema.Literal("noEnemyWithinReach") }),
        Schema.Struct({ kind: Schema.Literal("casterTooFarAway") }),
      ]),
    }),
    Schema.Struct({
      kind: Schema.Literal("teleportDestination"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        kind: Schema.Literals(BATTLE_ARRIVAL_SPACE_KINDS),
        actorId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        destinationId: BattleTablePositionId,
        distanceFeet: MovementFeet,
        magicSuppressionTransit: BattleMagicSuppressionTransitWitnessesSchema,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("accompaniedTeleportation"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        actorId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
        destinationId: BattleTablePositionId,
        distanceFeet: MovementFeet,
        companion: Schema.NullOr(
          Schema.Struct({
            combatantId: CombatantId,
            disposition: Schema.Literal("willing"),
            distanceFromCasterFeet: MovementFeet,
            destinationId: BattleTablePositionId,
            distanceFromDestinationFeet: MovementFeet,
            magicSuppressionTransit:
              BattleMagicSuppressionTransitWitnessesSchema,
          }),
        ),
        arrival: Schema.Literals(["clear", "blocked"]),
        magicSuppressionTransit: BattleMagicSuppressionTransitWitnessesSchema,
      }),
      spatialFacts: Schema.optionalKey(BattleTargetSpatialFactsSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("summonedCreaturePlacement"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        combatantId: CombatantId,
        formOrdinal: PositiveIntegerSchema,
        positionId: BattleTablePositionId,
        distanceFeet: MovementFeet,
        occupancy: Schema.Literal("unoccupied"),
        casterSightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
        initiativeD20: Schema.optionalKey(D20Roll),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("reanimatedCreatures"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        creatures: Schema.NonEmptyArray(
          Schema.Struct({
            combatantId: CombatantId,
            formOrdinal: PositiveIntegerSchema,
            remains: Schema.Union([
              Schema.Struct({
                kind: Schema.Literal("combatantBody"),
                combatantId: CombatantId,
              }),
              Schema.Struct({ kind: Schema.Literal("otherRemains") }),
            ]),
            distanceFeet: MovementFeet,
            ammunitionStocks: BattleAmmunitionStocksSchema,
          }),
        ),
        initiativeRolls: Schema.NonEmptyArray(
          Schema.Struct({ formOrdinal: PositiveIntegerSchema, d20: D20Roll }),
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("summonedCreatureOrders"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        creatures: Schema.NonEmptyArray(
          Schema.Struct({
            combatantId: CombatantId,
            distanceFeet: MovementFeet,
          }),
        ),
        orders: Schema.Literals(SUMMONED_CREATURE_GIVEN_ORDERS),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("spatialMeleeSpellAttackProxyPosition"),
      holeId: BattleHoleIdSchema,
      value: Schema.Union([
        Schema.Struct({
          mode: Schema.Literal("cast"),
          positionId: BattleTablePositionId,
          distanceFromCasterFeet: MovementFeet,
        }),
        Schema.Struct({
          mode: Schema.Literal("reposition"),
          positionId: BattleTablePositionId,
          moveDistanceFeet: MovementFeet,
        }),
      ]),
    }),
    Schema.Struct({
      kind: Schema.Literal("savingThrowOutcome"),
      holeId: BattleHoleIdSchema,
      value: Schema.Union([
        Schema.Struct({
          area: BattleSpellAreaChoiceSchema,
          outcomes: Schema.Array(BattleSavingThrowOutcomeSchema),
        }),
        Schema.Struct({
          area: Schema.optionalKey(Schema.Never),
          outcomes: Schema.Array(BattleSavingThrowOutcomeSchema),
          openHandTechniquePush: Schema.optionalKey(
            Schema.Struct({
              targetId: CombatantId,
              disposition: BattleImmediateAreaPushDispositionSchema,
            }),
          ),
          lineOfSightToSource: Schema.optionalKey(Schema.Never),
        }),
        Schema.Struct({
          area: Schema.optionalKey(Schema.Never),
          outcomes: Schema.Array(BattleSavingThrowOutcomeSchema),
          lineOfSightToSource: Schema.Literals([
            "withinLineOfSight",
            "outOfLineOfSight",
          ]),
        }),
      ]),
      spatialFacts: Schema.optionalKey(BattleTargetSpatialFactsSchema),
      relationshipFacts: Schema.optionalKey(
        BattleSavingThrowRelationshipFactsSchema,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("skillChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals(BATTLE_SURFACE_SKILLS),
    }),
    Schema.Struct({
      kind: Schema.Literal("abilityChoice"),
      holeId: BattleHoleIdSchema,
      value: AbilitySchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("targetAbilityChoices"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        choices: Schema.Array(
          Schema.Struct({
            targetId: CombatantId,
            ability: AbilitySchema,
          }),
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("temporaryAbilityCheckRollModeActiveEffectCount"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        activeOneMinuteEffectCount: Schema.Number.pipe(
          Schema.check(Schema.isInt()),
          Schema.check(Schema.isGreaterThanOrEqualTo(0)),
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("compelledBehaviorOptionChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals(COMPELLED_BEHAVIOR_OPTIONS),
    }),
    Schema.Struct({
      kind: Schema.Literal("spellCurseChoice"),
      holeId: BattleHoleIdSchema,
      value: SpellCurseSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("spellShapeShiftFormChoice"),
      holeId: BattleHoleIdSchema,
      value: StatBlockId,
    }),
    Schema.Struct({
      kind: Schema.Literal("selfTransformationModeChoice"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals(SELF_TRANSFORMATION_MODE_KINDS),
    }),
    Schema.Struct({
      kind: Schema.Literal("movableLightPlacement"),
      holeId: BattleHoleIdSchema,
      value: BattleMovableLightPlacementValueSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("heroicInspirationDamageDieDecision"),
      holeId: BattleHoleIdSchema,
      value: Schema.Union([
        Schema.Struct({ kind: Schema.Literal("keep") }),
        Schema.Struct({
          kind: Schema.Literal("reroll"),
          position: DamageDiePositionSchema,
        }),
      ]),
    }),
    Schema.Struct({
      kind: Schema.Literal("heroicInspirationDamageDieReplacement"),
      holeId: BattleHoleIdSchema,
      value: DieRollResultSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("unitFeatureDecision"),
      holeId: BattleHoleIdSchema,
      value: Schema.Literals([
        "use",
        ...BONUS_ACTION_HEALING_MOVEMENT_ORDER_CHOICES,
        ...TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES,
        ...RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES,
      ]),
    }),
    Schema.Struct({
      kind: Schema.Literal("frightenedSourceSight"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        sourceFacts: Schema.Array(
          Schema.Struct({
            sourceId: CombatantId,
            spatial: ObserverSightSpatialFactsSchema,
          }),
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("heldObjectFacts"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        objectIds: Schema.Array(BattleObjectId),
        droppedThrownGear: Schema.optionalKey(
          Schema.Array(
            Schema.Struct({
              objectId: BattleObjectId,
              resourcePoolRef: BattleResourcePoolExecutionRef,
              quantity: PositiveIntegerSchema,
            }),
          ),
        ),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("objectInteractionRuling"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        requiresUtilize: Schema.Boolean,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("notTaken"),
      holeId: BattleHoleIdSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("compelledDropPosition"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        positionId: BattleTablePositionId,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("weaponDropPosition"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        positionId: BattleTablePositionId,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("toolPossessionFacts"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        toolIdsOnPerson: Schema.Array(Schema.Literal("poisoners_kit")),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("cunningStrikeEndTurnCoverFacts"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        cover: Schema.Literals(CUNNING_STRIKE_END_TURN_COVER_DEGREES),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("spawnedCompanionConnection"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        withinRange: Schema.Literal(true),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("companionReappearancePlacement"),
      holeId: BattleHoleIdSchema,
      value: BattleCompanionPlacementSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("companionReappearanceInitiative"),
      holeId: BattleHoleIdSchema,
      value: InitiativeScoreSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("rolledDice"),
      holeId: BattleHoleIdSchema,
      weaponDamageDiceRollChoice: Schema.optionalKey(
        Schema.Struct({
          procedureRef: BattleProcedureExecutionRef,
          unitId: Schema.optionalKey(Schema.Never),
          selection: Schema.Literals(D20_TEST_ROLLED_DIE_KEYS),
          candidates: Schema.Tuple([
            BattleNonEmptyRolledDiceGroupSchema,
            BattleNonEmptyRolledDiceGroupSchema,
          ]),
        }),
      ),
      attackDamageDieFloorChoice: Schema.optionalKey(
        Schema.Struct({
          procedureRef: BattleProcedureExecutionRef,
          unitId: Schema.optionalKey(Schema.Never),
          dice: Schema.Array(
            Schema.Array(AttackDamageDieFloorChoiceSelectionSchema),
          ),
        }),
      ),
      attackDamageAbilityModifierChoice: Schema.optionalKey(
        Schema.Struct({
          procedureRef: BattleProcedureExecutionRef,
          unitId: Schema.optionalKey(Schema.Never),
          selection: AttackDamageAbilityModifierChoiceSelectionSchema,
        }),
      ),
      spellDamageRollAbilityModifiers: Schema.optionalKey(
        Schema.NonEmptyArray(
          Schema.Struct({
            procedureRef: BattleProcedureExecutionRef,
            groupIndex: DamageDieIndexSchema,
            riderSourceProcedureRef: Schema.optionalKey(
              BattleProcedureExecutionRef,
            ),
            unitId: Schema.optionalKey(Schema.Never),
          }),
        ),
      ),
      spellDamageReroll: Schema.optionalKey(
        Schema.Struct({
          kind: Schema.Literal("reroll"),
          effectKind: Schema.Literal("damage_dice_reroll"),
          dice: Schema.NonEmptyArray(
            Schema.Struct({
              dieRef: Schema.optionalKey(Schema.Never),
              original: BattleDieRollResultSchema,
              replacement: BattleDieRollResultSchema,
            }),
          ),
        }),
      ),
      value: Schema.NonEmptyArray(BattleRolledDiceGroupSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("deathSavingThrow"),
      holeId: BattleHoleIdSchema,
      value: D20Roll,
      d20RollModifierDice: Schema.optionalKey(
        Schema.NonEmptyArray(
          Schema.Union([
            Schema.Struct({
              sourceCombatantId: CombatantId,
              sourceProcedureRef: BattleProcedureExecutionRef,
              results: Schema.NonEmptyArray(BattleDieRollResultSchema),
            }),
            Schema.Struct({
              effectRef: BattleEffectExecutionRef,
              results: Schema.NonEmptyArray(BattleDieRollResultSchema),
            }),
          ]),
        ),
      ),
      d20TestRerolls: Schema.optionalKey(
        BattleDeathSavingThrowD20TestRerollDecisionsSchema,
      ),
      d20TestAddedDice: Schema.optionalKey(
        BattleDeathSavingThrowAddedDieDecisionsSchema,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("statBlockRechargeRoll"),
      holeId: BattleHoleIdSchema,
      value: Schema.Array(
        Schema.Struct({
          target: BattleResourcePoolExecutionRef,
          roll: BattleD6RollResultSchema,
        }),
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("concentrationSavingThrow"),
      holeId: BattleHoleIdSchema,
      value: BattleD20TestOutcomeSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("attackDamageDisposition"),
      holeId: BattleHoleIdSchema,
      value: Schema.Union([
        Schema.Struct({ kind: Schema.Literal("ordinaryDamage") }),
        Schema.Struct({ kind: Schema.Literal("knockOut") }),
        Schema.Struct({
          kind: Schema.Literal("zeroHitPointReplacement"),
          procedureRef: BattleProcedureExecutionRef,
          unitId: Schema.optionalKey(Schema.Never),
        }),
      ]),
    }),
    BattleInterruptDecisionFillSchema,
    Schema.Struct({
      kind: Schema.Literal("movement"),
      holeId: BattleHoleIdSchema,
      value: BattleMovementFillValueSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("controlledVerticalSuspensionAltitudeChange"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        direction: Schema.Literals(["up", "down"]),
        distanceFeet: MovementFeet,
      }),
      spatialFacts: BattleTargetSpatialFactsSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("controlledVerticalSuspensionInitialRise"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        distanceFeet: MovementFeet,
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("abilityCheck"),
      holeId: BattleHoleIdSchema,
      value: Schema.Struct({
        total: Schema.Number.pipe(Schema.check(Schema.isInt())),
        d20TestRoll: Schema.optionalKey(BattleD20TestRollSchema),
        d20TestDieMinimum: Schema.optionalKey(
          Schema.Struct({
            kind: Schema.Literals(D20_TEST_DIE_MINIMUM_DECISION_KINDS),
            effectKind: Schema.Literal(D20_TEST_DIE_MINIMUM_EFFECT_KIND),
          }),
        ),
        d20TestRerolls: Schema.optionalKey(
          BattleAbilityCheckD20TestRerollDecisionsSchema,
        ),
        d20TestAddedDice: Schema.optionalKey(
          BattleAbilityCheckAddedDieDecisionsSchema,
        ),
      }),
      spatialFacts: Schema.optionalKey(
        Schema.Array(BattleAbilityCheckSpatialFactSchema),
      ),
      reactionReductionRangeFacts: Schema.optionalKey(
        Schema.Array(BattleReactionReductionRangeFactSchema),
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("grappleOutcome"),
      holeId: BattleHoleIdSchema,
      value: BattleGrappleOutcomeValueSchema,
      relationshipFacts: Schema.optionalKey(
        BattleSavingThrowRelationshipFactsSchema,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("shoveOutcome"),
      holeId: BattleHoleIdSchema,
      value: BattleShoveOutcomeValueSchema,
      relationshipFacts: Schema.optionalKey(
        BattleSavingThrowRelationshipFactsSchema,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("targetingSaveInterdictionOutcome"),
      holeId: BattleHoleIdSchema,
      value: BattleTargetingSaveInterdictionOutcomeSchema,
    }),
  ]);

/** Named, because a schema that holds fills is too long to declare otherwise. */
export interface BattleFillCodec extends Schema.Codec<
  BattleFill,
  SnapshotEncoded<BattleFill>,
  never,
  never
> {
  readonly Rebuild: BattleFillCodec;
}

export const BattleFillSchema: BattleFillCodec = Schema.suspend(() =>
  exhaustiveBattleFillSchema(
    battleFillUnionSchema(),
    (fill) => fill,
    (field) => field,
  ),
).pipe(Schema.annotate({ identifier: "BattleFill" }));

const BattleCreatureZeroHpLifecycleSnapshotSchema = Schema.Union([
  Schema.Struct({
    policy: Schema.Literal("diesAtZeroHp"),
    dead: Schema.Boolean,
  }),
  Schema.Struct({
    policy: Schema.Literal("usesDeathSavingThrows"),
    deathSaves: Schema.Union([
      Schema.Struct({
        tag: Schema.Literal("dying"),
        deathSaves: Schema.Struct({
          successes: DeathSavingThrowCount,
          failures: DeathSavingThrowCount,
        }),
      }),
      Schema.Struct({ tag: Schema.Literal("stable") }),
      Schema.Struct({ tag: Schema.Literal("dead") }),
    ]),
  }),
]);

type SnapshotEncoded<T> =
  T extends Brand.Brand<string>
    ? SnapshotEncoded<Brand.Brand.Unbranded<T>>
    : T extends readonly unknown[]
      ? { readonly [K in keyof T]: SnapshotEncoded<T[K]> }
      : T extends object
        ? { readonly [K in keyof T]: SnapshotEncoded<T[K]> }
        : T;

type SameKeys<Left, Right> = [Exclude<keyof Left, keyof Right>] extends [never]
  ? [Exclude<keyof Right, keyof Left>] extends [never]
    ? unknown
    : never
  : never;

function exactCodec<Type, Encoded>() {
  return <ActualType extends Type, ActualEncoded extends Encoded>(
    schema: Schema.Codec<ActualType, ActualEncoded, never, never> &
      ([Type] extends [ActualType] ? unknown : never) &
      ([Encoded] extends [ActualEncoded] ? unknown : never),
  ): Schema.Codec<Type, Encoded, never, never> => schema;
}

export function portableCodec<Type, Encoded>() {
  return <ActualType extends Type, ActualEncoded extends Encoded>(
    schema: Schema.Codec<ActualType, ActualEncoded, never, never> &
      ([Type] extends [ActualType] ? unknown : never) &
      ([Encoded] extends [ActualEncoded] ? unknown : never) &
      SameKeys<Encoded, ActualEncoded>,
  ): Schema.Codec<Type, Encoded, never, never> => schema;
}

export const RuntimeActionResourceSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("action"),
    source: Schema.Literal("turn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    source: Schema.Literal("unit"),
    sourceOwnerId: CreatureId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    sourceUnitId: Schema.optionalKey(Schema.Never),
    restriction: ActionRestrictionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    source: Schema.Literal("spellEffect"),
    sourceOwnerId: Schema.optionalKey(Schema.Never),
    sourceEffectRef: BattleEffectExecutionRef,
    sourceProcedureRef: Schema.optionalKey(Schema.Never),
    restriction: AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    source: Schema.Literal("statBlockMultiattack"),
    sourceOwnerId: CreatureId,
    sourceProcedureRef: BattleStatBlockProcedureExecutionRef,
    dispatch: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("listedOccurrence"),
        attackProcedureRef: BattleStatBlockProcedureExecutionRef,
      }),
      Schema.Struct({
        kind: Schema.Literal("listedChoice"),
        attackProcedureRefs: Schema.TupleWithRest(
          Schema.Tuple([
            BattleStatBlockProcedureExecutionRef,
            BattleStatBlockProcedureExecutionRef,
          ]),
          [BattleStatBlockProcedureExecutionRef],
        ),
      }),
      Schema.Struct({
        kind: Schema.Literal("oneListedChoice"),
        attackProcedureRefs: Schema.NonEmptyArray(
          BattleStatBlockProcedureExecutionRef,
        ),
      }),
    ]),
    restriction: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    source: Schema.Literal("classFeatureExtraAttack"),
    sourceOwnerId: CreatureId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    sourceUnitId: Schema.optionalKey(Schema.Never),
    restriction: ActionRestrictionSchema,
    remainingAttacks: Schema.Literals(BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS),
    firedLoadingWeaponObjectIds: Schema.Array(BattleObjectId).pipe(
      Schema.check(Schema.isUnique()),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    source: Schema.Literal("monkFocusFlurryOfBlows"),
    sourceOwnerId: CreatureId,
    sourceProcedureRef: BattleProcedureExecutionRef,
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    source: Schema.Literal("statBlockHitGrantedAttack"),
    sourceOwnerId: CreatureId,
    sourceProcedureRef: BattleStatBlockProcedureExecutionRef,
    attackProcedureRef: BattleStatBlockProcedureExecutionRef,
    targetId: CreatureId,
  }),
]);

const BattleTurnUnitExcludedUsageSchema = Schema.Struct({
  attackerId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  unitId: Schema.optionalKey(Schema.Never),
});

type EncodedBattleTurnSnapshot = Omit<
  SnapshotEncoded<BattleTurnSnapshot>,
  | "actionResources"
  | "stunningStrikesUsedThisTurn"
  | "weaponDamageDiceRollChoicesUsedThisTurn"
  | "huntersPreyHordeBreakerUsedThisTurn"
> & {
  readonly actionResources: readonly (typeof RuntimeActionResourceSchema.Encoded)[];
  readonly stunningStrikesUsedThisTurn: readonly (typeof BattleTurnUnitExcludedUsageSchema.Encoded)[];
  readonly weaponDamageDiceRollChoicesUsedThisTurn: readonly (typeof BattleTurnUnitExcludedUsageSchema.Encoded)[];
  readonly huntersPreyHordeBreakerUsedThisTurn: readonly (typeof BattleTurnUnitExcludedUsageSchema.Encoded)[];
};

const BattleTurnSnapshotInferredSchema = Schema.Struct({
  actionResources: Schema.Array(RuntimeActionResourceSchema),
  actionTakenThisTurn: Schema.Boolean,
  bonusActionQuotaAvailable: Schema.Boolean,
  rolledTurnBehavior: Schema.NullOr(RolledTurnBehaviorSchema),
  objectInteraction: Schema.Literals(OBJECT_INTERACTION_STATES),
  spellSlotUsesThisTurn: Schema.Array(
    Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("pending"),
        combatantId: CombatantId,
      }),
      Schema.Struct({
        kind: Schema.Literal("committed"),
        combatantId: CombatantId,
      }),
    ]),
  ),
  levelOnePlusSpellCastsThisTurn: Schema.Array(CombatantId),
  quickenedLevelOnePlusSpellCastsThisTurn: Schema.Array(CombatantId),
  attackRollMadeThisTurn: Schema.Boolean,
  weaponChangeAfterAttack: Schema.Literals(WEAPON_CHANGE_AFTER_ATTACK_STATES),
  brutalStrikeChosenThisTurn: Schema.Boolean,
  selfAltitudeMovementSpentFeet: Schema.optionalKey(MovementFeet),
  markedDamageSecondaryTargetUses: Schema.optionalKey(
    Schema.NonEmptyArray(BattleProcedureExecutionRef).pipe(
      Schema.check(Schema.isUnique()),
    ),
  ),
  attackDamageRidersUsedThisTurn: Schema.Array(
    Schema.Struct({
      attackerId: CombatantId,
      procedureRef: BattleProcedureExecutionRef,
    }),
  ),
  stunningStrikesUsedThisTurn: Schema.Array(BattleTurnUnitExcludedUsageSchema),
  recklessAttackWhileRagingUsedThisTurn: Schema.Array(
    Schema.Struct({
      attackerId: CombatantId,
      recklessAttackSourceKey: BattleProcedureExecutionRef,
      rageSourceKey: BattleProcedureExecutionRef,
    }),
  ),
  weaponDamageDiceRollChoicesUsedThisTurn: Schema.Array(
    BattleTurnUnitExcludedUsageSchema,
  ),
  weaponMasteryCleaveAttackersUsedThisTurn: Schema.Array(CombatantId),
  attackRollDefensesTriggeredThisTurn: Schema.Array(
    Schema.Struct({
      sourceProcedureRef: BattleProcedureExecutionRef,
      defenderId: CombatantId,
      attackerId: CombatantId,
    }),
  ),
  huntersPreyHordeBreakerUsedThisTurn: Schema.Array(
    BattleTurnUnitExcludedUsageSchema,
  ),
  grapplerPunchAndGrabUsedThisTurn: Schema.Array(CombatantId),
  lightWeaponAttackMade: Schema.optionalKey(
    Schema.Struct({
      weaponItemId: BattleObjectId,
      extraAttackMade: Schema.optionalKey(Schema.Literal(true)),
    }),
  ),
  jumpDistanceMultiplier: Schema.NullOr(
    Schema.Struct({ multiplier: Schema.Literal(2) }),
  ),
  heightenedStepOfTheWindCarriedCreatures: Schema.Array(
    Schema.Struct({
      carrierId: CombatantId,
      carriedCreatureId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      movementDoesNotProvokeOpportunityAttacks: Schema.Literal(true),
      expires: Schema.Literal("endOfCarrierTurn"),
    }),
  ),
  dashMovementBonusFeet: MovementFeet,
  disengaged: Schema.Boolean,
});

const BattleTurnSnapshotSchema = portableCodec<
  BattleTurnSnapshot,
  EncodedBattleTurnSnapshot
>()(BattleTurnSnapshotInferredSchema);

const BattleCharacterResourceSnapshotSchema = Schema.Union([
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    usage: Schema.Literal("unlimited"),
    usedThisTurn: Schema.Boolean,
  }),
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    usage: Schema.Literal("limited"),
    usesRemaining: Schema.Finite,
    usedThisTurn: Schema.Boolean,
  }),
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    usage: Schema.Literal("pointPool"),
    pointsRemaining: Schema.Finite,
  }),
]);

const StatBlockResourcePoolStateSchema = Schema.Union([
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    kind: Schema.Literal("daily"),
    ownership: Schema.Literals(["shared", "each"]),
    usesMax: ResourceCount,
    usesRemaining: ResourceCount,
  }),
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    kind: Schema.Literal("recharge"),
    ownership: Schema.Literals(["shared", "each"]),
    minimumRoll: CreatureRechargeMinimumRollSchema,
    available: Schema.Boolean,
  }),
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    kind: Schema.Literal("recharge_after_rest"),
    ownership: Schema.Literals(["shared", "each"]),
    available: Schema.Boolean,
  }),
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    kind: Schema.Literal("legendaryActions"),
    usesMax: ResourceCount,
    usesRemaining: ResourceCount,
  }),
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    kind: Schema.Literal("failedSavingThrowSuccess"),
    usesMax: ResourceCount,
    usesRemaining: ResourceCount,
  }),
  Schema.Struct({
    resourcePoolRef: BattleResourcePoolExecutionRef,
    kind: Schema.Literal("thrownWeapon"),
    usesMax: ResourceCount,
    usesRemaining: ResourceCount,
  }),
]);

const SupportedStatBlockAttackRollMechanicsSchema: Schema.refine<
  SupportedCreatureAttackRollMechanics,
  typeof CreatureAttackRollMechanicsSchema
> = CreatureAttackRollMechanicsSchema.pipe(
  Schema.refine(creatureAttackRollMechanicsAreSupported, {
    message: "Unsupported Stat Block attack procedure mechanics.",
  }),
);

const SupportedStatBlockUnarmedStrikeRollMechanicsSchema: Schema.refine<
  SupportedCreatureAttackRollMechanics,
  typeof CreatureAttackRollMechanicsSchema
> = CreatureAttackRollMechanicsSchema.pipe(
  Schema.refine(creatureAttackRollMechanicsAreSupported, {
    message: "Unsupported Stat Block Unarmed Strike mechanics.",
  }),
);

const StatBlockTraitAttackRollModeSchema = Schema.Struct({
  mode: Schema.Literal("advantage"),
  predicate: Schema.Literal("nonIncapacitatedAllyWithin5FeetOfTarget"),
});

type StatBlockAttackProcedureCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"attack">;
  readonly section: Schema.Literals<readonly ["actions", "legendaryActions"]>;
  readonly procedureOrdinal: typeof StatBlockProcedureOrdinalSchema;
  readonly attack: typeof SupportedStatBlockAttackRollMechanicsSchema;
  readonly traitAttackRollModes: Schema.optionalKey<
    Schema.NonEmptyArray<typeof StatBlockTraitAttackRollModeSchema>
  >;
  readonly thrownWeaponPoolRef: Schema.optionalKey<
    typeof BattleResourcePoolExecutionRef
  >;
}>;

const StatBlockAttackProcedureSchema: StatBlockAttackProcedureCodec =
  Schema.Struct({
    kind: Schema.Literal("attack"),
    section: Schema.Literals(["actions", "legendaryActions"]),
    procedureOrdinal: StatBlockProcedureOrdinalSchema,
    attack: SupportedStatBlockAttackRollMechanicsSchema,
    traitAttackRollModes: Schema.optionalKey(
      Schema.NonEmptyArray(StatBlockTraitAttackRollModeSchema),
    ),
    thrownWeaponPoolRef: Schema.optionalKey(BattleResourcePoolExecutionRef),
  });

type StatBlockUnarmedStrikeProcedureCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"unarmedStrike">;
  readonly section: Schema.Literal<"actions">;
  readonly attack: typeof SupportedStatBlockUnarmedStrikeRollMechanicsSchema;
}>;

const StatBlockUnarmedStrikeProcedureSchema: StatBlockUnarmedStrikeProcedureCodec =
  Schema.Struct({
    kind: Schema.Literal("unarmedStrike"),
    section: Schema.Literal("actions"),
    attack: SupportedStatBlockUnarmedStrikeRollMechanicsSchema,
  });

const StatBlockSpellInvocationUnsupportedDispatchSchema = Schema.Struct({
  kind: Schema.Literal("unsupported"),
  reason: Schema.Literals(STAT_BLOCK_SPELL_INVOCATION_UNSUPPORTED_REASONS),
});
const StatBlockSpellInvocationDispatchSchema = Schema.Union([
  StatBlockSpellInvocationUnsupportedDispatchSchema,
  Schema.Struct({
    kind: Schema.Literal("executable"),
    executions: Schema.NonEmptyArray(
      Schema.suspend(() =>
        Schema.Union(
          Object.values(registeredSpellProcedureDeclarations()).flatMap(
            (declaration) =>
              "execution" in declaration
                ? [declaration.execution.executionSchema]
                : [],
          ),
        ).pipe(Schema.refine(isStatBlockSpellCastProcedureExecution)),
      ),
    ),
  }),
]);

function statBlockSpellcastingInvocationOutcomeSchema<
  const F extends Schema.Struct.Fields,
>(fields: F) {
  return Schema.Union([
    Schema.Struct({
      ...fields,
      invocationOrdinal: StatBlockSpellcastingInvocationOrdinal,
      kind: Schema.Literal("unrestricted"),
      dispatch: StatBlockSpellInvocationDispatchSchema,
    }),
    Schema.Struct({
      ...fields,
      invocationOrdinal: StatBlockSpellcastingInvocationOrdinal,
      kind: Schema.Literal("restricted"),
      deltas: StatBlockSpellInvocationDeltasSchema,
      dispatch: StatBlockSpellInvocationDispatchSchema,
    }),
  ]);
}
const StatBlockSpellcastingInvocationOutcomeSchema =
  statBlockSpellcastingInvocationOutcomeSchema({});

const StatBlockSpellcastingSpellSaveDcSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("PositiveInteger"),
);

const StatBlockSpellcastingGroupSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("at_will"),
    groupOrdinal: StatBlockSpellcastingGroupOrdinal,
    resourcePoolRefs: Schema.Tuple([]),
    invocations: Schema.NonEmptyArray(
      StatBlockSpellcastingInvocationOutcomeSchema,
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("limited"),
    groupOrdinal: StatBlockSpellcastingGroupOrdinal,
    resourceOwnership: Schema.Literal("shared"),
    resourcePoolRef: BattleResourcePoolExecutionRef,
    invocations: Schema.NonEmptyArray(
      StatBlockSpellcastingInvocationOutcomeSchema,
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("limited"),
    groupOrdinal: StatBlockSpellcastingGroupOrdinal,
    resourceOwnership: Schema.Literal("each"),
    invocations: Schema.NonEmptyArray(
      statBlockSpellcastingInvocationOutcomeSchema({
        resourcePoolRef: BattleResourcePoolExecutionRef,
      }),
    ),
  }),
]);

const EffectOccurrenceSourceProcedureSchema = Schema.Struct({
  kind: Schema.Literal("effectOccurrenceSource"),
  effectRef: BattleEffectExecutionRef,
  effectKind: Schema.Literals(EFFECT_OCCURRENCE_SOURCE_KINDS),
});

const StatBlockEmanationAuraProcedureSchema = Schema.Struct({
  kind: Schema.Literal("emanationAura"),
  aura: EmanationAuraSchema,
});

const StatBlockSpellcastingProcedureSchema = Schema.Struct({
  kind: Schema.Literal("spellcasting"),
  section: Schema.Literals(["actions", "bonusActions"]),
  procedureOrdinal: StatBlockProcedureOrdinalSchema,
  ability: AbilitySchema,
  spellSaveDc: Schema.optionalKey(StatBlockSpellcastingSpellSaveDcSchema),
  spellAttackBonus: Schema.optionalKey(IntegerSchema),
  components: Schema.optionalKey(
    Schema.Struct({
      v: Schema.Boolean,
      s: Schema.Boolean,
      m: Schema.Literals(["required", "notRequired"]),
    }),
  ),
  groups: Schema.NonEmptyArray(StatBlockSpellcastingGroupSchema),
});

const StatBlockMultiattackProcedureSchema = Schema.Struct({
  kind: Schema.Literal("multiattack"),
  section: Schema.Literal("actions"),
  procedureOrdinal: StatBlockProcedureOrdinalSchema,
  dispatchOccurrences: Schema.NonEmptyArray(
    Schema.NonEmptyArray(BattleStatBlockProcedureExecutionRef),
  ),
  perLivingHead: Schema.optionalKey(Schema.Literal(true)),
});

const HeadCountSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("NonNegativeInteger"),
);
const StatBlockMultipleHeadsStateSchema = Schema.Struct({
  livingHeads: HeadCountSchema,
  headsDiedSinceLastTurn: HeadCountSchema,
  damageTakenThisTurn: HeadCountSchema,
  growthPrevented: Schema.Boolean,
  opportunityAttackReactionsSpent: HeadCountSchema,
  headsAtMultiattack: HeadCountSchema,
});

const StatBlockBonusActionOptionProcedureSchema = Schema.Struct({
  kind: Schema.Literal("bonusActionOption"),
  section: Schema.Literal("bonusActions"),
  procedureOrdinal: StatBlockProcedureOrdinalSchema,
  standardActions: Schema.NonEmptyArray(
    Schema.Literals(SUPPORTED_STAT_BLOCK_BONUS_ACTION_STANDARD_ACTIONS),
  ),
});

const StatBlockBonusActionEffectProcedureSchema = Schema.Struct({
  kind: Schema.Literal("bonusActionEffect"),
  section: Schema.Literal("bonusActions"),
  procedureOrdinal: StatBlockProcedureOrdinalSchema,
  effect: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("savingThrowCondition"),
      ability: AbilitySchema,
      dc: DifficultyClass,
      condition: Schema.Literals(STAT_BLOCK_BONUS_ACTION_CONDITIONS),
      until: Schema.Literals(STAT_BLOCK_BONUS_ACTION_CONDITION_ENDS),
      rangeFeet: MovementFeet,
    }),
    Schema.Struct({
      kind: Schema.Literal("relocationWithRider"),
      maxDistanceFeet: MovementFeet,
    }),
    Schema.Struct({
      kind: Schema.Literal("healing"),
      rangeFeet: MovementFeet,
      amount: Schema.Struct({
        dice: Schema.Number,
        dieSize: Schema.Number,
        flat: Schema.Number,
      }),
    }),
  ]),
});

type StatBlockProcedureBindingSnapshotMemberCodec<
  Procedure extends Schema.Top,
  ResourcePoolRefs extends Schema.Top,
> = Schema.Struct<{
  readonly procedureRef: typeof BattleStatBlockProcedureExecutionRef;
  readonly procedure: Procedure;
  readonly resourcePoolRefs: ResourcePoolRefs;
}>;

const StatBlockAttackProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof StatBlockAttackProcedureSchema,
  Schema.$Array<typeof BattleResourcePoolExecutionRef>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: StatBlockAttackProcedureSchema,
  resourcePoolRefs: Schema.Array(BattleResourcePoolExecutionRef),
});
const StatBlockUnarmedStrikeProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof StatBlockUnarmedStrikeProcedureSchema,
  Schema.$Array<typeof BattleResourcePoolExecutionRef>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: StatBlockUnarmedStrikeProcedureSchema,
  resourcePoolRefs: Schema.Array(BattleResourcePoolExecutionRef),
});
const StatBlockMultiattackProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof StatBlockMultiattackProcedureSchema,
  Schema.$Array<typeof BattleResourcePoolExecutionRef>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: StatBlockMultiattackProcedureSchema,
  resourcePoolRefs: Schema.Array(BattleResourcePoolExecutionRef),
});
const StatBlockBonusActionOptionProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof StatBlockBonusActionOptionProcedureSchema,
  Schema.$Array<typeof BattleResourcePoolExecutionRef>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: StatBlockBonusActionOptionProcedureSchema,
  resourcePoolRefs: Schema.Array(BattleResourcePoolExecutionRef),
});
const StatBlockBonusActionEffectProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof StatBlockBonusActionEffectProcedureSchema,
  Schema.$Array<typeof BattleResourcePoolExecutionRef>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: StatBlockBonusActionEffectProcedureSchema,
  resourcePoolRefs: Schema.Array(BattleResourcePoolExecutionRef),
});
const StatBlockSpellcastingProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof StatBlockSpellcastingProcedureSchema,
  Schema.Tuple<[]>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: StatBlockSpellcastingProcedureSchema,
  resourcePoolRefs: Schema.Tuple([]),
});
const StatBlockEffectOccurrenceSourceProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof EffectOccurrenceSourceProcedureSchema,
  Schema.Tuple<[]>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: EffectOccurrenceSourceProcedureSchema,
  resourcePoolRefs: Schema.Tuple([]),
});
const StatBlockEmanationAuraProcedureBindingSnapshotMember: StatBlockProcedureBindingSnapshotMemberCodec<
  typeof StatBlockEmanationAuraProcedureSchema,
  Schema.Tuple<[]>
> = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  procedure: StatBlockEmanationAuraProcedureSchema,
  resourcePoolRefs: Schema.Tuple([]),
});

const StatBlockProcedureBindingSnapshotMembers = [
  StatBlockAttackProcedureBindingSnapshotMember,
  StatBlockUnarmedStrikeProcedureBindingSnapshotMember,
  StatBlockMultiattackProcedureBindingSnapshotMember,
  StatBlockBonusActionOptionProcedureBindingSnapshotMember,
  StatBlockBonusActionEffectProcedureBindingSnapshotMember,
  StatBlockSpellcastingProcedureBindingSnapshotMember,
  StatBlockEmanationAuraProcedureBindingSnapshotMember,
  StatBlockEffectOccurrenceSourceProcedureBindingSnapshotMember,
] as const;
type StatBlockProcedureBindingSnapshotCodec = Schema.Union<
  typeof StatBlockProcedureBindingSnapshotMembers
>;
const StatBlockProcedureBindingSnapshotSchema: StatBlockProcedureBindingSnapshotCodec =
  Schema.Union(StatBlockProcedureBindingSnapshotMembers);

type StatBlockExecutionSnapshotShapeCodec = Schema.Struct<{
  readonly scopeRef: typeof BattleStatBlockExecutionScopeRef;
  readonly procedureBindings: Schema.$Array<
    typeof StatBlockProcedureBindingSnapshotSchema
  >;
  readonly resourcePools: Schema.$Array<
    typeof StatBlockResourcePoolStateSchema
  >;
  readonly multipleHeads: Schema.optionalKey<
    typeof StatBlockMultipleHeadsStateSchema
  >;
}>;

const StatBlockExecutionSnapshotShapeSchema: StatBlockExecutionSnapshotShapeCodec =
  Schema.Struct({
    scopeRef: BattleStatBlockExecutionScopeRef,
    procedureBindings: Schema.Array(StatBlockProcedureBindingSnapshotSchema),
    resourcePools: Schema.Array(StatBlockResourcePoolStateSchema),
    multipleHeads: Schema.optionalKey(StatBlockMultipleHeadsStateSchema),
  });

export const StatBlockExecutionSnapshotSchema: Schema.Codec<
  StatBlockExecutionSnapshot,
  Schema.Codec.Encoded<StatBlockExecutionSnapshotShapeCodec>,
  never,
  never
> = portableCodec<
  StatBlockExecutionSnapshot,
  Schema.Codec.Encoded<StatBlockExecutionSnapshotShapeCodec>
>()(
  StatBlockExecutionSnapshotShapeSchema.pipe(
    Schema.check(
      Schema.makeFilter(statBlockExecutionSnapshotGraphIsValid, {
        message:
          "Stat Block execution snapshot has an invalid reference graph.",
      }),
    ),
  ),
);

type StatBlockExecutionSnapshotInvariantInput = Schema.Schema.Type<
  typeof StatBlockExecutionSnapshotShapeSchema
>;
type StatBlockProcedureBindingInvariantInput = Schema.Schema.Type<
  typeof StatBlockProcedureBindingSnapshotSchema
>;
type StatBlockAttackProcedureBindingInvariantInput = Extract<
  StatBlockProcedureBindingInvariantInput,
  { readonly procedure: { readonly kind: "attack" } }
>;
type StatBlockResourcePoolInvariantInput = Schema.Schema.Type<
  typeof StatBlockResourcePoolStateSchema
>;

function statBlockExecutionSnapshotGraphIsValid(
  snapshot: StatBlockExecutionSnapshotInvariantInput,
): boolean {
  if (!statBlockSpellDispatchBindingsAreValid(snapshot.procedureBindings))
    return false;
  const procedureRefs = snapshot.procedureBindings.map(
    (binding) => binding.procedureRef,
  );
  const procedureOrdinalKeys = snapshot.procedureBindings.flatMap(
    ({ procedure }) =>
      procedure.kind === "emanationAura"
        ? []
        : [runtimeProcedureOrdinalKey(procedure)],
  );

  const actionAttackRefs = new Set(
    snapshot.procedureBindings.flatMap((binding) =>
      binding.procedure.kind === "attack" &&
      binding.procedure.section === "actions"
        ? [binding.procedureRef]
        : [],
    ),
  );
  const resourcePoolRefs = snapshot.resourcePools.map(
    (pool) => pool.resourcePoolRef,
  );
  const resourcePoolRefSet = new Set(resourcePoolRefs);
  const resourcePoolsByRef = new Map(
    snapshot.resourcePools.map((pool) => [pool.resourcePoolRef, pool]),
  );
  const limitedUseActionAttackRefs = new Set(
    snapshot.procedureBindings.flatMap((binding) =>
      binding.procedure.kind === "attack" &&
      binding.procedure.section === "actions" &&
      binding.resourcePoolRefs.some(
        (resourcePoolRef) =>
          resourcePoolsByRef.get(resourcePoolRef)?.kind !== "legendaryActions",
      )
        ? [binding.procedureRef]
        : [],
    ),
  );
  const bindingCountByPoolRef = new Map<
    BattleResourcePoolExecutionRef,
    number
  >();
  for (const binding of snapshot.procedureBindings) {
    for (const resourcePoolRef of statBlockProcedureResourcePoolRefs(binding)) {
      bindingCountByPoolRef.set(
        resourcePoolRef,
        (bindingCountByPoolRef.get(resourcePoolRef) ?? 0) + 1,
      );
    }
  }
  const legendaryBindings = snapshot.procedureBindings.filter(
    (binding) =>
      binding.procedure.kind === "attack" &&
      binding.procedure.section === "legendaryActions",
  );
  const legendaryPool = snapshot.resourcePools.find(
    (pool) => pool.kind === "legendaryActions",
  );
  return (
    statBlockExecutionSnapshotRefsAreValid({
      snapshot,
      procedureRefs,
      procedureOrdinalKeys,
      resourcePoolRefs,
      resourcePoolRefSet,
    }) &&
    snapshot.resourcePools.every((pool) =>
      resourcePoolStateGraphIsValid(pool, bindingCountByPoolRef),
    ) &&
    snapshot.procedureBindings.every((binding) =>
      statBlockProcedureBindingGraphIsValid({
        binding,
        resourcePoolsByRef,
        legendaryPool,
        actionAttackRefs,
        limitedUseActionAttackRefs,
      }),
    ) &&
    creaturePoolCardinalitiesAreValid(
      snapshot.resourcePools,
      legendaryBindings.length,
    )
  );
}

function statBlockExecutionSnapshotRefsAreValid(input: {
  readonly snapshot: StatBlockExecutionSnapshotInvariantInput;
  readonly procedureRefs: readonly BattleStatBlockProcedureExecutionRef[];
  readonly procedureOrdinalKeys: readonly string[];
  readonly resourcePoolRefs: readonly BattleResourcePoolExecutionRef[];
  readonly resourcePoolRefSet: ReadonlySet<BattleResourcePoolExecutionRef>;
}): boolean {
  return (
    battleStatBlockExecutionScopeRefIsWellFormed(input.snapshot.scopeRef) &&
    input.procedureRefs.every((ref) =>
      battleProcedureExecutionRefBelongsToScope(ref, input.snapshot.scopeRef),
    ) &&
    input.resourcePoolRefs.every((ref) =>
      battleResourcePoolExecutionRefBelongsToScope(
        ref,
        input.snapshot.scopeRef,
      ),
    ) &&
    new Set(input.procedureRefs).size === input.procedureRefs.length &&
    new Set(input.procedureOrdinalKeys).size ===
      input.procedureOrdinalKeys.length &&
    input.resourcePoolRefSet.size === input.resourcePoolRefs.length
  );
}

function statBlockProcedureBindingGraphIsValid(input: {
  readonly binding: StatBlockProcedureBindingInvariantInput;
  readonly resourcePoolsByRef: ReadonlyMap<
    BattleResourcePoolExecutionRef,
    StatBlockResourcePoolInvariantInput
  >;
  readonly legendaryPool: StatBlockResourcePoolInvariantInput | undefined;
  readonly actionAttackRefs: ReadonlySet<BattleStatBlockProcedureExecutionRef>;
  readonly limitedUseActionAttackRefs: ReadonlySet<BattleStatBlockProcedureExecutionRef>;
}): boolean {
  const resourcePoolRefs = statBlockProcedureResourcePoolRefs(input.binding);
  const pools = resourcePoolRefs.flatMap((ref) => {
    const pool = input.resourcePoolsByRef.get(ref);
    return pool === undefined ? [] : [pool];
  });
  return (
    statBlockProcedureResourceRefsAreUnique(input.binding) &&
    pools.length === resourcePoolRefs.length &&
    statBlockProcedurePoolShapeIsValid(input.binding, pools) &&
    thrownWeaponPoolRefIsValid(input.binding, input.resourcePoolsByRef) &&
    legendaryProcedurePoolOwnershipIsValid(
      input.binding,
      input.legendaryPool,
    ) &&
    multiattackBindingDispatchIsValid(
      input.binding,
      input.actionAttackRefs,
      input.limitedUseActionAttackRefs,
    ) &&
    bonusActionOptionBindingIsNonempty(input.binding) &&
    spellcastingInvocationCoordinatesAreCanonical(input.binding)
  );
}

function spellcastingInvocationCoordinatesAreCanonical(
  binding: StatBlockProcedureBindingInvariantInput,
): boolean {
  return (
    binding.procedure.kind !== "spellcasting" ||
    binding.procedure.groups.every(
      (group, groupIndex) =>
        group.groupOrdinal === groupIndex &&
        group.invocations.every(
          (invocation, invocationIndex) =>
            invocation.invocationOrdinal === invocationIndex,
        ),
    )
  );
}

function statBlockProcedurePoolShapeIsValid(
  binding: StatBlockProcedureBindingInvariantInput,
  pools: readonly StatBlockResourcePoolInvariantInput[],
): boolean {
  const legendaryPoolCount = pools.filter(
    (pool) => pool.kind === "legendaryActions",
  ).length;
  // Checked by thrownWeaponPoolRefIsValid; it limits no use of the attack.
  const thrownWeaponPoolCount = pools.filter(
    (pool) => pool.kind === "thrownWeapon",
  ).length;
  const limitedUsePoolCount =
    pools.length - legendaryPoolCount - thrownWeaponPoolCount;
  if (statBlockProcedureRequiresNoResourcePools(binding.procedure.kind)) {
    return pools.length === 0;
  }
  if (
    binding.procedure.kind !== "attack" ||
    binding.procedure.section === "actions"
  ) {
    return legendaryPoolCount === 0;
  }
  return legendaryPoolCount <= 1 && limitedUsePoolCount <= 1;
}

/**
 * An attack's thrown-weapon pool is the only thrown-weapon pool it names, and
 * it names it apart from the pools every use of the attack spends.
 */
function thrownWeaponPoolRefIsValid(
  binding: StatBlockProcedureBindingInvariantInput,
  resourcePoolsByRef: ReadonlyMap<
    BattleResourcePoolExecutionRef,
    StatBlockResourcePoolInvariantInput
  >,
): boolean {
  const isThrownWeaponPool = (ref: BattleResourcePoolExecutionRef) =>
    resourcePoolsByRef.get(ref)?.kind === "thrownWeapon";
  const thrownWeaponPoolRef = statBlockThrownWeaponPoolRef(binding);
  return (
    !binding.resourcePoolRefs.some(isThrownWeaponPool) &&
    (thrownWeaponPoolRef === undefined ||
      isThrownWeaponPool(thrownWeaponPoolRef))
  );
}

function statBlockThrownWeaponPoolRef(
  binding: StatBlockProcedureBindingInvariantInput,
): BattleResourcePoolExecutionRef | undefined {
  return isStatBlockAttackProcedureBindingInvariantInput(binding)
    ? binding.procedure.thrownWeaponPoolRef
    : undefined;
}

function statBlockProcedureRequiresNoResourcePools(
  kind: StatBlockProcedureBindingInvariantInput["procedure"]["kind"],
): boolean {
  return (
    kind === "unarmedStrike" ||
    kind === "emanationAura" ||
    kind === "effectOccurrenceSource"
  );
}

function statBlockProcedureResourcePoolRefs(
  binding: StatBlockProcedureBindingInvariantInput,
): readonly BattleResourcePoolExecutionRef[] {
  const thrownWeaponPoolRef = statBlockThrownWeaponPoolRef(binding);
  return binding.procedure.kind === "spellcasting"
    ? [
        ...binding.resourcePoolRefs,
        ...binding.procedure.groups.flatMap(statBlockSpellcastingGroupPoolRefs),
      ]
    : [
        ...binding.resourcePoolRefs,
        ...(thrownWeaponPoolRef === undefined ? [] : [thrownWeaponPoolRef]),
      ];
}

function statBlockProcedureResourceRefsAreUnique(
  binding: StatBlockProcedureBindingInvariantInput,
): boolean {
  if (binding.procedure.kind !== "spellcasting") {
    return (
      new Set(binding.resourcePoolRefs).size === binding.resourcePoolRefs.length
    );
  }
  return binding.procedure.groups.every(
    (group) =>
      new Set(statBlockSpellcastingGroupPoolRefs(group)).size ===
      statBlockSpellcastingGroupPoolRefs(group).length,
  );
}

function legendaryProcedurePoolOwnershipIsValid(
  binding: StatBlockProcedureBindingInvariantInput,
  legendaryPool: StatBlockResourcePoolInvariantInput | undefined,
): boolean {
  if (!isStatBlockAttackProcedureBindingInvariantInput(binding)) {
    return true;
  }
  if (binding.procedure.section !== "legendaryActions") {
    return true;
  }
  return (
    legendaryPool !== undefined &&
    binding.resourcePoolRefs.includes(legendaryPool.resourcePoolRef)
  );
}

function isStatBlockAttackProcedureBindingInvariantInput(
  binding: StatBlockProcedureBindingInvariantInput,
): binding is StatBlockAttackProcedureBindingInvariantInput {
  return binding.procedure.kind === "attack";
}

function multiattackBindingDispatchIsValid(
  binding: StatBlockProcedureBindingInvariantInput,
  actionAttackRefs: ReadonlySet<BattleStatBlockProcedureExecutionRef>,
  limitedUseActionAttackRefs: ReadonlySet<BattleStatBlockProcedureExecutionRef>,
): boolean {
  if (binding.procedure.kind !== "multiattack") return true;
  const occurrences = binding.procedure.dispatchOccurrences;
  const dispatchRefs = occurrences.flat();
  return (
    dispatchRefs.length > 0 &&
    dispatchRefs.every((ref) => actionAttackRefs.has(ref)) &&
    multiattackOccurrencesAreEqualOrDisjoint(occurrences) &&
    multiattackDispatchesRespectLimitedUse(
      occurrences.flatMap((occurrence) =>
        occurrence.length === 1 ? occurrence : [],
      ),
      limitedUseActionAttackRefs,
    )
  );
}

/**
 * A procedure listed by two Multiattack occurrences is listed by equal
 * occurrences, so any occurrence that lists an attack can pay for it.
 */
function multiattackOccurrencesAreEqualOrDisjoint(
  occurrences: readonly (readonly BattleStatBlockProcedureExecutionRef[])[],
): boolean {
  const occurrenceKeyByRef = new Map<
    BattleStatBlockProcedureExecutionRef,
    string
  >();
  for (const occurrence of occurrences) {
    const key = JSON.stringify(occurrence);
    if (new Set(occurrence).size !== occurrence.length) return false;
    for (const procedureRef of occurrence) {
      const seenKey = occurrenceKeyByRef.get(procedureRef);
      if (seenKey !== undefined && seenKey !== key) return false;
      occurrenceKeyByRef.set(procedureRef, key);
    }
  }
  return true;
}

function bonusActionOptionBindingIsNonempty(
  binding: StatBlockProcedureBindingInvariantInput,
): boolean {
  return (
    binding.procedure.kind !== "bonusActionOption" ||
    binding.procedure.standardActions.length > 0
  );
}

/** A creature has one pool for all its Legendary Actions, and at most one for its choices to succeed on a failed saving throw. */
function creaturePoolCardinalitiesAreValid(
  pools: readonly StatBlockResourcePoolInvariantInput[],
  legendaryBindingCount: number,
): boolean {
  const count = (kind: StatBlockResourcePoolInvariantInput["kind"]) =>
    pools.filter((pool) => pool.kind === kind).length;
  return (
    count("legendaryActions") === (legendaryBindingCount === 0 ? 0 : 1) &&
    count("failedSavingThrowSuccess") <= 1
  );
}

/** A trait's aura has no procedure ordinal; its reference alone is unique. */
function runtimeProcedureOrdinalKey(
  procedure: Exclude<
    StatBlockProcedureBindingInvariantInput["procedure"],
    { readonly kind: "emanationAura" }
  >,
): string {
  if (procedure.kind === "unarmedStrike") return "actions:unarmedStrike";
  if (procedure.kind === "effectOccurrenceSource") {
    return `effectOccurrenceSource:${procedure.effectRef}`;
  }
  const section =
    procedure.kind === "attack"
      ? procedure.section
      : procedure.kind === "bonusActionOption" ||
          procedure.kind === "bonusActionEffect"
        ? "bonusActions"
        : procedure.kind === "spellcasting"
          ? procedure.section
          : "actions";
  return `${section}:${procedure.procedureOrdinal}`;
}

function resourcePoolStateGraphIsValid(
  pool: StatBlockResourcePoolInvariantInput,
  bindingCountByPoolRef: ReadonlyMap<BattleResourcePoolExecutionRef, number>,
): boolean {
  const count = bindingCountByPoolRef.get(pool.resourcePoolRef) ?? 0;
  if (!resourcePoolUsageBoundsAreValid(pool)) return false;
  if (pool.kind === "legendaryActions") return true;
  // A trait owns this pool, so no procedure spends from it.
  if (pool.kind === "failedSavingThrowSuccess") return count === 0;
  if (pool.kind === "thrownWeapon") return count >= 1;
  return pool.ownership === "shared" ? count >= 1 : count === 1;
}

function resourcePoolUsageBoundsAreValid(
  pool: StatBlockResourcePoolInvariantInput,
): boolean {
  if (!("usesMax" in pool)) return true;
  return (
    Number(pool.usesMax) >= 1 &&
    Number(pool.usesRemaining) >= 0 &&
    Number(pool.usesRemaining) <= Number(pool.usesMax)
  );
}

/**
 * A limited-use attack is listed by at most one fixed Multiattack occurrence.
 * A choice may offer it again, since each choice can take another attack.
 */
function multiattackDispatchesRespectLimitedUse(
  dispatchProcedureRefs: readonly BattleStatBlockProcedureExecutionRef[],
  limitedUseActionAttackRefs: ReadonlySet<BattleStatBlockProcedureExecutionRef>,
): boolean {
  const seenLimitedUseRefs = new Set<BattleStatBlockProcedureExecutionRef>();
  for (const procedureRef of dispatchProcedureRefs) {
    if (!limitedUseActionAttackRefs.has(procedureRef)) continue;
    if (seenLimitedUseRefs.has(procedureRef)) return false;
    seenLimitedUseRefs.add(procedureRef);
  }
  return true;
}

const CharacterUnitProcedureSourceSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("intrinsic") }),
  Schema.Struct({
    kind: Schema.Literal("resourcePool"),
    resourcePoolRef: BattleResourcePoolExecutionRef,
  }),
]);

const CharacterUnitFeatureProcedureSnapshotSchema = Schema.Struct({
  kind: Schema.Literal("unitFeature"),
  source: CharacterUnitProcedureSourceSchema,
  execution: UnitFeatureProcedureExecutionSchema,
});
const CharacterUnitSupportProcedureSnapshotSchema = Schema.Struct({
  kind: Schema.Literal("unitSupportProfile"),
  source: CharacterUnitProcedureSourceSchema,
  execution: UnitSupportProcedureExecutionSchema,
});
type CharacterUnitProcedureSnapshotCodec = Schema.Union<
  readonly [
    typeof CharacterUnitFeatureProcedureSnapshotSchema,
    typeof CharacterUnitSupportProcedureSnapshotSchema,
  ]
>;
const CharacterUnitProcedureSnapshotSchema: CharacterUnitProcedureSnapshotCodec =
  Schema.Union([
    CharacterUnitFeatureProcedureSnapshotSchema,
    CharacterUnitSupportProcedureSnapshotSchema,
  ]);

type CharacterProcedureBindingSnapshotMemberCodec<
  Procedure extends Schema.Top,
> = Schema.Struct<{
  readonly procedureRef: typeof BattleProcedureExecutionRef;
  readonly procedure: Procedure;
}>;

const CharacterUnitProcedureBindingSnapshotMember: CharacterProcedureBindingSnapshotMemberCodec<
  typeof CharacterUnitProcedureSnapshotSchema
> = Schema.Struct({
  procedureRef: BattleProcedureExecutionRef,
  procedure: CharacterUnitProcedureSnapshotSchema,
});
const CharacterSpellInvocationProcedureBindingSnapshotMember: CharacterProcedureBindingSnapshotMemberCodec<
  Schema.Struct<{
    readonly kind: Schema.Literal<"spellInvocation">;
    readonly executionFacts: typeof SpellExecutionFactsSchema;
  }>
> = Schema.Struct({
  procedureRef: BattleProcedureExecutionRef,
  procedure: Schema.Struct({
    kind: Schema.Literal("spellInvocation"),
    executionFacts: SpellExecutionFactsSchema,
  }),
});
const CharacterUnavailableSpellInvocationProcedureBindingSnapshotMember: CharacterProcedureBindingSnapshotMemberCodec<
  Schema.Struct<{
    readonly kind: Schema.Literal<"unavailableSpellInvocation">;
  }>
> = Schema.Struct({
  procedureRef: BattleProcedureExecutionRef,
  procedure: Schema.Struct({
    kind: Schema.Literal("unavailableSpellInvocation"),
  }),
});
const CharacterEffectOccurrenceSourceProcedureBindingSnapshotMember: CharacterProcedureBindingSnapshotMemberCodec<
  typeof EffectOccurrenceSourceProcedureSchema
> = Schema.Struct({
  procedureRef: BattleProcedureExecutionRef,
  procedure: EffectOccurrenceSourceProcedureSchema,
});

const CharacterHeldItemProcedureSchema = Schema.Struct({
  kind: Schema.Literals(CHARACTER_HELD_ITEM_PROCEDURE_KINDS),
  instanceId: OwnedItemInstanceIdSchema,
});
const CharacterHeldItemProcedureBindingSnapshotMember: CharacterProcedureBindingSnapshotMemberCodec<
  typeof CharacterHeldItemProcedureSchema
> = Schema.Struct({
  procedureRef: BattleProcedureExecutionRef,
  procedure: CharacterHeldItemProcedureSchema,
});

const CharacterProcedureBindingSnapshotMembers = [
  CharacterUnitProcedureBindingSnapshotMember,
  CharacterSpellInvocationProcedureBindingSnapshotMember,
  CharacterUnavailableSpellInvocationProcedureBindingSnapshotMember,
  CharacterEffectOccurrenceSourceProcedureBindingSnapshotMember,
  CharacterHeldItemProcedureBindingSnapshotMember,
] as const;
type CharacterProcedureBindingSnapshotCodec = Schema.Union<
  typeof CharacterProcedureBindingSnapshotMembers
>;
const CharacterProcedureBindingSnapshotSchema: CharacterProcedureBindingSnapshotCodec =
  Schema.Union(CharacterProcedureBindingSnapshotMembers);

const HeroicInspirationSchema = Schema.Union([
  Schema.Struct({ tag: Schema.Literal(NO_HEROIC_INSPIRATION.tag) }),
  Schema.Struct({ tag: Schema.Literal(HEROIC_INSPIRATION_AVAILABLE.tag) }),
]);

const CharacterBattleCreatureOriginSnapshotSchema = Schema.Struct({
  kind: Schema.Literal("character"),
  characterId: CharacterIdSchema,
  attunement: Schema.optionalKey(
    Schema.Struct({ kind: Schema.Literals(["available", "ended"]) }),
  ),
  execution: Schema.Struct({
    scopeRef: BattleCharacterExecutionScopeRef,
    // Procedure allocation is runtime state, never part of a durable
    // checkpoint. The exact optional field rejects legacy cursor payloads
    // instead of silently accepting a second snapshot shape.
    nextProcedureOrdinal: Schema.optionalKey(Schema.Never),
    procedureBindings: Schema.Array(CharacterProcedureBindingSnapshotSchema),
  }),
  attackExecution: Schema.Struct({
    scopeRef: BattleAttackExecutionScopeRef,
    attackProcedureRef: Schema.Union([
      BattleAttackProcedureExecutionRef,
      Schema.Null,
    ]),
    unarmedStrikeProcedureRef: BattleAttackProcedureExecutionRef,
    offHandAttackProcedureRef: Schema.Union([
      BattleAttackProcedureExecutionRef,
      Schema.Null,
    ]),
    otherOwnedWeaponAttackProcedureRefs: Schema.Array(
      BattleAttackProcedureExecutionRef,
    ),
  }),
  resources: Schema.Array(BattleCharacterResourceSnapshotSchema),
  heroicInspiration: HeroicInspirationSchema,
  druidWildShapeAvailableForms: Schema.Array(
    Schema.Struct({
      statBlockId: StatBlockId,
      execution: StatBlockExecutionSnapshotSchema,
    }),
  ),
  spellcasting: Schema.Union([
    Schema.Struct({
      spellSlots: Schema.Array(
        Schema.Struct({
          slotPool: SpellSlotPool,
          spellLevel: SpellSlotLevel,
          count: ResourceCount,
          expended: ResourceCount,
        }),
      ),
    }),
    Schema.Null,
  ]),
});

const StatBlockBattleCreatureOriginSnapshotSchema = Schema.Struct({
  kind: Schema.Literal("statBlock"),
  statBlockId: StatBlockId,
  execution: StatBlockExecutionSnapshotSchema,
});

const BattleActiveEffectOccurrenceLocationSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("nonSpatial") }),
  Schema.Struct({ kind: Schema.Literal("area"), areaId: BattleAreaId }),
  Schema.Struct({
    kind: Schema.Literal("line"),
    areaId: BattleAreaId,
    directionId: BattleLineDirectionId,
  }),
  Schema.Struct({ kind: Schema.Literal("object"), objectId: BattleObjectId }),
]);

const BattleCreatureSnapshotCommonFields = {
  combatantId: CombatantId,
  trueFormOrigin: Schema.optionalKey(
    Schema.Union([
      CharacterBattleCreatureOriginSnapshotSchema,
      StatBlockBattleCreatureOriginSnapshotSchema,
    ]),
  ),
  summonerId: Schema.optionalKey(CombatantId),
  orders: Schema.optionalKey(
    Schema.Literals(SUMMONED_CREATURE_ORDERS_STATUSES),
  ),
  fadesUntilRound: Schema.optionalKey(BattleRoundSchema),
  bodyReanimated: Schema.optionalKey(Schema.Literal(true)),
  mountId: Schema.optionalKey(CombatantId),
  initiative: InitiativeScoreSchema,
  hp: HpSchema,
  maxHp: HpSchema,
  tempHp: HpSchema,
  nextEffectOrdinal: BattleEffectExecutionOrdinal,
  activeEffectOccurrences: Schema.Array(
    Schema.Struct({
      kind: Schema.Literal("activeEffect"),
      effectRef: BattleEffectExecutionRef,
      activeEffectKind: Schema.Literals(BATTLE_ACTIVE_EFFECT_KINDS),
      location: BattleActiveEffectOccurrenceLocationSchema,
    }),
  ),
  armorClass: BattleArmorClassSchema,
  size: Schema.Literals(SIZES),
  exhaustionLevel: Schema.Literals(BATTLE_EXHAUSTION_LEVELS),
  zeroHpLifecycle: BattleCreatureZeroHpLifecycleSnapshotSchema,
  conditions: Schema.Array(Schema.Literals(ALL_CONDITIONS)),
  awayFromBattlefield: Schema.optionalKey(
    Schema.Literals(BATTLE_CREATURE_AWAY_PLACES),
  ),
  concentrating: Schema.Boolean,
  dodging: Schema.Boolean,
  reactionAvailable: Schema.Boolean,
  ammunitionStocks: BattleAmmunitionStocksSchema,
  movement: Schema.Struct({
    speedFeet: MovementFeet,
    spentFeet: MovementFeet,
    remainingFeet: MovementFeet,
    speedKinds: Schema.Array(
      Schema.Struct({
        kind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
        speedFeet: MovementFeet,
        remainingFeet: MovementFeet,
      }),
    ),
  }),
};

const BattleCreatureSnapshotInvariantShapeSchema = Schema.Struct({
  ...BattleCreatureSnapshotCommonFields,
  origin: Schema.Union([
    CharacterBattleCreatureOriginSnapshotSchema,
    StatBlockBattleCreatureOriginSnapshotSchema,
  ]),
});

type BattleCreatureSnapshotInvariantInput = Schema.Schema.Type<
  typeof BattleCreatureSnapshotInvariantShapeSchema
>;
type AssignableTo<Expected, Actual extends Expected> = Actual;
type EncodedCharacterBattleCreatureOrigin = AssignableTo<
  Extract<BattleCreatureOriginSnapshot, { readonly kind: "character" }>,
  Extract<
    BattleCreatureSnapshotInvariantInput["origin"],
    { readonly kind: "character" }
  >
>;

function zeroHpLifecycleSnapshotIsDead(
  lifecycle: BattleCreatureSnapshotInvariantInput["zeroHpLifecycle"],
): boolean {
  return lifecycle.policy === "diesAtZeroHp"
    ? lifecycle.dead
    : lifecycle.deathSaves.tag === "dead";
}

type EncodedTrueFormSource = {
  readonly origin: BattleCreatureSnapshotInvariantInput["origin"];
  readonly trueFormOrigin?:
    | BattleCreatureSnapshotInvariantInput["origin"]
    | undefined;
};

/** What the creature is without a form a spell gave it: its effects and spells are its own. */
function serializedTrueFormOrigin(
  combatant: EncodedTrueFormSource,
): BattleCreatureSnapshotInvariantInput["origin"] {
  return combatant.trueFormOrigin ?? combatant.origin;
}

/** The form a spell gave the creature, if one did, and what it is without it. */
function serializedOrigins(
  combatant: EncodedTrueFormSource,
): readonly BattleCreatureSnapshotInvariantInput["origin"][] {
  return combatant.trueFormOrigin === undefined
    ? [combatant.origin]
    : [combatant.origin, combatant.trueFormOrigin];
}

function battleCreatureSnapshotInvariantsHold(
  snapshot: BattleCreatureSnapshotInvariantInput,
): boolean {
  return (
    battleCreatureSnapshotCommonInvariantsHold(snapshot) &&
    (snapshot.trueFormOrigin === undefined ||
      snapshot.origin.kind === "statBlock") &&
    serializedOrigins(snapshot).every((origin) =>
      battleCreatureOriginSnapshotInvariantsHold(snapshot, origin),
    )
  );
}

function battleCreatureOriginSnapshotInvariantsHold(
  snapshot: BattleCreatureSnapshotInvariantInput,
  origin: BattleCreatureSnapshotInvariantInput["origin"],
): boolean {
  if (origin.kind === "statBlock") {
    return (
      battleStatBlockExecutionScopeRefBelongsToCombatant(
        origin.execution.scopeRef,
        snapshot.combatantId,
      ) &&
      (origin.execution.multipleHeads?.livingHeads !== 0 ||
        zeroHpLifecycleSnapshotIsDead(snapshot.zeroHpLifecycle))
    );
  }
  return characterBattleCreatureSnapshotInvariantsHold(
    origin,
    snapshot.combatantId,
  );
}

function characterBattleCreatureSnapshotInvariantsHold(
  characterOrigin: EncodedCharacterBattleCreatureOrigin,
  combatantId: CombatantId,
): boolean {
  return (
    battleCharacterExecutionScopeRefBelongsToCombatant(
      characterOrigin.execution.scopeRef,
      combatantId,
    ) &&
    characterProcedureBindingsAreValid(characterOrigin) &&
    characterOrigin.resources.every((resource) =>
      battleResourcePoolExecutionRefBelongsToScope(
        resource.resourcePoolRef,
        characterOrigin.execution.scopeRef,
      ),
    ) &&
    new Set(
      characterOrigin.resources.map((resource) => resource.resourcePoolRef),
    ).size === characterOrigin.resources.length &&
    battleAttackExecutionScopeRefBelongsToCombatant(
      characterOrigin.attackExecution.scopeRef,
      combatantId,
    ) &&
    characterAttackExecutionRefsMatchLayout(
      characterOrigin.attackExecution.scopeRef,
      characterOrigin.attackExecution,
    ) &&
    characterWildShapeFormScopesAreValid(characterOrigin, combatantId)
  );
}

function characterProcedureBindingsAreValid(
  characterOrigin: EncodedCharacterBattleCreatureOrigin,
): boolean {
  const { procedureBindings, scopeRef } = characterOrigin.execution;
  return (
    procedureBindings.every((binding) =>
      battleProcedureExecutionRefBelongsToScope(binding.procedureRef, scopeRef),
    ) &&
    new Set(procedureBindings.map((binding) => binding.procedureRef)).size ===
      procedureBindings.length &&
    spellScopedClassFeatureBindingsAreValid(procedureBindings) &&
    procedureBindings.every((binding) =>
      characterProcedureBindingSourceIsValid(
        binding,
        characterOrigin.resources,
      ),
    )
  );
}

function spellScopedClassFeatureBindingsAreValid(
  bindings: EncodedCharacterBattleCreatureOrigin["execution"]["procedureBindings"],
): boolean {
  const spellRefs = new Set(
    bindings.flatMap(({ procedure, procedureRef }) =>
      procedure.kind === "spellInvocation" ||
      procedure.kind === "unavailableSpellInvocation"
        ? [procedureRef]
        : [],
    ),
  );
  const checkedKinds = new Set<
    "markedDamageSecondaryTarget" | "spellConcentrationDamageProtection"
  >();
  return bindings.every(({ procedure }) => {
    if (
      procedure.kind !== "unitSupportProfile" ||
      typeof procedure.execution !== "object"
    )
      return true;
    const { execution, source } = procedure;
    if (
      execution.kind !== "markedDamageSecondaryTarget" &&
      execution.kind !== "spellConcentrationDamageProtection"
    )
      return true;
    const refs = Match.value(execution).pipe(
      Match.when(
        { kind: "markedDamageSecondaryTarget" },
        ({ markSpellProcedureRefs }) => markSpellProcedureRefs,
      ),
      Match.when(
        { kind: "spellConcentrationDamageProtection" },
        ({ spellProcedureRefs }) => spellProcedureRefs,
      ),
      Match.exhaustive,
    );
    if (checkedKinds.has(execution.kind)) return false;
    checkedKinds.add(execution.kind);
    return (
      source.kind === "intrinsic" &&
      new Set(refs).size === refs.length &&
      refs.every((ref) => spellRefs.has(ref))
    );
  });
}

function characterProcedureBindingSourceIsValid(
  binding: EncodedCharacterBattleCreatureOrigin["execution"]["procedureBindings"][number],
  resources: EncodedCharacterBattleCreatureOrigin["resources"],
): boolean {
  const { procedure } = binding;
  if (
    procedure.kind !== "unitFeature" &&
    procedure.kind !== "unitSupportProfile"
  ) {
    return true;
  }
  const { source } = procedure;
  if (source.kind === "intrinsic") return true;
  return resources.some(
    (resource) => resource.resourcePoolRef === source.resourcePoolRef,
  );
}

function characterWildShapeFormScopesAreValid(
  origin: EncodedCharacterBattleCreatureOrigin,
  combatantId: CombatantId,
): boolean {
  const scopeRefs = origin.druidWildShapeAvailableForms.map(
    (form) => form.execution.scopeRef,
  );
  return (
    scopeRefs.every((scopeRef) =>
      battleStatBlockExecutionScopeRefBelongsToCombatant(scopeRef, combatantId),
    ) && new Set(scopeRefs).size === scopeRefs.length
  );
}

function battleCreatureSnapshotCommonInvariantsHold(
  snapshot: BattleCreatureSnapshotInvariantInput,
): boolean {
  if (
    new Set(snapshot.activeEffectOccurrences.map(({ effectRef }) => effectRef))
      .size !== snapshot.activeEffectOccurrences.length
  ) {
    return false;
  }
  if (
    carriedAmmunitionStockIssues(
      snapshot.origin.kind,
      snapshot.ammunitionStocks,
    ).length > 0
  ) {
    return false;
  }
  return snapshot.activeEffectOccurrences.every(
    (occurrence) =>
      serializedActiveEffectOccurrenceLocationMatchesKind(occurrence) &&
      battleEffectExecutionRefOrdinalIsBefore(
        occurrence.effectRef,
        serializedTrueFormOrigin(snapshot).execution.scopeRef,
        snapshot.nextEffectOrdinal,
      ),
  );
}

function serializedActiveEffectOccurrenceLocationMatchesKind(
  occurrence: BattleCreatureSnapshotInvariantInput["activeEffectOccurrences"][number],
): boolean {
  return Match.value(
    battleActiveEffectOccurrenceSpatialClass(occurrence.activeEffectKind),
  ).pipe(
    Match.when(
      "anchored",
      () =>
        occurrence.location.kind === "area" ||
        occurrence.location.kind === "object",
    ),
    Match.whenOr(
      "area",
      "line",
      "nonSpatial",
      "object",
      (spatialClass) => occurrence.location.kind === spatialClass,
    ),
    Match.exhaustive,
  );
}

const battleCreatureSnapshotInvariantAnnotations = {
  message:
    "Execution scopes, procedure refs, resource refs, and active-effect refs must be unique and owned by their combatant.",
};

const BattleCreatureSnapshotShapeSchema = Schema.Union([
  Schema.Struct({
    ...BattleCreatureSnapshotCommonFields,
    displayName: Schema.optionalKey(Schema.Never),
    origin: CharacterBattleCreatureOriginSnapshotSchema,
  }),
  Schema.Struct({
    ...BattleCreatureSnapshotCommonFields,
    displayName: Schema.optionalKey(Schema.Never),
    origin: StatBlockBattleCreatureOriginSnapshotSchema,
  }),
]);

type BattleCreatureSnapshotDomainInput = AssignableTo<
  Schema.Schema.Type<typeof BattleCreatureSnapshotShapeSchema>,
  BattleCreatureSnapshot
>;

const BattleCreatureSnapshotSchema = BattleCreatureSnapshotShapeSchema.pipe(
  Schema.check(
    Schema.makeFilter<BattleCreatureSnapshotDomainInput>(
      (snapshot) =>
        Schema.is(BattleCreatureSnapshotInvariantShapeSchema)(snapshot) &&
        battleCreatureSnapshotInvariantsHold(snapshot),
      battleCreatureSnapshotInvariantAnnotations,
    ),
  ),
);

const BattlePresentedCreatureSnapshotShapeSchema = Schema.Union([
  Schema.Struct({
    ...BattleCreatureSnapshotCommonFields,
    displayName: BattleCreatureDisplayNameSchema,
    origin: CharacterBattleCreatureOriginSnapshotSchema,
  }),
  Schema.Struct({
    ...BattleCreatureSnapshotCommonFields,
    displayName: BattleCreatureDisplayNameSchema,
    origin: StatBlockBattleCreatureOriginSnapshotSchema,
  }),
]);

type BattlePresentedCreatureSnapshotDomainInput = AssignableTo<
  Schema.Schema.Type<typeof BattlePresentedCreatureSnapshotShapeSchema>,
  BattlePresentedCreatureSnapshot
>;

const BattlePresentedCreatureSnapshotSchema =
  BattlePresentedCreatureSnapshotShapeSchema.pipe(
    Schema.check(
      Schema.makeFilter<BattlePresentedCreatureSnapshotDomainInput>(
        (snapshot) =>
          Schema.is(BattleCreatureSnapshotInvariantShapeSchema)(snapshot) &&
          battleCreatureSnapshotInvariantsHold(snapshot),
        battleCreatureSnapshotInvariantAnnotations,
      ),
    ),
  );

const ClassicNonSrdMechanicsUnitSchema = Schema.Struct({
  id: UnitId,
  syntheticLabel: Schema.String,
  provenance: Schema.Struct({
    kind: Schema.Literal("classic-2024-mechanics-source-lane"),
  }),
  kind: Schema.Literal("class_feature"),
  mechanics: Schema.Struct({
    family: Schema.Literal("alternate_action_cost"),
    from: Schema.Struct({
      kind: Schema.Literal("standard_action"),
      actions: Schema.Array(Schema.Literals(STANDARD_ACTION_KINDS)),
    }),
    to: Schema.Struct({ kind: Schema.Literal("bonus_action") }),
  }),
});

type BattleUnitSupportSourceCodec = Schema.Union<
  readonly [typeof UnitRecordSchema, typeof ClassicNonSrdMechanicsUnitSchema]
>;

export const BattleUnitSupportSourceSchema: Schema.Codec<
  Schema.Schema.Type<BattleUnitSupportSourceCodec>,
  Schema.Codec.Encoded<BattleUnitSupportSourceCodec>,
  never,
  never
> = portableCodec<
  Schema.Schema.Type<BattleUnitSupportSourceCodec>,
  Schema.Codec.Encoded<BattleUnitSupportSourceCodec>
>()(Schema.Union([UnitRecordSchema, ClassicNonSrdMechanicsUnitSchema]));

export const BattleSpellPresentationSchema = Schema.Struct({
  kind: Schema.Literal("spell"),
  procedureRef: BattleProcedureExecutionRef,
  invocation: SpellInvocationRefSchema,
});

const StatBlockProcedurePresentationJoinIssueSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("statBlockProcedurePresentationJoinIssue"),
    reason: Schema.Literal("missingPresentation"),
    section: Schema.Literals(STAT_BLOCK_ACTION_PROJECTION_SECTIONS),
    procedureOrdinal: StatBlockProcedureOrdinalSchema,
    executionKind: Schema.Literals(STAT_BLOCK_EXECUTABLE_PROCEDURE_KINDS),
  }),
  Schema.Struct({
    tag: Schema.Literal("statBlockProcedurePresentationJoinIssue"),
    reason: Schema.Literal("presentationKindMismatch"),
    section: Schema.Literals(STAT_BLOCK_ACTION_PROJECTION_SECTIONS),
    procedureOrdinal: StatBlockProcedureOrdinalSchema,
    executionKind: Schema.Literals(STAT_BLOCK_EXECUTABLE_PROCEDURE_KINDS),
    presentationKind: Schema.Literals(STAT_BLOCK_PROCEDURE_PRESENTATION_KINDS),
  }),
]);

const AttackPresentationJoinIssueSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("attackPresentationJoinIssue"),
    reason: Schema.Literals(ATTACK_PRESENTATION_SIMPLE_JOIN_ISSUE_REASONS),
  }),
  Schema.Struct({
    tag: Schema.Literal("attackPresentationJoinIssue"),
    reason: Schema.Literal("statBlockProcedurePresentationJoin"),
    issues: Schema.NonEmptyArray(StatBlockProcedurePresentationJoinIssueSchema),
  }),
]) satisfies Schema.Codec<AttackPresentationJoinIssue, unknown>;

export const BattleActPresentationSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("intrinsic") }),
  Schema.Struct({
    kind: Schema.Literal("presentationIssue"),
    issue: AttackPresentationJoinIssueSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("attack"),
    procedureRef: Schema.Union([
      BattleAttackProcedureExecutionRef,
      BattleStatBlockProcedureExecutionRef,
    ]),
    name: NonEmptyTrimmedStringSchema,
  }),
  BattleSpellPresentationSchema,
  Schema.Struct({
    kind: Schema.Literal("unit"),
    procedureRef: BattleProcedureExecutionRef,
    unitId: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal("druidWildShapeForm"),
    procedureRef: BattleProcedureExecutionRef,
    formExecutionRef: BattleStatBlockExecutionScopeRef,
    unitId: Schema.String,
    formStatBlockId: StatBlockId,
  }),
]);

const BattleReadiedSpellSnapshotSchema = Schema.Struct({
  casterId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  trigger: Schema.Literals(BATTLE_READIED_SPELL_TRIGGERS),
  expiresAt: OngoingFeatureExpirationSchema,
});

const BattleReadiedResponseSnapshotSchema = Schema.Struct({
  actorId: CombatantId,
  trigger: ReadyTriggerDescription,
  response: BattleReadyResponseSnapshotSchema,
  expiresAt: OngoingFeatureExpirationSchema,
});

const BattleHelpAttackSnapshotSchema = Schema.Struct({
  helperId: CombatantId,
  allyId: CombatantId,
  targetEnemyId: CombatantId,
  expiresAt: OngoingFeatureExpirationSchema,
});

const BattleHelpAbilityCheckSnapshotSchema = Schema.Struct({
  helperId: CombatantId,
  allyId: CombatantId,
  skill: Schema.Literals(BATTLE_SURFACE_SKILLS),
});

const BattleReactionModifierChoiceSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literals([
      "attackRollReduction",
      "abilityCheckReduction",
      "damageRollReduction",
    ]),
    procedureRef: BattleProcedureExecutionRef,
    reduction: Schema.Struct({
      kind: Schema.Literal("rolled"),
      dice: Schema.Literal(1),
      flatModifier: Schema.Finite,
      dieSize: Schema.Literals([6, 8, 10, 12]),
      spends: Schema.Struct({
        resourcePoolRef: BattleResourcePoolExecutionRef,
        amount: Schema.Literal(1),
      }),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("attackDamageReduction"),
    procedureRef: BattleProcedureExecutionRef,
    reduction: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("halfDamage"),
      }),
      Schema.Struct({
        kind: Schema.Literal("rolled"),
        flatModifier: Schema.Finite,
        dieSize: Schema.Literal(10),
      }),
    ]),
    zeroDamageRedirect: Schema.optionalKey(
      Schema.Struct({
        spends: Schema.Struct({
          resourcePoolRef: BattleResourcePoolExecutionRef,
          amount: Schema.Literal(1),
        }),
        saveAbility: Schema.Literal("dex"),
        saveDc: DifficultyClass,
        damageDice: Schema.Struct({
          dice: Schema.Literal(2),
          dieSize: DamageDieSizeSchema,
        }),
        damageAbilityModifier: AbilityModifier,
        attackKind: Schema.Literals(["melee", "ranged"]),
        targetGate: Schema.Struct({
          melee: Schema.Literal("visibleWithin5Feet"),
          ranged: Schema.Literal("visibleWithin60FeetWithoutTotalCover"),
        }),
      }),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("fallDamageReduction"),
    procedureRef: BattleProcedureExecutionRef,
    reduction: Schema.Struct({
      kind: Schema.Literal("flat"),
      amount: DamageAmount,
    }),
  }),
]);

type BattleInterruptProcedureChoiceFields = Schema.Struct.Fields & {
  readonly initialHoles?: never;
};

type PairedBattleInterruptProcedureChoiceMember<
  Fields extends BattleInterruptProcedureChoiceFields,
> = {
  readonly labeled: Schema.Struct<
    Fields & { readonly initialHoles: Schema.$Array<typeof BattleHoleSchema> }
  >;
  readonly mechanical: Schema.Struct<
    Fields & {
      readonly initialHoles: Schema.$Array<typeof BattleMechanicalHoleSchema>;
    }
  >;
};

function pairedBattleInterruptProcedureChoiceMember<
  const Fields extends BattleInterruptProcedureChoiceFields,
>(fields: Fields): PairedBattleInterruptProcedureChoiceMember<Fields> {
  return {
    labeled: Schema.Struct({
      ...fields,
      initialHoles: Schema.Array(BattleHoleSchema),
    }),
    mechanical: Schema.Struct({
      ...fields,
      initialHoles: Schema.Array(BattleMechanicalHoleSchema),
    }),
  };
}

const BattleReactionSightRequirementSchema = Schema.Struct({
  targetId: CombatantId,
  withinFeet: Schema.optionalKey(MovementFeet),
  sightFacts: Schema.Literals(["required", "optional"]),
});

const BattleInterruptProcedureChoiceMembers = [
  pairedBattleInterruptProcedureChoiceMember({
    kind: Schema.Literal("nestedProcedure"),
    subject: BattleInterruptSubjectSchema,
  }),
  pairedBattleInterruptProcedureChoiceMember({
    kind: Schema.Literal("reactionModifier"),
    responderId: CombatantId,
    modifier: BattleReactionModifierChoiceSchema,
    sightRequirement: Schema.optionalKey(BattleReactionSightRequirementSchema),
  }),
] as const;
const FirstBattleInterruptProcedureChoiceMember =
  BattleInterruptProcedureChoiceMembers[0];
const BattleInterruptProcedureModifierChoiceMember =
  BattleInterruptProcedureChoiceMembers[1];
type BattleInterruptProcedureChoiceCodec = Schema.Union<
  readonly [
    (typeof BattleInterruptProcedureChoiceMembers)[0]["labeled"],
    (typeof BattleInterruptProcedureChoiceMembers)[1]["labeled"],
  ]
>;
const BattleInterruptProcedureChoiceUnfilteredSchema: BattleInterruptProcedureChoiceCodec =
  Schema.Union([
    FirstBattleInterruptProcedureChoiceMember.labeled,
    BattleInterruptProcedureModifierChoiceMember.labeled,
  ]);

type BattleMechanicalInterruptProcedureChoiceCodec = Schema.Union<
  readonly [
    (typeof BattleInterruptProcedureChoiceMembers)[0]["mechanical"],
    (typeof BattleInterruptProcedureChoiceMembers)[1]["mechanical"],
  ]
>;
const BattleMechanicalInterruptProcedureChoiceUnfilteredSchema: BattleMechanicalInterruptProcedureChoiceCodec =
  Schema.Union([
    FirstBattleInterruptProcedureChoiceMember.mechanical,
    BattleInterruptProcedureModifierChoiceMember.mechanical,
  ]);
export const BattleInterruptProcedureChoiceSchema: typeof BattleInterruptProcedureChoiceUnfilteredSchema =
  BattleInterruptProcedureChoiceUnfilteredSchema;
export const BattleMechanicalInterruptProcedureChoiceSchema: typeof BattleMechanicalInterruptProcedureChoiceUnfilteredSchema =
  BattleMechanicalInterruptProcedureChoiceUnfilteredSchema;

export const BattleInterruptProcedureChoiceWithSubjectSchema: typeof FirstBattleInterruptProcedureChoiceMember.labeled =
  FirstBattleInterruptProcedureChoiceMember.labeled;
export const BattleInterruptProcedureModifierChoiceSchema: typeof BattleInterruptProcedureModifierChoiceMember.labeled =
  BattleInterruptProcedureModifierChoiceMember.labeled;

const BattleLightEmitterEndOfTurnExpirationSchema = Schema.Struct({
  kind: Schema.Literal("endOfTurn"),
  combatantId: CombatantId,
  round: BattleRoundSchema,
});

const BattleSpellLightEmitterMechanicalFields = {
  kind: Schema.Literal("spellLightEmitter"),
  sourceProcedureRef: BattleProcedureExecutionRef,
  sourceCombatantId: CombatantId,
  attachment: BattleLightEmitterAttachmentSchema,
  emission: IlluminationEmissionSchema,
  opaqueCoverInteraction: EmitterOpaqueCoverInteractionSchema,
  expiresAt: BattleActiveEffectExpirationSchema,
};

const BattleProjectedSpellLightEmitterFields = {
  ...BattleSpellLightEmitterMechanicalFields,
  effectRef: Schema.optionalKey(Schema.Never),
};

const BattleStoredSpellLightEmitterFields = {
  ...BattleSpellLightEmitterMechanicalFields,
  effectRef: BattleEffectExecutionRef,
};

const BattleProjectedSpellLightEmitterSchema = Schema.Union([
  Schema.Struct({
    ...BattleProjectedSpellLightEmitterFields,
    sourceEffectId: BattleSpellEffectOccurrenceId,
    sourceSpellLevel: BattleSpellEffectLevel,
  }),
  Schema.Struct({
    ...BattleProjectedSpellLightEmitterFields,
    sourceEffectId: Schema.optionalKey(Schema.Never),
    sourceSpellLevel: Schema.optionalKey(Schema.Never),
  }),
]);

const BattleStoredSpellLightEmitterSchema = Schema.Union([
  Schema.Struct({
    ...BattleStoredSpellLightEmitterFields,
    sourceEffectId: BattleSpellEffectOccurrenceId,
    sourceSpellLevel: BattleSpellEffectLevel,
    revealEffectRef: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleStoredSpellLightEmitterFields,
    sourceEffectId: Schema.optionalKey(Schema.Never),
    sourceSpellLevel: Schema.optionalKey(Schema.Never),
    revealEffectRef: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...BattleStoredSpellLightEmitterFields,
    attachment: Schema.Struct({
      kind: Schema.Literal("combatant"),
      combatantId: CombatantId,
    }),
    ...CreatureRevealEmissionFactsSchema.fields,
    expiresAt: BattleLightEmitterEndOfTurnExpirationSchema,
    sourceEffectId: Schema.optionalKey(Schema.Never),
    sourceSpellLevel: Schema.optionalKey(Schema.Never),
    revealEffectRef: BattleEffectExecutionRef,
  }),
]);

const BattleProjectedObjectInvisibleRevealLightEmitterSchema = Schema.Struct({
  effectRef: Schema.optionalKey(Schema.Never),
  kind: Schema.Literal("objectInvisibleRevealLightEmitter"),
  sourceProcedureRef: BattleProcedureExecutionRef,
  sourceCombatantId: CombatantId,
  objectId: BattleObjectId,
  emission: DimIlluminationEmissionSchema,
  expiresAt: BattleLightEmitterEndOfTurnExpirationSchema,
});

const BattleStoredObjectInvisibleRevealLightEmitterSchema = Schema.Struct({
  effectRef: BattleEffectExecutionRef,
  kind: Schema.Literal("objectInvisibleRevealLightEmitter"),
  sourceProcedureRef: BattleProcedureExecutionRef,
  sourceCombatantId: CombatantId,
  objectId: BattleObjectId,
  emission: DimIlluminationEmissionSchema,
  expiresAt: BattleLightEmitterEndOfTurnExpirationSchema,
});

const BattleStoredLightEmitterSchema = Schema.Union([
  BattleStoredSpellLightEmitterSchema,
  BattleStoredObjectInvisibleRevealLightEmitterSchema,
]);

const BattleLightEmitterSchema = Schema.Union([
  BattleProjectedSpellLightEmitterSchema,
  Schema.Struct({
    effectRef: Schema.optionalKey(Schema.Never),
    kind: Schema.Literal("unitFeatureLightEmitter"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    sourceCombatantId: CombatantId,
    attachment: BattleLightEmitterAttachmentSchema,
    emission: IlluminationEmissionSchema,
    opaqueCoverInteraction: EmitterOpaqueCoverInteractionSchema,
    expiresAt: BattleActiveEffectExpirationSchema,
  }),
  BattleProjectedObjectInvisibleRevealLightEmitterSchema,
]);

const BattlePointOriginSphereAreaSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginSphere"),
  areaId: BattleAreaId,
  radiusFeet: MovementFeet,
});

const BattlePointOriginCylinderAreaSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginCylinder"),
  areaId: BattleAreaId,
  radiusFeet: MovementFeet,
  heightFeet: MovementFeet,
});

const BattleConcentrationWithDurationExpirationSchema = Schema.Struct({
  kind: Schema.Literal("concentration"),
  combatantId: CombatantId,
  durationTicks: ElapsedTimeTicksSchema,
});
const BattleDurationExpirationSchema = Schema.Struct({
  kind: Schema.Literal("duration"),
  durationTicks: ElapsedTimeTicksSchema,
});
const BattleConcentrationOrDurationExpirationSchema = Schema.Union([
  BattleConcentrationWithDurationExpirationSchema,
  BattleDurationExpirationSchema,
]);

const BattleObscurementZoneSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("spellObscurementZone"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    sourceCombatantId: CombatantId,
    obscurement: Schema.Literals(["lightlyObscured", "heavilyObscured"]),
    area: Schema.Union([
      BattlePointOriginSphereAreaSchema,
      BattlePointOriginCylinderAreaSchema,
      Schema.Struct({
        kind: Schema.Literal("pointOriginCube"),
        areaId: BattleAreaId,
        sideFeet: MovementFeet,
      }),
    ]),
    expiresAt: BattleConcentrationOrDurationExpirationSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellMagicalDarknessZone"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    sourceCombatantId: CombatantId,
    area: BattlePointOriginSphereAreaSchema,
    expiresAt: BattleConcentrationOrDurationExpirationSchema,
  }),
]);

const BattleCompanionSnapshotSchema = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("present"),
    ownerId: CombatantId,
    companionId: CombatantId,
    identity: BattleCompanionIdentitySchema,
    protocol: BattleCompanionProtocolSchema,
    formAccess: Schema.Literal("spawnedCompanion"),
    resolvedStatBlockId: BattleCompanionResolvedStatBlockIdSchema,
    creatureTypeOverride: SpawnedCompanionCreatureTypeOverrideSchema,
    initiative: InitiativeScoreSchema,
    placement: BattleCompanionPlacementSchema,
  }),
  Schema.Struct({
    status: Schema.Literal("present"),
    ownerId: CombatantId,
    companionId: CombatantId,
    identity: BattleCompanionIdentitySchema,
    protocol: BattleCompanionProtocolSchema,
    formAccess: Schema.Literal("pactOfTheChain"),
    resolvedStatBlockId: BattleCompanionResolvedStatBlockIdSchema,
    creatureTypeOverride: SpawnedCompanionCreatureTypeOverrideSchema,
    initiative: InitiativeScoreSchema,
    placement: BattleCompanionPlacementSchema,
  }),
  Schema.Struct({
    status: Schema.Literal("temporarilyDismissed"),
    ownerId: CombatantId,
    identity: BattleCompanionIdentitySchema,
    protocol: BattleCompanionProtocolSchema,
    reappearanceCombatantId: CombatantId,
    formAccess: Schema.Literal("spawnedCompanion"),
    resolvedStatBlockId: BattleCompanionResolvedStatBlockIdSchema,
    creatureTypeOverride: SpawnedCompanionCreatureTypeOverrideSchema,
    hitPoints: BattleCompanionHitPointsSchema,
    ammunitionStocks: BattleAmmunitionStocksSchema,
    reactionAvailable: Schema.Boolean,
  }),
  Schema.Struct({
    status: Schema.Literal("temporarilyDismissed"),
    ownerId: CombatantId,
    identity: BattleCompanionIdentitySchema,
    protocol: BattleCompanionProtocolSchema,
    reappearanceCombatantId: CombatantId,
    formAccess: Schema.Literal("pactOfTheChain"),
    resolvedStatBlockId: BattleCompanionResolvedStatBlockIdSchema,
    creatureTypeOverride: SpawnedCompanionCreatureTypeOverrideSchema,
    hitPoints: BattleCompanionHitPointsSchema,
    ammunitionStocks: BattleAmmunitionStocksSchema,
    reactionAvailable: Schema.Boolean,
  }),
  Schema.Struct({
    status: Schema.Literal("disappearedAtZeroHitPoints"),
    ownerId: CombatantId,
    identity: BattleCompanionIdentitySchema,
    protocol: BattleCompanionProtocolSchema,
    formAccess: Schema.Literal("spawnedCompanion"),
    resolvedStatBlockId: BattleCompanionResolvedStatBlockIdSchema,
    creatureTypeOverride: SpawnedCompanionCreatureTypeOverrideSchema,
    reactionAvailable: Schema.Boolean,
  }),
  Schema.Struct({
    status: Schema.Literal("disappearedAtZeroHitPoints"),
    ownerId: CombatantId,
    identity: BattleCompanionIdentitySchema,
    protocol: BattleCompanionProtocolSchema,
    formAccess: Schema.Literal("pactOfTheChain"),
    resolvedStatBlockId: BattleCompanionResolvedStatBlockIdSchema,
    creatureTypeOverride: SpawnedCompanionCreatureTypeOverrideSchema,
    reactionAvailable: Schema.Boolean,
  }),
]);

type EncodedBattleCreatureSnapshot = BattleCreatureSnapshotInvariantInput;
type EncodedBattleInterruptChoice =
  typeof BattleInterruptProcedureChoiceSchema.Type;
type EncodedNestedInterruptChoice = Extract<
  EncodedBattleInterruptChoice,
  { readonly kind: "nestedProcedure" }
>;
type EncodedBattleReadiedSpellSnapshot =
  typeof BattleReadiedSpellSnapshotSchema.Type;
type EncodedBattleReadiedResponseSnapshot =
  typeof BattleReadiedResponseSnapshotSchema.Type;
type EncodedBattleSubject = typeof BattleSubjectSchema.Type;
type EncodedRuntimeCommandBattleSubject = Extract<
  EncodedBattleSubject,
  { readonly tag: "runtimeCommand" }
>;
type EncodedBattleHole = typeof BattleHolePayloadUnionSchema.Type;
type EncodedBattleStoredLightEmitter =
  typeof BattleStoredLightEmitterSchema.Type;
type SerializedActiveEffectKind =
  EncodedBattleCreatureSnapshot["activeEffectOccurrences"][number]["activeEffectKind"];
type SerializedActiveEffectLocationExpectation =
  | { readonly kind: "identityOnly" }
  | { readonly kind: "nonSpatial" }
  | { readonly kind: "area"; readonly areaId: BattleAreaId }
  | {
      readonly kind: "line";
      readonly areaId: BattleAreaId;
      readonly directionId: BattleLineDirectionId;
    }
  | { readonly kind: "object"; readonly objectId: BattleObjectId };
type SerializedEffectOccurrenceExpectation =
  | {
      readonly kind: "activeEffect";
      readonly activeEffectKinds: readonly [
        SerializedActiveEffectKind,
        ...SerializedActiveEffectKind[],
      ];
      readonly location: SerializedActiveEffectLocationExpectation;
    }
  | { readonly kind: "storedLightEmitter" };
type EncodedBattleActDiscoveryCandidate =
  typeof BattleActDiscoveryCandidateSchema.Type;
type EncodedBattleInterruptProcedureChoice =
  typeof BattleInterruptProcedureChoiceSchema.Type;

type SerializedExecutionReferenceOwnership =
  | {
      readonly kind: "subjectProcedure";
      readonly ref: BattleProcedureExecutionRef;
      readonly ownerId: CombatantId | undefined;
    }
  | {
      readonly kind: "execution";
      readonly ref: string;
      readonly ownerId: CombatantId | undefined;
    }
  | {
      readonly kind: "effectOccurrence";
      readonly ref: BattleEffectExecutionRef;
      readonly ownerId: CombatantId | undefined;
      readonly expectation: SerializedEffectOccurrenceExpectation;
    };

function serializedExecutionReference(
  ref: string,
  ownerId: CombatantId | undefined,
): Extract<SerializedExecutionReferenceOwnership, { kind: "execution" }> {
  return { kind: "execution", ref, ownerId };
}

function serializedEffectOccurrenceReference(
  ref: BattleEffectExecutionRef,
  expectation: SerializedEffectOccurrenceExpectation,
  ownerId: CombatantId | undefined,
): SerializedExecutionReferenceOwnership {
  return {
    kind: "effectOccurrence",
    ref,
    ownerId,
    expectation,
  };
}

function serializedOngoingSpellOccurrenceExpectation(
  effect: Schema.Schema.Type<typeof BattleOngoingSpellOccurrenceRefSchema>,
): SerializedEffectOccurrenceExpectation {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      spellActiveEffect: ({ activeEffectKind }) => ({
        kind: "activeEffect" as const,
        activeEffectKinds: [activeEffectKind] as const,
        location: { kind: "identityOnly" as const },
      }),
      spellLightEmitter: () => ({ kind: "storedLightEmitter" as const }),
    }),
  );
}

function serializedSubjectProcedureReference(
  ref: BattleProcedureExecutionRef,
  ownerId: CombatantId | undefined,
): Extract<
  SerializedExecutionReferenceOwnership,
  { kind: "subjectProcedure" }
> {
  return { kind: "subjectProcedure", ref, ownerId };
}

const noSerializedExecutionReferences =
  (): readonly SerializedExecutionReferenceOwnership[] => [];

function savingThrowBonusReferences(
  bonuses: readonly Schema.Schema.Type<
    typeof BattleSavingThrowBonusProjectionSchema
  >[],
): readonly SerializedExecutionReferenceOwnership[] {
  return bonuses.flatMap((bonus) =>
    Match.value(bonus).pipe(
      Match.discriminatorsExhaustive("kind")({
        rollModifier: (term) => d20RollModifierTermReferences([term]),
        effect: (effect) => [
          serializedExecutionReference(
            effect.sourceProcedureRef,
            effect.sourceCombatantId,
          ),
        ],
        cover: () => [],
      }),
    ),
  );
}

// An effect's or an aura's term names the procedure its creature owns, or the
// effect if it outlives its source; an Exhaustion or worn item term names none.
function d20RollModifierTermReferences(
  terms:
    | readonly (
        | {
            readonly source: "rollModifierEffect" | "emanationAura";
            readonly sourceProcedureRef: BattleProcedureExecutionRef;
            readonly sourceCombatantId: CombatantId;
          }
        | {
            readonly source: "rollModifierEffect";
            readonly effectRef: BattleEffectExecutionRef;
          }
        | { readonly source: "exhaustion" | "wornItem" }
      )[]
    | undefined,
): readonly SerializedExecutionReferenceOwnership[] {
  return (terms ?? []).flatMap((term) =>
    "sourceProcedureRef" in term
      ? [
          serializedExecutionReference(
            term.sourceProcedureRef,
            term.sourceCombatantId,
          ),
        ]
      : "effectRef" in term
        ? [
            serializedEffectOccurrenceReference(
              term.effectRef,
              {
                kind: "activeEffect",
                activeEffectKinds: ["d20RollModifier"],
                location: { kind: "identityOnly" },
              },
              undefined,
            ),
          ]
        : [],
  );
}

function serializedBattleHoleExecutionReferences(
  hole: EncodedBattleHole,
): readonly SerializedExecutionReferenceOwnership[] {
  const source = (
    ref: BattleProcedureExecutionRef,
    ownerId?: CombatantId,
  ): SerializedExecutionReferenceOwnership =>
    serializedSubjectProcedureReference(ref, ownerId);
  const owned = (
    ref: string,
    ownerId: CombatantId,
  ): SerializedExecutionReferenceOwnership =>
    serializedExecutionReference(ref, ownerId);
  const bound = (ref: string): SerializedExecutionReferenceOwnership =>
    serializedExecutionReference(ref, undefined);
  const boundOccurrence = (
    ref: BattleEffectExecutionRef,
    expectation: SerializedEffectOccurrenceExpectation,
    ownerId?: CombatantId,
  ): SerializedExecutionReferenceOwnership =>
    serializedEffectOccurrenceReference(ref, expectation, ownerId);
  const activeEffect = (
    activeEffectKind: SerializedActiveEffectKind,
    location: SerializedActiveEffectLocationExpectation = {
      kind: "identityOnly",
    },
  ): SerializedEffectOccurrenceExpectation => ({
    kind: "activeEffect",
    activeEffectKinds: [activeEffectKind],
    location,
  });
  const turnEndDamageEffect: SerializedEffectOccurrenceExpectation = {
    kind: "activeEffect",
    activeEffectKinds: [
      "spellTurnEndDamage",
      "attackAndAbilityCheckRollModeEndTurnSave",
    ],
    location: { kind: "identityOnly" },
  };
  const damageOccurrenceReferences = (
    occurrence: Schema.Schema.Type<typeof BattleDamageOccurrenceSourceSchema>,
    ownerId: CombatantId,
  ): readonly SerializedExecutionReferenceOwnership[] =>
    Match.value(occurrence).pipe(
      Match.discriminatorsExhaustive("kind")({
        untrackedDamage: () => [],
        spellTurnEndDamage: ({ effectRef }) => [
          boundOccurrence(effectRef, turnEndDamageEffect, ownerId),
        ],
      }),
    );
  const deflectingAreaReferences = (
    attack:
      | {
          readonly projectileDeflectingEffectRefs?: readonly BattleEffectExecutionRef[];
        }
      | undefined,
  ): readonly SerializedExecutionReferenceOwnership[] =>
    (attack?.projectileDeflectingEffectRefs ?? []).map((ref) =>
      boundOccurrence(ref, activeEffect("persistentAreaSaveDamage")),
    );
  const spellAttackRequestReferences = (
    requests: typeof SpellAttackFactRequestsSchema.Type | undefined,
  ): readonly SerializedExecutionReferenceOwnership[] =>
    (requests ?? []).flatMap((request) =>
      request.kind === "spellTarget"
        ? [source(request.sourceProcedureRef, request.casterId)]
        : [],
    );
  const attackOptionReferences = (
    attack: Extract<
      EncodedBattleHole,
      { readonly kind: "attackRoll" | "rolledDice"; readonly attack: unknown }
    >["attack"],
  ): readonly SerializedExecutionReferenceOwnership[] =>
    Match.value(attack).pipe(
      Match.discriminatorsExhaustive("kind")({
        weapon: (value) => [
          ...(value.attackDamageAbilityModifierChoice?.procedureRefs ?? []).map(
            (ref) => bound(ref),
          ),
          ...(value.alternateAbilityChoices ?? []).flatMap(
            (choice) =>
              choice.attackDamageAbilityModifierChoice?.procedureRefs.map(
                (ref) => bound(ref),
              ) ?? [],
          ),
        ],
        unarmedStrike: (value) =>
          value.effect.damage.kind === "procedureReplacement"
            ? [bound(value.effect.damage.sourceProcedureRef)]
            : [],
        statBlockAttack: (value) => [source(value.procedureRef)],
      }),
    );
  const savingThrowReferences = (
    value: Extract<EncodedBattleHole, { readonly kind: "savingThrowOutcome" }>,
  ): readonly SerializedExecutionReferenceOwnership[] => {
    const bonuses = savingThrowBonusReferences(value.targetBonuses);
    const procedureSource = (owner: {
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly sourceCombatantId: CombatantId;
    }): readonly SerializedExecutionReferenceOwnership[] => [
      source(owner.sourceProcedureRef, owner.sourceCombatantId),
      ...bonuses,
    ];
    const occurrenceSource = (
      owner: {
        readonly sourceProcedureRef: BattleProcedureExecutionRef;
        readonly sourceCombatantId: CombatantId;
        readonly effectRef: BattleEffectExecutionRef;
      },
      ownerId: CombatantId,
      expectation: SerializedEffectOccurrenceExpectation,
    ): readonly SerializedExecutionReferenceOwnership[] => [
      source(owner.sourceProcedureRef, owner.sourceCombatantId),
      boundOccurrence(owner.effectRef, expectation, ownerId),
      ...bonuses,
    ];
    return Match.value(value).pipe(
      Match.when({ sourceProcedureRef: Match.any }, (hole) => [
        source(hole.sourceProcedureRef),
        ...bonuses,
      ]),
      Match.whenOr(
        { objectContactSave: Match.any },
        { spellTurnStartSave: Match.any },
        { saveGatedConditionRepeatSave: Match.any },
        { stagedConditionRepeatSave: Match.any },
        { conditionDirectedMoveSave: Match.any },
        { conditionEndTurnSave: Match.any },
        { conditionCountedEndTurnSave: Match.any },
        { turnConstraintEndTurnSave: Match.any },
        { abilityD20TestRollModeEndTurnSave: Match.any },
        { protectionRelevantEffectSave: Match.any },
        { statBlockAttackHitSave: Match.any },
        (hole) =>
          Match.value(hole).pipe(
            Match.when({ objectContactSave: Match.any }, (matched) =>
              procedureSource(matched.objectContactSave),
            ),
            Match.when({ spellTurnStartSave: Match.any }, (matched) =>
              occurrenceSource(
                matched.spellTurnStartSave,
                matched.spellTurnStartSave.targetId,
                activeEffect(
                  "failureForces" in matched.spellTurnStartSave.save
                    ? "spellCurse"
                    : "spellTurnStartDamageAndSave",
                ),
              ),
            ),
            Match.when(
              { saveGatedConditionRepeatSave: Match.any },
              (matched) => [
                ...occurrenceSource(
                  matched.saveGatedConditionRepeatSave,
                  matched.saveGatedConditionRepeatSave.targetId,
                  activeEffect("condition"),
                ),
                ...damageOccurrenceReferences(
                  matched.damageOccurrence,
                  matched.saveGatedConditionRepeatSave.targetId,
                ),
              ],
            ),
            Match.when({ stagedConditionRepeatSave: Match.any }, (matched) =>
              procedureSource(matched.stagedConditionRepeatSave),
            ),
            Match.when({ conditionDirectedMoveSave: Match.any }, (matched) =>
              occurrenceSource(
                matched.conditionDirectedMoveSave,
                matched.conditionDirectedMoveSave.targetId,
                activeEffect("condition"),
              ),
            ),
            Match.when({ conditionEndTurnSave: Match.any }, (matched) => {
              const save = matched.conditionEndTurnSave;
              return "effectRef" in save
                ? [
                    boundOccurrence(
                      save.effectRef,
                      activeEffect("condition"),
                      save.targetId,
                    ),
                    ...bonuses,
                  ]
                : procedureSource(save);
            }),
            Match.when({ conditionCountedEndTurnSave: Match.any }, (matched) =>
              procedureSource(matched.conditionCountedEndTurnSave),
            ),
            Match.when({ turnConstraintEndTurnSave: Match.any }, (matched) =>
              procedureSource(matched.turnConstraintEndTurnSave),
            ),
            Match.when({ statBlockAttackHitSave: Match.any }, (matched) =>
              procedureSource(matched.statBlockAttackHitSave),
            ),
            Match.when(
              { abilityD20TestRollModeEndTurnSave: Match.any },
              (matched) =>
                procedureSource(matched.abilityD20TestRollModeEndTurnSave),
            ),
            Match.when({ protectionRelevantEffectSave: Match.any }, (matched) =>
              occurrenceSource(
                matched.protectionRelevantEffectSave,
                matched.protectionRelevantEffectSave.targetId,
                matched.protectionRelevantEffectSave.relevantEffect ===
                  "possession"
                  ? activeEffect("possession")
                  : activeEffect("condition"),
              ),
            ),
            Match.exhaustive,
          ),
      ),
      Match.whenOr(
        { persistentAreaSaveCondition: Match.any },
        { persistentAreaSaveConditionEscape: Match.any },
        { persistentAreaSaveComposite: Match.any },
        { persistentAreaSaveDamage: Match.any },
        { directionalPersistentArea: Match.any },
        { creatureTypeWardedAreaCrossing: Match.any },
        { movableZone: Match.any },
        { grantedAreaSaveDamageAction: Match.any },
        { glyphExplosiveRune: Match.any },
        (hole) =>
          Match.value(hole).pipe(
            Match.when({ persistentAreaSaveCondition: Match.any }, (matched) =>
              occurrenceSource(
                matched.persistentAreaSaveCondition,
                matched.persistentAreaSaveCondition.sourceCombatantId,
                activeEffect("persistentAreaSaveCondition", {
                  kind: "area",
                  areaId: matched.persistentAreaSaveCondition.areaId,
                }),
              ),
            ),
            Match.when(
              { persistentAreaSaveConditionEscape: Match.any },
              (matched) =>
                occurrenceSource(
                  matched.persistentAreaSaveConditionEscape,
                  matched.persistentAreaSaveConditionEscape.sourceCombatantId,
                  activeEffect("persistentAreaSaveConditionEscape", {
                    kind: "area",
                    areaId: matched.persistentAreaSaveConditionEscape.areaId,
                  }),
                ),
            ),
            Match.when({ persistentAreaSaveComposite: Match.any }, (matched) =>
              occurrenceSource(
                matched.persistentAreaSaveComposite,
                matched.persistentAreaSaveComposite.sourceCombatantId,
                activeEffect("persistentAreaSaveComposite", {
                  kind: "area",
                  areaId: matched.persistentAreaSaveComposite.areaId,
                }),
              ),
            ),
            Match.when({ persistentAreaSaveDamage: Match.any }, (matched) =>
              occurrenceSource(
                matched.persistentAreaSaveDamage,
                matched.persistentAreaSaveDamage.sourceCombatantId,
                activeEffect("persistentAreaSaveDamage", {
                  kind: "area",
                  areaId: matched.persistentAreaSaveDamage.areaId,
                }),
              ),
            ),
            Match.when({ directionalPersistentArea: Match.any }, (matched) =>
              occurrenceSource(
                matched.directionalPersistentArea,
                matched.directionalPersistentArea.sourceCombatantId,
                activeEffect("directionalPersistentArea", {
                  kind: "line",
                  areaId: matched.directionalPersistentArea.areaId,
                  directionId: matched.directionalPersistentArea.directionId,
                }),
              ),
            ),
            Match.when(
              { creatureTypeWardedAreaCrossing: Match.any },
              (matched) =>
                occurrenceSource(
                  matched.creatureTypeWardedAreaCrossing,
                  matched.creatureTypeWardedAreaCrossing.sourceCombatantId,
                  activeEffect("creatureTypeWardedArea", {
                    kind: "area",
                    areaId: matched.creatureTypeWardedAreaCrossing.areaId,
                  }),
                ),
            ),
            Match.when({ movableZone: Match.any }, (matched) =>
              occurrenceSource(
                matched.movableZone,
                matched.movableZone.sourceCombatantId,
                matched.movableZone.trigger ===
                  "endsTurnWithinFiveFeetOfSphere" ||
                  matched.movableZone.trigger === "rammedBySphere"
                  ? activeEffect("persistentAreaSaveDamage", {
                      kind: "area",
                      areaId: matched.movableZone.areaId,
                    })
                  : activeEffect("persistentAreaSaveDamage", {
                      kind: "area",
                      areaId: matched.movableZone.areaId,
                    }),
              ),
            ),
            Match.when({ grantedAreaSaveDamageAction: Match.any }, (matched) =>
              procedureSource(matched.grantedAreaSaveDamageAction),
            ),
            Match.when({ glyphExplosiveRune: Match.any }, (matched) =>
              occurrenceSource(
                matched.glyphExplosiveRune,
                matched.glyphExplosiveRune.sourceCombatantId,
                activeEffect("glyphDurableOccurrence"),
              ),
            ),
            Match.exhaustive,
          ),
      ),
      Match.when({ targetIds: Match.any }, (hole) => [
        ...bonuses,
        ...("targetSpatialFactRequest" in hole &&
        hole.targetSpatialFactRequest !== undefined
          ? [
              source(
                hole.targetSpatialFactRequest.sourceProcedureRef,
                hole.targetSpatialFactRequest.actorId,
              ),
            ]
          : []),
      ]),
      Match.exhaustive,
    );
  };
  // The areas, the wind and Levitate can come from any creature's spell, not
  // only from the act that the movement belongs to.
  const movementFactRequestReferences = (
    request: Extract<
      EncodedBattleHole,
      { readonly kind: "movement" }
    >["factRequests"][number],
    moverId: CombatantId,
  ): readonly SerializedExecutionReferenceOwnership[] =>
    Match.value(request).pipe(
      Match.discriminatorsExhaustive("kind")({
        creatureSpaceTraversal: () => [],
        acrobaticMovement: () => [],
        fixedCostMovementReplacement: () => [],
        directedMove: () => [],
        movementCostArea: () => [],
        areaDifficultTerrain: ({ sources }) =>
          sources.flatMap((area) => [
            owned(area.sourceProcedureRef, area.sourceCombatantId),
            boundOccurrence(
              area.effectRef,
              activeEffect(area.kind, { kind: "area", areaId: area.areaId }),
              area.sourceCombatantId,
            ),
          ]),
        directionalPersistentAreaMovement: ({ areas }) =>
          areas.flatMap((area) => [
            owned(area.sourceProcedureRef, area.sourceCombatantId),
            boundOccurrence(
              area.effectRef,
              activeEffect("directionalPersistentArea", {
                kind: "line",
                areaId: area.areaId,
                directionId: area.directionId,
              }),
              area.sourceCombatantId,
            ),
          ]),
        controlledVerticalSuspensionMovement: (suspension) => [
          owned(suspension.sourceProcedureRef, suspension.sourceCombatantId),
          boundOccurrence(
            suspension.effectRef,
            activeEffect("controlledVerticalSuspension"),
            moverId,
          ),
        ],
      }),
    );
  const rolledDiceReferences = (
    value: Extract<EncodedBattleHole, { readonly kind: "rolledDice" }>,
  ): readonly SerializedExecutionReferenceOwnership[] => {
    const procedureSource = (owner: {
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly sourceCombatantId: CombatantId;
    }): readonly SerializedExecutionReferenceOwnership[] => [
      source(owner.sourceProcedureRef, owner.sourceCombatantId),
    ];
    const activeOccurrenceSource = (
      owner: {
        readonly targetId: CombatantId;
        readonly sourceProcedureRef: BattleProcedureExecutionRef;
        readonly sourceCombatantId: CombatantId;
        readonly effectRef: BattleEffectExecutionRef;
      },
      expectation: SerializedEffectOccurrenceExpectation,
    ): readonly SerializedExecutionReferenceOwnership[] => [
      source(owner.sourceProcedureRef, owner.sourceCombatantId),
      boundOccurrence(owner.effectRef, expectation, owner.targetId),
    ];
    const spellDamageRiderReferences = (
      riders:
        | readonly {
            readonly sourceProcedureRef: BattleProcedureExecutionRef;
            readonly sourceCombatantId: CombatantId;
            readonly effectRef: BattleEffectExecutionRef;
          }[]
        | undefined,
      activeEffectKind: Extract<
        SerializedActiveEffectKind,
        "spellMarkedDamageRider" | "spellWeaponDamageRider"
      >,
    ): readonly SerializedExecutionReferenceOwnership[] =>
      (riders ?? []).flatMap((rider) => [
        owned(rider.sourceProcedureRef, rider.sourceCombatantId),
        boundOccurrence(
          rider.effectRef,
          activeEffect(activeEffectKind),
          rider.sourceCombatantId,
        ),
      ]);
    // A marked creature's rider is its mark's effect; an Emanation's rider
    // and a curse's are owned by the caster's casting of the spell.
    const spellTargetDamageRiderReferences = (
      riders: readonly SpellTargetDamageRider[] | undefined,
    ): readonly SerializedExecutionReferenceOwnership[] =>
      (riders ?? []).flatMap((rider) =>
        rider.kind === "spellMarkedDamageRider"
          ? spellDamageRiderReferences([rider], "spellMarkedDamageRider")
          : [owned(rider.sourceProcedureRef, rider.sourceCombatantId)],
      );
    return Match.value(value).pipe(
      Match.when({ sourceProcedureRef: Match.any }, (hole) => [
        source(hole.sourceProcedureRef),
        ...Match.value(hole).pipe(
          Match.when({ spellTargetDamageRiders: Match.any }, (spellDamage) =>
            spellTargetDamageRiderReferences(
              spellDamage.spellTargetDamageRiders,
            ),
          ),
          Match.orElse(() => []),
        ),
        ...Match.value(hole).pipe(
          Match.when(
            { spellDamageRollAbilityModifiers: Match.any },
            (spellDamage) =>
              (spellDamage.spellDamageRollAbilityModifiers ?? []).map(
                (option) => bound(option.procedureRef),
              ),
          ),
          Match.orElse(() => []),
        ),
      ]),
      Match.when({ grantedAreaSaveDamageAction: Match.any }, (hole) => [
        ...procedureSource(hole.grantedAreaSaveDamageAction),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
      ]),
      Match.when({ glyphExplosiveRune: Match.any }, (hole) => [
        ...activeOccurrenceSource(
          {
            ...hole.glyphExplosiveRune,
            targetId: hole.glyphExplosiveRune.sourceCombatantId,
          },
          activeEffect("glyphDurableOccurrence"),
        ),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
        ...(hole.spellDamageRollAbilityModifiers ?? []).map((option) =>
          bound(option.procedureRef),
        ),
      ]),
      Match.when({ spellDamageReduction: Match.any }, (hole) => [
        ...procedureSource(hole.spellDamageReduction),
        boundOccurrence(
          hole.spellDamageReduction.effectRef,
          activeEffect("spellDamageReduction"),
          hole.spellDamageReduction.targetId,
        ),
      ]),
      Match.when({ sourceDamageRollPenalty: Match.any }, (hole) => [
        ...procedureSource(hole.sourceDamageRollPenalty),
        boundOccurrence(
          hole.sourceDamageRollPenalty.effectRef,
          activeEffect("sourceDamageRollPenalty"),
          hole.sourceDamageRollPenalty.affectedCombatantId,
        ),
      ]),
      Match.when({ duplicateHitInterceptionRoll: Match.any }, (hole) =>
        procedureSource(hole.duplicateHitInterceptionRoll),
      ),
      Match.when({ spellTurnStartDamage: Match.any }, (hole) => {
        const { spellTurnStartDamage: damage } = hole;
        const effect = activeEffect(
          SPELL_TURN_START_DAMAGE_EFFECT_KINDS[damage.trigger.kind],
        );
        return [
          ...("sourceProcedureRef" in damage
            ? activeOccurrenceSource(damage, effect)
            : [boundOccurrence(damage.effectRef, effect, damage.targetId)]),
          ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
        ];
      }),
      Match.when({ spellTurnEndDamage: Match.any }, (hole) => [
        ...activeOccurrenceSource(hole.spellTurnEndDamage, turnEndDamageEffect),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
      ]),
      Match.when({ meleeHitRetaliatoryDamage: Match.any }, (hole) => [
        ...procedureSource(hole.meleeHitRetaliatoryDamage),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
      ]),
      Match.when({ phantasmDamage: Match.any }, (hole) => [
        ...procedureSource(hole.phantasmDamage),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
      ]),
      Match.when({ rolledTurnBehavior: Match.any }, (hole) =>
        activeOccurrenceSource(
          hole.rolledTurnBehavior,
          activeEffect("rolledTurnBehavior"),
        ),
      ),
      Match.when({ turnEndEtherealPhase: Match.any }, (hole) =>
        activeOccurrenceSource(
          hole.turnEndEtherealPhase,
          activeEffect("turnEndEtherealPhase"),
        ),
      ),
      Match.when({ woundHitPointLoss: Match.any }, (hole) => [
        boundOccurrence(
          hole.woundHitPointLoss.effectRef,
          activeEffect("wound"),
          hole.woundHitPointLoss.targetId,
        ),
      ]),
      Match.when({ movableZone: Match.any }, (hole) => [
        ...procedureSource(hole.movableZone),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
        boundOccurrence(
          hole.movableZone.effectRef,
          hole.movableZone.trigger === "endsTurnWithinFiveFeetOfSphere" ||
            hole.movableZone.trigger === "rammedBySphere"
            ? activeEffect("persistentAreaSaveDamage", {
                kind: "area",
                areaId: hole.movableZone.areaId,
              })
            : activeEffect("persistentAreaSaveDamage", {
                kind: "area",
                areaId: hole.movableZone.areaId,
              }),
          hole.movableZone.sourceCombatantId,
        ),
      ]),
      Match.when({ areaMovementDistanceDamage: Match.any }, (hole) => [
        ...procedureSource(hole.areaMovementDistanceDamage),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
        boundOccurrence(
          hole.areaMovementDistanceDamage.effectRef,
          activeEffect("areaMovementDistanceDamage", {
            kind: "area",
            areaId: hole.areaMovementDistanceDamage.areaId,
          }),
          hole.areaMovementDistanceDamage.sourceCombatantId,
        ),
      ]),
      Match.when({ persistentAreaSaveDamage: Match.any }, (hole) => [
        ...procedureSource(hole.persistentAreaSaveDamage),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
        boundOccurrence(
          hole.persistentAreaSaveDamage.effectRef,
          activeEffect("persistentAreaSaveDamage", {
            kind: "area",
            areaId: hole.persistentAreaSaveDamage.areaId,
          }),
          hole.persistentAreaSaveDamage.sourceCombatantId,
        ),
      ]),
      Match.when({ attack: Match.any }, (hole) => [
        ...attackOptionReferences(hole.attack),
        ...(hole.attackDamageRiders ?? []).map((rider) =>
          owned(rider.procedureRef, rider.attackerId),
        ),
        ...(hole.spellWeaponDamageRiders ?? []).flatMap((rider) =>
          !("sourceProcedureRef" in rider)
            ? [
                boundOccurrence(
                  rider.effectRef,
                  activeEffect("spellCreatureSizeChange"),
                ),
              ]
            : "effectRef" in rider
              ? spellDamageRiderReferences([rider], "spellWeaponDamageRider")
              : [owned(rider.sourceProcedureRef, rider.sourceCombatantId)],
        ),
        ...spellTargetDamageRiderReferences(hole.spellTargetDamageRiders),
        ...(hole.weaponDamageDiceRollChoiceProcedureRefs ?? []).map((ref) =>
          bound(ref),
        ),
        ...(hole.attackDamageDieFloorChoiceProcedureRefs ?? []).map((ref) =>
          bound(ref),
        ),
        ...(hole.attackDamageAbilityModifierChoice?.procedureRefs ?? []).map(
          (ref) => bound(ref),
        ),
        ...(hole.spellDamageRollAbilityModifiers ?? []).map((option) =>
          bound(option.procedureRef),
        ),
      ]),
      Match.when({ kind: "rolledDice" }, () => []),
      Match.exhaustive,
    );
  };

  return Match.value(hole).pipe(
    Match.discriminatorsExhaustive("kind")({
      readyDeclaration: (value) =>
        value.responseChoices.flatMap((response) =>
          response.kind === "attack"
            ? [owned(response.selection.procedureRef, value.actorId)]
            : [],
        ),
      helpAttackAllyDecision: noSerializedExecutionReferences,
      helpAttackEnemyDecision: noSerializedExecutionReferences,
      helpAbilityCheckDecision: noSerializedExecutionReferences,
      areaWindStrength: noSerializedExecutionReferences,
      damageRelationshipDecisions: (value) =>
        value.questions.flatMap((question) =>
          question.kind === "enemyZeroHitPointTemporaryHitPoints"
            ? [owned(question.procedureRef, question.beneficiaryId)]
            : [],
        ),
      targetChoice: (value) => [
        ...(value.procedureRef === undefined
          ? []
          : [source(value.procedureRef)]),
        ...(value.spellTargetSpatialFactRequest === undefined
          ? []
          : [
              source(
                value.spellTargetSpatialFactRequest.sourceProcedureRef,
                value.spellTargetSpatialFactRequest.casterId,
              ),
            ]),
        ...spellAttackRequestReferences(value.spellAttackFactRequests),
        ...(value.linkedEffectFactRequests ?? []).map((request) =>
          source(request.sourceProcedureRef, request.casterId),
        ),
        ...(value.attack === undefined
          ? []
          : [owned(value.attack.selection.procedureRef, value.attack.actorId)]),
        ...deflectingAreaReferences(value.attack),
        ...(value.targetSpatialFactRequest?.kind === "attackTargetDistance"
          ? [
              owned(
                value.targetSpatialFactRequest.procedureRef,
                value.targetSpatialFactRequest.actorId,
              ),
            ]
          : []),
        ...(value.visibleSecondaryDamageTargetRequest === undefined
          ? []
          : [
              source(
                value.visibleSecondaryDamageTargetRequest.sourceProcedureRef,
                value.visibleSecondaryDamageTargetRequest.observerId,
              ),
            ]),
        ...[
          value.targetSpatialFactRequest,
          value.targetHearingFactRequest,
        ].flatMap((request) =>
          request !== undefined && "sourceProcedureRef" in request
            ? [
                source(
                  request.sourceProcedureRef,
                  Match.value(request).pipe(
                    Match.when({ bardId: Match.any }, ({ bardId }) => bardId),
                    Match.when(
                      { casterId: Match.any },
                      ({ casterId }) => casterId,
                    ),
                    Match.when(
                      { attackerId: Match.any },
                      ({ attackerId }) => attackerId,
                    ),
                    Match.when(
                      { actorId: Match.any },
                      ({ actorId }) => actorId,
                    ),
                    Match.when(
                      { ownerId: Match.any },
                      ({ ownerId }) => ownerId,
                    ),
                    Match.exhaustive,
                  ),
                ),
              ]
            : [],
        ),
      ],
      targetSpatialFacts: (value) =>
        Match.value(value).pipe(
          Match.when({ sphereFactRequest: Match.any }, (hole) => [
            source(
              hole.sphereFactRequest.sourceProcedureRef,
              hole.sphereFactRequest.actorId,
            ),
          ]),
          Match.when({ sizeChangeSpaceRequest: Match.any }, (hole) => [
            source(
              hole.sizeChangeSpaceRequest.sourceProcedureRef,
              hole.sizeChangeSpaceRequest.actorId,
            ),
          ]),
          Match.when({ attachedMonsterReachRequest: Match.any }, () => []),
          Match.when({ mountReachRequest: Match.any }, () => []),
          Match.when({ noLeapTargetRequest: Match.any }, (hole) => [
            source(
              hole.noLeapTargetRequest.sourceProcedureRef,
              hole.noLeapTargetRequest.casterId,
            ),
          ]),
          Match.when({ meleeAttackerDistanceRequest: Match.any }, () => []),
          Match.when({ phantasmReachRequest: Match.any }, (hole) => [
            source(
              hole.phantasmReachRequest.sourceProcedureRef,
              hole.phantasmReachRequest.casterId,
            ),
          ]),
          Match.when({ illusoryImageMoveRequest: Match.any }, (hole) => [
            source(
              hole.illusoryImageMoveRequest.sourceProcedureRef,
              hole.illusoryImageMoveRequest.casterId,
            ),
          ]),
          Match.when({ linkedEffectSeparation: Match.any }, (hole) => [
            source(
              hole.linkedEffectSeparation.sourceProcedureRef,
              hole.linkedEffectSeparation.casterId,
            ),
          ]),
          Match.when({ spellBeingCast: Match.any }, (hole) => [
            source(
              hole.spellBeingCast.sourceProcedureRef,
              hole.spellBeingCast.casterId,
            ),
            ...hole.spellCastReactionRequests.map(
              ({ sourceProcedureRef, reactorId }) =>
                source(sourceProcedureRef, reactorId),
            ),
          ]),
          Match.exhaustive,
        ),
      turnConstraintSomaticSpellFailureOutcome: (value) => [
        source(value.sourceProcedureRef, value.actorId),
        ...value.activeEffectSources.map((effect) =>
          owned(effect.sourceProcedureRef, effect.sourceCombatantId),
        ),
      ],
      objectTargetChoice: (value) => [
        source(value.sourceProcedureRef),
        ...(value.targetSpatialFactRequest === undefined
          ? []
          : [
              source(
                value.targetSpatialFactRequest.sourceProcedureRef,
                value.targetSpatialFactRequest.casterId,
              ),
            ]),
      ],
      fallDamageLanding: () => [],
      grantedFlightEndDisposition: () => [],
      wildShapeEquipmentDisposition: (value) => [
        owned(value.formExecutionRef, value.actorId),
      ],
      hitPointHealingDistribution: (value) => [
        source(
          value.healingPool.sourceProcedureRef,
          value.healingPool.sourceCombatantId,
        ),
        source(
          value.targetSpatialFactRequest.sourceProcedureRef,
          value.targetSpatialFactRequest.actorId,
        ),
      ],
      healingPoolTouch: (value) => [
        source(
          value.healingPool.sourceProcedureRef,
          value.healingPool.sourceCombatantId,
        ),
        source(
          value.targetSpatialFactRequest.sourceProcedureRef,
          value.targetSpatialFactRequest.actorId,
        ),
      ],
      ongoingSpellTargetChoice: (value) => [
        owned(value.procedureRef, value.casterId),
        owned(
          value.targetSpatialFactRequest.sourceProcedureRef,
          value.targetSpatialFactRequest.casterId,
        ),
        ...value.choices.flatMap((choice) =>
          Match.value(choice).pipe(
            Match.discriminatorsExhaustive("kind")({
              combatant: () => [],
              object: () => [],
              magicalEffect: ({ effect }) =>
                Match.value(effect).pipe(
                  Match.discriminatorsExhaustive("kind")({
                    magicSuppressionEmanation: (occurrence) => [
                      boundOccurrence(
                        occurrence.effectRef,
                        activeEffect("magicSuppressionEmanation", {
                          kind: "area",
                          areaId: occurrence.areaId,
                        }),
                        occurrence.sourceCombatantId,
                      ),
                    ],
                    spellActiveEffect: (occurrence) => [
                      boundOccurrence(
                        occurrence.effectRef,
                        serializedOngoingSpellOccurrenceExpectation(occurrence),
                      ),
                    ],
                    spellLightEmitter: (occurrence) => [
                      boundOccurrence(
                        occurrence.effectRef,
                        serializedOngoingSpellOccurrenceExpectation(occurrence),
                      ),
                    ],
                  }),
                ),
            }),
          ),
        ),
      ],
      objectContactTargets: (value) => [
        source(
          value.objectContact.sourceProcedureRef,
          value.objectContact.sourceCombatantId,
        ),
      ],
      objectDropResolution: (value) => [
        source(
          value.objectDrop.sourceProcedureRef,
          value.objectDrop.sourceCombatantId,
        ),
      ],
      heldObjectFacts: (value) =>
        (value.countedThrownGear ?? []).map((pool) =>
          owned(pool.resourcePoolRef, value.actorId),
        ),
      frightenedSourceSight: noSerializedExecutionReferences,
      objectInteractionRuling: noSerializedExecutionReferences,
      compelledDropPosition: noSerializedExecutionReferences,
      weaponDropPosition: noSerializedExecutionReferences,
      weaponAttackDamageEnhancementTargetItem: (value) => [
        source(value.sourceProcedureRef),
      ],
      damageTypeChoice: (value) => [source(value.sourceProcedureRef)],
      spellTargetAllocation: (value) => [source(value.sourceProcedureRef)],
      spellTargetList: ({
        sourceProcedureRef,
        targetSpatialFactRequest,
        targetHearingFactRequest,
      }) => [
        source(sourceProcedureRef),
        ...[targetSpatialFactRequest, targetHearingFactRequest].flatMap(
          (request) =>
            request === undefined
              ? []
              : [source(request.sourceProcedureRef, request.casterId)],
        ),
      ],
      attackRoll: (value) =>
        Match.value(value).pipe(
          Match.when({ sourceProcedureRef: Match.any }, (hole) => [
            source(hole.sourceProcedureRef),
            ...d20RollModifierTermReferences(hole.d20RollModifiers),
            ...(hole.ongoingFeatureActivations ?? []).map((activation) =>
              bound(activation.procedureRef),
            ),
            ...(hole.missToHitReplacements ?? []).map((replacement) =>
              bound(replacement.procedureRef),
            ),
          ]),
          Match.when({ attack: Match.any }, (hole) => [
            ...attackOptionReferences(hole.attack),
            ...d20RollModifierTermReferences(hole.d20RollModifiers),
            ...(hole.ongoingFeatureActivations ?? []).map((activation) =>
              bound(activation.procedureRef),
            ),
            ...(hole.missToHitReplacements ?? []).map((replacement) =>
              bound(replacement.procedureRef),
            ),
          ]),
          Match.exhaustive,
        ),
      rolledDice: rolledDiceReferences,
      skillChoice: (value) => [source(value.sourceProcedureRef)],
      abilityChoice: (value) => [source(value.sourceProcedureRef)],
      targetAbilityChoices: (value) => [source(value.sourceProcedureRef)],
      conditionChoice: (value) => [source(value.sourceProcedureRef)],
      temporaryAbilityCheckRollModeActiveEffectCount: (value) => [
        source(value.sourceProcedureRef),
      ],
      compelledBehaviorOptionChoice: (value) => [
        source(value.sourceProcedureRef),
      ],
      spellCurseChoice: (value) => [source(value.sourceProcedureRef)],
      spellShapeShiftFormChoice: (value) => [source(value.sourceProcedureRef)],
      selfTransformationModeChoice: (value) => [
        source(value.sourceProcedureRef),
      ],
      movableLightPlacement: (value) => [source(value.sourceProcedureRef)],
      spellAreaChoice: (value) => [
        source(value.sourceProcedureRef),
        ...(value.spellCreatedDarknessOverlapChoices ?? []).map(
          ({ effectRef, areaId }) =>
            boundOccurrence(
              effectRef,
              activeEffect("magicalDarknessPointOrigin", {
                kind: "area",
                areaId,
              }),
            ),
        ),
        ...(value.spellCreatedLightOverlapChoices ?? []).map(({ effectRef }) =>
          boundOccurrence(effectRef, { kind: "storedLightEmitter" }),
        ),
      ],
      teleportDestination: (value) => [
        source(value.sourceProcedureRef, value.actorId),
      ],
      summonedCreaturePlacement: (value) => [
        source(value.sourceProcedureRef, value.summonerId),
      ],
      reanimatedCreatures: (value) => [
        source(value.sourceProcedureRef, value.summonerId),
      ],
      summonedCreatureOrders: () => [],
      accompaniedTeleportation: (value) => [
        source(value.sourceProcedureRef, value.actorId),
      ],
      spatialMeleeSpellAttackProxyPosition: (value) => [
        source(value.sourceProcedureRef),
      ],
      savingThrowOutcome: savingThrowReferences,
      directionalPersistentAreaDirectionChoice: (value) => [
        source(value.sourceProcedureRef, value.sourceCombatantId),
        boundOccurrence(
          value.effectRef,
          activeEffect("directionalPersistentArea", {
            kind: "line",
            areaId: value.areaId,
            directionId: value.directionId,
          }),
          value.sourceCombatantId,
        ),
      ],
      directedMoveDirectionChoice: (value) => [
        source(value.sourceProcedureRef, value.sourceCombatantId),
      ],
      movableZoneRepositionMovement: (value) => [
        source(
          value.movableZone.sourceProcedureRef,
          value.movableZone.sourceCombatantId,
        ),
        boundOccurrence(
          value.movableZone.effectRef,
          activeEffect("persistentAreaSaveDamage", {
            kind: "area",
            areaId: value.movableZone.areaId,
          }),
          value.movableZone.sourceCombatantId,
        ),
      ],
      persistentAreaSourceTurnTranslation: (value) => [
        source(value.sourceProcedureRef, value.sourceCombatantId),
        boundOccurrence(
          value.effectRef,
          activeEffect("persistentAreaSaveDamage", {
            kind: "area",
            areaId: value.areaId,
          }),
          value.sourceCombatantId,
        ),
      ],
      persistentAreaSourceTurnStrike: (value) => [
        source(value.sourceProcedureRef, value.sourceCombatantId),
        boundOccurrence(
          value.effectRef,
          activeEffect("persistentAreaSaveDamage", {
            kind: "area",
            areaId: value.areaId,
          }),
          value.sourceCombatantId,
        ),
      ],
      endTurnOccurrenceOrder: () => [],
      simultaneousDamageOrder: (value) => [
        source(value.sourceProcedureRef, value.actorId),
      ],
      selfRestorationChoice: (value) => [
        source(value.sourceProcedureRef, value.sourceTurn.actorId),
      ],
      startTurnOccurrenceOrder: () => [],
      consumableRecipient: noSerializedExecutionReferences,
      cantripDamageTemporaryHitPointsRecipient: (value) => [
        source(value.sourceProcedureRef, value.casterId),
      ],
      temporaryHitPointChoice: (value) => [
        source(value.sourceProcedureRef, value.sourceCombatantId),
        ...(value.effectRef !== undefined
          ? [
              boundOccurrence(
                value.effectRef,
                activeEffect("turnStartTemporaryHitPoints"),
                value.sourceTurn.actorId,
              ),
            ]
          : []),
      ],
      turnStartHeroicInspirationChoice: (value) => [
        source(value.sourceProcedureRef, value.sourceTurn.actorId),
      ],
      triggeredUseDecision: (value) => [source(value.useRef, value.actorId)],
      cunningStrikeOption: (value) =>
        value.options.flatMap((option) => [
          owned(option.procedureRef, value.actorId),
          owned(option.sourceDamageRiderProcedureRef, value.actorId),
        ]),
      simultaneousEffectOrder: (value) =>
        value.effects.flatMap((effect) =>
          Match.value(effect).pipe(
            Match.discriminatorsExhaustive("kind")({
              triggeredUse: (use) => [source(use.useRef, use.actorId)],
              attackDamage: () => [],
            }),
          ),
        ),
      statBlockRechargeRoll: (value) =>
        value.rechargeTargets.map((ref) => owned(ref, value.combatantId)),
      spellcastingAbilityCheck: (value) => {
        const check = value.spellcastingAbilityCheck;
        return [
          source(check.sourceProcedureRef, check.casterId),
          ...d20RollModifierTermReferences(value.d20RollModifiers),
          ...Match.value(check).pipe(
            Match.when({ target: { kind: "magicalEffect" } }, (magical) => [
              boundOccurrence(
                magical.target.effect.effectRef,
                serializedOngoingSpellOccurrenceExpectation(
                  magical.target.effect,
                ),
              ),
            ]),
            Match.orElse((aggregate) => [
              boundOccurrence(
                aggregate.checkedOccurrence.effect.effectRef,
                serializedOngoingSpellOccurrenceExpectation(
                  aggregate.checkedOccurrence.effect,
                ),
                aggregate.checkedOccurrence.ownerId,
              ),
            ]),
          ),
        ];
      },
      targetingSaveInterdictionOutcome: (value) => [
        owned(value.sourceProcedureRef, value.sourceCombatantId),
        source(value.triggeringProcedureRef, value.triggeringCombatantId),
        ...d20RollModifierTermReferences(value.d20RollModifiers),
        ...(value.replacementTargetKind === "attackRoll"
          ? deflectingAreaReferences(value.attack)
          : []),
        ...("targetSpatialFactRequest" in value &&
        value.targetSpatialFactRequest !== undefined
          ? Match.value(value.targetSpatialFactRequest).pipe(
              Match.discriminatorsExhaustive("kind")({
                spatialMeleeSpellAttackProxyTargetWithinReach: (request) => [
                  source(request.sourceProcedureRef, request.casterId),
                ],
                hordeBreakerSecondTargetEligible: (request) => [
                  source(request.sourceProcedureRef, request.attackerId),
                ],
                cleaveSecondTargetWithin5FeetOfFirstTarget: () => [],
                spawnedCompanionTouchSpellTarget: (request) => [
                  source(request.sourceProcedureRef, request.ownerId),
                ],
              }),
            )
          : []),
        ...("spellAttackFactRequests" in value
          ? spellAttackRequestReferences(value.spellAttackFactRequests)
          : []),
      ],
      abilityCheck: (value) => [
        ...d20RollModifierTermReferences(value.d20RollModifiers),
        ...(value.abilitySubstitutions ?? []).map(({ sourceProcedureRef }) =>
          bound(sourceProcedureRef),
        ),
      ],
      attackDamageDisposition: (value) => [
        ...damageOccurrenceReferences(value.damageOccurrence, value.targetId),
        ...value.choices.flatMap((choice) =>
          choice.kind === "zeroHitPointReplacement"
            ? [owned(choice.procedureRef, value.targetId)]
            : [],
        ),
      ],
      companionReappearanceInitiative: noSerializedExecutionReferences,
      companionReappearancePlacement: noSerializedExecutionReferences,
      concentrationSavingThrow: (value) => [
        ...damageOccurrenceReferences(
          value.damageOccurrence,
          value.combatantId,
        ),
        ...savingThrowBonusReferences(value.targetBonuses),
      ],
      cunningStrikeEndTurnCoverFacts: noSerializedExecutionReferences,
      deathSavingThrow: (value) =>
        d20RollModifierTermReferences(value.d20RollModifiers),
      spawnedCompanionConnection: noSerializedExecutionReferences,
      grappleOutcome: (value) =>
        Match.value(value).pipe(
          Match.discriminatorsExhaustive("mode")({
            escapeCheck: (escape) => [
              ...d20RollModifierTermReferences(escape.d20RollModifiers),
              ...(escape.abilitySubstitutions ?? []).map(
                ({ sourceProcedureRef }) =>
                  owned(sourceProcedureRef, escape.actorId),
              ),
            ],
            grappleSave: (save) =>
              save.targetSavingThrowChoices.flatMap((choice) =>
                savingThrowBonusReferences(choice.targetBonuses),
              ),
          }),
        ),
      interruptDecision: noSerializedExecutionReferences,
      controlledVerticalSuspensionAltitudeChange: (value) => [
        boundOccurrence(
          value.effectRef,
          activeEffect("controlledVerticalSuspension"),
          value.targetId,
        ),
        boundOccurrence(
          value.targetRangeFactRequest.effectRef,
          activeEffect("controlledVerticalSuspension"),
          value.targetRangeFactRequest.targetId,
        ),
        source(
          value.targetRangeFactRequest.sourceProcedureRef,
          value.targetRangeFactRequest.sourceCombatantId,
        ),
      ],
      controlledVerticalSuspensionInitialRise: noSerializedExecutionReferences,
      movement: (value) =>
        value.factRequests.flatMap((request) =>
          movementFactRequestReferences(request, value.actorId),
        ),
      movableZoneRamMovement: (value) => [
        source(
          value.movableZone.sourceProcedureRef,
          value.movableZone.sourceCombatantId,
        ),
        boundOccurrence(
          value.movableZone.effectRef,
          activeEffect("persistentAreaSaveDamage", {
            kind: "area",
            areaId: value.movableZone.areaId,
          }),
          value.movableZone.sourceCombatantId,
        ),
      ],
      shoveOutcome: (value) =>
        value.targetSavingThrowChoices.flatMap((choice) =>
          savingThrowBonusReferences(choice.targetBonuses),
        ),
      toolPossessionFacts: noSerializedExecutionReferences,
      heroicInspirationDamageDieDecision: noSerializedExecutionReferences,
      heroicInspirationDamageDieReplacement: noSerializedExecutionReferences,
      unitFeatureDecision: noSerializedExecutionReferences,
    }),
  );
}

type SerializedRuntimeCommandReferencePolicy =
  | {
      readonly kind: "opportunityAttackProcedureOwned";
      readonly ownerId: CombatantId;
      readonly targetId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "retaliationAttackProcedureOwned";
      readonly ownerId: CombatantId;
      readonly targetId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "combatantOwned";
      readonly ownerId: CombatantId;
    }
  | {
      readonly kind: "spellInvocationOwned";
      readonly ownerId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly executionFactsKind: "triggeredReactionSpell";
    }
  | {
      readonly kind: "readiedAttackOwned";
      readonly ownerId: CombatantId;
      readonly targetId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "readiedSpellOwned";
      readonly ownerId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
    };

function serializedRuntimeCommandReferencePolicy(
  subject: EncodedRuntimeCommandBattleSubject,
): SerializedRuntimeCommandReferencePolicy {
  const combatantOwned = (
    ownerId: CombatantId,
  ): SerializedRuntimeCommandReferencePolicy => ({
    kind: "combatantOwned",
    ownerId,
  });
  const actorOwned = (
    command: EncodedRuntimeCommandBattleSubject,
  ): SerializedRuntimeCommandReferencePolicy => combatantOwned(command.actorId);
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      castTriggeredReactionSpell: (
        command,
      ): SerializedRuntimeCommandReferencePolicy => ({
        kind: "spellInvocationOwned",
        ownerId: command.reactorId,
        procedureRef: command.procedureRef,
        executionFactsKind: "triggeredReactionSpell",
      }),
      executeCompelledApproach: actorOwned,
      executeCompelledDrop: actorOwned,
      executeCompelledFlee: actorOwned,
      executeCompelledGrovel: actorOwned,
      designateDirectedMove: actorOwned,
      executeDirectedMove: actorOwned,
      resolveFallDamageLanding: actorOwned,
      resolveGrantedFlightEnd: actorOwned,
      resolveMeleeHitRetaliatoryDamage: actorOwned,
      creatureFalls: actorOwned,
      creatureTypeProtectionConditionAttempt: actorOwned,
      creatureTypeProtectionPossessionAttempt: actorOwned,
      endPersistentAreaSaveDamageForEnvironment: actorOwned,
      endPersistentAreaTraitForEnvironment: actorOwned,
      endBurningForEnvironment: actorOwned,
      dealPhantasmDamage: actorOwned,
      orderSummonedCreatures: actorOwned,
      moveIllusoryImage: actorOwned,
      detachFromCreature: actorOwned,
      endAttachment: actorOwned,
      grantedAreaSaveDamageAction: actorOwned,
      endConcentration: actorOwned,
      endOngoingFeature: actorOwned,
      endMistCloudFormWithBonusAction: actorOwned,
      startSpellCasting: actorOwned,
      continueSpellCasting: actorOwned,
      startTurn: actorOwned,
      endTurn: actorOwned,
      persistentAreaSaveConditionSave: actorOwned,
      directionalPersistentAreaDirectionChange: actorOwned,
      directionalPersistentAreaSave: actorOwned,
      persistentAreaSaveDamageSave: actorOwned,
      fixedCostMovementReplacement: actorOwned,
      controlledVerticalSuspensionAltitudeControl: actorOwned,
      persistentAreaSaveDamageExit: actorOwned,
      movableZoneRam: actorOwned,
      movableZoneReposition: actorOwned,
      movableZoneSave: actorOwned,
      move: actorOwned,
      opportunityAttack: (
        command,
      ): SerializedRuntimeCommandReferencePolicy => ({
        kind: "opportunityAttackProcedureOwned",
        ownerId: command.reactorId,
        targetId: command.targetId,
        procedureRef: command.procedureRef,
      }),
      protectionRelevantEffectSave: actorOwned,
      releaseGrapple: actorOwned,
      releaseReadiedAction: actorOwned,
      releaseReadiedAttack: (
        command,
      ): SerializedRuntimeCommandReferencePolicy => ({
        kind: "readiedAttackOwned",
        ownerId: command.reactorId,
        targetId: command.targetId,
        procedureRef: command.procedureRef,
      }),
      releaseReadiedMovement: actorOwned,
      releaseReadiedSpell: (
        command,
      ): SerializedRuntimeCommandReferencePolicy => ({
        kind: "readiedSpellOwned",
        ownerId: command.readiedSpellCasterId,
        procedureRef: command.procedureRef,
      }),
      releaseSpellCreatedHeldObject: actorOwned,
      replaceSelfTransformationMode: actorOwned,
      reportReadyTrigger: actorOwned,
      reportEmanationAuraMembers: (command) => combatantOwned(command.originId),
      reportLightExposure: (command) => combatantOwned(command.creatureId),
      reportCreatureTypeWardedAreaOccupants: (command) =>
        combatantOwned(command.effectOwnerId),
      creatureTypeWardedAreaCrossingSave: actorOwned,
      reportSoundlessAreaOccupants: (command) =>
        combatantOwned(command.effectOwnerId),
      reportIllusoryImageDiscerners: (command) =>
        combatantOwned(command.effectOwnerId),
      retaliationAttack: (
        command,
      ): SerializedRuntimeCommandReferencePolicy => ({
        kind: "retaliationAttackProcedureOwned",
        ownerId: command.reactorId,
        targetId: command.targetId,
        procedureRef: command.procedureRef,
      }),
      retaliationDamage: (command) => combatantOwned(command.reactorId),
      persistentAreaSaveCompositeSave: actorOwned,
      standFromProne: actorOwned,
      dropProne: actorOwned,
      mountCreature: actorOwned,
      dismount: actorOwned,
      moveMount: actorOwned,
      directMount: actorOwned,
      standMountFromProne: actorOwned,
      saveToStayMounted: actorOwned,
      takeStatBlockBonusAction: (command) =>
        combatantOwned(command.mountId ?? command.actorId),
      shareRegainedHitPoints: actorOwned,
      escapeGrappleWithMovement: actorOwned,
      interactWithObject: actorOwned,
      pickUpHeldWeapon: actorOwned,
      pickUpWeaponToCarry: actorOwned,
      changeWeaponAfterAttack: actorOwned,
      consumeHeldPotion: actorOwned,
      activateHeldItemCharge: actorOwned,
      throwWornItemCharges: actorOwned,
      throwWeaponAsBolt: actorOwned,
      rollHeldItemDestruction: actorOwned,
      changeWeaponGrip: actorOwned,
      exchangeSpellSlotForFeatureUse: actorOwned,
      linkedDefenseResistanceDamageShareSeparation: actorOwned,
      completeSuggestedActivity: actorOwned,
      endPersistentAreaSaveConditionEscapeForAreaRemoval: actorOwned,
      endPersistentAreaSaveConditionEscapeForDeparture: actorOwned,
      persistentAreaSaveConditionEscapeSave: actorOwned,
    }),
  );
}

function serializedStatBlockSpellInvocationProcedureRefs(
  execution: Schema.Schema.Type<typeof StatBlockExecutionSnapshotSchema>,
): readonly BattleProcedureExecutionRef[] {
  return execution.procedureBindings.flatMap((binding) =>
    binding.procedure.kind !== "spellcasting"
      ? []
      : binding.procedure.groups.flatMap((group) =>
          group.invocations.flatMap((invocation) =>
            invocation.dispatch.kind !== "executable"
              ? []
              : invocation.dispatch.executions.map((facts) =>
                  statBlockSpellInvocationProcedureRef(
                    {
                      procedureRef: binding.procedureRef,
                      groupOrdinal: group.groupOrdinal,
                      invocationOrdinal: invocation.invocationOrdinal,
                    },
                    statBlockSpellChildSelector(facts),
                  ),
                ),
          ),
        ),
  );
}

function serializedTrueFormOriginOf(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  combatantId: CombatantId,
) {
  const combatant = combatants.find(
    (candidate) => candidate.combatantId === combatantId,
  );
  return combatant === undefined
    ? undefined
    : serializedTrueFormOrigin(combatant);
}

function serializedCombatantOwnsSpellInvocation(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  combatantId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): boolean {
  const origin = serializedTrueFormOriginOf(combatants, combatantId);
  if (origin?.kind === "statBlock") {
    return serializedStatBlockSpellInvocationProcedureRefs(
      origin.execution,
    ).includes(procedureRef);
  }
  return (
    characterProcedureBindingKind(combatants, combatantId, procedureRef) ===
    "spellInvocation"
  );
}

function serializedStatBlockAuthoritativeExecutionReferences(
  execution: Schema.Schema.Type<typeof StatBlockExecutionSnapshotSchema>,
): readonly string[] {
  return [
    execution.scopeRef,
    ...serializedStatBlockSpellInvocationProcedureRefs(execution),
    ...execution.procedureBindings.map((binding) => binding.procedureRef),
    ...execution.resourcePools.map((pool) => pool.resourcePoolRef),
  ];
}

function serializedCombatantAuthoritativeExecutionReferences(
  combatant: EncodedBattleCreatureSnapshot,
): readonly string[] {
  return [
    ...combatant.activeEffectOccurrences.map(({ effectRef }) => effectRef),
    ...serializedOrigins(combatant).flatMap(
      serializedOriginAuthoritativeExecutionReferences,
    ),
  ];
}

function serializedOriginAuthoritativeExecutionReferences(
  origin: BattleCreatureSnapshotInvariantInput["origin"],
): readonly string[] {
  if (origin.kind === "statBlock") {
    return serializedStatBlockAuthoritativeExecutionReferences(
      origin.execution,
    );
  }
  return [
    origin.execution.scopeRef,
    ...origin.execution.procedureBindings.map(
      (binding) => binding.procedureRef,
    ),
    ...origin.resources.map((resource) => resource.resourcePoolRef),
    origin.attackExecution.scopeRef,
    ...characterAttackExecutionProcedureRefs(origin.attackExecution),
    ...origin.druidWildShapeAvailableForms.flatMap((form) =>
      serializedStatBlockAuthoritativeExecutionReferences(form.execution),
    ),
  ];
}

function characterProcedureBindingKind(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  combatantId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
):
  | "unitFeature"
  | "unitSupportProfile"
  | "spellInvocation"
  | "unavailableSpellInvocation"
  | "effectOccurrenceSource"
  | "heldConsumable"
  | "heldChargedItem"
  | "wornChargedItem"
  | undefined {
  return characterProcedureBinding(combatants, combatantId, procedureRef)
    ?.procedure.kind;
}

function characterProcedureBinding(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  combatantId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
) {
  const origin = serializedTrueFormOriginOf(combatants, combatantId);
  if (origin?.kind !== "character") return undefined;
  return origin.execution.procedureBindings.find(
    (binding) => binding.procedureRef === procedureRef,
  );
}

function serializedUnitProcedureExecutionKind(procedure: {
  readonly execution: string | { readonly kind: string };
}): string {
  return typeof procedure.execution === "string"
    ? procedure.execution
    : procedure.execution.kind;
}

function serializedReactionModifierProcedureRefIsBound(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  combatantId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): boolean {
  const binding = characterProcedureBinding(
    combatants,
    combatantId,
    procedureRef,
  );
  return (
    (binding?.procedure.kind === "unitFeature" ||
      binding?.procedure.kind === "unitSupportProfile") &&
    serializedUnitProcedureExecutionKind(binding.procedure) ===
      REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE
  );
}

function serializedReadiedSpellOwnsInvocation(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  readied: EncodedBattleReadiedSpellSnapshot,
): boolean {
  const binding = characterProcedureBinding(
    combatants,
    readied.casterId,
    readied.procedureRef,
  );
  if (binding?.procedure.kind !== "spellInvocation") return false;
  return (
    binding.procedure.executionFacts.kind === "actionSpell" &&
    binding.procedure.executionFacts.readiedSpellCompatible
  );
}

type SerializedCombatantAttack = {
  readonly kind: "characterAttack" | "statBlockAttack";
  readonly procedureRef: BattleProcedureExecutionRef;
};

function serializedStatBlockAttacks(
  execution: Schema.Schema.Type<typeof StatBlockExecutionSnapshotSchema>,
): readonly SerializedCombatantAttack[] {
  return execution.procedureBindings.flatMap(({ procedure, procedureRef }) =>
    procedure.kind === "attack" || procedure.kind === "unarmedStrike"
      ? [{ kind: "statBlockAttack" as const, procedureRef }]
      : [],
  );
}

/**
 * Every attack a combatant has: those of the Stat Block of a monster or a
 * companion, or a character's own and those of each form its Wild Shape knows.
 * The checkpoint doesn't name the active form, and an attack stays readied when
 * its form ends: the trigger then offers no release.
 */
function serializedCombatantAttacks(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  combatantId: CombatantId,
): readonly SerializedCombatantAttack[] {
  const combatant = combatants.find(
    (candidate) => candidate.combatantId === combatantId,
  );
  return combatant === undefined
    ? []
    : serializedOrigins(combatant).flatMap(serializedOriginAttacks);
}

function serializedOriginAttacks(
  origin: BattleCreatureSnapshotInvariantInput["origin"],
): readonly SerializedCombatantAttack[] {
  if (origin.kind === "statBlock") {
    return serializedStatBlockAttacks(origin.execution);
  }
  return [
    ...characterAttackExecutionProcedureRefs(origin.attackExecution).map(
      (procedureRef) => ({ kind: "characterAttack" as const, procedureRef }),
    ),
    ...origin.druidWildShapeAvailableForms.flatMap(({ execution }) =>
      serializedStatBlockAttacks(execution),
    ),
  ];
}

function serializedCombatantOwnsAttack(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  combatantId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): boolean {
  return serializedCombatantAttacks(combatants, combatantId).some(
    (attack) => attack.procedureRef === procedureRef,
  );
}

function serializedReadiedResponseIsBound(
  combatants: readonly EncodedBattleCreatureSnapshot[],
  readied: EncodedBattleReadiedResponseSnapshot,
): boolean {
  if (
    !combatants.some((combatant) => combatant.combatantId === readied.actorId)
  ) {
    return false;
  }
  return Match.value(readied.response).pipe(
    Match.discriminatorsExhaustive("kind")({
      movement: () => true,
      attack: (response) =>
        serializedCombatantOwnsAttack(
          combatants,
          readied.actorId,
          response.procedureRef,
        ),
      // An effect that the held action names can end first, or leave with its
      // creature: a wound heals, a spell's restraint breaks. The release then
      // refuses the stale action, and the checkpoint stays valid.
      action: (response) => response.subject.actorId === readied.actorId,
    }),
  );
}

type SerializedLightEmitterSource =
  | {
      readonly kind: "spellLightEmitter";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "unitFeatureLightEmitter";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "objectInvisibleRevealLightEmitter";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    };

function serializedLightEmitterSource(
  emitter: SerializedLightEmitterSource,
): SerializedLightEmitterSource {
  return {
    kind: emitter.kind,
    sourceCombatantId: emitter.sourceCombatantId,
    sourceProcedureRef: emitter.sourceProcedureRef,
  };
}

function serializedLightEmitterOwnsSource(
  emitter: SerializedLightEmitterSource,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  return Match.value(serializedLightEmitterSource(emitter)).pipe(
    Match.discriminatorsExhaustive("kind")({
      spellLightEmitter: (source) =>
        serializedCombatantOwnsSpellInvocation(
          combatants,
          source.sourceCombatantId,
          source.sourceProcedureRef,
        ),
      unitFeatureLightEmitter: (source) =>
        characterProcedureBindingKind(
          combatants,
          source.sourceCombatantId,
          source.sourceProcedureRef,
        ) === "unitFeature",
      objectInvisibleRevealLightEmitter: (source) =>
        serializedCombatantOwnsSpellInvocation(
          combatants,
          source.sourceCombatantId,
          source.sourceProcedureRef,
        ),
    }),
  );
}

function serializedObscurementZoneOwnsSource(
  zone: Schema.Schema.Type<typeof BattleObscurementZoneSchema>,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  return Match.value(zone).pipe(
    Match.discriminatorsExhaustive("kind")({
      spellObscurementZone: (source) =>
        serializedCombatantOwnsSpellInvocation(
          combatants,
          source.sourceCombatantId,
          source.sourceProcedureRef,
        ),
      spellMagicalDarknessZone: (source) =>
        serializedCombatantOwnsSpellInvocation(
          combatants,
          source.sourceCombatantId,
          source.sourceProcedureRef,
        ),
    }),
  );
}

function serializedSpellcastingAbilityCheckTargetMatchesOccurrence(
  hole: EncodedBattleHole,
  combatants: readonly EncodedBattleCreatureSnapshot[],
  storedLightEmitters: readonly EncodedBattleStoredLightEmitter[],
): boolean {
  if (
    hole.kind !== "spellcastingAbilityCheck" ||
    hole.spellcastingAbilityCheck.target.kind === "magicalEffect"
  ) {
    return true;
  }
  const { target, checkedOccurrence } = hole.spellcastingAbilityCheck;
  if (checkedOccurrence === undefined) return false;
  const owner = combatants.find(
    (combatant) => combatant.combatantId === checkedOccurrence.ownerId,
  );
  if (owner === undefined) return false;
  return Match.value(checkedOccurrence.effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      spellLightEmitter: ({ effectRef }) =>
        storedLightEmitters.some(
          (emitter) =>
            emitter.kind === "spellLightEmitter" &&
            emitter.effectRef === effectRef &&
            battleEffectExecutionRefBelongsToScope(
              emitter.effectRef,
              serializedTrueFormOrigin(owner).execution.scopeRef,
            ) &&
            Match.value(target).pipe(
              Match.discriminatorsExhaustive("kind")({
                combatant: ({ combatantId }) =>
                  emitter.attachment.kind === "combatant" &&
                  emitter.attachment.combatantId === combatantId,
                object: ({ objectId }) =>
                  emitter.attachment.kind === "object" &&
                  emitter.attachment.objectId === objectId,
              }),
            ),
        ),
      spellActiveEffect: ({ effectRef, activeEffectKind }) =>
        owner.activeEffectOccurrences.some(
          (occurrence) =>
            occurrence.effectRef === effectRef &&
            occurrence.activeEffectKind === activeEffectKind &&
            Match.value(target).pipe(
              Match.discriminatorsExhaustive("kind")({
                combatant: ({ combatantId }) =>
                  EffectKindsDispelledFromTheirTarget.some(
                    (kind) => kind === activeEffectKind,
                  ) && owner.combatantId === combatantId,
                object: ({ objectId }) =>
                  activeEffectKind === "spellObjectContactDamage" &&
                  occurrence.location.kind === "object" &&
                  occurrence.location.objectId === objectId,
              }),
            ),
        ),
    }),
  );
}

function serializedActiveEffectMatchesExpectation(
  occurrence: EncodedBattleCreatureSnapshot["activeEffectOccurrences"][number],
  reference: Extract<
    SerializedExecutionReferenceOwnership,
    { readonly kind: "effectOccurrence" }
  >,
  expectation: Extract<
    SerializedEffectOccurrenceExpectation,
    { readonly kind: "activeEffect" }
  >,
): boolean {
  return (
    occurrence.effectRef === reference.ref &&
    expectation.activeEffectKinds.some(
      (activeEffectKind) => activeEffectKind === occurrence.activeEffectKind,
    ) &&
    serializedActiveEffectLocationMatchesExpectation(
      occurrence.location,
      expectation.location,
    )
  );
}

function serializedEffectOccurrenceReferenceIsOwned(
  reference: Extract<
    SerializedExecutionReferenceOwnership,
    { readonly kind: "effectOccurrence" }
  >,
  combatants: readonly EncodedBattleCreatureSnapshot[],
  storedLightEmitters: readonly EncodedBattleStoredLightEmitter[],
): boolean {
  const eligibleOwners =
    reference.ownerId === undefined
      ? combatants
      : combatants.filter(
          (combatant) => combatant.combatantId === reference.ownerId,
        );
  return Match.value(reference.expectation).pipe(
    Match.discriminatorsExhaustive("kind")({
      activeEffect: (expectation) =>
        eligibleOwners.some((combatant) =>
          combatant.activeEffectOccurrences.some((occurrence) =>
            serializedActiveEffectMatchesExpectation(
              occurrence,
              reference,
              expectation,
            ),
          ),
        ),
      storedLightEmitter: () =>
        eligibleOwners.some((combatant) =>
          storedLightEmitters.some(
            (emitter) =>
              emitter.effectRef === reference.ref &&
              battleEffectExecutionRefBelongsToScope(
                emitter.effectRef,
                serializedTrueFormOrigin(combatant).execution.scopeRef,
              ),
          ),
        ),
    }),
  );
}

function serializedBattleHoleOwnsBoundExecutionReferences(input: {
  readonly hole: EncodedBattleHole;
  readonly combatants: readonly EncodedBattleCreatureSnapshot[];
  readonly storedLightEmitters: readonly EncodedBattleStoredLightEmitter[];
  readonly boundExecutionRefs: ReadonlySet<string>;
  readonly expectedProcedureRefs:
    | ReadonlySet<BattleProcedureExecutionRef>
    | undefined;
}): boolean {
  const {
    hole,
    combatants,
    storedLightEmitters,
    boundExecutionRefs,
    expectedProcedureRefs,
  } = input;
  if (
    !serializedSpellcastingAbilityCheckTargetMatchesOccurrence(
      hole,
      combatants,
      storedLightEmitters,
    )
  ) {
    return false;
  }
  const expectedProcedureRefStrings =
    expectedProcedureRefs === undefined
      ? undefined
      : new Set<string>(expectedProcedureRefs);
  return serializedBattleHoleExecutionReferences(hole).every((reference) =>
    serializedBattleHoleExecutionReferenceIsOwned({
      reference,
      combatants,
      storedLightEmitters,
      boundExecutionRefs,
      expectedProcedureRefStrings,
    }),
  );
}

function serializedBattleHoleExecutionReferenceIsOwned(input: {
  readonly reference: SerializedExecutionReferenceOwnership;
  readonly combatants: readonly EncodedBattleCreatureSnapshot[];
  readonly storedLightEmitters: readonly EncodedBattleStoredLightEmitter[];
  readonly boundExecutionRefs: ReadonlySet<string>;
  readonly expectedProcedureRefStrings: ReadonlySet<string> | undefined;
}): boolean {
  const { reference } = input;
  if (!input.boundExecutionRefs.has(reference.ref)) return false;
  if (reference.kind === "effectOccurrence") {
    return serializedEffectOccurrenceReferenceIsOwned(
      reference,
      input.combatants,
      input.storedLightEmitters,
    );
  }
  if (!serializedSubjectProcedureReferenceIsExpected(reference, input)) {
    return false;
  }
  return serializedExecutionReferenceOwnerIsValid(reference, input.combatants);
}

function serializedSubjectProcedureReferenceIsExpected(
  reference: Exclude<
    SerializedExecutionReferenceOwnership,
    { readonly kind: "effectOccurrence" }
  >,
  input: {
    readonly expectedProcedureRefStrings: ReadonlySet<string> | undefined;
  },
): boolean {
  if (reference.kind !== "subjectProcedure") return true;
  const expected = input.expectedProcedureRefStrings;
  return (
    expected === undefined || expected.size === 0 || expected.has(reference.ref)
  );
}

function serializedExecutionReferenceOwnerIsValid(
  reference: Exclude<
    SerializedExecutionReferenceOwnership,
    { readonly kind: "effectOccurrence" }
  >,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  if (reference.ownerId === undefined) return true;
  const owner = combatants.find(
    (combatant) => combatant.combatantId === reference.ownerId,
  );
  return (
    owner !== undefined &&
    serializedCombatantAuthoritativeExecutionReferences(owner).includes(
      reference.ref,
    )
  );
}

function serializedBattleHolesOwnBoundExecutionReferences(input: {
  readonly holes: readonly EncodedBattleHole[];
  readonly combatants: readonly EncodedBattleCreatureSnapshot[];
  readonly storedLightEmitters: readonly EncodedBattleStoredLightEmitter[];
  readonly boundExecutionRefs: ReadonlySet<string>;
  readonly expectedProcedureRefs:
    | ReadonlySet<BattleProcedureExecutionRef>
    | undefined;
}): boolean {
  return input.holes.every((hole) =>
    serializedBattleHoleOwnsBoundExecutionReferences({
      hole,
      combatants: input.combatants,
      storedLightEmitters: input.storedLightEmitters,
      boundExecutionRefs: input.boundExecutionRefs,
      expectedProcedureRefs: input.expectedProcedureRefs,
    }),
  );
}

function serializedPendingProcedureMatchesCheckpoint(input: {
  readonly pendingProcedure: Schema.Schema.Type<
    typeof BattlePendingProcedureSchema
  >;
  readonly checkpoint: EncodedBattleSnapshot;
}): boolean {
  return Match.value(input.pendingProcedure).pipe(
    Match.discriminatorsExhaustive("kind")({
      subjectResolution: () => true,
      turnBoundary: ({ endingActorId, sourceTurn }) => {
        const liveCombatantIds = new Set(
          input.checkpoint.combatants.map((combatant) => combatant.combatantId),
        );
        return (
          liveCombatantIds.has(endingActorId) &&
          liveCombatantIds.has(sourceTurn.actorId)
        );
      },
      turnStart: ({ sourceTurn }) =>
        input.checkpoint.combatants.some(
          (combatant) => combatant.combatantId === sourceTurn.actorId,
        ),
    }),
  );
}

function serializedActiveEffectLocationMatchesExpectation(
  actual: Schema.Schema.Type<typeof BattleActiveEffectOccurrenceLocationSchema>,
  expected: SerializedActiveEffectLocationExpectation,
): boolean {
  return Match.value(expected).pipe(
    Match.discriminatorsExhaustive("kind")({
      identityOnly: () => true,
      nonSpatial: () => actual.kind === "nonSpatial",
      area: ({ areaId }) => actual.kind === "area" && actual.areaId === areaId,
      line: ({ areaId, directionId }) =>
        actual.kind === "line" &&
        actual.areaId === areaId &&
        actual.directionId === directionId,
      object: ({ objectId }) =>
        actual.kind === "object" && actual.objectId === objectId,
    }),
  );
}

function serializedProtectionRelevantEffectHolesMatchSubject(
  subject: EncodedBattleSubject,
  holes: readonly EncodedBattleHole[],
): boolean {
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "protectionRelevantEffectSave"
  ) {
    return true;
  }
  return holes.every(
    (hole) =>
      hole.kind !== "savingThrowOutcome" ||
      !("protectionRelevantEffectSave" in hole) ||
      hole.protectionRelevantEffectSave.relevantEffect ===
        subject.relevantEffect,
  );
}

function serializedSubjectHolesMatchSelectedOccurrence(
  subject: EncodedBattleSubject,
  holes: readonly EncodedBattleHole[],
  pendingProcedure:
    | Schema.Schema.Type<typeof BattlePendingProcedureSchema>
    | undefined = undefined,
): boolean {
  if (!serializedProtectionRelevantEffectHolesMatchSubject(subject, holes)) {
    return false;
  }
  const selectedOccurrenceRefs = battleSubjectBoundExecutionReferences(
    subject,
  ).flatMap((reference) =>
    reference.kind === "activeEffectOccurrence" ||
    reference.kind === "activeEffect"
      ? [reference.effectRef]
      : [],
  );
  if (selectedOccurrenceRefs.length === 0 || asksOfEffectWalk(subject, holes))
    return true;
  const holeOccurrenceRefs = holes.flatMap((hole) =>
    serializedBattleHoleExecutionReferences(hole).flatMap((reference) =>
      reference.kind === "effectOccurrence" ? [reference.ref] : [],
    ),
  );
  return (
    selectedOccurrenceRefs.length === 1 &&
    (holeOccurrenceRefs.length > 0
      ? holeOccurrenceRefs.every(
          (effectRef) => effectRef === selectedOccurrenceRefs[0],
        )
      : holes.length === 0
        ? selectedOccurrenceSubjectRequiresNoOccurrenceHole(subject)
        : selectedOccurrenceSubjectAllowsReferenceFreeHoles(
            subject,
            holes,
            pendingProcedure,
          ))
  );
}

/** Whether the act is the route of a jump or of a walk that a spell compels. */
const isWalkOfAnEffect = (subject: EncodedBattleSubject): boolean =>
  Match.value(subject).pipe(
    Match.when(
      {
        tag: "runtimeCommand",
        command: Match.is(
          "executeCompelledApproach",
          "executeCompelledFlee",
          "fixedCostMovementReplacement",
        ),
      },
      () => true,
    ),
    Match.when(
      {
        tag: "runtimeCommand",
        command: "executeDirectedMove",
        route: "safestRoute",
      },
      () => true,
    ),
    Match.orElse(() => false),
  );

/**
 * Whether such an act asks for its route, or for what an area on that route
 * does to the mover. The question refers to that area and not to the effect.
 */
const asksOfEffectWalk = (
  subject: EncodedBattleSubject,
  holes: readonly EncodedBattleHole[],
): boolean =>
  isWalkOfAnEffect(subject) &&
  holes.length === 1 &&
  holes.every(
    (hole) =>
      hole.kind === "movement" ||
      hole.kind === "concentrationSavingThrow" ||
      hole.kind === "attackDamageDisposition" ||
      "areaMovementDistanceDamage" in hole,
  );

function isOnlyAbilityCheckHole(
  holes: readonly EncodedBattleHole[],
  key: string,
): boolean {
  return isOnlyHoleOfKind("abilityCheck", holes, key);
}

function isOnlyHoleOfKind(
  kind: EncodedBattleHole["kind"],
  holes: readonly EncodedBattleHole[],
  key: string,
): boolean {
  return (
    holes.length === 1 &&
    holes[0]?.kind === kind &&
    holes[0].holeId === holeId(key) &&
    holes[0].holeInstanceKey === holeInstanceKey(key)
  );
}

function selectedOccurrenceSubjectAllowsReferenceFreeHoles(
  subject: EncodedBattleSubject,
  holes: readonly EncodedBattleHole[],
  pendingProcedure:
    | Schema.Schema.Type<typeof BattlePendingProcedureSchema>
    | undefined = undefined,
): boolean {
  return Match.value(subject).pipe(
    Match.when({ tag: "action", action: "escapeSpellRestraint" }, (escape) =>
      isOnlyAbilityCheckHole(
        holes,
        escapeSpellRestraintAbilityCheckHoleKey(escape.effectRef),
      ),
    ),
    Match.when({ tag: "action", action: "stanchWound" }, (stanch) =>
      isOnlyAbilityCheckHole(
        holes,
        stanchWoundAbilityCheckHoleKey(stanch.effectRef),
      ),
    ),
    Match.when({ tag: "action", action: "studyPhantasm" }, (study) =>
      isOnlyAbilityCheckHole(
        holes,
        studyPhantasmAbilityCheckHoleKey(study.effectRef),
      ),
    ),
    Match.when({ tag: "action", action: "studyIllusoryImage" }, (study) =>
      isOnlyAbilityCheckHole(
        holes,
        studyIllusoryImageAbilityCheckHoleKey(study.effectRef),
      ),
    ),
    Match.when(
      { tag: "action", action: "detachCreature" },
      (detach) =>
        isOnlyAbilityCheckHole(
          holes,
          detachMonsterAbilityCheckHoleKey(detach.effectRef),
        ) ||
        isOnlyHoleOfKind(
          "targetSpatialFacts",
          holes,
          detachMonsterReachFactsHoleKey(detach.effectRef),
        ),
    ),
    Match.when(
      { tag: "runtimeCommand", command: "grantedAreaSaveDamageAction" },
      (exhale) => {
        const selectedHole = holes[0];
        if (
          holes.length !== 1 ||
          selectedHole === undefined ||
          !("grantedAreaSaveDamageAction" in selectedHole)
        ) {
          return false;
        }
        const suffix = Match.value(selectedHole).pipe(
          Match.when(
            { kind: "savingThrowOutcome" },
            () => "saving-throw-outcome",
          ),
          Match.when(
            { kind: "rolledDice" },
            (rolled) =>
              `damage-result:${rolled.grantedAreaSaveDamageAction.expr.dice}d${rolled.grantedAreaSaveDamageAction.expr.dieSize}`,
          ),
          Match.orElse(() => undefined),
        );
        if (suffix === undefined) return false;
        const key = grantedAreaSaveDamageActionHoleKey(
          exhale.effectRef,
          suffix,
        );
        return (
          selectedHole.holeId === holeId(key) &&
          selectedHole.holeInstanceKey === holeInstanceKey(key)
        );
      },
    ),
    Match.when(
      {
        tag: "runtimeCommand",
        command: "endPersistentAreaSaveDamageForEnvironment",
      },
      () => holes.length === 1 && holes[0]?.kind === "areaWindStrength",
    ),
    Match.when(
      { tag: "runtimeCommand", command: "executeCompelledApproach" },
      ({ actorId }) =>
        compelledEndTurnSaveHoleMatchesActor(holes, actorId, pendingProcedure),
    ),
    Match.when(
      { tag: "runtimeCommand", command: "executeCompelledFlee" },
      ({ actorId }) =>
        compelledEndTurnSaveHoleMatchesActor(holes, actorId, pendingProcedure),
    ),
    Match.orElse(() => false),
  );
}

function compelledEndTurnSaveHoleMatchesActor(
  holes: readonly EncodedBattleHole[],
  actorId: CombatantId,
  pendingProcedure:
    | Schema.Schema.Type<typeof BattlePendingProcedureSchema>
    | undefined = undefined,
): boolean {
  if (!encodedCompelledEndTurnSaveHoleMatchesActor(holes, actorId)) {
    return false;
  }
  if (pendingProcedure === undefined) return false;
  return (
    pendingProcedure.kind === "turnBoundary" &&
    pendingProcedure.request.kind === "outgoingEndTurn" &&
    pendingProcedure.endingActorId === actorId
  );
}

function encodedCompelledEndTurnSaveHoleMatchesActor(
  holes: readonly EncodedBattleHole[],
  actorId: CombatantId,
): boolean {
  if (holes.length !== 1) return false;
  const hole = holes[0];
  if (hole?.kind !== "savingThrowOutcome") return false;
  if (!("abilityD20TestRollModeEndTurnSave" in hole)) return false;
  return hole.abilityD20TestRollModeEndTurnSave.targetId === actorId;
}

function selectedOccurrenceSubjectRequiresNoOccurrenceHole(
  subject: EncodedBattleSubject,
): boolean {
  return Match.value(subject).pipe(
    Match.when(
      { tag: "bonusActionStandardAction" },
      (value) => value.sourceEffectRef !== undefined,
    ),
    // The Stirge comes off without a check, and its target is always in reach.
    Match.when({ tag: "action", action: "detachCreature" }, () => true),
    Match.when(
      { tag: "runtimeCommand", command: "executeDirectedMove" },
      ({ route }) => route === "nowhereToGo",
    ),
    Match.when({ tag: "runtimeCommand" }, (value) =>
      Match.value(value.command).pipe(
        Match.when(
          "endPersistentAreaSaveConditionEscapeForDeparture",
          () => true,
        ),
        Match.when(
          "endPersistentAreaSaveConditionEscapeForAreaRemoval",
          () => true,
        ),
        Match.when("persistentAreaSaveDamageExit", () => true),
        Match.when("linkedDefenseResistanceDamageShareSeparation", () => true),
        Match.when("completeSuggestedActivity", () => true),
        Match.when("detachFromCreature", () => true),
        Match.when("endAttachment", () => true),
        Match.orElse(() => false),
      ),
    ),
    Match.orElse(() => false),
  );
}

function serializedBattleSubjectOwnsBoundExecutionReferences(
  subject: EncodedBattleSubject,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  return battleSubjectBoundExecutionReferences(subject).every((reference) => {
    return Match.value(reference).pipe(
      Match.discriminatorsExhaustive("kind")({
        activeEffect: ({ ownerId, effectRef }) =>
          combatants
            .find((combatant) => combatant.combatantId === ownerId)
            ?.activeEffectOccurrences.some(
              (occurrence) =>
                occurrence.kind === "activeEffect" &&
                occurrence.effectRef === effectRef &&
                serializedBattleSubjectMatchesActiveEffectOccurrence(
                  subject,
                  occurrence,
                ),
            ) === true,
        activeEffectOccurrence: ({ effectRef }) =>
          combatants.some((combatant) =>
            combatant.activeEffectOccurrences.some(
              (occurrence) =>
                occurrence.kind === "activeEffect" &&
                occurrence.effectRef === effectRef &&
                serializedBattleSubjectMatchesActiveEffectOccurrence(
                  subject,
                  occurrence,
                ),
            ),
          ),
        statBlockScope: ({ ownerId, scopeRef }) => {
          const combatant = combatants.find(
            (candidate) => candidate.combatantId === ownerId,
          );
          return (
            combatant?.origin.kind === "character" &&
            combatant.origin.druidWildShapeAvailableForms.some(
              (form) => form.execution.scopeRef === scopeRef,
            )
          );
        },
      }),
    );
  });
}

function serializedBattleSubjectMatchesActiveEffectOccurrence(
  subject: EncodedBattleSubject,
  occurrence: EncodedBattleCreatureSnapshot["activeEffectOccurrences"][number],
): boolean {
  if (subject.tag !== "runtimeCommand") return true;
  return Match.value(subject).pipe(
    Match.when({ command: "persistentAreaSaveConditionSave" }, ({ areaId }) =>
      serializedActiveEffectMatchesSubjectLocation(
        occurrence,
        "persistentAreaSaveCondition",
        { kind: "area", areaId },
      ),
    ),
    Match.when(
      { command: "persistentAreaSaveConditionEscapeSave" },
      ({ areaId }) =>
        serializedActiveEffectMatchesSubjectLocation(
          occurrence,
          "persistentAreaSaveConditionEscape",
          { kind: "area", areaId },
        ),
    ),
    Match.when(
      { command: "persistentAreaSaveCompositeSave" },
      ({ areaMembershipTrigger }) =>
        serializedActiveEffectMatchesSubjectLocation(
          occurrence,
          "persistentAreaSaveComposite",
          { kind: "area", areaId: areaMembershipTrigger.areaId },
        ),
    ),
    Match.when(
      { command: "persistentAreaSaveDamageSave" },
      ({ areaMembershipTrigger }) =>
        serializedActiveEffectMatchesSubjectLocation(
          occurrence,
          "persistentAreaSaveDamage",
          { kind: "area", areaId: areaMembershipTrigger.areaId },
        ),
    ),
    Match.whenOr(
      { command: "directionalPersistentAreaSave" },
      { command: "directionalPersistentAreaDirectionChange" },
      ({ areaId, directionId }) =>
        serializedActiveEffectMatchesSubjectLocation(
          occurrence,
          "directionalPersistentArea",
          { kind: "line", areaId, directionId },
        ),
    ),
    Match.when({ command: "movableZoneSave" }, ({ areaId }) =>
      serializedActiveEffectMatchesSubjectLocation(
        occurrence,
        "persistentAreaSaveDamage",
        { kind: "area", areaId },
      ),
    ),
    Match.when({ command: "persistentAreaSaveDamageExit" }, ({ areaId }) =>
      serializedActiveEffectMatchesSubjectLocation(
        occurrence,
        "persistentAreaSaveDamage",
        { kind: "area", areaId },
      ),
    ),
    Match.when(
      { command: "movableZoneReposition" },
      ({ areaId }) =>
        occurrence.activeEffectKind === "persistentAreaSaveDamage" &&
        serializedActiveEffectLocationMatchesExpectation(occurrence.location, {
          kind: "area",
          areaId,
        }),
    ),
    Match.when({ command: "moveIllusoryImage" }, ({ areaId }) =>
      serializedActiveEffectMatchesSubjectLocation(
        occurrence,
        "illusoryImage",
        { kind: "area", areaId },
      ),
    ),
    Match.when({ command: "movableZoneRam" }, ({ areaId }) =>
      serializedActiveEffectMatchesSubjectLocation(
        occurrence,
        "persistentAreaSaveDamage",
        { kind: "area", areaId },
      ),
    ),
    Match.when({ command: "fixedCostMovementReplacement" }, () =>
      serializedActiveEffectMatchesSubjectLocation(
        occurrence,
        "fixedCostMovementReplacement",
        { kind: "nonSpatial" },
      ),
    ),
    Match.when({ command: "controlledVerticalSuspensionAltitudeControl" }, () =>
      serializedActiveEffectMatchesSubjectLocation(
        occurrence,
        "controlledVerticalSuspension",
        { kind: "nonSpatial" },
      ),
    ),
    Match.orElse(() => true),
  );
}

function serializedActiveEffectMatchesSubjectLocation(
  occurrence: EncodedBattleCreatureSnapshot["activeEffectOccurrences"][number],
  activeEffectKind: SerializedActiveEffectKind,
  location: SerializedActiveEffectLocationExpectation,
): boolean {
  return (
    occurrence.activeEffectKind === activeEffectKind &&
    serializedActiveEffectLocationMatchesExpectation(
      occurrence.location,
      location,
    )
  );
}

function serializedBattleSubjectOwnsBoundProcedure(
  subject: EncodedBattleSubject,
  combatants: readonly EncodedBattleCreatureSnapshot[],
  readiedSpells: readonly EncodedBattleReadiedSpellSnapshot[],
  readiedResponses: readonly EncodedBattleReadiedResponseSnapshot[],
): boolean {
  const procedureRefs = battleSubjectProcedureRefs(subject);
  if (procedureRefs.length === 0) return true;
  const actorOwnsProcedureRefs = (ownedSubject: {
    readonly actorId: CombatantId;
  }): boolean =>
    serializedProcedureRefsBelongToCombatant(
      ownedSubject.actorId,
      procedureRefs,
      combatants,
    );

  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("tag")({
      action: actorOwnsProcedureRefs,
      actionSpell: actorOwnsProcedureRefs,
      attackActionOffHandAttack: actorOwnsProcedureRefs,
      bonusAction: actorOwnsProcedureRefs,
      bonusActionDashSpell: actorOwnsProcedureRefs,
      bonusActionSpell: actorOwnsProcedureRefs,
      bonusActionStandardAction: actorOwnsProcedureRefs,
      companionLifecycle: actorOwnsProcedureRefs,
      druidWildShape: actorOwnsProcedureRefs,
      spawnedCompanionSharedSenses: actorOwnsProcedureRefs,
      spawnedCompanionTouchSpellProxy: actorOwnsProcedureRefs,
      monkFocusFlurryOfBlowsStrike: (strike) =>
        serializedMonkFocusStrikeOwnsBoundProcedures(strike, combatants),
      monkFocusOption: actorOwnsProcedureRefs,
      companionAttack: ({ familiarId, procedureRef }) =>
        serializedCombatantOwnsAttack(combatants, familiarId, procedureRef),
      runtimeCommand: (command) =>
        serializedRuntimeCommandOwnsBoundProcedure({
          command,
          procedureRefs,
          combatants,
          readiedSpells,
          readiedResponses,
        }),
      unitFeature: actorOwnsProcedureRefs,
      unitFeatureHeldWeaponActivation: actorOwnsProcedureRefs,
    }),
  );
}

function serializedRuntimeCommandOwnsBoundProcedure(input: {
  readonly command: EncodedRuntimeCommandBattleSubject;
  readonly procedureRefs: readonly BattleProcedureExecutionRef[];
  readonly combatants: readonly EncodedBattleCreatureSnapshot[];
  readonly readiedSpells: readonly EncodedBattleReadiedSpellSnapshot[];
  readonly readiedResponses: readonly EncodedBattleReadiedResponseSnapshot[];
}): boolean {
  const {
    command,
    procedureRefs,
    combatants,
    readiedSpells,
    readiedResponses,
  } = input;
  const policy = serializedRuntimeCommandReferencePolicy(command);
  return Match.value(policy).pipe(
    Match.discriminatorsExhaustive("kind")({
      combatantOwned: ({ ownerId }) =>
        serializedProcedureRefsBelongToCombatant(
          ownerId,
          procedureRefs,
          combatants,
        ),
      readiedAttackOwned: ({ ownerId, procedureRef }) =>
        readiedResponses.some(
          (readied) =>
            readied.actorId === ownerId &&
            readied.response.kind === "attack" &&
            readied.response.procedureRef === procedureRef,
        ),
      readiedSpellOwned: ({ ownerId, procedureRef }) =>
        readiedSpells.some(
          (readied) =>
            readied.casterId === ownerId &&
            readied.procedureRef === procedureRef,
        ),
      opportunityAttackProcedureOwned: ({ ownerId, procedureRef }) =>
        serializedCombatantOwnsAttack(combatants, ownerId, procedureRef),
      // Retaliation is made with a character's weapon or its Unarmed Strike.
      retaliationAttackProcedureOwned: ({ ownerId, procedureRef }) =>
        serializedCombatantAttacks(combatants, ownerId).some(
          (attack) =>
            attack.kind === "characterAttack" &&
            attack.procedureRef === procedureRef,
        ),
      spellInvocationOwned: ({ ownerId, procedureRef, executionFactsKind }) => {
        const binding = characterProcedureBinding(
          combatants,
          ownerId,
          procedureRef,
        );
        return (
          binding?.procedure.kind === "spellInvocation" &&
          binding.procedure.executionFacts.kind === executionFactsKind
        );
      },
    }),
  );
}

function serializedMonkFocusStrikeOwnsBoundProcedures(
  subject: Extract<
    EncodedBattleSubject,
    { readonly tag: "monkFocusFlurryOfBlowsStrike" }
  >,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  const owner = combatants.find(
    (combatant) => combatant.combatantId === subject.actorId,
  );
  if (owner?.origin.kind !== "character") return false;
  const focusBinding = owner.origin.execution.procedureBindings.find(
    (binding) => binding.procedureRef === subject.focusProcedureRef,
  );
  return (
    owner.origin.attackExecution.unarmedStrikeProcedureRef ===
      subject.procedureRef &&
    focusBinding !== undefined &&
    isUnitFeatureProcedureOwner(focusBinding.procedure) &&
    (typeof focusBinding.procedure.execution === "string"
      ? focusBinding.procedure.execution
      : focusBinding.procedure.execution.kind) ===
      MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE
  );
}

function serializedProcedureRefsBelongToCombatant(
  ownerId: CombatantId,
  procedureRefs: readonly BattleProcedureExecutionRef[],
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  const owner = combatants.find(
    (combatant) => combatant.combatantId === ownerId,
  );
  return (
    owner !== undefined &&
    procedureRefs.every((procedureRef) =>
      serializedCombatantAuthoritativeExecutionReferences(owner).includes(
        procedureRef,
      ),
    )
  );
}

function serializedInterruptChoiceOwnsBoundProcedure(input: {
  readonly choice: EncodedBattleInterruptProcedureChoice;
  readonly combatants: readonly EncodedBattleCreatureSnapshot[];
  readonly readiedSpells: readonly EncodedBattleReadiedSpellSnapshot[];
  readonly readiedResponses: readonly EncodedBattleReadiedResponseSnapshot[];
}): boolean {
  const { choice, combatants, readiedSpells, readiedResponses } = input;
  const subjectChoiceOwnsBoundProcedure = (
    subjectChoice: Extract<
      EncodedBattleInterruptProcedureChoice,
      { readonly kind: "nestedProcedure" }
    >,
  ): boolean =>
    serializedBattleSubjectOwnsBoundProcedure(
      subjectChoice.subject,
      combatants,
      readiedSpells,
      readiedResponses,
    ) &&
    serializedReadiedInterruptChoiceOwnsResponse(
      subjectChoice,
      readiedResponses,
    );
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: subjectChoiceOwnsBoundProcedure,
      reactionModifier: (reaction) =>
        serializedReactionModifierProcedureRefIsBound(
          combatants,
          reaction.responderId,
          reaction.modifier.procedureRef,
        ),
    }),
  );
}

function serializedReadiedInterruptChoiceOwnsResponse(
  choice: EncodedBattleSubjectInterruptProcedureChoice,
  readiedResponses: readonly EncodedBattleReadiedResponseSnapshot[],
): boolean {
  return Match.value(choice.subject).pipe(
    Match.discriminatorsExhaustive("command")({
      releaseReadiedSpell: () => true,
      releaseReadiedMovement: () =>
        pendingReadiedMovementChoiceOwnsBoundResponse(choice, readiedResponses),
      releaseReadiedAction: () =>
        pendingReadiedActionChoiceOwnsBoundResponse(choice, readiedResponses),
      releaseReadiedAttack: () => true,
      castTriggeredReactionSpell: () => true,
      opportunityAttack: () => true,
      retaliationAttack: () => true,
      retaliationDamage: () => true,
    }),
  );
}

type EncodedBattleSubjectInterruptProcedureChoice = Extract<
  EncodedBattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
>;

function pendingReadiedMovementChoiceOwnsBoundResponse(
  choice: EncodedNestedInterruptChoice,
  readiedResponses: readonly EncodedBattleReadiedResponseSnapshot[],
): boolean {
  if (
    choice.subject.tag !== "runtimeCommand" ||
    choice.subject.command !== "releaseReadiedMovement"
  ) {
    return false;
  }
  const subject = choice.subject;
  return readiedResponses.some(
    (readied) =>
      readied.actorId === subject.readiedMovementActorId &&
      readied.response.kind === "movement",
  );
}

function pendingReadiedActionChoiceOwnsBoundResponse(
  choice: EncodedNestedInterruptChoice,
  readiedResponses: readonly EncodedBattleReadiedResponseSnapshot[],
): boolean {
  if (
    choice.subject.tag !== "runtimeCommand" ||
    choice.subject.command !== "releaseReadiedAction"
  ) {
    return false;
  }
  const subject = choice.subject;
  return readiedResponses.some(
    (readied) =>
      readied.actorId === subject.reactorId &&
      readied.response.kind === "action" &&
      (subject.weaponChange === undefined ||
        (readied.response.subject.tag === "action" &&
          (readied.response.subject.action === "grapple" ||
            readied.response.subject.action === "shove"))),
  );
}

const BattleSnapshotCommonFields = {
  battleId: BattleId,
  round: BattleRoundSchema,
  currentActorId: CombatantId,
  turnOrder: Schema.Array(CombatantId),
  companions: Schema.Array(BattleCompanionSnapshotSchema),
  storedLightEmitters: Schema.Array(BattleStoredLightEmitterSchema),
  lightEmitters: Schema.Array(BattleLightEmitterSchema),
  obscurementZones: Schema.Array(BattleObscurementZoneSchema),
  turn: BattleTurnSnapshotSchema,
  readiedResponses: Schema.Struct({
    spells: Schema.Array(BattleReadiedSpellSnapshotSchema),
    actionsOrMovements: Schema.Array(BattleReadiedResponseSnapshotSchema),
  }),
  helpAttackMarkers: Schema.Array(BattleHelpAttackSnapshotSchema),
  helpAbilityCheckMarkers: Schema.Array(BattleHelpAbilityCheckSnapshotSchema),
  emanationAuras: Schema.Array(
    Schema.Struct({
      originId: CombatantId,
      auraRef: BattleProcedureExecutionRef,
      radiusFeet: MovementFeet,
      aroundAreaId: Schema.optionalKey(BattleAreaId),
      active: Schema.Boolean,
      memberIds: Schema.Array(CombatantId),
    }),
  ),
  creatureTypeWardedAreas: Schema.Array(
    Schema.Struct({
      sourceCombatantId: CombatantId,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      creatureTypes: Schema.NonEmptyArray(Schema.Literals(CREATURE_TYPES)),
      direction: Schema.Literals(BATTLE_CREATURE_TYPE_WARD_DIRECTIONS),
      insideIds: Schema.Array(CombatantId),
    }),
  ),
  movementCostAreas: Schema.Array(BattleMovementCostAreaSchema),
  soundlessAreas: Schema.Array(
    Schema.Struct({
      sourceCombatantId: CombatantId,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      insideIds: Schema.Array(CombatantId),
    }),
  ),
  illusoryImages: Schema.Array(
    Schema.Struct({
      sourceCombatantId: CombatantId,
      effectRef: BattleEffectExecutionRef,
      areaId: BattleAreaId,
      discernedByIds: Schema.Array(CombatantId),
    }),
  ),
};

const BattleSnapshotExcludedFields = {
  // Execution allocation, replay, and continuation frontier state are owned
  // by the runtime/continuation envelopes, not by the durable checkpoint.
  executionScopeCursors: Schema.optionalKey(Schema.Never),
  retiredExecutionScopeAllocations: Schema.optionalKey(Schema.Never),
  acts: Schema.optionalKey(Schema.Never),
  pendingInterrupt: Schema.optionalKey(Schema.Never),
};

const BattleSnapshotInvariantShapeSchema = Schema.Struct({
  ...BattleSnapshotCommonFields,
  combatants: Schema.Array(BattleCreatureSnapshotInvariantShapeSchema),
});

type BattleSnapshotInvariantInput = Schema.Schema.Type<
  typeof BattleSnapshotInvariantShapeSchema
>;

function battleSnapshotInvariantsHold(
  snapshot: BattleSnapshotInvariantInput,
): boolean {
  const liveCombatantIds = new Set(
    snapshot.combatants.map((combatant) => combatant.combatantId),
  );
  return (
    battleSnapshotLiveCombatantIdsAreUnique(snapshot, liveCombatantIds) &&
    battleSnapshotActionResourcesAreValid(snapshot) &&
    serializedBattleExecutionIdentityGraphIsValid(snapshot) &&
    snapshot.readiedResponses.spells.every((readied) =>
      serializedReadiedSpellOwnsInvocation(snapshot.combatants, readied),
    ) &&
    snapshot.readiedResponses.actionsOrMovements.every((readied) =>
      serializedReadiedResponseIsBound(snapshot.combatants, readied),
    ) &&
    battleSnapshotEnvironmentalSourcesAreValid(snapshot) &&
    snapshot.combatants.every((combatant) =>
      battleSnapshotExecutionScopesBelongToBattle(snapshot.battleId, combatant),
    )
  );
}

function battleSnapshotEnvironmentalSourcesAreValid(
  snapshot: BattleSnapshotInvariantInput,
): boolean {
  return (
    snapshot.storedLightEmitters.every((emitter) =>
      serializedStoredLightEmitterIsValid(emitter, snapshot.combatants),
    ) &&
    snapshot.lightEmitters.every((emitter) =>
      serializedLightEmitterOwnsSource(emitter, snapshot.combatants),
    ) &&
    snapshot.obscurementZones.every((zone) =>
      serializedObscurementZoneOwnsSource(zone, snapshot.combatants),
    )
  );
}

function serializedStoredLightEmitterIsValid(
  emitter: EncodedBattleStoredLightEmitter,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  const owners = combatants.filter((combatant) =>
    battleEffectExecutionRefBelongsToScope(
      emitter.effectRef,
      serializedTrueFormOrigin(combatant).execution.scopeRef,
    ),
  );
  const owner = owners[0];
  if (
    emitter.kind === "spellLightEmitter" &&
    emitter.revealEffectRef !== undefined
  ) {
    const targetId = emitter.attachment.combatantId;
    const target = combatants.find(
      ({ combatantId }) => combatantId === targetId,
    );
    if (
      !target?.activeEffectOccurrences.some(
        (effect) =>
          effect.effectRef === emitter.revealEffectRef &&
          effect.activeEffectKind === "invisibleBenefitDenied",
      )
    )
      return false;
  }
  return (
    owners.length === 1 &&
    owner !== undefined &&
    battleEffectExecutionRefOrdinalIsBefore(
      emitter.effectRef,
      serializedTrueFormOrigin(owner).execution.scopeRef,
      owner.nextEffectOrdinal,
    ) &&
    serializedLightEmitterOwnsSource(emitter, combatants)
  );
}

/** Whether each granted attack is the one its hit names, against a combatant. */
function hitGrantedAttackResourcesAreValid(
  snapshot: BattleSnapshotInvariantInput,
  actor: BattleSnapshotInvariantInput["combatants"][number],
): boolean {
  const executions =
    actor.origin.kind === "statBlock"
      ? [actor.origin.execution]
      : actor.origin.druidWildShapeAvailableForms.map(
          ({ execution }) => execution,
        );
  return snapshot.turn.actionResources.every(
    (resource) =>
      resource.source !== "statBlockHitGrantedAttack" ||
      (snapshot.combatants.some(
        ({ combatantId }) => combatantId === resource.targetId,
      ) &&
        executions.some(
          (execution) =>
            grantedAttackProcedureRef(
              execution,
              resource.sourceProcedureRef,
            ) === resource.attackProcedureRef,
        )),
  );
}

function battleSnapshotActionResourcesAreValid(
  snapshot: BattleSnapshotInvariantInput,
): boolean {
  const actor = snapshot.combatants.find(
    (combatant) => combatant.combatantId === snapshot.currentActorId,
  );
  if (
    actor === undefined ||
    !actionResourceCollectionOwnershipActivityAndUniquenessAreValid(
      snapshot.turn.actionResources,
      snapshot.currentActorId,
      actor.activeEffectOccurrences.map(({ effectRef }) => effectRef),
    )
  ) {
    return false;
  }
  if (!hitGrantedAttackResourcesAreValid(snapshot, actor)) return false;
  const hasMultiattackContinuation = snapshot.turn.actionResources.some(
    (resource) => resource.source === "statBlockMultiattack",
  );
  if (!hasMultiattackContinuation) return true;
  return (
    actor.origin.kind === "statBlock" &&
    statBlockMultiattackContinuationActionResourcesAreValid(
      snapshot.turn.actionResources,
      snapshot.currentActorId,
      actor.origin.execution,
    )
  );
}

function serializedBattleExecutionIdentityGraphIsValid(
  snapshot: BattleSnapshotInvariantInput,
): boolean {
  const executionScopeRefs = snapshot.combatants.flatMap(
    battleSnapshotExecutionScopeRefs,
  );
  const effectOccurrenceRefs = [
    ...snapshot.combatants.flatMap((combatant) =>
      combatant.activeEffectOccurrences.map(({ effectRef }) => effectRef),
    ),
    ...snapshot.storedLightEmitters.map(({ effectRef }) => effectRef),
  ];
  return (
    new Set(effectOccurrenceRefs).size === effectOccurrenceRefs.length &&
    serializedEffectOccurrenceSourceBindingsMatch(snapshot.combatants) &&
    new Set(executionScopeRefs).size === executionScopeRefs.length
  );
}

function serializedEffectOccurrenceSourceBindingsMatch(
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  const activeEffectKindByRef = new Map(
    combatants.flatMap((combatant) =>
      combatant.activeEffectOccurrences.map(
        (occurrence) =>
          [occurrence.effectRef, occurrence.activeEffectKind] as const,
      ),
    ),
  );
  const sourceBindings = combatants
    .flatMap(serializedOrigins)
    .flatMap((origin) => {
      const procedureBindings =
        origin.kind === "statBlock"
          ? origin.execution.procedureBindings
          : [
              ...origin.execution.procedureBindings,
              ...origin.druidWildShapeAvailableForms.flatMap(
                (form) => form.execution.procedureBindings,
              ),
            ];
      return procedureBindings.flatMap((binding) =>
        binding.procedure.kind === "effectOccurrenceSource"
          ? [binding.procedure]
          : [],
      );
    });
  return (
    new Set(sourceBindings.map((binding) => binding.effectRef)).size ===
      sourceBindings.length &&
    sourceBindings.every((binding) => {
      const activeEffectKind = activeEffectKindByRef.get(binding.effectRef);
      return (
        activeEffectKind === undefined ||
        activeEffectKind === binding.effectKind
      );
    })
  );
}

export function battleSnapshotExecutionScopeRefs(
  combatant: Pick<BattleCreatureSnapshot, "origin" | "trueFormOrigin">,
): readonly BattleExecutionScopeRef[] {
  return serializedOrigins(combatant).flatMap((origin) =>
    origin.kind === "statBlock"
      ? [origin.execution.scopeRef]
      : [
          origin.execution.scopeRef,
          origin.attackExecution.scopeRef,
          ...origin.druidWildShapeAvailableForms.map(
            (form) => form.execution.scopeRef,
          ),
        ],
  );
}

function battleSnapshotLiveCombatantIdsAreUnique(
  snapshot: BattleSnapshotInvariantInput,
  liveCombatantIds: ReadonlySet<CombatantId>,
): boolean {
  return liveCombatantIds.size === snapshot.combatants.length;
}

function battleSnapshotExecutionScopesBelongToBattle(
  battleId: BattleId,
  combatant: EncodedBattleCreatureSnapshot,
): boolean {
  return serializedOrigins(combatant).every((origin) =>
    origin.kind === "statBlock"
      ? battleStatBlockExecutionScopeRefBelongsToBattle(
          origin.execution.scopeRef,
          battleId,
        )
      : battleCharacterExecutionScopeRefBelongsToBattle(
          origin.execution.scopeRef,
          battleId,
        ) &&
        battleAttackExecutionScopeRefBelongsToBattle(
          origin.attackExecution.scopeRef,
          battleId,
        ) &&
        origin.druidWildShapeAvailableForms.every((form) =>
          battleStatBlockExecutionScopeRefBelongsToBattle(
            form.execution.scopeRef,
            battleId,
          ),
        ),
  );
}

const battleSnapshotInvariantAnnotations = {
  message:
    "Battle combatants, execution scopes, and scope cursors must be unique, battle-owned, and monotonic.",
};

type EncodedCharacterBattleCreatureOriginSnapshot = {
  readonly kind: "character";
  readonly characterId: typeof CharacterIdSchema.Encoded;
  readonly attunement?: { readonly kind: "available" | "ended" };
  readonly execution: {
    readonly scopeRef: typeof BattleCharacterExecutionScopeRef.Encoded;
    readonly nextProcedureOrdinal?: never;
    readonly procedureBindings: readonly (typeof CharacterProcedureBindingSnapshotSchema.Encoded)[];
  };
  readonly attackExecution: {
    readonly scopeRef: typeof BattleAttackExecutionScopeRef.Encoded;
    readonly attackProcedureRef:
      | typeof BattleAttackProcedureExecutionRef.Encoded
      | null;
    readonly unarmedStrikeProcedureRef: typeof BattleAttackProcedureExecutionRef.Encoded;
    readonly offHandAttackProcedureRef:
      | typeof BattleAttackProcedureExecutionRef.Encoded
      | null;
    readonly otherOwnedWeaponAttackProcedureRefs: readonly (typeof BattleAttackProcedureExecutionRef.Encoded)[];
  };
  readonly resources: readonly (typeof BattleCharacterResourceSnapshotSchema.Encoded)[];
  readonly heroicInspiration: typeof HeroicInspirationSchema.Encoded;
  readonly druidWildShapeAvailableForms: readonly {
    readonly statBlockId: typeof StatBlockId.Encoded;
    readonly execution: typeof StatBlockExecutionSnapshotSchema.Encoded;
  }[];
  readonly spellcasting: {
    readonly spellSlots: readonly {
      readonly slotPool: typeof SpellSlotPool.Encoded;
      readonly spellLevel: typeof SpellSlotLevel.Encoded;
      readonly count: typeof ResourceCount.Encoded;
      readonly expended: typeof ResourceCount.Encoded;
    }[];
  } | null;
};

type EncodedStatBlockBattleCreatureOriginSnapshot = {
  readonly kind: "statBlock";
  readonly statBlockId: typeof StatBlockId.Encoded;
  readonly execution: typeof StatBlockExecutionSnapshotSchema.Encoded;
};

type EncodedBattleCreatureOriginSnapshot =
  | EncodedCharacterBattleCreatureOriginSnapshot
  | EncodedStatBlockBattleCreatureOriginSnapshot;

type EncodedCharacterBattleCreatureSnapshot<T> = Omit<
  SnapshotEncoded<T>,
  "origin" | "trueFormOrigin"
> & {
  readonly trueFormOrigin?: EncodedBattleCreatureOriginSnapshot;
  readonly origin: EncodedCharacterBattleCreatureOriginSnapshot;
};

type EncodedStatBlockBattleCreatureSnapshot<T> = Omit<
  SnapshotEncoded<T>,
  "origin" | "trueFormOrigin"
> & {
  readonly trueFormOrigin?: EncodedBattleCreatureOriginSnapshot;
  readonly origin: EncodedStatBlockBattleCreatureOriginSnapshot;
};

type EncodedBattleCreatureSnapshotWire =
  | (EncodedCharacterBattleCreatureSnapshot<
      Extract<
        BattleCreatureSnapshot,
        { readonly origin: { readonly kind: "character" } }
      >
    > & { readonly displayName?: never })
  | (EncodedStatBlockBattleCreatureSnapshot<
      Extract<
        BattleCreatureSnapshot,
        { readonly origin: { readonly kind: "statBlock" } }
      >
    > & { readonly displayName?: never });

type EncodedBattlePresentedCreatureSnapshot =
  | EncodedCharacterBattleCreatureSnapshot<
      Extract<
        BattlePresentedCreatureSnapshot,
        { readonly origin: { readonly kind: "character" } }
      >
    >
  | EncodedStatBlockBattleCreatureSnapshot<
      Extract<
        BattlePresentedCreatureSnapshot,
        { readonly origin: { readonly kind: "statBlock" } }
      >
    >;

type EncodedBattleSnapshotExcludedFields = {
  readonly executionScopeCursors?: never;
  readonly retiredExecutionScopeAllocations?: never;
  readonly acts?: never;
  readonly pendingInterrupt?: never;
};

type EncodedBattlePresentedSnapshot = Omit<
  SnapshotEncoded<BattlePresentedSnapshot>,
  "combatants" | "turn"
> &
  EncodedBattleSnapshotExcludedFields & {
    readonly combatants: readonly EncodedBattlePresentedCreatureSnapshot[];
    readonly turn: EncodedBattleTurnSnapshot;
  };

type EncodedBattleSnapshot = Omit<
  SnapshotEncoded<BattleSnapshot>,
  "combatants" | "turn"
> &
  EncodedBattleSnapshotExcludedFields & {
    readonly combatants: readonly EncodedBattleCreatureSnapshotWire[];
    readonly turn: EncodedBattleTurnSnapshot;
  };

const BattlePresentedSnapshotInferredShapeSchema = Schema.Struct({
  ...BattleSnapshotCommonFields,
  ...BattleSnapshotExcludedFields,
  combatants: Schema.Array(BattlePresentedCreatureSnapshotSchema),
});

const BattlePresentedSnapshotShapeSchema = portableCodec<
  BattlePresentedSnapshot,
  EncodedBattlePresentedSnapshot
>()(BattlePresentedSnapshotInferredShapeSchema);

export const BattlePresentedSnapshotSchema: Schema.Codec<
  BattlePresentedSnapshot,
  Schema.Codec.Encoded<typeof BattlePresentedSnapshotShapeSchema>,
  never,
  never
> = BattlePresentedSnapshotShapeSchema.pipe(
  Schema.check(
    Schema.makeFilter<
      Schema.Schema.Type<typeof BattlePresentedSnapshotShapeSchema>
    >(
      (snapshot) =>
        Schema.is(BattleSnapshotInvariantShapeSchema)(snapshot) &&
        battleSnapshotInvariantsHold(snapshot),
      battleSnapshotInvariantAnnotations,
    ),
  ),
  Schema.annotate({ identifier: "BattlePresentedSnapshot" }),
);

const BattleSnapshotInferredShapeSchema = Schema.Struct({
  ...BattleSnapshotCommonFields,
  ...BattleSnapshotExcludedFields,
  combatants: Schema.Array(BattleCreatureSnapshotSchema),
});

const BattleSnapshotShapeSchema = portableCodec<
  BattleSnapshot,
  EncodedBattleSnapshot
>()(BattleSnapshotInferredShapeSchema);

export const BattleSnapshotSchema: Schema.Codec<
  BattleSnapshot,
  Schema.Codec.Encoded<typeof BattleSnapshotShapeSchema>,
  never,
  never
> = BattleSnapshotShapeSchema.pipe(
  Schema.check(
    Schema.makeFilter<Schema.Schema.Type<typeof BattleSnapshotShapeSchema>>(
      (snapshot) =>
        Schema.is(BattleSnapshotInvariantShapeSchema)(snapshot) &&
        battleSnapshotInvariantsHold(snapshot),
      battleSnapshotInvariantAnnotations,
    ),
  ),
  Schema.annotate({ identifier: "BattleSnapshot" }),
);

type BattleActDiscoveryCandidateCodec = Schema.Struct<{
  readonly subject: typeof BattleSubjectSchema;
  readonly initialHoles: Schema.$Array<typeof BattleHoleSchema>;
}>;
export const BattleActDiscoveryCandidateSchema: BattleActDiscoveryCandidateCodec =
  Schema.Struct({
    subject: BattleSubjectSchema,
    initialHoles: Schema.Array(BattleHoleSchema),
  });

function battleActExecutionCandidateInvariantHolds(
  act: EncodedBattleActDiscoveryCandidate,
): boolean {
  const subject = act.subject;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "controlledVerticalSuspensionAltitudeControl"
  ) {
    return true;
  }
  const altitudeHole = act.initialHoles[0];
  return (
    act.initialHoles.length === 1 &&
    altitudeHole?.kind === "controlledVerticalSuspensionAltitudeChange" &&
    altitudeHole.effectRef === subject.effectRef &&
    altitudeHole.actorId === subject.actorId &&
    altitudeHole.targetId === subject.targetId
  );
}

const BattleInterruptDecisionHoleSchema = Schema.Struct({
  holeInstanceKey: BattleHoleInstanceKeySchema,
  holeId: BattleHoleIdSchema,
  kind: Schema.Literal("interruptDecision"),
  label: Schema.String,
  trigger: Schema.Literals(BATTLE_INTERRUPT_TRIGGERS),
  eligibleResponders: Schema.Array(CombatantId),
  reactionCommands: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        responderId: CombatantId,
        controllerId: CombatantId,
        sourceProcedureRef: BattleProcedureExecutionRef,
      }),
    ),
  ),
});

type BattleInterruptDecisionFrontierCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"interruptDecision">;
  readonly trigger: Schema.Literals<typeof BATTLE_INTERRUPT_TRIGGERS>;
  readonly decisionHole: typeof BattleInterruptDecisionHoleSchema;
  readonly choices: Schema.NonEmptyArray<
    typeof BattleInterruptProcedureChoiceSchema
  >;
  readonly stackDepth: typeof BattleReplayStackDepth;
}>;
export const BattleInterruptDecisionFrontierSchema: BattleInterruptDecisionFrontierCodec =
  Schema.Struct({
    kind: Schema.Literal("interruptDecision"),
    trigger: Schema.Literals(BATTLE_INTERRUPT_TRIGGERS),
    decisionHole: BattleInterruptDecisionHoleSchema,
    choices: Schema.NonEmptyArray(BattleInterruptProcedureChoiceSchema),
    stackDepth: BattleReplayStackDepth,
  });

const BattleCheckpointFrontierContinuationSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("ordinaryReplay") }),
  Schema.Struct({ kind: Schema.Literal("runtimeOwnedInterrupt") }),
]);
type BattleCheckpointFrontierHolesCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"holes">;
  readonly replaySubject: typeof BattleSubjectSchema;
  readonly holes: Schema.NonEmptyArray<typeof BattleOrdinaryHoleSchema>;
  readonly pendingProcedure: typeof BattlePendingProcedureSchema;
  readonly continuation: typeof BattleCheckpointFrontierContinuationSchema;
}>;
export const BattleCheckpointFrontierHolesSchema: BattleCheckpointFrontierHolesCodec =
  Schema.Struct({
    kind: Schema.Literal("holes"),
    replaySubject: BattleSubjectSchema,
    holes: Schema.NonEmptyArray(BattleOrdinaryHoleSchema),
    pendingProcedure: BattlePendingProcedureSchema,
    continuation: BattleCheckpointFrontierContinuationSchema,
  });

const BattleCheckpointFrontierActsSchema = Schema.Struct({
  kind: Schema.Literal("acts"),
  acts: Schema.Array(BattleActDiscoveryCandidateSchema),
});

type BattleCheckpointFrontierShapeSchema = Schema.Union<
  [
    typeof BattleCheckpointFrontierActsSchema,
    typeof BattleCheckpointFrontierHolesSchema,
    typeof BattleInterruptDecisionFrontierSchema,
  ]
>;

type BattleCheckpointFrontierEnvelopeShapeSchema = Schema.Struct<{
  checkpoint: typeof BattleSnapshotSchema;
  frontier: BattleCheckpointFrontierShapeSchema;
}>;

type BattleCheckpointFrontierEnvelopeInvariantInput =
  Schema.Schema.Type<BattleCheckpointFrontierEnvelopeShapeSchema>;

function serializedInterruptChoiceSubject(
  choice: EncodedBattleInterruptProcedureChoice,
): EncodedRuntimeCommandBattleSubject | undefined {
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: ({ subject }) =>
        subject.tag === "runtimeCommand" ? subject : undefined,
      reactionModifier: () => undefined,
    }),
  );
}

function serializedInterruptChoiceTargetIsLive(
  subject: EncodedRuntimeCommandBattleSubject | undefined,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  if (subject === undefined) return true;
  return serializedRuntimeCommandTargetIsLive(subject, combatants);
}

function serializedRuntimeCommandTargetIsLive(
  command: EncodedRuntimeCommandBattleSubject,
  combatants: readonly EncodedBattleCreatureSnapshot[],
): boolean {
  const targetIsLive = (targetId: CombatantId): boolean =>
    combatants.some((combatant) => combatant.combatantId === targetId);
  return Match.value(serializedRuntimeCommandReferencePolicy(command)).pipe(
    Match.discriminatorsExhaustive("kind")({
      combatantOwned: () => true,
      opportunityAttackProcedureOwned: ({ targetId }) => targetIsLive(targetId),
      readiedAttackOwned: ({ targetId }) => targetIsLive(targetId),
      readiedSpellOwned: () => true,
      retaliationAttackProcedureOwned: ({ targetId }) => targetIsLive(targetId),
      spellInvocationOwned: () => true,
    }),
  );
}

function serializedInterruptChoiceMatchesTrigger(
  choice: EncodedBattleInterruptProcedureChoice,
  trigger: (typeof BATTLE_INTERRUPT_TRIGGERS)[number],
  readiedSpells: readonly EncodedBattleReadiedSpellSnapshot[],
): boolean {
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: ({ subject }) =>
        Match.value(subject).pipe(
          Match.discriminatorsExhaustive("command")({
            releaseReadiedSpell: (release) =>
              readiedSpells.some(
                (readied) =>
                  readied.casterId === release.readiedSpellCasterId &&
                  readied.procedureRef === release.procedureRef &&
                  readied.trigger === trigger,
              ),
            releaseReadiedMovement: () => trigger === "reportedReadyTrigger",
            releaseReadiedAction: () => trigger === "reportedReadyTrigger",
            releaseReadiedAttack: () => trigger === "reportedReadyTrigger",
            castTriggeredReactionSpell: () =>
              trigger === "attackHit" ||
              trigger === "spellCast" ||
              trigger === "afterDamage" ||
              trigger === "creatureFalls",
            opportunityAttack: () => trigger === "opportunityAttack",
            retaliationAttack: () => trigger === "afterDamage",
            retaliationDamage: () => trigger === "afterDamage",
          }),
        ),
      reactionModifier: ({ modifier }) =>
        Match.value(modifier.kind).pipe(
          Match.when(
            "abilityCheckReduction",
            () => trigger === "abilityCheckSucceeded",
          ),
          Match.when("attackDamageReduction", () => trigger === "attackHit"),
          Match.when("attackRollReduction", () => trigger === "attackHit"),
          Match.when("damageRollReduction", () => trigger === "attackDamage"),
          Match.when("fallDamageReduction", () => trigger === "creatureFalls"),
          Match.exhaustive,
        ),
    }),
  );
}

function serializedInterruptChoiceExpectedProcedureRefs(
  choice: EncodedBattleInterruptProcedureChoice,
): ReadonlySet<BattleProcedureExecutionRef> {
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: ({ subject }) =>
        new Set(battleSubjectProcedureRefs(subject)),
      reactionModifier: ({ modifier }) => new Set([modifier.procedureRef]),
    }),
  );
}

function serializedInterruptChoiceInvariantsHold(input: {
  readonly choice: EncodedBattleInterruptProcedureChoice;
  readonly trigger: (typeof BATTLE_INTERRUPT_TRIGGERS)[number];
  readonly combatants: readonly EncodedBattleCreatureSnapshot[];
  readonly readiedSpells: readonly EncodedBattleReadiedSpellSnapshot[];
  readonly readiedResponses: readonly EncodedBattleReadiedResponseSnapshot[];
  readonly subjectIsBound: (subject: EncodedBattleSubject) => boolean;
  readonly holesAreBound: (
    holes: readonly EncodedBattleHole[],
    expectedProcedureRefs: ReadonlySet<BattleProcedureExecutionRef>,
  ) => boolean;
  readonly subjectHolesMatchSelectedOccurrence: (
    subject: EncodedBattleSubject,
    holes: readonly EncodedBattleHole[],
  ) => boolean;
}): boolean {
  const { choice, combatants, readiedSpells, readiedResponses, trigger } =
    input;
  const subject = serializedInterruptChoiceSubject(choice);
  const subjectIsBound = subject === undefined || input.subjectIsBound(subject);
  return (
    serializedInterruptChoiceMatchesTrigger(choice, trigger, readiedSpells) &&
    serializedInterruptChoiceTargetIsLive(subject, combatants) &&
    subjectIsBound &&
    serializedInterruptChoiceOwnsBoundProcedure({
      choice,
      combatants,
      readiedSpells,
      readiedResponses,
    }) &&
    (subject === undefined ||
      input.subjectHolesMatchSelectedOccurrence(
        subject,
        choice.initialHoles,
      )) &&
    input.holesAreBound(
      choice.initialHoles,
      serializedInterruptChoiceExpectedProcedureRefs(choice),
    )
  );
}

function battleCheckpointFrontierInvariantsHold(
  envelope: BattleCheckpointFrontierEnvelopeInvariantInput,
): boolean {
  const { checkpoint, frontier } = envelope;
  const boundExecutionRefs = new Set([
    ...checkpoint.combatants.flatMap(
      serializedCombatantAuthoritativeExecutionReferences,
    ),
    ...checkpoint.storedLightEmitters.map((emitter) => emitter.effectRef),
  ]);
  const readiedSpells = checkpoint.readiedResponses.spells;
  const readiedResponses = checkpoint.readiedResponses.actionsOrMovements;
  const subjectIsBound = (subject: EncodedBattleSubject): boolean =>
    serializedBattleSubjectOwnsBoundExecutionReferences(
      subject,
      checkpoint.combatants,
    ) &&
    serializedBattleSubjectOwnsBoundProcedure(
      subject,
      checkpoint.combatants,
      readiedSpells,
      readiedResponses,
    );
  const holesAreBound = (
    holes: readonly EncodedBattleHole[],
    expectedProcedureRefs: ReadonlySet<BattleProcedureExecutionRef>,
  ): boolean =>
    serializedBattleHolesOwnBoundExecutionReferences({
      holes,
      combatants: checkpoint.combatants,
      storedLightEmitters: checkpoint.storedLightEmitters,
      boundExecutionRefs,
      expectedProcedureRefs,
    });

  return Match.value(frontier).pipe(
    Match.discriminatorsExhaustive("kind")({
      acts: (value) =>
        value.acts.every(
          (act) =>
            subjectIsBound(act.subject) &&
            battleActExecutionCandidateInvariantHolds(act) &&
            serializedSubjectHolesMatchSelectedOccurrence(
              act.subject,
              act.initialHoles,
            ) &&
            holesAreBound(
              act.initialHoles,
              new Set(battleSubjectProcedureRefs(act.subject)),
            ),
        ),
      holes: (value) =>
        subjectIsBound(value.replaySubject) &&
        serializedPendingProcedureMatchesCheckpoint({
          pendingProcedure: value.pendingProcedure,
          checkpoint,
        }) &&
        serializedSubjectHolesMatchSelectedOccurrence(
          value.replaySubject,
          value.holes,
          value.pendingProcedure,
        ) &&
        holesAreBound(
          value.holes,
          new Set(battleSubjectProcedureRefs(value.replaySubject)),
        ),
      interruptDecision: (value) =>
        value.trigger === value.decisionHole.trigger &&
        value.choices.every((choice) =>
          serializedInterruptChoiceInvariantsHold({
            choice,
            trigger: value.trigger,
            combatants: checkpoint.combatants,
            readiedSpells,
            readiedResponses,
            subjectIsBound,
            holesAreBound,
            subjectHolesMatchSelectedOccurrence:
              serializedSubjectHolesMatchSelectedOccurrence,
          }),
        ),
    }),
  );
}

export const BattleCheckpointFrontierEnvelopeSchema: Schema.Codec<
  Schema.Schema.Type<BattleCheckpointFrontierEnvelopeShapeSchema>,
  Schema.Codec.Encoded<BattleCheckpointFrontierEnvelopeShapeSchema>,
  never,
  never
> = Schema.Struct({
  checkpoint: BattleSnapshotSchema,
  frontier: Schema.Union([
    BattleCheckpointFrontierActsSchema,
    BattleCheckpointFrontierHolesSchema,
    BattleInterruptDecisionFrontierSchema,
  ]),
}).pipe(
  Schema.check(
    Schema.makeFilter(battleCheckpointFrontierInvariantsHold, {
      message:
        "Battle checkpoint frontier references must be bound to the checkpoint and its subjects.",
    }),
  ),
  Schema.annotate({ identifier: "BattleCheckpointFrontierEnvelope" }),
);
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE
