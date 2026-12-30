// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ENCLOSING_BARRIER
//
// SRD 5.2.1, spells.md, "Resilient Sphere": "A shimmering sphere encloses a
// Large or smaller creature or object within range. An unwilling creature must
// succeed on a Dexterity saving throw or be enclosed for the duration."
//
// This profile owns the cast. `enclosing-barrier.ts` owns which creatures the
// barrier keeps apart, `enclosing-barrier-acts.ts` the acts it stops, and
// `enclosing-barrier-roll.ts` the enclosed creature's action
// (ASSUMPTIONS A175).
import { movementFeet, PositiveInteger } from "@dnd/shared/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { Size, SpellMechanics } from "@dnd/surface/surface/types";
import { Schema } from "effect";

import { ConcentrationBattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import type {
  BattleResolutionResult,
  BattleState,
  EnclosingBarrierSpellInvocation,
} from "../../battle-state-execution.ts";
import { CombatantId } from "../../identity.ts";
import { BattleSpellEffectLevel } from "../../procedure-execution/spell-effect-level.ts";
import { replaceAllocatedTargetSpellActiveEffects } from "../active-effect-replacement.ts";
import { ATTACK_TARGET_HOLE_ID } from "../battle-runtime-protocol.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
  SizeSchema,
} from "../codec-building-blocks.ts";
import { battleWithoutEnclosingBarrier } from "../enclosing-barrier-end.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { invalidResult, resolutionFromStateResult } from "../result-helpers.ts";
import { selectSingleSpellTarget } from "../single-spell-target.ts";
import {
  completeSpellActiveEffectCast,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidatesForTargetHole } from "../spell-cast-candidate.ts";
import { stateWithoutTiesCut } from "../spells-active-effects.ts";
import { spellSavingThrowOutcomeHoleId } from "../spells-damage-fills.ts";
import { sameStringSet } from "../spells-execution-facts.ts";
import { spellTargetHole } from "../spells-targeting.ts";
import { openReactionThenResolveWillingTargetSave } from "../willing-target-save-gate.ts";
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
  isSpellCanonicalDurationValue,
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellDurationTicksFromCanonicalValue,
  spellMechanicsObjectHasOnlyKeys,
  spellProcedureNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "enclosingBarrier";
type Invocation = EnclosingBarrierSpellInvocation;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGate = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "save_gate" }
>;

