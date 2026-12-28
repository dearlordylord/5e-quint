// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-turn-end-ethereal-phase
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.TURN_END_ETHEREAL_PHASE
//
// A timed spell on its caster that rolls a die at the end of each of the
// caster's turns, and on a high roll takes the caster to the Ethereal Plane
// until its next turn or the end of the spell. The roll itself is
// ../turn-end-ethereal-phase.ts.

import { PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { Schema } from "effect";

import { DurationBattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import type { TurnEndEtherealPhaseRoll } from "../../active-effect/types.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import { replaceTargetSpellActiveEffect } from "../active-effect-replacement.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  TurnEndEtherealPhaseRollSchema,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidate } from "../spell-cast-candidate.ts";
import { spellInvocationEffectiveSpellLevel } from "../spells-effective-level.ts";
import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
  spellProcedureExecutionSchema,
  SpellRuleExecutionFactsSchema,
  type AdmittedSpellFacts,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  isSpellCanonicalDurationValue,
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellDurationTicksFromCanonicalValue,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellPositiveIntegerFromSurface,
  spellProcedureNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellOngoingMechanics,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "turnEndEtherealPhase";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type Operation = SpellOngoingMechanics["operations"][number];
type RandomTable = Extract<
  Operation["effect"],
  { readonly kind: "random_table" }
>;

type TableRow = RandomTable["outcomes"][number];

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported turn-end Ethereal phase fact: ${failedFact}.`,
  };
}

function rowTakesCasterToEtherealPlane({ effects }: TableRow): boolean {
  return effects?.some(({ kind }) => kind === "ethereal_phase") === true;
}

function headerIssues(mechanics: SpellOngoingMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(mechanics.range.kind === "self"
      ? []
      : [issue("range", spellMechanicsHeaderPath("range"))]),
    ...(mechanics.attachment.kind === "self"
      ? []
      : [issue("attachment", spellOngoingAttachmentPath())]),
    ...(mechanics.initialPhase === undefined
      ? []
      : [issue("initialPhase", spellOngoingInitialPhasePath())]),
    ...(mechanics.authoredConditionalMechanics ?? []).map((_, index) =>
      issue(
        "authoredConditionalMechanics",
        spellOngoingAuthoredConditionalMechanicPath(PositiveInteger(index + 1)),
      ),
    ),
    ...spellDurationChildCoordinates(mechanics.duration).map((child) =>
      issue("durationModifier", spellDurationChildPath(child)),
    ),
  ];
}

/** Where the upper row starts, if the two rows take every number of the die. */
function upperRowStart(die: number, lower: TableRow, upper: TableRow) {
  return lower.min === 1 && upper.min === lower.max + 1 && upper.max === die
    ? spellPositiveIntegerFromSurface(upper.min)
    : undefined;
}

/**
 * The roll of a table with two rows: nothing happens on the low numbers of the
 * die, and the caster goes to the Ethereal Plane on the rest.
 */
function phaseRollFromTable({
  roll: { die, modifier },
  outcomes: [stays, vanishes, ...otherRows],
}: RandomTable): TurnEndEtherealPhaseRoll | undefined {
  if (vanishes === undefined || otherRows.length > 0 || modifier !== undefined)
    return undefined;
  const phasesOnAtLeast = upperRowStart(die, stays, vanishes);
  return phasesOnAtLeast !== undefined &&
    stays.effects === undefined &&
    vanishes.effects?.length === 1
    ? { expr: { dice: 1, dieSize: die }, phasesOnAtLeast }
    : undefined;
}

function operationPhaseRoll(
  operation: Operation,
): TurnEndEtherealPhaseRoll | undefined {
  return operation.trigger.kind === "on_caster_turn_end" &&
    operation.effect.kind === "random_table" &&
    spellOngoingOperationUnsupportedFacts(operation).length === 0
    ? phaseRollFromTable(operation.effect)
    : undefined;
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly phaseRoll: TurnEndEtherealPhaseRoll;
  readonly durationTicks: ReturnType<
    typeof spellDurationTicksFromCanonicalValue
  >;
};

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (
    mechanics.family !== "ongoing_effect" ||
    !mechanics.operations.some(
      ({ effect }) =>
        effect.kind === "random_table" &&
        effect.outcomes.some(rowTakesCasterToEtherealPlane),
    )
  ) {
    return { tag: "notRepresented" };
  }
  const { duration } = mechanics;
  const [first, ...others] = spellOngoingOperationOccurrences(mechanics);
  const phaseRoll =
    first === undefined ? undefined : operationPhaseRoll(first.operation);
  const unsupported = spellProcedureNonEmpty([
    ...headerIssues(mechanics),
    ...others.map(({ ordinal }) =>
      issue("operation", spellOngoingOperationPath(ordinal)),
    ),
  ]);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };
  if (phaseRoll === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("operation", spellOngoingOperationPath(PositiveInteger(1))),
      ],
    };
  }
  if (
    duration.kind !== "timed" ||
    !isSpellCanonicalDurationValue(duration.value)
  ) {
    return {
      tag: "unsupported",
      issues: [issue("duration", spellDurationValuePath())],
    };
  }
  const facts: Facts = {
    ...source.spellDefinitionRuleFacts,
    phaseRoll,
    durationTicks: spellDurationTicksFromCanonicalValue(duration.value),
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("family"),
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          spellDurationValuePath(),
          spellOngoingAttachmentPath(),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
          spellOngoingOperationPath(PositiveInteger(1)),
          spellOngoingOperationEffectPath(PositiveInteger(1)),
        ],
        unowned: [],
      },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).flatMap(
          (slot): readonly Invocation[] =>
            Number(slot.spellLevel) < facts.level
              ? []
              : [
                  {
                    ...slot.facts,
                    procedure: PROCEDURE,
                    actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                    spellCombiningKey: spell.spellCombiningKey,
                    phaseRoll,
                    expiresAt: {
                      kind: "duration",
                      durationTicks: facts.durationTicks,
                    },
                  },
                ],
        ),
    },
  };
}

function resolve(input: SpellProcedureProfileResolveInput<Invocation>) {
  const { actorId, invocation } = input;
  if (!fillsBelongToSpellCastHoles(input.input.fills)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "A spell that rolls at the end of its caster's turns asks nothing when it is cast.",
    );
  }
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [actorId],
    castingResource: { kind: "magicAction" },
    applyEffect: (state) =>
      stateWithTurnEndEtherealPhaseSpell(state, actorId, invocation),
  });
}

/**
 * The spell on its caster. Castings of one spell don't combine, so an earlier
 * casting ends ("Combining Spell Effects": the most recent applies).
 */
function stateWithTurnEndEtherealPhaseSpell(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
): BattleState {
  const { expiresAt, phaseRoll, sourceProcedureRef, spellCombiningKey } =
    invocation;
  return replaceTargetSpellActiveEffect(
    state,
    casterId,
    (effect) =>
      effect.kind === PROCEDURE &&
      effect.spellCombiningKey === spellCombiningKey,
    {
      kind: PROCEDURE,
      sourceProcedureRef,
      sourceCombatantId: casterId,
      phaseRoll,
      onEtherealPlane: false,
      sourceSpellLevel: spellInvocationEffectiveSpellLevel(invocation),
      spellCombiningKey,
      expiresAt,
    },
  );
}

export const turnEndEtherealPhaseProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>
> = {
  procedure: PROCEDURE,
  executionSchema: spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal(PROCEDURE),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      spellCombiningKey: SpellCombiningKeySchema,
      phaseRoll: TurnEndEtherealPhaseRollSchema,
      expiresAt: DurationBattleActiveEffectExpirationSchema,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct: (_state, actorId, invocation) => [
    actionSpellCastCandidate(actorId, invocation.sourceProcedureRef, []),
  ],
  resolve,
};
