import { Result, Schema } from "effect";
import {
  type ActionRestriction,
  type StandardActionKind,
} from "@dnd/shared/game-facts";
import type {
  BattleObjectId,
  BattleProcedureExecutionRef,
  BattleEffectExecutionRef,
  BattleStatBlockProcedureExecutionRef,
  CreatureId,
} from "@dnd/shared/types";
export declare const BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS: readonly [
  1,
  2,
  3,
];
export type BattleAttackActionAdditionalAttacks =
  (typeof BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS)[number];
export declare const AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"allow_only">;
  readonly actions: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly action: Schema.Literal<"attack">;
        readonly attackLimit: Schema.Struct<{
          readonly kind: Schema.Literal<"attack_count">;
          readonly count: Schema.Literal<1>;
        }>;
      }>,
      Schema.Struct<{
        readonly action: Schema.Literal<"dash">;
      }>,
      Schema.Struct<{
        readonly action: Schema.Literal<"disengage">;
      }>,
      Schema.Struct<{
        readonly action: Schema.Literal<"hide">;
      }>,
      Schema.Struct<{
        readonly action: Schema.Literal<"utilize">;
      }>,
    ]
  >;
}>;
export type AttackOnceOrDashDisengageHideUtilizeActionRestriction =
  Schema.Schema.Type<
    typeof AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema
  >;
export declare const ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION: {
  readonly kind: "allow_only";
  readonly actions: readonly [
    {
      readonly action: "attack";
      readonly attackLimit: {
        readonly kind: "attack_count";
        readonly count: 1;
      };
    },
    {
      readonly action: "dash";
    },
    {
      readonly action: "disengage";
    },
    {
      readonly action: "hide";
    },
    {
      readonly action: "utilize";
    },
  ];
};
export declare function isAttackOnceOrDashDisengageHideUtilizeActionRestriction(
  restriction: ActionRestriction | undefined,
): boolean;
export type RuntimeActionResource =
  | {
      readonly kind: "action";
      readonly source: "turn";
    }
  | {
      readonly kind: "action";
      readonly source: "unit";
      readonly sourceOwnerId: CreatureId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly restriction: ActionRestriction;
    }
  | {
      readonly kind: "action";
      readonly source: "spellEffect";
      readonly sourceEffectRef: BattleEffectExecutionRef;
      readonly restriction: AttackOnceOrDashDisengageHideUtilizeActionRestriction;
    }
  | {
      readonly kind: "action";
      readonly source: "statBlockMultiattack";
      readonly sourceOwnerId: CreatureId;
      readonly sourceProcedureRef: BattleStatBlockProcedureExecutionRef;
      readonly dispatch:
        | {
            readonly kind: "listedOccurrence";
            readonly attackProcedureRef: BattleStatBlockProcedureExecutionRef;
          }
        | {
            readonly kind: "oneListedChoice";
            readonly attackProcedureRefs: readonly [
              BattleStatBlockProcedureExecutionRef,
              ...BattleStatBlockProcedureExecutionRef[],
            ];
          };
    }
  | {
      readonly kind: "action";
      readonly source: "classFeatureExtraAttack";
      readonly sourceOwnerId: CreatureId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly restriction: ActionRestriction;
      readonly remainingAttacks: BattleAttackActionAdditionalAttacks;
      readonly firedLoadingWeaponObjectIds: readonly BattleObjectId[];
    }
  | {
      readonly kind: "action";
      readonly source: "monkFocusFlurryOfBlows";
      readonly sourceOwnerId: CreatureId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    };
export type ActionOrBonusActionExclusionChoice =
  | "notChosen"
  | "action"
  | "bonusAction";
export type ActionOrBonusActionExclusion =
  | {
      readonly kind: "notRestricted";
    }
  | {
      readonly kind: "restricted";
      readonly choice: ActionOrBonusActionExclusionChoice;
    };
export type MovementActionBonusActionExclusionChoice =
  | "notChosen"
  | "movement"
  | "action"
  | "bonusAction";
export type MovementActionBonusActionExclusion =
  | {
      readonly kind: "notRestricted";
    }
  | {
      readonly kind: "restricted";
      readonly choice: MovementActionBonusActionExclusionChoice;
    };
/**
 * The turn's one free object interaction. SRD 5.2.1 "Your Turn",
 * Interacting with Things: "You can interact with one object or feature of
 * the environment for free, during either your move or action."
 */
export declare const OBJECT_INTERACTION_STATES: readonly ["available", "spent"];
export type ObjectInteractionState = (typeof OBJECT_INTERACTION_STATES)[number];
export type ActionEconomyState = {
  readonly actionResources: ReadonlyArray<RuntimeActionResource>;
  readonly actionTakenThisTurn: boolean;
  readonly currentHasBonusAction: boolean;
  readonly actionOrBonusActionExclusion: ActionOrBonusActionExclusion;
  readonly movementActionBonusActionExclusion: MovementActionBonusActionExclusion;
  readonly objectInteraction: ObjectInteractionState;
};
export type ActivationResourceCost =
  | {
      readonly kind: "free";
    }
  | {
      readonly kind: "action";
      readonly action: StandardActionKind;
    }
  | {
      readonly kind: "bonusAction";
    };
