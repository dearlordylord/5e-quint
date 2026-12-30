// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-SELF-ONLY-AT-WILL-CONDITION-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_RESTRICTED_SELF_ONLY_AT_WILL_CONDITION
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.restricted-self-only-at-will-condition
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-LIMITED-GROUP-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spellcasting.limited-group
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_LIMITED_GROUP
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-MULTIATTACK-001 RAW-STAT-BLOCK-LIMITED-USAGE-001 RAW-STAT-BLOCK-SPELLCASTING-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties stat-block.multiattack stat-block.resource-lifecycle stat-block.spellcasting.procedure
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.MELEE_OR_RANGED_ATTACK BATTLE.STAT_BLOCK.MULTIATTACK BATTLE.STAT_BLOCK.RESOURCE_LIFECYCLE BATTLE.STAT_BLOCK.SPELLCASTING_PROCEDURE BATTLE.STAT_BLOCK.MULTIPLE_HEADS
import { optionalProperty } from "./optional-property.ts";
import {
  PositiveInteger,
  resourceCount,
  type D6RollResult,
  type DifficultyClass,
  type Integer as IntegerType,
  type MovementFeet,
  type NonNegativeInteger as NonNegativeIntegerType,
  type PositiveInteger as PositiveIntegerType,
  type ReadonlyNonEmptyArray,
  type ResourceCount,
} from "@dnd/shared/types";
import type { Ability, CreatureType } from "@dnd/shared/game-facts";
import { Brand } from "effect";
import * as Result from "effect/Result";
import * as Match from "effect/Match";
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
import type { Condition, Size } from "@dnd/shared/types";
import type {
  StatBlockAttackActionOption,
  StatBlockAttackSection,
  StatBlockTraitAttackRollMode,
  StatBlockTraitInLightRollMode,
  StatBlockTraitMultipleHeads,
  StatBlockTraitSavingThrowRollMode,
  StatBlockTraitStateAttackRollMode,
  SaveDamageReplacement,
  StatBlockTraitConstantCondition,
  StatBlockTraitUnprovokingMovement,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import type { SupportedStatBlockBonusActionStandardAction } from "./battle-reducer/battle-runtime-protocol.ts";
import { selectedStatBlockAttackRollOptions } from "./statblock-attack-damage-support.ts";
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
import type { EmanationAura } from "./battle-reducer/procedure-execution-codecs.ts";

/**
 * A creature that a spell makes may have no Challenge Rating. Its Stat Block
 * then takes its Proficiency Bonus from the one who cast the spell.
 */
export type BattleStatBlockChallengeRating =
  | ChallengeRating
  | {
      readonly kind: "none";
      readonly proficiencyBonus: PositiveIntegerType;
    };

export type BattleStatBlockExecutionSource = {
  readonly id: StatBlockId;
  readonly challengeRating: BattleStatBlockChallengeRating;
  /** Parsed, source-free facts consumed by runtime admission. */
  readonly statBlock: BattleStatBlockRuntimeFacts;
  /** Ordered executable bindings produced by the authored projection. */
  readonly procedures: readonly BattleStatBlockRuntimeProcedure[];
  readonly resources: readonly BattleStatBlockRuntimeResource[];
  readonly legendaryActionUses?: PositiveIntegerType;
  /** How often a trait lets the creature succeed on a saving throw it failed. */
  readonly failedSavingThrowSuccessUses?: PositiveIntegerType;
};

/**
 * Runtime Stat Block facts before the source boundary narrows optional use
 * counts into the execution brand. External callers may only supply the
 * unbranded numeric representation here.
 */
export type BattleStatBlockExecutionSourceInput = Omit<
  BattleStatBlockExecutionSource,
  keyof StatBlockCreatureUses
> & {
  readonly legendaryActionUses?: number;
  readonly failedSavingThrowSuccessUses?: number;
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

type StatBlockResourceDeclarationAnalysis = {
  readonly declaredOrdinals: ReadonlySet<StatBlockProcedureResourceOrdinal>;
  readonly duplicateIssues: readonly StatBlockResourceGraphAdmissionFailure[];
};

export function admitStatBlockResourceGraph<
  TSource extends Pick<
    BattleStatBlockExecutionSource,
    "procedures" | "resources"
  >,
>(
  source: TSource,
): Result.Result<
  BattleStatBlockClosedResourceGraph<TSource>,
  ReadonlyNonEmptyArray<StatBlockResourceGraphAdmissionFailure>
> {
  const resources = source.resources;
  const declarations = analyzeStatBlockResourceDeclarations(resources);
  const issues = [
    ...declarations.duplicateIssues,
    ...spellcastingResourceOwnershipIssues(source.procedures, resources),
    ...missingResourceDeclarationIssues(
      source.procedures,
      declarations.declaredOrdinals,
    ),
  ];
  const [firstIssue, ...remainingIssues] = issues;
  if (firstIssue !== undefined) {
    return Result.fail([firstIssue, ...remainingIssues]);
  }
  const { resources: _resources, ...sourceWithoutResources } = source;
  return Result.succeed({ ...sourceWithoutResources, resources });
}

function analyzeStatBlockResourceDeclarations(
  resources: readonly BattleStatBlockRuntimeResource[],
): StatBlockResourceDeclarationAnalysis {
  const declaredOrdinals = new Set<StatBlockProcedureResourceOrdinal>();
  const duplicateOrdinals = new Set<StatBlockProcedureResourceOrdinal>();
  const duplicateIssues: StatBlockResourceGraphAdmissionFailure[] = [];
  for (const resource of resources) {
    if (!declaredOrdinals.has(resource.ordinal)) {
      declaredOrdinals.add(resource.ordinal);
      continue;
    }
    if (duplicateOrdinals.has(resource.ordinal)) continue;
    duplicateOrdinals.add(resource.ordinal);
    duplicateIssues.push({
      kind: "duplicateResourceOrdinal",
      ordinal: resource.ordinal,
    });
  }
  return { declaredOrdinals, duplicateIssues };
}

function missingResourceDeclarationIssues(
  procedures: readonly BattleStatBlockRuntimeProcedure[],
  declaredOrdinals: ReadonlySet<StatBlockProcedureResourceOrdinal>,
): readonly StatBlockResourceGraphAdmissionFailure[] {
  const missingOrdinals = new Set<StatBlockProcedureResourceOrdinal>();
  const missingIssues: StatBlockResourceGraphAdmissionFailure[] = [];
  for (const procedure of procedures) {
    for (const ordinal of runtimeProcedureResourceRefs(procedure)) {
      if (declaredOrdinals.has(ordinal) || missingOrdinals.has(ordinal)) {
        continue;
      }
      missingOrdinals.add(ordinal);
      missingIssues.push({
        kind: "missingResourceDeclaration",
        ordinal,
      });
    }
  }
  return missingIssues;
}

function spellcastingResourceOwnershipIssues(
  procedures: readonly BattleStatBlockRuntimeProcedure[],
  resources: readonly BattleStatBlockRuntimeResource[],
): readonly StatBlockResourceGraphAdmissionFailure[] {
  return procedures.flatMap((procedure) =>
    procedure.kind !== "spellcasting"
      ? []
      : procedure.groups.flatMap((group) => {
          if (group.kind !== "limited") return [];
          const [ordinal] = group.resourceRefs;
          const resource = resources.find(
            (resource) => resource.ordinal === ordinal,
          );
          return group.resourceRefs.length === 1 &&
            resource?.ownership === group.resourceOwnership
            ? []
            : [
                {
                  kind: "invalidSpellcastingResourceOwnership" as const,
                  ordinal,
                },
              ];
        }),
  );
}

function runtimeProcedureResourceRefs(
  procedure: BattleStatBlockRuntimeProcedure,
): readonly StatBlockProcedureResourceOrdinal[] {
  return procedure.kind === "spellcasting"
    ? [
        ...procedure.resourceRefs,
        ...procedure.groups.flatMap(({ resourceRefs }) => resourceRefs),
      ]
    : procedure.resourceRefs;
}

/** The uses that belong to the whole creature, not to one of its procedures. */
export type StatBlockCreatureUses = {
  readonly legendaryActionUses: PositiveIntegerType | undefined;
  readonly failedSavingThrowSuccessUses: PositiveIntegerType | undefined;
};

/**
 * The one numeric boundary for a creature's own uses. `PositiveInteger` owns
 * the invariant; callers receive the name of the malformed uses instead of its
 * throwing constructor when untrusted runtime data is malformed.
 */
export function parseStatBlockCreatureUses(
  source: Pick<
    BattleStatBlockExecutionSourceInput,
    keyof StatBlockCreatureUses
  >,
): Result.Result<StatBlockCreatureUses, keyof StatBlockCreatureUses> {
  const legendaryActionUses = parseOptionalPositiveInteger(
    source.legendaryActionUses,
  );
  if (Result.isFailure(legendaryActionUses))
    return Result.fail("legendaryActionUses");
  const failedSavingThrowSuccessUses = parseOptionalPositiveInteger(
    source.failedSavingThrowSuccessUses,
  );
  if (Result.isFailure(failedSavingThrowSuccessUses))
    return Result.fail("failedSavingThrowSuccessUses");
  return Result.succeed({
    legendaryActionUses: legendaryActionUses.success,
    failedSavingThrowSuccessUses: failedSavingThrowSuccessUses.success,
  });
}

function parseOptionalPositiveInteger(
  value: number | undefined,
): Result.Result<PositiveIntegerType | undefined, unknown> {
  return value === undefined
    ? Result.succeed(undefined)
    : PositiveInteger.result(value);
}

export type StatBlockLiteralValueParseFailure = "invalidLiteral";

/** A literal Stat Block value after resolving the authored value union. */
export type BattleStatBlockLiteralValue = Extract<
  StatBlockLiteralValue,
  { readonly kind: "literal" }
>;

/**
 * Parse a runtime-facing literal value without trusting an object-shaped
 * boundary supplied by a restore or test caller.
 */
export function parseStatBlockLiteralValue(
  value: StatBlockLiteralValue,
): Result.Result<
  BattleStatBlockLiteralValue,
  StatBlockLiteralValueParseFailure
> {
  if (
    typeof value !== "object" ||
    value === null ||
    !("kind" in value) ||
    value.kind !== "literal" ||
    !("value" in value) ||
    typeof value.value !== "number" ||
    !Number.isFinite(value.value)
  ) {
    return Result.fail("invalidLiteral");
  }
  return Result.succeed({ kind: "literal", value: value.value });
}

export type BattleStatBlockPositiveIntegerLiteral = Omit<
  BattleStatBlockLiteralValue,
  "value"
> & {
  readonly value: PositiveIntegerType;
};

export type StatBlockPositiveIntegerLiteralParseFailure =
  | StatBlockLiteralValueParseFailure
  | "invalidPositiveInteger";

export function parseStatBlockPositiveIntegerLiteral(
  value: StatBlockLiteralValue,
): Result.Result<
  BattleStatBlockPositiveIntegerLiteral,
  StatBlockPositiveIntegerLiteralParseFailure
> {
  const literal = parseStatBlockLiteralValue(value);
  if (Result.isFailure(literal)) return Result.fail(literal.failure);
  const positiveInteger = PositiveInteger.result(literal.success.value);
  if (Result.isFailure(positiveInteger)) {
    return Result.fail("invalidPositiveInteger");
  }
  return Result.succeed({ kind: "literal", value: positiveInteger.success });
}

export type BattleStatBlockRuntimeResource = {
  readonly ordinal: StatBlockProcedureResourceOrdinal;
  readonly ownership: "shared" | "each";
  readonly limit:
    | { readonly kind: "daily"; readonly uses: PositiveIntegerType }
    | {
        readonly kind: "recharge";
        readonly minimumRoll: CreatureRechargeMinimumRoll;
      }
    | { readonly kind: "recharge_after_rest" };
};

export type StatBlockRuntimeResourceParseFailure = "invalidDailyUses";

/**
 * Resolve one authored resource declaration into the source-free runtime
 * shape. The surface decoder owns structure; this boundary narrows the daily
 * and recharge numeric facts before execution receives them.
 */
export function parseStatBlockRuntimeResource(
  resource: StatBlockProcedureResource,
): Result.Result<
  BattleStatBlockRuntimeResource,
  StatBlockRuntimeResourceParseFailure
> {
  if (resource.limit.kind === "daily") {
    const uses = PositiveInteger.result(resource.limit.uses);
    if (Result.isFailure(uses)) {
      return Result.fail("invalidDailyUses");
    }
    return Result.succeed({
      ordinal: resource.ordinal,
      ownership: resource.ownership,
      limit: { kind: "daily", uses: uses.success },
    });
  }
  if (resource.limit.kind === "recharge") {
    return Result.succeed({
      ordinal: resource.ordinal,
      ownership: resource.ownership,
      limit: {
        kind: "recharge",
        minimumRoll: resource.limit.minimumRoll,
      },
    });
  }
  return Result.succeed({
    ordinal: resource.ordinal,
    ownership: resource.ownership,
    limit: { kind: "recharge_after_rest" },
  });
}

/**
 * `count` Multiattack attacks, each made with any one of `procedureOrdinals`
 * (one ordinal for a fixed dispatch, more for "in any combination").
 */
export type BattleStatBlockRuntimeMultiattackDispatch = {
  readonly procedureOrdinals: ReadonlyNonEmptyArray<StatBlockProcedureOrdinal>;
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
  /** Advantage its traits give on some of its saving throws. */
  readonly savingThrowRollModes: readonly StatBlockTraitSavingThrowRollMode[];
  /** What its traits give attack rolls it makes, or that are made against it. */
  readonly stateAttackRollModes: readonly StatBlockTraitStateAttackRollMode[];
  /** Disadvantage its traits give its ability checks. */
  readonly abilityCheckRollModes: readonly StatBlockTraitInLightRollMode[];
  /** The Emanation auras its traits give it. */
  readonly emanationAuras: readonly EmanationAura[];
  /** The movement of its own its traits keep from provoking Opportunity Attacks. */
  readonly unprovokingMovements: readonly StatBlockTraitUnprovokingMovement[];
  /** Whether a trait lets it take one Reaction on every turn, not one a round. */
  readonly reactionOnEveryTurn: boolean;
  /** What its traits have it take instead of half damage on a saving throw. */
  readonly saveDamageReplacements: readonly SaveDamageReplacement[];
  /** The conditions its traits say it has, whatever happens in the battle. */
  readonly constantConditions: readonly StatBlockTraitConstantCondition[];
  /**
   * Whether a trait has it succeed on every saving throw against spells and
   * other magical effects, and has spells' attack rolls miss it.
   */
  readonly automaticMagicDefense: boolean;
  /** Its heads, for a creature whose trait has them die and grow back. */
  readonly multipleHeads?: StatBlockTraitMultipleHeads;
  /**
   * Whether each head beyond the first gives it a Reaction it can use only for
   * Opportunity Attacks.
   */
  readonly opportunityAttackReactionPerExtraHead: boolean;
  /**
   * How near the creature must be to the one that summoned it to regain what
   * a spell restores to that one, for a creature with such a bond.
   */
  readonly summonerHealingLinkRangeFeet?: MovementFeet;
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

/**
 * The Gear entry a "Melee or Ranged" attack throws from, and how many of its
 * weapon the creature carries.
 */
export type BattleStatBlockRuntimeThrownGear = {
  readonly gearOrdinal: PositiveIntegerType;
  readonly quantity: PositiveIntegerType;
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
      readonly thrownGear?: BattleStatBlockRuntimeThrownGear;
    }
  | {
      readonly kind: "multiattack";
      readonly section: "actions";
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly dispatches: ReadonlyNonEmptyArray<BattleStatBlockRuntimeMultiattackDispatch>;
      /** The dispatches are made once per living head. */
      readonly perLivingHead?: true;
      readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
    }
  | {
      readonly kind: "bonusActionOption";
      readonly section: "bonusActions";
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly standardActions: ReadonlyNonEmptyArray<SupportedStatBlockBonusActionStandardAction>;
      readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
    }
  | {
      readonly kind: "bonusActionEffect";
      readonly section: "bonusActions";
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly effect: StatBlockBonusActionEffect;
      readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
    }
  | BattleStatBlockRuntimeSpellcastingProcedure;

export const STAT_BLOCK_BONUS_ACTION_CONDITIONS = [
  "frightened",
  "poisoned",
] as const satisfies readonly Condition[];
export type StatBlockBonusActionCondition =
  (typeof STAT_BLOCK_BONUS_ACTION_CONDITIONS)[number];

/** The end of the summoner's next turn, or the start of the user's own. */
export const STAT_BLOCK_BONUS_ACTION_CONDITION_ENDS = [
  "summonerNextTurnEnd",
  "ownNextTurnStart",
] as const;
export type StatBlockBonusActionConditionEnd =
  (typeof STAT_BLOCK_BONUS_ACTION_CONDITION_ENDS)[number];

/**
 * What a printed Bonus Action does by itself, rather than as a standard
 * action, an attack or a spell.
 */
export type StatBlockBonusActionEffect =
  | {
      /** One creature the user can see saves or has the condition for a while. */
      readonly kind: "savingThrowCondition";
      readonly ability: Ability;
      readonly dc: DifficultyClass;
      readonly condition: StatBlockBonusActionCondition;
      readonly until: StatBlockBonusActionConditionEnd;
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "relocationWithRider";
      readonly maxDistanceFeet: MovementFeet;
    }
  | {
      readonly kind: "healing";
      readonly rangeFeet: MovementFeet;
      readonly amount: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat: number;
      };
    };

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
  { readonly kind: "restricted" }
>["deltas"][number];

type CreatedSubstanceSubstitution = Extract<
  RestrictedStatBlockSpellDelta,
  { readonly kind: "created_substance_substitution" }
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
  /**
   * The weapons this attack throws. The attack needs one in hand whether it is
   * made in melee or thrown, and only a throw uses one up, so the pool is not
   * among the binding's own pools, which every use spends.
   */
  readonly thrownWeaponPoolRef?: BattleResourcePoolExecutionRef;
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
  /**
   * One entry per attack the Multiattack grants: the attack procedures that
   * may fill it. Distinct entries are equal or share no procedure.
   */
  readonly dispatchOccurrences: ReadonlyNonEmptyArray<
    ReadonlyNonEmptyArray<BattleStatBlockProcedureExecutionRef>
  >;
  /** The occurrences repeat once per living head ("as many ... as it has heads"). */
  readonly perLivingHead?: true;
};

/** A creature's heads, for a creature whose trait has them die and grow back. */
export type StatBlockMultipleHeadsState = {
  readonly livingHeads: NonNegativeIntegerType;
  /** Heads that died since the end of its last turn, or since the battle began. */
  readonly headsDiedSinceLastTurn: NonNegativeIntegerType;
  /** The damage it took on the turn being taken, whoever's turn it is. */
  readonly damageTakenThisTurn: NonNegativeIntegerType;
  /** It took damage since its last turn that keeps heads from growing. */
  readonly growthPrevented: boolean;
  /** Heads' extra Reactions used since the start of its last turn. */
  readonly opportunityAttackReactionsSpent: NonNegativeIntegerType;
  /** Its living heads when it last took its Multiattack, 0 before the first. */
  readonly headsAtMultiattack: NonNegativeIntegerType;
};

/**
 * The attacks a Multiattack grants a creature with this many heads. One not
 * made per head grants its occurrences once.
 */
export function statBlockMultiattackOccurrencesForHeads(
  procedure: StatBlockMultiattackProcedure,
  heads: number,
): readonly StatBlockMultiattackProcedure["dispatchOccurrences"][number][] {
  return procedure.perLivingHead === true
    ? Array.from({ length: heads }, () => procedure.dispatchOccurrences).flat()
    : procedure.dispatchOccurrences;
}

/**
 * The attack procedures of every Multiattack occurrence in order; a procedure
 * repeats once per occurrence that lists it.
 */
export function statBlockMultiattackListedProcedureRefs(
  procedure: StatBlockMultiattackProcedure,
): ReadonlyNonEmptyArray<BattleStatBlockProcedureExecutionRef> {
  const [first, ...rest] = procedure.dispatchOccurrences;
  return [...first, ...rest.flat()];
}

export type StatBlockBonusActionOptionProcedure = {
  readonly kind: "bonusActionOption";
  readonly section: "bonusActions";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly standardActions: ReadonlyNonEmptyArray<SupportedStatBlockBonusActionStandardAction>;
};

export type StatBlockBonusActionEffectProcedure = {
  readonly kind: "bonusActionEffect";
  readonly section: "bonusActions";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly effect: StatBlockBonusActionEffect;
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

export function statBlockSpellcastingGroupPoolRefs(
  group: StatBlockSpellcastingGroup,
): readonly BattleResourcePoolExecutionRef[] {
  return Match.value(group).pipe(
    Match.when({ kind: "at_will" }, () => []),
    Match.when({ kind: "limited", resourceOwnership: "shared" }, (group) => [
      group.resourcePoolRef,
    ]),
    Match.when({ kind: "limited", resourceOwnership: "each" }, (group) =>
      group.invocations.map((invocation) => invocation.resourcePoolRef),
    ),
    Match.exhaustive,
  );
}

export function statBlockSpellcastingPoolAvailable(
  execution: StatBlockExecutionState,
  resourcePoolRef: BattleResourcePoolExecutionRef,
): boolean {
  return statBlockResourcePoolUsesAvailable(
    execution,
    new Map([[resourcePoolRef, 1]]),
  );
}

export function spendStatBlockSpellcastingPool(
  execution: StatBlockExecutionState,
  resourcePoolRef: BattleResourcePoolExecutionRef,
): Result.Result<StatBlockExecutionState, "resourceUnavailable"> {
  return statBlockSpellcastingPoolAvailable(execution, resourcePoolRef)
    ? Result.succeed(
        spendStatBlockResourcePoolUses(execution, [resourcePoolRef]),
      )
    : Result.fail("resourceUnavailable");
}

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

export function isAtWillComponentFreeBonusSpellcasting(
  procedure: StatBlockSpellcastingProcedure,
  payment: "atWill" | "limited",
  castingTime: import("@dnd/surface/surface/types").CastingTime,
): boolean {
  const components = procedure.components;
  return (
    payment === "atWill" &&
    procedure.section === "bonusActions" &&
    castingTime.kind === "action" &&
    castingTime.ritual === undefined &&
    components?.v === false &&
    components.s === false &&
    components.m === "notRequired"
  );
}

export type StatBlockSpellcastingActionCost = "magicAction" | "bonusAction";

/**
 * Project an admitted Stat Block spellcasting procedure into the battle
 * action-economy vocabulary. The procedure shape has already narrowed the
 * section to Actions or Bonus Actions; unsupported action sections cannot
 * reach this owner.
 */
export function statBlockSpellcastingActionCost(
  procedure: Pick<StatBlockSpellcastingProcedure, "kind" | "section">,
): StatBlockSpellcastingActionCost {
  return Match.value(procedure.section).pipe(
    Match.when("actions", () => "magicAction" as const),
    Match.when("bonusActions", () => "bonusAction" as const),
    Match.exhaustive,
  );
}

/** Effective initial casting cost; long casting uses repeated Magic actions. */
export function statBlockSpellInvocationActionCost(
  procedure: Pick<StatBlockSpellcastingProcedure, "kind" | "section">,
  castingTime: Extract<
    import("@dnd/surface/surface/types").CastingTime,
    { readonly kind: "minutes" | "hours" }
  >,
): "magicAction";
export function statBlockSpellInvocationActionCost(
  procedure: Pick<StatBlockSpellcastingProcedure, "kind" | "section">,
  castingTime: import("@dnd/surface/surface/types").CastingTime,
): StatBlockSpellcastingActionCost;
export function statBlockSpellInvocationActionCost(
  procedure: Pick<StatBlockSpellcastingProcedure, "kind" | "section">,
  castingTime: import("@dnd/surface/surface/types").CastingTime,
): StatBlockSpellcastingActionCost {
  return Match.value(castingTime.kind).pipe(
    Match.when(Match.is("minutes", "hours"), () => "magicAction" as const),
    Match.when(Match.is("action", "bonus_action", "reaction"), () =>
      statBlockSpellcastingActionCost(procedure),
    ),
    Match.exhaustive,
  );
}

/** An Emanation aura one of the creature's traits gives it. */
export type StatBlockEmanationAuraProcedure = {
  readonly kind: "emanationAura";
  readonly aura: EmanationAura;
};

export type StatBlockProcedure =
  | StatBlockAttackProcedure
  | StatBlockUnarmedStrikeProcedure
  | StatBlockMultiattackProcedure
  | StatBlockBonusActionOptionProcedure
  | StatBlockBonusActionEffectProcedure
  | StatBlockSpellcastingProcedure
  | StatBlockEmanationAuraProcedure
  | EffectOccurrenceSourceProcedure;

/**
 * Spellcasting, Emanation aura and effect-occurrence source procedures have no
 * procedure-owned resource pools. Spellcasting group invocation selection owns
 * its resource references; an aura is never used; effect-occurrence sources
 * only restore an existing effect. This conditional is deliberately
 * distributive so those branches cannot carry a top-level resource reference.
 */
export type StatBlockProcedureBindingFor<
  TProcedure extends StatBlockProcedure,
> = TProcedure extends
  | StatBlockSpellcastingProcedure
  | StatBlockEmanationAuraProcedure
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
  { readonly procedure: { readonly kind: "spellcasting" } }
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

export function isNonSpellStatBlockProcedureBinding(
  binding: StatBlockProcedureBinding,
): binding is StatBlockNonSpellProcedureBinding {
  return binding.procedure.kind !== "spellcasting";
}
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
        { readonly kind: "recharge" }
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
    }
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly kind: "failedSavingThrowSuccess";
      readonly usesMax: ResourceCount;
      readonly usesRemaining: ResourceCount;
    }
  | {
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      readonly kind: "thrownWeapon";
      readonly usesMax: ResourceCount;
      readonly usesRemaining: ResourceCount;
    };

