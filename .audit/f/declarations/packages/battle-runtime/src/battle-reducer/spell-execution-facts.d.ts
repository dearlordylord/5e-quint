import type {
  BattleExecutableSpellInvocation,
  ReadiedSpellInvocation,
  SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import type {
  BattleSpellProcedureKey,
  BattleStoredSpellProcedureExecution,
  RuntimeSpellProcedureExecution,
  SpellProcedureExecution,
  SpellProcedureExecutionsOf,
} from "../character-execution.ts";
import type { SpellExecutionFacts } from "./spell-execution-facts-codec.ts";
export { SpellExecutionFactsSchema } from "./spell-execution-facts-codec.ts";
export type { SpellExecutionFacts } from "./spell-execution-facts-codec.ts";
export type SpellProcedureExecutionsWithActionCost<
  P extends BattleSpellProcedureKey,
> = Extract<
  SpellProcedureExecution<SpellProcedureExecutionsOf<P>>,
  {
    readonly actionCost: unknown;
  }
>;
export type SpellProcedureExecutionsWithoutActionCost<
  P extends BattleSpellProcedureKey,
> = Exclude<
  SpellProcedureExecutionsOf<P>,
  {
    readonly actionCost: unknown;
  }
>;
type ActionCostOf<Execution> = Execution extends {
  readonly actionCost: infer ActionCost;
}
  ? ActionCost
  : never;
export type SpellProcedureActionCost<P extends BattleSpellProcedureKey> =
  ActionCostOf<SpellProcedureExecutionsWithActionCost<P>>;
declare const SPELL_EXECUTION_FACTS_BY_PROCEDURE: {
  readonly abilityD20TestRollModeSaveGate: {
    readonly executionClass: "actionCast";
  };
  readonly afterHitDamage: {
    readonly executionClass: "attackHitBonusAction";
  };
  readonly afterHitDamageAndIllumination: {
    readonly executionClass: "attackHitBonusAction";
  };
  readonly afterHitSaveGatedCondition: {
    readonly executionClass: "attackHitBonusAction";
  };
  readonly afterHitTimedDamageAndSave: {
    readonly executionClass: "attackHitBonusAction";
  };
  readonly magicSuppressionEmanation: {
    readonly executionClass: "actionCast";
  };
  readonly attackBurstSaveDamage: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
    };
  };
  readonly perceptionGatedAttackRollDefense: {
    readonly executionClass: "actionCast";
  };
  readonly chainedSpellAttackDamage: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
    };
  };
  readonly chosenDamageResistance: {
    readonly executionClass: "actionCast";
  };
  readonly spellEmanationAura: {
    readonly executionClass: "actionCast";
  };
  readonly persistentAreaSaveDamage: {
    readonly executionClass: "actionCast";
  };
  readonly compelledNextTurnBehavior: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly conditionImmunityAndTurnStartTemporaryHitPoints: {
    readonly executionClass: "actionCast";
  };
  readonly conditionRemovalProtection: {
    readonly executionClass: "actionCast";
  };
  readonly spellDamageZeroHitPointProtection: {
    readonly executionClass: "actionCast";
  };
  readonly spellCastInterruptionReaction: {
    readonly executionClass: "triggeredReactionOrActionCast";
  };
  readonly creatureSizeDecrease: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly creatureSizeIncrease: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly creatureTypeProtection: {
    readonly executionClass: "actionCast";
  };
  readonly damageReduction: {
    readonly executionClass: "actionCast";
  };
  readonly movableLightManifestation: {
    readonly executionClass: "actionCostCast";
  };
  readonly directCondition: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly directConditionRemoval: {
    readonly executionClass: "bonusActionCast";
  };
  readonly directHitPointRestoration: {
    readonly executionClass: "actionCostCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly grantedAreaSaveDamageAction: {
    readonly executionClass: "bonusActionCast";
  };
  readonly grantedAlternateActionCost: {
    readonly executionClass: "bonusActionDash";
  };
  readonly fallingCreatureMitigationReaction: {
    readonly executionClass: "triggeredReactionOrActionCast";
  };
  readonly persistentAreaTrait: {
    readonly executionClass: "actionCast";
  };
  readonly persistentAreaSaveCondition: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly directionalPersistentArea: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly compositeTargetBuffWithAftermath: {
    readonly executionClass: "actionCast";
  };
  readonly heldLight: {
    readonly executionClass: "bonusActionCast";
  };
  readonly heldLightHurl: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly sharedSpellAttackDamageBody: "profileDelegated";
    };
  };
  readonly saveGatedConditionWithRepeat: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly saveGatedAreaControl: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly fixedCostMovementReplacement: {
    readonly executionClass: "bonusActionCast";
  };
  readonly controlledVerticalSuspension: {
    readonly executionClass: "actionCast";
  };
  readonly weaponAttackDamageEnhancement: {
    readonly executionClass: "bonusActionCast";
  };
  readonly magicalDarknessPointOrigin: {
    readonly executionClass: "actionCast";
  };
  readonly makeStable: {
    readonly executionClass: "actionCast";
  };
  readonly markedDamageRider: {
    readonly executionClass: "bonusActionCast";
  };
  readonly duplicateHitInterception: {
    readonly executionClass: "actionCast";
  };
  readonly objectContactDamage: {
    readonly executionClass: "actionCast";
  };
  readonly objectContactDamageRepeat: {
    readonly executionClass: "bonusActionCast";
  };
  readonly objectLight: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly ongoingSpellEnd: {
    readonly executionClass: "actionCast";
  };
  readonly persistentArmorEffect: {
    readonly executionClass: "actionCast";
  };
  readonly repeatedDamageAllocation: {
    readonly executionClass: "actionCast";
  };
  readonly rollModifier: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly targetingSaveInterdiction: {
    readonly executionClass: "bonusActionCast";
  };
  readonly saveGatedAttackRollAdvantage: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly saveGatedCondition: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly saveGatedConditionImmunity: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly saveGatedDamage: {
    readonly executionClass: "triggeredReactionOrActionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly scalarBuff: {
    readonly executionClass: "actionCostCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly seeInvisibleObserverSight: {
    readonly executionClass: "actionCast";
  };
  readonly selfTeleport: {
    readonly executionClass: "bonusActionCast";
  };
  readonly selfTransformationMode: {
    readonly executionClass: "actionCast";
  };
  readonly triggeredArmorDefense: {
    readonly executionClass: "triggeredReactionOrActionCast";
  };
  readonly saveGatedTurnConstraintBundle: {
    readonly executionClass: "actionCast";
  };
  readonly persistentAreaSaveComposite: {
    readonly executionClass: "actionCast";
  };
  readonly stagedSaveCondition: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  };
  readonly spellAttackDamage: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
      readonly sharedSpellAttackDamageBody: "profileDelegated";
    };
  };
  readonly spellAttackSequence: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly quickenedActionCostRewrite: true;
    };
  };
  readonly spellCreatedHeldObject: {
    readonly executionClass: "bonusActionCast";
  };
  readonly spellCreatedHeldObjectAttack: {
    readonly executionClass: "actionCast";
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
      readonly acceptsActionCostOverride: true;
      readonly sharedSpellAttackDamageBody: "profileDelegated";
    };
  };
  readonly spellCreatedHeldObjectReEvoke: {
    readonly executionClass: "bonusActionCast";
  };
  readonly spellHostedWeaponAttack: {
    readonly executionClass: "actionCast";
  };
  readonly areaMovementDistanceDamage: {
    readonly executionClass: "actionCast";
  };
  readonly spatialMeleeSpellAttackProxy: {
    readonly executionClass: "bonusActionCast";
    readonly resolution: {
      readonly sharedSpellAttackDamageBody: "direct";
    };
  };
  readonly temporaryAbilityCheckRollMode: {
    readonly executionClass: "actionCast";
  };
  readonly linkedDefenseResistanceDamageShare: {
    readonly executionClass: "actionCast";
  };
  readonly weaponAttackOverride: {
    readonly executionClass: "bonusActionCast";
  };
  readonly weaponDamageRider: {
    readonly executionClass: "bonusActionCast";
  };
  readonly persistentAreaSaveConditionEscape: {
    readonly executionClass: "actionCast";
  };
};
export type SpellExecutionClass =
  (typeof SPELL_EXECUTION_FACTS_BY_PROCEDURE)[BattleSpellProcedureKey]["executionClass"];
