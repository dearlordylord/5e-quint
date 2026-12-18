import { Schema } from "effect";
import {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
  CombatantId,
  BattleStatBlockExecutionScopeRef,
  type StatBlockSpellInvocationRef,
} from "./identity.ts";
export declare const BATTLE_SUBJECT_ACTIONS: readonly [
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
];
export type BattleSubjectAction = (typeof BATTLE_SUBJECT_ACTIONS)[number];
/**
 * The skills of the check a Grappled creature makes to escape: "a Strength
 * (Athletics) or Dexterity (Acrobatics) check against the grapple's escape DC"
 * (SRD 5.2.1 Grappling, "Ending a Grapple"). The escaper chooses one.
 */
export declare const ESCAPE_GRAPPLE_SKILLS: readonly [
  "athletics",
  "acrobatics",
];
export type EscapeGrappleSkill = (typeof ESCAPE_GRAPPLE_SKILLS)[number];
/** How each escape skill is named in labels. */
export declare const ESCAPE_GRAPPLE_SKILL_NAMES: {
  readonly athletics: "Athletics";
  readonly acrobatics: "Acrobatics";
};
export declare const BATTLE_SUBJECT_BONUS_ACTIONS: readonly [
  "offHandAttack",
  "martialArtsUnarmedStrike",
  "statBlockActionOption",
];
export type BattleSubjectBonusAction =
  (typeof BATTLE_SUBJECT_BONUS_ACTIONS)[number];
/**
 * The hand slots of a character's loadout a weapon goes in: the main hand,
 * held with the loadout's grip, or the off hand.
 */
export declare const LOADOUT_WEAPON_SLOTS: readonly ["mainWeapon", "offWeapon"];
export type LoadoutWeaponSlot = (typeof LOADOUT_WEAPON_SLOTS)[number];
/**
 * The one weapon an Attack action attack equips or unequips: equip draws a
 * carried weapon the character owns, or picks a fallen one up, into a hand
 * slot; stow sheathes or stows a held one, and drop lets a held one fall.
 */
export declare const AttackWeaponChangeSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"equip">;
      readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
      readonly slot: Schema.Literals<readonly ["mainWeapon", "offWeapon"]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"stow">;
      readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"drop">;
      readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
    }>,
  ]
>;
export type AttackWeaponChange = typeof AttackWeaponChangeSchema.Type;
/**
 * When a readied Attack's one weapon change happens: right before the attack
 * or right after it ("Attack [Action]": "You do so either before or after the
 * attack").
 */
export declare const READIED_ATTACK_WEAPON_CHANGE_TIMINGS: readonly [
  "beforeAttack",
  "afterAttack",
];
/**
 * The one weapon change a readied Attack carries when its reactor releases
 * it, and whether it comes before or after the attack.
 */
export declare const ReadiedAttackWeaponChangeSchema: Schema.Struct<{
  readonly timing: Schema.Literals<readonly ["beforeAttack", "afterAttack"]>;
  readonly change: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"equip">;
        readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
        readonly slot: Schema.Literals<readonly ["mainWeapon", "offWeapon"]>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"stow">;
        readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"drop">;
        readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
      }>,
    ]
  >;
}>;
export type ReadiedAttackWeaponChange =
  typeof ReadiedAttackWeaponChangeSchema.Type;
/** Whether two readied Attack releases carry the same weapon change, if any. */
export declare function readiedAttackWeaponChangesEqual(
  left: ReadiedAttackWeaponChange | undefined,
  right: ReadiedAttackWeaponChange | undefined,
): boolean;
export declare const BATTLE_RUNTIME_COMMANDS: readonly [
  "startTurn",
  "endTurn",
  "endConcentration",
  "endOngoingFeature",
  "startSpellCasting",
  "continueSpellCasting",
  "move",
  "standFromProne",
  "dropProne",
  "interactWithObject",
  "pickUpHeldWeapon",
  "pickUpWeaponToCarry",
  "changeWeaponAfterAttack",
  "consumeHeldHealingPotion",
  "activateHeldItemCharge",
  "changeWeaponGrip",
  "releaseReadiedSpell",
  "releaseReadiedMovement",
  "reportReadyTrigger",
  "reportEmanationAuraMembers",
  "releaseReadiedAction",
  "releaseReadiedAttack",
  "castTriggeredReactionSpell",
  "releaseGrapple",
  "opportunityAttack",
  "retaliationAttack",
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
  "linkedDefenseResistanceDamageShareSeparation",
  "fixedCostMovementReplacement",
  "grantedAreaSaveDamageAction",
  "replaceSelfTransformationMode",
  "executeCompelledGrovel",
  "executeCompelledDrop",
  "executeCompelledApproach",
  "executeCompelledFlee",
  "controlledVerticalSuspensionAltitudeControl",
  "resolveGrantedFlightEnd",
  "resolveFallDamageLanding",
  "creatureFalls",
];
export type BattleRuntimeCommand = (typeof BATTLE_RUNTIME_COMMANDS)[number];
export {
  BATTLE_MOVEMENT_SPEED_KINDS,
  BATTLE_SPECIAL_SPEED_KINDS,
  type BattleMovementSpeedKind,
  type BattleSpecialSpeedKind,
} from "./active-effect/execution-vocabulary.ts";
import { type BattleMovementSpeedKind } from "./active-effect/execution-vocabulary.ts";
export declare const MONK_FOCUS_PATIENT_DEFENSE_MODES: readonly [
  "freeDisengage",
  "focusDisengageDodge",
];
export type MonkFocusPatientDefenseMode =
  (typeof MONK_FOCUS_PATIENT_DEFENSE_MODES)[number];
export declare const MONK_FOCUS_STEP_OF_THE_WIND_MODES: readonly [
  "freeDash",
  "focusDisengageDash",
];
export type MonkFocusStepOfTheWindMode =
  (typeof MONK_FOCUS_STEP_OF_THE_WIND_MODES)[number];
export declare const BattleSubjectTextSchema: Schema.Trimmed;
export declare const BattlePersistentAreaSaveCompositeTriggerSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"firstEntryOnTurn">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"turnStartInArea">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
  ]
>;
export type BattlePersistentAreaSaveCompositeTrigger =
  typeof BattlePersistentAreaSaveCompositeTriggerSchema.Type;
export declare const BattleStationaryPersistentAreaSaveDamageTriggerSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"appearsInArea">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"firstEntryOnTurn">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"turnEndInArea">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
  ]
>;
export type BattleStationaryPersistentAreaSaveDamageTrigger =
  typeof BattleStationaryPersistentAreaSaveDamageTriggerSchema.Type;
export declare const BattleTranslatingPersistentAreaSaveDamageTriggerSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"appearsInArea">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"areaMovesIntoSpace">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"firstEntryOnTurn">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"turnEndInArea">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
  ]
>;
export type BattleTranslatingPersistentAreaSaveDamageTrigger =
  typeof BattleTranslatingPersistentAreaSaveDamageTriggerSchema.Type;