export type StatBlockExecutionSnapshot = {
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  readonly procedureBindings: readonly StatBlockProcedureBindingSnapshot[];
  readonly resourcePools: readonly StatBlockResourcePoolState[];
  readonly multipleHeads?: StatBlockMultipleHeadsState;
};

type StatBlockExecutionStateData = {
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  readonly procedureBindings: readonly StatBlockProcedureBinding[];
  readonly resourcePools: readonly StatBlockResourcePoolState[];
  readonly multipleHeads?: StatBlockMultipleHeadsState;
};
export type StatBlockExecutionState = StatBlockExecutionStateData &
  Brand.Brand<"AdmittedStatBlockExecutionState">;

const AdmittedStatBlockExecutionState =
  Brand.nominal<StatBlockExecutionState>();

export function admittedStatBlockExecutionState(
  data: StatBlockExecutionStateData,
): StatBlockExecutionState {
  return AdmittedStatBlockExecutionState(data);
}

export function statBlockExecutionWithMultipleHeads(
  execution: StatBlockExecutionState,
  multipleHeads: StatBlockMultipleHeadsState,
): StatBlockExecutionState {
  return admittedStatBlockExecutionState({ ...execution, multipleHeads });
}

export type StatBlockExecutionAdmission<
  TStatBlock extends BattleStatBlockExecutionSource =
    BattleStatBlockExecutionSource,
