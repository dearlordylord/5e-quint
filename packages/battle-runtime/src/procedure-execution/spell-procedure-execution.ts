import type { WeaponMagicBonus } from "../character-weapon-execution-schema.ts";
import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { DamageTakenReactionTrigger } from "../damage-taken-reaction-trigger.ts";
import type { SpellInvocationCastingFacts } from "./spell-invocation-casting-facts.ts";
import type { SpellCombiningKey } from "./spell-combining-key.ts";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SaveCoverBenefit } from "@dnd/shared-algebras/cover-algebra";
import type { CreatureType } from "@dnd/shared/game-facts";
import type {
  AbilityModifier,
  AttackBonus,
  Condition,
  DamageDieSize,
  DifficultyClass,
  MovementFeet,
  Integer,
  PositiveInteger,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  Ability,
  DamageType,
  DcSource,
  DiceExpr,
  Size,
} from "@dnd/surface/surface/types";
import type {
  BattleEffectExecutionRef,
  BattleObjectId,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  BattleSpellActiveEffectTemplate,
  BattleSpellSpeedModifierEffect,
  DirectConditionSpellActiveEffectTemplate,
  MarkedDamageRiderRetargetTiming,
  PersistentArmorSpellActiveEffect,
  SelfTransformationNaturalWeaponFacts,
  SpellCreatedHeldObjectActiveEffect,
  SpellCreatureSizeChangeActiveEffect,
  ControlledVerticalSuspensionActiveEffect,
  EnclosingBarrierActiveEffect,
  SpellCurse,
  SpellSlotDurationExpiration,
  SpellPhantasmFacts,
  SpellIllusoryImageFacts,
  SpellMarkedDamageRider,
  SpellObjectContactDamageActiveEffect,
  SpellTurnEndDamage,
  SpatialMeleeSpellAttackProxyActiveEffect,
  SpatialMeleeSpellAttackProxyRepeatTargeting,
  TurnEndEtherealPhaseRoll,
} from "../active-effect/types.ts";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import type {
  AbilityCheckRollModeSpellEffect,
  BrightRadiusIlluminationEmissionFacts,
  DimIlluminationEmissionFacts,
  CantripSpellAttackSequenceTargeting,
  ConditionImmunityActiveEffectTemplate,
  CreatureTypeProtectionSpellTargeting,
  SpellCreatureReanimation,
  SpellCreatureSummoning,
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
  SpellFailedSavePostDamageRider,
  SpellHostedWeaponAttackBonusDamageApplicability,
  SpellObjectHitEffect,
  SpellPostDamageRider,
  SpellPostSaveAreaEffect,
  SpellAddresseeRequirement,
  SpellSavingThrowRollModeRule,
  SpellAccompaniedTeleportation,
  SpellRevival,
  SavingThrowAdvantageAndMaximizedHealingEffectTemplates,
  SpellAnyNumberOfTargetsTargeting,
  SpellTargetListTargeting,
  MistCloudFormEffectTemplates,
  UnhinderedMovementEffectTemplates,
} from "./spell-execution-vocabulary.ts";
import type { SpellRuleExecutionFacts } from "./spell-rule-facts.ts";
import type { BattleSpellEffectLevel } from "./spell-effect-level.ts";
import type {
  ArmorOfShadowsSpellAccess,
  CantripSpellAccess,
  LeveledSpellInvocationResource,
  CantripSpellInvocationResource,
  NoSpellInvocationResource,
  LeveledSpellAccess,
  PointOriginWallTargeting,
  PointOriginDeflectingWallTargeting,
  RollModifierSpellSaveGate,
  SaveGatedConditionSpellTargeting,
  SaveGatedDamageSpellTargeting,
  SpellEffectSpellAccess,
  SpellTargeting,
} from "./spell-invocation-vocabulary.ts";
import type { RolledTurnBehaviorTable } from "./rolled-turn-behavior.ts";
import type { WeaponAttackOverrideSpellProcedureExecution } from "./weapon-attack-override.ts";
import { Schema } from "effect";
import {
  GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS,
  GRANTED_AREA_SAVE_DAMAGE_CONE_LENGTH_FEET,
  GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE,
  REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS,
  SAVE_GATED_CONDITION_WITH_REPEAT_EXECUTION_FACTS,
  SAVE_GATED_TURN_CONSTRAINT_ARMOR_CLASS_DELTA,
  SAVE_GATED_TURN_CONSTRAINT_DEX_SAVE_DELTA,
  SAVE_GATED_TURN_CONSTRAINT_MAX_ATTACKS,
  SAVE_GATED_TURN_CONSTRAINT_SOMATIC_FAILURE_PERCENT,
  SAVE_GATED_TURN_CONSTRAINT_SPEED_RATIO,
  STAGED_SAVE_CONDITION_EXECUTION_FACTS,
} from "../battle-reducer/domain-constants.ts";

export type SpellRuleExecutionFactsOwner = {
  readonly spellRuleFacts: SpellRuleExecutionFacts;
};

type SourcedBattleActiveEffect = Extract<
  BattleActiveEffect,
  BattleActiveEffectSource
>;
type IsUnion<Value, Whole = Value> = Value extends Whole
  ? [Whole] extends [Value]
    ? false
    : true
  : never;
type UniqueSourcedBattleActiveEffectKind = {
  readonly [Kind in SourcedBattleActiveEffect["kind"]]: IsUnion<
    Extract<SourcedBattleActiveEffect, { readonly kind: Kind }>
  > extends false
    ? Kind
    : never;
}[SourcedBattleActiveEffect["kind"]];
type SpellActiveEffectTemplate<
  Kind extends UniqueSourcedBattleActiveEffectKind,
> = BattleSpellActiveEffectTemplate<
  Extract<SourcedBattleActiveEffect, { readonly kind: Kind }>
>;
type PersistentArmorSpellActiveEffectTemplate =
  BattleSpellActiveEffectTemplate<PersistentArmorSpellActiveEffect>;

export type AbilityD20TestRollModeSaveGateSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "con";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dc: DcSource;
    readonly failedSaveDamagePenaltyEffect: SpellActiveEffectTemplate<"sourceDamageRollPenalty">;
    readonly failedSaveEffect: SpellActiveEffectTemplate<"abilityD20TestRollModeEndTurnSave">;
    readonly procedure: "abilityD20TestRollModeSaveGate";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly successEffect: SpellActiveEffectTemplate<"nextAttackRollBySelf">;
    readonly targeting: {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: number;
    };
  };

export type AfterHitDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly conditionalBonusDamage: {
      readonly targetCreatureTypes: readonly CreatureType[];
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "afterHitDamage";
    /** The hit this spell is cast after: its event and the attacks it fires for. */
    readonly trigger: AttackOutcomeTrigger;
    readonly resource: LeveledSpellInvocationResource;
  };

export type AfterHitDamageAndIlluminationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"afterHitDamageAndIllumination">;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly illumination: BrightRadiusIlluminationEmissionFacts;
    readonly procedure: "afterHitDamageAndIllumination";
    /** The hit this spell is cast after: its event and the attacks it fires for. */
    readonly trigger: AttackOutcomeTrigger;
    readonly resource: LeveledSpellInvocationResource;
  };

export type AfterHitSaveGatedConditionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: Ability;
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dc: DcSource;
    readonly effect: SpellFailedSaveConditionEffect;
    readonly procedure: "afterHitSaveGatedCondition";
    /** The hit this spell is cast after: its event and the attacks it fires for. */
    readonly trigger: AttackOutcomeTrigger;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type AfterHitTimedDamageAndSaveSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    /** The effect's facts; the casting's turn is bound when it is cast. */
    readonly activeEffect: Omit<
      SpellActiveEffectTemplate<"spellTurnStartDamageAndSave">,
      "castOn"
    >;
    readonly immediateDamage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "afterHitTimedDamageAndSave";
    /** The hit this spell is cast after: its event and the attacks it fires for. */
    readonly trigger: AttackOutcomeTrigger;
    readonly resource: LeveledSpellInvocationResource;
  };

export type MagicSuppressionEmanationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly durationTicks: ElapsedTimeTicks;
    readonly exceptSources: readonly ["artifact", "deity"];
    readonly procedure: "magicSuppressionEmanation";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "selfOriginEmanation";
      readonly radiusFeet: MovementFeet;
    };
  };

export type AttackBurstSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "ranged_spell_attack" | "melee_spell_attack";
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
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "attackBurstSaveDamage";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type PerceptionGatedAttackRollDefenseSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"perceptionGatedAttackRollDefense">;
    readonly procedure: "perceptionGatedAttackRollDefense";
    readonly resource: LeveledSpellInvocationResource;
  };

export type ChainedSpellAttackDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "ranged_spell_attack" | "melee_spell_attack";
    readonly damage: { readonly expr: DiceExpr };
    readonly damageTypeChoices: readonly DamageType[];
    readonly leapRangeFeet: MovementFeet;
    readonly procedure: "chainedSpellAttackDamage";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type ChosenDamageResistanceSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly damageTypeChoices: readonly DamageType[];
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: CombatantId;
      readonly durationTicks?: ElapsedTimeTicks;
    } & { readonly durationTicks: ElapsedTimeTicks };
    readonly procedure: "chosenDamageResistance";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting & {
      readonly requiredTargetDisposition: "willing";
    };
  };

/**
 * One choice of a spell that deals damage back to the creature that hits its
 * caster: the damage type it deals and the one its caster has Resistance to.
 */
export type MeleeHitRetaliatoryDamageMode = {
  readonly damageType: DamageType;
  readonly resistedDamageType: DamageType;
};

export type MeleeHitRetaliatoryDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly attackerWithinFeet: MovementFeet;
    readonly damageExpr: DiceExpr;
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "duration" }
    >;
    readonly light: {
      readonly brightRadiusFeet: MovementFeet;
      readonly dimAdditionalFeet: MovementFeet;
    };
    readonly modes: readonly MeleeHitRetaliatoryDamageMode[];
    readonly procedure: "meleeHitRetaliatoryDamage";
    readonly resource: LeveledSpellInvocationResource;
    readonly spellCombiningKey: SpellCombiningKey;
  };

export type TurnEndEtherealPhaseSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "duration" }
    >;
    readonly phaseRoll: TurnEndEtherealPhaseRoll;
    readonly procedure: "turnEndEtherealPhase";
    readonly resource: LeveledSpellInvocationResource;
    readonly spellCombiningKey: SpellCombiningKey;
  };

