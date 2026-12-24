// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-MULTIATTACK-001
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties stat-block.multiattack
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.MULTIATTACK BATTLE.ACTION.OBJECT_INTERACTION_COST
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS
import { Match, Result, Schema } from "effect";
import {
  STANDARD_ACTION_KINDS,
  type ActionRestriction,
  type ActionRestrictionAllowedAction,
  type StandardActionKind,
} from "@dnd/shared/game-facts";
import type {
  BattleObjectId,
  BattleProcedureExecutionRef,
  BattleEffectExecutionRef,
  BattleStatBlockProcedureExecutionRef,
  CreatureId,
} from "@dnd/shared/types";

export const BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS = [
  1, 2, 3,
] as const satisfies ReadonlyArray<number>;
export type BattleAttackActionAdditionalAttacks =
  (typeof BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS)[number];

const STANDARD_ACTION_KIND_SET: ReadonlySet<string> = new Set(
  STANDARD_ACTION_KINDS,
);

export const AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema =
  Schema.Struct({
    kind: Schema.Literal("allow_only"),
    actions: Schema.Tuple([
      Schema.Struct({
        action: Schema.Literal("attack"),
        attackLimit: Schema.Struct({
          kind: Schema.Literal("attack_count"),
          count: Schema.Literal(1),
        }),
      }),
      Schema.Struct({ action: Schema.Literal("dash") }),
      Schema.Struct({ action: Schema.Literal("disengage") }),
      Schema.Struct({ action: Schema.Literal("hide") }),
      Schema.Struct({ action: Schema.Literal("utilize") }),
    ]),
  });
export type AttackOnceOrDashDisengageHideUtilizeActionRestriction =
  Schema.Schema.Type<
    typeof AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema
  >;
export const ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION = {
  kind: "allow_only",
  actions: [
    {
      action: "attack",
      attackLimit: { kind: "attack_count", count: 1 },
    },
    { action: "dash" },
    { action: "disengage" },
    { action: "hide" },
    { action: "utilize" },
  ],
} as const satisfies AttackOnceOrDashDisengageHideUtilizeActionRestriction;

export function isAttackOnceOrDashDisengageHideUtilizeActionRestriction(
  restriction: ActionRestriction | undefined,
): boolean {
  if (restriction?.kind !== "allow_only") return false;
  const expectedActionKinds =
    ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION.actions.map(
      (allowed) => allowed.action,
    );
  const actualActionKinds = new Set(
    restriction.actions.map((allowed) => allowed.action),
  );
  const attack = restriction.actions.find(
    (allowed) => allowed.action === "attack",
  );
  return (
    restriction.actions.length === expectedActionKinds.length &&
    actualActionKinds.size === expectedActionKinds.length &&
    expectedActionKinds.every((action) => actualActionKinds.has(action)) &&
    attack?.attackLimit.kind === "attack_count" &&
    attack.attackLimit.count === 1
  );
}

export type RuntimeActionResource =
  | { readonly kind: "action"; readonly source: "turn" }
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
            /** One granted attack made with any of two or more procedures. */
            readonly kind: "listedChoice";
            readonly attackProcedureRefs: readonly [
              BattleStatBlockProcedureExecutionRef,
              BattleStatBlockProcedureExecutionRef,
              ...BattleStatBlockProcedureExecutionRef[],
            ];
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
    }
  | {
      /**
       * One attack with a Stat Block procedure against one creature, which the
       * hit of another of the creature's attacks lets it make at no cost.
       */
      readonly kind: "action";
      readonly source: "statBlockHitGrantedAttack";
      readonly sourceOwnerId: CreatureId;
      readonly sourceProcedureRef: BattleStatBlockProcedureExecutionRef;
      readonly attackProcedureRef: BattleStatBlockProcedureExecutionRef;
      readonly targetId: CreatureId;
    };

export type ActionOrBonusActionExclusionChoice =
  | "notChosen"
  | "action"
  | "bonusAction";