> = {
  readonly statBlock: TStatBlock;
  readonly execution: StatBlockExecutionState;
} & Brand.Brand<"StatBlockExecutionAdmission">;

export function statBlockAttackActionOptions(
  execution: StatBlockExecutionState,
): readonly StatBlockAttackActionOption[] {
  return execution.procedureBindings.flatMap((binding) => {
    if (
      binding.procedure.kind !== "attack" &&
      binding.procedure.kind !== "unarmedStrike"
    ) {
      return [];
    }
    const attack = binding.procedure.attack;
    const traitAttackRollModes =
      binding.procedure.kind === "attack"
        ? binding.procedure.traitAttackRollModes
        : undefined;
    return selectedStatBlockAttackRollOptions(attack).map(
      (selectedAttack): StatBlockAttackActionOption => ({
        kind: "statBlockAttack",
        procedureRef: binding.procedureRef,
        attack: selectedAttack,
        ...(attack.attackType === "melee_or_ranged"
          ? { meleeOrRanged: true as const }
          : {}),
        ...optionalProperty("traitAttackRollModes", traitAttackRollModes),
      }),
    );
  });
}

export function statBlockProcedureBinding(
  execution: Pick<StatBlockExecutionSnapshot, "procedureBindings">,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): StatBlockProcedureBinding | undefined {
  return execution.procedureBindings.find(
    (binding) => binding.procedureRef === procedureRef,
  );
}

