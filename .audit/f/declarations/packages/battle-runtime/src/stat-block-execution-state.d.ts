import {
  type D6RollResult,
  type Integer as IntegerType,
  type NonNegativeInteger as NonNegativeIntegerType,
  type PositiveInteger as PositiveIntegerType,
  type ReadonlyNonEmptyArray,
  type ResourceCount,
} from "@dnd/shared/types";
import type { Ability, CreatureType } from "@dnd/shared/game-facts";
import { Brand } from "effect";
import * as Result from "effect/Result";
import type {
  CreatureLimitedUse,
  CreatureRechargeMinimumRoll,
  CreatureSense,
  CreatureImmunityList,
  CreatureSavingThrowModifier,
  CreatureSkillModifier,
  SixAbilityScores,
  StatBlockLiteralValue,
  CreatureResistanceList,
  CreatureVulnerabilityList,
} from "@dnd/surface/surface/types";
import type {
  ChallengeRating,
  StatBlockId,
  StatBlockProcedureOrdinal,
  StatBlockProcedureResource,
  StatBlockProcedureResourceOrdinal,
  StatBlockTextOnlyReason,
} from "@dnd/surface/surface/stat-block-types";
import type { Size } from "@dnd/shared/types";
import type {
  StatBlockAttackActionOption,
  StatBlockAttackSection,
  StatBlockTraitAttackRollMode,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import type { SupportedStatBlockBonusActionStandardAction } from "./battle-reducer/battle-runtime-protocol.ts";
import type { StatBlockActionProjectionSection } from "./stat-block-presentation-contract.ts";
import type {
  StatBlockSpellInvocationRef,
  StatBlockSpellcastingGroupOrdinal,
  StatBlockSpellcastingInvocationOrdinal,
  BattleResourcePoolExecutionRef,
  BattleStatBlockExecutionScopeRef,
  BattleStatBlockProcedureExecutionRef,
} from "./identity.ts";
import type { StatBlockSpellInvocationUnsupportedReason } from "./stat-block-spell-invocation-dispatch.ts";
import type { EffectOccurrenceSourceProcedure } from "./effect-occurrence-source-vocabulary.ts";
export type BattleStatBlockExecutionSource = {
  readonly id: StatBlockId;
  readonly challengeRating: ChallengeRating;
  /** Parsed, source-free facts consumed by runtime admission. */
  readonly statBlock: BattleStatBlockRuntimeFacts;
  /** Ordered executable bindings produced by the authored projection. */
  readonly procedures: readonly BattleStatBlockRuntimeProcedure[];
  readonly resources: readonly BattleStatBlockRuntimeResource[];
  readonly legendaryActionUses?: PositiveIntegerType;
};
/**
 * Runtime Stat Block facts before the source boundary narrows optional use
 * counts into the execution brand. External callers may only supply the
 * unbranded numeric representation here.
 */
export type BattleStatBlockExecutionSourceInput = Omit<
  BattleStatBlockExecutionSource,
  "legendaryActionUses"
> & {
  readonly legendaryActionUses?: number;
};
export type StatBlockResourceGraphAdmissionFailure =
  | {
      readonly kind: "duplicateResourceOrdinal";
      readonly ordinal: StatBlockProcedureResourceOrdinal;
    }
  | {
      readonly kind: "missingResourceDeclaration";
      readonly ordinal: StatBlockProcedureResourceOrdinal;
    }
  | {
      readonly kind: "invalidSpellcastingResourceOwnership";
      readonly ordinal: StatBlockProcedureResourceOrdinal;
    };
/**
 * A source whose procedure resource references have been closed over its
 * declarations. The source boundary owns this fact before execution
 * allocation can consume the resource graph.
 */
export type BattleStatBlockClosedResourceGraph<
  TSource extends Pick<
    BattleStatBlockExecutionSource,
    "procedures" | "resources"
  > = BattleStatBlockExecutionSource,
> = Omit<TSource, "resources"> & {
  readonly resources: readonly BattleStatBlockRuntimeResource[];
};
export declare function admitStatBlockResourceGraph<
  TSource extends Pick<
    BattleStatBlockExecutionSource,
    "procedures" | "resources"
  >,
>(
  source: TSource,
): Result.Result<
  BattleStatBlockClosedResourceGraph<TSource>,
  ReadonlyNonEmptyArray<StatBlockResourceGraphAdmissionFailure>
>;
export type StatBlockLegendaryActionUsesParseFailure = "invalidPositiveInteger";
/**
 * The one numeric boundary for optional Legendary Action uses. `PositiveInteger`
 * owns the invariant; callers receive a typed failure instead of its throwing
 * constructor when untrusted runtime data is malformed.
 */
export declare function parseStatBlockLegendaryActionUses(
  value: number | undefined,
): Result.Result<
  PositiveIntegerType | undefined,
  StatBlockLegendaryActionUsesParseFailure
>;
export type StatBlockLiteralValueParseFailure = "invalidLiteral";
/** A literal Stat Block value after resolving the authored value union. */
export type BattleStatBlockLiteralValue = Extract<
  StatBlockLiteralValue,
  {
    readonly kind: "literal";
  }
>;
/**
 * Parse a runtime-facing literal value without trusting an object-shaped
 * boundary supplied by a restore or test caller.
 */
export declare function parseStatBlockLiteralValue(
  value: StatBlockLiteralValue,
): Result.Result<
  BattleStatBlockLiteralValue,
  StatBlockLiteralValueParseFailure
>;
export type BattleStatBlockPositiveIntegerLiteral = Omit<
  BattleStatBlockLiteralValue,
  "value"
> & {
  readonly value: PositiveIntegerType;
};
export type StatBlockPositiveIntegerLiteralParseFailure =
  | StatBlockLiteralValueParseFailure
  | "invalidPositiveInteger";
export declare function parseStatBlockPositiveIntegerLiteral(
  value: StatBlockLiteralValue,
): Result.Result<
  BattleStatBlockPositiveIntegerLiteral,
  StatBlockPositiveIntegerLiteralParseFailure
>;
export type BattleStatBlockRuntimeResource = {
  readonly ordinal: StatBlockProcedureResourceOrdinal;
  readonly ownership: "shared" | "each";
  readonly limit:
    | {
        readonly kind: "daily";
        readonly uses: PositiveIntegerType;
      }
    | {
        readonly kind: "recharge";
        readonly minimumRoll: CreatureRechargeMinimumRoll;
      }
    | {
        readonly kind: "recharge_after_rest";
      };
};
export type StatBlockRuntimeResourceParseFailure = "invalidDailyUses";
/**
 * Resolve one authored resource declaration into the source-free runtime
 * shape. The surface decoder owns structure; this boundary narrows the daily
 * and recharge numeric facts before execution receives them.
 */
export declare function parseStatBlockRuntimeResource(
  resource: StatBlockProcedureResource,
): Result.Result<
  BattleStatBlockRuntimeResource,
  StatBlockRuntimeResourceParseFailure
>;
export type BattleStatBlockRuntimeMultiattackDispatch = {
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly count: PositiveIntegerType;
};
/** Identity-free invocation continuation retained after authored admission. */
export type StatBlockSpellcastingInvocationCandidate =
  | {
      readonly kind: "unrestricted";
      readonly invocationOrdinal: StatBlockSpellcastingInvocationOrdinal;
    }
  | {
      readonly kind: "restricted";
      readonly deltas: import("@dnd/surface/surface/types").StatBlockSpellInvocationDeltas;
      readonly invocationOrdinal: StatBlockSpellcastingInvocationOrdinal;
    };
export type StatBlockSpellcastingInvocationOutcome =
  StatBlockSpellcastingInvocationCandidate & {
    readonly dispatch: import("./stat-block-spell-invocation-dispatch.ts").StatBlockSpellInvocationDispatch;
  };
/**
 * Group facts retain only the execution-relevant group kind, child outcome
 * kinds, and resource ordinals. Spell ids, names, provenance, and authored
 * restriction prose remain at the Surface/presentation boundary. This owner
 * maps the complete group; it does not select a group or invocation.
 */
export type BattleStatBlockRuntimeSpellcastingGroup =
  | {
      readonly kind: "at_will";
      readonly groupOrdinal: StatBlockSpellcastingGroupOrdinal;
      readonly resourceRefs: readonly [];
      readonly invocations: ReadonlyNonEmptyArray<StatBlockSpellcastingInvocationCandidate>;
    }
  | {
      readonly kind: "limited";
      readonly groupOrdinal: StatBlockSpellcastingGroupOrdinal;
      readonly resourceOwnership: "each" | "shared";
      readonly resourceRefs: readonly [StatBlockProcedureResourceOrdinal];
      readonly invocations: ReadonlyNonEmptyArray<StatBlockSpellcastingInvocationCandidate>;
    };
export type BattleStatBlockRuntimeSpellcastingComponents = {
  readonly v: boolean;
  readonly s: boolean;
  readonly m: "required" | "notRequired";
};
export type BattleStatBlockRuntimeSpellcastingProcedure = {
  readonly kind: "spellcasting";
  readonly section: "actions" | "bonusActions";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly ability: Ability;
  readonly spellSaveDc?: PositiveIntegerType;
  readonly spellAttackBonus?: IntegerType;
  readonly components?: BattleStatBlockRuntimeSpellcastingComponents;
  readonly groups: ReadonlyNonEmptyArray<BattleStatBlockRuntimeSpellcastingGroup>;
  /** Stat Block spellcasting entries cannot own a top-level resource. */
  readonly resourceRefs: readonly [];
};
export type BattleStatBlockRuntimeFacts = {
  readonly size: Size;
  readonly creatureType: CreatureType;
  readonly ac: StatBlockLiteralValue;
  readonly hp: StatBlockLiteralValue;
  readonly speeds: readonly BattleStatBlockRuntimeSpeed[];
  readonly abilityScores: SixAbilityScores;
  readonly initiativeModifier: IntegerType;
  readonly initiativeScore: NonNegativeIntegerType;
  readonly passivePerception: NonNegativeIntegerType;
  readonly savingThrowModifiers?: readonly CreatureSavingThrowModifier[];
  readonly skillModifiers?: readonly CreatureSkillModifier[];
  readonly saveProficiencies?: readonly Ability[];
  readonly vulnerabilities?: CreatureVulnerabilityList;
  readonly resistances?: CreatureResistanceList;
  readonly immunities?: CreatureImmunityList;
  readonly senses?: readonly BattleStatBlockRuntimeSense[];
};
export type BattleStatBlockCombatantFacts = Omit<
  BattleStatBlockRuntimeFacts,
  "size" | "ac" | "hp"
> & {
  readonly size: Size;
  readonly ac: BattleStatBlockLiteralValue;
  readonly hp: BattleStatBlockPositiveIntegerLiteral;
};
export type BattleStatBlockRuntimeSpeed = {
  readonly kind: "walk" | "burrow" | "climb" | "fly" | "swim";
  readonly feet: StatBlockLiteralValue;
  readonly hover?: true;
};
export type BattleStatBlockRuntimeSense = {
  readonly kind: CreatureSense["kind"];
  readonly rangeFeet: PositiveIntegerType;
  readonly qualifier?: "unimpeded_by_magical_darkness";
};
export type BattleStatBlockRuntimeProcedure =
  | {
      readonly kind: "attack";
      readonly section: Extract<
        StatBlockAttackSection,
        "actions" | "legendaryActions"
      >;
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly attack: SupportedCreatureAttackRollMechanics;
      readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
      readonly traitAttackRollModes?: ReadonlyNonEmptyArray<StatBlockTraitAttackRollMode>;
    }
  | {
      readonly kind: "multiattack";
      readonly section: "actions";
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly dispatches: ReadonlyNonEmptyArray<BattleStatBlockRuntimeMultiattackDispatch>;
      readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
    }
  | {
      readonly kind: "bonusActionOption";
      readonly section: "bonusActions";
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly standardActions: ReadonlyNonEmptyArray<SupportedStatBlockBonusActionStandardAction>;
      readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
    }
  | BattleStatBlockRuntimeSpellcastingProcedure;
export type StatBlockActionProjectionShape =
  | "attack"
  | "multiattack"
  | "save"
  | "support"
  | "actionOption"
  | "spellcasting"
  | "special";
type RestrictedStatBlockSpellDelta = Extract<
  StatBlockSpellcastingInvocationCandidate,
  {
    readonly kind: "restricted";
  }
>["deltas"][number];
type CreatedSubstanceSubstitution = Extract<
  RestrictedStatBlockSpellDelta,
  {
    readonly kind: "created_substance_substitution";
  }
>;
/** An unresolved Stat Block projection carries no authored label or identity. */
export type StatBlockProjectionIssue =
  | {
      readonly tag: "statBlockProjectionIssue";
      readonly source: {
        readonly kind: "trait";
        readonly nonExecutableReason:
          | "textOnlyTrait"
          | "unsupportedTraitEffect";
      };
    }
  | {
      readonly tag: "statBlockProjectionIssue";
      readonly source: {
        readonly kind: "action";
        readonly section: StatBlockActionProjectionSection;
        readonly shape: StatBlockActionProjectionShape;
        readonly nonExecutableReason:
          | "unsupportedActionShape"
          | StatBlockTextOnlyReason;
      };
    }
  | {
      readonly tag: "statBlockProjectionIssue";
      readonly source: {
        readonly kind: "spellInvocation";
        readonly invocationRef: StatBlockSpellInvocationRef;
        readonly nonExecutableReason: StatBlockSpellInvocationUnsupportedReason;
        readonly tableWorldContinuation: {
          readonly ordinal: PositiveIntegerType;
          readonly delta: CreatedSubstanceSubstitution;
        };
        readonly unsupportedDeltas: readonly {
          readonly ordinal: PositiveIntegerType;
          readonly delta: RestrictedStatBlockSpellDelta;
        }[];
      };
    };
export type StatBlockAttackProcedure = {
  readonly kind: "attack";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly section: Extract<
    StatBlockAttackSection,
    "actions" | "legendaryActions"
  >;
  readonly attack: SupportedCreatureAttackRollMechanics;
  readonly traitAttackRollModes?: ReadonlyNonEmptyArray<StatBlockTraitAttackRollMode>;
};
/** Runtime-injected Unarmed Strike; it has no authored procedure ordinal. */
export type StatBlockUnarmedStrikeProcedure = {
  readonly kind: "unarmedStrike";
  readonly section: "actions";
  readonly attack: SupportedCreatureAttackRollMechanics;
};
export type StatBlockMultiattackProcedure = {
  readonly kind: "multiattack";
  readonly section: "actions";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly dispatchProcedureRefs: ReadonlyNonEmptyArray<BattleStatBlockProcedureExecutionRef>;
};
export type StatBlockBonusActionOptionProcedure = {
  readonly kind: "bonusActionOption";
  readonly section: "bonusActions";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly standardActions: ReadonlyNonEmptyArray<SupportedStatBlockBonusActionStandardAction>;
};
export type StatBlockSpellcastingGroup =
  | {
      readonly kind: "at_will";
      readonly groupOrdinal: StatBlockSpellcastingGroupOrdinal;
      readonly resourcePoolRefs: readonly [];
      readonly invocations: ReadonlyNonEmptyArray<StatBlockSpellcastingInvocationOutcome>;
    }
  | {
      readonly kind: "limited";
      readonly groupOrdinal: StatBlockSpellcastingGroupOrdinal;
      readonly resourceOwnership: "each";
      readonly invocations: ReadonlyNonEmptyArray<
        StatBlockSpellcastingInvocationOutcome & {
          readonly resourcePoolRef: BattleResourcePoolExecutionRef;
        }
      >;
    }
  | {
      readonly kind: "limited";
      readonly groupOrdinal: StatBlockSpellcastingGroupOrdinal;
      readonly resourceOwnership: "shared";
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly invocations: ReadonlyNonEmptyArray<StatBlockSpellcastingInvocationOutcome>;
    };
export declare function statBlockSpellcastingGroupPoolRefs(
  group: StatBlockSpellcastingGroup,
): readonly BattleResourcePoolExecutionRef[];
export declare function statBlockSpellcastingPoolAvailable(
  execution: StatBlockExecutionState,
  resourcePoolRef: BattleResourcePoolExecutionRef,
): boolean;
export declare function spendStatBlockSpellcastingPool(
  execution: StatBlockExecutionState,
  resourcePoolRef: BattleResourcePoolExecutionRef,
): Result.Result<StatBlockExecutionState, "resourceUnavailable">;
export type StatBlockSpellcastingProcedure = {
  readonly kind: "spellcasting";
  readonly section: "actions" | "bonusActions";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly ability: Ability;
  readonly spellSaveDc?: PositiveIntegerType;
  readonly spellAttackBonus?: IntegerType;
  readonly components?: BattleStatBlockRuntimeSpellcastingComponents;
  readonly groups: ReadonlyNonEmptyArray<StatBlockSpellcastingGroup>;
};
export declare function isAtWillComponentFreeBonusSpellcasting(
  procedure: StatBlockSpellcastingProcedure,
  payment: "atWill" | "limited",
  castingTime: import("@dnd/surface/surface/types").CastingTime,
): boolean;
export type StatBlockSpellcastingActionCost = "magicAction" | "bonusAction";
/**
 * Project an admitted Stat Block spellcasting procedure into the battle
 * action-economy vocabulary. The procedure shape has already narrowed the
 * section to Actions or Bonus Actions; unsupported action sections cannot
 * reach this owner.
 */
export declare function statBlockSpellcastingActionCost(
  procedure: Pick<StatBlockSpellcastingProcedure, "kind" | "section">,
): StatBlockSpellcastingActionCost;
/** Effective initial casting cost; long casting uses repeated Magic actions. */
export declare function statBlockSpellInvocationActionCost(
  procedure: Pick<StatBlockSpellcastingProcedure, "kind" | "section">,
  castingTime: Extract<
    import("@dnd/surface/surface/types").CastingTime,
    {
      readonly kind: "minutes" | "hours";
    }
  >,
): "magicAction";
export declare function statBlockSpellInvocationActionCost(
  procedure: Pick<StatBlockSpellcastingProcedure, "kind" | "section">,
  castingTime: import("@dnd/surface/surface/types").CastingTime,
): StatBlockSpellcastingActionCost;
export type StatBlockProcedure =
  | StatBlockAttackProcedure
  | StatBlockUnarmedStrikeProcedure
  | StatBlockMultiattackProcedure
  | StatBlockBonusActionOptionProcedure
  | StatBlockSpellcastingProcedure
  | EffectOccurrenceSourceProcedure;
/**
 * Spellcasting and effect-occurrence source procedures have no procedure-owned
 * resource pools. Spellcasting group invocation selection owns its resource
 * references; effect-occurrence sources only restore an existing effect. This
 * conditional is deliberately distributive so those branches cannot carry a
 * top-level resource reference.
 */
export type StatBlockProcedureBindingFor<
  TProcedure extends StatBlockProcedure,
> = TProcedure extends
  | StatBlockSpellcastingProcedure
  | EffectOccurrenceSourceProcedure
  ? {
      readonly procedureRef: BattleStatBlockProcedureExecutionRef;
      readonly resourcePoolRefs: readonly [];
      readonly procedure: TProcedure;
    }
  : {
      readonly procedureRef: BattleStatBlockProcedureExecutionRef;
      readonly resourcePoolRefs: readonly BattleResourcePoolExecutionRef[];
      readonly procedure: TProcedure;
    };
export type StatBlockProcedureBinding =
  StatBlockProcedureBindingFor<StatBlockProcedure>;
type StatBlockAggregateSpellcastingBinding = Extract<
  StatBlockProcedureBinding,
  {
    readonly procedure: {
      readonly kind: "spellcasting";
    };
  }
>;
type StatBlockSpellcastingBindingTopLevelResourceInvariantHolds =
  StatBlockAggregateSpellcastingBinding["resourcePoolRefs"] extends readonly []
    ? true
    : false;
type AssertStatBlockProcedureBindingInvariant<Condition extends true> =
  Condition;
export type StatBlockSpellcastingBindingTopLevelResourceInvariant =
  AssertStatBlockProcedureBindingInvariant<StatBlockSpellcastingBindingTopLevelResourceInvariantHolds>;
export type StatBlockNonSpellProcedureBinding = StatBlockProcedureBindingFor<
  Exclude<StatBlockProcedure, StatBlockSpellcastingProcedure>
>;
export declare function isNonSpellStatBlockProcedureBinding(
  binding: StatBlockProcedureBinding,
): binding is StatBlockNonSpellProcedureBinding;
export type StatBlockProcedureBindingSnapshot = StatBlockProcedureBinding;
export type StatBlockResourcePoolState =
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly kind: "daily";
      readonly ownership: "shared" | "each";
      readonly usesMax: ResourceCount;
      readonly usesRemaining: ResourceCount;
    }
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly kind: "recharge";
      readonly ownership: "shared" | "each";
      readonly minimumRoll: Extract<
        CreatureLimitedUse,
        {
          readonly kind: "recharge";
        }
      >["minimumRoll"];
      readonly available: boolean;
    }
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly kind: "recharge_after_rest";
      readonly ownership: "shared" | "each";
      readonly available: boolean;
    }
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly kind: "legendaryActions";
      readonly usesMax: ResourceCount;
      readonly usesRemaining: ResourceCount;
    };
