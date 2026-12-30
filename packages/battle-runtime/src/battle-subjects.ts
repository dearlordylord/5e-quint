import { OwnedItemInstanceIdSchema } from "@dnd/shared/types";
import { optionalProperty } from "./optional-property.ts";
import { ItemChargeActivationIdSchema } from "@dnd/surface/surface/schema";
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-ATTACK-PROCEDURE-001 RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.retaliation-reaction-attack
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form spell.invocation-flaming-sphere-hazard-ram spell.invocation-self-transformation-mode spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-web-restraint-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spike-growth-movement-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-insect-plague-area-hazard spell.invocation-cloudkill-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-governor-quickened
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-type-substitution
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dragons-breath-granted-action
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE BATTLE.SPELL.SPELL_CREATED_HELD_OBJECT_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DRAGONS_BREATH_GRANTED_ACTION
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_QUICKENED_CAST_GOVERNOR BATTLE.SPELL.SPIKE_GROWTH_MOVEMENT_HAZARD BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_TRANSMUTED_DAMAGE_TYPE_SUBSTITUTION
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE

import { Match, Schema } from "effect";
import { semanticRefinement } from "@dnd/shared/semantic-refinement";
import { STANDARD_ACTION_KINDS } from "@dnd/shared/game-facts";
import { WeaponGripSchema, type HandUse } from "@dnd/shared/types";
import {
  COVER_TYPES,
  RULED_COVER_TYPES,
  MovementFeet,
  ResourceCount,
  SpellSlotLevel,
  SpellSlotPool,
  spellSlotLevel,
} from "@dnd/shared/types";
import { AbilitySchema, DamageTypeSchema } from "@dnd/surface/surface/schema";
import type { DamageType } from "@dnd/surface/surface/types";
import { BattleRoundSchema } from "./active-effect/round-codec.ts";
import { BATTLE_READIED_SPELL_TRIGGERS } from "./battle-interrupt-triggers.ts";
import {
  BattleAreaId,
  BattleEffectExecutionRef,
  BattleAttackProcedureExecutionRef,
  BattleLineDirectionId,
  BattleObjectId,
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
  BattleSpellAccessExecutionRef,
  CombatantId,
  BattleStatBlockProcedureExecutionRef,
  BattleStatBlockExecutionScopeRef,
  StatBlockSpellInvocationRefSchema,
  type StatBlockSpellInvocationRef,
  battleProcedureExecutionRefBelongsToCombatant,
  SpellId,
  spellId as makeSpellId,
  spellEffectProcedureSource,
} from "./identity.ts";
import {
  SELF_TRANSFORMATION_NATURAL_WEAPONS_MODE_KIND,
  SELF_TRANSFORMATION_NON_NATURAL_WEAPON_MODE_KINDS,
} from "./battle-reducer/domain-constants.ts";
import { type CharacterBattleMetamagicEffectKind } from "./character-battle-resource-execution.ts";
import {
  ClassNameSchema,
  SORCERER_METAMAGIC_EFFECT_KINDS as CHARACTER_BATTLE_METAMAGIC_EFFECT_KINDS,
} from "@dnd/surface/surface/schema";
import {
  TRANSMUTED_METAMAGIC_EFFECT_KIND,
  TRANSMUTED_SPELL_DAMAGE_TYPES,
} from "./battle-reducer/metamagic-transmuted-facts.ts";
import {
  attackExecutionSelectionKey,
  BATTLE_TRAIT_LIGHTS,
  STAT_BLOCK_CHOSEN_ATTACK_TYPES,
  WEAPON_ATTACK_DELIVERIES,
} from "./battle-action-options.ts";
import { WeaponMagicBonusSchema } from "./character-weapon-execution-schema.ts";
import {
  StatBlockAttackDamageSelection,
  statBlockAttackDamageSelectionKey,
} from "./stat-block-attack-damage-selection.ts";

const NonEmptyTrimmedStringSchema = Schema.Trimmed.pipe(
  Schema.check(Schema.isNonEmpty()),
);

export const BATTLE_SUBJECT_ACTIONS = [
  "attack",
  "dash",
  "disengage",
  "dodge",
  "helpAttack",
  "helpAbilityCheck",
  "hide",
  "multiattack",
  "ready",
  "search",
  "grapple",
  "shove",
  "escapeGrapple",
  "escapeSpellRestraint",
  "shakeAwakeFromStagedCondition",
  "shakeAwakeFromAreaControl",
  "stanchWound",
  "studyPhantasm",
  "studyIllusoryImage",
  "detachCreature",
  "extinguishFire",
  "endMistCloudForm",
  "rollEnclosingBarrier",
] as const;
export type BattleSubjectAction = (typeof BATTLE_SUBJECT_ACTIONS)[number];

/**
 * The skills of the check a Grappled creature makes to escape: "a Strength
 * (Athletics) or Dexterity (Acrobatics) check against the grapple's escape DC"
 * (SRD 5.2.1 Grappling, "Ending a Grapple"). The escaper chooses one.
 */
export const ESCAPE_GRAPPLE_SKILLS = ["athletics", "acrobatics"] as const;
export type EscapeGrappleSkill = (typeof ESCAPE_GRAPPLE_SKILLS)[number];

/** How each escape skill is named in labels. */
export const ESCAPE_GRAPPLE_SKILL_NAMES = {
  athletics: "Athletics",
  acrobatics: "Acrobatics",
} as const satisfies Record<EscapeGrappleSkill, string>;

export const BATTLE_SUBJECT_BONUS_ACTIONS = [
  "offHandAttack",
  "martialArtsUnarmedStrike",
  "statBlockActionOption",
] as const;
export type BattleSubjectBonusAction =
  (typeof BATTLE_SUBJECT_BONUS_ACTIONS)[number];

/**
 * The hand slots of a character's loadout a weapon goes in: the main hand,
 * held with the loadout's grip, or the off hand.
 */
export const LOADOUT_WEAPON_SLOTS = [
  "mainWeapon",
  "offWeapon",
] as const satisfies readonly HandUse[];
export type LoadoutWeaponSlot = (typeof LOADOUT_WEAPON_SLOTS)[number];
/**
 * The one weapon an Attack action attack equips or unequips: equip draws a
 * carried weapon the character owns, or picks a fallen one up, into a hand
 * slot; stow sheathes or stows a held one, and drop lets a held one fall.
 */
export const AttackWeaponChangeSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("equip"),
    objectId: BattleObjectId,
    slot: Schema.Literals(LOADOUT_WEAPON_SLOTS),
  }),
  Schema.Struct({ kind: Schema.Literal("stow"), objectId: BattleObjectId }),
  Schema.Struct({ kind: Schema.Literal("drop"), objectId: BattleObjectId }),
]);
export type AttackWeaponChange = typeof AttackWeaponChangeSchema.Type;

/**
 * When a readied Attack's one weapon change happens: right before the attack
 * or right after it ("Attack [Action]": "You do so either before or after the
 * attack").
 */
export const READIED_ATTACK_WEAPON_CHANGE_TIMINGS = [
  "beforeAttack",
  "afterAttack",
] as const;

/**
 * The one weapon change a readied Attack carries when its reactor releases
 * it, and whether it comes before or after the attack.
 */
export const ReadiedAttackWeaponChangeSchema = Schema.Struct({
  timing: Schema.Literals(READIED_ATTACK_WEAPON_CHANGE_TIMINGS),
  change: AttackWeaponChangeSchema,
});
export type ReadiedAttackWeaponChange =
  typeof ReadiedAttackWeaponChangeSchema.Type;

/** Whether two weapon changes equip or unequip the same weapon the same way. */
function attackWeaponChangesEqual(
  left: AttackWeaponChange,
  right: AttackWeaponChange,
): boolean {
  return (
    left.kind === right.kind &&
    left.objectId === right.objectId &&
    (left.kind !== "equip" ||
      (right.kind === "equip" && left.slot === right.slot))
  );
}

/** Whether two readied Attack releases carry the same weapon change, if any. */
export function readiedAttackWeaponChangesEqual(
  left: ReadiedAttackWeaponChange | undefined,
  right: ReadiedAttackWeaponChange | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return (
    left.timing === right.timing &&
    attackWeaponChangesEqual(left.change, right.change)
  );
}

export const BATTLE_RUNTIME_COMMANDS = [
  "startTurn",
  "endTurn",
  "endConcentration",
  "endOngoingFeature",
  "endMistCloudFormWithBonusAction",
  "startSpellCasting",
  "continueSpellCasting",
  "move",
  "standFromProne",
  "detachFromCreature",
  "dropProne",
  "mountCreature",
  "dismount",
  "moveMount",
  "directMount",
  "standMountFromProne",
  "saveToStayMounted",
  "takeStatBlockBonusAction",
  "shareRegainedHitPoints",
  "escapeGrappleWithMovement",
  "interactWithObject",
  "pickUpHeldWeapon",
  "pickUpWeaponToCarry",
  "changeWeaponAfterAttack",
  "consumeHeldPotion",
  "activateHeldItemCharge",
  "throwWornItemCharges",
  "throwWeaponAsBolt",
  "rollHeldItemDestruction",
  "changeWeaponGrip",
  "exchangeSpellSlotForFeatureUse",
  "releaseReadiedSpell",
  "releaseReadiedMovement",
  "reportReadyTrigger",
  "reportEmanationAuraMembers",
  "reportLightExposure",
  "reportCreatureTypeWardedAreaOccupants",
  "creatureTypeWardedAreaCrossingSave",
  "reportSoundlessAreaOccupants",
  "reportIllusoryImageDiscerners",
  "releaseReadiedAction",
  "releaseReadiedAttack",
  "castTriggeredReactionSpell",
  "releaseGrapple",
  "opportunityAttack",
  "retaliationAttack",
  "retaliationDamage",
  "persistentAreaSaveConditionSave",
  "persistentAreaSaveConditionEscapeSave",
  "persistentAreaSaveCompositeSave",
  "persistentAreaSaveDamageSave",
  "endPersistentAreaSaveDamageForEnvironment",
  "endPersistentAreaSaveConditionEscapeForDeparture",
  "endPersistentAreaSaveConditionEscapeForAreaRemoval",
  "directionalPersistentAreaSave",
  "directionalPersistentAreaDirectionChange",
  "movableZoneSave",
  "persistentAreaSaveDamageExit",
  "movableZoneReposition",
  "movableZoneRam",
  "releaseSpellCreatedHeldObject",
  "protectionRelevantEffectSave",
  "creatureTypeProtectionConditionAttempt",
  "creatureTypeProtectionPossessionAttempt",
  "endPersistentAreaTraitForEnvironment",
  "endBurningForEnvironment",
  "dealPhantasmDamage",
  "orderSummonedCreatures",
  "moveIllusoryImage",
  "endAttachment",
  "linkedDefenseResistanceDamageShareSeparation",
  "completeSuggestedActivity",
  "fixedCostMovementReplacement",
  "grantedAreaSaveDamageAction",
  "replaceSelfTransformationMode",
  "executeCompelledGrovel",
  "executeCompelledDrop",
  "executeCompelledApproach",
  "executeCompelledFlee",
  "designateDirectedMove",
  "executeDirectedMove",
  "controlledVerticalSuspensionAltitudeControl",
  "resolveGrantedFlightEnd",
  "resolveFallDamageLanding",
  "resolveMeleeHitRetaliatoryDamage",
  "creatureFalls",
] as const;
export type BattleRuntimeCommand = (typeof BATTLE_RUNTIME_COMMANDS)[number];
export {
  BATTLE_MOVEMENT_SPEED_KINDS,
  BATTLE_SPECIAL_SPEED_KINDS,
  type BattleMovementSpeedKind,
  type BattleSpecialSpeedKind,
} from "./active-effect/execution-vocabulary.ts";
import {
  BATTLE_MOVEMENT_SPEED_KINDS,
  type BattleMovementSpeedKind,
} from "./active-effect/execution-vocabulary.ts";
/** The "only three action options" of a controlled mount (SRD 5.2.1). */
export const MOUNT_ACTIONS = ["dash", "disengage", "dodge"] as const;
export type BattleMountAction = (typeof MOUNT_ACTIONS)[number];
export const MONK_FOCUS_PATIENT_DEFENSE_MODES = [
  "freeDisengage",
  "focusDisengageDodge",
] as const;
export type MonkFocusPatientDefenseMode =
  (typeof MONK_FOCUS_PATIENT_DEFENSE_MODES)[number];
export const MONK_FOCUS_STEP_OF_THE_WIND_MODES = [
  "freeDash",
  "focusDisengageDash",
] as const;
export type MonkFocusStepOfTheWindMode =
  (typeof MONK_FOCUS_STEP_OF_THE_WIND_MODES)[number];

export const BattleSubjectTextSchema = NonEmptyTrimmedStringSchema;
const RejectRedundantSpellProcedureSourceFields = {
  sourceProcedureRef: Schema.optionalKey(Schema.Never),
} as const;
const RejectRedundantSpellSourceFields = {
  ...RejectRedundantSpellProcedureSourceFields,
  sourceCombatantId: Schema.optionalKey(Schema.Never),
} as const;

