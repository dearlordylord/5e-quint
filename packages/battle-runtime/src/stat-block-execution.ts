// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-LIMITED-GROUP-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spellcasting.limited-group
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_LIMITED_GROUP
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import type {
  BattleCreatureState,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleStatBlockProjectionFailure } from "./stat-block-projection-failure.ts";
import {
  projectAuthoredStatBlock,
  resolveAuthoredStatBlockChoices,
  type AuthoredStatBlockChoices,
  resolveAuthoredStatBlockLairPresence,
} from "./stat-block-authored-projection.ts";
import { statBlockSpellInvocationAdmissionPlan } from "./stat-block-spell-invocation-admission-plan.ts";
import { admitStatBlockSpellInvocations } from "./stat-block-spell-invocation-admission.ts";
import { statBlockSpellDispatchBindingsAreValid } from "./stat-block-spell-invocation-selection.ts";
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-MULTIATTACK-001 RAW-STAT-BLOCK-SPELLCASTING-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties stat-block.multiattack stat-block.spellcasting.procedure
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.MELEE_OR_RANGED_ATTACK BATTLE.STAT_BLOCK.MULTIATTACK BATTLE.STAT_BLOCK.SPELLCASTING_PROCEDURE
import { optionalProperty } from "./optional-property.ts";
import {
  NonNegativeInteger,
  ResourceCount,
  abilityScoreToMod,
  resourceCount,
  type DamageType,
  type PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { Brand, Match, Result } from "effect";
import type { StatBlockProcedureResourceOrdinal } from "@dnd/surface/surface/stat-block-types";
import { type SupportedStatBlockBonusActionStandardAction } from "./battle-reducer/battle-runtime-protocol.ts";
import type { BattleStatBlockCombatantSource } from "./stat-block-combatant-admission.ts";
import type { BattleDruidWildShapeKnownFormRuntime } from "./druid-wild-shape-known-form-runtime.ts";
import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import {
  type BattleEffectExecutionRef,
  type BattleStatBlockProcedureExecutionRef,
  type BattleId,
  BattleResourcePoolExecutionRef,
  BattleStatBlockExecutionScopeRef,
  battleStatBlockProcedureExecutionRef,
  battleResourcePoolExecutionRef,
  battleExecutionScopeOrdinal,
  battleStatBlockExecutionScopeRef,
  battleStatBlockExecutionScopeRefBelongsToBattle,
  battleStatBlockExecutionScopeRefBelongsToCombatant,
  type BattleExecutionScopeOrdinal,
  type CombatantId,
} from "./identity.ts";
import {
  admitStatBlockResourceGraph,
  admittedStatBlockExecutionState,
  parseStatBlockCreatureUses,
  type BattleStatBlockClosedResourceGraph,
  type BattleStatBlockExecutionSource,
  type BattleStatBlockRuntimeProcedure,
  type BattleStatBlockRuntimeThrownGear,
  type BattleStatBlockRuntimeResource,
  type StatBlockMultipleHeadsState,
  type BattleStatBlockRuntimeSpellcastingGroup,
  type StatBlockSpellcastingGroup,
  type StatBlockExecutionState,
  type StatBlockExecutionAdmission,
  type StatBlockExecutionSnapshot,
  type StatBlockProcedureBinding,
  type StatBlockProcedureBindingSnapshot,
  type StatBlockResourcePoolState,
} from "./stat-block-execution-state.ts";
import { statBlockProficiencyBonusForChallengeRating } from "@dnd/surface/surface/stat-block-proficiency-bonus";
export * from "./stat-block-execution-state.ts";

type BattleStatBlockClosedExecutionSource =
  | BattleStatBlockCombatantSource
  | BattleDruidWildShapeKnownFormRuntime;

type RestoredStatBlockExecutionSource<
  TStatBlock extends BattleStatBlockExecutionSource,
> = Omit<
  BattleStatBlockClosedResourceGraph<TStatBlock>,
  "legendaryActionUses" | "failedSavingThrowSuccessUses"
> &
  BattleStatBlockExecutionSource;

type RestoredStatBlockExecutionAdmission<
  TStatBlock extends BattleStatBlockExecutionSource,
> = StatBlockExecutionAdmission<RestoredStatBlockExecutionSource<TStatBlock>>;

type ValidatedStatBlockExecutionRestoration<
  TStatBlock extends BattleStatBlockExecutionSource,
> = {
  readonly statBlock: RestoredStatBlockExecutionSource<TStatBlock>;
  readonly snapshot: StatBlockExecutionSnapshot;
};

export type StatBlockExecutionRestoreIssue = {
  readonly tag: "invalidStatBlockExecutionSnapshot";
  readonly restorationIndex: NonNegativeInteger;
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  readonly reason:
    | "invalidResourceCount"
    | "invalidLegendaryActionUses"
    | "procedureBindingsMismatch"
    | "resourcePoolsMismatch"
    | "multipleHeadsMismatch";
};

type ExecutionReferenceAllocator = {
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  procedureOrdinal: NonNegativeInteger;
  resourcePoolOrdinal: NonNegativeInteger;
};

type ExecutionScopeAllocator = {
  readonly battleId: BattleId;
  readonly combatantId: CombatantId;
  scopeOrdinal: BattleExecutionScopeOrdinal;
};

type AllocatedStatBlockExecution = {
  readonly execution: StatBlockExecutionState;
  readonly procedureRefs: ReadonlyMap<
    | AdmittedAttackOccurrence
    | AdmittedUnarmedStrikeOccurrence
    | AdmittedMultiattackOccurrence
    | AdmittedBonusActionOccurrence
    | AdmittedSpellcastingOccurrence,
    BattleStatBlockProcedureExecutionRef
  >;
};

export type AdmittedAttackOccurrence = {
  readonly kind: "attack";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "attack" }
  >["procedureOrdinal"];
  readonly section: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "attack" }
  >["section"];
  readonly attack: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "attack" }
  >["attack"];
  readonly traitAttackRollModes?: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "attack" }
  >["traitAttackRollModes"];
  readonly thrownGear?: BattleStatBlockRuntimeThrownGear;
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
};

export type AdmittedUnarmedStrikeOccurrence = {
  readonly kind: "unarmedStrike";
  readonly attack: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "attack" }
  >["attack"];
};

export type AdmittedMultiattackOccurrence = {
  readonly kind: "multiattack";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "multiattack" }
  >["procedureOrdinal"];
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
  /** Each dispatch's `count` attacks may each use any of its `attacks`. */
  readonly dispatches: ReadonlyNonEmptyArray<{
    readonly attacks: ReadonlyNonEmptyArray<AdmittedAttackOccurrence>;
    readonly count: PositiveInteger;
  }>;
  readonly perLivingHead?: true;
};

type AdmittedMultiattackDispatch =
  AdmittedMultiattackOccurrence["dispatches"][number];