export type ActionOrBonusActionExclusion =
  | { readonly kind: "notRestricted" }
  | {
      readonly kind: "restricted";
      // Records only the exclusion branch chosen while the gate is active.
      // Generic Action and Bonus Action resources retain their own spend state.
      readonly choice: ActionOrBonusActionExclusionChoice;
    };
export type MovementActionBonusActionExclusionChoice =
  | "notChosen"
  | "movement"
  | "action"
  | "bonusAction";
export type MovementActionBonusActionExclusion =
  | { readonly kind: "notRestricted" }
  | {
      readonly kind: "restricted";
      // As above: what the choice leaves unspent is back if the limit ends
      // during the turn.
      readonly choice: MovementActionBonusActionExclusionChoice;
    };

/**
 * The turn's one free object interaction. SRD 5.2.1 "Your Turn",
 * Interacting with Things: "You can interact with one object or feature of
 * the environment for free, during either your move or action."
 */
export const OBJECT_INTERACTION_STATES = ["available", "spent"] as const;
export type ObjectInteractionState = (typeof OBJECT_INTERACTION_STATES)[number];

export type ActionEconomyState = {
  readonly actionResources: ReadonlyArray<RuntimeActionResource>;
  readonly actionTakenThisTurn: boolean;
  readonly currentHasBonusAction: boolean;
  /**
   * An effect says the creature can't take Bonus Actions. The quota above is
   * kept apart from it, so an unspent Bonus Action is back once the effect ends.
   */
  readonly bonusActionsBarred: boolean;
  /**
   * An effect says the creature can take neither an action nor a Bonus Action.
   * The resources above are kept apart from it, so an unspent action is back
   * if the effect ends during the turn.
   */
  readonly actionAndBonusActionBarred: boolean;
  readonly actionOrBonusActionExclusion: ActionOrBonusActionExclusion;
  readonly movementActionBonusActionExclusion: MovementActionBonusActionExclusion;
  readonly objectInteraction: ObjectInteractionState;
};

export type ActivationResourceCost =
  | { readonly kind: "free" }
  | { readonly kind: "action"; readonly action: StandardActionKind }
  | { readonly kind: "bonusAction" };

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

function isStandardActionKind(kind: string): kind is StandardActionKind {
  return STANDARD_ACTION_KIND_SET.has(kind);
}

export function isSupportedSurfaceCastingTimeKind(
  kind: string,
): kind is SupportedSurfaceCastingTimeKind {
  return kind === "action" || kind === "bonus_action";
}

export function activationResourceCostFromSurfaceKind(
  kind: SupportedSurfaceCastingTimeKind,
): ActivationResourceCost {
  return Match.value(kind).pipe(
    Match.when(
      "action",
      (): ActivationResourceCost => ({ kind: "action", action: "magic" }),
    ),
    Match.when(
      "bonus_action",
      (): ActivationResourceCost => ({ kind: "bonusAction" }),
    ),
    Match.exhaustive,
  );
}

export function activationResourceCost(
  unit: SurfaceActivationResourceCarrier,
): Result.Result<ActivationResourceCost, ActionEconomySpendError> {
  const mechanics = unit.mechanics;

  if ("activationCost" in mechanics) {
    if (mechanics.activationCost.kind === "free") {
      return Result.succeed({ kind: "free" });
    }

    if (mechanics.activationCost.kind === "bonus_action") {
      return Result.succeed({ kind: "bonusAction" });
    }

    if (mechanics.activationCost.kind === "standard_action") {
      const action = mechanics.activationCost.action;
      if (action !== undefined && isStandardActionKind(action)) {
        return Result.succeed({ kind: "action", action });
      }
    }

    return Result.fail("unsupported unit activation cost");
  }

  if (isSupportedSurfaceCastingTimeKind(mechanics.castingTime.kind)) {
    return Result.succeed(
      activationResourceCostFromSurfaceKind(mechanics.castingTime.kind),
    );
  }

  return Result.fail("unsupported unit casting time");
}

