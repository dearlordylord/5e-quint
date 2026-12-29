// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-save-gated-shape-shift
//
// SRD 5.2.1, spells.md, Polymorph. One creature the caster can see makes a
// Wisdom save. If it fails, the caster picks a Beast whose Challenge Rating is
// no more than the target's, or than its level, and the target has that form
// while the caster concentrates. What the change does, and what ends it, is in
// ../spell-shape-shift.ts.

import { ElapsedTimeTicksSchema } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { StatBlockId } from "@dnd/shared/game-facts";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { PositiveInteger } from "@dnd/shared/types";
import { AbilitySchema } from "@dnd/surface/surface/schema";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  ActivationPhase,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import { Match, Schema } from "effect";
import * as Result from "effect/Result";

import { trueFormOrigin } from "../../active-effect/assumed-form.ts";
import type {
  BattleCreatureState,
  BattleResolutionResult,
  BattleShapeShiftForm,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { characterBattleLevel } from "../../character-class-level.ts";
import type { CombatantId } from "../../identity.ts";
import { extendSavingThrowOngoingFeatures } from "../attack-roll.ts";
import { ATTACK_TARGET_HOLE_ID } from "../battle-runtime-protocol.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import {
  needsHolesResult,
  spellSelectionResolution,
} from "../needs-holes-result.ts";
import { invalidResult, resolvedResult } from "../result-helpers.ts";
import { discoverTargetSavingThrowSpellCastActs } from "../saving-throw-metamagic-holes.ts";
import { failedSavingThrowTargetIds } from "../saving-throw-outcomes.ts";
import { breakBattleConcentration } from "../damage-apply.ts";
import { combatantShapeShiftingSuppressed } from "../shape-shifting.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { battleWithShapeShiftedCreature } from "../spell-shape-shift.ts";
import {
  spellSavingThrowOutcomeHole,
  spellSavingThrowOutcomeHoleId,
  spellTargetHole,
} from "../spells-holes-fills.ts";
import { spellInvocationEffectiveSpellLevel } from "../spells-effective-level.ts";
import { spellFillSetTargetSelection } from "../spells-resolve-fill-set.ts";
import {
  isStoredGlyphSpellRelease,
  maybeOpenSpellSaveFailedInterruptWindow,
  resolveSavingThrowOutcomes,
  spellSaveSelectionState,
} from "../spells-resolve-save-gates.ts";
import { spellSingleTargetSelection } from "../spells-resolve-target-selection.ts";
import {
  spellShapeShiftFormChoiceHole,
  spellShapeShiftFormChoiceHoleId,
} from "../spells-targeting.ts";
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
  spellDefinitionPointRangeFeet,
  spellDurationChildCoordinates,
  spellDurationEvidencePaths,
  spellDurationTicksFromCanonicalValue,
  spellProcedureNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "saveGatedShapeShift";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGatePhase = Extract<ActivationPhase, { readonly kind: "save_gate" }>;
type ShapeShiftPhase = SaveGatePhase & {
  readonly onFail: Extract<
    SaveGatePhase["onFail"],
    { readonly kind: "transform_target" }
  >;
};

const PHASE = PositiveInteger(1);
const EFFECT = PositiveInteger(1);

function issueUnless(
  supported: boolean,
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): readonly Issue[] {
  return supported
    ? []
    : [
        {
          tag: "spellProcedureAdmissionIssue",
          procedure: PROCEDURE,
          failedFact,
          mechanicsPath,
          message: `Unsupported spell shape-shift fact: ${failedFact}.`,
        },
      ];
}

function sameStructure(left: unknown, right: unknown): boolean {
  return canonicalStructuralKey(left) === canonicalStructuralKey(right);
}

function shapeShiftPhase(
  mechanics: ActivationMechanics,
): ShapeShiftPhase | undefined {
  return mechanics.phases.find(
    (phase): phase is ShapeShiftPhase =>
      phase.kind === "save_gate" && phase.onFail.kind === "transform_target",
  );
}

function targetsOneSeenCreature(
  attachment: ShapeShiftPhase["attachment"],
): boolean {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "targetKinds",
    "visibility",
  ]);
  return (
    result.tag === "admitted" &&
    sameStructure(result.attachment.value.selection, {
      mode: "one",
      targetKinds: ["creature"],
      visibility: "caster_can_see",
    })
  );
}