export function statBlockExecutionSnapshot(
  execution: StatBlockExecutionState,
): StatBlockExecutionSnapshot {
  return {
    scopeRef: execution.scopeRef,
    procedureBindings: execution.procedureBindings,
    resourcePools: execution.resourcePools,
    ...optionalProperty("multipleHeads", execution.multipleHeads),
  };
}

export function statBlockProcedureResourcesAvailable(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): boolean {
  const binding = statBlockProcedureBinding(execution, procedureRef);
  return binding !== undefined
    ? statBlockResourcePoolUsesAvailable(
        execution,
        resourcePoolUsesForRefs(binding.resourcePoolRefs),
      )
    : false;
}

export type StatBlockMultiattackDispatchResourceDemand =
  | {
      readonly kind: "allListedDispatches";
      readonly occurrences: ReturnType<
        typeof statBlockMultiattackOccurrencesForHeads
      >;
    }
  | {
      readonly kind: "oneListedDispatch";
      readonly procedureRefs: ReadonlyNonEmptyArray<BattleStatBlockProcedureExecutionRef>;
    };

/**
 * An unrestricted Multiattack must be able to pay every listed dispatch
 * occurrence together: some pick of one procedure per occurrence (a fixed
 * occurrence has one to pick) whose resources the pools hold at once. A
 * one-dispatch cap instead requires the activation resources and at least one
 * individually payable listed dispatch, leaving the choice to the resolving
 * actor.
 */