export type AdmittedBonusActionOccurrence = {
  readonly kind: "bonusActionOption";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "bonusActionOption" }
  >["procedureOrdinal"];
  readonly standardActions: ReadonlyNonEmptyArray<SupportedStatBlockBonusActionStandardAction>;
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
};

export type AdmittedSpellcastingOccurrence = {
  readonly kind: "spellcasting";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "spellcasting" }
  >["procedureOrdinal"];
  readonly section: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "spellcasting" }
  >["section"];
  readonly ability: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "spellcasting" }
  >["ability"];
  readonly spellSaveDc?: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "spellcasting" }
  >["spellSaveDc"];
  readonly spellAttackBonus?: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "spellcasting" }
  >["spellAttackBonus"];
  readonly components?: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "spellcasting" }
  >["components"];
  readonly groups: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "spellcasting" }
  >["groups"];
};

export type AdmittedStatBlockOccurrences = {
  readonly legendaryActionUses?: PositiveInteger;
  readonly failedSavingThrowSuccessUses?: PositiveInteger;
  readonly attacks: readonly AdmittedAttackOccurrence[];
  readonly unarmedStrike: AdmittedUnarmedStrikeOccurrence;
  readonly multiattacks: readonly AdmittedMultiattackOccurrence[];
  readonly bonusActions: readonly AdmittedBonusActionOccurrence[];
  readonly spellcastings: readonly AdmittedSpellcastingOccurrence[];
  readonly emanationAuras: BattleStatBlockCombatantSource["statBlock"]["emanationAuras"];
  readonly multipleHeads?: NonNullable<
    BattleStatBlockCombatantSource["statBlock"]["multipleHeads"]
  >;
  readonly resources: readonly BattleStatBlockRuntimeResource[];
};

type AdmittedStatBlock = {
  readonly occurrences: AdmittedStatBlockOccurrences;
};

export function statBlockExecutionAdmissionCohort<
  TStatBlock extends BattleStatBlockClosedExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  statBlocks: readonly [TStatBlock],
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
): {
  readonly admissions: readonly [StatBlockExecutionAdmission<TStatBlock>];
  readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
};

export function statBlockExecutionAdmissionCohort<
  TStatBlock extends BattleStatBlockClosedExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  statBlocks: readonly TStatBlock[],
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
): {
  readonly admissions: readonly StatBlockExecutionAdmission<TStatBlock>[];
  readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
};

export function statBlockExecutionAdmissionCohort<
  TStatBlock extends BattleStatBlockClosedExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  statBlocks: readonly TStatBlock[],
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
): {
  readonly admissions: readonly StatBlockExecutionAdmission<TStatBlock>[];
  readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
} {
  const scopeAllocator: ExecutionScopeAllocator = {
    battleId,
    combatantId,
    scopeOrdinal: startingScopeOrdinal,
  };

  const admissions = statBlocks.map((statBlock) => {
    const scopeRef = allocateExecutionScopeRef(scopeAllocator);
    const admitted = admitStatBlock(statBlock);
    const allocated = allocateStatBlockExecution(
      executionReferenceAllocator(scopeRef),
      admitted.occurrences,
    );
    return Brand.nominal<StatBlockExecutionAdmission<TStatBlock>>()({
      statBlock,
      execution: allocated.execution,
    });
  });
  return { admissions, nextScopeOrdinal: scopeAllocator.scopeOrdinal };
}

function admitStatBlock(
  statBlock: Pick<
    BattleStatBlockClosedResourceGraph,
    | "challengeRating"
    | "statBlock"
    | "procedures"
    | "resources"
    | "legendaryActionUses"
    | "failedSavingThrowSuccessUses"
  >,
): AdmittedStatBlock {
  const attacks: AdmittedAttackOccurrence[] = [];
  for (const procedure of statBlock.procedures) {
    if (procedure.kind !== "attack") continue;
    const { section, procedureOrdinal, attack, resourceRefs } = procedure;
    if (
      section === "legendaryActions" &&
      statBlock.legendaryActionUses === undefined
    ) {
      continue;
    }
    const occurrence: AdmittedAttackOccurrence = {
      kind: "attack",
      procedureOrdinal,
      section,
      attack,
      resourceRefs,
      ...optionalProperty(
        "traitAttackRollModes",
        procedure.traitAttackRollModes,
      ),
      ...optionalProperty("thrownGear", procedure.thrownGear),
    };
    attacks.push(occurrence);
  }
  const actionAttacks = attacks.filter(({ section }) => section === "actions");
  const multiattacks: AdmittedMultiattackOccurrence[] = [];
  for (const multiattack of statBlock.procedures) {
    if (multiattack.kind !== "multiattack") continue;
    const dispatches = admittedMultiattackDispatches(
      multiattack,
      actionAttacks,
    );
    if (dispatches === null) continue;
    const occurrence: AdmittedMultiattackOccurrence = {
      kind: "multiattack",
      procedureOrdinal: multiattack.procedureOrdinal,
      resourceRefs: multiattack.resourceRefs,
      dispatches,
      ...optionalProperty("perLivingHead", multiattack.perLivingHead),
    };
    multiattacks.push(occurrence);
  }

  const bonusActions: AdmittedBonusActionOccurrence[] = [];
  for (const option of statBlock.procedures) {
    if (option.kind !== "bonusActionOption") continue;
    const occurrence: AdmittedBonusActionOccurrence = {
      kind: "bonusActionOption",
      procedureOrdinal: option.procedureOrdinal,
      standardActions: option.standardActions,
      resourceRefs: option.resourceRefs,
    };
    bonusActions.push(occurrence);
  }

  const spellcastings: AdmittedSpellcastingOccurrence[] = [];
  for (const procedure of statBlock.procedures) {
    if (procedure.kind !== "spellcasting") continue;
    spellcastings.push({
      kind: "spellcasting",
      procedureOrdinal: procedure.procedureOrdinal,
      section: procedure.section,
      ability: procedure.ability,
      ...(procedure.spellSaveDc === undefined
        ? {}
        : { spellSaveDc: procedure.spellSaveDc }),
      ...(procedure.spellAttackBonus === undefined
        ? {}
        : { spellAttackBonus: procedure.spellAttackBonus }),
      ...(procedure.components === undefined
        ? {}
        : { components: procedure.components }),
      groups: procedure.groups,
    });
  }

  return {
    occurrences: {
      ...(statBlock.legendaryActionUses === undefined ||
      !attacks.some((attack) => attack.section === "legendaryActions")
        ? {}
        : {
            legendaryActionUses: statBlock.legendaryActionUses,
          }),
      ...optionalProperty(
        "failedSavingThrowSuccessUses",
        statBlock.failedSavingThrowSuccessUses,
      ),
      attacks,
      unarmedStrike: admittedUnarmedStrike(statBlock),
      multiattacks,
      bonusActions,
      spellcastings,
      emanationAuras: statBlock.statBlock.emanationAuras,
      ...optionalProperty("multipleHeads", statBlock.statBlock.multipleHeads),
      resources: statBlock.resources,
    },
  };
}

