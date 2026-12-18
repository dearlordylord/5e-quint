export { applyDirectConditionSpellEffects } from "./direct-condition-lifecycle.ts";
import { type Ability } from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";
import type {
  BattleEffectExecutionRef,
  BattleAreaId,
  BattleLineDirectionId,
  BattleProcedureExecutionRef,
  BattleTablePositionId,
  CombatantId,
} from "../identity.ts";
import type { SpellCreatedHeldObjectSpellProcedureExecution } from "../character-execution.ts";
import {
  type BattleActiveEffect,
  type BattleActiveEffectExpiration,
  type BattleCompelledBehaviorOption,
  type BattleCreatureState,
  type BattleMovableLight,
  type BattleIllumination,
  type BattleLightEmitter,
  type BattleLightEmitterAttachment,
  type BattleLightEmitterProjection,
  type BattleLightEmitterProjectionFact,
  type BattleMagicalDarknessAreaChoice,
  type BattleLightlyObscuredPerceptionRollMode,
  type BattleMagicalDarknessNonmagicalLightProjectionFact,
  type BattleMagicalDarknessSightProjectionFact,
  type BattleMagicalDarknessZone,
  type BattleObscurementZone,
  type BattleSightObserver,
  type BattleSightObscurement,
  type BattleCasterDesignatedSelfEmanationAreaChoice,
  type BattleSelfEmanationAreaChoice,
  type BattleSpellAreaChoice,
  type BattleState,
  type BattleExecutableSpellInvocation,
  type BattleOriginAttachedPersistentAreaSaveDamageInvocation,
  type OriginAttachedPersistentAreaSaveDamageActiveEffect,
  type BattleStoredLightEmitter,
  type SpatialMeleeSpellAttackProxyRepeatTargeting,
  type SpellCreatedHeldObjectActiveEffect,
  type SpellCreatedHeldObjectState,
  type SelfTransformationModeEffectPayload,
  type SpellActiveEffectPostDamageRider,
  type SpellFailedSaveConditionChoiceEffect,
  type SpellFailedSaveConditionEffect,
  type SpellFailedSavePostDamageRider,
  type SpellSelectedFailedSaveConditionEffect,
  type SpellPostDamageRiderExpiration,
  type SupportedSpellInvocation,
  type BattlePersistentAreaSaveConditionEscapeTrigger,
} from "../battle-state-execution.ts";
export declare const FALLING_CREATURE_MITIGATION_DESCENT_RATE_CAP_FEET_PER_ROUND = 60;
export type SelectFailedSaveConditionEffectResult =
  | {
      readonly tag: "selected";
      readonly effect: SpellSelectedFailedSaveConditionEffect;
    }
  | {
      readonly tag: "needsConditionChoice";
      readonly effect: SpellFailedSaveConditionChoiceEffect;
    }
  | {
      readonly tag: "invalidConditionChoice";
      readonly message: string;
    };
export declare function selectFailedSaveConditionEffect(
  effect: SpellFailedSaveConditionEffect,
  conditionChoice: SpellSelectedFailedSaveConditionEffect["condition"] | null,
): SelectFailedSaveConditionEffectResult;
export declare const MOVABLE_LIGHT_DIM_LIGHT_RADIUS_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const PERCEPTION_LIGHTLY_OBSCURED_ROLL_MODE: "disadvantage";
type PersistentAreaSaveDamageEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
  }
>;
type MovablePersistentAreaActiveEffect = Extract<
  PersistentAreaSaveDamageEffect,
  {
    readonly lifecycle: "directedReposition";
  }
>;
type MovablePersistentAreaOccurrenceRef = Pick<
  MovablePersistentAreaActiveEffect,
  "areaId" | "effectRef" | "sourceCombatantId"
>;
type StationaryPersistentAreaSaveDamageActiveEffect = Extract<
  PersistentAreaSaveDamageEffect,
  {
    readonly lifecycle: "stationary";
  }
>;
type TranslatingPersistentAreaSaveDamageActiveEffect = Extract<
  PersistentAreaSaveDamageEffect,
  {
    readonly lifecycle: "sourceTurnTranslation";
  }
>;
type MovableLightActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "movableLightManifestation";
  }
>;
type MovableLightEffectShape =
  | Pick<
      Extract<
        MovableLightActiveEffect,
        {
          readonly form: "separateLights";
        }
      >,
      "form" | "lights"
    >
  | Pick<
      Extract<
        MovableLightActiveEffect,
        {
          readonly form: "combinedMediumForm";
        }
      >,
      "form" | "light"
    >;
type SpellLightEmitterTargetAttachment = Extract<
  BattleLightEmitterAttachment,
  {
    readonly kind: "combatant" | "object";
  }
>;
export type SaveGatedAttackRollAdvantageInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "saveGatedAttackRollAdvantage";
  }