export declare const CANTRIP_SPELL_PROCEDURES: readonly [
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
];
export type CantripSpellProcedure = (typeof CANTRIP_SPELL_PROCEDURES)[number];
export declare const SPELL_DAMAGE_PROCEDURES: readonly [
  "spellAttackDamage",
  "saveGatedDamage",
];
export type SpellDamageProcedure = (typeof SPELL_DAMAGE_PROCEDURES)[number];
export declare const SPELL_SLOT_PROCEDURES: readonly [
  "spellAttackDamage",
  "saveGatedDamage",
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
  "persistentAreaSaveCondition",
  "persistentAreaSaveConditionEscape",
  "directionalPersistentArea",
  "persistentAreaTrait",
  "magicalDarknessPointOrigin",
  "magicSuppressionEmanation",
  "persistentAreaSaveDamage",
  "spatialMeleeSpellAttackProxy",
  "areaMovementDistanceDamage",
  "persistentAreaSaveComposite",
  "objectContactDamage",
  "spellCreatedHeldObject",
  "compelledNextTurnBehavior",
  "repeatedDamageAllocation",
  "directHitPointRestoration",
  "rollModifier",
  "creatureSizeIncrease",
  "creatureSizeDecrease",
  "controlledVerticalSuspension",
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
  "chosenDamageResistance",
  "spellEmanationAura",
  "compositeTargetBuffWithAftermath",
  "directConditionRemoval",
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
  "selfTeleport",
  "targetingSaveInterdiction",
  "directCondition",
  "persistentArmorEffect",
  "triggeredArmorDefense",
  "spellCastInterruptionReaction",
  "objectLight",
  "ongoingSpellEnd",
  "fallingCreatureMitigationReaction",
];
export type SpellSlotProcedure = (typeof SPELL_SLOT_PROCEDURES)[number];
export declare const SpellInvocationSourceRefSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"classSpellcasting">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellAccess">;
      readonly spellAccessRef: Schema.brand<
        Schema.Trimmed,
        "BattleSpellAccessExecutionRef"
      >;
    }>,
  ]
>;
export type SpellInvocationSourceRef =
  typeof SpellInvocationSourceRefSchema.Type;
export declare const SpellInvocationRefSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"statBlock">;
      readonly spellId: Schema.brand<Schema.Trimmed, "SpellId">;
      readonly invocationRef: Schema.Struct<{
        readonly procedureRef: Schema.brand<
          Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
          "BattleStatBlockProcedureExecutionRef"
        >;
        readonly groupOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingGroupOrdinal"
        >;
        readonly invocationOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingInvocationOrdinal"
        >;
      }>;
      readonly procedure: Schema.Literals<
        readonly [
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
          "spellAttackDamage",
          "saveGatedDamage",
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
          "persistentAreaSaveCondition",
          "persistentAreaSaveConditionEscape",
          "directionalPersistentArea",
          "persistentAreaTrait",
          "magicalDarknessPointOrigin",
          "magicSuppressionEmanation",
          "persistentAreaSaveDamage",
          "spatialMeleeSpellAttackProxy",
          "areaMovementDistanceDamage",
          "persistentAreaSaveComposite",
          "objectContactDamage",
          "spellCreatedHeldObject",
          "compelledNextTurnBehavior",
          "repeatedDamageAllocation",
          "directHitPointRestoration",
          "rollModifier",
          "creatureSizeIncrease",
          "creatureSizeDecrease",
          "controlledVerticalSuspension",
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
          "chosenDamageResistance",
          "spellEmanationAura",
          "compositeTargetBuffWithAftermath",
          "directConditionRemoval",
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
          "selfTeleport",
          "targetingSaveInterdiction",
          "directCondition",
          "persistentArmorEffect",
          "triggeredArmorDefense",
          "spellCastInterruptionReaction",
          "objectLight",
          "ongoingSpellEnd",
          "fallingCreatureMitigationReaction",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"cantrip">;
      readonly spellId: Schema.brand<Schema.Trimmed, "SpellId">;
      readonly source: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"classSpellcasting">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"spellAccess">;
            readonly spellAccessRef: Schema.brand<
              Schema.Trimmed,
              "BattleSpellAccessExecutionRef"
            >;
          }>,
        ]
      >;
      readonly procedure: Schema.Literals<
        readonly [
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
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellSlot">;
      readonly spellId: Schema.brand<Schema.Trimmed, "SpellId">;
      readonly source: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"classSpellcasting">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"spellAccess">;
            readonly spellAccessRef: Schema.brand<
              Schema.Trimmed,
              "BattleSpellAccessExecutionRef"
            >;
          }>,
        ]
      >;
      readonly slotLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
      readonly procedure: Schema.Literals<
        readonly [
          "spellAttackDamage",
          "saveGatedDamage",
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
          "persistentAreaSaveCondition",
          "persistentAreaSaveConditionEscape",
          "directionalPersistentArea",
          "persistentAreaTrait",
          "magicalDarknessPointOrigin",
          "magicSuppressionEmanation",
          "persistentAreaSaveDamage",
          "spatialMeleeSpellAttackProxy",
          "areaMovementDistanceDamage",
          "persistentAreaSaveComposite",
          "objectContactDamage",
          "spellCreatedHeldObject",
          "compelledNextTurnBehavior",
          "repeatedDamageAllocation",
          "directHitPointRestoration",
          "rollModifier",
          "creatureSizeIncrease",
          "creatureSizeDecrease",
          "controlledVerticalSuspension",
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
          "chosenDamageResistance",
          "spellEmanationAura",
          "compositeTargetBuffWithAftermath",
          "directConditionRemoval",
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
          "selfTeleport",
          "targetingSaveInterdiction",
          "directCondition",
          "persistentArmorEffect",
          "triggeredArmorDefense",
          "spellCastInterruptionReaction",
          "objectLight",
          "ongoingSpellEnd",
          "fallingCreatureMitigationReaction",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellAccessFreeCast">;
      readonly spellId: Schema.brand<Schema.Trimmed, "SpellId">;
      readonly source: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"classSpellcasting">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"spellAccess">;
            readonly spellAccessRef: Schema.brand<
              Schema.Trimmed,
              "BattleSpellAccessExecutionRef"
            >;
          }>,
        ]
      >;
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly procedure: Schema.Literals<
        readonly [
          "spellAttackDamage",
          "saveGatedDamage",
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
          "persistentAreaSaveCondition",
          "persistentAreaSaveConditionEscape",
          "directionalPersistentArea",
          "persistentAreaTrait",
          "magicalDarknessPointOrigin",
          "magicSuppressionEmanation",
          "persistentAreaSaveDamage",
          "spatialMeleeSpellAttackProxy",
          "areaMovementDistanceDamage",
          "persistentAreaSaveComposite",
          "objectContactDamage",
          "spellCreatedHeldObject",
          "compelledNextTurnBehavior",
          "repeatedDamageAllocation",
          "directHitPointRestoration",
          "rollModifier",
          "creatureSizeIncrease",
          "creatureSizeDecrease",
          "controlledVerticalSuspension",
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
          "chosenDamageResistance",
          "spellEmanationAura",
          "compositeTargetBuffWithAftermath",
          "directConditionRemoval",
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
          "selfTeleport",
          "targetingSaveInterdiction",
          "directCondition",
          "persistentArmorEffect",
          "triggeredArmorDefense",
          "spellCastInterruptionReaction",
          "objectLight",
          "ongoingSpellEnd",
          "fallingCreatureMitigationReaction",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"armorOfShadows">;
      readonly spellId: Schema.brand<Schema.Trimmed, "SpellId">;
      readonly procedure: Schema.Literal<"persistentArmorEffect">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellEffect">;
      readonly spellId: Schema.brand<Schema.Trimmed, "SpellId">;
      readonly sourceCombatantId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedure: Schema.Literals<
        readonly [
          "markedDamageRiderTransfer",
          "objectContactDamageRepeat",
          "spatialMeleeSpellAttackProxy",
          "spellCreatedHeldObjectAttack",
          "spellSiphoningAttack",
          "spellCreatedHeldObjectReEvoke",
        ]
      >;
    }>,
  ]