function admittedUnarmedStrike(
  statBlock: Pick<
    BattleStatBlockExecutionSource,
    "challengeRating" | "statBlock"
  >,
): AdmittedUnarmedStrikeOccurrence {
  const strengthModifier = abilityScoreToMod(
    statBlock.statBlock.abilityScores.str,
  );
  const damage = Math.max(0, 1 + strengthModifier);
  const attack: AdmittedUnarmedStrikeOccurrence["attack"] = {
    attackAbility: "str",
    attackType: "melee",
    attackBonus: {
      kind: "literal",
      value:
        strengthModifier +
        statBlockProficiencyBonusForChallengeRating(statBlock.challengeRating),
    },
    reachFeet: 5,
    onHit: [
      {
        kind: "damage",
        amount: {
          kind: "fixed",
          expr: { dice: 0, dieSize: 4, flat: damage },
          static: damage,
        },
        damageType: "bludgeoning",
      },
    ],
  };
  return {
    kind: "unarmedStrike",
    attack,
  };
}

function admittedMultiattackDispatches(
  multiattack: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "multiattack" }
  >,
  actionAttacks: readonly AdmittedAttackOccurrence[],
): AdmittedMultiattackOccurrence["dispatches"] | null {
  const [firstDispatch, ...remainingDispatches] = multiattack.dispatches;
  const firstAdmittedDispatch = admittedMultiattackDispatch(
    firstDispatch,
    actionAttacks,
  );
  if (firstAdmittedDispatch === null) return null;
  const admittedDispatches: [
    AdmittedMultiattackDispatch,
    ...AdmittedMultiattackDispatch[],
  ] = [firstAdmittedDispatch];
  for (const dispatch of remainingDispatches) {
    const admittedDispatch = admittedMultiattackDispatch(
      dispatch,
      actionAttacks,
    );
    if (admittedDispatch === null) return null;
    admittedDispatches.push(admittedDispatch);
  }
  return admittedDispatches;
}

function admittedMultiattackDispatch(
  dispatch: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "multiattack" }
  >["dispatches"][number],
  actionAttacks: readonly AdmittedAttackOccurrence[],
): AdmittedMultiattackDispatch | null {
  const attacks = dispatch.procedureOrdinals.flatMap((procedureOrdinal) => {
    const candidate = actionAttacks.find(
      (attack) => attack.procedureOrdinal === procedureOrdinal,
    );
    return candidate === undefined ? [] : [candidate];
  });
  const [firstAttack, ...remainingAttacks] = attacks;
  if (
    firstAttack === undefined ||
    attacks.length !== dispatch.procedureOrdinals.length
  ) {
    return null;
  }
  return { attacks: [firstAttack, ...remainingAttacks], count: dispatch.count };
}

function allocateStatBlockExecution(
  allocator: ExecutionReferenceAllocator,
  admitted: AdmittedStatBlockOccurrences,
): AllocatedStatBlockExecution {
  const procedureBindings: StatBlockProcedureBinding[] = [];
  const resourcePools: StatBlockResourcePoolState[] = [];
  const procedureRefs = new Map<
    | AdmittedAttackOccurrence
    | AdmittedUnarmedStrikeOccurrence
    | AdmittedMultiattackOccurrence
    | AdmittedBonusActionOccurrence
    | AdmittedSpellcastingOccurrence,
    BattleStatBlockProcedureExecutionRef
  >();
  const legendaryPool = fullPoolWithoutDeclaration(
    allocator,
    "legendaryActions",
    admitted.legendaryActionUses,
  );
  if (legendaryPool !== undefined) resourcePools.push(legendaryPool);

  const attackProcedureRefs = new Map<
    AdmittedAttackOccurrence,
    BattleStatBlockProcedureExecutionRef
  >();
  const sharedResourcePools = new Map<
    StatBlockProcedureResourceOrdinal,
    StatBlockResourcePoolState
  >();
  const thrownWeaponPoolRefs = new Map<
    BattleStatBlockRuntimeThrownGear["gearOrdinal"],
    BattleResourcePoolExecutionRef
  >();
  for (const occurrence of admitted.attacks) {
    const resourcePoolRefs = allocateProcedureResourcePools(
      allocator,
      admitted.resources,
      occurrence.resourceRefs,
      sharedResourcePools,
      resourcePools,
    );
    const thrownWeaponPoolRef = allocateThrownWeaponPool(
      allocator,
      occurrence.thrownGear,
      thrownWeaponPoolRefs,
      resourcePools,
    );
    const procedureRef = allocateProcedureRef(allocator);
    procedureRefs.set(occurrence, procedureRef);
    attackProcedureRefs.set(occurrence, procedureRef);
    procedureBindings.push({
      procedureRef,
      procedure: {
        kind: "attack",
        procedureOrdinal: occurrence.procedureOrdinal,
        section: occurrence.section,
        attack: occurrence.attack,
        ...optionalProperty(
          "traitAttackRollModes",
          occurrence.traitAttackRollModes,
        ),
        ...optionalProperty("thrownWeaponPoolRef", thrownWeaponPoolRef),
      },
      resourcePoolRefs: [
        ...resourcePoolRefs,
        ...(occurrence.section !== "legendaryActions" ||
        legendaryPool === undefined
          ? []
          : [legendaryPool.resourcePoolRef]),
      ],
    });
  }

  const unarmedStrikeProcedureRef = allocateProcedureRef(allocator);
  procedureRefs.set(admitted.unarmedStrike, unarmedStrikeProcedureRef);
  procedureBindings.push({
    procedureRef: unarmedStrikeProcedureRef,
    procedure: {
      kind: "unarmedStrike",
      section: "actions",
      attack: admitted.unarmedStrike.attack,
    },
    resourcePoolRefs: [],
  });

  for (const multiattack of admitted.multiattacks) {
    const dispatchOccurrences = flatMapNonEmpty(
      multiattack.dispatches,
      (dispatch) =>
        repeatedNonEmpty(
          mapReadonlyNonEmptyArray(dispatch.attacks, (attack) =>
            requireAllocatedAttackRef(attackProcedureRefs, attack),
          ),
          dispatch.count,
        ),
    );
    const procedureRef = allocateProcedureRef(allocator);
    procedureRefs.set(multiattack, procedureRef);
    const resourcePoolRefs = allocateProcedureResourcePools(
      allocator,
      admitted.resources,
      multiattack.resourceRefs,
      sharedResourcePools,
      resourcePools,
    );
    procedureBindings.push({
      procedureRef,
      procedure: {
        kind: "multiattack",
        section: "actions",
        procedureOrdinal: multiattack.procedureOrdinal,
        dispatchOccurrences,
        ...optionalProperty("perLivingHead", multiattack.perLivingHead),
      },
      resourcePoolRefs,
    });
  }

  for (const option of admitted.bonusActions) {
    const resourcePoolRefs = allocateProcedureResourcePools(
      allocator,
      admitted.resources,
      option.resourceRefs,
      sharedResourcePools,
      resourcePools,
    );
    const procedureRef = allocateProcedureRef(allocator);
    procedureRefs.set(option, procedureRef);
    procedureBindings.push({
      procedureRef,
      procedure: {
        kind: "bonusActionOption",
        section: "bonusActions",
        procedureOrdinal: option.procedureOrdinal,
        standardActions: option.standardActions,
      },
      resourcePoolRefs,
    });
  }

  for (const spellcasting of admitted.spellcastings) {
    const groups = mapReadonlyNonEmptyArray(spellcasting.groups, (group) =>
      runtimeSpellcastingGroupBinding(
        allocator,
        admitted.resources,
        group,
        sharedResourcePools,
        resourcePools,
      ),
    );
    const procedureRef = allocateProcedureRef(allocator);
    procedureRefs.set(spellcasting, procedureRef);
    procedureBindings.push({
      procedureRef,
      procedure: {
        kind: "spellcasting",
        section: spellcasting.section,
        procedureOrdinal: spellcasting.procedureOrdinal,
        ability: spellcasting.ability,
        ...(spellcasting.spellSaveDc === undefined
          ? {}
          : { spellSaveDc: spellcasting.spellSaveDc }),
        ...(spellcasting.spellAttackBonus === undefined
          ? {}
          : { spellAttackBonus: spellcasting.spellAttackBonus }),
        ...(spellcasting.components === undefined
          ? {}
          : { components: spellcasting.components }),
        groups,
      },
      // Group resource pools are selected by a child spell invocation. They
      // must not all be spent merely by admitting the generic procedure.
      resourcePoolRefs: [],
    });
  }

  // Auras come last, so every other procedure keeps its reference.
  procedureBindings.push(
    ...admitted.emanationAuras.map(
      (aura): StatBlockProcedureBinding => ({
        procedureRef: allocateProcedureRef(allocator),
        procedure: { kind: "emanationAura", aura },
        resourcePoolRefs: [],
      }),
    ),
  );

  // Allocated last, so the trait does not move any procedure's pool reference.
  const failedSavingThrowSuccessPool = fullPoolWithoutDeclaration(
    allocator,
    "failedSavingThrowSuccess",
    admitted.failedSavingThrowSuccessUses,
  );
  if (failedSavingThrowSuccessPool !== undefined) {
    resourcePools.push(failedSavingThrowSuccessPool);
  }

  return {
    execution: admittedStatBlockExecutionState({
      scopeRef: allocator.scopeRef,
      procedureBindings,
      resourcePools,
      ...optionalProperty(
        "multipleHeads",
        startingHeads(admitted.multipleHeads),
      ),
    }),
    procedureRefs,
  };
}