export type SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "con";
    readonly access: LeveledSpellAccess;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: Extract<DamageType, "poison">;
    };
    /** The spell, for "Combining Spell Effects" between overlapping castings. */
    readonly spellCombiningKey: SpellCombiningKey;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: {
      readonly kind: "sourceTurnTranslation";
      readonly distanceFeet: MovementFeet;
      readonly direction: "awayFromSource";
      readonly movedAreaOperation: "saveDamage";
      readonly environmentalEnd: "strongWind";
    };
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

export type CompelledNextTurnBehaviorSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "wis";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dc: DcSource;
    readonly procedure: "compelledNextTurnBehavior";
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: number;
    };
    readonly visibility: "caster_can_see";
  };

export type ConditionImmunityAndTurnStartTemporaryHitPointsSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffects: readonly [
      ConditionImmunityActiveEffectTemplate,
      SpellActiveEffectTemplate<"turnStartTemporaryHitPoints">,
    ];
    readonly procedure: "conditionImmunityAndTurnStartTemporaryHitPoints";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting & {
      readonly requiredTargetDisposition: "willing";
    };
  };

export type UnhinderedMovementSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly resource: LeveledSpellInvocationResource;
    readonly procedure: "unhinderedMovement";
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffects: UnhinderedMovementEffectTemplates;
    readonly rangeFeet: MovementFeet;
    readonly targeting: SpellTargetListTargeting & {
      readonly requiredTargetDisposition: "willing";
    };
  };

export type MistCloudFormSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly resource: LeveledSpellInvocationResource;
    readonly procedure: "mistCloudForm";
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffects: MistCloudFormEffectTemplates;
    readonly rangeFeet: MovementFeet;
    readonly targeting: SpellTargetListTargeting & {
      readonly requiredTargetDisposition: "willing";
    };
  };

export type SpellDamageZeroHitPointProtectionProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly resource: LeveledSpellInvocationResource;
    readonly procedure: "spellDamageZeroHitPointProtection";
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"spellDamageZeroHitPointProtection">;
    readonly rangeFeet: MovementFeet;
    readonly targeting: SpellTargetListTargeting;
  };

export type SaveGatedCurseSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly resource: LeveledSpellInvocationResource;
    readonly procedure: "saveGatedCurse";
    readonly actionCost: "magicAction" | "bonusAction";
    readonly ability: Ability;
    readonly dc: DcSource;
    readonly targeting: { readonly kind: "singleCombatant" };
    readonly rangeFeet: MovementFeet;
    /** The curses the caster chooses from when the target fails its save. */
    readonly curses: ReadonlyNonEmptyArray<SpellCurse>;
    readonly expiresAt: SpellSlotDurationExpiration;
    /** The spell, since castings of one spell don't combine. */
    readonly spellCombiningKey: SpellCombiningKey;
  };

export type SaveGatedPhantasmSpellProcedureExecution =
  SpellRuleExecutionFactsOwner &
    SpellPhantasmFacts & {
      readonly access: LeveledSpellAccess;
      readonly resource: LeveledSpellInvocationResource;
      readonly procedure: "saveGatedPhantasm";
      readonly actionCost: "magicAction" | "bonusAction";
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly targeting: { readonly kind: "singleCombatant" };
      readonly visibility: "caster_can_see";
      readonly rangeFeet: MovementFeet;
      readonly durationTicks: ElapsedTimeTicks;
      /** The spell, since castings of one spell don't combine. */
      readonly spellCombiningKey: SpellCombiningKey;
    };

export type SaveGatedShapeShiftSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly resource: LeveledSpellInvocationResource;
    readonly procedure: "saveGatedShapeShift";
    readonly actionCost: "magicAction" | "bonusAction";
    readonly ability: Ability;
    readonly dc: DcSource;
    readonly targeting: { readonly kind: "singleCombatant" };
    readonly visibility: "caster_can_see";
    readonly rangeFeet: MovementFeet;
    readonly durationTicks: ElapsedTimeTicks;
  };

export type SavingThrowAdvantageAndMaximizedHealingSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly resource: LeveledSpellInvocationResource;
    readonly procedure: "savingThrowAdvantageAndMaximizedHealing";
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffects: SavingThrowAdvantageAndMaximizedHealingEffectTemplates;
    readonly rangeFeet: MovementFeet;
    readonly targeting: SpellAnyNumberOfTargetsTargeting;
  };

export type ConditionRemovalProtectionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly procedure: "conditionRemovalProtection";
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
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting;
  };

export type SpellCastInterruptionReactionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "con";
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly procedure: "spellCastInterruptionReaction";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly triggerComponents: readonly SpellComponent[];
    readonly triggerRequiresVisibleCaster: boolean;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type CreatureSizeDecreaseSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "con";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: Omit<
      SpellCreatureSizeChangeActiveEffect,
      "sourceProcedureRef" | "effectRef"
    >;
    readonly dc: DcSource;
    readonly procedure: "creatureSizeDecrease";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting;
  };

export type CreatureSizeIncreaseSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "con";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: Omit<
      SpellCreatureSizeChangeActiveEffect,
      "sourceProcedureRef" | "effectRef"
    >;
    readonly dc: DcSource;
    readonly procedure: "creatureSizeIncrease";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting;
  };

export type CreatureTypeProtectionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"creatureTypeProtection">;
    readonly procedure: "creatureTypeProtection";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: CreatureTypeProtectionSpellTargeting;
  };

export type DamageReductionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly amount: { readonly dice: 1; readonly dieSize: 4 };
    readonly damageTypeChoices: readonly DamageType[];
    readonly expiresAt: BattleActiveEffectExpiration;
    readonly procedure: "damageReduction";
    readonly rangeFeet: MovementFeet;
    readonly resource: CantripSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting & {
      readonly requiredTargetDisposition: "willing";
    };
  };

export type CombinedMovableLightManifestationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dimRadiusFeet: MovementFeet;
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: CombatantId;
      readonly durationTicks?: ElapsedTimeTicks;
    } & { readonly durationTicks: ElapsedTimeTicks };
    readonly form: "combinedMediumForm";
    readonly maxMoveFeet: MovementFeet;
    readonly procedure: "movableLightManifestation";
    readonly operation: "create";
    readonly rangeFeet: MovementFeet;
    readonly resource: CantripSpellInvocationResource;
    readonly spacingFeet: MovementFeet;
  };

type RepositionMovableLightManifestationSpellProcedureExecutionShape =
  SpellRuleExecutionFactsOwner & {
    readonly activeEffectRef: BattleEffectExecutionRef;
    readonly sourceManifestationProcedureRef: BattleProcedureExecutionRef;
    readonly maxMoveFeet: MovementFeet;
    readonly procedure: "movableLightManifestation";
    readonly operation: "reposition";
    readonly rangeFeet: MovementFeet;
    readonly spacingFeet: MovementFeet;
  } & (
      | {
          readonly access: CantripSpellAccess;
          readonly resource: CantripSpellInvocationResource;
          readonly actionCost: "magicAction" | "bonusAction";
        }
      | {
          readonly access: SpellEffectSpellAccess;
          readonly resource: NoSpellInvocationResource;
          readonly actionCost: "bonusAction";
        }
    );

export type RepositionMovableLightManifestationSpellProcedureExecution =
  CorrelatedSpellExecution<RepositionMovableLightManifestationSpellProcedureExecutionShape>;

export type SeparateMovableLightManifestationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dimRadiusFeet: MovementFeet;
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: CombatantId;
      readonly durationTicks?: ElapsedTimeTicks;
    } & { readonly durationTicks: ElapsedTimeTicks };
    readonly form: "separateLights";
    readonly maxMoveFeet: MovementFeet;
    readonly procedure: "movableLightManifestation";
    readonly operation: "create";
    readonly rangeFeet: MovementFeet;
    readonly resource: CantripSpellInvocationResource;
    readonly spacingFeet: MovementFeet;
  };

export type DirectConditionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: DirectConditionSpellActiveEffectTemplate;
    readonly procedure: "directCondition";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting | { readonly kind: "self" };
  };

export type DirectConditionRemovalSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly conditionChoices: readonly [
      "blinded",
      "deafened",
      "paralyzed",
      "poisoned",
    ];
    readonly procedure: "directConditionRemoval";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting;
  };

export type DirectHitPointRestorationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: HealingSpellActionCost;
    readonly healing: { readonly expr: DiceExpr };
    readonly procedure: "directHitPointRestoration";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: HealingSpellTargeting;
  };

export type GrantedAreaSaveDamageActionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: typeof GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS.actionCost;
    readonly ability: typeof GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS.ability;
    /** The effect's facts; the casting's turn is bound when it is cast. */
    readonly activeEffect: Omit<
      SpellActiveEffectTemplate<"grantedAreaSaveDamageAction">,
      "damageType" | "castOn"
    >;
    readonly dc: DcSource;
    readonly coneLengthFeet: MovementFeet &
      typeof GRANTED_AREA_SAVE_DAMAGE_CONE_LENGTH_FEET;
    readonly damageDice: PositiveInteger;
    readonly damageDieSize: DamageDieSize &
      typeof GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE;
    readonly damageTypeChoices: readonly [DamageType, ...DamageType[]];
    readonly procedure: "grantedAreaSaveDamageAction";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: typeof GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS.targeting.kind;
      readonly minTargets: typeof GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS.targeting.minTargets;
      readonly maxTargets: typeof GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS.targeting.maxTargets;
    };
  };

/**
 * An Action spell that sets an area up at casting, strikes a smaller area
 * under it, and grants its caster the area save-damage Magic Action to strike
 * again while it lasts (Call Lightning).
 */
export type RepeatableAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction";
    readonly ability: typeof REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS.strike.ability;
    /** The effect's facts; the casting's turn and area are bound when it is cast. */
    readonly activeEffect: Omit<
      SpellActiveEffectTemplate<"grantedAreaSaveDamageAction">,
      "damageType" | "castOn" | "hostAreaId"
    >;
    readonly dc: DcSource;
    /** The area the spell sets up at casting (the storm cloud). */
    readonly targeting: {
      readonly kind: "pointOriginCylinder";
      readonly radiusFeet: MovementFeet;
      readonly heightFeet: MovementFeet;
    };
    /** The radius of the Sphere each strike affects, around a point under the area. */
    readonly strikeRadiusFeet: MovementFeet &
      typeof REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS.strike.radiusFeet;
    readonly damageType: DamageType;
    readonly damageDice: PositiveInteger;
    readonly damageDieSize: DamageDieSize &
      typeof REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS.damage.dieSize;
    readonly procedure: "repeatableAreaSaveDamage";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
  };

export type GrantedAlternateActionCostSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"spellBonusActionStandardAction"> & {
      readonly action: "dash";
    };
    readonly procedure: "grantedAlternateActionCost";
    readonly resource: LeveledSpellInvocationResource;
  };

export type FallingCreatureMitigationReactionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly activeEffect: SpellActiveEffectTemplate<"fallingCreatureMitigationReaction">;
    readonly procedure: "fallingCreatureMitigationReaction";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: number;
    };
  };

export type CollisionRepositionPersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "dex";
    readonly access: LeveledSpellAccess;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: Extract<DamageType, "fire">;
    };
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: {
      readonly kind: "casterActionReposition";
      readonly actionCost: "bonusAction";
      readonly movedAreaOperation: "saveDamage";
      readonly collisionDisposition: "stopAndAffectAdjacent";
    };
    readonly ramMaxMoveFeet: MovementFeet;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginSphereDiameter";
      readonly diameterFeet: MovementFeet;
    };
  };

export type PersistentAreaTraitSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaTrait";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

export type PersistentAreaSaveConditionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "dex";
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveCondition";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginGroundSquare";
      readonly sideFeet: MovementFeet;
    };
  };

export type DirectionalPersistentAreaSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "str";
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly movementCost: {
      readonly multiplier: 2;
      readonly appliesTo: "towardSource";
    };
    readonly procedure: "directionalPersistentArea";
    readonly pushDistanceFeet: MovementFeet;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "selfOriginLine";
      readonly lengthFeet: MovementFeet;
      readonly widthFeet: MovementFeet;
    };
  };

export type CompositeTargetBuffWithAftermathSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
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
    readonly procedure: "compositeTargetBuffWithAftermath";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting & {
      readonly maxTargets: 1;
      readonly requiredTargetDisposition: "willing";
    };
  };

export type HeldLightSpellProcedureExecution = SpellRuleExecutionFactsOwner & {
  readonly access: CantripSpellAccess;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly expiresAt: BattleActiveEffectExpiration;
  readonly light: {
    readonly brightRadiusFeet: MovementFeet;
    readonly dimAdditionalFeet: MovementFeet;
  };
  readonly hurl: HeldLightHurlMechanicalFacts;
  readonly procedure: "heldLight";
  readonly resource: CantripSpellInvocationResource;
};

type HeldLightHurlSpellProcedureExecutionShape =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "ranged_spell_attack";
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "heldLightHurl";
    readonly rangeFeet: MovementFeet;
    readonly resource: CantripSpellInvocationResource;
    readonly sourceEffectRef: BattleEffectExecutionRef;
    readonly sourceHeldLightProcedureRef: BattleProcedureExecutionRef;
    readonly targeting: { readonly kind: "singleCreatureOrObject" };
  };

export type HeldLightHurlSpellProcedureExecution =
  CorrelatedSpellExecution<HeldLightHurlSpellProcedureExecutionShape>;

export type SaveGatedConditionWithRepeatSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: typeof SAVE_GATED_CONDITION_WITH_REPEAT_EXECUTION_FACTS.ability;
    readonly access: LeveledSpellAccess;
    readonly actionCost: typeof SAVE_GATED_CONDITION_WITH_REPEAT_EXECUTION_FACTS.actionCost;
    readonly dc: DcSource;
    readonly procedure: "saveGatedConditionWithRepeat";
    readonly rangeFeet: MovementFeet;
    readonly durationTicks: ElapsedTimeTicks;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: typeof SAVE_GATED_CONDITION_WITH_REPEAT_EXECUTION_FACTS.targeting.kind;
      readonly minTargets: typeof SAVE_GATED_CONDITION_WITH_REPEAT_EXECUTION_FACTS.targeting.minTargets;
      readonly maxTargets: PositiveInteger;
    };
  };

/** Immutable numeric rule facts projected from Slow's failed-save effects. */
export type SaveGatedTurnConstraintFacts = {
  readonly speedRatio: {
    readonly numerator: PositiveInteger &
      (typeof SAVE_GATED_TURN_CONSTRAINT_SPEED_RATIO)["numerator"];
    readonly denominator: PositiveInteger &
      (typeof SAVE_GATED_TURN_CONSTRAINT_SPEED_RATIO)["denominator"];
  };
  readonly armorClassDelta: Integer &
    typeof SAVE_GATED_TURN_CONSTRAINT_ARMOR_CLASS_DELTA;
  readonly dexteritySavingThrowDelta: Integer &
    typeof SAVE_GATED_TURN_CONSTRAINT_DEX_SAVE_DELTA;
  readonly maxAttacks: PositiveInteger &
    typeof SAVE_GATED_TURN_CONSTRAINT_MAX_ATTACKS;
  readonly somaticFailurePercent: PositiveInteger &
    typeof SAVE_GATED_TURN_CONSTRAINT_SOMATIC_FAILURE_PERCENT;
};

export type SaveGatedAreaControlSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "wis";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "saveGatedAreaControl";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginCube";
      readonly sideFeet: MovementFeet;
    };
  };

/**
 * What a stationary damage area does to a creature that saves against it. The
 * save halves the damage of Insect Plague's swarm, which obscures its Sphere;
 * Black Tentacles' square of ground damages and restrains a creature that
 * fails, and does nothing to one that succeeds. Wall of Fire asks for a save
 * that halves its damage only as it appears: a creature that enters it, or
 * ends its turn by it, takes the damage without one. Wind Wall harms a creature
 * only as it appears; the wall that stays deflects projectiles.
 */
type StationaryPersistentAreaHazardFacts =
  | {
      readonly hazard: { readonly kind: "damageHalvedOnSave" };
      readonly ability: "con";
      readonly targeting: {
        readonly kind: "pointOriginSphere";
        readonly radiusFeet: MovementFeet;
      };
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "piercing">;
      };
    }
  | {
      readonly hazard: { readonly kind: "damageAndRestrained" };
      readonly ability: "str";
      readonly targeting: {
        readonly kind: "pointOriginGroundSquare";
        readonly sideFeet: MovementFeet;
      };
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "bludgeoning">;
      };
    }
  | {
      readonly hazard: { readonly kind: "damageWithoutSaveAfterAppearance" };
      readonly ability: "dex";
      readonly targeting: PointOriginWallTargeting;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "fire">;
      };
    }
  | {
      readonly hazard: { readonly kind: "deflectingWindAfterAppearance" };
      readonly ability: "str";
      readonly targeting: PointOriginDeflectingWallTargeting;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: Extract<DamageType, "bludgeoning">;
      };
    };

export type StationaryPersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "stationary" };
    /** The spell, for "Combining Spell Effects" between overlapping castings. */
    readonly spellCombiningKey: SpellCombiningKey;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
  } & StationaryPersistentAreaHazardFacts;

// A self-origin Emanation that moves with its caster (Spirit Guardians): the
// caster designates creatures it leaves unaffected and picks one of the damage
// types at casting; every other creature in it has its Speed multiplied by
// the ratio and saves when the Emanation enters its space, it enters the
// Emanation, or it ends its turn there.
export type OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "wis";
    readonly access: LeveledSpellAccess;
    readonly damage: OriginAttachedPersistentAreaDamage;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: OriginAttachedPersistentAreaLifecycle;
    /** A standard action the caster can take as a Bonus Action while the spell lasts. */
    readonly casterBonusAction: OriginAttachedPersistentAreaCasterBonusAction;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "selfOriginEmanation";
      readonly radiusFeet: MovementFeet;
    };
    /** The spell, for "Combining Spell Effects" with its halved Speed. */
    readonly spellCombiningKey: SpellCombiningKey;
  };

// Something the spell puts in a space and that stays there, affecting enemies
// near it (Guardian of Faith): an enemy saves when it enters the area for the
// first time on a turn and when it starts its turn there, against damage the
// spell fixes, and the spell ends once it has dealt so much damage in all.
export type SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "dex";
    readonly access: LeveledSpellAccess;
    readonly damage: SpatialManifestationPersistentAreaDamage;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: SpatialManifestationPersistentAreaLifecycle;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: Extract<
      SpellTargeting,
      { readonly kind: "unoccupiedSpaceOriginEmanation" }
    >;
    /** The spell, for "Combining Spell Effects" between overlapping castings. */
    readonly spellCombiningKey: SpellCombiningKey;
  };

// Something the spell puts in a space that its caster moves when they move on
// their turn (Conjure Animals): the caster may force a creature they see to
// save when it comes within reach of the pack, enters the area around it or
// ends its turn there, against damage that a success avoids; and the caster has
// Advantage on some saving throws while they are near it.
export type CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "dex";
    readonly access: LeveledSpellAccess;
    readonly damage: CasterMoveRepositionPersistentAreaDamage;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: CasterMoveRepositionPersistentAreaLifecycle;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: Extract<
      SpellTargeting,
      { readonly kind: "unoccupiedSpaceOriginEmanation" }
    >;
    /** The spell, for "Combining Spell Effects" between overlapping castings. */
    readonly spellCombiningKey: SpellCombiningKey;
  };

// Something the spell puts in a space that strikes one enemy of its caster near
// it at the start of each of the caster's turns (Faithful Hound): a Dexterity
// save against damage that a success avoids. Its caster can take a Magic action
// on a later turn to move it, and it is gone once the two are too far apart.
export type SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "dex";
    readonly access: LeveledSpellAccess;
    readonly damage: SourceTurnStrikePersistentAreaDamage;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: SourceTurnStrikePersistentAreaLifecycle;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    /** The radius is how near to it the creature it strikes must be. */
    readonly targeting: Extract<
      SpellTargeting,
      { readonly kind: "unoccupiedSpaceOriginEmanation" }
    >;
    /** The spell, for "Combining Spell Effects" between castings that strike one creature. */
    readonly spellCombiningKey: SpellCombiningKey;
  };

/** The damage of a strike at the start of the caster's turn, rolled at each failed save. */
export type SourceTurnStrikePersistentAreaDamage = {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
};