>;
export type SpellInvocationRef = typeof SpellInvocationRefSchema.Type;
export type SpellInvocationRefEncoded = typeof SpellInvocationRefSchema.Encoded;
export declare function statBlockSpellInvocationRef(
  rawSpellId: string,
  invocationRef: StatBlockSpellInvocationRef,
  procedure: CantripSpellProcedure | SpellSlotProcedure,
): Extract<
  SpellInvocationRef,
  {
    readonly tag: "statBlock";
  }
>;
export declare function scopedCantripSpellInvocationRef(
  rawSpellId: string,
  procedure: CantripSpellProcedure,
  source: SpellInvocationSourceRef,
): SpellInvocationRef;
export declare function cantripSpellInvocationRef(
  rawSpellId: string,
  procedure: CantripSpellProcedure,
): SpellInvocationRef;
export declare function scopedSpellSlotInvocationRef(
  rawSpellId: string,
  rawSlotLevel: number,
  procedure: SpellSlotProcedure,
  source: SpellInvocationSourceRef,
): SpellInvocationRef;
export declare function spellSlotInvocationRef(
  rawSpellId: string,
  rawSlotLevel: number,
  procedure: SpellSlotProcedure,
): SpellInvocationRef;
export declare function spellEffectInvocationRef(
  rawSpellId: string,
  sourceCombatantId: CombatantId,
  procedure: Extract<
    SpellInvocationRef,
    {
      readonly tag: "spellEffect";
    }
  >["procedure"],
): SpellInvocationRef;
export declare function scopedSpellAccessFreeCastSpellInvocationRef(
  rawSpellId: string,
  resourcePoolRef: BattleResourcePoolExecutionRef,
  procedure: SpellSlotProcedure,
  source: Extract<
    SpellInvocationRef,
    {
      readonly tag: "spellAccessFreeCast";
    }
  >["source"],
): SpellInvocationRef;
export declare function spellAccessFreeCastSpellInvocationRef(
  rawSpellId: string,
  resourcePoolRef: BattleResourcePoolExecutionRef,
  procedure: SpellSlotProcedure,
): SpellInvocationRef;
export declare function armorOfShadowsSpellInvocationRef(
  rawSpellId: string,
): SpellInvocationRef;
export declare const SpellSubjectModeSchema: Schema.Union<
  readonly [
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"cast">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"ready">;
          readonly trigger: Schema.Literals<
            readonly ["attackHit", "spellCast", "saveFailed", "afterDamage"]
          >;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly tag: Schema.Literal<"repeatSiphon">;
      readonly turn: Schema.Struct<{
        readonly actorId: Schema.brand<
          Schema.brand<Schema.Trimmed, "CreatureId">,
          "CombatantId"
        >;
        readonly round: Schema.brand<
          Schema.brand<Schema.Number, "PositiveInteger">,
          "Round"
        >;
      }>;
    }>,
  ]
>;
export type SpellSubjectMode = typeof SpellSubjectModeSchema.Type;
export declare const SpellMetamagicSelectionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly effectKind: Schema.Literals<
        readonly (
          | "action_casting_time_to_bonus_action_with_spell_turn_limit"
          | "component_suppression"
          | "damage_dice_reroll"
          | "duration_extension_and_concentration_save_advantage"
          | "effective_spell_level_increase_for_extra_target"
          | "missed_spell_attack_reroll"
          | "saving_throw_disadvantage"
          | "saving_throw_protection"
          | "spell_range_increase"
        )[]
      >;
    }>,
    Schema.Struct<{
      readonly effectKind: Schema.Literal<"damage_type_substitution">;
      readonly targetDamageType: Schema.Literals<
        readonly ["acid", "cold", "fire", "lightning", "poison", "thunder"]
      >;
    }>,
  ]
>;
export type SpellMetamagicSelection = typeof SpellMetamagicSelectionSchema.Type;
export declare const BattleAttackExecutionAbilitySchema: Schema.Union<
  readonly [
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
    Schema.Literal<"spellcasting">,
  ]
>;
export declare const WeaponAttackDeliverySchema: Schema.Literals<
  readonly ["thrown"]
>;
export declare const CharacterAttackExecutionSelectionSchema: Schema.Struct<{
  readonly procedureRef: Schema.brand<
    Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
    "BattleAttackProcedureExecutionRef"
  >;
  readonly attackAbility: Schema.Union<
    readonly [
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
      Schema.Literal<"spellcasting">,
    ]
  >;
  readonly attackDamageType: Schema.Literals<
    readonly [
      "bludgeoning",
      "piercing",
      "slashing",
      "acid",
      "cold",
      "fire",
      "force",
      "lightning",
      "necrotic",
      "poison",
      "psychic",
      "radiant",
      "thunder",
    ]
  >;
  readonly weaponDelivery: Schema.optionalKey<
    Schema.Literals<readonly ["thrown"]>
  >;
  readonly attackName: Schema.optionalKey<Schema.Never>;
  readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
}>;
export declare const BattleAttackExecutionSelectionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleAttackProcedureExecutionRef"
      >;
      readonly attackAbility: Schema.Union<
        readonly [
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
          Schema.Literal<"spellcasting">,
        ]
      >;
      readonly attackDamageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
      readonly weaponDelivery: Schema.optionalKey<
        Schema.Literals<readonly ["thrown"]>
      >;
      readonly attackName: Schema.optionalKey<Schema.Never>;
      readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
      readonly attackAbility: Schema.optionalKey<Schema.Never>;
      readonly attackDamageType: Schema.optionalKey<Schema.Never>;
      readonly attackName: Schema.optionalKey<Schema.Never>;
      readonly statBlockDamageSelection: Schema.brand<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly componentRef: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"baseDamageComponent">;
                  readonly ordinal: Schema.brand<
                    Schema.Number,
                    "StatBlockBaseDamageComponentOrdinal"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                }>,
              ]
            >;
            readonly notation: Schema.Literals<readonly ["rolled", "static"]>;
          }>
        >,
        "StatBlockAttackDamageSelection"
      >;
    }>,
  ]
>;
export type BattleAttackExecutionSelection =
  typeof BattleAttackExecutionSelectionSchema.Type;
export declare const ReadyTriggerDescription: Schema.brand<
  Schema.Trimmed,
  "ReadyTriggerDescription"
>;
export type ReadyTriggerDescription = typeof ReadyTriggerDescription.Type;
export declare const readyTriggerDescription: (
  value: string,
) => ReadyTriggerDescription;
export declare const BattleInterruptAttackExecutionSelectionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleAttackProcedureExecutionRef"
      >;
      readonly attackAbility: Schema.Union<
        readonly [
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
          Schema.Literal<"spellcasting">,
        ]
      >;
      readonly attackDamageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
      readonly weaponDelivery: Schema.optionalKey<
        Schema.Literals<readonly ["thrown"]>
      >;
      readonly attackName: Schema.optionalKey<Schema.Never>;
      readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
      readonly attackAbility: Schema.optionalKey<Schema.Never>;
      readonly attackDamageType: Schema.optionalKey<Schema.Never>;
      readonly attackName: Schema.optionalKey<Schema.Never>;
      readonly statBlockDamageSelection: Schema.brand<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly componentRef: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"baseDamageComponent">;
                  readonly ordinal: Schema.brand<
                    Schema.Number,
                    "StatBlockBaseDamageComponentOrdinal"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                }>,
              ]
            >;
            readonly notation: Schema.Literals<readonly ["rolled", "static"]>;
          }>
        >,
        "StatBlockAttackDamageSelection"
      >;
    }>,
  ]
>;
export type BattleInterruptAttackExecutionSelection =
  typeof BattleInterruptAttackExecutionSelectionSchema.Type;
export declare const battleInterruptAttackExecutionSelectionWithFields: <
  const Fields extends Schema.Struct.Fields,