/** The save, except for its ability, which any spell of the kind can pick. */
function gateIsSupported({
  ability: _ability,
  attachment: _attachment,
  onFail: _onFail,
  ...gate
}: ShapeShiftPhase): boolean {
  return sameStructure(gate, {
    kind: "save_gate",
    dc: { kind: "caster_spell_save_dc" },
    onSuccess: { kind: "none" },
  });
}

function transformationIsSupported(onFail: ShapeShiftPhase["onFail"]): boolean {
  return sameStructure(onFail, {
    kind: "transform_target",
    newForm: {
      kind: "catalog_ref",
      creatureType: "beast",
      crBound: { kind: "target_cr_or_level" },
    },
    retainedFields: [
      "alignment",
      "personality",
      "creature_type",
      "hit_points",
      "hit_point_dice",
    ],
    tempHpFromForm: true,
    actionRestriction: "no_speech_no_spells",
    revertTriggers: [{ kind: "temp_hp_depleted" }, { kind: "spell_ends" }],
  });
}

function shapeShiftDurationTicks(
  duration: SpellMechanics["duration"],
): Invocation["durationTicks"] | undefined {
  return duration.kind === "concentration" &&
    spellDurationChildCoordinates(duration).length === 0 &&
    isSpellCanonicalDurationValue(duration.upTo)
    ? spellDurationTicksFromCanonicalValue(duration.upTo)
    : undefined;
}

type ShapeShiftMechanics = Pick<
  Invocation,
  "ability" | "dc" | "durationTicks" | "rangeFeet"
>;

/** What the profile runs, or each part of the record that it can't. */
function admitShapeShift(
  mechanics: ActivationMechanics,
  phase: ShapeShiftPhase,
):
  | { readonly tag: "ok"; readonly facts: ShapeShiftMechanics }
  | {
      readonly tag: "issues";
      readonly issues: readonly [Issue, ...(readonly Issue[])];
    } {
  const rangeFeet = spellDefinitionPointRangeFeet(mechanics.range);
  const durationTicks = shapeShiftDurationTicks(mechanics.duration);
  const issues = spellProcedureNonEmpty([
    ...issueUnless(
      sameStructure(mechanics.castingTime, { kind: "action" }),
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...issueUnless(
      rangeFeet !== undefined,
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...issueUnless(
      durationTicks !== undefined,
      "duration",
      spellMechanicsHeaderPath("duration"),
    ),
    ...issueUnless(
      mechanics.phases.length === 1,
      "phases",
      spellMechanicsRootPath(),
    ),
    ...issueUnless(
      targetsOneSeenCreature(phase.attachment),
      "attachment",
      spellActivationAttachmentPath(PHASE),
    ),
    ...issueUnless(
      gateIsSupported(phase),
      "saveGate",
      spellActivationPhasePath(PHASE),
    ),
    ...issueUnless(
      transformationIsSupported(phase.onFail),
      "transformation",
      spellActivationEffectPath(PHASE, EFFECT),
    ),
  ]);
  if (issues !== undefined) return { tag: "issues", issues };
  /* v8 ignore next 3 -- @preserve -- Each undefined fact is an issue above. */
  if (rangeFeet === undefined || durationTicks === undefined)
    throw new Error(
      "A shape-shift fact is missing without an admission issue.",
    );
  return {
    tag: "ok",
    facts: { ability: phase.ability, dc: phase.dc, durationTicks, rangeFeet },
  };
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] &
  ShapeShiftMechanics;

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
  const phase = shapeShiftPhase(mechanics);
  if (phase === undefined) return { tag: "notRepresented" };
  const admitted = admitShapeShift(mechanics, phase);
  if (admitted.tag === "issues")
    return { tag: "unsupported", issues: admitted.issues };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts: { ...source.spellDefinitionRuleFacts, ...admitted.facts },
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("family"),
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          ...spellDurationEvidencePaths(mechanics.duration),
          spellActivationPhasePath(PHASE),
          spellActivationAttachmentPath(PHASE),
          spellActivationEffectPath(PHASE, EFFECT),
        ],
        unowned: [],
      },
      // Without the Beasts' Stat Blocks there is no form to give.
      admit: (spell, ctx) =>
        ctx.kind === "character" && ctx.canGiveShapeShiftForms === true
          ? leveledSpellInvocationOptions(spell, ctx).map(
              ({ facts: casting }): Invocation => ({
                ...casting,
                ...admitted.facts,
                procedure: PROCEDURE,
                actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                targeting: { kind: "singleCombatant" },
                visibility: "caster_can_see",
              }),
            )
          : [],
    },
  };
}