export function actionRestrictionAllows(
  restriction: ActionRestriction,
  action: StandardActionKind,
): boolean {
  return Match.value(restriction).pipe(
    Match.when({ kind: "none" }, () => true),
    Match.when(
      { kind: "exclude" },
      (exclude) => !exclude.actions.includes(action),
    ),
    Match.when({ kind: "allow_only" }, (allowOnly) =>
      allowOnly.actions.some((allowed) => allowed.action === action),
    ),
    Match.exhaustive,
  );
}

export function actionRestrictionAllowsAdditionalAttacks(
  restriction: ActionRestriction,
): boolean {
  return Match.value(restriction).pipe(
    Match.when({ kind: "none" }, () => true),
    Match.when(
      { kind: "exclude" },
      (exclude) => !exclude.actions.includes("attack"),
    ),
    Match.when({ kind: "allow_only" }, (allowOnly) => {
      const attack = allowOnly.actions.find(
        (
          allowed,
        ): allowed is Extract<
          ActionRestrictionAllowedAction,
          { readonly action: "attack" }
        > => allowed.action === "attack",
      );
      return attack !== undefined && attack.attackLimit.count !== 1;
    }),
    Match.exhaustive,
  );
}

export function actionResourceAllowsAdditionalAttacks(
  resource: RuntimeActionResource,
): boolean {
  return Match.value(resource).pipe(
    Match.discriminatorsExhaustive("source")({
      turn: () => true,
      unit: ({ restriction }) =>
        actionRestrictionAllowsAdditionalAttacks(restriction),
      spellEffect: ({ restriction }) =>
        actionRestrictionAllowsAdditionalAttacks(restriction),
      statBlockMultiattack: () => false,
      classFeatureExtraAttack: () => false,
      monkFocusFlurryOfBlows: () => false,
      statBlockHitGrantedAttack: () => false,
    }),
  );
}

export function actionResourceAllows(
  resource: RuntimeActionResource,
  action: StandardActionKind,
): boolean {
  return Match.value(resource).pipe(
    Match.discriminatorsExhaustive("source")({
      turn: () => true,
      unit: ({ restriction }) => actionRestrictionAllows(restriction, action),
      spellEffect: ({ restriction }) =>
        actionRestrictionAllows(restriction, action),
      statBlockMultiattack: () => action === "attack",
      classFeatureExtraAttack: ({ restriction }) =>
        actionRestrictionAllows(restriction, action),
      monkFocusFlurryOfBlows: () => false,
      statBlockHitGrantedAttack: () => false,
    }),
  );
}

/**
 * Whether the resource pays for an action that isn't one of the standard ones,
 * such as extinguishing a fire. Action Surge's does: "one additional action,
 * except the Magic action". One limited to a list of actions (Haste's) doesn't.
 */
function actionResourceAllowsUnlistedAction(
  resource: RuntimeActionResource,
): boolean {
  return Match.value(resource).pipe(
    Match.discriminatorsExhaustive("source")({
      turn: () => true,
      unit: ({ restriction }) => restriction.kind !== "allow_only",
      spellEffect: () => false,
      statBlockMultiattack: () => false,
      classFeatureExtraAttack: () => false,
      monkFocusFlurryOfBlows: () => false,
      statBlockHitGrantedAttack: () => false,
    }),
  );
}

export function unarmedStrikeActionResourceAllows(
  resource: RuntimeActionResource,
): boolean {
  return (
    resource.source === "monkFocusFlurryOfBlows" ||
    actionResourceAllows(resource, "attack")
  );
}

/** The resource to spend: the turn's own action only when no other one pays. */
function actionResourceIndexThatPays(
  state: ActionEconomyState,
  pays: (resource: RuntimeActionResource) => boolean,
): number | null {
  const compatible = state.actionResources
    .map((resource, index) => ({ resource, index }))
    .filter(
      ({ resource }) =>
        actionResourceIsSpendable(state, resource) && pays(resource),
    );
  const restricted = compatible.find(
    ({ resource }) => resource.source !== "turn",
  );
  return (restricted ?? compatible[0])?.index ?? null;
}