export type SpellExecutionClassForProcedure<P extends BattleSpellProcedureKey> =
  (typeof SPELL_EXECUTION_FACTS_BY_PROCEDURE)[P]["executionClass"];
type SpellProcedureExecutionFactsByProcedure =
  typeof SPELL_EXECUTION_FACTS_BY_PROCEDURE;
export type SpellProcedureAcceptingMetamagicApplications = {
  [P in BattleSpellProcedureKey]: SpellProcedureExecutionFactsByProcedure[P] extends {
    readonly resolution: {
      readonly acceptsMetamagicApplications: true;
    };
  }
    ? P
    : never;
}[BattleSpellProcedureKey];
export type SpellProcedureAcceptingActionCostOverride = {
  [P in BattleSpellProcedureKey]: SpellProcedureExecutionFactsByProcedure[P] extends {
    readonly resolution: {
      readonly acceptsActionCostOverride: true;
    };
  }
    ? P
    : never;
}[BattleSpellProcedureKey];
export type SpellProcedureWithQuickenedActionCostRewrite = {
  [P in BattleSpellProcedureKey]: SpellProcedureExecutionFactsByProcedure[P] extends {
    readonly resolution: {
      readonly quickenedActionCostRewrite: true;
    };
  }
    ? P
    : never;
}[BattleSpellProcedureKey];
type SpellProcedureWithSharedSpellAttackDamageBody<
  Routing extends "profileDelegated" | "direct",