/** A creature's heads as the battle begins, all of them living. */
function startingHeads(
  trait: AdmittedStatBlockOccurrences["multipleHeads"],
): StatBlockMultipleHeadsState | undefined {
  if (trait === undefined) return undefined;
  return {
    livingHeads: NonNegativeInteger(Number(trait.heads)),
    headsDiedSinceLastTurn: NonNegativeInteger(0),
    damageTakenThisTurn: NonNegativeInteger(0),
    growthPrevented: false,
    opportunityAttackReactionsSpent: NonNegativeInteger(0),
    headsAtMultiattack: NonNegativeInteger(0),
  };
}

/** A full pool for uses the Stat Block does not list among its resources. */
function fullPoolWithoutDeclaration<
  TKind extends "legendaryActions" | "failedSavingThrowSuccess",
>(
  allocator: ExecutionReferenceAllocator,
  kind: TKind,
  uses: PositiveInteger | undefined,
) {
  return uses === undefined
    ? undefined
    : {
        resourcePoolRef: allocateResourcePoolRef(allocator),
        kind,
        usesMax: resourceCount(uses),
        usesRemaining: resourceCount(uses),
      };
}

function runtimeSpellcastingGroupBinding(
  allocator: ExecutionReferenceAllocator,
  resources: readonly BattleStatBlockRuntimeResource[],
  group: BattleStatBlockRuntimeSpellcastingGroup,
  sharedResourcePools: Map<
    StatBlockProcedureResourceOrdinal,
    StatBlockResourcePoolState
  >,
  resourcePools: StatBlockResourcePoolState[],
): StatBlockSpellcastingGroup {
  return Match.value(group).pipe(
    Match.when({ kind: "at_will" }, (group) => ({
      kind: "at_will" as const,
      groupOrdinal: group.groupOrdinal,
      resourcePoolRefs: [] as const,
      invocations: mapReadonlyNonEmptyArray(
        group.invocations,
        (invocation) => ({
          ...invocation,
          dispatch: {
            kind: "unsupported" as const,
            reason: "missingChildProcedureOwner" as const,
          },
        }),
      ),
    })),
    Match.when({ kind: "limited" }, (group) =>
      Match.value(group.resourceOwnership).pipe(
        Match.when("shared", () => {
          const [resourcePoolRef] = allocateProcedureResourcePools(
            allocator,
            resources,
            group.resourceRefs,
            sharedResourcePools,
            resourcePools,
          );
          return {
            kind: "limited" as const,
            groupOrdinal: group.groupOrdinal,
            resourceOwnership: "shared" as const,
            resourcePoolRef,
            invocations: mapReadonlyNonEmptyArray(
              group.invocations,
              (invocation) => ({
                ...invocation,
                dispatch: {
                  kind: "unsupported" as const,
                  reason: "missingChildProcedureOwner" as const,
                },
              }),
            ),
          };
        }),
        Match.when("each", () => ({
          kind: "limited" as const,
          groupOrdinal: group.groupOrdinal,
          resourceOwnership: "each" as const,
          invocations: mapReadonlyNonEmptyArray(
            group.invocations,
            (invocation) => {
              const [resourcePoolRef] = allocateProcedureResourcePools(
                allocator,
                resources,
                group.resourceRefs,
                sharedResourcePools,
                resourcePools,
              );
              return {
                ...invocation,
                resourcePoolRef,
                dispatch: {
                  kind: "unsupported" as const,
                  reason: "missingChildProcedureOwner" as const,
                },
              };
            },
          ),
        })),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

export type StatBlockPresentationAllocation = {
  readonly occurrences: AdmittedStatBlockOccurrences;
  readonly procedureRefs: AllocatedStatBlockExecution["procedureRefs"];
};

export function statBlockPresentationAllocation<
  TStatBlock extends BattleStatBlockClosedExecutionSource,
>(
  admission: Pick<
    StatBlockExecutionAdmission<TStatBlock>,
    "statBlock" | "execution"
  >,
): StatBlockPresentationAllocation {
  const admitted = admitStatBlock(admission.statBlock);
  const allocated = allocateStatBlockExecution(
    executionReferenceAllocator(admission.execution.scopeRef),
    admitted.occurrences,
  );
  if (
    !procedureBindingSnapshotsEqual(
      statBlockProcedureBindingSnapshots(allocated.execution),
      authoredStatBlockProcedureBindingSnapshots(admission.execution),
    )
  ) {
    throw new Error(
      "Stat Block admission projection requires the paired execution graph.",
    );
  }
  return {
    occurrences: admitted.occurrences,
    procedureRefs: allocated.procedureRefs,
  };
}

function statBlockProcedureBindingSnapshots(
  execution: StatBlockExecutionState,
): readonly StatBlockProcedureBindingSnapshot[] {
  return execution.procedureBindings;
}

export type StatBlockExecutionRestoration<
  TStatBlock extends BattleStatBlockExecutionSource =
    BattleStatBlockExecutionSource,
> = {
  readonly statBlock: TStatBlock;
  readonly snapshot: StatBlockExecutionSnapshot;
};

function effectOccurrenceSourceRefCountsForRestorationCohort<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  restorations: readonly StatBlockExecutionRestoration<TStatBlock>[],
): ReadonlyMap<BattleEffectExecutionRef, number> {
  const counts = new Map<BattleEffectExecutionRef, number>();
  for (const restoration of restorations) {
    for (const binding of restoration.snapshot.procedureBindings) {
      if (binding.procedure.kind !== "effectOccurrenceSource") continue;
      counts.set(
        binding.procedure.effectRef,
        (counts.get(binding.procedure.effectRef) ?? 0) + 1,
      );
    }
  }
  return counts;
}

export function restoreStatBlockExecutionAdmissions<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  restorations: readonly [StatBlockExecutionRestoration<TStatBlock>],
): Result.Result<
  readonly [RestoredStatBlockExecutionAdmission<TStatBlock>],
  ReadonlyNonEmptyArray<StatBlockExecutionRestoreIssue>
>;

export function restoreStatBlockExecutionAdmissions<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  restorations: readonly StatBlockExecutionRestoration<TStatBlock>[],
): Result.Result<
  readonly RestoredStatBlockExecutionAdmission<TStatBlock>[],
  ReadonlyNonEmptyArray<StatBlockExecutionRestoreIssue>
>;

export function restoreStatBlockExecutionAdmissions<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  restorations: readonly StatBlockExecutionRestoration<TStatBlock>[],
): Result.Result<
  readonly RestoredStatBlockExecutionAdmission<TStatBlock>[],
  ReadonlyNonEmptyArray<StatBlockExecutionRestoreIssue>