/**
 * The highest Challenge Rating the target's form can have: its own, or its
 * level if it has none. A creature with neither can only become a Beast of
 * Challenge Rating 0 (ASSUMPTIONS.md A219).
 */
function formChallengeRatingLimit(target: BattleCreatureState): number {
  const origin = trueFormOrigin(target);
  if (origin.kind === "character")
    return Number(characterBattleLevel(origin.classLevels));
  const { challengeRating } = origin.mechanics;
  return typeof challengeRating === "number" ? challengeRating : 0;
}

/**
 * The Beasts the target can become, or none where nothing can shape-shift. The
 * caster's earlier Concentration spell no longer keeps it from that: it ended
 * as this casting began.
 */
function formsForTarget(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
): readonly BattleShapeShiftForm[] {
  const target = state.combatants.get(targetId);
  if (
    target === undefined ||
    combatantShapeShiftingSuppressed(
      breakBattleConcentration(state, actorId),
      targetId,
    )
  ) {
    return [];
  }
  const limit = formChallengeRatingLimit(target);
  return (state.shapeShiftForms ?? []).filter(
    ({ challengeRating }) => challengeRating <= limit,
  );
}

type TargetSave =
  | { readonly tag: "succeeded" }
  | { readonly tag: "failed" }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

/** Asks for the target's save, or reads its outcome. */
function targetSave(input: ResolveInput, targetId: CombatantId): TargetSave {
  const { state, subject, fills, battleObserverSenses } = input.input;
  const { actorId, invocation, fillSet, metamagicApplications } = input;
  const metamagicSelections = spellSaveSelectionState({
    state,
    actorId,
    invocation,
    fills,
    metamagicApplications,
    targetId,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses,
  });
  if (metamagicSelections.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(state, "invalidFill", metamagicSelections.message),
    };
  }
  /* v8 ignore start -- @preserve -- Unreachable: Metamagic asks a single-target save for no target, and no feature protects creatures from a Transmutation spell. */
  if (metamagicSelections.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(state, subject, metamagicSelections.holes),
    };
  }
  /* v8 ignore stop -- @preserve */
  if (fillSet.savingThrowOutcomes === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(state, subject, [
        spellSavingThrowOutcomeHole(state, actorId, invocation, {
          metamagicSelections,
          targetSelection: spellFillSetTargetSelection(fillSet),
        }),
      ]),
    };
  }
  const validation = resolveSavingThrowOutcomes({
    metamagicSelections,
    value: fillSet.savingThrowOutcomes,
    invocation,
    state,
    actorId,
    targetId,
  });
  if (Result.isFailure(validation)) {
    return {
      tag: "result",
      result: invalidResult(state, "invalidFill", validation.failure),
    };
  }
  return failedSavingThrowTargetIds(validation.success.outcomes).length > 0
    ? { tag: "failed" }
    : { tag: "succeeded" };
}

type ChosenForm =
  | { readonly tag: "chosen"; readonly form: BattleShapeShiftForm | undefined }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

/** Asks the caster for the Beast, or reads the one they picked. */
function chosenForm(input: ResolveInput, targetId: CombatantId): ChosenForm {
  const { state, subject } = input.input;
  const forms = formsForTarget(state, input.actorId, targetId);
  const choices = spellProcedureNonEmpty(
    forms.map(({ challengeRating, template: { statBlockId } }) => ({
      statBlockId,
      challengeRating,
    })),
  );
  const choice: StatBlockId | undefined =
    input.fillSet.spellShapeShiftFormChoice;
  if (choice === undefined) {
    return choices === undefined
      ? { tag: "chosen", form: undefined }
      : {
          tag: "result",
          result: needsHolesResult(state, subject, [
            spellShapeShiftFormChoiceHole(input.invocation, choices),
          ]),
        };
  }
  const form = forms.find(({ template }) => template.statBlockId === choice);
  return form === undefined
    ? {
        tag: "result",
        result: invalidResult(
          state,
          "invalidFill",
          "Beast form choice must be one of the forms the spell offers.",
        ),
      }
    : { tag: "chosen", form };
}