export type StatBlockExecutionSnapshot = {
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  readonly procedureBindings: readonly StatBlockProcedureBindingSnapshot[];
  readonly resourcePools: readonly StatBlockResourcePoolState[];
};
type StatBlockExecutionStateData = {
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  readonly procedureBindings: readonly StatBlockProcedureBinding[];
  readonly resourcePools: readonly StatBlockResourcePoolState[];
};
export type StatBlockExecutionState = StatBlockExecutionStateData &
  Brand.Brand<"AdmittedStatBlockExecutionState">;
export declare function admittedStatBlockExecutionState(
  data: StatBlockExecutionStateData,
): StatBlockExecutionState;
export type StatBlockExecutionAdmission<
  TStatBlock extends BattleStatBlockExecutionSource =
    BattleStatBlockExecutionSource,
> = {
  readonly statBlock: TStatBlock;
  readonly execution: StatBlockExecutionState;
} & Brand.Brand<"StatBlockExecutionAdmission">;
export declare function statBlockAttackActionOptions(
  execution: StatBlockExecutionState,
): readonly StatBlockAttackActionOption[];
export declare function statBlockProcedureBinding(
  execution: Pick<StatBlockExecutionSnapshot, "procedureBindings">,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): StatBlockProcedureBinding | undefined;
