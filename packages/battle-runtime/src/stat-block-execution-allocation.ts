import { Match } from "effect";
import {
  NonNegativeInteger,
  ResourceCount,
  resourceCount,
  type PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { StatBlockProcedureResourceOrdinal } from "@dnd/surface/surface/stat-block-types";

import type { SupportedStatBlockBonusActionStandardAction } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  battleExecutionScopeOrdinal,
  battleResourcePoolExecutionRef,
  battleStatBlockExecutionScopeRef,
  battleStatBlockProcedureExecutionRef,
  type BattleExecutionScopeOrdinal,
  type BattleId,
  type BattleResourcePoolExecutionRef,
  type BattleStatBlockExecutionScopeRef,
  type BattleStatBlockProcedureExecutionRef,
  type CombatantId,
} from "./identity.ts";
import { optionalProperty } from "./optional-property.ts";
import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import {
  admittedStatBlockExecutionState,
  type BattleStatBlockCombatantFacts,
  type BattleStatBlockRuntimeProcedure,
  type BattleStatBlockRuntimeResource,
  type BattleStatBlockRuntimeSpellcastingGroup,
  type BattleStatBlockRuntimeThrownGear,
  type StatBlockExecutionState,
  type StatBlockMultipleHeadsState,
  type StatBlockProcedureBinding,
  type StatBlockResourcePoolState,
  type StatBlockSpellcastingGroup,
} from "./stat-block-execution-state.ts";

type ExecutionReferenceAllocator = {
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  procedureOrdinal: NonNegativeInteger;
  resourcePoolOrdinal: NonNegativeInteger;
};

export type ExecutionScopeAllocator = {
  readonly battleId: BattleId;
  readonly combatantId: CombatantId;
  scopeOrdinal: BattleExecutionScopeOrdinal;
};

export type AllocatedStatBlockExecution = {
  readonly execution: StatBlockExecutionState;
  readonly procedureRefs: ReadonlyMap<
    | AdmittedAttackOccurrence
    | AdmittedUnarmedStrikeOccurrence
    | AdmittedMultiattackOccurrence
    | AdmittedBonusActionOccurrence
    | AdmittedBonusActionEffectOccurrence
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

export type AdmittedBonusActionOccurrence = {
  readonly kind: "bonusActionOption";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    { readonly kind: "bonusActionOption" }
  >["procedureOrdinal"];
  readonly standardActions: ReadonlyNonEmptyArray<SupportedStatBlockBonusActionStandardAction>;
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
};

export type AdmittedBonusActionEffectOccurrence = Extract<
  BattleStatBlockRuntimeProcedure,
  { readonly kind: "bonusActionEffect" }
>;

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
  readonly bonusActionEffects: readonly AdmittedBonusActionEffectOccurrence[];
  readonly spellcastings: readonly AdmittedSpellcastingOccurrence[];
  readonly emanationAuras: BattleStatBlockCombatantFacts["emanationAuras"];
  readonly multipleHeads?: NonNullable<
    BattleStatBlockCombatantFacts["multipleHeads"]
  >;
  readonly resources: readonly BattleStatBlockRuntimeResource[];
};

function bonusActionBinding(
  bonusAction:
    | AdmittedBonusActionOccurrence
    | AdmittedBonusActionEffectOccurrence,
  refs: Pick<StatBlockProcedureBinding, "procedureRef"> & {
    readonly resourcePoolRefs: readonly BattleResourcePoolExecutionRef[];
  },
): StatBlockProcedureBinding {
  const { procedureOrdinal } = bonusAction;
  const section = "bonusActions";
  return bonusAction.kind === "bonusActionEffect"
    ? {
        ...refs,
        procedure: {
          kind: bonusAction.kind,
          section,
          procedureOrdinal,
          effect: bonusAction.effect,
        },
      }
    : {
        ...refs,
        procedure: {
          kind: "bonusActionOption",
          section,
          procedureOrdinal,
          standardActions: bonusAction.standardActions,
        },
      };
}

export function allocateStatBlockExecution(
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
    | AdmittedBonusActionEffectOccurrence
    | AdmittedSpellcastingOccurrence,
    BattleStatBlockProcedureExecutionRef
  >();
  const legendaryPool = fullPoolWithoutDeclaration(
    allocator,
    "legendaryActions",
    admitted.legendaryActionUses,
  );
  if (legendaryPool !== undefined) resourcePools.push(legendaryPool);

  // A Multiattack only makes attacks of the actions section.
  const actionAttackRefs = new Map<
    AdmittedAttackOccurrence["procedureOrdinal"],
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
    if (occurrence.section === "actions") {
      actionAttackRefs.set(occurrence.procedureOrdinal, procedureRef);
    }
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
        ...legendaryPoolRefs(occurrence, legendaryPool),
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
            requireAllocatedAttackRef(actionAttackRefs, attack),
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

  for (const bonusAction of [
    ...admitted.bonusActions,
    ...admitted.bonusActionEffects,
  ]) {
    const resourcePoolRefs = allocateProcedureResourcePools(
      allocator,
      admitted.resources,
      bonusAction.resourceRefs,
      sharedResourcePools,
      resourcePools,
    );
    const procedureRef = allocateProcedureRef(allocator);
    procedureRefs.set(bonusAction, procedureRef);
    procedureBindings.push(
      bonusActionBinding(bonusAction, { procedureRef, resourcePoolRefs }),
    );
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
        ...optionalProperty("spellSaveDc", spellcasting.spellSaveDc),
        ...optionalProperty("spellAttackBonus", spellcasting.spellAttackBonus),
        ...optionalProperty("components", spellcasting.components),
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

/** A legendary action also spends one of the creature's uses of them. */
function legendaryPoolRefs(
  { section }: AdmittedAttackOccurrence,
  legendaryPool: StatBlockResourcePoolState | undefined,
): readonly BattleResourcePoolExecutionRef[] {
  return section !== "legendaryActions" || legendaryPool === undefined
    ? []
    : [legendaryPool.resourcePoolRef];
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

function requireAllocatedAttackRef(
  refs: ReadonlyMap<
    AdmittedAttackOccurrence["procedureOrdinal"],
    BattleStatBlockProcedureExecutionRef
  >,
  attack: AdmittedAttackOccurrence,
): BattleStatBlockProcedureExecutionRef {
  const procedureRef = refs.get(attack.procedureOrdinal);
  if (procedureRef === undefined) {
    throw new Error("Every admitted multiattack dispatch must be allocated.");
  }
  return procedureRef;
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

export function allocateExecutionScopeRef(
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

export function executionReferenceAllocator(
  scopeRef: BattleStatBlockExecutionScopeRef,
): ExecutionReferenceAllocator {
  return {
    scopeRef,
    procedureOrdinal: NonNegativeInteger(0),
    resourcePoolOrdinal: NonNegativeInteger(0),
  };
}