export type SupportedSurfaceCastingTimeKind = "action" | "bonus_action";
export type ActionEconomySpendError =
  | "no action resource available"
  | "no bonus action available"
  | "unit-granted action resource already granted"
  | "spell-effect action resource already granted"
  | "unsupported unit activation cost"
  | "unsupported unit casting time"
  | "unsupported unit activation resource cost";
export type SurfaceActivationResourceCarrier = {
  readonly mechanics:
    | {
        readonly activationCost: {
          readonly kind: string;
          readonly action?: string;
        };
      }
    | {
        readonly castingTime: {
          readonly kind: string;
        };
      };
};
export declare function isSupportedSurfaceCastingTimeKind(
  kind: string,
): kind is SupportedSurfaceCastingTimeKind;
export declare function activationResourceCostFromSurfaceKind(
  kind: SupportedSurfaceCastingTimeKind,
): ActivationResourceCost;
export declare function activationResourceCost(
  unit: SurfaceActivationResourceCarrier,
): Result.Result<ActivationResourceCost, ActionEconomySpendError>;
export declare function actionRestrictionAllows(
  restriction: ActionRestriction,
  action: StandardActionKind,
): boolean;
export declare function actionRestrictionAllowsAdditionalAttacks(
  restriction: ActionRestriction,
): boolean;
export declare function actionResourceAllowsAdditionalAttacks(
  resource: RuntimeActionResource,
): boolean;
export declare function actionResourceAllows(
  resource: RuntimeActionResource,
  action: StandardActionKind,
): boolean;
export declare function unarmedStrikeActionResourceAllows(
  resource: RuntimeActionResource,
): boolean;
export declare function markMovementSpentForMovementActionBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T;
export declare function enableActionOrBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T;
export declare function disableActionOrBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T;
export declare function enableMovementActionBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T, movementSpent: boolean): T;
export declare function spendActionResourceAtIndex<
  T extends ActionEconomyState,
>(state: T, actionResourceIndex: number): T;
export declare function canSpendMovement(state: ActionEconomyState): boolean;
export declare function actionResourceConsumptionTakesAction(
  resource: RuntimeActionResource,
): boolean;
export declare function canSpendAction(
  state: ActionEconomyState,
  action: StandardActionKind,
): boolean;
export declare function canSpendUnarmedStrikeActionResource(
  state: ActionEconomyState,
): boolean;
export declare function canSpendBonusAction(state: ActionEconomyState): boolean;
export declare function resetTurnActionEconomy<T extends ActionEconomyState>(
  state: T,
): T;
/**
 * The table's ruling on one object interaction. `requiresUtilize` is true when
 * the object needs an action for its use: SRD 5.2.1 "Your Turn" says some
 * objects "always require an action to use", and "the GM might require you to
 * use an action" for one that needs special care.
 */
export type ObjectInteractionRuling = {
  readonly requiresUtilize: boolean;
};
/**
 * Charges one object interaction. It spends the turn's free interaction while
 * it is unspent and the table doesn't require an action, and otherwise the
 * Utilize action: "If you want to interact with a second object, you need to
 * take the Utilize action" (SRD 5.2.1 "Your Turn").
 */
export declare function chargeObjectInteraction<T extends ActionEconomyState>(
  state: T,
  ruling: ObjectInteractionRuling,
): Result.Result<T, ActionEconomySpendError>;
/** Whether an object interaction under this ruling could be charged now. */
export declare function canChargeObjectInteraction(
  state: ActionEconomyState,
  ruling: ObjectInteractionRuling,
): boolean;
export declare function spendAction<T extends ActionEconomyState>(
  state: T,
  action: StandardActionKind,
): Result.Result<T, ActionEconomySpendError>;
/**
 * Spends the action resource an Unarmed Strike option (a Grapple or Shove)
 * uses, and names it, so the caller knows whether the Attack action or
 * another feature, such as Flurry of Blows, paid for it.
 */
export declare function spendUnarmedStrikeActionResource<
  T extends ActionEconomyState,
>(
  state: T,
): Result.Result<
  {
    readonly state: T;
    readonly spentResource: RuntimeActionResource;
  },
  ActionEconomySpendError
>;
export declare function spendMatchingActionResource<
  T extends ActionEconomyState,
>(
  state: T,
  action: StandardActionKind,
  resourceMatches: (resource: RuntimeActionResource) => boolean,
): Result.Result<T, ActionEconomySpendError>;
export declare function spendActivationResource<T extends ActionEconomyState>(
  state: T,
  cost: ActivationResourceCost,
): Result.Result<T, ActionEconomySpendError>;
export declare function hasUnitActionResource(
  state: ActionEconomyState,
  sourceOwnerId: CreatureId,
  sourceProcedureRef: BattleProcedureExecutionRef,
): boolean;
export declare function hasSpellEffectActionResource(
  state: ActionEconomyState,
  sourceEffectRef: BattleEffectExecutionRef,
): boolean;
export declare function grantUnitActionResource<T extends ActionEconomyState>(
  state: T,
  sourceOwnerId: CreatureId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  restriction: ActionRestriction,
): Result.Result<T, ActionEconomySpendError>;
export declare function grantSpellEffectActionResource<
  T extends ActionEconomyState,
>(
  state: T,
  sourceEffectRef: BattleEffectExecutionRef,
  restriction: AttackOnceOrDashDisengageHideUtilizeActionRestriction,
): Result.Result<T, ActionEconomySpendError>;