/**
 * How far a Magic action moves what strikes at the start of the caster's
 * turns, and how far from it the caster can be before the spell ends.
 */
export type SourceTurnStrikePersistentAreaLifecycle = {
  readonly kind: "sourceTurnStrike";
  readonly maxMoveFeet: MovementFeet;
  readonly endsBeyondCasterFeet: MovementFeet;
};

/** The save damage of a pack its caster moves, rolled at each failed save. */
export type CasterMoveRepositionPersistentAreaDamage = {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
};

/**
 * How far the caster can move a pack on their turn, and the ability whose
 * saving throws they have Advantage on while they are within so many feet of it.
 */
export type CasterMoveRepositionPersistentAreaLifecycle = {
  readonly kind: "casterMoveReposition";
  readonly maxMoveFeet: MovementFeet;
  readonly casterSavingThrowAdvantage: {
    readonly ability: Ability;
    readonly withinFeet: MovementFeet;
  };
};

/** A manifestation's save damage: an amount the spell fixes, never rolled. */
export type SpatialManifestationPersistentAreaDamage = {
  readonly amount: PositiveInteger;
  readonly damageType: DamageType;
};

/** How a manifestation ends before its duration: once it has dealt this much damage in all. */
export type SpatialManifestationPersistentAreaLifecycle = {
  readonly kind: "spatialManifestation";
  readonly endsAfterTotalDamage: PositiveInteger;
};

/**
 * A moving Emanation's save damage: the caster picks its type at casting
 * (Spirit Guardians), or the spell fixes it (Conjure Woodland Beings).
 */
export type OriginAttachedPersistentAreaDamage =
  | {
      readonly kind: "castingChoice";
      readonly expr: DiceExpr;
      readonly damageTypeChoices: readonly [
        Extract<DamageType, "radiant">,
        Extract<DamageType, "necrotic">,
      ];
    }
  | {
      readonly kind: "fixed";
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };

/**
 * Whether each trigger of a moving Emanation forces the creature's save, or
 * the caster may force it ("you can force that creature to make a ... save").
 */
export const ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_APPLICATIONS = [
  "forcedOnEveryTrigger",
  "casterMayForce",
] as const;

/**
 * How a moving Emanation treats the creatures in it: whether the caster
 * designates creatures it leaves unaffected at casting, whether the others'
 * Speed is halved in it, and whether its triggers force the save or let the
 * caster force it.
 */
export type OriginAttachedPersistentAreaLifecycle = {
  readonly targetVisibility?: "caster_can_see";
  readonly kind: "originAttached";
  readonly unaffectedCreatures: "casterDesignatesAtCasting" | "noneDesignated";
  readonly memberSpeed:
    | {
        readonly kind: "ratio";
        readonly numerator: 1;
        readonly denominator: 2;
      }
    | { readonly kind: "unchanged" };
  readonly saveApplication: (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_APPLICATIONS)[number];
};

/** The standard action, if any, a moving Emanation lets its caster take as a Bonus Action. */
export type OriginAttachedPersistentAreaCasterBonusAction =
  | { readonly kind: "none" }
  | { readonly kind: "standardAction"; readonly action: "disengage" };

export type FixedCostMovementReplacementSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"fixedCostMovementReplacement"> & {
      readonly movementCostFeet: MovementFeet;
      readonly maxJumpDistanceFeet: MovementFeet;
    };
    readonly procedure: "fixedCostMovementReplacement";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: number;
      readonly requiredTargetDisposition: "willing";
    };
  };

export type ControlledVerticalSuspensionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "con";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: Omit<
      Omit<
        ControlledVerticalSuspensionActiveEffect,
        "altitudeFeet" | "targetIsWilling"
      >,
      "sourceProcedureRef" | "effectRef"
    >;
    readonly dc: DcSource;
    readonly maxAltitudeChangeFeet: MovementFeet;
    readonly maxInitialRiseFeet: MovementFeet;
    readonly procedure: "controlledVerticalSuspension";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting;
  };

export type EnclosingBarrierSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "dex";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: Omit<
      EnclosingBarrierActiveEffect,
      "sourceProcedureRef" | "effectRef"
    >;
    readonly dc: DcSource;
    readonly maxTargetSize: Size;
    readonly procedure: "enclosingBarrier";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargetListTargeting;
  };

export type CreatureTypeWardedAreaSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly durationTicks: ElapsedTimeTicks;
    readonly magicalCrossingSave: RollModifierSpellSaveGate;
    readonly procedure: "creatureTypeWardedArea";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "creatureTypeWardedCylinder";
      readonly radiusFeet: MovementFeet;
      readonly heightFeet: MovementFeet;
      readonly creatureTypeChoices: ReadonlyNonEmptyArray<CreatureType>;
    };
  };

export type SunlightEmissionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly dimAdditionalFeet: MovementFeet;
    readonly dispelledSpellCreatedDarknessMaxSpellLevel: BattleSpellEffectLevel;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "sunlightEmission";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOrObjectOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

export type MovementCostAreaSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly feetPerFoot: PositiveInteger;
    readonly procedure: "movementCostArea";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

export type SoundlessAreaSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "soundlessArea";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

export type IllusoryImageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner &
    SpellIllusoryImageFacts & {
      readonly access: LeveledSpellAccess;
      readonly expiresAt: SpellSlotDurationExpiration;
      readonly procedure: "illusoryImage";
      readonly resource: LeveledSpellInvocationResource;
      readonly targeting: {
        readonly kind: "visibleSpotCube";
        readonly sideFeet: MovementFeet;
      };
    };

export type MagicalDarknessPointOriginSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly dispelledSpellCreatedLightMaxSpellLevel: BattleSpellEffectLevel;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "magicalDarknessPointOrigin";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

export type WeaponAttackDamageEnhancementSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly bonus: 1 | 2 | 3;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "weaponAttackDamageEnhancement";
    readonly resource: LeveledSpellInvocationResource;
  };

export type MakeStableSpellProcedureExecution = SpellRuleExecutionFactsOwner & {
  readonly access: CantripSpellAccess;
  readonly actionCost: "magicAction" | "bonusAction";
  readonly procedure: "makeStable";
  readonly rangeFeet: MovementFeet;
  readonly resource: CantripSpellInvocationResource;
};

export type ReviveDeadCreatureSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly procedure: "reviveDeadCreature";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly revival: SpellRevival;
  };

export type CurseRemovalSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly procedure: "curseRemoval";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: { readonly kind: "singleCreatureOrObject" };
  };

export type MarkedDamageRiderCastSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly abilityCheckBehavior: MarkedDamageRiderCastAbilityCheckBehavior;
    readonly access: LeveledSpellAccess;
    readonly action: "cast";
    readonly actionCost: "magicAction" | "bonusAction";
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly expiresAt: BattleActiveEffectExpiration;
    readonly procedure: "markedDamageRider";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly retargetTiming: MarkedDamageRiderRetargetTiming;
    readonly isCurse?: true;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type MarkedDamageRiderTransferSpellProcedureExecution = {
  readonly action: "transfer";
  readonly activeEffectRef: BattleEffectExecutionRef;
  readonly activeEffectSourceProcedureRef: BattleProcedureExecutionRef;
  readonly procedure: "markedDamageRider";
};

export type DuplicateHitInterceptionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"duplicateHitInterception">;
    readonly procedure: "duplicateHitInterception";
    readonly resource: LeveledSpellInvocationResource;
  };

export type DirectedRepositionPersistentAreaSaveDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "con";
    readonly access: LeveledSpellAccess;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: Extract<DamageType, "radiant">;
    };
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: {
      readonly kind: "casterActionReposition";
      readonly actionCost: "magicAction";
      readonly movedAreaOperation: "saveDamage";
      readonly collisionDisposition: "ignoreObstacles";
    };
    readonly rangeFeet: MovementFeet;
    readonly repositionMaxMoveFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginCylinder";
      readonly radiusFeet: MovementFeet;
      readonly heightFeet: MovementFeet;
    };
  };

export type ObjectContactDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "objectContactDamage";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: { readonly kind: "singleManufacturedMetalObject" };
  };

export type ObjectContactDamageRepeatSpellProcedureExecution = {
  readonly activeEffectRef: BattleEffectExecutionRef;
  readonly activeEffectSourceProcedureRef: BattleProcedureExecutionRef;
  readonly procedure: "objectContactDamageRepeat";
};

export type ObjectLightClassCantripSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly expiresAt: BattleActiveEffectExpiration;
    readonly light: {
      readonly kind: "brightAndDim";
      readonly brightRadiusFeet: MovementFeet;
      readonly dimAdditionalFeet: MovementFeet;
    };
    readonly procedure: "objectLight";
    readonly resource: CantripSpellInvocationResource;
    readonly targeting: {
      readonly kind: "singleObject";
      readonly object: {
        readonly kind: "lightCantripObject";
        readonly maxSize: Size;
      };
    };
  };

export type ObjectLightPreparedSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly expiresAt: BattleActiveEffectExpiration;
    readonly light: {
      readonly kind: "brightAndDim";
      readonly brightRadiusFeet: MovementFeet;
      readonly dimAdditionalFeet: MovementFeet;
    };
    readonly procedure: "objectLight";
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "singleObject";
      readonly object: { readonly kind: "touchedObject" };
    };
  };

export type OngoingSpellEndSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly procedure: "ongoingSpellEnd";
    readonly rangeFeet: MovementFeet;
    readonly abilityCheckDcBase: DifficultyClass;
    readonly resource: LeveledSpellInvocationResource;
  };

export type PersistentArmorEffectPreparedSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly activeEffect: PersistentArmorSpellActiveEffectTemplate;
    readonly procedure: "persistentArmorEffect";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
  };

export type PersistentArmorEffectArmorOfShadowsSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: ArmorOfShadowsSpellAccess;
    readonly activeEffect: PersistentArmorSpellActiveEffectTemplate;
    readonly procedure: "persistentArmorEffect";
    readonly rangeFeet: MovementFeet;
    readonly resource: NoSpellInvocationResource;
  };

export type RepeatedDamageAllocationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "repeatedDamageAllocation";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "repeatedEffectTargetAllocation";
      readonly repeatedEffectCount: number;
    };
  };