>(
  fields: Fields,
) => Schema.Union<
  readonly [
    Schema.Struct<
      (
        (
          (
            | "attackAbility"
            | "attackDamageType"
            | "attackName"
            | "procedureRef"
            | "statBlockDamageSelection"
            | "weaponDelivery"
          ) &
            keyof Fields extends never
            ? {
                readonly procedureRef: Schema.brand<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                  "BattleAttackProcedureExecutionRef"
                >;
                readonly attackAbility: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >,
                    Schema.Literal<"spellcasting">,
                  ]
                >;
                readonly attackDamageType: Schema.Literals<
                  readonly [
                    "bludgeoning",
                    "piercing",
                    "slashing",
                    "acid",
                    "cold",
                    "fire",
                    "force",
                    "lightning",
                    "necrotic",
                    "poison",
                    "psychic",
                    "radiant",
                    "thunder",
                  ]
                >;
                readonly weaponDelivery: Schema.optionalKey<
                  Schema.Literals<readonly ["thrown"]>
                >;
                readonly attackName: Schema.optionalKey<Schema.Never>;
                readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
              } & Fields
            : Omit<
                {
                  readonly procedureRef: Schema.brand<
                    Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                    "BattleAttackProcedureExecutionRef"
                  >;
                  readonly attackAbility: Schema.Union<
                    readonly [
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >,
                      Schema.Literal<"spellcasting">,
                    ]
                  >;
                  readonly attackDamageType: Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >;
                  readonly weaponDelivery: Schema.optionalKey<
                    Schema.Literals<readonly ["thrown"]>
                  >;
                  readonly attackName: Schema.optionalKey<Schema.Never>;
                  readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
                },
                (
                  | "attackAbility"
                  | "attackDamageType"
                  | "attackName"
                  | "procedureRef"
                  | "statBlockDamageSelection"
                  | "weaponDelivery"
                ) &
                  keyof Fields
              > &
                Fields
        ) extends infer T_1
          ? { [K in keyof T_1]: T_1[K] }
          : never
      ) extends infer T
        ? { [K in keyof T]: T[K] }
        : never
    >,
    Schema.Struct<
      (
        (
          (
            | "attackAbility"
            | "attackDamageType"
            | "attackName"
            | "procedureRef"
            | "statBlockDamageSelection"
          ) &
            keyof Fields extends never
            ? {
                readonly procedureRef: Schema.brand<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                  "BattleStatBlockProcedureExecutionRef"
                >;
                readonly attackAbility: Schema.optionalKey<Schema.Never>;
                readonly attackDamageType: Schema.optionalKey<Schema.Never>;
                readonly attackName: Schema.optionalKey<Schema.Never>;
                readonly statBlockDamageSelection: Schema.brand<
                  Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly componentRef: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"baseDamageComponent">;
                            readonly ordinal: Schema.brand<
                              Schema.Number,
                              "StatBlockBaseDamageComponentOrdinal"
                            >;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                          }>,
                        ]
                      >;
                      readonly notation: Schema.Literals<
                        readonly ["rolled", "static"]
                      >;
                    }>
                  >,
                  "StatBlockAttackDamageSelection"
                >;
              } & Fields
            : Omit<
                {
                  readonly procedureRef: Schema.brand<
                    Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                    "BattleStatBlockProcedureExecutionRef"
                  >;
                  readonly attackAbility: Schema.optionalKey<Schema.Never>;
                  readonly attackDamageType: Schema.optionalKey<Schema.Never>;
                  readonly attackName: Schema.optionalKey<Schema.Never>;
                  readonly statBlockDamageSelection: Schema.brand<
                    Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly componentRef: Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"baseDamageComponent">;
                              readonly ordinal: Schema.brand<
                                Schema.Number,
                                "StatBlockBaseDamageComponentOrdinal"
                              >;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                            }>,
                          ]
                        >;
                        readonly notation: Schema.Literals<
                          readonly ["rolled", "static"]
                        >;
                      }>
                    >,
                    "StatBlockAttackDamageSelection"
                  >;
                },
                (
                  | "attackAbility"
                  | "attackDamageType"
                  | "attackName"
                  | "procedureRef"
                  | "statBlockDamageSelection"
                ) &
                  keyof Fields
              > &
                Fields
        ) extends infer T_3
          ? { [K in keyof T_3]: T_3[K] }
          : never
      ) extends infer T_2
        ? { [K in keyof T_2]: T_2[K] }
        : never
    >,
  ]
>;
export declare const READIED_WEAPON_CHANGE_ACTIONS: readonly [
  "grapple",
  "shove",
];
export type ReadiedWeaponChangeAction =
  (typeof READIED_WEAPON_CHANGE_ACTIONS)[number];
export declare function isReadiedWeaponChangeActionSubject<
  Subject extends BattleSubject,
>(
  subject: Subject,
): subject is Subject &
  Extract<
    BattleSubject,
    {
      readonly tag: "action";
      readonly action: ReadiedWeaponChangeAction;
    }
  >;
declare const BattleInterruptReleaseReadiedActionSubjectSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"runtimeCommand">;
  readonly actorId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly command: Schema.Literal<"releaseReadiedAction">;
  readonly reactorId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly weaponChange: Schema.optionalKey<
    Schema.Struct<{
      readonly timing: Schema.Literals<
        readonly ["beforeAttack", "afterAttack"]
      >;
      readonly change: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"equip">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
            readonly slot: Schema.Literals<
              readonly ["mainWeapon", "offWeapon"]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"stow">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"drop">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
        ]
      >;
    }>
  >;
}>;
declare const BattleInterruptReleaseReadiedAttackSubjectSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"runtimeCommand">;
  readonly actorId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly command: Schema.Literal<"releaseReadiedAttack">;
  readonly reactorId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly targetId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly procedureRef: Schema.Union<
    readonly [
      Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleAttackProcedureExecutionRef"
      >,
      Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >,
    ]
  >;
  readonly attackAbility: Schema.optionalKey<Schema.Never>;
  readonly attackDamageType: Schema.optionalKey<Schema.Never>;
  readonly weaponChange: Schema.optionalKey<
    Schema.Struct<{
      readonly timing: Schema.Literals<
        readonly ["beforeAttack", "afterAttack"]
      >;
      readonly change: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"equip">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
            readonly slot: Schema.Literals<
              readonly ["mainWeapon", "offWeapon"]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"stow">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"drop">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
        ]
      >;
    }>
  >;
}>;
export declare const BattleInterruptSubjectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedSpell">;
      readonly readiedSpellCasterId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedMovement">;
      readonly readiedMovementActorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedAction">;
      readonly reactorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly weaponChange: Schema.optionalKey<
        Schema.Struct<{
          readonly timing: Schema.Literals<
            readonly ["beforeAttack", "afterAttack"]
          >;
          readonly change: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"equip">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["mainWeapon", "offWeapon"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"stow">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"drop">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
            ]
          >;
        }>
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedAttack">;
      readonly reactorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.Union<
        readonly [
          Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >,
          Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >,
        ]
      >;
      readonly attackAbility: Schema.optionalKey<Schema.Never>;
      readonly attackDamageType: Schema.optionalKey<Schema.Never>;
      readonly weaponChange: Schema.optionalKey<
        Schema.Struct<{
          readonly timing: Schema.Literals<
            readonly ["beforeAttack", "afterAttack"]
          >;
          readonly change: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"equip">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["mainWeapon", "offWeapon"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"stow">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"drop">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
            ]
          >;
        }>
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"castTriggeredReactionSpell">;
      readonly reactorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >,
              Schema.Literal<"spellcasting">,
            ]
          >;
          readonly attackDamageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
          readonly weaponDelivery: Schema.optionalKey<
            Schema.Literals<readonly ["thrown"]>
          >;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"opportunityAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly cover: Schema.optionalKey<
            Schema.Literals<readonly ["half", "threeQuarters", "total"]>
          >;
        }>,
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.optionalKey<Schema.Never>;
          readonly attackDamageType: Schema.optionalKey<Schema.Never>;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.brand<
            Schema.NonEmptyArray<
              Schema.Struct<{
                readonly componentRef: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"baseDamageComponent">;
                      readonly ordinal: Schema.brand<
                        Schema.Number,
                        "StatBlockBaseDamageComponentOrdinal"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                    }>,
                  ]
                >;
                readonly notation: Schema.Literals<
                  readonly ["rolled", "static"]
                >;
              }>
            >,
            "StatBlockAttackDamageSelection"
          >;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"opportunityAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly cover: Schema.optionalKey<
            Schema.Literals<readonly ["half", "threeQuarters", "total"]>
          >;
        }>,
      ]
    >,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >,
              Schema.Literal<"spellcasting">,
            ]
          >;
          readonly attackDamageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
          readonly weaponDelivery: Schema.optionalKey<
            Schema.Literals<readonly ["thrown"]>
          >;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"retaliationAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
        }>,
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.optionalKey<Schema.Never>;
          readonly attackDamageType: Schema.optionalKey<Schema.Never>;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.brand<
            Schema.NonEmptyArray<
              Schema.Struct<{
                readonly componentRef: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"baseDamageComponent">;
                      readonly ordinal: Schema.brand<
                        Schema.Number,
                        "StatBlockBaseDamageComponentOrdinal"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                    }>,
                  ]
                >;
                readonly notation: Schema.Literals<
                  readonly ["rolled", "static"]
                >;
              }>
            >,
            "StatBlockAttackDamageSelection"
          >;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"retaliationAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
        }>,
      ]
    >,
  ]