export declare function statBlockExecutionSnapshot(
  execution: StatBlockExecutionState,
): StatBlockExecutionSnapshot;
export declare function statBlockProcedureResourcesAvailable(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): boolean;
export type StatBlockMultiattackDispatchResourceDemand =
  | {
      readonly kind: "allListedDispatches";
      readonly procedureRefs: ReadonlyNonEmptyArray<BattleStatBlockProcedureExecutionRef>;
    }
  | {
      readonly kind: "oneListedDispatch";
      readonly procedureRefs: ReadonlyNonEmptyArray<BattleStatBlockProcedureExecutionRef>;
    };
/**
 * An unrestricted Multiattack must be able to pay every listed dispatch
 * occurrence. A one-dispatch cap instead requires the activation resources and
 * at least one individually payable listed dispatch, leaving the choice to the
 * resolving actor.
 */
export declare function statBlockMultiattackResourcesAvailable(
  execution: StatBlockExecutionState,
  binding: StatBlockProcedureBindingFor<StatBlockMultiattackProcedure>,
  demand: StatBlockMultiattackDispatchResourceDemand,
): boolean;
/**
 * Multiattack activation spends only the Multiattack binding's resource
 * declaration. Every granted dispatch remains pending and spends its own
 * procedure resources when that attack is actually resolved.
 */
export declare function spendStatBlockMultiattackActivationResources(
  execution: StatBlockExecutionState,
  binding: StatBlockProcedureBindingFor<StatBlockMultiattackProcedure>,
): StatBlockExecutionState;
export declare function spendStatBlockProcedureResources(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): StatBlockExecutionState;
export declare function refreshStatBlockStartTurnExecution(
  execution: StatBlockExecutionState,
): StatBlockExecutionState;
export declare function unavailableStatBlockRechargePoolRefs(
  execution: StatBlockExecutionState,
): readonly BattleResourcePoolExecutionRef[];
export declare function applyStatBlockRechargeRolls(
  execution: StatBlockExecutionState,
  rolls: readonly {
    readonly target: BattleResourcePoolExecutionRef;
    readonly roll: D6RollResult;
  }[],
): StatBlockExecutionState;
export declare function statBlockMultiattackBindings(
  execution: StatBlockExecutionState,
): readonly StatBlockProcedureBindingFor<StatBlockMultiattackProcedure>[];
export declare function statBlockBonusActionOptionBindings(
  execution: StatBlockExecutionState,
): readonly StatBlockProcedureBindingFor<StatBlockBonusActionOptionProcedure>[];
export {};