function compatibleActionResourceIndex(
  state: ActionEconomyState,
  action: StandardActionKind,
): number | null {
  return actionResourceIndexThatPays(state, (resource) =>
    actionResourceAllows(resource, action),
  );
}

function compatibleUnarmedStrikeActionResourceIndex(
  state: ActionEconomyState,
): number | null {
  return actionResourceIndexThatPays(state, unarmedStrikeActionResourceAllows);
}

function matchingActionResourceIndex(
  state: ActionEconomyState,
  action: StandardActionKind,
  resourceMatches: (resource: RuntimeActionResource) => boolean,
): number | null {
  const index = state.actionResources.findIndex(
    (resource) =>
      actionResourceIsSpendable(state, resource) &&
      actionResourceAllows(resource, action) &&
      resourceMatches(resource),
  );
  return index === -1 ? null : index;
}

/**
 * Whether no effect keeps the creature from the resource. Once it has done its
 * one of move, action or Bonus Action, only what goes on with that action or
 * Bonus Action is left, such as the rest of a Multiattack.
 */
function actionResourceIsSpendable(
  state: ActionEconomyState,
  resource: RuntimeActionResource,
): boolean {
  return (
    !state.actionAndBonusActionBarred &&
    (movementActionBonusActionExclusionAllowsAction(state) ||
      !actionResourceConsumptionTakesAction(resource))
  );
}

function actionOrBonusActionExclusionAllowsAction(
  state: ActionEconomyState,
): boolean {
  return (
    state.actionOrBonusActionExclusion.kind === "notRestricted" ||
    state.actionOrBonusActionExclusion.choice === "notChosen"
  );
}

function actionOrBonusActionExclusionAllowsBonusAction(
  state: ActionEconomyState,
): boolean {
  return (
    state.actionOrBonusActionExclusion.kind === "notRestricted" ||
    state.actionOrBonusActionExclusion.choice === "notChosen"
  );
}

function movementActionBonusActionExclusionAllowsMovement(
  state: ActionEconomyState,
): boolean {
  return (
    state.movementActionBonusActionExclusion.kind === "notRestricted" ||
    state.movementActionBonusActionExclusion.choice === "notChosen"
  );
}

function movementActionBonusActionExclusionAllowsAction(
  state: ActionEconomyState,
): boolean {
  return (
    state.movementActionBonusActionExclusion.kind === "notRestricted" ||
    state.movementActionBonusActionExclusion.choice === "notChosen"
  );
}

function movementActionBonusActionExclusionAllowsBonusAction(
  state: ActionEconomyState,
): boolean {
  return (
    state.movementActionBonusActionExclusion.kind === "notRestricted" ||
    state.movementActionBonusActionExclusion.choice === "notChosen"
  );
}

function markActionSpentForActionOrBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  return state.actionOrBonusActionExclusion.kind === "notRestricted"
    ? state
    : {
        ...state,
        actionOrBonusActionExclusion: {
          kind: "restricted",
          choice: "action",
        },
      };
}

function markBonusActionSpentForActionOrBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  return state.actionOrBonusActionExclusion.kind === "notRestricted"
    ? state
    : {
        ...state,
        actionOrBonusActionExclusion: {
          kind: "restricted",
          choice: "bonusAction",
        },
      };
}

function markActionSpentForMovementActionBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  return state.movementActionBonusActionExclusion.kind === "notRestricted"
    ? state
    : {
        ...state,
        movementActionBonusActionExclusion: {
          kind: "restricted",
          choice: "action",
        },
      };
}

function markBonusActionSpentForMovementActionBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  return state.movementActionBonusActionExclusion.kind === "notRestricted"
    ? state
    : {
        ...state,
        movementActionBonusActionExclusion: {
          kind: "restricted",
          choice: "bonusAction",
        },
      };
}

export function markMovementSpentForMovementActionBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  return state.movementActionBonusActionExclusion.kind === "notRestricted"
    ? state
    : {
        ...state,
        movementActionBonusActionExclusion: {
          kind: "restricted",
          choice: "movement",
        },
      };
}

