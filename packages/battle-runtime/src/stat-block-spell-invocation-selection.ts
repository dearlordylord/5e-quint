// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-SELF-ONLY-AT-WILL-CONDITION-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_RESTRICTED_SELF_ONLY_AT_WILL_CONDITION
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.restricted-self-only-at-will-condition
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
import {
  isAtWillComponentFreeBonusSpellcasting,
  statBlockSpellInvocationActionCost,
} from "./stat-block-execution-state.ts";
import { Match, Option } from "effect";
import {
  isStatBlockSpellCastProcedureExecution,
  statBlockSpellChildSelector,
} from "./stat-block-spell-invocation-dispatch.ts";
import type { BattleExecutableSpellInvocation } from "./battle-state-execution.ts";
import { statBlockSpellInvocationProcedureRef } from "./identity.ts";
import type {
  BattleResourcePoolExecutionRef,
  StatBlockSpellInvocationRef,
} from "./identity.ts";
import type {
  StatBlockExecutionState,
  StatBlockSpellcastingInvocationOutcome,
  StatBlockSpellcastingProcedure,
} from "./stat-block-execution-state.ts";

export function hasOnlySelfTargetLimit(
  deltas: Extract<
    StatBlockSpellcastingInvocationOutcome,
    { kind: "restricted" }
  >["deltas"],
): boolean {
  return (
    deltas.length === 1 &&
    deltas[0].kind === "target_limit" &&
    deltas[0].target === "self"
  );
}

export type SelectedStatBlockSpellInvocationResource =
  | { readonly kind: "atWill" }
  | {
      readonly kind: "limited";
      readonly ownership: "each" | "shared";
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    };

export type SelectedStatBlockSpellInvocation = {
  readonly ref: StatBlockSpellInvocationRef;
  readonly procedure: StatBlockSpellcastingProcedure;
  readonly invocation: StatBlockSpellcastingInvocationOutcome;
  readonly resource: SelectedStatBlockSpellInvocationResource;
};

export type StatBlockSpellInvocationSelection =
  | {
      readonly kind: "selected";
      readonly value: SelectedStatBlockSpellInvocation;
    }
  | { readonly kind: "missingProcedure" }
  | { readonly kind: "procedureIsNotSpellcasting" }
  | { readonly kind: "missingGroup" }
  | { readonly kind: "missingInvocation" };

/** Resolve canonical coordinates against their owning procedure and group. */
export function selectStatBlockSpellInvocation(
  execution: StatBlockExecutionState,
  ref: StatBlockSpellInvocationRef,
): StatBlockSpellInvocationSelection {
  const binding = execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === ref.procedureRef,
  );
  if (binding === undefined) return { kind: "missingProcedure" };
  if (binding.procedure.kind !== "spellcasting") {
    return { kind: "procedureIsNotSpellcasting" };
  }
  const procedure = binding.procedure;
  const group = procedure.groups.find(
    (candidate) => candidate.groupOrdinal === ref.groupOrdinal,
  );
  if (group === undefined) return { kind: "missingGroup" };
  return Match.value(group).pipe(
    Match.when(
      { kind: "at_will" },
      (narrowed): StatBlockSpellInvocationSelection => {
        const invocation = narrowed.invocations.find(
          (candidate) => candidate.invocationOrdinal === ref.invocationOrdinal,
        );
        return invocation === undefined
          ? { kind: "missingInvocation" }
          : {
              kind: "selected",
              value: {
                ref,
                procedure,
                invocation,
                resource: { kind: "atWill" },
              },
            };
      },
    ),
    Match.when(
      { kind: "limited", resourceOwnership: "each" },
      (narrowed): StatBlockSpellInvocationSelection => {
        const invocation = narrowed.invocations.find(
          (candidate) => candidate.invocationOrdinal === ref.invocationOrdinal,
        );
        return invocation === undefined
          ? { kind: "missingInvocation" }
          : {
              kind: "selected",
              value: {
                ref,
                procedure,
                invocation,
                resource: {
                  kind: "limited",
                  ownership: "each",
                  resourcePoolRef: invocation.resourcePoolRef,
                },
              },
            };
      },
    ),
    Match.when(
      { kind: "limited", resourceOwnership: "shared" },
      (narrowed): StatBlockSpellInvocationSelection => {
        const invocation = narrowed.invocations.find(
          (candidate) => candidate.invocationOrdinal === ref.invocationOrdinal,
        );
        return invocation === undefined
          ? { kind: "missingInvocation" }
          : {
              kind: "selected",
              value: {
                ref,
                procedure,
                invocation,
                resource: {
                  kind: "limited",
                  ownership: "shared",
                  resourcePoolRef: narrowed.resourcePoolRef,
                },
              },
            };
      },
    ),
    Match.exhaustive,
  );
}

export function statBlockSpellProcedureInvocations(
  execution: StatBlockExecutionState,
): readonly BattleExecutableSpellInvocation[] {
  return execution.procedureBindings.flatMap((binding) => {
    if (binding.procedure.kind !== "spellcasting") return [];
    return binding.procedure.groups.flatMap((group) =>
      group.invocations.flatMap((invocation) => {
        if (invocation.dispatch.kind !== "executable") return [];
        const ref = {
          procedureRef: binding.procedureRef,
          groupOrdinal: group.groupOrdinal,
          invocationOrdinal: invocation.invocationOrdinal,
        };
        return invocation.dispatch.executions.map((facts) => ({
          ...facts,
          sourceProcedureRef: statBlockSpellInvocationProcedureRef(
            ref,
            statBlockSpellChildSelector(facts),
          ),
        }));
      }),
    );
  });
}