export function statBlockMultiattackResourcesAvailable(
  execution: StatBlockExecutionState,
  binding: StatBlockProcedureBindingFor<StatBlockMultiattackProcedure>,
  demand: StatBlockMultiattackDispatchResourceDemand,
): boolean {
  const requiredUsesByPool = resourcePoolUsesForRefs(binding.resourcePoolRefs);
  return Match.value(demand).pipe(
    Match.when({ kind: "oneListedDispatch" }, ({ procedureRefs }) =>
      procedureRefs.some(
        (procedureRef) =>
          payableUsesWithProcedure(
            execution,
            procedureRef,
            requiredUsesByPool,
          ) !== undefined,
      ),
    ),
    Match.when({ kind: "allListedDispatches" }, ({ occurrences }) =>
      occurrencesPayableAlongside(execution, occurrences, requiredUsesByPool),
    ),
    Match.exhaustive,
  );
}

/**
 * Searches one procedure per remaining occurrence. Occurrences are few and
 * short (a Multiattack lists at most a handful of attacks), so the search
 * stays small.
 */
function occurrencesPayableAlongside(
  execution: StatBlockExecutionState,
  occurrences: readonly (readonly BattleStatBlockProcedureExecutionRef[])[],
  requiredUsesByPool: ReadonlyMap<BattleResourcePoolExecutionRef, number>,
): boolean {
  const [occurrence, ...remaining] = occurrences;
  if (occurrence === undefined) {
    return statBlockResourcePoolUsesAvailable(execution, requiredUsesByPool);
  }
  return occurrence.some((procedureRef) => {
    const selectedUsesByPool = payableUsesWithProcedure(
      execution,
      procedureRef,
      requiredUsesByPool,
    );
    return (
      selectedUsesByPool !== undefined &&
      occurrencesPayableAlongside(execution, remaining, selectedUsesByPool)
    );
  });
}