>;
export type BattleInterruptSubject = typeof BattleInterruptSubjectSchema.Type;
export type BattleReleaseReadiedActionSubject =
  typeof BattleInterruptReleaseReadiedActionSubjectSchema.Type;
/** The release of a readied attack at one target, with its weapon change. */
export type BattleReleaseReadiedAttackSubject =
  typeof BattleInterruptReleaseReadiedAttackSubjectSchema.Type;
export declare const BattleReadyActionSubjectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"dash">;
      readonly speedKind: Schema.Literals<
        readonly ["walk", "climb", "swim", "fly"]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"disengage">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"dodge">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"helpAttack">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"helpAbilityCheck">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"hide">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"search">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"grapple">;
      readonly weaponChange: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"shove">;
      readonly weaponChange: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"escapeGrapple">;
      readonly skill: Schema.Literals<readonly ["athletics", "acrobatics"]>;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"escapeSpellRestraint">;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"shakeAwakeFromStagedCondition">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"shakeAwakeFromAreaControl">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"interactWithObject">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"pickUpHeldWeapon">;
      readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"pickUpWeaponToCarry">;
      readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
    }>,
  ]
>;
export type BattleReadyActionSubject =
  typeof BattleReadyActionSubjectSchema.Type;
declare const BattleUnarmedStrikeOptionWithWeaponChangeSubjectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"grapple">;
      readonly weaponChange: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"equip">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
            readonly slot: Schema.Literals<
              readonly ["mainWeapon", "offWeapon"]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"stow">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"drop">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"shove">;
      readonly weaponChange: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"equip">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
            readonly slot: Schema.Literals<
              readonly ["mainWeapon", "offWeapon"]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"stow">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"drop">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
        ]
      >;
    }>,
  ]
>;
export type BattleUnarmedStrikeOptionWithWeaponChangeSubject =
  typeof BattleUnarmedStrikeOptionWithWeaponChangeSubjectSchema.Type;