> = {
  [P in BattleSpellProcedureKey]: SpellProcedureExecutionFactsByProcedure[P] extends {
    readonly resolution: {
      readonly sharedSpellAttackDamageBody: Routing;
    };
  }
    ? P
    : never;
}[BattleSpellProcedureKey];
export type SpellProcedureWithProfileDelegatedSpellAttackDamageBody =
  SpellProcedureWithSharedSpellAttackDamageBody<"profileDelegated">;
export type SpellProcedureWithDirectSpellAttackDamageBody =
  SpellProcedureWithSharedSpellAttackDamageBody<"direct">;
export declare function spellProcedureAcceptsMetamagicApplications(
  procedure: BattleSpellProcedureKey,
): procedure is SpellProcedureAcceptingMetamagicApplications;
export declare function spellProcedureAcceptsActionCostOverride(
  procedure: BattleSpellProcedureKey,
): procedure is SpellProcedureAcceptingActionCostOverride;
export declare function spellProcedureHasQuickenedActionCostRewrite(
  procedure: BattleSpellProcedureKey,
): procedure is SpellProcedureWithQuickenedActionCostRewrite;
export declare function spellProcedureSharedSpellAttackDamageBodyRouting(
  procedure: BattleSpellProcedureKey,
): "profileDelegated" | "direct" | undefined;
export declare function spellProcedureUsesProfileDelegatedSpellAttackDamageBody(
  procedure: BattleSpellProcedureKey,
): procedure is SpellProcedureWithProfileDelegatedSpellAttackDamageBody;
export declare function spellProcedureUsesDirectSpellAttackDamageBody(
  procedure: BattleSpellProcedureKey,
): procedure is SpellProcedureWithDirectSpellAttackDamageBody;
export declare function spellExecutionClassForProcedure(
  procedure: BattleSpellProcedureKey,
): SpellExecutionClass;
declare const READIED_SPELL_RUNTIME_LANE_PROCEDURES: readonly [
  "chainedSpellAttackDamage",
  "repeatedDamageAllocation",
  "saveGatedDamage",
  "spellAttackDamage",
];
export type ReadiedSpellRuntimeLaneInvocation = ReadiedSpellInvocation & {
  readonly procedure: (typeof READIED_SPELL_RUNTIME_LANE_PROCEDURES)[number];
};
export declare function spellInvocationHasReadiedSpellExecutionShape<
  Invocation extends
    | SupportedSpellInvocation
    | RuntimeSpellProcedureExecution
    | SpellProcedureExecution,
>(
  invocation: Invocation,
): invocation is Invocation &
  SpellProcedureExecution<ReadiedSpellRuntimeLaneInvocation>;
export declare function spellSubjectTagForInvocation(
  invocation:
    | BattleStoredSpellProcedureExecution
    | RuntimeSpellProcedureExecution
    | BattleExecutableSpellInvocation,
): "actionSpell" | "bonusActionSpell";
export declare function spellExecutionFacts(
  invocation:
    | BattleStoredSpellProcedureExecution
    | RuntimeSpellProcedureExecution
    | BattleExecutableSpellInvocation,
): SpellExecutionFacts;