/** The pool uses with the procedure's added, when the pools hold them all. */
function payableUsesWithProcedure(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
  requiredUsesByPool: ReadonlyMap<BattleResourcePoolExecutionRef, number>,
): ReadonlyMap<BattleResourcePoolExecutionRef, number> | undefined {
  const dispatchBinding = statBlockProcedureBinding(execution, procedureRef);
  if (
    dispatchBinding === undefined ||
    !statBlockThrownWeaponIsReady(execution, procedureRef)
  ) {
    return undefined;
  }
  const selectedUsesByPool = new Map(requiredUsesByPool);
  for (const resourcePoolRef of dispatchBinding.resourcePoolRefs) {
    selectedUsesByPool.set(
      resourcePoolRef,
      (selectedUsesByPool.get(resourcePoolRef) ?? 0) + 1,
    );
  }
  return statBlockResourcePoolUsesAvailable(execution, selectedUsesByPool)
    ? selectedUsesByPool
    : undefined;
}

/**
 * Multiattack activation spends only the Multiattack binding's resource
 * declaration. Every granted dispatch remains pending and spends its own
 * procedure resources when that attack is actually resolved.
 */
export function spendStatBlockMultiattackActivationResources(
  execution: StatBlockExecutionState,
  binding: StatBlockProcedureBindingFor<StatBlockMultiattackProcedure>,
): StatBlockExecutionState {
  const spent = spendStatBlockResourcePoolUses(
    execution,
    binding.resourcePoolRefs,
  );
  return spent.multipleHeads === undefined
    ? spent
    : statBlockExecutionWithMultipleHeads(spent, {
        ...spent.multipleHeads,
        headsAtMultiattack: spent.multipleHeads.livingHeads,
      });
}