export declare const BattleSubjectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"attack">;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleAttackProcedureExecutionRef"
      >;
      readonly attackAbility: Schema.Union<
        readonly [
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
          Schema.Literal<"spellcasting">,
        ]
      >;
      readonly attackDamageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
      readonly weaponDelivery: Schema.optionalKey<
        Schema.Literals<readonly ["thrown"]>
      >;
      readonly attackName: Schema.optionalKey<Schema.Never>;
      readonly statBlockSection: Schema.optionalKey<Schema.Never>;
      readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
      readonly weaponChange: Schema.optionalKey<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"equip">;
              readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
              readonly slot: Schema.Literals<
                readonly ["mainWeapon", "offWeapon"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"stow">;
              readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"drop">;
              readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
            }>,
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"attack">;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
      readonly attackAbility: Schema.optionalKey<Schema.Never>;
      readonly attackDamageType: Schema.optionalKey<Schema.Never>;
      readonly attackName: Schema.optionalKey<Schema.Never>;
      readonly statBlockSection: Schema.optionalKey<Schema.Never>;
      readonly statBlockDamageSelection: Schema.brand<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly componentRef: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"baseDamageComponent">;
                  readonly ordinal: Schema.brand<
                    Schema.Number,
                    "StatBlockBaseDamageComponentOrdinal"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                }>,
              ]
            >;
            readonly notation: Schema.Literals<readonly ["rolled", "static"]>;
          }>
        >,
        "StatBlockAttackDamageSelection"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"companionAttack">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly familiarId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
      readonly statBlockDamageSelection: Schema.brand<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly componentRef: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"baseDamageComponent">;
                  readonly ordinal: Schema.brand<
                    Schema.Number,
                    "StatBlockBaseDamageComponentOrdinal"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                }>,
              ]
            >;
            readonly notation: Schema.Literals<readonly ["rolled", "static"]>;
          }>
        >,
        "StatBlockAttackDamageSelection"
      >;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"dash">;
          readonly speedKind: Schema.Literals<
            readonly ["walk", "climb", "swim", "fly"]
          >;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"disengage">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"dodge">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"helpAttack">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"helpAbilityCheck">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"hide">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"search">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"grapple">;
          readonly weaponChange: Schema.optionalKey<Schema.Never>;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"shove">;
          readonly weaponChange: Schema.optionalKey<Schema.Never>;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"escapeGrapple">;
          readonly skill: Schema.Literals<readonly ["athletics", "acrobatics"]>;
        }>,
        Schema.Struct<{
          readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"escapeSpellRestraint">;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly effectRef: Schema.brand<
            Schema.Trimmed,
            "BattleEffectExecutionRef"
          >;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"shakeAwakeFromStagedCondition">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"shakeAwakeFromAreaControl">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"interactWithObject">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"pickUpHeldWeapon">;
          readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"pickUpWeaponToCarry">;
          readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
        }>,
      ]
    >,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"grapple">;
          readonly weaponChange: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"equip">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["mainWeapon", "offWeapon"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"stow">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"drop">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"action">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"shove">;
          readonly weaponChange: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"equip">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["mainWeapon", "offWeapon"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"stow">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"drop">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
            ]
          >;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"multiattack">;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"action">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"ready">;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"bonusAction">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"offHandAttack">;
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >,
              Schema.Literal<"spellcasting">,
            ]
          >;
          readonly attackDamageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
          readonly weaponDelivery: Schema.optionalKey<
            Schema.Literals<readonly ["thrown"]>
          >;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"bonusAction">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly action: Schema.Literal<"martialArtsUnarmedStrike">;
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >,
              Schema.Literal<"spellcasting">,
            ]
          >;
          readonly attackDamageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly tag: Schema.Literal<"bonusAction">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literal<"statBlockActionOption">;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
      readonly standardAction: Schema.Literals<
        readonly [
          "attack",
          "dash",
          "disengage",
          "dodge",
          "help",
          "hide",
          "influence",
          "magic",
          "ready",
          "search",
          "study",
          "utilize",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"bonusActionStandardAction">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly sourceUnitId: Schema.optionalKey<Schema.Never>;
      readonly sourceEffectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly action: Schema.Literal<"dash">;
      readonly speedKind: Schema.Literals<
        readonly ["walk", "climb", "swim", "fly"]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"bonusActionStandardAction">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly sourceEffectRef: Schema.optionalKey<Schema.Never>;
      readonly action: Schema.Literal<"dash">;
      readonly speedKind: Schema.Literals<
        readonly ["walk", "climb", "swim", "fly"]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"bonusActionStandardAction">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly sourceUnitId: Schema.optionalKey<Schema.Never>;
      readonly sourceEffectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly action: Schema.Literal<"disengage">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"bonusActionStandardAction">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly sourceUnitId: Schema.optionalKey<Schema.Never>;
      readonly sourceEffectRef: Schema.optionalKey<Schema.Never>;
      readonly action: Schema.Literals<readonly ["disengage", "hide"]>;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"monkFocusOption">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly procedureRef: Schema.brand<
            Schema.Trimmed,
            "BattleProcedureExecutionRef"
          >;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
          readonly option: Schema.Literal<"flurryOfBlows">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"monkFocusOption">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly procedureRef: Schema.brand<
            Schema.Trimmed,
            "BattleProcedureExecutionRef"
          >;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
          readonly option: Schema.Literal<"patientDefense">;
          readonly mode: Schema.Literals<
            readonly ["freeDisengage", "focusDisengageDodge"]
          >;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"monkFocusOption">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly procedureRef: Schema.brand<
            Schema.Trimmed,
            "BattleProcedureExecutionRef"
          >;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
          readonly option: Schema.Literal<"stepOfTheWind">;
          readonly mode: Schema.Literals<
            readonly ["freeDash", "focusDisengageDash"]
          >;
          readonly speedKind: Schema.Literals<
            readonly ["walk", "climb", "swim", "fly"]
          >;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly tag: Schema.Literal<"monkFocusFlurryOfBlowsStrike">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly focusProcedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleAttackProcedureExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"actionSpell">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly invocation: Schema.optionalKey<Schema.Never>;
      readonly mode: Schema.Union<
        readonly [
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly tag: Schema.Literal<"cast">;
              }>,
              Schema.Struct<{
                readonly tag: Schema.Literal<"ready">;
                readonly trigger: Schema.Literals<
                  readonly [
                    "attackHit",
                    "spellCast",
                    "saveFailed",
                    "afterDamage",
                  ]
                >;
              }>,
            ]
          >,
          Schema.Struct<{
            readonly tag: Schema.Literal<"repeatSiphon">;
            readonly turn: Schema.Struct<{
              readonly actorId: Schema.brand<
                Schema.brand<Schema.Trimmed, "CreatureId">,
                "CombatantId"
              >;
              readonly round: Schema.brand<
                Schema.brand<Schema.Number, "PositiveInteger">,
                "Round"
              >;
            }>;
          }>,
        ]
      >;
      readonly metamagic: Schema.optionalKey<
        Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly effectKind: Schema.Literals<
                  readonly (
                    | "action_casting_time_to_bonus_action_with_spell_turn_limit"
                    | "component_suppression"
                    | "damage_dice_reroll"
                    | "duration_extension_and_concentration_save_advantage"
                    | "effective_spell_level_increase_for_extra_target"
                    | "missed_spell_attack_reroll"
                    | "saving_throw_disadvantage"
                    | "saving_throw_protection"
                    | "spell_range_increase"
                  )[]
                >;
              }>,
              Schema.Struct<{
                readonly effectKind: Schema.Literal<"damage_type_substitution">;
                readonly targetDamageType: Schema.Literals<
                  readonly [
                    "acid",
                    "cold",
                    "fire",
                    "lightning",
                    "poison",
                    "thunder",
                  ]
                >;
              }>,
            ]
          >
        >
      >;
      readonly componentWeaponObjectId: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"bonusActionSpell">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly invocation: Schema.optionalKey<Schema.Never>;
      readonly mode: Schema.Struct<{
        readonly tag: Schema.Literal<"cast">;
      }>;
      readonly metamagic: Schema.optionalKey<
        Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly effectKind: Schema.Literals<
                  readonly (
                    | "action_casting_time_to_bonus_action_with_spell_turn_limit"
                    | "component_suppression"
                    | "damage_dice_reroll"
                    | "duration_extension_and_concentration_save_advantage"
                    | "effective_spell_level_increase_for_extra_target"
                    | "missed_spell_attack_reroll"
                    | "saving_throw_disadvantage"
                    | "saving_throw_protection"
                    | "spell_range_increase"
                  )[]
                >;
              }>,
              Schema.Struct<{
                readonly effectKind: Schema.Literal<"damage_type_substitution">;
                readonly targetDamageType: Schema.Literals<
                  readonly [
                    "acid",
                    "cold",
                    "fire",
                    "lightning",
                    "poison",
                    "thunder",
                  ]
                >;
              }>,
            ]
          >
        >
      >;
      readonly componentWeaponObjectId: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"bonusActionDashSpell">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly invocation: Schema.optionalKey<Schema.Never>;
      readonly mode: Schema.Struct<{
        readonly tag: Schema.Literal<"cast">;
      }>;
      readonly speedKind: Schema.Literals<
        readonly ["walk", "climb", "swim", "fly"]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"unitFeature">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly unitId: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"unitFeatureHeldWeaponActivation">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly unitId: Schema.optionalKey<Schema.Never>;
      readonly weaponItemId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"druidWildShape">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly unitId: Schema.optionalKey<Schema.Never>;
      readonly action: Schema.Literal<"assumeForm">;
      readonly formExecutionRef: Schema.brand<
        Schema.Trimmed,
        "BattleStatBlockExecutionScopeRef"
      >;
      readonly formStatBlockId: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"druidWildShape">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly unitId: Schema.optionalKey<Schema.Never>;
      readonly action: Schema.Literal<"dismiss">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"companionLifecycle">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly action: Schema.Literals<
        readonly ["temporarilyDismiss", "reappear", "permanentlyDismiss"]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spawnedCompanionSharedSenses">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly familiarId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spawnedCompanionTouchSpellProxy">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly invocation: Schema.optionalKey<Schema.Never>;
      readonly companionId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly spellAction: Schema.Literals<readonly ["action", "bonusAction"]>;
      readonly mode: Schema.Struct<{
        readonly tag: Schema.Literal<"cast">;
      }>;
      readonly metamagic: Schema.optionalKey<
        Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly effectKind: Schema.Literals<
                  readonly (
                    | "action_casting_time_to_bonus_action_with_spell_turn_limit"
                    | "component_suppression"
                    | "damage_dice_reroll"
                    | "duration_extension_and_concentration_save_advantage"
                    | "effective_spell_level_increase_for_extra_target"
                    | "missed_spell_attack_reroll"
                    | "saving_throw_disadvantage"
                    | "saving_throw_protection"
                    | "spell_range_increase"
                  )[]
                >;
              }>,
              Schema.Struct<{
                readonly effectKind: Schema.Literal<"damage_type_substitution">;
                readonly targetDamageType: Schema.Literals<
                  readonly [
                    "acid",
                    "cold",
                    "fire",
                    "lightning",
                    "poison",
                    "thunder",
                  ]
                >;
              }>,
            ]
          >
        >
      >;
      readonly componentWeaponObjectId: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"startSpellCasting">;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly invocationRef: Schema.Struct<{
        readonly procedureRef: Schema.brand<
          Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
          "BattleStatBlockProcedureExecutionRef"
        >;
        readonly groupOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingGroupOrdinal"
        >;
        readonly invocationOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingInvocationOrdinal"
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"continueSpellCasting">;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly invocationRef: Schema.Struct<{
        readonly procedureRef: Schema.brand<
          Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
          "BattleStatBlockProcedureExecutionRef"
        >;
        readonly groupOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingGroupOrdinal"
        >;
        readonly invocationOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingInvocationOrdinal"
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"startTurn">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"endTurn">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"endConcentration">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"endOngoingFeature">;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"move">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"standFromProne">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"dropProne">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"interactWithObject">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"pickUpHeldWeapon">;
      readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"pickUpWeaponToCarry">;
      readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"changeWeaponAfterAttack">;
      readonly weaponChange: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"equip">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
            readonly slot: Schema.Literals<
              readonly ["mainWeapon", "offWeapon"]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"stow">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"drop">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"consumeHeldHealingPotion">;
      readonly instanceId: Schema.brand<Schema.Trimmed, "OwnedItemInstanceId">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"activateHeldItemCharge">;
      readonly instanceId: Schema.brand<Schema.Trimmed, "OwnedItemInstanceId">;
      readonly activationId: Schema.Codec<
        string & import("effect/Brand").Brand<"ItemChargeActivationId">,
        string,
        never,
        never
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"changeWeaponGrip">;
      readonly grip: Schema.Literals<readonly ["one_handed", "two_handed"]>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedSpell">;
      readonly readiedSpellCasterId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedMovement">;
      readonly readiedMovementActorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"reportReadyTrigger">;
      readonly readiedActorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"reportEmanationAuraMembers">;
      readonly originId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly auraRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly memberIds: Schema.$Array<
        Schema.brand<Schema.brand<Schema.Trimmed, "CreatureId">, "CombatantId">
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedAction">;
      readonly reactorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly weaponChange: Schema.optionalKey<
        Schema.Struct<{
          readonly timing: Schema.Literals<
            readonly ["beforeAttack", "afterAttack"]
          >;
          readonly change: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"equip">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["mainWeapon", "offWeapon"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"stow">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"drop">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
            ]
          >;
        }>
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseReadiedAttack">;
      readonly reactorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.Union<
        readonly [
          Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >,
          Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >,
        ]
      >;
      readonly attackAbility: Schema.optionalKey<Schema.Never>;
      readonly attackDamageType: Schema.optionalKey<Schema.Never>;
      readonly weaponChange: Schema.optionalKey<
        Schema.Struct<{
          readonly timing: Schema.Literals<
            readonly ["beforeAttack", "afterAttack"]
          >;
          readonly change: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"equip">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["mainWeapon", "offWeapon"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"stow">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"drop">;
                readonly objectId: Schema.brand<
                  Schema.Trimmed,
                  "BattleObjectId"
                >;
              }>,
            ]
          >;
        }>
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"castTriggeredReactionSpell">;
      readonly reactorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly procedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseGrapple">;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >,
              Schema.Literal<"spellcasting">,
            ]
          >;
          readonly attackDamageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
          readonly weaponDelivery: Schema.optionalKey<
            Schema.Literals<readonly ["thrown"]>
          >;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"opportunityAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly cover: Schema.optionalKey<
            Schema.Literals<readonly ["half", "threeQuarters", "total"]>
          >;
        }>,
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.optionalKey<Schema.Never>;
          readonly attackDamageType: Schema.optionalKey<Schema.Never>;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.brand<
            Schema.NonEmptyArray<
              Schema.Struct<{
                readonly componentRef: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"baseDamageComponent">;
                      readonly ordinal: Schema.brand<
                        Schema.Number,
                        "StatBlockBaseDamageComponentOrdinal"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                    }>,
                  ]
                >;
                readonly notation: Schema.Literals<
                  readonly ["rolled", "static"]
                >;
              }>
            >,
            "StatBlockAttackDamageSelection"
          >;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"opportunityAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly cover: Schema.optionalKey<
            Schema.Literals<readonly ["half", "threeQuarters", "total"]>
          >;
        }>,
      ]
    >,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >,
              Schema.Literal<"spellcasting">,
            ]
          >;
          readonly attackDamageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
          readonly weaponDelivery: Schema.optionalKey<
            Schema.Literals<readonly ["thrown"]>
          >;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"retaliationAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
        }>,
        Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >;
          readonly attackAbility: Schema.optionalKey<Schema.Never>;
          readonly attackDamageType: Schema.optionalKey<Schema.Never>;
          readonly attackName: Schema.optionalKey<Schema.Never>;
          readonly statBlockDamageSelection: Schema.brand<
            Schema.NonEmptyArray<
              Schema.Struct<{
                readonly componentRef: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"baseDamageComponent">;
                      readonly ordinal: Schema.brand<
                        Schema.Number,
                        "StatBlockBaseDamageComponentOrdinal"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                    }>,
                  ]
                >;
                readonly notation: Schema.Literals<
                  readonly ["rolled", "static"]
                >;
              }>
            >,
            "StatBlockAttackDamageSelection"
          >;
          readonly tag: Schema.Literal<"runtimeCommand">;
          readonly actorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly command: Schema.Literal<"retaliationAttack">;
          readonly reactorId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
          readonly targetId: Schema.brand<
            Schema.brand<Schema.Trimmed, "CreatureId">,
            "CombatantId"
          >;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"persistentAreaSaveConditionSave">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly trigger: Schema.Literals<
        readonly ["entersArea", "endsTurnInArea"]
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"persistentAreaSaveConditionEscapeSave">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly trigger: Schema.Literals<
        readonly ["entersArea", "startsTurnInArea"]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"persistentAreaSaveCompositeSave">;
      readonly areaMembershipTrigger: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"firstEntryOnTurn">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"turnStartInArea">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"persistentAreaSaveDamageSave">;
      readonly areaMembershipTrigger: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"appearsInArea">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"firstEntryOnTurn">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"turnEndInArea">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"persistentAreaSaveDamageSave">;
      readonly areaMembershipTrigger: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"appearsInArea">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"areaMovesIntoSpace">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"firstEntryOnTurn">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
            readonly kind: Schema.Literal<"turnEndInArea">;
            readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"endPersistentAreaSaveDamageForEnvironment">;
      readonly effectOwnerId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"endPersistentAreaSaveConditionEscapeForDeparture">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"endPersistentAreaSaveConditionEscapeForAreaRemoval">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"directionalPersistentAreaSave">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly directionId: Schema.brand<
        Schema.Trimmed,
        "BattleLineDirectionId"
      >;
      readonly trigger: Schema.Literal<"endsTurnInLine">;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"directionalPersistentAreaDirectionChange">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly directionId: Schema.brand<
        Schema.Trimmed,
        "BattleLineDirectionId"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"movableZoneSave">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly trigger: Schema.Literal<"endsTurnWithinFiveFeetOfSphere">;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"movableZoneSave">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly trigger: Schema.Literals<
        readonly [
          "appearsInArea",
          "areaMovesIntoSpace",
          "entersArea",
          "endsTurnInArea",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"persistentAreaSaveDamageExit">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"movableZoneReposition">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"movableZoneRam">;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly trigger: Schema.Literal<"rammedBySphere">;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"releaseSpellCreatedHeldObject">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"protectionRelevantEffectSave">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly relevantEffect: Schema.Literals<
        readonly ["charmed", "frightened", "possession"]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"creatureTypeProtectionConditionAttempt">;
      readonly sourceCombatantId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly condition: Schema.Literals<readonly ["charmed", "frightened"]>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"creatureTypeProtectionPossessionAttempt">;
      readonly sourceCombatantId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"endPersistentAreaTraitForEnvironment">;
      readonly areaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"linkedDefenseResistanceDamageShareSeparation">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"fixedCostMovementReplacement">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"grantedAreaSaveDamageAction">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"replaceSelfTransformationMode">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly mode: Schema.Literals<
        readonly ["aquaticAdaptation", "changeAppearance"]
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"replaceSelfTransformationMode">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly mode: Schema.Literal<"naturalWeapons">;
      readonly naturalWeaponDamageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"executeCompelledGrovel">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"executeCompelledDrop">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"executeCompelledApproach">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"executeCompelledFlee">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
    }>,
    Schema.Struct<{
      readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
      readonly sourceCombatantId: Schema.optionalKey<Schema.Never>;
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"controlledVerticalSuspensionAltitudeControl">;
      readonly effectRef: Schema.brand<
        Schema.Trimmed,
        "BattleEffectExecutionRef"
      >;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"resolveFallDamageLanding">;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"resolveGrantedFlightEnd">;
      readonly targetId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"runtimeCommand">;
      readonly actorId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly command: Schema.Literal<"creatureFalls">;
      readonly fallingCreatureId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
  ]