export function enableActionOrBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  if (state.actionOrBonusActionExclusion.kind === "restricted") {
    return state;
  }

  if (state.actionTakenThisTurn) {
    return markActionSpentForActionOrBonusActionExclusion({
      ...state,
      actionOrBonusActionExclusion: {
        kind: "restricted",
        choice: "notChosen",
      },
    });
  }
  if (!state.currentHasBonusAction) {
    return markBonusActionSpentForActionOrBonusActionExclusion({
      ...state,
      actionOrBonusActionExclusion: {
        kind: "restricted",
        choice: "notChosen",
      },
    });
  }

  return {
    ...state,
    actionOrBonusActionExclusion: {
      kind: "restricted",
      choice: "notChosen",
    },
  };
}

export function disableActionOrBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  return state.actionOrBonusActionExclusion.kind === "notRestricted"
    ? state
    : {
        ...state,
        actionOrBonusActionExclusion: { kind: "notRestricted" },
      };
}

export function withBonusActionsBarred<T extends ActionEconomyState>(
  state: T,
  bonusActionsBarred: boolean,
): T {
  return state.bonusActionsBarred === bonusActionsBarred
    ? state
    : { ...state, bonusActionsBarred };
}

export function withActionAndBonusActionBarred<T extends ActionEconomyState>(
  state: T,
  actionAndBonusActionBarred: boolean,
): T {
  return state.actionAndBonusActionBarred === actionAndBonusActionBarred
    ? state
    : { ...state, actionAndBonusActionBarred };
}

export function enableMovementActionBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T, movementSpent: boolean): T {
  if (state.movementActionBonusActionExclusion.kind === "restricted") {
    return state;
  }

  const restricted: T = {
    ...state,
    movementActionBonusActionExclusion: {
      kind: "restricted",
      choice: "notChosen",
    },
  };
  if (movementSpent) {
    return markMovementSpentForMovementActionBonusActionExclusion(restricted);
  }
  if (restricted.actionTakenThisTurn) {
    return markActionSpentForMovementActionBonusActionExclusion(restricted);
  }
  if (!restricted.currentHasBonusAction) {
    return markBonusActionSpentForMovementActionBonusActionExclusion(
      restricted,
    );
  }
  return restricted;
}

export function disableMovementActionBonusActionExclusion<
  T extends ActionEconomyState,
>(state: T): T {
  return state.movementActionBonusActionExclusion.kind === "notRestricted"
    ? state
    : {
        ...state,
        movementActionBonusActionExclusion: { kind: "notRestricted" },
      };
}

export function spendActionResourceAtIndex<T extends ActionEconomyState>(
  state: T,
  actionResourceIndex: number,
): T {
  const spentResource = state.actionResources[actionResourceIndex];
  if (spentResource === undefined) return state;
  return markActionSpentForMovementActionBonusActionExclusion(
    markActionSpentForActionOrBonusActionExclusion({
      ...state,
      actionTakenThisTurn:
        state.actionTakenThisTurn ||
        actionResourceConsumptionTakesAction(spentResource),
      actionResources: state.actionResources.flatMap((resource, index) => {
        if (index !== actionResourceIndex) return [resource];
        if (
          resource.source !== "classFeatureExtraAttack" ||
          resource.remainingAttacks === 1
        ) {
          return [];
        }
        const remainingAttacks = resource.remainingAttacks === 3 ? 2 : 1;
        return [{ ...resource, remainingAttacks }];
      }),
    }),
  );
}

export function canSpendMovement(state: ActionEconomyState): boolean {
  return movementActionBonusActionExclusionAllowsMovement(state);
}

function actionEconomyStateAfterSpendingBonusAction<
  T extends ActionEconomyState,
>(state: T): T {
  return markBonusActionSpentForMovementActionBonusActionExclusion(
    markBonusActionSpentForActionOrBonusActionExclusion({
      ...state,
      currentHasBonusAction: false,
    }),
  );
}