export const BattlePersistentAreaSaveCompositeTriggerSchema = Schema.Union([
  Schema.Struct({
    ...RejectRedundantSpellSourceFields,
    kind: Schema.Literal("firstEntryOnTurn"),
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    ...RejectRedundantSpellSourceFields,
    kind: Schema.Literal("turnStartInArea"),
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
]);
export type BattlePersistentAreaSaveCompositeTrigger =
  typeof BattlePersistentAreaSaveCompositeTriggerSchema.Type;

export const BattleStationaryPersistentAreaSaveDamageTriggerSchema =
  Schema.Union([
    Schema.Struct({
      ...RejectRedundantSpellSourceFields,
      kind: Schema.Literal("appearsInArea"),
      areaId: BattleAreaId,
      effectRef: BattleEffectExecutionRef,
    }),
    Schema.Struct({
      ...RejectRedundantSpellSourceFields,
      kind: Schema.Literal("firstEntryOnTurn"),
      areaId: BattleAreaId,
      effectRef: BattleEffectExecutionRef,
    }),
    Schema.Struct({
      ...RejectRedundantSpellSourceFields,
      kind: Schema.Literal("turnEndInArea"),
      areaId: BattleAreaId,
      effectRef: BattleEffectExecutionRef,
    }),
  ]);
export type BattleStationaryPersistentAreaSaveDamageTrigger =
  typeof BattleStationaryPersistentAreaSaveDamageTriggerSchema.Type;

/**
 * What the table says about the way to a target, beyond its range and cover:
 * the sight line, the light at the target (before the observer's Darkvision),
 * and anything else there that stops sight.
 */
export const ObserverSightLineFactsSchema = Schema.Struct({
  hasSightLine: Schema.Boolean,
  illumination: Schema.Literals(["brightLight", "dimLight", "darkness"]),
  obscuredBy: Schema.optionalKey(
    Schema.Literals(["magicalDarkness", "heavyObscurement"]),
  ),
});

/**
 * The table's spatial facts between an observer and a target that sight turns
 * on: range, cover and the sight line's facts.
 */
export const ObserverSightSpatialFactsSchema = Schema.Struct({
  distanceFeet: MovementFeet,
  cover: Schema.Literals(COVER_TYPES),
  ...ObserverSightLineFactsSchema.fields,
  sharedSurfaceContact: Schema.optionalKey(Schema.Boolean),
});

/**
 * Whether the saver is also in the area of each other casting of the same
 * spell when this trigger happens, one entry per casting the battle has
 * (RAW: spells.md, "Combining Spell Effects"). The runtime owns no positions,
 * so the table says which areas hold the creature at that moment. When a turn
 * ends, a wall's area holds a creature within reach of its burning side too.
 */
const AreaMembershipFields = {
  effectRef: BattleEffectExecutionRef,
  holdsSaver: Schema.Boolean,
} as const;

// A translating fog never requires its caster to see the saver.
export const TranslatingAreaMembershipSchema = Schema.Array(
  Schema.Struct(AreaMembershipFields),
);
export type TranslatingAreaMembership =
  typeof TranslatingAreaMembershipSchema.Type;

// For sight-dependent Emanations each entry describes its own caster's
// view of the saver. Membership alone says nothing about that view.
export const SameSpellAreaMembershipSchema = Schema.Array(
  Schema.Struct({
    ...AreaMembershipFields,
    casterSightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
  }),
);
export type SameSpellAreaMembership = typeof SameSpellAreaMembershipSchema.Type;

export const BattleTranslatingPersistentAreaSaveDamageTriggerSchema =
  Schema.Union([
    Schema.Struct({
      ...RejectRedundantSpellSourceFields,
      kind: Schema.Literal("appearsInArea"),
      areaId: BattleAreaId,
      effectRef: BattleEffectExecutionRef,
    }),
    Schema.Struct({
      ...RejectRedundantSpellSourceFields,
      kind: Schema.Literal("areaMovesIntoSpace"),
      areaId: BattleAreaId,
      effectRef: BattleEffectExecutionRef,
    }),
    Schema.Struct({
      ...RejectRedundantSpellSourceFields,
      kind: Schema.Literal("firstEntryOnTurn"),
      areaId: BattleAreaId,
      effectRef: BattleEffectExecutionRef,
    }),
    Schema.Struct({
      ...RejectRedundantSpellSourceFields,
      kind: Schema.Literal("turnEndInArea"),
      areaId: BattleAreaId,
      effectRef: BattleEffectExecutionRef,
    }),
  ]);
export type BattleTranslatingPersistentAreaSaveDamageTrigger =
  typeof BattleTranslatingPersistentAreaSaveDamageTriggerSchema.Type;

/**
 * A trigger that only an enemy of the area's caster gives (Guardian of Faith).
 * The runtime holds no allegiance facts, so naming the trigger is the table's
 * word that the saver is an enemy.
 */
export const BattleEnemyPersistentAreaSaveDamageTriggerSchema = Schema.Union([
  Schema.Struct({
    ...RejectRedundantSpellSourceFields,
    kind: Schema.Literal("enemyFirstEntryOnTurn"),
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    ...RejectRedundantSpellSourceFields,
    kind: Schema.Literal("enemyTurnStartInArea"),
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
]);
export type BattleEnemyPersistentAreaSaveDamageTrigger =
  typeof BattleEnemyPersistentAreaSaveDamageTriggerSchema.Type;

export const CANTRIP_SPELL_PROCEDURES = [
  "heldLight",
  "objectLight",
  "heldLightHurl",
  "movableLightManifestation",
  "damageReduction",
  "makeStable",
  "spellAttackSequence",
  "spellHostedWeaponAttack",
  "weaponAttackOverride",
  "spellAttackDamage",
  "saveGatedDamage",
  "rollModifier",
  "temporaryAbilityCheckRollMode",
] as const;
export type CantripSpellProcedure = (typeof CANTRIP_SPELL_PROCEDURES)[number];

export const SPELL_DAMAGE_PROCEDURES = [
  "spellAttackDamage",
  "saveGatedDamage",
] as const;
export type SpellDamageProcedure = (typeof SPELL_DAMAGE_PROCEDURES)[number];

export const SPELL_SLOT_PROCEDURES = [
  ...SPELL_DAMAGE_PROCEDURES,
  "attackBurstSaveDamage",
  "chainedSpellAttackDamage",
  "spellAttackSequence",
  "saveGatedCondition",
  "saveGatedConditionImmunity",
  "saveGatedAttackRollAdvantage",
  "stagedSaveCondition",
  "saveGatedConditionWithRepeat",
  "saveGatedAreaControl",
  "saveGatedTurnConstraintBundle",
  "saveGatedRolledTurnBehavior",
  "persistentAreaSaveCondition",
  "persistentAreaSaveConditionEscape",
  "directionalPersistentArea",
  "persistentAreaTrait",
  "magicalDarknessPointOrigin",
  "creatureTypeWardedArea",
  "sunlightEmission",
  "soundlessArea",
  "movementCostArea",
  "illusoryImage",
  "magicSuppressionEmanation",
  "persistentAreaSaveDamage",
  "spatialMeleeSpellAttackProxy",
  "areaMovementDistanceDamage",
  "persistentAreaSaveComposite",
  "objectContactDamage",
  "spellCreatedHeldObject",
  "compelledNextTurnBehavior",
  "saveGatedCurse",
  "saveGatedPhantasm",
  "saveGatedShapeShift",
  "repeatedDamageAllocation",
  "directHitPointRestoration",
  "rollModifier",
  "creatureSizeIncrease",
  "creatureSizeDecrease",
  "controlledVerticalSuspension",
  "enclosingBarrier",
  "linkedDefenseResistanceDamageShare",
  "scalarBuff",
  "selfTransformationMode",
  "conditionImmunityAndTurnStartTemporaryHitPoints",
  "creatureTypeProtection",
  "perceptionGatedAttackRollDefense",
  "seeInvisibleObserverSight",
  "duplicateHitInterception",
  "conditionRemovalProtection",
  "spellDamageZeroHitPointProtection",
  "unhinderedMovement",
  "mistCloudForm",
  "savingThrowAdvantageAndMaximizedHealing",
  "chosenDamageResistance",
  "meleeHitRetaliatoryDamage",
  "turnEndEtherealPhase",
  "spellEmanationAura",
  "compositeTargetBuffWithAftermath",
  "directConditionRemoval",
  "reviveDeadCreature",
  "curseRemoval",
  "weaponDamageRider",
  "weaponAttackDamageEnhancement",
  "afterHitDamage",
  "afterHitSaveGatedCondition",
  "abilityD20TestRollModeSaveGate",
  "afterHitTimedDamageAndSave",
  "afterHitDamageAndIllumination",
  "markedDamageRider",
  "grantedAlternateActionCost",
  "fixedCostMovementReplacement",
  "grantedAreaSaveDamageAction",
  "repeatableAreaSaveDamage",
  "selfTeleport",
  "creatureSummoning",
  "creatureReanimation",
  "accompaniedTeleportation",
  "targetingSaveInterdiction",
  "directCondition",
  "persistentArmorEffect",
  "triggeredArmorDefense",
  "spellCastInterruptionReaction",
  "objectLight",
  "ongoingSpellEnd",
  "fallingCreatureMitigationReaction",
] as const;
export type SpellSlotProcedure = (typeof SPELL_SLOT_PROCEDURES)[number];
export const SpellInvocationSourceRefSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("classSpellcasting"),
    // Names the class of a caster who has spells from several, since the same
    // spell can be prepared through more than one of them.
    className: Schema.optionalKey(ClassNameSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("spellAccess"),
    spellAccessRef: BattleSpellAccessExecutionRef,
  }),
]);
export type SpellInvocationSourceRef =
  typeof SpellInvocationSourceRefSchema.Type;

export const SpellInvocationRefSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("statBlock"),
    spellId: SpellId,
    invocationRef: StatBlockSpellInvocationRefSchema,
    procedure: Schema.Literals([
      ...CANTRIP_SPELL_PROCEDURES,
      ...SPELL_SLOT_PROCEDURES,
    ]),
  }),
  Schema.Struct({
    tag: Schema.Literal("cantrip"),
    spellId: SpellId,
    source: SpellInvocationSourceRefSchema,
    procedure: Schema.Literals(CANTRIP_SPELL_PROCEDURES),
  }),
  Schema.Struct({
    tag: Schema.Literal("spellSlot"),
    spellId: SpellId,
    source: SpellInvocationSourceRefSchema,
    // Names the pool of a caster who has both Spellcasting and Pact Magic
    // slots, since each can give a slot of the same level.
    slotPool: Schema.optionalKey(SpellSlotPool),
    slotLevel: SpellSlotLevel,
    procedure: Schema.Literals(SPELL_SLOT_PROCEDURES),
  }),
  Schema.Struct({
    tag: Schema.Literal("spellAccessFreeCast"),
    spellId: SpellId,
    source: SpellInvocationSourceRefSchema,
    resourcePoolRef: BattleResourcePoolExecutionRef,
    procedure: Schema.Literals(SPELL_SLOT_PROCEDURES),
  }),
  Schema.Struct({
    tag: Schema.Literal("heldItemCharges"),
    spellId: SpellId,
    source: SpellInvocationSourceRefSchema,
    castLevel: SpellSlotLevel,
    procedure: Schema.Literals(SPELL_SLOT_PROCEDURES),
    /** The Cone the item casts the spell in, when it isn't the spell's own. */
    coneLengthFeet: Schema.optionalKey(MovementFeet),
  }),
  Schema.Struct({
    tag: Schema.Literal("armorOfShadows"),
    spellId: SpellId,
    procedure: Schema.Literal("persistentArmorEffect"),
  }),
  Schema.Struct({
    tag: Schema.Literal("spellEffect"),
    spellId: SpellId,
    sourceCombatantId: CombatantId,
    procedure: Schema.Literals([
      "markedDamageRiderTransfer",
      "objectContactDamageRepeat",
      "movableLightManifestation",
      "spatialMeleeSpellAttackProxy",
      "spellCreatedHeldObjectAttack",
      "spellSiphoningAttack",
      "spellCreatedHeldObjectReEvoke",
    ]),
  }),
]);
export type SpellInvocationRef = typeof SpellInvocationRefSchema.Type;
export type SpellInvocationRefEncoded = typeof SpellInvocationRefSchema.Encoded;

export function statBlockSpellInvocationRef(
  rawSpellId: string,
  invocationRef: StatBlockSpellInvocationRef,
  procedure: CantripSpellProcedure | SpellSlotProcedure,
): Extract<SpellInvocationRef, { readonly tag: "statBlock" }> {
  return {
    tag: "statBlock",
    spellId: makeSpellId(rawSpellId),
    invocationRef,
    procedure,
  };
}

export function scopedCantripSpellInvocationRef(
  rawSpellId: string,
  procedure: CantripSpellProcedure,
  source: SpellInvocationSourceRef,
): SpellInvocationRef {
  return {
    tag: "cantrip",
    spellId: makeSpellId(rawSpellId),
    source,
    procedure,
  };
}

export function cantripSpellInvocationRef(
  rawSpellId: string,
  procedure: CantripSpellProcedure,
): SpellInvocationRef {
  return scopedCantripSpellInvocationRef(rawSpellId, procedure, {
    tag: "classSpellcasting",
  });
}