export type RollModifierWithoutAbilityChoiceApplicationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly abilityChoices: null;
    readonly access: LeveledSpellAccess | CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly effect: SpellActiveEffectTemplate<"d20RollModifier">;
    readonly procedure: "rollModifier";
    readonly rangeFeet: MovementFeet;
    readonly resource:
      | LeveledSpellInvocationResource
      | CantripSpellInvocationResource;
    readonly saveGate: RollModifierSpellSaveGate | null;
    readonly targeting: RollModifierSpellTargeting;
  };

export type RollModifierWithAbilityChoiceApplicationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly abilityChoiceApplication: "single" | "perTarget";
    readonly abilityChoices: readonly Ability[];
    readonly access: LeveledSpellAccess | CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly effect: AbilityCheckRollModeSpellEffect;
    readonly procedure: "rollModifier";
    readonly rangeFeet: MovementFeet;
    readonly resource:
      | LeveledSpellInvocationResource
      | CantripSpellInvocationResource;
    readonly saveGate: RollModifierSpellSaveGate | null;
    readonly targeting: RollModifierSpellTargeting;
  };

export type TargetingSaveInterdictionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"targetingSaveInterdiction"> & {
      readonly save: {
        readonly ability: "wis";
        readonly dc: DcSource;
      };
    };
    readonly procedure: "targetingSaveInterdiction";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: 1;
    };
  };

export type SaveGatedAttackRollAdvantageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: Ability;
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly effect: SpellActiveEffectTemplate<"saveGatedTargetProjection">;
    readonly illumination: DimIlluminationEmissionFacts;
    readonly procedure: "saveGatedAttackRollAdvantage";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: SpellTargeting;
  };

export type SaveGatedConditionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: Ability;
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly effect: SaveGatedConditionSpellEffect;
    readonly procedure: "saveGatedCondition";
    readonly addressee?: SpellAddresseeRequirement;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly saveRollModeRule: SpellSavingThrowRollModeRule | null;
    readonly targetCreatureTypes: readonly CreatureType[] | null;
    readonly targeting: SaveGatedConditionSpellTargeting;
  };

export type SaveGatedConditionImmunitySpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: Ability;
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffects: readonly [
      ConditionImmunityActiveEffectTemplate,
      ConditionImmunityActiveEffectTemplate,
    ];
    readonly dc: DcSource;
    readonly procedure: "saveGatedConditionImmunity";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targetCreatureTypes: readonly CreatureType[];
    readonly targeting: {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

/** A save-gated damage spell's casting time; a Reaction carries its trigger. */
export type SaveGatedDamageCastingTime =
  | { readonly kind: "action" }
  | {
      readonly kind: "reaction";
      readonly trigger: DamageTakenReactionTrigger;
    };

export type SaveGatedDamageClassCantripSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: Ability;
    readonly access: CantripSpellAccess;
    readonly additionalDamageComponents: readonly {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    }[];
    readonly castingTime: SaveGatedDamageCastingTime;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly dc: DcSource;
    readonly failedSaveAbilityChoices: readonly Ability[] | null;
    readonly failedSaveConditionEffects: readonly SpellFailedSaveConditionEffect[];
    readonly failedSavePostDamageRiders: readonly SpellFailedSavePostDamageRider[];
    readonly postSaveAreaEffect?: SpellPostSaveAreaEffect;
    readonly procedure: "saveGatedDamage";
    readonly spellCombiningKey: SpellCombiningKey;
    readonly rangeFeet: MovementFeet;
    readonly resource: CantripSpellInvocationResource;
    readonly saveRollModeRule: SpellSavingThrowRollModeRule | null;
    readonly saveCoverBenefit: SaveCoverBenefit;
    readonly successDamage: "none" | "half";
    readonly targeting: SaveGatedDamageSpellTargeting;
  };

export type SaveGatedDamagePreparedSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: Ability;
    readonly access: LeveledSpellAccess;
    readonly additionalDamageComponents: readonly {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    }[];
    readonly castingTime: SaveGatedDamageCastingTime;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly dc: DcSource;
    readonly failedSaveAbilityChoices: readonly Ability[] | null;
    readonly failedSaveConditionEffects: readonly SpellFailedSaveConditionEffect[];
    readonly failedSavePostDamageRiders: readonly SpellFailedSavePostDamageRider[];
    readonly postSaveAreaEffect?: SpellPostSaveAreaEffect;
    readonly procedure: "saveGatedDamage";
    readonly spellCombiningKey: SpellCombiningKey;
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly saveRollModeRule: SpellSavingThrowRollModeRule | null;
    readonly saveCoverBenefit: SaveCoverBenefit;
    readonly successDamage: "none" | "half";
    readonly targeting: SaveGatedDamageSpellTargeting;
  };

export type ScalarBuffSpellProcedureExecution = SpellRuleExecutionFactsOwner & {
  readonly access: LeveledSpellAccess;
  readonly actionCost: HealingSpellActionCost;
  readonly effect: ScalarBuffSpellEffect;
  readonly procedure: "scalarBuff";
  readonly rangeFeet: MovementFeet;
  readonly resource: LeveledSpellInvocationResource;
  readonly targeting: ScalarBuffSpellTargeting;
};

export type SeeInvisibleObserverSightSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"seeInvisibleAndEthereal">;
    readonly procedure: "seeInvisibleObserverSight";
    readonly resource: LeveledSpellInvocationResource;
  };

export type SelfTeleportSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly maxDistanceFeet: MovementFeet;
    readonly procedure: "selfTeleport";
    readonly resource: LeveledSpellInvocationResource;
  };

export type CreatureSummoningSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly procedure: "creatureSummoning";
    readonly resource: LeveledSpellInvocationResource;
    readonly spellCombiningKey: SpellCombiningKey;
    readonly summoning: SpellCreatureSummoning;
  };

export type CreatureReanimationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly procedure: "creatureReanimation";
    readonly resource: LeveledSpellInvocationResource;
    readonly spellCombiningKey: SpellCombiningKey;
    readonly reanimation: SpellCreatureReanimation;
  };

export type AccompaniedTeleportationSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly procedure: "accompaniedTeleportation";
    readonly resource: LeveledSpellInvocationResource;
    readonly teleportation: SpellAccompaniedTeleportation;
  };

export type SelfTransformationModeSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: CombatantId;
      readonly durationTicks?: ElapsedTimeTicks;
    } & { readonly durationTicks: ElapsedTimeTicks };
    readonly modeChoices: readonly [
      "aquaticAdaptation" | "changeAppearance" | "naturalWeapons",
      ...("aquaticAdaptation" | "changeAppearance" | "naturalWeapons")[],
    ];
    readonly naturalWeaponFacts: SelfTransformationNaturalWeaponFacts;
    readonly procedure: "selfTransformationMode";
    readonly resource: LeveledSpellInvocationResource;
  };

export type TriggeredArmorDefenseSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly armorClassBonus: number;
    readonly negatesRepeatedDamageAllocation: true;
    readonly procedure: "triggeredArmorDefense";
    readonly resource: LeveledSpellInvocationResource;
    /** The spell, for "Combining Spell Effects" with its Armor Class bonus. */
    readonly spellCombiningKey: SpellCombiningKey;
  };

export const StagedSaveConditionAutomaticSuccessPredicatesSchema = Schema.Tuple(
  [
    Schema.Struct({
      kind: Schema.Literal(
        STAGED_SAVE_CONDITION_EXECUTION_FACTS.automaticSuccessPredicates[0]
          .kind,
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal(
        STAGED_SAVE_CONDITION_EXECUTION_FACTS.automaticSuccessPredicates[1]
          .kind,
      ),
      condition: Schema.Literal(
        STAGED_SAVE_CONDITION_EXECUTION_FACTS.automaticSuccessPredicates[1]
          .condition,
      ),
    }),
  ],
);
export type StagedSaveConditionAutomaticSuccessPredicates =
  typeof StagedSaveConditionAutomaticSuccessPredicatesSchema.Type;

export const StagedSaveConditionEscapeActionSchema = Schema.Struct({
  kind: Schema.Literal(STAGED_SAVE_CONDITION_EXECUTION_FACTS.escapeAction.kind),
  actor: Schema.Literal(
    STAGED_SAVE_CONDITION_EXECUTION_FACTS.escapeAction.actor,
  ),
  cost: Schema.Literal(STAGED_SAVE_CONDITION_EXECUTION_FACTS.escapeAction.cost),
  method: Schema.Literal(
    STAGED_SAVE_CONDITION_EXECUTION_FACTS.escapeAction.method,
  ),
});
export type StagedSaveConditionEscapeAction =
  typeof StagedSaveConditionEscapeActionSchema.Type;

export type StagedSaveConditionSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: typeof STAGED_SAVE_CONDITION_EXECUTION_FACTS.ability;
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "stagedSaveCondition";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: typeof STAGED_SAVE_CONDITION_EXECUTION_FACTS.targeting.kind;
      readonly radiusFeet: MovementFeet;
    };
    readonly automaticSuccessPredicates: StagedSaveConditionAutomaticSuccessPredicates;
    readonly escapeAction: StagedSaveConditionEscapeAction;
  };

/**
 * An area that knocks creatures Prone and breaks their Concentration, on
 * Difficult Terrain: they save when they enter it and when they start a turn
 * there.
 */
export type ProneAndConcentrationLossAreaHazard = {
  readonly hazard: { readonly kind: "proneAndConcentrationLoss" };
  readonly ability: "dex";
  readonly targeting: {
    readonly kind: "pointOriginCylinder";
    readonly radiusFeet: MovementFeet;
    readonly heightFeet: MovementFeet;
  };
};

/**
 * An area that poisons a creature that starts its turn there, until that turn
 * ends, and keeps it from actions and Bonus Actions meanwhile. A strong wind
 * ends it.
 */
export type PoisonedWithoutActionsAreaHazard = {
  readonly hazard: {
    readonly kind: "poisonedWithoutActions";
    readonly environmentalEnd: "strongWind";
  };
  readonly ability: "con";
  readonly targeting: {
    readonly kind: "pointOriginSphere";
    readonly radiusFeet: MovementFeet;
  };
};

export type PersistentAreaSaveCompositeHazard =
  | ProneAndConcentrationLossAreaHazard
  | PoisonedWithoutActionsAreaHazard;

export type PersistentAreaSaveCompositeSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveComposite";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
  } & PersistentAreaSaveCompositeHazard;

export type SaveGatedTurnConstraintBundleSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "wis";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly constraints: SaveGatedTurnConstraintFacts;
    readonly maxTargets: 6;
    readonly procedure: "saveGatedTurnConstraintBundle";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginCube";
      readonly sideFeet: MovementFeet;
    };
  };

export type SaveGatedRolledTurnBehaviorSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "wis";
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "saveGatedRolledTurnBehavior";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: Extract<
      SpellTargeting,
      { readonly kind: "pointOriginSphere" }
    >;
    readonly turnBehavior: RolledTurnBehaviorTable;
  };

/**
 * The push a hit of the cantrip offers a creature of at most this size: up to
 * this many feet straight away from the caster (Repelling Blast).
 */
export type CantripHitPush = {
  readonly largestTargetSize: Size;
  readonly upToFeet: PositiveInteger;
};

export type SpellAttackDamageClassCantripSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "ranged_spell_attack" | "melee_spell_attack";
    readonly damage: SpellAttackDamagePayload;
    readonly laterDamage: SpellTurnEndDamage | null;
    readonly missDamage: SpellAttackMissDamage;
    readonly objectHitEffect: SpellObjectHitEffect;
    readonly postDamageRiders: readonly SpellPostDamageRider[];
    readonly procedure: "spellAttackDamage";
    readonly rangeFeet: MovementFeet;
    /** The spell, for "Combining Spell Effects" between its riders' effects. */
    readonly spellCombiningKey: SpellCombiningKey;
    readonly resource: CantripSpellInvocationResource;
    readonly targeting: SpellAttackDamageTargeting;
    readonly hitPush?: CantripHitPush;
  };

export type SpellAttackDamagePreparedSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "ranged_spell_attack" | "melee_spell_attack";
    readonly damage: SpellAttackDamagePayload;
    readonly laterDamage: SpellTurnEndDamage | null;
    readonly missDamage: SpellAttackMissDamage;
    readonly objectHitEffect: SpellObjectHitEffect;
    readonly postDamageRiders: readonly SpellPostDamageRider[];
    readonly procedure: "spellAttackDamage";
    readonly rangeFeet: MovementFeet;
    /** The spell, for "Combining Spell Effects" between its riders' effects. */
    readonly spellCombiningKey: SpellCombiningKey;
    readonly resource: LeveledSpellInvocationResource;
    readonly repeatSiphonDurationTicks?: ElapsedTimeTicks;
    readonly targeting: SpellAttackDamageTargeting;
  };

export type SpellSiphoningAttackLiveProcedureExecution = Omit<
  SpellAttackDamagePreparedSpellProcedureExecution,
  "access" | "resource" | "attackKind" | "repeatSiphonDurationTicks"
> & {
  readonly access: SpellEffectSpellAccess;
  readonly resource: NoSpellInvocationResource;
  readonly attackKind: "melee_spell_attack";
  readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
};

export type SpellAttackSequenceClassCantripSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "ranged_spell_attack";
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "spellAttackSequence";
    readonly rangeFeet: MovementFeet;
    readonly resource: CantripSpellInvocationResource;
    readonly targeting: CantripSpellAttackSequenceTargeting;
    readonly hitPush?: CantripHitPush;
  };

export type SpellAttackSequencePreparedSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "ranged_spell_attack";
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "spellAttackSequence";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: PreparedSpellAttackSequenceTargeting;
  };

export type SpellCreatedHeldObjectSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: Omit<
      SpellCreatedHeldObjectActiveEffect,
      "sourceProcedureRef" | "effectRef"
    > & { readonly objectState: { readonly kind: "held" } };
    readonly procedure: "spellCreatedHeldObject";
    readonly resource: LeveledSpellInvocationResource;
  };

export type SpellCreatedHeldObjectAttackSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: SpellEffectSpellAccess;
    readonly sourceEffectRef: BattleEffectExecutionRef;
    readonly sourceHeldObjectProcedureRef: BattleProcedureExecutionRef;
    readonly attackBonus: AttackBonus;
    readonly attackKind: "melee_spell_attack";
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly procedure: "spellCreatedHeldObjectAttack";
    readonly rangeFeet: MovementFeet;
    readonly resource: NoSpellInvocationResource;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type SpellCreatedHeldObjectReEvokeSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: SpellEffectSpellAccess;
    readonly actionCost: "bonusAction";
    readonly sourceEffectRef: BattleEffectExecutionRef;
    readonly sourceHeldObjectProcedureRef: BattleProcedureExecutionRef;
    readonly procedure: "spellCreatedHeldObjectReEvoke";
    readonly resource: NoSpellInvocationResource;
  };

export type SpellHostedWeaponAttackSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly attackBonus: AttackBonus;
    readonly bonusDamage: SpellHostedWeaponAttackBonusDamageApplicability;
    readonly componentWeaponObjectId: BattleObjectId;
    /** Which stock of the weapon's ammunition is fired: omission, nonmagical. */
    readonly ammunitionMagicBonus?: WeaponMagicBonus;
    readonly damageTypeChoices: readonly DamageType[];
    readonly procedure: "spellHostedWeaponAttack";
    readonly resource: CantripSpellInvocationResource;
    readonly spellcastingAbilityModifier: AbilityModifier;
  };

export type AreaMovementDistanceDamageSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: Extract<DamageType, "piercing">;
    };
    readonly damagePerFeet: MovementFeet;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "areaMovementDistanceDamage";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    };
  };

type CreateSpatialMeleeSpellAttackProxySpellProcedureExecutionShape =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "bonusAction";
    readonly attackBonus: AttackBonus;
    readonly attackKind: "melee_spell_attack";
    readonly damage: {
      readonly kind: "fixedSpellAttackDamage";
      readonly expr: DiceExpr;
      readonly damageType: Extract<DamageType, "force">;
    };
    readonly durationTicks: ElapsedTimeTicks;
    readonly forceReachFeet: MovementFeet;
    readonly procedure: "spatialMeleeSpellAttackProxy";
    readonly operation: "createAndAttack";
    readonly rangeFeet: MovementFeet;
    readonly repeatMoveMaxFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type CreateSpatialMeleeSpellAttackProxySpellProcedureExecution =
  CorrelatedSpellExecution<CreateSpatialMeleeSpellAttackProxySpellProcedureExecutionShape>;

export type RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution = {
  readonly activeEffectRef: BattleEffectExecutionRef;
  readonly activeEffectSourceProcedureRef: BattleProcedureExecutionRef;
  readonly procedure: "spatialMeleeSpellAttackProxy";
  readonly operation: "repositionAndAttack";
};

export const TemporaryAbilityCheckRollModeSelectedModeSchema = Schema.Struct({
  kind: Schema.Literal("abilityCheckRollMode"),
  ability: Schema.Literal("cha"),
  skill: Schema.Literal("intimidation"),
  rollMode: Schema.Literal("advantage"),
  effectDuration: Schema.Literal("spellDuration"),
});
export type TemporaryAbilityCheckRollModeSelectedMode =
  typeof TemporaryAbilityCheckRollModeSelectedModeSchema.Type;

export const TemporaryAbilityCheckRollModeConcurrentDurationModeLimitSchema =
  Schema.Struct({ maximumActive: Schema.Literal(3) });
export type TemporaryAbilityCheckRollModeConcurrentDurationModeLimit =
  typeof TemporaryAbilityCheckRollModeConcurrentDurationModeLimitSchema.Type;

export type TemporaryAbilityCheckRollModeSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: CantripSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"temporaryAbilityCheckRollMode">;
    readonly procedure: "temporaryAbilityCheckRollMode";
    readonly rangeFeet: MovementFeet;
    readonly resource: CantripSpellInvocationResource;
    readonly selectedMode: TemporaryAbilityCheckRollModeSelectedMode;
    readonly concurrentDurationModeLimit: TemporaryAbilityCheckRollModeConcurrentDurationModeLimit;
  };

export type LinkedDefenseResistanceDamageShareSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly activeEffect: SpellActiveEffectTemplate<"linkedDefenseResistanceDamageShare">;
    readonly connectionRangeFeet: MovementFeet;
    readonly procedure: "linkedDefenseResistanceDamageShare";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
  };

export type WeaponDamageRiderSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    /** The rider's facts; the casting's turn is bound when it is cast. */
    readonly activeEffect: Omit<
      SpellActiveEffectTemplate<"spellWeaponDamageRider">,
      "castOn"
    >;
    readonly procedure: "weaponDamageRider";
    readonly resource: LeveledSpellInvocationResource;
  };

export type PersistentAreaSaveConditionEscapeSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly ability: "dex";
    readonly access: LeveledSpellAccess;
    readonly dc: DcSource;
    readonly durationTicks: ElapsedTimeTicks;
    readonly procedure: "persistentAreaSaveConditionEscape";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "pointOriginCube";
      readonly sideFeet: MovementFeet;
    };
  };

/**
 * Authored-free facts shared by companion admission and the retained-companion
 * lifecycle. Its execution carries the ritual-or-slot casting distinction
 * directly, so it does not invent a battle action or duplicate durable
 * companion state.
 */
export type SpawnedCompanionLifecycleExecutionFacts = {
  readonly procedure: "spawnedCompanionLifecycle";
  readonly casting: {
    readonly kind: "ritualOrPreparedSlot";
    readonly castingTimeMinutes: 60;
    readonly nonRitualSlotLevel: 1;
  };
  readonly initialPlacement: {
    readonly kind: "unoccupiedSpaceWithinRange";
    readonly rangeFeet: MovementFeet;
  };
  readonly formEligibility: {
    readonly baseCreatureType: "beast";
    readonly challengeRating: 0;
    readonly creatureTypeOverrides: readonly ["celestial", "fey", "fiend"];
  };
  readonly lifecycle: {
    readonly maximumCompanionsPerOwner: 1;
    readonly recastDisposition: "adoptEligibleForm";
    readonly zeroHitPointsDisposition: "disappearUntilRecast";
    readonly temporaryDismissal: {
      readonly actionCost: "magicAction";
      readonly destination: "pocketDimension";
    };
    readonly recall: {
      readonly actionCost: "magicAction";
      readonly destination: "unoccupiedSpaceWithinRange";
      readonly rangeFeet: MovementFeet;
    };
  };
  readonly control: {
    readonly initiative: "own";
    readonly agency: "independentObeysCommands";
    readonly canAttack: false;
  };
  readonly telepathyRangeFeet: MovementFeet;
  readonly sharedSensesActionCost: "bonusAction";
  readonly touchSpellProxy: {
    readonly requiredSpellRange: "touch";
    readonly companionRangeFeet: MovementFeet;
    readonly companionActionCost: "reaction";
    readonly timing: "cast";
  };
};