export function spendStatBlockProcedureResources(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): StatBlockExecutionState {
  const binding = statBlockProcedureBinding(execution, procedureRef);
  return binding === undefined
    ? execution
    : spendStatBlockResourcePoolUses(execution, binding.resourcePoolRefs);
}

function statBlockThrownWeaponPoolRef(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): BattleResourcePoolExecutionRef | undefined {
  const procedure = statBlockProcedureBinding(
    execution,
    procedureRef,
  )?.procedure;
  return procedure?.kind === "attack"
    ? procedure.thrownWeaponPoolRef
    : undefined;
}

/** Whether an attack that throws its weapon still has one, in melee or thrown. */
export function statBlockThrownWeaponIsReady(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): boolean {
  const poolRef = statBlockThrownWeaponPoolRef(execution, procedureRef);
  return (
    poolRef === undefined ||
    statBlockResourcePoolUsesAvailable(
      execution,
      resourcePoolUsesForRefs([poolRef]),
    )
  );
}

/** Uses up the weapon an accepted throw sends away, if the attack counts any. */
export function spendStatBlockThrownWeapon(
  execution: StatBlockExecutionState,
  procedureRef: BattleStatBlockProcedureExecutionRef,
): StatBlockExecutionState {
  const poolRef = statBlockThrownWeaponPoolRef(execution, procedureRef);
  return poolRef === undefined
    ? execution
    : spendStatBlockResourcePoolUses(execution, [poolRef]);
}

export function refreshStatBlockStartTurnExecution(
  execution: StatBlockExecutionState,
): StatBlockExecutionState {
  return admittedStatBlockExecutionState({
    ...execution,
    resourcePools: execution.resourcePools.map((pool) =>
      pool.kind === "legendaryActions"
        ? { ...pool, usesRemaining: pool.usesMax }
        : pool,
    ),
  });
}

export function unavailableStatBlockRechargePoolRefs(
  execution: StatBlockExecutionState,
): readonly BattleResourcePoolExecutionRef[] {
  return execution.resourcePools.flatMap((pool) =>
    pool.kind === "recharge" && !pool.available ? [pool.resourcePoolRef] : [],
  );
}