>;
type BattleSubjectWireValue = typeof BattleSubjectSchema.Type;
export type BattleSubject = BattleSubjectWireValue;
export declare const BattleReadyResponseSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"movement">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attack">;
      readonly selection: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly procedureRef: Schema.brand<
              Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
              "BattleAttackProcedureExecutionRef"
            >;
            readonly attackAbility: Schema.Union<
              readonly [
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >,
                Schema.Literal<"spellcasting">,
              ]
            >;
            readonly attackDamageType: Schema.Literals<
              readonly [
                "bludgeoning",
                "piercing",
                "slashing",
                "acid",
                "cold",
                "fire",
                "force",
                "lightning",
                "necrotic",
                "poison",
                "psychic",
                "radiant",
                "thunder",
              ]
            >;
            readonly weaponDelivery: Schema.optionalKey<
              Schema.Literals<readonly ["thrown"]>
            >;
            readonly attackName: Schema.optionalKey<Schema.Never>;
            readonly statBlockDamageSelection: Schema.optionalKey<Schema.Never>;
          }>,
          Schema.Struct<{
            readonly procedureRef: Schema.brand<
              Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
              "BattleStatBlockProcedureExecutionRef"
            >;
            readonly attackAbility: Schema.optionalKey<Schema.Never>;
            readonly attackDamageType: Schema.optionalKey<Schema.Never>;
            readonly attackName: Schema.optionalKey<Schema.Never>;
            readonly statBlockDamageSelection: Schema.brand<
              Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly componentRef: Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"baseDamageComponent">;
                        readonly ordinal: Schema.brand<
                          Schema.Number,
                          "StatBlockBaseDamageComponentOrdinal"
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                      }>,
                    ]
                  >;
                  readonly notation: Schema.Literals<
                    readonly ["rolled", "static"]
                  >;
                }>
              >,
              "StatBlockAttackDamageSelection"
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"action">;
      readonly subject: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"dash">;
            readonly speedKind: Schema.Literals<
              readonly ["walk", "climb", "swim", "fly"]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"disengage">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"dodge">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"helpAttack">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"helpAbilityCheck">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"hide">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"search">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"grapple">;
            readonly weaponChange: Schema.optionalKey<Schema.Never>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"shove">;
            readonly weaponChange: Schema.optionalKey<Schema.Never>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"escapeGrapple">;
            readonly skill: Schema.Literals<
              readonly ["athletics", "acrobatics"]
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"escapeSpellRestraint">;
            readonly targetId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"shakeAwakeFromStagedCondition">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"shakeAwakeFromAreaControl">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"runtimeCommand">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly command: Schema.Literal<"interactWithObject">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"runtimeCommand">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly command: Schema.Literal<"pickUpHeldWeapon">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"runtimeCommand">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly command: Schema.Literal<"pickUpWeaponToCarry">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
        ]
      >;
    }>,
  ]