/**
 * What a member of a spell's aura gains: Resistance to a damage type, a Hit
 * Point maximum that can't be reduced, and, for a member that starts its turn
 * with 0 Hit Points, Hit Points it regains (Aura of Life); Advantage on its
 * saving throws, Disadvantage on attack rolls against it, and a saving throw
 * that an attacker of the listed creature types makes when it hits the member
 * with a melee attack roll, on a failure having the condition until the end
 * of its next turn (Holy Aura); and extra damage, of a type the caster picks
 * for each attack, when the caster hits the member with an attack (Conjure
 * Minor Elementals).
 */
export type SpellEmanationAuraMemberGrant =
  | { readonly kind: "resistedDamageType"; readonly damageType: DamageType }
  | { readonly kind: "hitPointMaximumProtection" }
  | {
      readonly kind: "zeroHitPointTurnStartHealing";
      readonly hitPoints: PositiveInteger;
    }
  | { readonly kind: "savingThrowAdvantage" }
  | { readonly kind: "attackRollDisadvantageAgainst" }
  | {
      readonly kind: "meleeHitAttackerSave";
      readonly attackerCreatureTypes: readonly [
        CreatureType,
        ...CreatureType[],
      ];
      readonly ability: Ability;
      readonly failedSaveCondition: Condition;
    }
  | {
      readonly kind: "originAttackHitDamage";
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageTypeChoices: readonly [DamageType, ...DamageType[]];
      };
    };

/**
 * How a spell's Emanation treats its own caster: always one of its members
 * (Aura of Life's "you and your allies"), a member when the table reports the
 * caster among the creatures it chose (Holy Aura's "creatures of your
 * choice"), or never affected (Spirit Guardians).
 */
export const SPELL_EMANATION_AURA_ORIGIN_ROLES = [
  "member",
  "reported",
  "unaffected",
] as const;

/** How a spell's Emanation treats its own caster. */
export type SpellEmanationAuraOriginRole =
  (typeof SPELL_EMANATION_AURA_ORIGIN_ROLES)[number];

/**
 * The roles of the caster of a spell aura that gives its members grants: the
 * caster is a member always or when reported.
 */
export const SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES = [
  "member",
  "reported",
] as const satisfies readonly SpellEmanationAuraOriginRole[];

// A Concentration aura in a self-origin Emanation that moves with its caster
// and gives its members the grants (Aura of Life, Holy Aura). The table
// reports the members.
export type SpellEmanationAuraSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: LeveledSpellAccess;
    readonly actionCost: "magicAction" | "bonusAction";
    readonly originRole: (typeof SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES)[number];
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: CombatantId;
      readonly durationTicks: ElapsedTimeTicks;
    };
    readonly memberGrants: readonly [
      SpellEmanationAuraMemberGrant,
      ...SpellEmanationAuraMemberGrant[],
    ];
    readonly procedure: "spellEmanationAura";
    readonly rangeFeet: MovementFeet;
    readonly resource: LeveledSpellInvocationResource;
    readonly targeting: {
      readonly kind: "selfOriginEmanation";
      readonly radiusFeet: MovementFeet;
    };
    /** The spell, since castings of one spell don't combine. */
    readonly spellCombiningKey: SpellCombiningKey;
  };

export interface SpellProcedureExecutionByProcedure {
  readonly abilityD20TestRollModeSaveGate: AbilityD20TestRollModeSaveGateSpellProcedureExecution;
  readonly afterHitDamage: AfterHitDamageSpellProcedureExecution;
  readonly afterHitDamageAndIllumination: AfterHitDamageAndIlluminationSpellProcedureExecution;
  readonly afterHitSaveGatedCondition: AfterHitSaveGatedConditionSpellProcedureExecution;
  readonly afterHitTimedDamageAndSave: AfterHitTimedDamageAndSaveSpellProcedureExecution;
  readonly magicSuppressionEmanation: MagicSuppressionEmanationSpellProcedureExecution;
  readonly attackBurstSaveDamage: AttackBurstSaveDamageSpellProcedureExecution;
  readonly perceptionGatedAttackRollDefense: PerceptionGatedAttackRollDefenseSpellProcedureExecution;
  readonly chainedSpellAttackDamage: ChainedSpellAttackDamageSpellProcedureExecution;
  readonly chosenDamageResistance: ChosenDamageResistanceSpellProcedureExecution;
  readonly meleeHitRetaliatoryDamage: MeleeHitRetaliatoryDamageSpellProcedureExecution;
  readonly turnEndEtherealPhase: TurnEndEtherealPhaseSpellProcedureExecution;
  readonly spellEmanationAura: SpellEmanationAuraSpellProcedureExecution;
  readonly persistentAreaSaveDamage:
    | StationaryPersistentAreaSaveDamageSpellProcedureExecution
    | SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution
    | OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution
    | SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution
    | CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution
    | SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution
    | CollisionRepositionPersistentAreaSaveDamageSpellProcedureExecution
    | DirectedRepositionPersistentAreaSaveDamageSpellProcedureExecution;
  readonly compelledNextTurnBehavior: CompelledNextTurnBehaviorSpellProcedureExecution;
  readonly conditionImmunityAndTurnStartTemporaryHitPoints: ConditionImmunityAndTurnStartTemporaryHitPointsSpellProcedureExecution;
  readonly conditionRemovalProtection: ConditionRemovalProtectionSpellProcedureExecution;
  readonly spellDamageZeroHitPointProtection: SpellDamageZeroHitPointProtectionProcedureExecution;
  readonly unhinderedMovement: UnhinderedMovementSpellProcedureExecution;
  readonly mistCloudForm: MistCloudFormSpellProcedureExecution;
  readonly saveGatedCurse: SaveGatedCurseSpellProcedureExecution;
  readonly saveGatedPhantasm: SaveGatedPhantasmSpellProcedureExecution;
  readonly saveGatedShapeShift: SaveGatedShapeShiftSpellProcedureExecution;
  readonly savingThrowAdvantageAndMaximizedHealing: SavingThrowAdvantageAndMaximizedHealingSpellProcedureExecution;
  readonly spellCastInterruptionReaction: SpellCastInterruptionReactionSpellProcedureExecution;
  readonly creatureSizeDecrease: CreatureSizeDecreaseSpellProcedureExecution;
  readonly creatureSizeIncrease: CreatureSizeIncreaseSpellProcedureExecution;
  readonly creatureTypeProtection: CreatureTypeProtectionSpellProcedureExecution;
  readonly damageReduction: DamageReductionSpellProcedureExecution;
  readonly movableLightManifestation:
    | CombinedMovableLightManifestationSpellProcedureExecution
    | RepositionMovableLightManifestationSpellProcedureExecution
    | SeparateMovableLightManifestationSpellProcedureExecution;
  readonly directCondition: DirectConditionSpellProcedureExecution;
  readonly directConditionRemoval: DirectConditionRemovalSpellProcedureExecution;
  readonly directHitPointRestoration: DirectHitPointRestorationSpellProcedureExecution;
  readonly grantedAreaSaveDamageAction: GrantedAreaSaveDamageActionSpellProcedureExecution;
  readonly repeatableAreaSaveDamage: RepeatableAreaSaveDamageSpellProcedureExecution;
  readonly grantedAlternateActionCost: GrantedAlternateActionCostSpellProcedureExecution;
  readonly fallingCreatureMitigationReaction: FallingCreatureMitigationReactionSpellProcedureExecution;
  readonly persistentAreaTrait: PersistentAreaTraitSpellProcedureExecution;
  readonly persistentAreaSaveCondition: PersistentAreaSaveConditionSpellProcedureExecution;
  readonly directionalPersistentArea: DirectionalPersistentAreaSpellProcedureExecution;
  readonly compositeTargetBuffWithAftermath: CompositeTargetBuffWithAftermathSpellProcedureExecution;
  readonly heldLight: HeldLightSpellProcedureExecution;
  readonly heldLightHurl: HeldLightHurlSpellProcedureExecution;
  readonly saveGatedConditionWithRepeat: SaveGatedConditionWithRepeatSpellProcedureExecution;
  readonly saveGatedAreaControl: SaveGatedAreaControlSpellProcedureExecution;
  readonly fixedCostMovementReplacement: FixedCostMovementReplacementSpellProcedureExecution;
  readonly controlledVerticalSuspension: ControlledVerticalSuspensionSpellProcedureExecution;
  readonly enclosingBarrier: EnclosingBarrierSpellProcedureExecution;
  readonly magicalDarknessPointOrigin: MagicalDarknessPointOriginSpellProcedureExecution;
  readonly creatureTypeWardedArea: CreatureTypeWardedAreaSpellProcedureExecution;
  readonly sunlightEmission: SunlightEmissionSpellProcedureExecution;
  readonly soundlessArea: SoundlessAreaSpellProcedureExecution;
  readonly movementCostArea: MovementCostAreaSpellProcedureExecution;
  readonly illusoryImage: IllusoryImageSpellProcedureExecution;
  readonly weaponAttackDamageEnhancement: WeaponAttackDamageEnhancementSpellProcedureExecution;
  readonly makeStable: MakeStableSpellProcedureExecution;
  readonly reviveDeadCreature: ReviveDeadCreatureSpellProcedureExecution;
  readonly curseRemoval: CurseRemovalSpellProcedureExecution;
  readonly markedDamageRider:
    | MarkedDamageRiderCastSpellProcedureExecution
    | MarkedDamageRiderTransferSpellProcedureExecution;
  readonly duplicateHitInterception: DuplicateHitInterceptionSpellProcedureExecution;
  readonly objectContactDamage: ObjectContactDamageSpellProcedureExecution;
  readonly objectContactDamageRepeat: ObjectContactDamageRepeatSpellProcedureExecution;
  readonly objectLight:
    | ObjectLightClassCantripSpellProcedureExecution
    | ObjectLightPreparedSpellProcedureExecution;
  readonly ongoingSpellEnd: OngoingSpellEndSpellProcedureExecution;
  readonly persistentArmorEffect:
    | PersistentArmorEffectPreparedSpellProcedureExecution
    | PersistentArmorEffectArmorOfShadowsSpellProcedureExecution;
  readonly repeatedDamageAllocation: RepeatedDamageAllocationSpellProcedureExecution;
  readonly rollModifier:
    | RollModifierWithoutAbilityChoiceApplicationSpellProcedureExecution
    | RollModifierWithAbilityChoiceApplicationSpellProcedureExecution;
  readonly targetingSaveInterdiction: TargetingSaveInterdictionSpellProcedureExecution;
  readonly saveGatedAttackRollAdvantage: SaveGatedAttackRollAdvantageSpellProcedureExecution;
  readonly saveGatedCondition: SaveGatedConditionSpellProcedureExecution;
  readonly saveGatedConditionImmunity: SaveGatedConditionImmunitySpellProcedureExecution;
  readonly saveGatedDamage:
    | SaveGatedDamageClassCantripSpellProcedureExecution
    | SaveGatedDamagePreparedSpellProcedureExecution;
  readonly scalarBuff: ScalarBuffSpellProcedureExecution;
  readonly seeInvisibleObserverSight: SeeInvisibleObserverSightSpellProcedureExecution;
  readonly selfTeleport: SelfTeleportSpellProcedureExecution;
  readonly creatureSummoning: CreatureSummoningSpellProcedureExecution;
  readonly creatureReanimation: CreatureReanimationSpellProcedureExecution;
  readonly accompaniedTeleportation: AccompaniedTeleportationSpellProcedureExecution;
  readonly selfTransformationMode: SelfTransformationModeSpellProcedureExecution;
  readonly triggeredArmorDefense: TriggeredArmorDefenseSpellProcedureExecution;
  readonly stagedSaveCondition: StagedSaveConditionSpellProcedureExecution;
  readonly persistentAreaSaveComposite: PersistentAreaSaveCompositeSpellProcedureExecution;
  readonly saveGatedTurnConstraintBundle: SaveGatedTurnConstraintBundleSpellProcedureExecution;
  readonly saveGatedRolledTurnBehavior: SaveGatedRolledTurnBehaviorSpellProcedureExecution;
  readonly spellAttackDamage:
    | SpellAttackDamageClassCantripSpellProcedureExecution
    | SpellAttackDamagePreparedSpellProcedureExecution;
  readonly spellAttackSequence:
    | SpellAttackSequenceClassCantripSpellProcedureExecution
    | SpellAttackSequencePreparedSpellProcedureExecution;
  readonly spellCreatedHeldObject: SpellCreatedHeldObjectSpellProcedureExecution;
  readonly spellCreatedHeldObjectAttack: SpellCreatedHeldObjectAttackSpellProcedureExecution;
  readonly spellCreatedHeldObjectReEvoke: SpellCreatedHeldObjectReEvokeSpellProcedureExecution;
  readonly spellHostedWeaponAttack: SpellHostedWeaponAttackSpellProcedureExecution;
  readonly areaMovementDistanceDamage: AreaMovementDistanceDamageSpellProcedureExecution;
  readonly spatialMeleeSpellAttackProxy:
    | CreateSpatialMeleeSpellAttackProxySpellProcedureExecution
    | RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution;
  readonly temporaryAbilityCheckRollMode: TemporaryAbilityCheckRollModeSpellProcedureExecution;
  readonly spawnedCompanionLifecycle: SpawnedCompanionLifecycleExecutionFacts;
  readonly linkedDefenseResistanceDamageShare: LinkedDefenseResistanceDamageShareSpellProcedureExecution;
  readonly weaponAttackOverride: WeaponAttackOverrideSpellProcedureExecution;
  readonly weaponDamageRider: WeaponDamageRiderSpellProcedureExecution;
  readonly persistentAreaSaveConditionEscape: PersistentAreaSaveConditionEscapeSpellProcedureExecution;
}

