// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.REVIVE_DEAD_CREATURE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-revive-dead-creature
//
// SRD 5.2.1, spells.md, "Revivify": "You touch a creature that has died within
// the last minute. That creature revives with 1 Hit Point." The general rules
// for returning to life are in rules-glossary.md, "Dead".

import { ElapsedTimeTicksSchema } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";

import type {
  BattleSpiritDecision,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { SpellRevival } from "../../procedure-execution/spell-execution-vocabulary.ts";
import { ATTACK_TARGET_HOLE_ID } from "../battle-runtime-protocol.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { revivedCreature } from "../damage-apply.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { invalidResult } from "../result-helpers.ts";
import { selectSingleSpellTarget } from "../single-spell-target.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidatesForTargetHole } from "../spell-cast-candidate.ts";
import { sameStringSet } from "../spells-execution-facts.ts";
import { spellTargetHole } from "../spells-targeting.ts";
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
  admitSpellTargetAttachment,
  spellConsumedMaterialEvidencePaths,
  spellDurationTicksFromCanonicalValue,
  spellProcedureNonEmpty,
  spellTouchRangeFeet,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "reviveDeadCreature";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type DirectPhase = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "direct" }
>;
type ReviveEffect = Extract<
  NonNullable<DirectPhase["effects"]>[number],
  { readonly kind: "revive_dead_creature" }
>;

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported dead creature revival fact: ${failedFact}.`,
  };
}

const FIRST = PositiveInteger(1);

const PositiveIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThan(0)),
  Schema.brand("PositiveInteger"),
);

/** The spell's revival effect, wherever its phases put it. */
function reviveEffect(
  mechanics: ActivationMechanics,
): ReviveEffect | undefined {
  return mechanics.phases
    .flatMap((phase) => (phase.kind === "direct" ? (phase.effects ?? []) : []))
    .find(
      (effect): effect is ReviveEffect =>
        effect.kind === "revive_dead_creature",
    );
}

function headerIssues(mechanics: ActivationMechanics): readonly Issue[] {
  return [
    ...(mechanics.range.kind === "touch"
      ? []
      : [issue("range", spellMechanicsHeaderPath("range"))]),
    ...(mechanics.duration.kind === "instantaneous"
      ? []
      : [issue("duration", spellMechanicsHeaderPath("duration"))]),
  ];
}

function targetsOneDeadCreature(
  attachment: DirectPhase["attachment"],
): boolean {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "targetKinds",
    "stateFilter",
  ]);
  if (result.tag !== "admitted") return false;
  const { selection } = result.attachment.value;
  return (
    selection.mode === "one" &&
    "stateFilter" in selection &&
    sameStringSet(selection.targetKinds ?? [], ["creature"]) &&
    sameStringSet(selection.stateFilter ?? [], ["dead"])
  );
}

/** One phase that does nothing but revive one dead creature. */
function phaseIssues(mechanics: ActivationMechanics): readonly Issue[] {
  const [phase, ...otherPhases] = mechanics.phases;
  if (phase?.kind !== "direct" || otherPhases.length > 0)
    return [issue("phases", spellActivationPhasePath(FIRST))];
  return [
    ...(targetsOneDeadCreature(phase.attachment)
      ? []
      : [issue("attachment", spellActivationAttachmentPath(FIRST))]),
    ...(phase.effects?.length === 1
      ? []
      : [issue("effects", spellActivationEffectPath(FIRST, FIRST))]),
  ];
}

/** The Surface codec has already checked that these amounts are positive. */
function spellRevival(effect: ReviveEffect): SpellRevival {
  const { deathWindow, hitPoints, returningOngoingEffects } = effect;
  return {
    deathWindowTicks: spellDurationTicksFromCanonicalValue({
      unit: deathWindow.unit,
      amount: PositiveInteger(deathWindow.amount),
    }),
    hitPoints: PositiveInteger(hitPoints),
    exhaustionReduction: PositiveInteger(
      returningOngoingEffects.exhaustion.amount,
    ),
  };
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly revival: SpellRevival;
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
  // A longer casting (Raise Dead's hour) is the Character Sheet's to settle.
  if (
    mechanics.family !== "activation" ||
    mechanics.castingTime.kind !== "action"
  )
    return { tag: "notRepresented" };
  const effect = reviveEffect(mechanics);
  if (effect === undefined) return { tag: "notRepresented" };

  const unsupported = spellProcedureNonEmpty([
    ...headerIssues(mechanics),
    ...phaseIssues(mechanics),
  ]);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };

  const facts = {
    ...source.spellDefinitionRuleFacts,
    revival: spellRevival(effect),
  };
  const consumed: readonly [
    SpellMechanicsBranchPath,
    ...SpellMechanicsBranchPath[],
  ] = [
    spellMechanicsHeaderPath("family"),
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellActivationPhasePath(FIRST),
    spellActivationAttachmentPath(FIRST),
    spellActivationEffectPath(FIRST, FIRST),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: { consumed, unowned: [] },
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
                    revival: facts.revival,
                    rangeFeet: spellTouchRangeFeet(),
                  },
                ],
        ),
    },
  };
}

/** What the target's spirit answers this caster, if the table said. */
function targetSpiritDecision(
  input: SpellProcedureProfileResolveInput<Invocation>,
): BattleSpiritDecision | undefined {
  for (const fact of input.fillSet.targetSpatialFacts) {
    if (
      fact.kind === "spellTargetSpiritDecision" &&
      fact.casterId === input.actorId &&
      fact.targetId === input.fillSet.targetId &&
      fact.sourceProcedureRef === input.invocation.sourceProcedureRef
    )
      return fact.decision;
  }
  return undefined;
}

function resolve(input: SpellProcedureProfileResolveInput<Invocation>) {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (!fillsBelongToSpellCastHoles(fills, [ATTACK_TARGET_HOLE_ID]))
    return invalidResult(
      state,
      "invalidFill",
      "Revival spells use one dead creature target fill.",
    );
  const selection = selectSingleSpellTarget({
    state,
    subject,
    actorId,
    invocation,
    targetId: fillSet.targetId,
    targetSpatialFacts: fillSet.targetSpatialFacts,
    invalidTargetMessage:
      "A revival spell's target must be a creature within reach that died recently enough.",
  });
  if (selection.tag !== "selected") return selection;
  const spiritDecision = targetSpiritDecision(input);
  if (spiritDecision === undefined)
    return invalidResult(
      state,
      "invalidFill",
      "A revival spell's target needs its spirit's decision to return or refuse.",
    );
  const reactionWindow = maybeOpenConfiguredSpellCastReactionWindow({
    resolution: input,
    targetIds: [selection.targetId],
  });
  if (reactionWindow !== null) return reactionWindow;

  // A spirit that refuses still leaves the spell cast.
  return spendConfiguredSpellCastResources({
    resolution: input,
    state:
      spiritDecision === "refuses"
        ? state
        : {
            ...state,
            combatants: new Map(state.combatants).set(
              selection.targetId,
              revivedCreature(selection.target, invocation.revival),
            ),
          },
  });
}

export const reviveDeadCreatureProfile: SpellProcedureDeclaration<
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
      revival: Schema.Struct({
        deathWindowTicks: ElapsedTimeTicksSchema,
        hitPoints: PositiveIntegerSchema,
        exhaustionReduction: PositiveIntegerSchema,
      }),
      rangeFeet: MovementFeet,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct: (state, actorId, invocation) =>
    actionSpellCastCandidatesForTargetHole(
      actorId,
      invocation.sourceProcedureRef,
      spellTargetHole(state, actorId, invocation),
    ),
  resolve,
};