export function actionResourceConsumptionTakesAction(
  resource: RuntimeActionResource,
): boolean {
  return Match.value(resource).pipe(
    Match.discriminatorsExhaustive("source")({
      turn: () => true,
      unit: () => true,
      spellEffect: () => true,
      statBlockMultiattack: () => false,
      classFeatureExtraAttack: () => false,
      monkFocusFlurryOfBlows: () => false,
      statBlockHitGrantedAttack: () => false,
    }),
  );
}

export function canSpendAction(
  state: ActionEconomyState,
  action: StandardActionKind,
): boolean {
  return (
    actionOrBonusActionExclusionAllowsAction(state) &&
    movementActionBonusActionExclusionAllowsAction(state) &&
    compatibleActionResourceIndex(state, action) !== null
  );
}

function unlistedActionResourceIndex(state: ActionEconomyState): number | null {
  return actionOrBonusActionExclusionAllowsAction(state) &&
    movementActionBonusActionExclusionAllowsAction(state)
    ? actionResourceIndexThatPays(state, actionResourceAllowsUnlistedAction)
    : null;
}

/** Whether the creature can take an action the standard ones don't include. */
export function canSpendUnlistedAction(state: ActionEconomyState): boolean {
  return unlistedActionResourceIndex(state) !== null;
}

export function spendUnlistedAction<T extends ActionEconomyState>(
  state: T,
): Result.Result<T, "no action resource available"> {
  const index = unlistedActionResourceIndex(state);
  return index === null
    ? Result.fail("no action resource available")
    : Result.succeed(spendActionResourceAtIndex(state, index));
}

export function canSpendUnarmedStrikeActionResource(
  state: ActionEconomyState,
): boolean {
  return (
    actionOrBonusActionExclusionAllowsAction(state) &&
    movementActionBonusActionExclusionAllowsAction(state) &&
    compatibleUnarmedStrikeActionResourceIndex(state) !== null
  );
}

export function canSpendBonusAction(state: ActionEconomyState): boolean {
  return (
    state.currentHasBonusAction &&
    !state.bonusActionsBarred &&
    !state.actionAndBonusActionBarred &&
    actionOrBonusActionExclusionAllowsBonusAction(state) &&
    movementActionBonusActionExclusionAllowsBonusAction(state)
  );
}

export function resetTurnActionEconomy<T extends ActionEconomyState>(
  state: T,
): T {
  return {
    ...state,
    actionResources: [{ kind: "action", source: "turn" }],
    actionTakenThisTurn: false,
    currentHasBonusAction: true,
    bonusActionsBarred: false,
    actionAndBonusActionBarred: false,
    actionOrBonusActionExclusion: { kind: "notRestricted" },
    movementActionBonusActionExclusion: { kind: "notRestricted" },
    objectInteraction: "available",
  };
}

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
export function chargeObjectInteraction<T extends ActionEconomyState>(
  state: T,
  ruling: ObjectInteractionRuling,
): Result.Result<T, ActionEconomySpendError> {
  if (!ruling.requiresUtilize && state.objectInteraction === "available") {
    return Result.succeed({ ...state, objectInteraction: "spent" });
  }
  return spendAction(state, "utilize");
}

/** Whether an object interaction under this ruling could be charged now. */
export function canChargeObjectInteraction(
  state: ActionEconomyState,
  ruling: ObjectInteractionRuling,
): boolean {
  return Result.isSuccess(chargeObjectInteraction(state, ruling));
}

export function spendAction<T extends ActionEconomyState>(
  state: T,
  action: StandardActionKind,
): Result.Result<T, ActionEconomySpendError> {
  const actionResourceIndex = compatibleActionResourceIndex(state, action);
  if (actionResourceIndex === null) {
    return Result.fail("no action resource available");
  }

  // TODO: If multiple compatible action resources are available and spending
  // one versus another can change later legality, expose resource choice as a
  // runtime hole instead of choosing deterministically here.
  return Result.succeed(spendActionResourceAtIndex(state, actionResourceIndex));
}