export function statBlockSpellProcedure(
  execution: StatBlockExecutionState,
  procedureRef: import("./identity.ts").BattleProcedureExecutionRef,
): BattleExecutableSpellInvocation | undefined {
  return statBlockSpellProcedureInvocations(execution).find(
    (invocation) => invocation.sourceProcedureRef === procedureRef,
  );
}

function executionCastingHeaderMatches(
  execution: import("./stat-block-spell-invocation-dispatch.ts").StatBlockSpellCastProcedureExecution,
  procedure: StatBlockSpellcastingProcedure,
): boolean {
  const source = execution.spellRuleFacts.castingSource;
  if (
    source.actionCost !==
      statBlockSpellInvocationActionCost(procedure, source.castingTime) ||
    Option.getOrUndefined(source.spellSaveDc) !== procedure.spellSaveDc ||
    Option.getOrUndefined(source.spellAttackBonus) !==
      procedure.spellAttackBonus
  )
    return false;
  return true;
}

function executionResourceMatchesGroup(
  execution: import("./stat-block-spell-invocation-dispatch.ts").StatBlockSpellCastProcedureExecution,
  group: StatBlockSpellcastingProcedure["groups"][number],
  invocation: StatBlockSpellcastingInvocationOutcome,
): boolean {
  if (group.kind === "at_will")
    return execution.resource.tag === "statBlockAtWill";
  const poolRef =
    group.resourceOwnership === "shared"
      ? group.resourcePoolRef
      : group.invocations.find(
          (candidate) =>
            candidate.invocationOrdinal === invocation.invocationOrdinal,
        )?.resourcePoolRef;
  return (
    execution.resource.tag === "statBlockLimited" &&
    execution.resource.resourcePoolRef === poolRef
  );
}

function executionHasNoSpellComponents(
  facts: import("./stat-block-spell-invocation-dispatch.ts").StatBlockSpellCastProcedureExecution["spellRuleFacts"],
): boolean {
  const { components } = facts;
  return (
    !components.verbal &&
    !components.somatic &&
    !components.hasMaterial &&
    !components.hasPricedOrConsumedMaterial
  );
}

function executionTargetingMatchesInvocation(
  execution: import("./stat-block-spell-invocation-dispatch.ts").StatBlockSpellCastProcedureExecution,
  procedure: StatBlockSpellcastingProcedure,
  group: StatBlockSpellcastingProcedure["groups"][number],
  invocation: StatBlockSpellcastingInvocationOutcome,
): boolean {
  const selfTargetOnly =
    execution.procedure === "directCondition" &&
    execution.targeting.kind === "self";
  if (invocation.kind === "unrestricted") return !selfTargetOnly;
  const { spellRuleFacts, resource } = execution;
  return (
    selfTargetOnly &&
    hasOnlySelfTargetLimit(invocation.deltas) &&
    isAtWillComponentFreeBonusSpellcasting(
      procedure,
      group.kind === "at_will" ? "atWill" : "limited",
      spellRuleFacts.castingSource.castingTime,
    ) &&
    resource.castLevel === spellRuleFacts.level &&
    executionHasNoSpellComponents(spellRuleFacts)
  );
}

/** Persisted child facts must retain their owning invocation and pool. */
export function statBlockSpellDispatchBindingsAreValid(
  bindings: readonly import("./stat-block-execution-state.ts").StatBlockProcedureBindingSnapshot[],
): boolean {
  return bindings.every((binding) => {
    if (binding.procedure.kind !== "spellcasting") return true;
    const procedure = binding.procedure;
    return procedure.groups.every((group) =>
      group.invocations.every((invocation) => {
        if (invocation.dispatch.kind === "unsupported") return true;
        const expected = {
          procedureRef: binding.procedureRef,
          groupOrdinal: group.groupOrdinal,
          invocationOrdinal: invocation.invocationOrdinal,
        };
        const sameRef = (ref: StatBlockSpellInvocationRef) =>
          ref.procedureRef === expected.procedureRef &&
          ref.groupOrdinal === expected.groupOrdinal &&
          ref.invocationOrdinal === expected.invocationOrdinal;
        const childRefs = new Set<
          import("./identity.ts").BattleProcedureExecutionRef
        >();
        return invocation.dispatch.executions.every((execution) => {
          if (
            !isStatBlockSpellCastProcedureExecution(execution) ||
            !sameRef(execution.access.invocationRef) ||
            !sameRef(execution.spellRuleFacts.castingSource.invocationRef)
          )
            return false;
          if (!executionCastingHeaderMatches(execution, procedure))
            return false;
          if (!executionResourceMatchesGroup(execution, group, invocation))
            return false;
          if (
            !executionTargetingMatchesInvocation(
              execution,
              procedure,
              group,
              invocation,
            )
          )
            return false;
          const childRef = statBlockSpellInvocationProcedureRef(
            expected,
            statBlockSpellChildSelector(execution),
          );
          if (childRefs.has(childRef)) return false;
          childRefs.add(childRef);
          return true;
        });
      }),
    );
  });
}