type DynamicActiveEffectSpellProcedureExecution =
  | MarkedDamageRiderTransferSpellProcedureExecution
  | ObjectContactDamageRepeatSpellProcedureExecution
  | RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution;

export type MarkedDamageRiderTransferLiveSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: SpellEffectSpellAccess;
    readonly resource: NoSpellInvocationResource;
    readonly procedure: "markedDamageRider";
    readonly action: "transfer";
    readonly actionCost: "bonusAction";
    readonly activeEffect: SpellMarkedDamageRider;
    readonly rangeFeet: MovementFeet;
    readonly targeting: { readonly kind: "singleCombatant" };
  };

export type ObjectContactDamageRepeatLiveSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: SpellEffectSpellAccess;
    readonly resource: NoSpellInvocationResource;
    readonly procedure: "objectContactDamageRepeat";
    readonly actionCost: "bonusAction";
    readonly activeEffect: SpellObjectContactDamageActiveEffect;
  };

export type RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution =
  SpellRuleExecutionFactsOwner & {
    readonly access: SpellEffectSpellAccess;
    readonly resource: NoSpellInvocationResource;
    readonly procedure: "spatialMeleeSpellAttackProxy";
    readonly operation: "repositionAndAttack";
    readonly actionCost: "bonusAction";
    readonly activeEffect: SpatialMeleeSpellAttackProxyActiveEffect;
    readonly repeatTargeting: SpatialMeleeSpellAttackProxyRepeatTargeting;
    readonly targeting: { readonly kind: "singleCombatant" };
    readonly damage: CreateSpatialMeleeSpellAttackProxySpellProcedureExecution["damage"];
    readonly attackKind: "melee_spell_attack";
    readonly attackBonus: AttackBonus;
    readonly forceReachFeet: MovementFeet;
    readonly repeatMoveMaxFeet: MovementFeet;
  };

type LiveDynamicSpellProcedureExecution<
  Execution extends DynamicActiveEffectSpellProcedureExecution,
> = Execution extends MarkedDamageRiderTransferSpellProcedureExecution
  ? MarkedDamageRiderTransferLiveSpellProcedureExecution
  : Execution extends ObjectContactDamageRepeatSpellProcedureExecution
    ? ObjectContactDamageRepeatLiveSpellProcedureExecution
    : Execution extends RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution
      ? RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution
      : never;
export type SpellProcedureKey = keyof SpellProcedureExecutionByProcedure;
export type BattleSpellProcedureKey = Exclude<
  SpellProcedureKey,
  "spawnedCompanionLifecycle"
>;
type AnySpellProcedureExecution =
  SpellProcedureExecutionByProcedure[SpellProcedureKey];
type AnyBattleSpellProcedureExecution =
  SpellProcedureExecutionByProcedure[BattleSpellProcedureKey];
/**
 * The executions of the given procedures, read one procedure at a time.
 * Code generic in the procedure uses this rather than indexing
 * SpellProcedureExecutionByProcedure: relating a value to an index by a
 * generic procedure makes TypeScript intersect every procedure's executions,
 * a cross product of their variants that outgrows what it can represent. The
 * property is read by inference, so no index by a generic procedure remains.
 */
export type SpellProcedureExecutionsOf<P extends SpellProcedureKey> =
  P extends SpellProcedureKey
    ? SpellProcedureExecutionByProcedure extends {
        readonly [Procedure in P]: infer Execution;
      }
      ? Execution
      : never
    : never;
export type SpellProcedureInput<
  P extends SpellProcedureKey = SpellProcedureKey,
> =
  | Extract<AnySpellProcedureExecution, { readonly procedure: P }>
  | { readonly procedure: P; readonly access: unknown };
type CastingExecution<
  Execution,
  Facts extends SpellInvocationCastingFacts,
> = Facts extends {
  readonly access: { readonly tag: "statBlockCantrip" | "statBlockLeveled" };
}
  ? Omit<Execution, "access" | "resource" | "spellRuleFacts" | "actionCost"> &
      Facts & { readonly actionCost: "magicAction" | "bonusAction" }
  : Omit<Execution, "access" | "resource" | "spellRuleFacts"> & Facts;
export type CorrelatedSpellExecution<Execution> = Execution extends {
  readonly access: infer Access;
  readonly resource: infer Resource;
  readonly spellRuleFacts: SpellRuleExecutionFacts;
}
  ? CastingExecution<
      Execution,
      Extract<
        SpellInvocationCastingFacts,
        { readonly access: Access; readonly resource: Resource }
      >
    >
  : Execution;
type SpellProcedureExecutionForInput<Input extends SpellProcedureInput> =
  SpellProcedureExecutionsOf<Input["procedure"]> extends infer Execution
    ? Execution extends { readonly access: infer ExecutionAccess }
      ? Input extends { readonly access: infer InputAccess }
        ? InputAccess extends ExecutionAccess
          ? CorrelatedSpellExecution<Execution>
          : never
        : CorrelatedSpellExecution<Execution>
      : Execution
    : never;
export type SpellProcedureExecution<
  Input extends SpellProcedureInput = AnySpellProcedureExecution,
> = Input extends SpellProcedureInput
  ? SpellProcedureExecutionForInput<Input>
  : never;
/** Live-effect hydration consumes an execution whose casting facts are already correlated. */
type SpellExecutionWithLiveEffects<Execution> =
  Execution extends DynamicActiveEffectSpellProcedureExecution
    ? LiveDynamicSpellProcedureExecution<Execution>
    : Execution;
export type SpellExecutableExecutionOf<Input extends SpellProcedureInput> =
  | (Input extends { readonly spellRuleFacts: SpellRuleExecutionFacts }
      ? SpellExecutionWithLiveEffects<CorrelatedSpellExecution<Input>>
      : SpellExecutionWithLiveEffects<SpellProcedureExecution<Input>>)
  | ([Extract<Input, { readonly procedure: "spellAttackDamage" }>] extends [
      never,
    ]
      ? never
      : SpellSiphoningAttackLiveProcedureExecution);
export type BattleStoredSpellProcedureExecution =
  SpellProcedureExecution<AnyBattleSpellProcedureExecution>;
export type RuntimeSpellProcedureExecution =
  | SpellExecutionWithLiveEffects<BattleStoredSpellProcedureExecution>
  | SpellSiphoningAttackLiveProcedureExecution;
export type BattleSpellProcedureExecution<
  Input extends SpellProcedureInput = never,
> = ([Input] extends [never]
  ? RuntimeSpellProcedureExecution
  : SpellExecutableExecutionOf<Input>) & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