function resolveSucceededSave(
  input: ResolveInput,
  targetId: CombatantId,
): BattleResolutionResult {
  if (input.fillSet.spellShapeShiftFormChoice !== undefined) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "A target that saved against the spell keeps its form.",
    );
  }
  return finishCasting(input, targetId, undefined);
}

function resolveFailedSave(
  input: ResolveInput,
  targetId: CombatantId,
): BattleResolutionResult {
  const saveFailedWindow = maybeOpenSpellSaveFailedInterruptWindow(
    input.input,
    input.invocation.sourceProcedureRef,
    [targetId],
  );
  if (saveFailedWindow !== null) return saveFailedWindow;
  const chosen = chosenForm(input, targetId);
  return chosen.tag === "result"
    ? chosen.result
    : finishCasting(input, targetId, chosen.form);
}

/** Pays for the casting and gives the target its new form, if it takes one. */
function finishCasting(
  input: ResolveInput,
  targetId: CombatantId,
  form: BattleShapeShiftForm | undefined,
): BattleResolutionResult {
  const { actorId, invocation } = input;
  // A caster that takes the form itself pays while it still has its own.
  const spent = spendConfiguredSpellCastResources({
    resolution: input,
    state: input.input.state,
    startConcentration: form !== undefined,
  });
  if (spent.tag === "invalid") return spent;
  const afterSave = extendSavingThrowOngoingFeatures(
    spent.state,
    actorId,
    [targetId],
    input.fillSet.savingThrowRelationshipFacts,
  );
  return resolvedResult(
    form === undefined
      ? afterSave
      : battleWithShapeShiftedCreature({
          state: afterSave,
          targetId,
          form,
          effect: {
            kind: "spellShapeShiftedForm",
            sourceCombatantId: actorId,
            sourceProcedureRef: invocation.sourceProcedureRef,
            sourceSpellLevel: spellInvocationEffectiveSpellLevel(invocation),
            replacementForm: {
              kind: "runtimeCreatureForm",
              creatureSize: form.template.initialization.size,
            },
            expiresAt: {
              kind: "concentration",
              combatantId: actorId,
              durationTicks: invocation.durationTicks,
            },
          },
        }),
  );
}

function resolve(input: ResolveInput): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      ATTACK_TARGET_HOLE_ID,
      spellSavingThrowOutcomeHoleId(invocation),
      spellShapeShiftFormChoiceHoleId(invocation),
    ])
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A shape-shift spell uses a target, a Saving Throw and a form choice.",
    );
  }
  const selection = spellSelectionResolution(
    state,
    subject,
    spellSingleTargetSelection({
      state,
      actorId,
      invocation,
      fillSet,
      targetListMessage: "A shape-shift spell requires one target choice.",
      invalidTargetMessage:
        "A shape-shift spell's target must be a creature within range that the caster can see.",
    }),
  );
  if (selection.tag === "resolution") return selection.result;
  const [targetId] = selection.selection.targetIds;

  // The casting's own Reactions were asked before the save it now resumes from.
  const castingWindow =
    input.input.handledInterruptTrigger === "saveFailed"
      ? null
      : maybeOpenConfiguredSpellCastReactionWindow({
          resolution: input,
          targetIds: [targetId],
        });
  if (castingWindow !== null) return castingWindow;

  return Match.value(targetSave(input, targetId)).pipe(
    Match.when({ tag: "result" }, ({ result }) => result),
    Match.when({ tag: "succeeded" }, () =>
      resolveSucceededSave(input, targetId),
    ),
    Match.when({ tag: "failed" }, () => resolveFailedSave(input, targetId)),
    Match.exhaustive,
  );
}

export const saveGatedShapeShiftProfile: SpellProcedureDeclaration<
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
      ability: AbilitySchema,
      dc: DcSourceSchema,
      targeting: Schema.Struct({ kind: Schema.Literal("singleCombatant") }),
      visibility: Schema.Literal("caster_can_see"),
      rangeFeet: MovementFeet,
      durationTicks: ElapsedTimeTicksSchema,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics,
  discoverCastAct: (state, actorId, invocation) => {
    const actor = state.combatants.get(actorId);
    /* v8 ignore next -- @preserve -- Discovery only asks for the acts of a creature in the battle. */
    if (actor === undefined) return [];
    return discoverTargetSavingThrowSpellCastActs({
      state,
      actorId,
      actor,
      invocation,
      targetHole: spellTargetHole(state, actorId, invocation),
    });
  },
  resolve,
};