> {
  const effectOccurrenceSourceRefCounts =
    effectOccurrenceSourceRefCountsForRestorationCohort(restorations);
  const restored: RestoredStatBlockExecutionAdmission<TStatBlock>[] = [];
  const issues: StatBlockExecutionRestoreIssue[] = [];
  const restoredScopeRefs = new Set<BattleStatBlockExecutionScopeRef>();
  for (const [restorationIndex, restoration] of restorations.entries()) {
    const result = restoreStatBlockExecutionAdmissionAtIndex(
      battleId,
      combatantId,
      restorationIndex,
      restoration,
      restoredScopeRefs,
      effectOccurrenceSourceRefCounts,
    );
    if (Result.isFailure(result)) issues.push(result.failure);
    else restored.push(result.success);
  }
  const firstIssue = issues[0];
  if (firstIssue !== undefined) {
    return Result.fail([firstIssue, ...issues.slice(1)]);
  }
  return Result.succeed(restored);
}

function validateStatBlockExecutionRestoration<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  restorationIndex: number,
  restoration: StatBlockExecutionRestoration<TStatBlock>,
  restoredScopeRefs: Set<BattleStatBlockExecutionScopeRef>,
): Result.Result<
  ValidatedStatBlockExecutionRestoration<TStatBlock>,
  StatBlockExecutionRestoreIssue
> {
  const { snapshot } = restoration;
  const uses = parseStatBlockCreatureUses(restoration.statBlock);
  if (Result.isFailure(uses)) {
    return Result.fail(
      statBlockExecutionRestoreIssue(
        restorationIndex,
        snapshot.scopeRef,
        uses.failure === "legendaryActionUses"
          ? "invalidLegendaryActionUses"
          : "invalidResourceCount",
      ),
    );
  }
  if (snapshot.resourcePools.some(resourcePoolStateIsOutOfBounds)) {
    return Result.fail(
      statBlockExecutionRestoreIssue(
        restorationIndex,
        snapshot.scopeRef,
        "invalidResourceCount",
      ),
    );
  }
  if (
    restoredScopeRefs.has(snapshot.scopeRef) ||
    !battleStatBlockExecutionScopeRefBelongsToBattle(
      snapshot.scopeRef,
      battleId,
    ) ||
    !battleStatBlockExecutionScopeRefBelongsToCombatant(
      snapshot.scopeRef,
      combatantId,
    )
  ) {
    return Result.fail(
      statBlockExecutionRestoreIssue(
        restorationIndex,
        snapshot.scopeRef,
        "procedureBindingsMismatch",
      ),
    );
  }
  restoredScopeRefs.add(snapshot.scopeRef);
  const source = admitStatBlockResourceGraph(restoration.statBlock);
  if (Result.isFailure(source)) {
    return Result.fail(
      statBlockExecutionRestoreIssue(
        restorationIndex,
        snapshot.scopeRef,
        "procedureBindingsMismatch",
      ),
    );
  }
  const {
    legendaryActionUses: _sourceLegendaryActionUses,
    failedSavingThrowSuccessUses: _sourceFailedSavingThrowSuccessUses,
    ...sourceWithoutUses
  } = source.success;
  return Result.succeed({
    snapshot,
    statBlock: {
      ...sourceWithoutUses,
      ...optionalProperty(
        "legendaryActionUses",
        uses.success.legendaryActionUses,
      ),
      ...optionalProperty(
        "failedSavingThrowSuccessUses",
        uses.success.failedSavingThrowSuccessUses,
      ),
    },
  });
}

function restoreStatBlockExecutionAdmissionAtIndex<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  restorationIndex: number,
  restoration: StatBlockExecutionRestoration<TStatBlock>,
  restoredScopeRefs: Set<BattleStatBlockExecutionScopeRef>,
  effectOccurrenceSourceRefCounts: ReadonlyMap<
    BattleEffectExecutionRef,
    number
  >,
  expectedSpellExecution?: StatBlockExecutionState,
): Result.Result<
  RestoredStatBlockExecutionAdmission<TStatBlock>,
  StatBlockExecutionRestoreIssue