>;
export declare function saveGatedAttackRollAdvantageInvocationIsVisibilityGrantingArea(
  invocation: Pick<SaveGatedAttackRollAdvantageInvocation, "effect">,
): boolean;
export declare function activeFallingCreatureMitigationDescentRateCapFeetPerRound(
  combatant: BattleCreatureState,
): typeof FALLING_CREATURE_MITIGATION_DESCENT_RATE_CAP_FEET_PER_ROUND | null;
export declare function fallingCreatureMitigationLandingCleanupForCombatant(
  combatant: BattleCreatureState,
):
  | {
      readonly tag: "mitigated";
      readonly combatant: BattleCreatureState;
    }
  | {
      readonly tag: "unmitigated";
      readonly combatant: BattleCreatureState;
    };
export declare function applyCreatureSpellAttackHitEffects(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleState;
export declare function battleLightEmitters(
  state: BattleState,
): readonly BattleLightEmitter[];
export declare function battleLightEmitterProjection(
  emitter: BattleLightEmitter,
  fact: BattleLightEmitterProjectionFact,
): BattleLightEmitterProjection | null;
export declare function battleIlluminationFromLightEmitters(
  emitters: readonly BattleLightEmitter[],
  facts: readonly BattleLightEmitterProjectionFact[],
): BattleIllumination;
export declare function battleSightObscurement(
  illumination: BattleIllumination,
  observer?: BattleSightObserver,
): BattleSightObscurement;
export declare function battleMagicalDarknessSightObscurement(
  zone: BattleMagicalDarknessZone,
  fact: BattleMagicalDarknessSightProjectionFact,
  observer?: BattleSightObserver,
): Extract<BattleSightObscurement, "heavilyObscured"> | null;
export declare function battleMagicalDarknessNonmagicalLightIllumination(
  zone: BattleMagicalDarknessZone,
  fact: BattleMagicalDarknessNonmagicalLightProjectionFact,
): Extract<BattleIllumination, "darkness"> | null;
export declare function battlePerceptionRollModeForSight(
  illumination: BattleIllumination,
  observer?: BattleSightObserver,
): BattleLightlyObscuredPerceptionRollMode | undefined;
export declare function battlePerceptionRollModeForObscurement(
  obscurement: BattleSightObscurement,
): BattleLightlyObscuredPerceptionRollMode | undefined;
export declare function spellCreatedHeldObjectEffectsForActor(
  combatant: BattleCreatureState | undefined,
): readonly SpellCreatedHeldObjectActiveEffect[];
export declare function applySpellCreatedHeldObjectEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly activeEffect: SpellCreatedHeldObjectActiveEffect;
  readonly sourceExecution: SpellCreatedHeldObjectSpellProcedureExecution;
}):
  | {
      readonly tag: "updated";
      readonly state: BattleState;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function setSpellCreatedHeldObjectState(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly effect: SpellCreatedHeldObjectActiveEffect;
  readonly objectState: SpellCreatedHeldObjectState;
}):
  | {
      readonly tag: "updated";
      readonly state: BattleState;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function releaseSpellCreatedHeldObjectState(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
}):
  | {
      readonly tag: "updated";
      readonly state: BattleState;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function battleObscurementZones(
  state: BattleState,
): readonly BattleObscurementZone[];
export declare function applySpellLightEmitterEffects(
  state: BattleState,
  actorId: CombatantId,
  attachment: SpellLightEmitterTargetAttachment,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "heldLightHurl" | "spellAttackDamage";
    }
  >,
  revealEffectRef?: BattleEffectExecutionRef,
): BattleState;
export declare function expireBattleLightEmitters(
  state: BattleState,
  shouldExpire: (emitter: BattleStoredLightEmitter) => boolean,
): BattleState;
export declare function tickDurationBattleLightEmitters(
  emitters: readonly BattleStoredLightEmitter[],
): readonly BattleStoredLightEmitter[];
export type MovableLightCastPlan = MovableLightEffectShape;
type MovableLightEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "movableLightManifestation";
  }
>;
export type MovableLightRepositionPlan =
  | {
      readonly kind: "replaceEffect";
      readonly effect: MovableLightEffect;
      readonly effectShape: MovableLightEffectShape;
    }
  | {
      readonly kind: "removeEffect";
      readonly effect: MovableLightEffect;
    };
export declare function applyMovableLightSpellEffect(
  state: BattleState,
  actorId: CombatantId,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "movableLightManifestation";
      readonly operation: "create";
    }
  >,
  plan: MovableLightCastPlan,
): BattleState;
export declare function repositionMovableLightSpellEffect(
  state: BattleState,
  actorId: CombatantId,
  plan: MovableLightRepositionPlan,
): BattleState;
export declare function movableLightFromEffect(
  effect: Extract<
    BattleActiveEffect,
    {
      readonly kind: "movableLightManifestation";
    }
  >,
): readonly BattleMovableLight[];
export type SelfTransformationModeActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "selfTransformation";
  }