/**
 * Spends the action resource an Unarmed Strike option (a Grapple or Shove)
 * uses, and names it, so the caller knows whether the Attack action or
 * another feature, such as Flurry of Blows, paid for it.
 */
export function spendUnarmedStrikeActionResource<T extends ActionEconomyState>(
  state: T,
): Result.Result<
  { readonly state: T; readonly spentResource: RuntimeActionResource },
  ActionEconomySpendError
> {
  const actionResourceIndex = compatibleUnarmedStrikeActionResourceIndex(state);
  const spentResource =
    actionResourceIndex === null
      ? undefined
      : state.actionResources[actionResourceIndex];
  if (actionResourceIndex === null || spentResource === undefined) {
    return Result.fail("no action resource available");
  }

  return Result.succeed({
    state: spendActionResourceAtIndex(state, actionResourceIndex),
    spentResource,
  });
}

export function spendMatchingActionResource<T extends ActionEconomyState>(
  state: T,
  action: StandardActionKind,
  resourceMatches: (resource: RuntimeActionResource) => boolean,
): Result.Result<T, ActionEconomySpendError> {
  const actionResourceIndex = matchingActionResourceIndex(
    state,
    action,
    resourceMatches,
  );
  if (actionResourceIndex === null) {
    return Result.fail("no action resource available");
  }

  return Result.succeed(spendActionResourceAtIndex(state, actionResourceIndex));
}

export function spendActivationResource<T extends ActionEconomyState>(
  state: T,
  cost: ActivationResourceCost,
): Result.Result<T, ActionEconomySpendError> {
  if (cost.kind === "free") {
    return Result.succeed(state);
  }

  if (cost.kind === "action") {
    return spendAction(state, cost.action);
  }

  if (!canSpendBonusAction(state)) {
    return Result.fail("no bonus action available");
  }

  return Result.succeed(actionEconomyStateAfterSpendingBonusAction(state));
}

export function hasUnitActionResource(
  state: ActionEconomyState,
  sourceOwnerId: CreatureId,
  sourceProcedureRef: BattleProcedureExecutionRef,
): boolean {
  return state.actionResources.some(
    (resource) =>
      resource.source === "unit" &&
      resource.sourceOwnerId === sourceOwnerId &&
      resource.sourceProcedureRef === sourceProcedureRef,
  );
}

export function hasSpellEffectActionResource(
  state: ActionEconomyState,
  sourceEffectRef: BattleEffectExecutionRef,
): boolean {
  return state.actionResources.some(
    (resource) =>
      resource.source === "spellEffect" &&
      resource.sourceEffectRef === sourceEffectRef,
  );
}

export function grantUnitActionResource<T extends ActionEconomyState>(
  state: T,
  sourceOwnerId: CreatureId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  restriction: ActionRestriction,
): Result.Result<T, ActionEconomySpendError> {
  if (
    !actionOrBonusActionExclusionAllowsAction(state) ||
    !movementActionBonusActionExclusionAllowsAction(state)
  ) {
    return Result.fail("no action resource available");
  }
  if (hasUnitActionResource(state, sourceOwnerId, sourceProcedureRef)) {
    return Result.fail("unit-granted action resource already granted");
  }

  return Result.succeed({
    ...state,
    actionResources: [
      ...state.actionResources,
      {
        kind: "action",
        source: "unit",
        sourceOwnerId,
        sourceProcedureRef,
        restriction,
      },
    ],
  });
}

export function grantSpellEffectActionResource<T extends ActionEconomyState>(
  state: T,
  sourceEffectRef: BattleEffectExecutionRef,
  restriction: AttackOnceOrDashDisengageHideUtilizeActionRestriction,
): Result.Result<T, ActionEconomySpendError> {
  if (hasSpellEffectActionResource(state, sourceEffectRef)) {
    return Result.fail("spell-effect action resource already granted");
  }

  return Result.succeed({
    ...state,
    actionResources: [
      ...state.actionResources,
      {
        kind: "action",
        source: "spellEffect",
        sourceEffectRef,
        restriction,
      },
    ],
  });
}