> {
  const validated = validateStatBlockExecutionRestoration(
    battleId,
    combatantId,
    restorationIndex,
    restoration,
    restoredScopeRefs,
  );
  if (Result.isFailure(validated)) return Result.fail(validated.failure);
  const { snapshot, statBlock } = validated.success;
  const admitted = admitStatBlock(statBlock);
  const allocated = allocateStatBlockExecution(
    executionReferenceAllocator(snapshot.scopeRef),
    admitted.occurrences,
  );
  const expected = Brand.nominal<
    RestoredStatBlockExecutionAdmission<TStatBlock>
  >()({
    statBlock,
    execution: allocated.execution,
  });
  const authoredBindings = snapshot.procedureBindings.filter(
    (binding) => binding.procedure.kind !== "effectOccurrenceSource",
  );
  const effectOccurrenceSourceBindings = snapshot.procedureBindings.filter(
    (binding) => binding.procedure.kind === "effectOccurrenceSource",
  );
  if (
    !authoredBindings.every((binding) => {
      const procedure = binding.procedure;
      if (procedure.kind !== "spellcasting") return true;
      const expectedAbilityModifier = abilityScoreToMod(
        statBlock.statBlock.abilityScores[procedure.ability],
      );
      return procedure.groups.every((group) =>
        group.invocations.every(
          (invocation) =>
            invocation.dispatch.kind !== "executable" ||
            invocation.dispatch.executions.every(
              (execution) =>
                execution.spellRuleFacts.castingSource.abilityModifier ===
                expectedAbilityModifier,
            ),
        ),
      );
    }) ||
    !procedureBindingSnapshotsEqual(
      authoredBindings,
      statBlockProcedureBindingSnapshots(
        expectedSpellExecution ?? expected.execution,
      ),
    ) ||
    !effectOccurrenceSourceBindingsAreCanonical(
      snapshot.scopeRef,
      expected.execution.procedureBindings.length,
      effectOccurrenceSourceBindings,
      effectOccurrenceSourceRefCounts,
    )
  ) {
    return Result.fail(
      statBlockExecutionRestoreIssue(
        restorationIndex,
        snapshot.scopeRef,
        "procedureBindingsMismatch",
      ),
    );
  }
  const restoredResourcePools = restoredResourcePoolsInExecutionOrder(
    snapshot.resourcePools,
    expected.execution.resourcePools,
  );
  if (restoredResourcePools === null) {
    return Result.fail(
      statBlockExecutionRestoreIssue(
        restorationIndex,
        snapshot.scopeRef,
        "resourcePoolsMismatch",
      ),
    );
  }
  if (
    (snapshot.multipleHeads === undefined) !==
    (expected.execution.multipleHeads === undefined)
  ) {
    return Result.fail(
      statBlockExecutionRestoreIssue(
        restorationIndex,
        snapshot.scopeRef,
        "multipleHeadsMismatch",
      ),
    );
  }
  return Result.succeed(
    Brand.nominal<RestoredStatBlockExecutionAdmission<TStatBlock>>()({
      statBlock,
      execution: admittedStatBlockExecutionState({
        scopeRef: snapshot.scopeRef,
        procedureBindings: [
          ...authoredBindings,
          ...effectOccurrenceSourceBindings,
        ],
        resourcePools: restoredResourcePools,
        ...optionalProperty("multipleHeads", snapshot.multipleHeads),
      }),
    }),
  );
}

function statBlockExecutionRestoreIssue(
  restorationIndex: number,
  scopeRef: BattleStatBlockExecutionScopeRef,
  reason: StatBlockExecutionRestoreIssue["reason"],
): StatBlockExecutionRestoreIssue {
  return {
    tag: "invalidStatBlockExecutionSnapshot",
    restorationIndex: NonNegativeInteger(restorationIndex),
    scopeRef,
    reason,
  };
}

export function restoreStatBlockExecutionAdmission<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  statBlock: TStatBlock,
  snapshot: StatBlockExecutionSnapshot,
): Result.Result<
  RestoredStatBlockExecutionAdmission<TStatBlock>,
  StatBlockExecutionRestoreIssue
> {
  const restoration: readonly [StatBlockExecutionRestoration<TStatBlock>] = [
    { statBlock, snapshot },
  ];
  const restored = restoreStatBlockExecutionAdmissions(
    battleId,
    combatantId,
    restoration,
  );
  if (Result.isFailure(restored)) return Result.fail(restored.failure[0]);
  return Result.succeed(restored.success[0]);
}

/**
 * The GM's choices that the creature started with: the battle keeps them only
 * as the creature's own Size and Resistances.
 */
function startedStatBlockChoices(
  authored: StatBlockRecord["statBlock"],
  creature: Pick<BattleCreatureState, "size"> & {
    readonly resistances: readonly DamageType[];
  },
): AuthoredStatBlockChoices {
  return {
    size: typeof authored.size === "string" ? undefined : creature.size,
    chosenDamageType:
      authored.resistances?.kind === "choose_one_from"
        ? creature.resistances[0]
        : undefined,
  };
}

/** Re-admit catalog-backed spell facts before trusting a persisted execution. */
export function restoreAuthoredStatBlockExecutionAdmission(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly statBlock: StatBlockRecord;
  /**
   * What the table said when the creature joined the battle, which the caller
   * keeps with the battle's input: the snapshot holds only the uses it settled.
   */
  readonly inLair?: boolean;
  readonly unitCatalog: UnitCatalog;
  readonly snapshot: StatBlockExecutionSnapshot;
}): Result.Result<
  RestoredStatBlockExecutionAdmission<BattleStatBlockExecutionSource>,
  | StatBlockExecutionRestoreIssue
  | BattleStatBlockProjectionFailure
  | "missingStatBlockActor"
  | "admissionPlanMismatch"
> {
  const actor = input.state.combatants.get(input.actorId);
  if (actor?.origin.kind !== "statBlock")
    return Result.fail("missingStatBlockActor");
  const resolvedStatBlock = resolveAuthoredStatBlockChoices(
    input.statBlock,
    startedStatBlockChoices(input.statBlock.statBlock, {
      size: actor.size,
      resistances: actor.origin.mechanics.resistances,
    }),
  );
  if (Result.isFailure(resolvedStatBlock))
    return Result.fail(resolvedStatBlock.failure);
  const statBlock = resolveAuthoredStatBlockLairPresence(
    resolvedStatBlock.success,
    input.inLair,
  );
  const projected = projectAuthoredStatBlock(statBlock);
  if (Result.isFailure(projected)) return Result.fail(projected.failure);
  const source = admitStatBlockResourceGraph(projected.success.runtime);
  if (Result.isFailure(source))
    return Result.fail(
      statBlockExecutionRestoreIssue(
        0,
        input.snapshot.scopeRef,
        "procedureBindingsMismatch",
      ),
    );
  const admitted = admitStatBlock(source.success);
  const allocated = allocateStatBlockExecution(
    executionReferenceAllocator(input.snapshot.scopeRef),
    admitted.occurrences,
  );
  const expected = admitStatBlockSpellInvocations(
    { ...actor, origin: { ...actor.origin, execution: allocated.execution } },
    input.state,
    statBlockSpellInvocationAdmissionPlan(statBlock, input.unitCatalog),
  );
  if (Result.isFailure(expected)) return Result.fail(expected.failure);
  const restoration = { statBlock: source.success, snapshot: input.snapshot };
  return restoreStatBlockExecutionAdmissionAtIndex(
    input.state.battleId,
    input.actorId,
    0,
    restoration,
    new Set(),
    effectOccurrenceSourceRefCountsForRestorationCohort([restoration]),
    expected.success.creature.origin.execution,
  );
}