export function applyStatBlockRechargeRolls(
  execution: StatBlockExecutionState,
  rolls: readonly {
    readonly target: BattleResourcePoolExecutionRef;
    readonly roll: D6RollResult;
  }[],
): StatBlockExecutionState {
  const rollsByTarget = new Map(rolls.map((roll) => [roll.target, roll.roll]));
  return admittedStatBlockExecutionState({
    ...execution,
    resourcePools: execution.resourcePools.map((pool) => {
      if (pool.kind !== "recharge" || pool.available) return pool;
      const roll = rollsByTarget.get(pool.resourcePoolRef);
      return roll !== undefined && roll >= pool.minimumRoll
        ? { ...pool, available: true }
        : pool;
    }),
  });
}

function statBlockResourcePool(
  execution: StatBlockExecutionState,
  resourcePoolRef: BattleResourcePoolExecutionRef,
): StatBlockResourcePoolState | undefined {
  return execution.resourcePools.find(
    (pool) => pool.resourcePoolRef === resourcePoolRef,
  );
}

/** Whether a trait still lets the creature succeed on a saving throw it failed. */
export function statBlockFailedSavingThrowSuccessAvailable(
  execution: StatBlockExecutionState,
): boolean {
  return execution.resourcePools.some(
    (pool) =>
      pool.kind === "failedSavingThrowSuccess" &&
      resourcePoolAvailableUses(pool) > 0,
  );
}

/** Pays for one saving throw succeeded that way. */
export function spendStatBlockFailedSavingThrowSuccess(
  execution: StatBlockExecutionState,
): StatBlockExecutionState {
  return spendStatBlockResourcePoolUses(
    execution,
    execution.resourcePools.flatMap((pool) =>
      pool.kind === "failedSavingThrowSuccess" ? [pool.resourcePoolRef] : [],
    ),
  );
}

function resourcePoolAvailableUses(pool: StatBlockResourcePoolState): number {
  return "usesRemaining" in pool
    ? Number(pool.usesRemaining)
    : pool.available
      ? 1
      : 0;
}

function resourcePoolUsesForRefs(
  resourcePoolRefs: readonly BattleResourcePoolExecutionRef[],
): Map<BattleResourcePoolExecutionRef, number> {
  const requiredUsesByPool = new Map<BattleResourcePoolExecutionRef, number>();
  for (const resourcePoolRef of resourcePoolRefs) {
    requiredUsesByPool.set(
      resourcePoolRef,
      (requiredUsesByPool.get(resourcePoolRef) ?? 0) + 1,
    );
  }
  return requiredUsesByPool;
}

function statBlockResourcePoolUsesAvailable(
  execution: StatBlockExecutionState,
  requiredUsesByPool: ReadonlyMap<BattleResourcePoolExecutionRef, number>,
): boolean {
  return [...requiredUsesByPool].every(([resourcePoolRef, requiredUses]) => {
    const pool = statBlockResourcePool(execution, resourcePoolRef);
    return (
      pool !== undefined && resourcePoolAvailableUses(pool) >= requiredUses
    );
  });
}

function spendStatBlockResourcePoolUses(
  execution: StatBlockExecutionState,
  resourcePoolRefs: readonly BattleResourcePoolExecutionRef[],
): StatBlockExecutionState {
  const requiredUsesByPool = resourcePoolUsesForRefs(resourcePoolRefs);
  if (!statBlockResourcePoolUsesAvailable(execution, requiredUsesByPool)) {
    return execution;
  }
  return admittedStatBlockExecutionState({
    ...execution,
    resourcePools: execution.resourcePools.map((pool) => {
      const requiredUses = requiredUsesByPool.get(pool.resourcePoolRef);
      return requiredUses === undefined
        ? pool
        : spendResourcePool(pool, requiredUses);
    }),
  });
}

function spendResourcePool(
  pool: StatBlockResourcePoolState,
  requiredUses: number,
): StatBlockResourcePoolState {
  if ("usesRemaining" in pool) {
    return {
      ...pool,
      usesRemaining: resourceCount(Number(pool.usesRemaining) - requiredUses),
    };
  }
  return { ...pool, available: false };
}

export function statBlockMultiattackBindings(
  execution: StatBlockExecutionState,
): readonly StatBlockProcedureBindingFor<StatBlockMultiattackProcedure>[] {
  return execution.procedureBindings.filter(
    (
      binding,
    ): binding is StatBlockProcedureBindingFor<StatBlockMultiattackProcedure> =>
      binding.procedure.kind === "multiattack",
  );
}

export function statBlockBonusActionEffectBindings(
  execution: StatBlockExecutionState,
): readonly StatBlockProcedureBindingFor<StatBlockBonusActionEffectProcedure>[] {
  return execution.procedureBindings.filter(
    (
      binding,
    ): binding is StatBlockProcedureBindingFor<StatBlockBonusActionEffectProcedure> =>
      binding.procedure.kind === "bonusActionEffect",
  );
}

export function statBlockBonusActionOptionBindings(
  execution: StatBlockExecutionState,
): readonly StatBlockProcedureBindingFor<StatBlockBonusActionOptionProcedure>[] {
  return execution.procedureBindings.filter(
    (
      binding,
    ): binding is StatBlockProcedureBindingFor<StatBlockBonusActionOptionProcedure> =>
      binding.procedure.kind === "bonusActionOption",
  );
}