export function scopedSpellSlotInvocationRef(
  rawSpellId: string,
  rawSlotLevel: number,
  procedure: SpellSlotProcedure,
  source: SpellInvocationSourceRef,
  slotPool?: SpellSlotPool,
): SpellInvocationRef {
  return {
    tag: "spellSlot",
    spellId: makeSpellId(rawSpellId),
    source,
    ...(slotPool === undefined ? {} : { slotPool }),
    slotLevel: spellSlotLevel(rawSlotLevel),
    procedure,
  };
}

export function spellSlotInvocationRef(
  rawSpellId: string,
  rawSlotLevel: number,
  procedure: SpellSlotProcedure,
): SpellInvocationRef {
  return scopedSpellSlotInvocationRef(rawSpellId, rawSlotLevel, procedure, {
    tag: "classSpellcasting",
  });
}

export function spellEffectInvocationRef(
  rawSpellId: string,
  sourceCombatantId: CombatantId,
  procedure: Extract<
    SpellInvocationRef,
    { readonly tag: "spellEffect" }
  >["procedure"],
): SpellInvocationRef {
  return {
    tag: "spellEffect",
    spellId: makeSpellId(rawSpellId),
    sourceCombatantId,
    procedure,
  };
}

export function scopedSpellAccessFreeCastSpellInvocationRef(
  rawSpellId: string,
  resourcePoolRef: BattleResourcePoolExecutionRef,
  procedure: SpellSlotProcedure,
  source: Extract<
    SpellInvocationRef,
    { readonly tag: "spellAccessFreeCast" }
  >["source"],
): SpellInvocationRef;
export function scopedSpellAccessFreeCastSpellInvocationRef(
  rawSpellId: string,
  resourcePoolRef: BattleResourcePoolExecutionRef,
  procedure: SpellSlotProcedure,
  source: SpellInvocationSourceRef,
): SpellInvocationRef {
  return {
    tag: "spellAccessFreeCast",
    spellId: makeSpellId(rawSpellId),
    source,
    resourcePoolRef,
    procedure,
  };
}

export function spellAccessFreeCastSpellInvocationRef(
  rawSpellId: string,
  resourcePoolRef: BattleResourcePoolExecutionRef,
  procedure: SpellSlotProcedure,
): SpellInvocationRef {
  return scopedSpellAccessFreeCastSpellInvocationRef(
    rawSpellId,
    resourcePoolRef,
    procedure,
    { tag: "classSpellcasting" },
  );
}

export function heldItemChargesSpellInvocationRef(
  rawSpellId: string,
  castLevel: SpellSlotLevel,
  procedure: SpellSlotProcedure,
  source: SpellInvocationSourceRef,
  coneLengthFeet: MovementFeet | undefined,
): SpellInvocationRef {
  return {
    tag: "heldItemCharges",
    spellId: makeSpellId(rawSpellId),
    source,
    castLevel,
    procedure,
    ...optionalProperty("coneLengthFeet", coneLengthFeet),
  };
}

export function armorOfShadowsSpellInvocationRef(
  rawSpellId: string,
): SpellInvocationRef {
  return {
    tag: "armorOfShadows",
    spellId: makeSpellId(rawSpellId),
    procedure: "persistentArmorEffect",
  };
}

const InitialSpellSubjectModeSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("cast"),
  }),
  Schema.Struct({
    tag: Schema.Literal("ready"),
    trigger: Schema.Literals(BATTLE_READIED_SPELL_TRIGGERS),
  }),
]);
const RepeatSiphoningSpellSubjectModeSchema = Schema.Struct({
  tag: Schema.Literal("repeatSiphon"),
  turn: Schema.Struct({
    actorId: CombatantId,
    round: BattleRoundSchema,
  }),
});
export const SpellSubjectModeSchema = Schema.Union([
  InitialSpellSubjectModeSchema,
  RepeatSiphoningSpellSubjectModeSchema,
]);
export type SpellSubjectMode = typeof SpellSubjectModeSchema.Type;
const SpellCastSubjectModeSchema = Schema.Struct({
  tag: Schema.Literal("cast"),
});

const NON_TRANSMUTED_SPELL_METAMAGIC_EFFECT_KINDS = [
  ...CHARACTER_BATTLE_METAMAGIC_EFFECT_KINDS.filter(
    (
      effectKind,
    ): effectKind is Exclude<
      CharacterBattleMetamagicEffectKind,
      typeof TRANSMUTED_METAMAGIC_EFFECT_KIND
    > => effectKind !== TRANSMUTED_METAMAGIC_EFFECT_KIND,
  ),
] as const;
const TransmutedSpellDamageTypeSchema = Schema.Literals(
  TRANSMUTED_SPELL_DAMAGE_TYPES,
);

export const SpellMetamagicSelectionSchema = Schema.Union([
  Schema.Struct({
    effectKind: Schema.Literals(NON_TRANSMUTED_SPELL_METAMAGIC_EFFECT_KINDS),
  }),
  Schema.Struct({
    effectKind: Schema.Literal(TRANSMUTED_METAMAGIC_EFFECT_KIND),
    targetDamageType: TransmutedSpellDamageTypeSchema,
  }),
]);
export type SpellMetamagicSelection = typeof SpellMetamagicSelectionSchema.Type;

const SpellMetamagicSelectionsSchema = Schema.NonEmptyArray(
  SpellMetamagicSelectionSchema,
);

export const BattleAttackExecutionAbilitySchema = Schema.Union([
  AbilitySchema,
  Schema.Literal("spellcasting"),
]);

export const WeaponAttackDeliverySchema = Schema.Literals(
  WEAPON_ATTACK_DELIVERIES,
);

export const CharacterAttackExecutionSelectionSchema = Schema.Struct({
  procedureRef: BattleAttackProcedureExecutionRef,
  attackAbility: BattleAttackExecutionAbilitySchema,
  attackDamageType: DamageTypeSchema,
  weaponDelivery: Schema.optionalKey(WeaponAttackDeliverySchema),
  ammunitionMagicBonus: Schema.optionalKey(WeaponMagicBonusSchema),
  attackName: Schema.optionalKey(Schema.Never),
  statBlockDamageSelection: Schema.optionalKey(Schema.Never),
});

/** The chosen type of a printed "Melee or Ranged Attack Roll". */
export const StatBlockChosenAttackTypeSchema = Schema.Literals(
  STAT_BLOCK_CHOSEN_ATTACK_TYPES,
);

const StatBlockAttackExecutionSelectionSchema = Schema.Struct({
  procedureRef: BattleStatBlockProcedureExecutionRef,
  attackAbility: Schema.optionalKey(Schema.Never),
  attackDamageType: Schema.optionalKey(DamageTypeSchema),
  attackName: Schema.optionalKey(Schema.Never),
  statBlockDamageSelection: StatBlockAttackDamageSelection,
  statBlockAttackType: Schema.optionalKey(StatBlockChosenAttackTypeSchema),
});

export const BattleAttackExecutionSelectionSchema = Schema.Union([
  CharacterAttackExecutionSelectionSchema,
  StatBlockAttackExecutionSelectionSchema,
]);
export type BattleAttackExecutionSelection =
  typeof BattleAttackExecutionSelectionSchema.Type;

export const ReadyTriggerDescription = NonEmptyTrimmedStringSchema.pipe(
  Schema.brand("ReadyTriggerDescription"),
);
export type ReadyTriggerDescription = typeof ReadyTriggerDescription.Type;
export const readyTriggerDescription: (
  value: string,
) => ReadyTriggerDescription = ReadyTriggerDescription.make;

export const BattleInterruptAttackExecutionSelectionSchema = Schema.Union([
  CharacterAttackExecutionSelectionSchema,
  StatBlockAttackExecutionSelectionSchema,
]);
export type BattleInterruptAttackExecutionSelection =
  typeof BattleInterruptAttackExecutionSelectionSchema.Type;

export const battleInterruptAttackExecutionSelectionWithFields = <
  const Fields extends Schema.Struct.Fields,
>(
  fields: Fields,
) =>
  Schema.Union([
    CharacterAttackExecutionSelectionSchema.pipe(Schema.fieldsAssign(fields)),
    StatBlockAttackExecutionSelectionSchema.pipe(Schema.fieldsAssign(fields)),
  ]);

const BattleInterruptReleaseReadiedSpellSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("releaseReadiedSpell"),
  readiedSpellCasterId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
});

const BattleInterruptReleaseReadiedMovementSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("releaseReadiedMovement"),
  readiedMovementActorId: CombatantId,
});

export const READIED_WEAPON_CHANGE_ACTIONS = ["grapple", "shove"] as const;
export type ReadiedWeaponChangeAction =
  (typeof READIED_WEAPON_CHANGE_ACTIONS)[number];
export function isReadiedWeaponChangeActionSubject<
  Subject extends BattleSubject,
>(
  subject: Subject,
): subject is Subject &
  Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: ReadiedWeaponChangeAction }
  > {
  return (
    subject.tag === "action" &&
    READIED_WEAPON_CHANGE_ACTIONS.some(
      (candidate) => candidate === subject.action,
    )
  );
}

const BattleInterruptReleaseReadiedActionSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("releaseReadiedAction"),
  reactorId: CombatantId,
  weaponChange: Schema.optionalKey(ReadiedAttackWeaponChangeSchema),
});

const BattleInterruptReleaseReadiedAttackSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("releaseReadiedAttack"),
  reactorId: CombatantId,
  targetId: CombatantId,
  procedureRef: Schema.Union([
    BattleAttackProcedureExecutionRef,
    BattleStatBlockProcedureExecutionRef,
  ]),
  attackAbility: Schema.optionalKey(Schema.Never),
  attackDamageType: Schema.optionalKey(Schema.Never),
  weaponChange: Schema.optionalKey(ReadiedAttackWeaponChangeSchema),
});

const BattleInterruptCastTriggeredReactionSpellSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("castTriggeredReactionSpell"),
  reactorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
});

const BattleInterruptOpportunityAttackSubjectSchema =
  battleInterruptAttackExecutionSelectionWithFields({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("opportunityAttack"),
    reactorId: CombatantId,
    targetId: CombatantId,
    distanceFeet: MovementFeet,
    cover: Schema.optionalKey(Schema.Literals(RULED_COVER_TYPES)),
  });

const BattleInterruptRetaliationAttackSubjectSchema =
  battleInterruptAttackExecutionSelectionWithFields({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("retaliationAttack"),
    reactorId: CombatantId,
    targetId: CombatantId,
  });

// A Reaction that deals damage back to the creature that damaged the reactor,
// such as Storm's Thunder (SRD 5.2.1 character-origins.md, Goliath).
const BattleInterruptRetaliationDamageSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("retaliationDamage"),
  reactorId: CombatantId,
  targetId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
});

export const BattleInterruptSubjectSchema = Schema.Union([
  BattleInterruptReleaseReadiedSpellSubjectSchema,
  BattleInterruptReleaseReadiedMovementSubjectSchema,
  BattleInterruptReleaseReadiedActionSubjectSchema,
  BattleInterruptReleaseReadiedAttackSubjectSchema,
  BattleInterruptCastTriggeredReactionSpellSubjectSchema,
  BattleInterruptOpportunityAttackSubjectSchema,
  BattleInterruptRetaliationAttackSubjectSchema,
  BattleInterruptRetaliationDamageSubjectSchema,
]);
export type BattleInterruptSubject = typeof BattleInterruptSubjectSchema.Type;

export type BattleReleaseReadiedActionSubject =
  typeof BattleInterruptReleaseReadiedActionSubjectSchema.Type;

/** The release of a readied attack at one target, with its weapon change. */
export type BattleReleaseReadiedAttackSubject =
  typeof BattleInterruptReleaseReadiedAttackSubjectSchema.Type;

// SRD 5.2.1 "Your Turn", Interacting with Things, and "Utilize [Action]": an
// object interaction, charged as the turn's free interaction or the Utilize
// action. Ready can hold one as its readied Utilize action (ASSUMPTIONS.md A60).
const BattleInteractWithObjectSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("interactWithObject"),
});
const BattlePickUpHeldWeaponSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("pickUpHeldWeapon"),
  objectId: BattleObjectId,
});

const BattleHeldPotionSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("consumeHeldPotion"),
  instanceId: OwnedItemInstanceIdSchema,
});

const BattlePickUpWeaponToCarrySubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("pickUpWeaponToCarry"),
  objectId: BattleObjectId,
});

const BattleHeldItemChargeActivationSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("activateHeldItemCharge"),
  instanceId: OwnedItemInstanceIdSchema,
  activationId: ItemChargeActivationIdSchema,
});

/** Charges thrown together from a worn item, to detonate as one. */
const BattleWornItemChargeThrowSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("throwWornItemCharges"),
  instanceId: OwnedItemInstanceIdSchema,
  charges: ResourceCount.check(Schema.isGreaterThan(0)),
});

/** A magic weapon thrown as a bolt in the place of an attack roll. */
const BattleWeaponBoltThrowSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("throwWeaponAsBolt"),
  weaponObjectId: BattleObjectId,
});

/** The roll an item makes when a spell takes its last charge. */
const BattleHeldItemDestructionRollSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("rollHeldItemDestruction"),
  instanceId: OwnedItemInstanceIdSchema,
});

const BattleChangeWeaponAfterAttackSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("changeWeaponAfterAttack"),
  weaponChange: AttackWeaponChangeSchema,
});

// SRD 5.2.1 equipment.md "Versatile": the weapon "can be used with one or two
// hands". Changing how the main weapon is held costs nothing (ASSUMPTIONS.md
// A65).
const BattleChangeWeaponGripSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("changeWeaponGrip"),
  grip: WeaponGripSchema,
});

// SRD 5.2.1 classes.md "Wild Resurgence": once on each of the Druid's turns,
// with no Wild Shape uses left, it can expend a Spell Slot (no action
// required) to regain one Wild Shape use.
const BattleSpellSlotForFeatureUseExchangeSubjectSchema = Schema.Struct({
  tag: Schema.Literal("runtimeCommand"),
  actorId: CombatantId,
  command: Schema.Literal("exchangeSpellSlotForFeatureUse"),
  /** The use-count resource the exchange restores a use of. */
  resourcePoolRef: BattleResourcePoolExecutionRef,
  /** The Spell Slot the exchange expends. */
  spellSlotPool: SpellSlotPool,
  spellSlotLevel: SpellSlotLevel,
});

export const BattleReadyActionSubjectSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("dash"),
    speedKind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("disengage"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("dodge"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("helpAttack"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("helpAbilityCheck"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("hide"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("search"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("grapple"),
    weaponChange: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("shove"),
    weaponChange: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("escapeGrapple"),
    skill: Schema.Literals(ESCAPE_GRAPPLE_SKILLS),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("escapeSpellRestraint"),
    ...RejectRedundantSpellProcedureSourceFields,
    targetId: CombatantId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("shakeAwakeFromStagedCondition"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("shakeAwakeFromAreaControl"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("stanchWound"),
    targetId: CombatantId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("studyPhantasm"),
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("studyIllusoryImage"),
    effectOwnerId: CombatantId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("detachCreature"),
    targetId: CombatantId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("extinguishFire"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("endMistCloudForm"),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("rollEnclosingBarrier"),
  }),
  BattleInteractWithObjectSubjectSchema,
  BattlePickUpHeldWeaponSubjectSchema,
  BattlePickUpWeaponToCarrySubjectSchema,
]);
export type BattleReadyActionSubject =
  typeof BattleReadyActionSubjectSchema.Type;

// SRD 5.2.1 Rules Glossary, "Unarmed Strike": a Grapple or Shove can take the
// place of an attack of the Attack action, and "Attack [Action]", Equipping
// and Unequipping Weapons, lets that attack equip or unequip one weapon
// before it. Preparing Ready grants no change before the trigger, so the
// Grapple or Shove that Ready holds carries none (ASSUMPTIONS.md A63).
const BattleUnarmedStrikeOptionWithWeaponChangeSubjectSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("grapple"),
    weaponChange: AttackWeaponChangeSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("shove"),
    weaponChange: AttackWeaponChangeSchema,
  }),
]);
export type BattleUnarmedStrikeOptionWithWeaponChangeSubject =
  typeof BattleUnarmedStrikeOptionWithWeaponChangeSubjectSchema.Type;

// BattleSubject is a replay key returned by discoverBattleActs and copied back
// by callers. It identifies one discovered runtime act; it is not Surface
// authored content, provenance, or a complete taxonomy of D&D actions.
export const BattleSubjectSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("attack"),
    procedureRef: BattleAttackProcedureExecutionRef,
    attackAbility: BattleAttackExecutionAbilitySchema,
    attackDamageType: DamageTypeSchema,
    weaponDelivery: Schema.optionalKey(WeaponAttackDeliverySchema),
    ammunitionMagicBonus: Schema.optionalKey(WeaponMagicBonusSchema),
    attackName: Schema.optionalKey(Schema.Never),
    statBlockSection: Schema.optionalKey(Schema.Never),
    statBlockDamageSelection: Schema.optionalKey(Schema.Never),
    weaponChange: Schema.optionalKey(AttackWeaponChangeSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("attack"),
    procedureRef: BattleStatBlockProcedureExecutionRef,
    attackAbility: Schema.optionalKey(Schema.Never),
    attackDamageType: Schema.optionalKey(DamageTypeSchema),
    attackName: Schema.optionalKey(Schema.Never),
    statBlockSection: Schema.optionalKey(Schema.Never),
    statBlockDamageSelection: StatBlockAttackDamageSelection,
    statBlockAttackType: Schema.optionalKey(StatBlockChosenAttackTypeSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("companionAttack"),
    actorId: CombatantId,
    familiarId: CombatantId,
    procedureRef: BattleStatBlockProcedureExecutionRef,
    statBlockDamageSelection: StatBlockAttackDamageSelection,
    statBlockAttackType: Schema.optionalKey(StatBlockChosenAttackTypeSchema),
  }),
  BattleReadyActionSubjectSchema,
  BattleUnarmedStrikeOptionWithWeaponChangeSubjectSchema,
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("multiattack"),
    procedureRef: BattleStatBlockProcedureExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("action"),
    actorId: CombatantId,
    action: Schema.Literal("ready"),
  }),
  // SRD 5.2.1 equipment.md, Nick: the Light property's extra attack made "as
  // part of the Attack action instead of as a Bonus Action", once per turn.
  Schema.Struct({
    tag: Schema.Literal("attackActionOffHandAttack"),
    actorId: CombatantId,
    procedureRef: BattleAttackProcedureExecutionRef,
    attackAbility: BattleAttackExecutionAbilitySchema,
    attackDamageType: DamageTypeSchema,
    weaponDelivery: Schema.optionalKey(WeaponAttackDeliverySchema),
  }),
  Schema.Union([
    Schema.Struct({
      tag: Schema.Literal("bonusAction"),
      actorId: CombatantId,
      action: Schema.Literal("offHandAttack"),
      procedureRef: BattleAttackProcedureExecutionRef,
      attackAbility: BattleAttackExecutionAbilitySchema,
      attackDamageType: DamageTypeSchema,
      weaponDelivery: Schema.optionalKey(WeaponAttackDeliverySchema),
    }),
    Schema.Struct({
      tag: Schema.Literal("bonusAction"),
      actorId: CombatantId,
      action: Schema.Literal("martialArtsUnarmedStrike"),
      procedureRef: BattleAttackProcedureExecutionRef,
      attackAbility: BattleAttackExecutionAbilitySchema,
      attackDamageType: DamageTypeSchema,
    }),
  ]),
  Schema.Struct({
    tag: Schema.Literal("bonusAction"),
    actorId: CombatantId,
    action: Schema.Literal("statBlockActionOption"),
    procedureRef: BattleStatBlockProcedureExecutionRef,
    standardAction: Schema.Literals(STANDARD_ACTION_KINDS),
  }),
  Schema.Struct({
    tag: Schema.Literal("bonusActionStandardAction"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    sourceUnitId: Schema.optionalKey(Schema.Never),
    sourceEffectRef: BattleEffectExecutionRef,
    action: Schema.Literal("dash"),
    speedKind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
  }),
  Schema.Struct({
    tag: Schema.Literal("bonusActionStandardAction"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    sourceEffectRef: Schema.optionalKey(Schema.Never),
    action: Schema.Literal("dash"),
    speedKind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
  }),
  Schema.Struct({
    tag: Schema.Literal("bonusActionStandardAction"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    sourceUnitId: Schema.optionalKey(Schema.Never),
    sourceEffectRef: BattleEffectExecutionRef,
    action: Schema.Literal("disengage"),
  }),
  Schema.Struct({
    tag: Schema.Literal("bonusActionStandardAction"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    sourceUnitId: Schema.optionalKey(Schema.Never),
    sourceEffectRef: Schema.optionalKey(Schema.Never),
    action: Schema.Literals(["disengage", "hide"]),
  }),
  Schema.Union([
    Schema.Struct({
      tag: Schema.Literal("monkFocusOption"),
      actorId: CombatantId,
      procedureRef: BattleProcedureExecutionRef,
      resourceUnitId: Schema.optionalKey(Schema.Never),
      option: Schema.Literal("flurryOfBlows"),
    }),
    Schema.Struct({
      tag: Schema.Literal("monkFocusOption"),
      actorId: CombatantId,
      procedureRef: BattleProcedureExecutionRef,
      resourceUnitId: Schema.optionalKey(Schema.Never),
      option: Schema.Literal("patientDefense"),
      mode: Schema.Literals(MONK_FOCUS_PATIENT_DEFENSE_MODES),
    }),
    Schema.Struct({
      tag: Schema.Literal("monkFocusOption"),
      actorId: CombatantId,
      procedureRef: BattleProcedureExecutionRef,
      resourceUnitId: Schema.optionalKey(Schema.Never),
      option: Schema.Literal("stepOfTheWind"),
      mode: Schema.Literals(MONK_FOCUS_STEP_OF_THE_WIND_MODES),
      speedKind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
    }),
  ]),
  Schema.Struct({
    tag: Schema.Literal("monkFocusFlurryOfBlowsStrike"),
    actorId: CombatantId,
    focusProcedureRef: BattleProcedureExecutionRef,
    procedureRef: BattleAttackProcedureExecutionRef,
    attackDamageType: Schema.optionalKey(DamageTypeSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("actionSpell"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    invocation: Schema.optionalKey(Schema.Never),
    mode: SpellSubjectModeSchema,
    metamagic: Schema.optionalKey(SpellMetamagicSelectionsSchema),
    componentWeaponObjectId: Schema.optionalKey(Schema.Never),
  }).check(
    Schema.makeFilter(
      ({ actorId, procedureRef, mode, metamagic }) =>
        mode.tag !== "repeatSiphon" ||
        (metamagic === undefined &&
          mode.turn.actorId === actorId &&
          spellEffectProcedureSource(procedureRef) !== undefined &&
          battleProcedureExecutionRefBelongsToCombatant(procedureRef, actorId)),
      {
        ...semanticRefinement("siphoningRepeatSubjectOwnershipCorrelation"),
        message:
          "A Siphoning repeat must belong to its caster and cannot select Metamagic.",
      },
    ),
  ),
  Schema.Struct({
    tag: Schema.Literal("bonusActionSpell"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    invocation: Schema.optionalKey(Schema.Never),
    mode: Schema.Struct({
      tag: Schema.Literal("cast"),
    }),
    metamagic: Schema.optionalKey(SpellMetamagicSelectionsSchema),
    componentWeaponObjectId: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    tag: Schema.Literal("bonusActionDashSpell"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    invocation: Schema.optionalKey(Schema.Never),
    mode: Schema.Struct({
      tag: Schema.Literal("cast"),
    }),
    speedKind: Schema.Literals(BATTLE_MOVEMENT_SPEED_KINDS),
  }),
  Schema.Struct({
    tag: Schema.Literal("unitFeature"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    unitId: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    tag: Schema.Literal("unitFeatureHeldWeaponActivation"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    unitId: Schema.optionalKey(Schema.Never),
    weaponItemId: BattleObjectId,
  }),
  Schema.Struct({
    tag: Schema.Literal("druidWildShape"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    unitId: Schema.optionalKey(Schema.Never),
    action: Schema.Literal("assumeForm"),
    formExecutionRef: BattleStatBlockExecutionScopeRef,
    formStatBlockId: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    tag: Schema.Literal("druidWildShape"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    unitId: Schema.optionalKey(Schema.Never),
    action: Schema.Literal("dismiss"),
  }),
  Schema.Struct({
    tag: Schema.Literal("companionLifecycle"),
    actorId: CombatantId,
    action: Schema.Literals([
      "temporarilyDismiss",
      "reappear",
      "permanentlyDismiss",
    ]),
  }),
  Schema.Struct({
    tag: Schema.Literal("spawnedCompanionSharedSenses"),
    actorId: CombatantId,
    familiarId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("spawnedCompanionTouchSpellProxy"),
    actorId: CombatantId,
    procedureRef: BattleProcedureExecutionRef,
    invocation: Schema.optionalKey(Schema.Never),
    companionId: CombatantId,
    spellAction: Schema.Literals(["action", "bonusAction"]),
    mode: SpellCastSubjectModeSchema,
    metamagic: Schema.optionalKey(SpellMetamagicSelectionsSchema),
    componentWeaponObjectId: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("startSpellCasting"),
    procedureRef: BattleProcedureExecutionRef,
    // The Stat Block invocation; a character's casting has none.
    invocationRef: Schema.optionalKey(StatBlockSpellInvocationRefSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("continueSpellCasting"),
    procedureRef: BattleProcedureExecutionRef,
    // The Stat Block invocation; a character's casting has none.
    invocationRef: Schema.optionalKey(StatBlockSpellInvocationRefSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("startTurn"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endTurn"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endConcentration"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endOngoingFeature"),
    procedureRef: BattleProcedureExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endMistCloudFormWithBonusAction"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("move"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("standFromProne"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("dropProne"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("mountCreature"),
    mountId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("dismount"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("moveMount"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("directMount"),
    mountAction: Schema.Literals(MOUNT_ACTIONS),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("standMountFromProne"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("saveToStayMounted"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("takeStatBlockBonusAction"),
    /** The mount that takes it, as its rider directs. */
    mountId: Schema.optionalKey(CombatantId),
    procedureRef: BattleStatBlockProcedureExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("shareRegainedHitPoints"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("escapeGrappleWithMovement"),
  }),
  BattleInteractWithObjectSubjectSchema,
  BattlePickUpHeldWeaponSubjectSchema,
  BattlePickUpWeaponToCarrySubjectSchema,
  BattleChangeWeaponAfterAttackSubjectSchema,
  BattleHeldPotionSubjectSchema,
  BattleHeldItemChargeActivationSubjectSchema,
  BattleWornItemChargeThrowSubjectSchema,
  BattleWeaponBoltThrowSubjectSchema,
  BattleHeldItemDestructionRollSubjectSchema,
  BattleChangeWeaponGripSubjectSchema,
  BattleSpellSlotForFeatureUseExchangeSubjectSchema,
  BattleInterruptReleaseReadiedSpellSubjectSchema,
  BattleInterruptReleaseReadiedMovementSubjectSchema,
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("reportReadyTrigger"),
    readiedActorId: CombatantId,
  }),
  // The table reports who besides its origin is in an Emanation aura now.
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("reportEmanationAuraMembers"),
    originId: CombatantId,
    auraRef: BattleProcedureExecutionRef,
    memberIds: Schema.Array(CombatantId),
  }),
  // The table reports whether a creature is in a light its traits name.
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("reportLightExposure"),
    creatureId: CombatantId,
    light: Schema.Literals(BATTLE_TRAIT_LIGHTS),
    inLight: Schema.Boolean,
  }),
  // The table reports who is inside a ward against creature types now.
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("reportCreatureTypeWardedAreaOccupants"),
    ...RejectRedundantSpellSourceFields,
    effectOwnerId: CombatantId,
    effectRef: BattleEffectExecutionRef,
    insideIds: Schema.Array(CombatantId),
  }),
  // The table reports who is entirely inside a soundless area now.
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("reportSoundlessAreaOccupants"),
    ...RejectRedundantSpellSourceFields,
    effectOwnerId: CombatantId,
    effectRef: BattleEffectExecutionRef,
    insideIds: Schema.Array(CombatantId),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("reportIllusoryImageDiscerners"),
    ...RejectRedundantSpellSourceFields,
    effectOwnerId: CombatantId,
    effectRef: BattleEffectExecutionRef,
    discernedByIds: Schema.Array(CombatantId),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("creatureTypeWardedAreaCrossingSave"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  BattleInterruptReleaseReadiedActionSubjectSchema,
  BattleInterruptReleaseReadiedAttackSubjectSchema,
  BattleInterruptCastTriggeredReactionSpellSubjectSchema,
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("releaseGrapple"),
    targetId: CombatantId,
  }),
  BattleInterruptOpportunityAttackSubjectSchema,
  BattleInterruptRetaliationAttackSubjectSchema,
  BattleInterruptRetaliationDamageSubjectSchema,
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("persistentAreaSaveConditionSave"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
    trigger: Schema.Literals(["entersArea", "endsTurnInArea"]),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("persistentAreaSaveConditionEscapeSave"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
    trigger: Schema.Literals(["entersArea", "startsTurnInArea"]),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("persistentAreaSaveCompositeSave"),
    areaMembershipTrigger: BattlePersistentAreaSaveCompositeTriggerSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("persistentAreaSaveDamageSave"),
    areaMembershipTrigger:
      BattleStationaryPersistentAreaSaveDamageTriggerSchema,
    casterSightFacts: Schema.optionalKey(Schema.Never),
    sameSpellAreaMembership: Schema.optionalKey(SameSpellAreaMembershipSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("persistentAreaSaveDamageSave"),
    areaMembershipTrigger:
      BattleTranslatingPersistentAreaSaveDamageTriggerSchema,
    /**
     * The caster's spatial facts toward the saver, for an Emanation whose
     * save targets the caster must see.
     */
    casterSightFacts: Schema.optionalKey(ObserverSightSpatialFactsSchema),
    sameSpellAreaMembership: Schema.optionalKey(SameSpellAreaMembershipSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("persistentAreaSaveDamageSave"),
    areaMembershipTrigger: BattleEnemyPersistentAreaSaveDamageTriggerSchema,
    casterSightFacts: Schema.optionalKey(Schema.Never),
    sameSpellAreaMembership: Schema.optionalKey(SameSpellAreaMembershipSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endPersistentAreaSaveDamageForEnvironment"),
    ...RejectRedundantSpellSourceFields,
    effectOwnerId: CombatantId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endPersistentAreaSaveConditionEscapeForDeparture"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal(
      "endPersistentAreaSaveConditionEscapeForAreaRemoval",
    ),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("directionalPersistentAreaSave"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
    directionId: BattleLineDirectionId,
    trigger: Schema.Literal("endsTurnInLine"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("directionalPersistentAreaDirectionChange"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
    directionId: BattleLineDirectionId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("movableZoneSave"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
    trigger: Schema.Literal("endsTurnWithinFiveFeetOfSphere"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("movableZoneSave"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
    trigger: Schema.Literals([
      "appearsInArea",
      "areaMovesIntoSpace",
      "entersArea",
      "endsTurnInArea",
    ]),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("persistentAreaSaveDamageExit"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("movableZoneReposition"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("movableZoneRam"),
    ...RejectRedundantSpellSourceFields,
    targetId: CombatantId,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
    trigger: Schema.Literal("rammedBySphere"),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("releaseSpellCreatedHeldObject"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("protectionRelevantEffectSave"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    relevantEffect: Schema.Literals(["charmed", "frightened", "possession"]),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("creatureTypeProtectionConditionAttempt"),
    sourceCombatantId: CombatantId,
    condition: Schema.Literals(["charmed", "frightened"]),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("creatureTypeProtectionPossessionAttempt"),
    sourceCombatantId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endPersistentAreaTraitForEnvironment"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endBurningForEnvironment"),
    ...RejectRedundantSpellSourceFields,
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("dealPhantasmDamage"),
    ...RejectRedundantSpellSourceFields,
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("orderSummonedCreatures"),
    ...RejectRedundantSpellSourceFields,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("moveIllusoryImage"),
    ...RejectRedundantSpellSourceFields,
    areaId: BattleAreaId,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("detachFromCreature"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("endAttachment"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("linkedDefenseResistanceDamageShareSeparation"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("completeSuggestedActivity"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("fixedCostMovementReplacement"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("grantedAreaSaveDamageAction"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("replaceSelfTransformationMode"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    mode: Schema.Literals(SELF_TRANSFORMATION_NON_NATURAL_WEAPON_MODE_KINDS),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("replaceSelfTransformationMode"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    mode: Schema.Literal(SELF_TRANSFORMATION_NATURAL_WEAPONS_MODE_KIND),
    naturalWeaponDamageType: DamageTypeSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("executeCompelledGrovel"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("executeCompelledDrop"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("executeCompelledApproach"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("executeCompelledFlee"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("designateDirectedMove"),
    ...RejectRedundantSpellSourceFields,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("executeDirectedMove"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    directionId: BattleLineDirectionId,
    // The creature follows the table's safest route, or the table rules that
    // it has nowhere to go in the direction.
    route: Schema.Literals(["safestRoute", "nowhereToGo"]),
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("controlledVerticalSuspensionAltitudeControl"),
    ...RejectRedundantSpellSourceFields,
    effectRef: BattleEffectExecutionRef,
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("resolveFallDamageLanding"),
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("resolveGrantedFlightEnd"),
    targetId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("resolveMeleeHitRetaliatoryDamage"),
    /** The creature that hit, which takes the damage. */
    targetId: CombatantId,
    /** The spell's caster, which was hit. */
    retaliatorId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("runtimeCommand"),
    actorId: CombatantId,
    command: Schema.Literal("creatureFalls"),
    fallingCreatureId: CombatantId,
  }),
]);
type BattleSubjectWireValue = typeof BattleSubjectSchema.Type;
export type BattleSubject = BattleSubjectWireValue;

export const BattleReadyResponseSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("movement") }),
  Schema.Struct({
    kind: Schema.Literal("attack"),
    selection: BattleAttackExecutionSelectionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    subject: BattleReadyActionSubjectSchema,
  }),
]);
export type BattleReadyResponse = typeof BattleReadyResponseSchema.Type;

// A held response is a read-model fact, not an executable replay key. The
// eventual interrupt choice carries its stable procedure reference; resolution
// recovers the complete attack selection from the internal held response.
export const BattleReadyResponseSnapshotSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("movement") }),
  Schema.Struct({
    kind: Schema.Literal("attack"),
    procedureRef: Schema.Union([
      BattleAttackProcedureExecutionRef,
      BattleStatBlockProcedureExecutionRef,
    ]),
    selection: Schema.optionalKey(Schema.Never),
    attackAbility: Schema.optionalKey(Schema.Never),
    attackDamageType: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    kind: Schema.Literal("action"),
    subject: BattleReadyActionSubjectSchema,
  }),
]);
export type BattleReadyResponseSnapshot =
  typeof BattleReadyResponseSnapshotSchema.Type;

const noProcedureExecutionReferences =
  (): readonly BattleProcedureExecutionRef[] => [];

function battleActionSubjectProcedureRefs(
  subject: Extract<BattleSubject, { readonly tag: "action" }>,
): readonly BattleProcedureExecutionRef[] {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("action")({
      attack: (value) => [value.procedureRef],
      dash: noProcedureExecutionReferences,
      disengage: noProcedureExecutionReferences,
      dodge: noProcedureExecutionReferences,
      helpAttack: noProcedureExecutionReferences,
      helpAbilityCheck: noProcedureExecutionReferences,
      hide: noProcedureExecutionReferences,
      multiattack: (value) => [value.procedureRef],
      ready: noProcedureExecutionReferences,
      search: noProcedureExecutionReferences,
      grapple: noProcedureExecutionReferences,
      shove: noProcedureExecutionReferences,
      escapeGrapple: noProcedureExecutionReferences,
      escapeSpellRestraint: noProcedureExecutionReferences,
      shakeAwakeFromStagedCondition: noProcedureExecutionReferences,
      shakeAwakeFromAreaControl: noProcedureExecutionReferences,
      stanchWound: noProcedureExecutionReferences,
      studyPhantasm: noProcedureExecutionReferences,
      studyIllusoryImage: noProcedureExecutionReferences,
      detachCreature: noProcedureExecutionReferences,
      extinguishFire: noProcedureExecutionReferences,
      endMistCloudForm: noProcedureExecutionReferences,
      rollEnclosingBarrier: noProcedureExecutionReferences,
    }),
  );
}

function spellCastingProgressProcedureRefs(
  value: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "startSpellCasting" | "continueSpellCasting";
    }
  >,
): readonly BattleProcedureExecutionRef[] {
  return value.invocationRef === undefined
    ? [value.procedureRef]
    : [value.procedureRef, value.invocationRef.procedureRef];
}

function battleRuntimeCommandProcedureRefs(
  subject: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): readonly BattleProcedureExecutionRef[] {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      startTurn: noProcedureExecutionReferences,
      endTurn: noProcedureExecutionReferences,
      endConcentration: noProcedureExecutionReferences,
      endOngoingFeature: (value) => [value.procedureRef],
      endMistCloudFormWithBonusAction: noProcedureExecutionReferences,
      startSpellCasting: spellCastingProgressProcedureRefs,
      continueSpellCasting: spellCastingProgressProcedureRefs,
      move: noProcedureExecutionReferences,
      standFromProne: noProcedureExecutionReferences,
      dropProne: noProcedureExecutionReferences,
      mountCreature: noProcedureExecutionReferences,
      dismount: noProcedureExecutionReferences,
      moveMount: noProcedureExecutionReferences,
      directMount: noProcedureExecutionReferences,
      standMountFromProne: noProcedureExecutionReferences,
      saveToStayMounted: noProcedureExecutionReferences,
      takeStatBlockBonusAction: (value) => [value.procedureRef],
      shareRegainedHitPoints: noProcedureExecutionReferences,
      escapeGrappleWithMovement: noProcedureExecutionReferences,
      interactWithObject: noProcedureExecutionReferences,
      pickUpHeldWeapon: noProcedureExecutionReferences,
      pickUpWeaponToCarry: noProcedureExecutionReferences,
      changeWeaponAfterAttack: noProcedureExecutionReferences,
      consumeHeldPotion: noProcedureExecutionReferences,
      activateHeldItemCharge: noProcedureExecutionReferences,
      throwWornItemCharges: noProcedureExecutionReferences,
      throwWeaponAsBolt: noProcedureExecutionReferences,
      rollHeldItemDestruction: noProcedureExecutionReferences,
      changeWeaponGrip: noProcedureExecutionReferences,
      exchangeSpellSlotForFeatureUse: noProcedureExecutionReferences,
      releaseReadiedSpell: (value) => [value.procedureRef],
      releaseReadiedMovement: noProcedureExecutionReferences,
      reportReadyTrigger: noProcedureExecutionReferences,
      reportEmanationAuraMembers: (value) => [value.auraRef],
      reportLightExposure: noProcedureExecutionReferences,
      reportCreatureTypeWardedAreaOccupants: noProcedureExecutionReferences,
      creatureTypeWardedAreaCrossingSave: noProcedureExecutionReferences,
      reportSoundlessAreaOccupants: noProcedureExecutionReferences,
      reportIllusoryImageDiscerners: noProcedureExecutionReferences,
      releaseReadiedAction: noProcedureExecutionReferences,
      releaseReadiedAttack: (value) => [value.procedureRef],
      castTriggeredReactionSpell: (value) => [value.procedureRef],
      releaseGrapple: noProcedureExecutionReferences,
      opportunityAttack: (value) => [value.procedureRef],
      retaliationAttack: (value) => [value.procedureRef],
      retaliationDamage: (value) => [value.procedureRef],
      persistentAreaSaveConditionSave: noProcedureExecutionReferences,
      persistentAreaSaveConditionEscapeSave: noProcedureExecutionReferences,
      persistentAreaSaveCompositeSave: noProcedureExecutionReferences,
      persistentAreaSaveDamageSave: noProcedureExecutionReferences,
      endPersistentAreaSaveDamageForEnvironment: noProcedureExecutionReferences,
      endPersistentAreaSaveConditionEscapeForDeparture:
        noProcedureExecutionReferences,
      endPersistentAreaSaveConditionEscapeForAreaRemoval:
        noProcedureExecutionReferences,
      directionalPersistentAreaSave: noProcedureExecutionReferences,
      directionalPersistentAreaDirectionChange: noProcedureExecutionReferences,
      movableZoneSave: noProcedureExecutionReferences,
      persistentAreaSaveDamageExit: noProcedureExecutionReferences,
      movableZoneReposition: noProcedureExecutionReferences,
      movableZoneRam: noProcedureExecutionReferences,
      releaseSpellCreatedHeldObject: noProcedureExecutionReferences,
      protectionRelevantEffectSave: noProcedureExecutionReferences,
      creatureTypeProtectionConditionAttempt: noProcedureExecutionReferences,
      creatureTypeProtectionPossessionAttempt: noProcedureExecutionReferences,
      endPersistentAreaTraitForEnvironment: noProcedureExecutionReferences,
      endBurningForEnvironment: noProcedureExecutionReferences,
      dealPhantasmDamage: noProcedureExecutionReferences,
      orderSummonedCreatures: noProcedureExecutionReferences,
      moveIllusoryImage: noProcedureExecutionReferences,
      detachFromCreature: noProcedureExecutionReferences,
      endAttachment: noProcedureExecutionReferences,
      linkedDefenseResistanceDamageShareSeparation:
        noProcedureExecutionReferences,
      completeSuggestedActivity: noProcedureExecutionReferences,
      fixedCostMovementReplacement: noProcedureExecutionReferences,
      grantedAreaSaveDamageAction: noProcedureExecutionReferences,
      replaceSelfTransformationMode: noProcedureExecutionReferences,
      executeCompelledGrovel: noProcedureExecutionReferences,
      executeCompelledDrop: noProcedureExecutionReferences,
      executeCompelledApproach: noProcedureExecutionReferences,
      executeCompelledFlee: noProcedureExecutionReferences,
      designateDirectedMove: noProcedureExecutionReferences,
      executeDirectedMove: noProcedureExecutionReferences,
      controlledVerticalSuspensionAltitudeControl:
        noProcedureExecutionReferences,
      resolveFallDamageLanding: noProcedureExecutionReferences,
      resolveGrantedFlightEnd: noProcedureExecutionReferences,
      resolveMeleeHitRetaliatoryDamage: noProcedureExecutionReferences,
      creatureFalls: noProcedureExecutionReferences,
    }),
  );
}

export function battleSubjectProcedureRefs(
  subject: BattleSubject,
): readonly BattleProcedureExecutionRef[] {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("tag")({
      action: battleActionSubjectProcedureRefs,
      companionAttack: (value) => [value.procedureRef],
      bonusAction: (value) => [value.procedureRef],
      attackActionOffHandAttack: (value) => [value.procedureRef],
      bonusActionStandardAction: (value) => [value.procedureRef],
      monkFocusOption: (value) => [value.procedureRef],
      monkFocusFlurryOfBlowsStrike: (value) => [
        value.focusProcedureRef,
        value.procedureRef,
      ],
      actionSpell: (value) => [value.procedureRef],
      bonusActionSpell: (value) => [value.procedureRef],
      bonusActionDashSpell: (value) => [value.procedureRef],
      unitFeature: (value) => [value.procedureRef],
      unitFeatureHeldWeaponActivation: (value) => [value.procedureRef],
      druidWildShape: (value) => [value.procedureRef],
      companionLifecycle: noProcedureExecutionReferences,
      spawnedCompanionSharedSenses: noProcedureExecutionReferences,
      spawnedCompanionTouchSpellProxy: (value) => [value.procedureRef],
      runtimeCommand: battleRuntimeCommandProcedureRefs,
    }),
  );
}

export function battleSubjectProcedureRefsBelongToOwners(
  subject: BattleSubject,
): boolean {
  const runtimeRequestOwner = (
    value: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
  ): CombatantId =>
    Match.value(value).pipe(
      Match.discriminatorsExhaustive("command")({
        startTurn: (v) => v.actorId,
        endTurn: (v) => v.actorId,
        endConcentration: (v) => v.actorId,
        endOngoingFeature: (v) => v.actorId,
        endMistCloudFormWithBonusAction: (v) => v.actorId,
        startSpellCasting: (v) => v.actorId,
        continueSpellCasting: (v) => v.actorId,
        move: (v) => v.actorId,
        standFromProne: (v) => v.actorId,
        dropProne: (v) => v.actorId,
        mountCreature: (v) => v.actorId,
        dismount: (v) => v.actorId,
        moveMount: (v) => v.actorId,
        directMount: (v) => v.actorId,
        standMountFromProne: (v) => v.actorId,
        saveToStayMounted: (v) => v.actorId,
        takeStatBlockBonusAction: (v) => v.mountId ?? v.actorId,
        shareRegainedHitPoints: (v) => v.actorId,
        escapeGrappleWithMovement: (v) => v.actorId,
        interactWithObject: (v) => v.actorId,
        pickUpHeldWeapon: (v) => v.actorId,
        pickUpWeaponToCarry: (v) => v.actorId,
        changeWeaponAfterAttack: (v) => v.actorId,
        consumeHeldPotion: (v) => v.actorId,
        activateHeldItemCharge: (v) => v.actorId,
        throwWornItemCharges: (v) => v.actorId,
        throwWeaponAsBolt: (v) => v.actorId,
        rollHeldItemDestruction: (v) => v.actorId,
        changeWeaponGrip: (v) => v.actorId,
        exchangeSpellSlotForFeatureUse: (v) => v.actorId,
        releaseReadiedSpell: (v) => v.readiedSpellCasterId,
        releaseReadiedMovement: (v) => v.actorId,
        reportReadyTrigger: (v) => v.actorId,
        reportEmanationAuraMembers: (v) => v.originId,
        reportLightExposure: (v) => v.creatureId,
        reportCreatureTypeWardedAreaOccupants: (v) => v.effectOwnerId,
        creatureTypeWardedAreaCrossingSave: (v) => v.actorId,
        reportSoundlessAreaOccupants: (v) => v.effectOwnerId,
        reportIllusoryImageDiscerners: (v) => v.effectOwnerId,
        releaseReadiedAction: (v) => v.actorId,
        releaseReadiedAttack: (v) => v.reactorId,
        castTriggeredReactionSpell: (v) => v.reactorId,
        releaseGrapple: (v) => v.actorId,
        opportunityAttack: (v) => v.reactorId,
        retaliationAttack: (v) => v.reactorId,
        retaliationDamage: (v) => v.reactorId,
        persistentAreaSaveConditionSave: (v) => v.actorId,
        persistentAreaSaveConditionEscapeSave: (v) => v.actorId,
        persistentAreaSaveCompositeSave: (v) => v.actorId,
        persistentAreaSaveDamageSave: (v) => v.actorId,
        endPersistentAreaSaveDamageForEnvironment: (v) => v.actorId,
        endPersistentAreaSaveConditionEscapeForDeparture: (v) => v.actorId,
        endPersistentAreaSaveConditionEscapeForAreaRemoval: (v) => v.actorId,
        directionalPersistentAreaSave: (v) => v.actorId,
        directionalPersistentAreaDirectionChange: (v) => v.actorId,
        movableZoneSave: (v) => v.actorId,
        persistentAreaSaveDamageExit: (v) => v.actorId,
        movableZoneReposition: (v) => v.actorId,
        movableZoneRam: (v) => v.actorId,
        releaseSpellCreatedHeldObject: (v) => v.actorId,
        protectionRelevantEffectSave: (v) => v.actorId,
        creatureTypeProtectionConditionAttempt: (v) => v.actorId,
        creatureTypeProtectionPossessionAttempt: (v) => v.actorId,
        endPersistentAreaTraitForEnvironment: (v) => v.actorId,
        endBurningForEnvironment: (v) => v.actorId,
        dealPhantasmDamage: (v) => v.actorId,
        orderSummonedCreatures: (v) => v.actorId,
        moveIllusoryImage: (v) => v.actorId,
        detachFromCreature: (v) => v.actorId,
        endAttachment: (v) => v.actorId,
        linkedDefenseResistanceDamageShareSeparation: (v) => v.actorId,
        completeSuggestedActivity: (v) => v.actorId,
        fixedCostMovementReplacement: (v) => v.actorId,
        grantedAreaSaveDamageAction: (v) => v.actorId,
        replaceSelfTransformationMode: (v) => v.actorId,
        executeCompelledGrovel: (v) => v.actorId,
        executeCompelledDrop: (v) => v.actorId,
        executeCompelledApproach: (v) => v.actorId,
        executeCompelledFlee: (v) => v.actorId,
        designateDirectedMove: (v) => v.actorId,
        executeDirectedMove: (v) => v.actorId,
        controlledVerticalSuspensionAltitudeControl: (v) => v.actorId,
        resolveFallDamageLanding: (v) => v.targetId,
        resolveGrantedFlightEnd: (v) => v.targetId,
        resolveMeleeHitRetaliatoryDamage: (v) => v.retaliatorId,
        creatureFalls: (v) => v.fallingCreatureId,
      }),
    );
  const ownerId = Match.value(subject).pipe(
    Match.discriminatorsExhaustive("tag")({
      action: (value) => value.actorId,
      companionAttack: (value) => value.familiarId,
      bonusAction: (value) => value.actorId,
      attackActionOffHandAttack: (value) => value.actorId,
      bonusActionStandardAction: (value) => value.actorId,
      monkFocusOption: (value) => value.actorId,
      monkFocusFlurryOfBlowsStrike: (value) => value.actorId,
      actionSpell: (value) => value.actorId,
      bonusActionSpell: (value) => value.actorId,
      bonusActionDashSpell: (value) => value.actorId,
      unitFeature: (value) => value.actorId,
      unitFeatureHeldWeaponActivation: (value) => value.actorId,
      druidWildShape: (value) => value.actorId,
      companionLifecycle: (value) => value.actorId,
      spawnedCompanionSharedSenses: (value) => value.actorId,
      spawnedCompanionTouchSpellProxy: (value) => value.actorId,
      runtimeCommand: runtimeRequestOwner,
    }),
  );
  return battleSubjectProcedureRefs(subject).every((procedureRef) =>
    battleProcedureExecutionRefBelongsToCombatant(procedureRef, ownerId),
  );
}

export type BattleSubjectBoundExecutionReference =
  | {
      readonly kind: "activeEffect";
      readonly ownerId: CombatantId;
      readonly effectRef: BattleEffectExecutionRef;
    }
  | {
      readonly kind: "activeEffectOccurrence";
      readonly effectRef: BattleEffectExecutionRef;
    }
  | {
      readonly kind: "statBlockScope";
      readonly ownerId: CombatantId;
      readonly scopeRef: BattleStatBlockExecutionScopeRef;
    };

const noBoundExecutionReferences =
  (): readonly BattleSubjectBoundExecutionReference[] => [];

const actorActiveEffectReference = ({
  actorId,
  effectRef,
}: {
  readonly actorId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
}): readonly BattleSubjectBoundExecutionReference[] => [
  { kind: "activeEffect", ownerId: actorId, effectRef },
];

const targetActiveEffectReference = ({
  targetId,
  effectRef,
}: {
  readonly targetId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
}): readonly BattleSubjectBoundExecutionReference[] => [
  { kind: "activeEffect", ownerId: targetId, effectRef },
];

const ownedActiveEffectReference = ({
  effectOwnerId,
  effectRef,
}: {
  readonly effectOwnerId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
}): readonly BattleSubjectBoundExecutionReference[] => [
  { kind: "activeEffect", ownerId: effectOwnerId, effectRef },
];

function battleActionSubjectBoundExecutionReferences(
  subject: Extract<BattleSubject, { readonly tag: "action" }>,
): readonly BattleSubjectBoundExecutionReference[] {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("action")({
      attack: noBoundExecutionReferences,
      dash: noBoundExecutionReferences,
      disengage: noBoundExecutionReferences,
      dodge: noBoundExecutionReferences,
      helpAttack: noBoundExecutionReferences,
      helpAbilityCheck: noBoundExecutionReferences,
      hide: noBoundExecutionReferences,
      multiattack: noBoundExecutionReferences,
      ready: noBoundExecutionReferences,
      search: noBoundExecutionReferences,
      grapple: noBoundExecutionReferences,
      shove: noBoundExecutionReferences,
      escapeGrapple: noBoundExecutionReferences,
      escapeSpellRestraint: targetActiveEffectReference,
      shakeAwakeFromStagedCondition: noBoundExecutionReferences,
      shakeAwakeFromAreaControl: noBoundExecutionReferences,
      stanchWound: targetActiveEffectReference,
      studyPhantasm: actorActiveEffectReference,
      studyIllusoryImage: ownedActiveEffectReference,
      detachCreature: targetActiveEffectReference,
      extinguishFire: noBoundExecutionReferences,
      endMistCloudForm: noBoundExecutionReferences,
      rollEnclosingBarrier: noBoundExecutionReferences,
    }),
  );
}

function battleBonusActionStandardActionBoundExecutionReferences(
  subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionStandardAction" }
  >,
): readonly BattleSubjectBoundExecutionReference[] {
  return subject.sourceEffectRef === undefined
    ? []
    : [
        {
          kind: "activeEffect",
          ownerId: subject.actorId,
          effectRef: subject.sourceEffectRef,
        },
      ];
}

function battleDruidWildShapeBoundExecutionReferences(
  subject: Extract<BattleSubject, { readonly tag: "druidWildShape" }>,
): readonly BattleSubjectBoundExecutionReference[] {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("action")({
      assumeForm: (value) => [
        {
          kind: "statBlockScope" as const,
          ownerId: value.actorId,
          scopeRef: value.formExecutionRef,
        },
      ],
      dismiss: noBoundExecutionReferences,
    }),
  );
}

function battleRuntimeCommandBoundExecutionReferences(
  subject: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): readonly BattleSubjectBoundExecutionReference[] {
  const targetEffect = (value: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
  }): readonly BattleSubjectBoundExecutionReference[] => [
    {
      kind: "activeEffect",
      ownerId: value.targetId,
      effectRef: value.effectRef,
    },
  ];
  const activeEffectOccurrence = (value: {
    readonly effectRef: BattleEffectExecutionRef;
  }): readonly BattleSubjectBoundExecutionReference[] => [
    { kind: "activeEffectOccurrence", effectRef: value.effectRef },
  ];
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      startTurn: noBoundExecutionReferences,
      endTurn: noBoundExecutionReferences,
      endConcentration: noBoundExecutionReferences,
      endOngoingFeature: noBoundExecutionReferences,
      endMistCloudFormWithBonusAction: noBoundExecutionReferences,
      startSpellCasting: noBoundExecutionReferences,
      continueSpellCasting: noBoundExecutionReferences,
      move: noBoundExecutionReferences,
      standFromProne: noBoundExecutionReferences,
      dropProne: noBoundExecutionReferences,
      mountCreature: noBoundExecutionReferences,
      dismount: noBoundExecutionReferences,
      moveMount: noBoundExecutionReferences,
      directMount: noBoundExecutionReferences,
      standMountFromProne: noBoundExecutionReferences,
      saveToStayMounted: noBoundExecutionReferences,
      takeStatBlockBonusAction: noBoundExecutionReferences,
      shareRegainedHitPoints: noBoundExecutionReferences,
      escapeGrappleWithMovement: noBoundExecutionReferences,
      interactWithObject: noBoundExecutionReferences,
      pickUpHeldWeapon: noBoundExecutionReferences,
      pickUpWeaponToCarry: noBoundExecutionReferences,
      changeWeaponAfterAttack: noBoundExecutionReferences,
      consumeHeldPotion: noBoundExecutionReferences,
      activateHeldItemCharge: noBoundExecutionReferences,
      throwWornItemCharges: noBoundExecutionReferences,
      throwWeaponAsBolt: noBoundExecutionReferences,
      rollHeldItemDestruction: noBoundExecutionReferences,
      changeWeaponGrip: noBoundExecutionReferences,
      exchangeSpellSlotForFeatureUse: noBoundExecutionReferences,
      releaseReadiedSpell: noBoundExecutionReferences,
      releaseReadiedMovement: noBoundExecutionReferences,
      reportReadyTrigger: noBoundExecutionReferences,
      reportEmanationAuraMembers: noBoundExecutionReferences,
      reportLightExposure: noBoundExecutionReferences,
      reportCreatureTypeWardedAreaOccupants: ownedActiveEffectReference,
      creatureTypeWardedAreaCrossingSave: activeEffectOccurrence,
      reportSoundlessAreaOccupants: ownedActiveEffectReference,
      reportIllusoryImageDiscerners: ownedActiveEffectReference,
      releaseReadiedAction: noBoundExecutionReferences,
      releaseReadiedAttack: noBoundExecutionReferences,
      castTriggeredReactionSpell: noBoundExecutionReferences,
      releaseGrapple: noBoundExecutionReferences,
      opportunityAttack: noBoundExecutionReferences,
      retaliationAttack: noBoundExecutionReferences,
      retaliationDamage: noBoundExecutionReferences,
      persistentAreaSaveConditionSave: activeEffectOccurrence,
      persistentAreaSaveConditionEscapeSave: activeEffectOccurrence,
      persistentAreaSaveCompositeSave: (value) =>
        activeEffectOccurrence(value.areaMembershipTrigger),
      persistentAreaSaveDamageSave: (value) =>
        activeEffectOccurrence(value.areaMembershipTrigger),
      endPersistentAreaSaveDamageForEnvironment: ownedActiveEffectReference,
      endPersistentAreaSaveConditionEscapeForDeparture: activeEffectOccurrence,
      endPersistentAreaSaveConditionEscapeForAreaRemoval:
        activeEffectOccurrence,
      directionalPersistentAreaSave: activeEffectOccurrence,
      directionalPersistentAreaDirectionChange: activeEffectOccurrence,
      movableZoneSave: activeEffectOccurrence,
      persistentAreaSaveDamageExit: activeEffectOccurrence,
      movableZoneReposition: activeEffectOccurrence,
      movableZoneRam: activeEffectOccurrence,
      releaseSpellCreatedHeldObject: actorActiveEffectReference,
      protectionRelevantEffectSave: actorActiveEffectReference,
      creatureTypeProtectionConditionAttempt: noBoundExecutionReferences,
      creatureTypeProtectionPossessionAttempt: noBoundExecutionReferences,
      endPersistentAreaTraitForEnvironment: noBoundExecutionReferences,
      endBurningForEnvironment: noBoundExecutionReferences,
      dealPhantasmDamage: noBoundExecutionReferences,
      orderSummonedCreatures: noBoundExecutionReferences,
      moveIllusoryImage: activeEffectOccurrence,
      detachFromCreature: targetEffect,
      endAttachment: targetEffect,
      linkedDefenseResistanceDamageShareSeparation: targetEffect,
      completeSuggestedActivity: targetEffect,
      fixedCostMovementReplacement: actorActiveEffectReference,
      grantedAreaSaveDamageAction: actorActiveEffectReference,
      replaceSelfTransformationMode: actorActiveEffectReference,
      executeCompelledGrovel: actorActiveEffectReference,
      executeCompelledDrop: actorActiveEffectReference,
      executeCompelledApproach: actorActiveEffectReference,
      executeCompelledFlee: actorActiveEffectReference,
      designateDirectedMove: noBoundExecutionReferences,
      executeDirectedMove: actorActiveEffectReference,
      controlledVerticalSuspensionAltitudeControl: targetEffect,
      resolveFallDamageLanding: noBoundExecutionReferences,
      resolveGrantedFlightEnd: noBoundExecutionReferences,
      resolveMeleeHitRetaliatoryDamage: noBoundExecutionReferences,
      creatureFalls: noBoundExecutionReferences,
    }),
  );
}

export function battleSubjectBoundExecutionReferences(
  subject: BattleSubject,
): readonly BattleSubjectBoundExecutionReference[] {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("tag")({
      action: battleActionSubjectBoundExecutionReferences,
      companionAttack: noBoundExecutionReferences,
      bonusAction: noBoundExecutionReferences,
      attackActionOffHandAttack: noBoundExecutionReferences,
      bonusActionStandardAction:
        battleBonusActionStandardActionBoundExecutionReferences,
      monkFocusOption: noBoundExecutionReferences,
      monkFocusFlurryOfBlowsStrike: noBoundExecutionReferences,
      actionSpell: noBoundExecutionReferences,
      bonusActionSpell: noBoundExecutionReferences,
      bonusActionDashSpell: noBoundExecutionReferences,
      unitFeature: noBoundExecutionReferences,
      unitFeatureHeldWeaponActivation: noBoundExecutionReferences,
      druidWildShape: battleDruidWildShapeBoundExecutionReferences,
      companionLifecycle: noBoundExecutionReferences,
      spawnedCompanionSharedSenses: noBoundExecutionReferences,
      spawnedCompanionTouchSpellProxy: noBoundExecutionReferences,
      runtimeCommand: battleRuntimeCommandBoundExecutionReferences,
    }),
  );
}

export type CharacterProcedureBattleSubject = Extract<
  BattleSubject,
  {
    readonly tag:
      | "actionSpell"
      | "bonusActionSpell"
      | "bonusActionDashSpell"
      | "spawnedCompanionTouchSpellProxy"
      | "unitFeature"
      | "unitFeatureHeldWeaponActivation"
      | "druidWildShape"
      | "bonusActionStandardAction"
      | "monkFocusOption";
  }
>;

export function isCharacterProcedureBattleSubject(
  subject: BattleSubject,
): subject is CharacterProcedureBattleSubject {
  return (
    subject.tag === "actionSpell" ||
    subject.tag === "bonusActionSpell" ||
    subject.tag === "bonusActionDashSpell" ||
    subject.tag === "spawnedCompanionTouchSpellProxy" ||
    subject.tag === "unitFeature" ||
    subject.tag === "unitFeatureHeldWeaponActivation" ||
    subject.tag === "druidWildShape" ||
    subject.tag === "bonusActionStandardAction" ||
    subject.tag === "monkFocusOption"
  );
}

export type BattleReadyTriggerReportSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "reportReadyTrigger";
  }
>;

export function isBattleReadyTriggerReportSubject(
  subject: BattleSubject,
): subject is BattleReadyTriggerReportSubject {
  return (
    subject.tag === "runtimeCommand" && subject.command === "reportReadyTrigger"
  );
}

export type ActionHideSubject = {
  readonly tag: "action";
  readonly actorId: CombatantId;
  readonly action: "hide";
};
export type ActionSearchSubject = {
  readonly tag: "action";
  readonly actorId: CombatantId;
  readonly action: "search";
};
export type BonusActionStandardActionSubject = {
  readonly tag: "bonusActionStandardAction";
  readonly actorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
} & (
  | {
      readonly action: "dash";
      readonly speedKind: BattleMovementSpeedKind;
    }
  | {
      readonly action: "disengage" | "hide";
    }
);
export type MonkFocusOptionSubject = Extract<
  BattleSubject,
  { readonly tag: "monkFocusOption" }
>;
export type MonkFocusFlurryOfBlowsStrikeSubject = Extract<
  BattleSubject,
  { readonly tag: "monkFocusFlurryOfBlowsStrike" }
>;

export function battleSubjectForReplay<const Subject extends BattleSubject>(
  subject: Subject,
): Subject {
  return subject;
}

/**
 * The Light property's extra attack, made as a Bonus Action or, with Nick, as
 * part of the Attack action.
 */
export type OffHandExtraAttackSubjectShape =
  | { readonly tag: "attackActionOffHandAttack" }
  | { readonly tag: "bonusAction"; readonly action: "offHandAttack" };

/**
 * A character's attack beside the Attack action's own attacks: the Light
 * property's extra attack and the Martial Arts Bonus Unarmed Strike.
 */
export type CharacterExtraAttackSubjectShape =
  | OffHandExtraAttackSubjectShape
  | {
      readonly tag: "bonusAction";
      readonly action: "martialArtsUnarmedStrike";
    };

/** Whether the subject is the Light property's extra attack, by either route. */
export function isOffHandExtraAttackSubject<
  Subject extends { readonly tag: string },
>(
  subject: Subject,
): subject is Extract<Subject, OffHandExtraAttackSubjectShape> {
  return (
    subject.tag === "attackActionOffHandAttack" ||
    bonusActionSubjectIs(subject, "offHandAttack")
  );
}

/** Whether the subject is a character's extra attack (see the shape above). */
export function isCharacterExtraAttackSubject<
  Subject extends { readonly tag: string },
>(
  subject: Subject,
): subject is Extract<Subject, CharacterExtraAttackSubjectShape> {
  return (
    isOffHandExtraAttackSubject(subject) ||
    bonusActionSubjectIs(subject, "martialArtsUnarmedStrike")
  );
}

function bonusActionSubjectIs(
  subject: { readonly tag: string },
  action: string,
): boolean {
  return (
    subject.tag === "bonusAction" &&
    "action" in subject &&
    subject.action === action
  );
}

export function sameBattleSubject(
  left: BattleSubject,
  right: BattleSubject,
): boolean {
  return battleSubjectIdentityKey(left) === battleSubjectIdentityKey(right);
}

/**
 * A key equal for two subjects exactly when {@link sameBattleSubject} holds,
 * for deduplicating many subjects without comparing each pair.
 */
export function battleSubjectIdentityKey(subject: BattleSubject): string {
  return battleSubjectKey(battleSubjectForReplay(subject));
}

function spellSubjectModeKey(mode: SpellSubjectMode): readonly unknown[] {
  return Match.value(mode).pipe(
    Match.discriminatorsExhaustive("tag")({
      cast: ({ tag }) => [tag],
      ready: ({ tag, trigger }) => [tag, trigger],
      repeatSiphon: ({ tag, turn }) => [tag, turn.actorId, turn.round],
    }),
  );
}

function spellMetamagicSelectionKey(
  selections:
    | readonly {
        readonly effectKind: CharacterBattleMetamagicEffectKind;
        readonly targetDamageType?: DamageType;
      }[]
    | undefined,
): readonly unknown[] {
  return selections === undefined
    ? []
    : [...selections]
        .map((selection) => [
          selection.effectKind,
          selection.targetDamageType ?? null,
        ])
        .sort(([left], [right]) => String(left).localeCompare(String(right)));
}

function battleSubjectKey(subject: BattleSubject): string {
  return Match.value(subject).pipe(
    Match.when(
      { tag: "action", action: "shakeAwakeFromStagedCondition" },
      (action) => JSON.stringify([action.tag, action.actorId, action.action]),
    ),
    Match.when(
      { tag: "action", action: "shakeAwakeFromAreaControl" },
      (action) => JSON.stringify([action.tag, action.actorId, action.action]),
    ),
    Match.when({ tag: "action", action: "shove" }, (action) =>
      JSON.stringify([
        action.tag,
        action.actorId,
        action.action,
        "weaponChange" in action ? (action.weaponChange ?? null) : null,
      ]),
    ),
    Match.when({ tag: "bonusActionDashSpell" }, (spell) =>
      JSON.stringify([
        spell.tag,
        spell.actorId,
        spell.procedureRef,
        spellSubjectModeKey(spell.mode),
        spell.speedKind,
      ]),
    ),
    Match.when({ tag: "bonusAction", action: "offHandAttack" }, (action) =>
      JSON.stringify([
        action.tag,
        action.actorId,
        action.action,
        attackExecutionSelectionKey(action),
      ]),
    ),
    Match.when({ tag: "attackActionOffHandAttack" }, (attack) =>
      JSON.stringify([
        attack.tag,
        attack.actorId,
        attackExecutionSelectionKey(attack),
      ]),
    ),
    Match.when(
      { tag: "bonusAction", action: "martialArtsUnarmedStrike" },
      (action) =>
        JSON.stringify([
          action.tag,
          action.actorId,
          action.action,
          attackExecutionSelectionKey(action),
        ]),
    ),
    Match.when({ tag: "monkFocusOption" }, (option) =>
      JSON.stringify([
        option.tag,
        option.actorId,
        option.procedureRef,
        option.option,
        "mode" in option ? option.mode : null,
        "speedKind" in option ? option.speedKind : null,
      ]),
    ),
    Match.when({ tag: "monkFocusFlurryOfBlowsStrike" }, (strike) =>
      JSON.stringify([
        strike.tag,
        strike.actorId,
        strike.focusProcedureRef,
        strike.procedureRef,
        ...(strike.attackDamageType === undefined
          ? []
          : [strike.attackDamageType]),
      ]),
    ),
    Match.when({ tag: "druidWildShape" }, (wildShape) =>
      JSON.stringify([
        wildShape.tag,
        wildShape.actorId,
        wildShape.procedureRef,
        wildShape.action,
        "formExecutionRef" in wildShape ? wildShape.formExecutionRef : null,
      ]),
    ),
    Match.when({ tag: "companionLifecycle" }, (companion) =>
      JSON.stringify([companion.tag, companion.actorId, companion.action]),
    ),
    Match.when({ tag: "spawnedCompanionSharedSenses" }, (sharedSenses) =>
      JSON.stringify([
        sharedSenses.tag,
        sharedSenses.actorId,
        sharedSenses.familiarId,
      ]),
    ),
    Match.when({ tag: "spawnedCompanionTouchSpellProxy" }, (spell) =>
      JSON.stringify([
        spell.tag,
        spell.actorId,
        spell.procedureRef,
        spell.companionId,
        spell.spellAction,
        spellSubjectModeKey(spell.mode),
        spellMetamagicSelectionKey(spell.metamagic),
      ]),
    ),
    Match.when({ tag: "unitFeatureHeldWeaponActivation" }, (activation) =>
      JSON.stringify([
        activation.tag,
        activation.actorId,
        activation.procedureRef,
        activation.weaponItemId,
      ]),
    ),
    Match.when({ tag: "companionAttack" }, (attack) =>
      JSON.stringify([
        attack.tag,
        attack.actorId,
        attack.familiarId,
        attack.procedureRef,
        statBlockAttackDamageSelectionKey(attack.statBlockDamageSelection),
        attack.statBlockAttackType ?? null,
      ]),
    ),
    Match.orElse((remainingSubject) =>
      Match.value(remainingSubject)
        .pipe(
          Match.when({ tag: "action", action: "attack" }, (attack) =>
            JSON.stringify([
              attack.tag,
              attack.actorId,
              attack.action,
              attackExecutionSelectionKey(attack),
              "weaponChange" in attack ? (attack.weaponChange ?? null) : null,
            ]),
          ),
          Match.when({ tag: "action", action: "dash" }, (action) =>
            JSON.stringify([
              action.tag,
              action.actorId,
              action.action,
              action.speedKind,
            ]),
          ),
          Match.when({ tag: "action", action: "disengage" }, (action) =>
            JSON.stringify([action.tag, action.actorId, action.action]),
          ),
          Match.when({ tag: "action", action: "dodge" }, (action) =>
            JSON.stringify([action.tag, action.actorId, action.action]),
          ),
          Match.when({ tag: "action", action: "helpAttack" }, (action) =>
            JSON.stringify([action.tag, action.actorId, action.action]),
          ),
          Match.when({ tag: "action", action: "helpAbilityCheck" }, (action) =>
            JSON.stringify([action.tag, action.actorId, action.action]),
          ),
          Match.when({ tag: "action", action: "hide" }, (action) =>
            JSON.stringify([action.tag, action.actorId, action.action]),
          ),
          Match.when({ tag: "action", action: "multiattack" }, (action) =>
            JSON.stringify([
              action.tag,
              action.actorId,
              action.action,
              action.procedureRef,
            ]),
          ),
          Match.when({ tag: "action", action: "ready" }, (action) =>
            JSON.stringify([action.tag, action.actorId, action.action]),
          ),
          Match.whenOr(
            { tag: "action", action: "search" },
            { tag: "action", action: "extinguishFire" },
            { tag: "action", action: "endMistCloudForm" },
            { tag: "action", action: "rollEnclosingBarrier" },
            (action) =>
              JSON.stringify([action.tag, action.actorId, action.action]),
          ),
          Match.when({ tag: "action", action: "grapple" }, (action) =>
            JSON.stringify([
              action.tag,
              action.actorId,
              action.action,
              "weaponChange" in action ? (action.weaponChange ?? null) : null,
            ]),
          ),
          Match.when({ tag: "action", action: "escapeGrapple" }, (action) =>
            JSON.stringify([
              action.tag,
              action.actorId,
              action.action,
              action.skill,
            ]),
          ),
          Match.whenOr(
            { tag: "action", action: "escapeSpellRestraint" },
            { tag: "action", action: "stanchWound" },
            { tag: "action", action: "detachCreature" },
            (action) =>
              JSON.stringify([
                action.tag,
                action.actorId,
                action.action,
                action.targetId,
                action.effectRef,
              ]),
          ),
          Match.when(
            { tag: "bonusAction", action: "statBlockActionOption" },
            (action) =>
              JSON.stringify([
                action.tag,
                action.actorId,
                action.action,
                action.procedureRef,
                action.standardAction,
              ]),
          ),
          Match.when({ tag: "action", action: "studyPhantasm" }, (action) =>
            JSON.stringify([
              action.tag,
              action.actorId,
              action.action,
              action.effectRef,
            ]),
          ),
          Match.when(
            { tag: "action", action: "studyIllusoryImage" },
            (action) =>
              JSON.stringify([
                action.tag,
                action.actorId,
                action.action,
                action.effectOwnerId,
                action.effectRef,
              ]),
          ),
          Match.when({ tag: "bonusActionStandardAction" }, (action) =>
            JSON.stringify([
              action.tag,
              action.actorId,
              action.procedureRef,
              action.action,
              "speedKind" in action ? action.speedKind : null,
            ]),
          ),
          Match.when({ tag: "actionSpell" }, (spell) =>
            JSON.stringify([
              spell.tag,
              spell.actorId,
              spell.procedureRef,
              spellSubjectModeKey(spell.mode),
              spellMetamagicSelectionKey(spell.metamagic),
            ]),
          ),
          Match.when({ tag: "bonusActionSpell" }, (spell) =>
            JSON.stringify([
              spell.tag,
              spell.actorId,
              spell.procedureRef,
              spellSubjectModeKey(spell.mode),
              spellMetamagicSelectionKey(spell.metamagic),
            ]),
          ),
          Match.when({ tag: "unitFeature" }, (feature) =>
            JSON.stringify([
              feature.tag,
              feature.actorId,
              feature.procedureRef,
            ]),
          ),
        )
        .pipe(
          Match.when(
            { tag: "runtimeCommand", command: "activateHeldItemCharge" },
            (command) =>
              JSON.stringify([
                command.tag,
                command.actorId,
                command.command,
                command.instanceId,
                command.activationId,
              ]),
          ),
          Match.when(
            { tag: "runtimeCommand", command: "throwWeaponAsBolt" },
            (command) =>
              JSON.stringify([
                command.tag,
                command.actorId,
                command.command,
                command.weaponObjectId,
              ]),
          ),
          Match.when(
            { tag: "runtimeCommand", command: "throwWornItemCharges" },
            (command) =>
              JSON.stringify([
                command.tag,
                command.actorId,
                command.command,
                command.instanceId,
                command.charges,
              ]),
          ),
          Match.when(
            {
              tag: "runtimeCommand",
              command: "exchangeSpellSlotForFeatureUse",
            },
            (command) =>
              JSON.stringify([
                command.tag,
                command.actorId,
                command.command,
                command.resourcePoolRef,
                command.spellSlotPool,
                command.spellSlotLevel,
              ]),
          ),
          Match.when(
            {
              tag: "runtimeCommand",
              command: Match.is("consumeHeldPotion", "rollHeldItemDestruction"),
            },
            (command) =>
              JSON.stringify([
                command.tag,
                command.actorId,
                command.command,
                command.instanceId,
              ]),
          ),
          Match.when({ tag: "runtimeCommand" }, (command) =>
            JSON.stringify([
              command.tag,
              command.actorId,
              command.command,
              ...runtimeCommandReferenceKey(command),
              "procedureRef" in command ? command.procedureRef : null,
              "attackAbility" in command
                ? (command.attackAbility ?? null)
                : null,
              "attackDamageType" in command
                ? (command.attackDamageType ?? null)
                : null,
              "sourceCombatantId" in command ? command.sourceCombatantId : null,
              "condition" in command ? command.condition : null,
              "mode" in command ? command.mode : null,
              "naturalWeaponDamageType" in command
                ? command.naturalWeaponDamageType
                : null,
              "areaId" in command ? command.areaId : null,
              runtimeCommandEffectOccurrenceKey(command),
              "trigger" in command ? command.trigger : null,
              runtimeCommandAreaMembershipTrigger(command),
              "relevantEffect" in command ? command.relevantEffect : null,
              directedMoveRouteKey(command),
            ]),
          ),
          Match.exhaustive,
        ),
    ),
  );
}

/** The creatures and the objects a runtime command refers to. */
function runtimeCommandReferenceKey(
  command: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): readonly (string | null)[] {
  return [
    "readiedSpellCasterId" in command ? command.readiedSpellCasterId : null,
    "readiedMovementActorId" in command ? command.readiedMovementActorId : null,
    "readiedActorId" in command ? command.readiedActorId : null,
    "targetId" in command ? command.targetId : null,
    directedMountKey(command),
    "reactorId" in command ? command.reactorId : null,
    "objectId" in command ? command.objectId : null,
    "weaponChange" in command ? JSON.stringify(command.weaponChange) : null,
  ];
}

function directedMountKey(
  command: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): CombatantId | null {
  return "mountId" in command ? (command.mountId ?? null) : null;
}

function directedMoveRouteKey(
  command: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): string | null {
  return "route" in command ? command.route : null;
}

function runtimeCommandEffectOccurrenceKey(
  command: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): BattleEffectExecutionRef | null {
  return "effectRef" in command ? command.effectRef : null;
}

function runtimeCommandAreaMembershipTrigger(
  command: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
): string | null {
  return "areaMembershipTrigger" in command
    ? JSON.stringify(command.areaMembershipTrigger)
    : null;
}