function resourcePoolStateIsOutOfBounds(
  pool: StatBlockResourcePoolState,
): boolean {
  return (
    "usesMax" in pool &&
    (Number(pool.usesMax) < 1 ||
      Number(pool.usesRemaining) < 0 ||
      Number(pool.usesRemaining) > Number(pool.usesMax))
  );
}

function procedureBindingSnapshotsEqual(
  actual: readonly StatBlockProcedureBindingSnapshot[],
  expected: readonly StatBlockProcedureBindingSnapshot[],
): boolean {
  const expectedByRef = new Map(
    expected.map((binding) => [binding.procedureRef, binding]),
  );
  return (
    statBlockSpellDispatchBindingsAreValid(actual) &&
    actual.length === expected.length &&
    new Set(actual.map((binding) => binding.procedureRef)).size ===
      actual.length &&
    actual.every((binding) => {
      const expectedBinding = expectedByRef.get(binding.procedureRef);
      if (
        expectedBinding === undefined ||
        binding.procedureRef !== expectedBinding.procedureRef ||
        binding.procedure.kind !== expectedBinding.procedure.kind ||
        !sameMembers(binding.resourcePoolRefs, expectedBinding.resourcePoolRefs)
      ) {
        return false;
      }
      return persistedValuesEqual(binding.procedure, expectedBinding.procedure);
    })
  );
}

function authoredStatBlockProcedureBindingSnapshots(
  execution: StatBlockExecutionState,
): readonly StatBlockProcedureBindingSnapshot[] {
  return execution.procedureBindings.filter(
    (binding) => binding.procedure.kind !== "effectOccurrenceSource",
  );
}

function effectOccurrenceSourceBindingsAreCanonical(
  scopeRef: BattleStatBlockExecutionScopeRef,
  firstOrdinal: number,
  bindings: readonly StatBlockProcedureBindingSnapshot[],
  effectOccurrenceSourceRefCounts: ReadonlyMap<
    BattleEffectExecutionRef,
    number
  >,
): boolean {
  return bindings.every(
    (binding, index) =>
      binding.procedure.kind === "effectOccurrenceSource" &&
      effectOccurrenceSourceRefCounts.get(binding.procedure.effectRef) === 1 &&
      binding.resourcePoolRefs.length === 0 &&
      binding.procedureRef ===
        battleStatBlockProcedureExecutionRef(
          scopeRef,
          NonNegativeInteger(firstOrdinal + index),
        ),
  );
}

function requireAllocatedAttackRef(
  refs: ReadonlyMap<
    AdmittedAttackOccurrence,
    BattleStatBlockProcedureExecutionRef
  >,
  attack: AdmittedAttackOccurrence,
): BattleStatBlockProcedureExecutionRef {
  const procedureRef = refs.get(attack);
  if (procedureRef === undefined) {
    throw new Error("Every admitted multiattack dispatch must be allocated.");
  }
  return procedureRef;
}

function restoredResourcePoolsInExecutionOrder(
  snapshotPools: readonly StatBlockResourcePoolState[],
  executionPools: readonly StatBlockResourcePoolState[],
): readonly StatBlockResourcePoolState[] | null {
  if (
    snapshotPools.length !== executionPools.length ||
    new Set(snapshotPools.map((pool) => pool.resourcePoolRef)).size !==
      snapshotPools.length
  ) {
    return null;
  }
  const snapshotPoolByRef = new Map(
    snapshotPools.map((pool) => [pool.resourcePoolRef, pool]),
  );
  const restored: StatBlockResourcePoolState[] = [];
  for (const executionPool of executionPools) {
    const snapshotPool = snapshotPoolByRef.get(executionPool.resourcePoolRef);
    if (
      snapshotPool === undefined ||
      !resourcePoolStructuresMatch(snapshotPool, executionPool)
    ) {
      return null;
    }
    restored.push(snapshotPool);
  }
  return restored;
}

function persistedValuesEqual(actual: unknown, expected: unknown): boolean {
  if (Object.is(actual, expected)) return true;
  if (Array.isArray(actual) || Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      Array.isArray(expected) &&
      actual.length === expected.length &&
      actual.every((value, index) =>
        persistedValuesEqual(value, expected[index]),
      )
    );
  }
  if (
    actual === null ||
    expected === null ||
    typeof actual !== "object" ||
    typeof expected !== "object"
  ) {
    return false;
  }
  // Cast evidence: both values passed the non-null object guards above and are
  // used only for own string-key traversal.
  const actualRecord = actual as Readonly<Record<string, unknown>>;
  const expectedRecord = expected as Readonly<Record<string, unknown>>;
  const actualKeys = Object.keys(actualRecord);
  const expectedKeys = Object.keys(expectedRecord);
  return (
    actualKeys.length === expectedKeys.length &&
    actualKeys.every(
      (key) =>
        Object.hasOwn(expectedRecord, key) &&
        persistedValuesEqual(actualRecord[key], expectedRecord[key]),
    )
  );
}

function flatMapNonEmpty<T, U>(
  values: ReadonlyNonEmptyArray<T>,
  project: (value: T) => ReadonlyNonEmptyArray<U>,
): ReadonlyNonEmptyArray<U> {
  const [first, ...rest] = values;
  return [...project(first), ...rest.flatMap(project)];
}

function repeatedNonEmpty<T>(
  value: T,
  count: PositiveInteger,
): ReadonlyNonEmptyArray<T> {
  return [value, ...Array.from({ length: count - 1 }, () => value)];
}