const PHASE = PositiveInteger(1);
const EFFECT_PATH = spellActivationEffectPath(PHASE, PositiveInteger(1));
const PHASE_FIELDS = [
  "kind",
  "ability",
  "dc",
  "saveAppliesIf",
  "attachment",
  "onSuccess",
  "onFail",
] as const satisfies readonly (keyof SaveGate)[];

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported enclosing barrier mechanics fact: ${failedFact}.`,
  };
}

/** The phase whose failed save puts the barrier around the target, if any. */
function enclosingPhase(mechanics: ActivationMechanics): SaveGate | undefined {
  return mechanics.phases.find(
    (phase): phase is SaveGate =>
      phase.kind === "save_gate" && phase.onFail.kind === "enclose_target",
  );
}

function headerIssues(mechanics: ActivationMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(mechanics.phases.length === 1
      ? []
      : [issue("phaseCount", spellActivationPhasePath(PHASE))]),
    ...spellDurationChildCoordinates(mechanics.duration).map((child) =>
      issue("durationModifier", spellDurationChildPath(child)),
    ),
  ];
}

function phaseIssues(phase: SaveGate): readonly Issue[] {
  const phasePath = spellActivationPhasePath(PHASE);
  return [
    ...(spellMechanicsObjectHasOnlyKeys(phase, PHASE_FIELDS)
      ? []
      : [issue("phase", phasePath)]),
    ...(phase.saveAppliesIf === "unwilling_creature_target"
      ? []
      : [issue("saveAppliesIf", phasePath)]),
    ...(phase.onSuccess.kind === "none"
      ? []
      : [issue("successOutcome", phasePath)]),
    ...(phase.ability === "dex" ? [] : [issue("saveAbility", phasePath)]),
    ...(phase.dc.kind === "caster_spell_save_dc"
      ? []
      : [issue("saveDc", phasePath)]),
  ];
}

/** The largest target the barrier can enclose, a creature or an object. */
function maxTargetSize(attachment: SaveGate["attachment"]): Size | undefined {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "targetKinds",
    "objectFilter",
    "maxCreatureSize",
  ]);
  if (result.tag !== "admitted") return undefined;
  const { selection } = result.attachment.value;
  return selection.mode === "one" &&
    selection.targetKinds !== undefined &&
    sameStringSet(selection.targetKinds, ["creature", "object"]) &&
    "maxCreatureSize" in selection &&
    selection.maxCreatureSize === selection.objectFilter.maxSize
    ? selection.maxCreatureSize
    : undefined;
}

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (mechanics.family !== "activation") return { tag: "notRepresented" };
  const phase = enclosingPhase(mechanics);
  if (phase === undefined) return { tag: "notRepresented" };

  const facts = mechanicsFacts(source, mechanics, phase);
  const unsupported = spellProcedureNonEmpty([
    ...headerIssues(mechanics),
    ...phaseIssues(phase),
    ...(facts.tag === "missing" ? facts.issues : []),
  ]);
  if (unsupported !== undefined || facts.tag === "missing")
    return {
      tag: "unsupported",
      issues: unsupported ?? [issue("phase", spellActivationPhasePath(PHASE))],
    };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts: facts.facts,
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
          spellActivationPhasePath(PHASE),
          EFFECT_PATH,
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        // The table owns the objects that the spell can enclose instead.
        unowned: [spellActivationAttachmentPath(PHASE)],
      },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).flatMap(
          (slot): readonly Invocation[] =>
            Number(slot.spellLevel) < facts.facts.level
              ? []
              : [
                  {
                    ...slot.facts,
                    procedure: PROCEDURE,
                    actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                    ability: "dex",
                    dc: { kind: "caster_spell_save_dc" },
                    targeting: {
                      kind: "targetList",
                      minTargets: 1,
                      maxTargets: 1,
                    },
                    maxTargetSize: facts.facts.maxTargetSize,
                    rangeFeet: facts.facts.rangeFeet,
                    activeEffect: {
                      kind: PROCEDURE,
                      sourceCombatantId: ctx.actor.combatantId,
                      sourceSpellLevel: BattleSpellEffectLevel.make(
                        Number(slot.spellLevel),
                      ),
                      expiresAt: {
                        kind: "concentration",
                        combatantId: ctx.actor.combatantId,
                        durationTicks: facts.facts.durationTicks,
                      },
                    },
                  },
                ],
        ),
    },
  };
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] &
  Pick<Invocation, "maxTargetSize" | "rangeFeet"> & {
    readonly durationTicks: ReturnType<
      typeof spellDurationTicksFromCanonicalValue
    >;
  };

/** What the cast needs from the record, or every part that it lacks. */
function mechanicsFacts(
  source: SpellMechanicsAdmissionSource,
  { duration, range }: ActivationMechanics,
  { attachment }: SaveGate,
):
  | { readonly tag: "found"; readonly facts: Facts }
  | { readonly tag: "missing"; readonly issues: readonly Issue[] } {
  const largest = maxTargetSize(attachment);
  const durationTicks = concentrationTicks(duration);
  const rangeFeet = pointRangeFeet(range);
  return largest === undefined ||
    durationTicks === undefined ||
    rangeFeet === undefined
    ? {
        tag: "missing",
        issues: [
          ...(largest === undefined
            ? [issue("attachment", spellActivationAttachmentPath(PHASE))]
            : []),
          ...(durationTicks === undefined
            ? [issue("duration", spellDurationValuePath())]
            : []),
          ...(rangeFeet === undefined
            ? [issue("range", spellMechanicsHeaderPath("range"))]
            : []),
        ],
      }
    : {
        tag: "found",
        facts: {
          ...source.spellDefinitionRuleFacts,
          durationTicks,
          maxTargetSize: largest,
          rangeFeet,
        },
      };
}

function concentrationTicks(
  duration: ActivationMechanics["duration"],
): Facts["durationTicks"] | undefined {
  return duration.kind === "concentration" &&
    isSpellCanonicalDurationValue(duration.upTo)
    ? spellDurationTicksFromCanonicalValue(duration.upTo)
    : undefined;
}

function pointRangeFeet(
  range: ActivationMechanics["range"],
): Facts["rangeFeet"] | undefined {
  return range.kind === "point" && typeof range.feet === "number"
    ? movementFeet(range.feet)
    : undefined;
}

function resolve(
  input: SpellProcedureProfileResolveInput<Invocation>,
): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      ATTACK_TARGET_HOLE_ID,
      spellSavingThrowOutcomeHoleId(invocation),
    ])
  )
    return invalidResult(
      state,
      "invalidFill",
      "An enclosing barrier spell uses one target and, if it is unwilling, its Saving Throw.",
    );
  const selection = selectSingleSpellTarget({
    state,
    subject,
    actorId,
    invocation,
    targetId: fillSet.targetId,
    targetSpatialFacts: fillSet.targetSpatialFacts,
    invalidTargetMessage:
      "An enclosing barrier spell's target must be a creature within range, no larger than the barrier can enclose.",
  });
  if (selection.tag !== "selected") return selection;

  const { targetId } = selection;
  const saveResolution = openReactionThenResolveWillingTargetSave({
    resolution: input,
    targetId,
    targetSpatialFacts: fillSet.targetSpatialFacts,
    savingThrowOutcomes: fillSet.savingThrowOutcomes,
    willingTargetSaveMessage:
      "A creature that is willing to be enclosed makes no Saving Throw.",
  });
  if (saveResolution.tag !== "saveGate") return saveResolution;
  const { saveGate } = saveResolution;
  if (saveGate.tag === "resolutionRequired") return saveGate.resolution;
  if (saveGate.tag === "unaffected")
    return resolutionFromStateResult(
      spendConfiguredSpellCastResources({
        resolution: input,
        state,
        startConcentration: false,
      }),
    );
  return completeSpellActiveEffectCast({
    resolution: input,
    applyEffect: (resourced) => enclosed(resourced, input, targetId),
  });
}

/** The battle with the barrier around the target, and what it cuts ended. */
function enclosed(
  state: BattleState,
  {
    actorId,
    invocation: { activeEffect, sourceProcedureRef },
  }: Pick<
    SpellProcedureProfileResolveInput<Invocation>,
    "actorId" | "invocation"
  >,
  targetId: CombatantId,
): BattleState {
  return stateWithoutTiesCut(
    replaceAllocatedTargetSpellActiveEffects(
      battleWithoutEnclosingBarrier(state, targetId),
      targetId,
      () => false,
      [{ ...activeEffect, sourceProcedureRef, sourceCombatantId: actorId }],
    ),
  );
}

export const enclosingBarrierProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>,
  Issue
> = {
  procedure: PROCEDURE,
  executionSchema: spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal(PROCEDURE),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      ability: Schema.Literal("dex"),
      dc: DcSourceSchema,
      targeting: Schema.Struct({
        kind: Schema.Literal("targetList"),
        minTargets: Schema.Literal(1),
        maxTargets: Schema.Literal(1),
      }),
      maxTargetSize: SizeSchema,
      rangeFeet: MovementFeet,
      activeEffect: Schema.Struct({
        ...BattleEffectOccurrenceTemplateSchemaFields,
        kind: Schema.Literal(PROCEDURE),
        sourceCombatantId: CombatantId,
        sourceSpellLevel: BattleSpellEffectLevel,
        expiresAt: ConcentrationBattleActiveEffectExpirationSchema,
      }),
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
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