>;
export type BattleReadyResponse = typeof BattleReadyResponseSchema.Type;
export declare const BattleReadyResponseSnapshotSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"movement">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attack">;
      readonly procedureRef: Schema.Union<
        readonly [
          Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleAttackProcedureExecutionRef"
          >,
          Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >,
        ]
      >;
      readonly selection: Schema.optionalKey<Schema.Never>;
      readonly attackAbility: Schema.optionalKey<Schema.Never>;
      readonly attackDamageType: Schema.optionalKey<Schema.Never>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"action">;
      readonly subject: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"dash">;
            readonly speedKind: Schema.Literals<
              readonly ["walk", "climb", "swim", "fly"]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"disengage">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"dodge">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"helpAttack">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"helpAbilityCheck">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"hide">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"search">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"grapple">;
            readonly weaponChange: Schema.optionalKey<Schema.Never>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"shove">;
            readonly weaponChange: Schema.optionalKey<Schema.Never>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"escapeGrapple">;
            readonly skill: Schema.Literals<
              readonly ["athletics", "acrobatics"]
            >;
          }>,
          Schema.Struct<{
            readonly sourceProcedureRef: Schema.optionalKey<Schema.Never>;
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"escapeSpellRestraint">;
            readonly targetId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly effectRef: Schema.brand<
              Schema.Trimmed,
              "BattleEffectExecutionRef"
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"shakeAwakeFromStagedCondition">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"action">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly action: Schema.Literal<"shakeAwakeFromAreaControl">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"runtimeCommand">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly command: Schema.Literal<"interactWithObject">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"runtimeCommand">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly command: Schema.Literal<"pickUpHeldWeapon">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"runtimeCommand">;
            readonly actorId: Schema.brand<
              Schema.brand<Schema.Trimmed, "CreatureId">,
              "CombatantId"
            >;
            readonly command: Schema.Literal<"pickUpWeaponToCarry">;
            readonly objectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
          }>,
        ]
      >;
    }>,
  ]
>;
export type BattleReadyResponseSnapshot =
  typeof BattleReadyResponseSnapshotSchema.Type;
export declare function battleSubjectProcedureRefs(
  subject: BattleSubject,
): readonly BattleProcedureExecutionRef[];
export declare function battleSubjectProcedureRefsBelongToOwners(
  subject: BattleSubject,
): boolean;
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
export declare function battleSubjectBoundExecutionReferences(
  subject: BattleSubject,
): readonly BattleSubjectBoundExecutionReference[];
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
export declare function isCharacterProcedureBattleSubject(
  subject: BattleSubject,
): subject is CharacterProcedureBattleSubject;
export type BattleReadyTriggerReportSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "reportReadyTrigger";
  }
>;
export declare function isBattleReadyTriggerReportSubject(
  subject: BattleSubject,
): subject is BattleReadyTriggerReportSubject;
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
  {
    readonly tag: "monkFocusOption";
  }
>;
export type MonkFocusFlurryOfBlowsStrikeSubject = Extract<
  BattleSubject,
  {
    readonly tag: "monkFocusFlurryOfBlowsStrike";
  }
>;
export declare function battleSubjectForReplay<
  const Subject extends BattleSubject,
>(subject: Subject): Subject;
export declare function sameBattleSubject(
  left: BattleSubject,
  right: BattleSubject,
): boolean;
/**
 * A key equal for two subjects exactly when {@link sameBattleSubject} holds,
 * for deduplicating many subjects without comparing each pair.
 */
export declare function battleSubjectIdentityKey(
  subject: BattleSubject,
): string;