function resourcePoolStructuresMatch(
  actual: StatBlockResourcePoolState,
  expected: StatBlockResourcePoolState,
): boolean {
  if (actual.resourcePoolRef !== expected.resourcePoolRef) return false;
  return Match.value(actual).pipe(
    Match.discriminatorsExhaustive("kind")({
      daily: (pool) =>
        expected.kind === "daily" &&
        pool.ownership === expected.ownership &&
        pool.usesMax === expected.usesMax,
      recharge: (pool) =>
        expected.kind === "recharge" &&
        pool.ownership === expected.ownership &&
        pool.minimumRoll === expected.minimumRoll,
      recharge_after_rest: (pool) =>
        expected.kind === "recharge_after_rest" &&
        pool.ownership === expected.ownership,
      legendaryActions: (pool) =>
        expected.kind === "legendaryActions" &&
        pool.usesMax === expected.usesMax,
      failedSavingThrowSuccess: (pool) =>
        expected.kind === "failedSavingThrowSuccess" &&
        pool.usesMax === expected.usesMax,
      thrownWeapon: (pool) =>
        expected.kind === "thrownWeapon" && pool.usesMax === expected.usesMax,
    }),
  );
}

/** Attacks that throw from the same Gear entry share its weapons. */
function allocateThrownWeaponPool(
  allocator: ExecutionReferenceAllocator,
  thrownGear: BattleStatBlockRuntimeThrownGear | undefined,
  poolRefsByGearOrdinal: Map<
    BattleStatBlockRuntimeThrownGear["gearOrdinal"],
    BattleResourcePoolExecutionRef
  >,
  resourcePools: StatBlockResourcePoolState[],
): BattleResourcePoolExecutionRef | undefined {
  if (thrownGear === undefined) return undefined;
  const existing = poolRefsByGearOrdinal.get(thrownGear.gearOrdinal);
  if (existing !== undefined) return existing;
  const resourcePoolRef = allocateResourcePoolRef(allocator);
  resourcePools.push({
    resourcePoolRef,
    kind: "thrownWeapon",
    usesMax: resourceCount(thrownGear.quantity),
    usesRemaining: resourceCount(thrownGear.quantity),
  });
  poolRefsByGearOrdinal.set(thrownGear.gearOrdinal, resourcePoolRef);
  return resourcePoolRef;
}

function sameMembers<T>(actual: readonly T[], expected: readonly T[]): boolean {
  return (
    actual.length === expected.length &&
    new Set(actual).size === actual.length &&
    new Set(expected).size === expected.length &&
    actual.every((value) => expected.includes(value))
  );
}

function allocateProcedureResourcePools(
  allocator: ExecutionReferenceAllocator,
  resources: readonly BattleStatBlockRuntimeResource[],
  resourceRefs: ReadonlyNonEmptyArray<StatBlockProcedureResourceOrdinal>,
  sharedResourcePools: Map<
    StatBlockProcedureResourceOrdinal,
    StatBlockResourcePoolState
  >,
  resourcePools: StatBlockResourcePoolState[],
): ReadonlyNonEmptyArray<BattleResourcePoolExecutionRef>;
function allocateProcedureResourcePools(
  allocator: ExecutionReferenceAllocator,
  resources: readonly BattleStatBlockRuntimeResource[],
  resourceRefs: readonly StatBlockProcedureResourceOrdinal[],
  sharedResourcePools: Map<
    StatBlockProcedureResourceOrdinal,
    StatBlockResourcePoolState
  >,
  resourcePools: StatBlockResourcePoolState[],
): readonly BattleResourcePoolExecutionRef[];
function allocateProcedureResourcePools(
  allocator: ExecutionReferenceAllocator,
  resources: readonly BattleStatBlockRuntimeResource[],
  resourceRefs: readonly StatBlockProcedureResourceOrdinal[],
  sharedResourcePools: Map<
    StatBlockProcedureResourceOrdinal,
    StatBlockResourcePoolState
  >,
  resourcePools: StatBlockResourcePoolState[],
): readonly BattleResourcePoolExecutionRef[] {
  const refs: BattleResourcePoolExecutionRef[] = [];
  for (const resourceOrdinal of new Set(resourceRefs)) {
    const declaration = resources.find(
      (resource) => resource.ordinal === resourceOrdinal,
    );
    if (declaration === undefined) {
      throw new Error(
        `Stat Block execution admission invariant violated: resource reference ${String(resourceOrdinal)} has no declaration.`,
      );
    }
    if (declaration.ownership === "shared") {
      const existing = sharedResourcePools.get(resourceOrdinal);
      if (existing !== undefined) {
        refs.push(existing.resourcePoolRef);
        continue;
      }
    }
    const pool = resourcePoolFromDeclaration(allocator, declaration);
    resourcePools.push(pool);
    if (declaration.ownership === "shared") {
      sharedResourcePools.set(resourceOrdinal, pool);
    }
    refs.push(pool.resourcePoolRef);
  }
  return refs;
}

function resourcePoolFromDeclaration(
  allocator: ExecutionReferenceAllocator,
  declaration: BattleStatBlockRuntimeResource,
): StatBlockResourcePoolState {
  const resourcePoolRef = allocateResourcePoolRef(allocator);
  if (declaration.limit.kind === "daily") {
    const uses = ResourceCount.make(declaration.limit.uses);
    return {
      resourcePoolRef,
      kind: "daily",
      ownership: declaration.ownership,
      usesMax: uses,
      usesRemaining: uses,
    };
  }
  if (declaration.limit.kind === "recharge") {
    return {
      resourcePoolRef,
      kind: "recharge",
      ownership: declaration.ownership,
      minimumRoll: declaration.limit.minimumRoll,
      available: true,
    };
  }
  return {
    resourcePoolRef,
    kind: "recharge_after_rest",
    ownership: declaration.ownership,
    available: true,
  };
}

function allocateProcedureRef(
  allocator: ExecutionReferenceAllocator,
): BattleStatBlockProcedureExecutionRef {
  const ordinal = allocator.procedureOrdinal;
  allocator.procedureOrdinal = NonNegativeInteger(ordinal + 1);
  return battleStatBlockProcedureExecutionRef(allocator.scopeRef, ordinal);
}

function allocateResourcePoolRef(
  allocator: ExecutionReferenceAllocator,
): BattleResourcePoolExecutionRef {
  const ordinal = allocator.resourcePoolOrdinal;
  allocator.resourcePoolOrdinal = NonNegativeInteger(ordinal + 1);
  return battleResourcePoolExecutionRef(allocator.scopeRef, ordinal);
}

function allocateExecutionScopeRef(
  allocator: ExecutionScopeAllocator,
): BattleStatBlockExecutionScopeRef {
  const ordinal = allocator.scopeOrdinal;
  allocator.scopeOrdinal = battleExecutionScopeOrdinal(ordinal + 1);
  return battleStatBlockExecutionScopeRef(
    allocator.battleId,
    allocator.combatantId,
    ordinal,
  );
}

function executionReferenceAllocator(
  scopeRef: BattleStatBlockExecutionScopeRef,
): ExecutionReferenceAllocator {
  return {
    scopeRef,
    procedureOrdinal: NonNegativeInteger(0),
    resourcePoolOrdinal: NonNegativeInteger(0),
  };
}