>;
export declare function activeSelfTransformationModeEffect(
  combatant: BattleCreatureState | undefined,
  source?: {
    readonly sourceCombatantId: CombatantId;
  },
): SelfTransformationModeActiveEffect | undefined;
export declare function battleCreatureCanBreatheUnderwater(
  combatant: BattleCreatureState | undefined,
): boolean;
export declare function activeSelfTransformationNaturalWeaponsEffect(
  combatant: BattleCreatureState | undefined,
):
  | Extract<
      SelfTransformationModeActiveEffect,
      {
        readonly mode: "naturalWeapons";
      }
    >
  | undefined;
export declare function applySelfTransformationModeEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly modeEffect: SelfTransformationModeEffectPayload;
  readonly expiresAt: SelfTransformationModeActiveEffect["expiresAt"];
  readonly effectRef: BattleEffectExecutionRef;
}): BattleState;
export declare function applyFailedSaveSpellActiveEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "saveGatedDamage";
    }
  >,
): BattleState;
export declare function applyFailedSaveSpellConditionEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure:
        | "afterHitSaveGatedCondition"
        | "saveGatedCondition"
        | "saveGatedDamage";
    }
  >,
  appliedEffect: SpellSelectedFailedSaveConditionEffect,
  savingThrowDisadvantageAbilityChoice?: Ability | undefined,
  heightenedSpellTargetId?: CombatantId | undefined,
): BattleState;
export declare function applyStagedSaveConditionPendingRepeatEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "stagedSaveCondition";
    }
  >,
): BattleState;
export declare function applySaveGatedConditionWithRepeatEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "saveGatedConditionWithRepeat";
    }
  >,
  heightenedSpellTargetId?: CombatantId | undefined,
): BattleState;
export declare function applyPersistentAreaSaveConditionCastEffects(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly area: Extract<
    BattleSpellAreaChoice,
    {
      readonly kind: "persistentAreaSaveConditionArea";
    }
  >;
  readonly failedTargetIds: readonly CombatantId[];
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveCondition";
    }
  >;
  readonly heightenedSpellTargetId: CombatantId | null;
}): BattleState;
export declare function applyPersistentAreaTraitCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaTrait";
    }
  >;
}): BattleState;
export declare function applyMagicalDarknessPointOriginCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaChoice: BattleMagicalDarknessAreaChoice;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "magicalDarknessPointOrigin";
    }
  >;
}): BattleState;
export declare function applyRamMovablePersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "bonusAction";
      };
    }
  >;
}): BattleState;
export declare function applySpatialMeleeSpellAttackProxyEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly forcePositionId: BattleTablePositionId;
  readonly repeatTargeting: SpatialMeleeSpellAttackProxyRepeatTargeting;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "spatialMeleeSpellAttackProxy";
      readonly operation: "createAndAttack";
    }
  >;
}): BattleState;
export declare function repositionSpatialMeleeSpellAttackProxyEffect(input: {
  readonly state: BattleState;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "spatialMeleeSpellAttackProxy";
      readonly operation: "repositionAndAttack";
    }
  >;
  readonly forcePositionId: BattleTablePositionId;
}): BattleState;
export declare function applyAreaMovementDistanceDamageCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "areaMovementDistanceDamage";
    }
  >;
}): BattleState;
export declare function applyMovablePersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "magicAction";
      };
    }
  >;
}): BattleState;
export declare function applyPersistentAreaSaveConditionEscapeCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveConditionEscape";
    }
  >;
}): BattleState;
export declare function applyPersistentAreaSaveCompositeCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveComposite";
    }
  >;
}): BattleState;
export declare function applyStationaryPersistentAreaAreaHazardCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "stationary";
      };
    }
  >;
}): BattleState;
export declare function applyTranslatingPersistentAreaAreaHazardCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "sourceTurnTranslation";
      };
    }
  >;
}): BattleState;
export declare function applyOriginAttachedPersistentAreaAreaHazardCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly area:
    | BattleCasterDesignatedSelfEmanationAreaChoice
    | BattleSelfEmanationAreaChoice;
  readonly damageType: DamageType;
  readonly invocation: BattleOriginAttachedPersistentAreaSaveDamageInvocation;
}): BattleState;
export declare function applyDirectionalPersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly area: Extract<
    BattleSpellAreaChoice,
    {
      readonly kind: "directionalPersistentAreaArea";
    }
  >;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "directionalPersistentArea";
    }
  >;
  readonly heightenedSpellTargetId: CombatantId | null;
}): BattleState;
export declare function replaceDirectionalPersistentAreaDirection(input: {
  readonly state: BattleState;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly directionId: BattleLineDirectionId;
}): BattleState;
export declare function resetAllMovablePersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function resetAllPersistentAreaSaveConditionEscapeSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function resetAllPersistentAreaSaveCompositeSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function resetAllStationaryPersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function resetAllTranslatingPersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function resetAllOriginAttachedPersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function markMovablePersistentAreaSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  effect: MovablePersistentAreaOccurrenceRef,
): BattleState;
export declare function addMovablePersistentAreaShapeShiftSuppression(
  state: BattleState,
  targetId: CombatantId,
  effect: MovablePersistentAreaOccurrenceRef,
): BattleState;
export declare function removeMovablePersistentAreaShapeShiftSuppression(
  state: BattleState,
  targetId: CombatantId,
  effect: MovablePersistentAreaOccurrenceRef,
): BattleState;
export declare function markPersistentAreaSaveConditionEscapeSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    {
      readonly kind: "persistentAreaSaveConditionEscape";
    }
  >,
  trigger: BattlePersistentAreaSaveConditionEscapeTrigger,
): BattleState;
export declare function markPersistentAreaSaveCompositeSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    {
      readonly kind: "persistentAreaSaveComposite";
    }
  >,
): BattleState;
export declare function markStationaryPersistentAreaAreaHazardSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: StationaryPersistentAreaSaveDamageActiveEffect;
  },
): BattleState;
export declare function markTranslatingPersistentAreaAreaHazardSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: TranslatingPersistentAreaSaveDamageActiveEffect;
  },
): BattleState;
/** Records that a creature has made its save against an origin-attached area this turn. */
export declare function markOriginAttachedPersistentAreaAreaHazardSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: OriginAttachedPersistentAreaSaveDamageActiveEffect;
  },
): BattleState;
export declare function applyPersistentAreaSaveConditionEscapeRestrainedCondition(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    {
      readonly kind: "persistentAreaSaveConditionEscape";
    }
  >,
): BattleState;
export declare function removePersistentAreaSaveConditionEscapeRestrainedCondition(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
}): BattleState;
export declare function applyPersistentAreaSaveConditionProneToTarget(
  state: BattleState,
  targetId: CombatantId,
): BattleState;
export declare function applyProneToTarget(
  state: BattleState,
  targetId: CombatantId,
): BattleState;
export declare function applyPersistentAreaSaveCompositeFailedSaveEffect(
  state: BattleState,
  targetId: CombatantId,
): BattleState;
export declare function applyCompelledNextTurnBehaviorEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "compelledNextTurnBehavior";
    }
  >,
  option: BattleCompelledBehaviorOption,
): BattleState;
export declare function applyExecuteCompelledGrovelProneToTarget(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    {
      readonly kind: "compelledNextTurnBehavior";
    }
  >,
): BattleState;
export declare function applyFailedSaveAttackRollAdvantageEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  area: BattleSpellAreaChoice | undefined,
  invocation: BattleExecutableSpellInvocation<SaveGatedAttackRollAdvantageInvocation>,
): BattleState;
export declare function applySaveGatedConditionImmunityEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "saveGatedConditionImmunity";
    }
  >,
): BattleState;
export declare function activeEffectKindForSpellPostDamageRider(
  rider: SpellActiveEffectPostDamageRider,
): BattleActiveEffect["kind"];
export declare function spellPostDamageRiderReplacesActiveEffect(
  rider: SpellActiveEffectPostDamageRider,
  effect: BattleActiveEffect,
  sourceProcedureRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
): boolean;
export declare function spellPostDamageRiderExpiration(
  rider: SpellActiveEffectPostDamageRider,
): SpellPostDamageRiderExpiration | undefined;
type PostDamageRiderExpirationInput =
  | SpellPostDamageRiderExpiration
  | Extract<
      SpellFailedSavePostDamageRider,
      {
        readonly kind: "nextAttackRollByTarget";
      }
    >["expiresAt"]
  | SpellFailedSaveConditionEffect["expiresAt"]
  | undefined;
export declare function activeEffectExpirationForPostDamageRider(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
  expiresAt: PostDamageRiderExpirationInput,
): BattleActiveEffectExpiration;
export declare function endHeldLightSpellEffect(
  state: BattleState,
  actorId: CombatantId,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "heldLightHurl";
    }
  >,
): BattleState;
export declare function applyGrantedAreaSaveDamageActionSpellEffect(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  damageType: DamageType,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "grantedAreaSaveDamageAction";
    }
  >,
  procedureRef: BattleProcedureExecutionRef,
): BattleState;
export declare function applyTriggeredArmorDefenseSpellActiveEffect(
  state: BattleState,
  reactorId: CombatantId,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "triggeredArmorDefense";
    }
  >,
): BattleState;
