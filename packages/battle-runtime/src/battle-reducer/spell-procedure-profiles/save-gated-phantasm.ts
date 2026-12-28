// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.PHANTASM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-phantasm
//
// SRD 5.2.1, spells.md, Phantasmal Force. One creature the caster can see
// makes an Intelligence save. If it fails, a phantasm that only it perceives is
// on it while the caster concentrates. What it can do about the phantasm, and
// the caster with it, is in study-phantasm.ts and phantasm.ts.

import { ElapsedTimeTicksSchema } from "@dnd/shared-algebras/elapsed-time-algebra";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { movementFeet, PositiveInteger } from "@dnd/shared/types";
import { AbilitySchema } from "@dnd/surface/surface/schema";
import {
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { ActivationPhase, DiceExpr } from "@dnd/surface/surface/types";
import { Match, Schema } from "effect";
import * as Result from "effect/Result";

import { SpellPhantasmFactsFields } from "../../active-effect/codecs.ts";
import type { SpellPhantasmFacts } from "../../active-effect/types.ts";
import type {
  BattleResolutionResult,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import { replaceAllocatedTargetSpellActiveEffects } from "../active-effect-replacement.ts";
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
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { currentTurnAnchor } from "../spell-casting-turn.ts";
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
  type SpellOngoingMechanics,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "saveGatedPhantasm";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;

type SaveGatePhase = Extract<ActivationPhase, { readonly kind: "save_gate" }>;
type PhantasmPhase = SaveGatePhase & {
  readonly onFail: Extract<
    SaveGatePhase["onFail"],
    { readonly kind: "create_phantasmal_illusion" }
  >;
};
type Operation = SpellOngoingMechanics["operations"][number];
type ConditionalMechanic = NonNullable<
  SpellOngoingMechanics["authoredConditionalMechanics"]
>[number];

const FIRST = PositiveInteger(1);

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
          message: `Unsupported phantasm fact: ${failedFact}.`,
        },
      ];
}

function sameStructure(left: unknown, right: unknown): boolean {
  return canonicalStructuralKey(left) === canonicalStructuralKey(right);
}

function phantasmPhase(
  mechanics: SpellOngoingMechanics,
): PhantasmPhase | undefined {
  const phase = mechanics.initialPhase;
  return phase?.kind === "save_gate" &&
    phase.onFail.kind === "create_phantasmal_illusion"
    ? { ...phase, onFail: phase.onFail }
    : undefined;
}

function targetsOneSeenCreature(
  attachment: SpellOngoingMechanics["attachment"],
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

/** The save, except for its ability, which any phantasm spell can pick. */
function phaseIsSupported(
  phase: PhantasmPhase,
  attachment: SpellOngoingMechanics["attachment"],
): boolean {
  const { ability, ...gate } = phase;
  return sameStructure(gate, {
    kind: "save_gate",
    attachment,
    dc: { kind: "caster_spell_save_dc" },
    onFail: {
      kind: "create_phantasmal_illusion",
      channels: ["visual", "sound", "temperature"],
      maxCubeSideFeet: 10,
      perception: "target_only",
      rationalization: "treat_illogical_outcomes_as_real",
    },
    onSuccess: { kind: "none" },
  });
}

/** The check that a Study action makes to see through the phantasm. */
function disbeliefCheck(
  operations: readonly Operation[],
): SpellPhantasmFacts["disbeliefCheck"] | undefined {
  const [operation, ...others] = operations;
  if (
    operation?.effect.kind !== "ability_check_gate" ||
    operation.effect.ability === "caster_spellcasting_ability" ||
    operation.effect.skill === undefined ||
    others.length > 0
  ) {
    return undefined;
  }
  const { ability, skill } = operation.effect;
  return sameStructure(operation, {
    trigger: { kind: "on_creature_studies" },
    effect: {
      kind: "ability_check_gate",
      ability,
      skill,
      dc: { kind: "caster_spell_save_dc" },
      onPass: { kind: "end_current_effect" },
    },
  })
    ? { ability, skill }
    : undefined;
}

/** The damage the phantasm can deal on each of the caster's turns. */
function phantasmDamage(
  conditionalMechanics: readonly ConditionalMechanic[] | undefined,
): Pick<SpellPhantasmFacts, "damage" | "damageWithinFeet"> | undefined {
  const [mechanic, ...others] = conditionalMechanics ?? [];
  if (
    mechanic?.kind !== "phantasm_damage" ||
    mechanic.amount.kind !== "fixed" ||
    others.length > 0
  ) {
    return undefined;
  }
  const expr = unmodifiedDice(mechanic.amount.expr);
  return expr === undefined
    ? undefined
    : {
        damage: { expr, damageType: mechanic.damageType },
        damageWithinFeet: movementFeet(mechanic.eligibility.feet),
      };
}

/** The dice alone, when nothing is added to them. */
function unmodifiedDice({
  dice,
  dieSize,
  flat = 0,
  ...modifiers
}: DiceExpr): DiceExpr | undefined {
  return flat === 0 && Object.keys(modifiers).length === 0
    ? { dice, dieSize }
    : undefined;
}

function phantasmDurationTicks(
  duration: SpellOngoingMechanics["duration"],
): Invocation["durationTicks"] | undefined {
  return duration.kind === "concentration" &&
    spellDurationChildCoordinates(duration).length === 0 &&
    isSpellCanonicalDurationValue(duration.upTo)
    ? spellDurationTicksFromCanonicalValue(duration.upTo)
    : undefined;
}

type PhantasmMechanics = SpellPhantasmFacts &
  Pick<Invocation, "ability" | "dc" | "durationTicks" | "rangeFeet">;

/** What the profile runs, or each part of the record that it can't. */
function admitPhantasm(
  mechanics: SpellOngoingMechanics,
  phase: PhantasmPhase,
):
  | { readonly tag: "ok"; readonly facts: PhantasmMechanics }
  | {
      readonly tag: "issues";
      readonly issues: readonly [Issue, ...(readonly Issue[])];
    } {
  const rangeFeet = spellDefinitionPointRangeFeet(mechanics.range);
  const durationTicks = phantasmDurationTicks(mechanics.duration);
  const check = disbeliefCheck(mechanics.operations);
  const damage = phantasmDamage(mechanics.authoredConditionalMechanics);
  const { attachment } = mechanics;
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
      targetsOneSeenCreature(attachment),
      "attachment",
      spellOngoingAttachmentPath(),
    ),
    ...issueUnless(
      phaseIsSupported(phase, attachment),
      "saveGate",
      spellOngoingInitialPhasePath(),
    ),
    ...issueUnless(
      check !== undefined,
      "disbeliefCheck",
      spellOngoingOperationPath(FIRST),
    ),
    ...issueUnless(
      damage !== undefined,
      "damage",
      spellOngoingAuthoredConditionalMechanicPath(FIRST),
    ),
  ]);
  if (issues !== undefined) return { tag: "issues", issues };
  /* v8 ignore next 7 -- @preserve -- Each undefined fact is an issue above. */
  if (
    rangeFeet === undefined ||
    durationTicks === undefined ||
    check === undefined ||
    damage === undefined
  )
    throw new Error("A phantasm fact is missing without an admission issue.");
  return {
    tag: "ok",
    facts: {
      ability: phase.ability,
      dc: phase.dc,
      durationTicks,
      rangeFeet,
      disbeliefCheck: check,
      ...damage,
    },
  };
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] &
  PhantasmMechanics;

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (mechanics.family !== "ongoing_effect") return { tag: "notRepresented" };
  const phase = phantasmPhase(mechanics);
  if (phase === undefined) return { tag: "notRepresented" };
  const admitted = admitPhantasm(mechanics, phase);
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
          spellOngoingAttachmentPath(),
          spellOngoingInitialPhasePath(),
          spellOngoingOperationPath(FIRST),
          spellOngoingOperationEffectPath(FIRST),
          spellOngoingAuthoredConditionalMechanicPath(FIRST),
        ],
        unowned: [],
      },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).map(
          ({ facts: casting }): Invocation => ({
            ...casting,
            ...admitted.facts,
            procedure: PROCEDURE,
            actionCost: spellAdmissionActionCost(ctx, "magicAction"),
            targeting: { kind: "singleCombatant" },
            visibility: "caster_can_see",
          }),
        ),
    },
  };
}

function stateWithPhantasm(
  state: BattleState,
  { actorId, invocation }: ResolveInput,
  targetId: CombatantId,
): BattleState {
  return replaceAllocatedTargetSpellActiveEffects(
    state,
    targetId,
    () => false,
    [
      {
        kind: "phantasm",
        sourceCombatantId: actorId,
        sourceProcedureRef: invocation.sourceProcedureRef,
        spellCombiningKey: invocation.spellCombiningKey,
        sourceSpellLevel: spellInvocationEffectiveSpellLevel(invocation),
        disbeliefCheck: invocation.disbeliefCheck,
        damage: invocation.damage,
        damageWithinFeet: invocation.damageWithinFeet,
        castOn: currentTurnAnchor(state),
        lastDamagedOn: null,
        expiresAt: {
          kind: "concentration",
          combatantId: actorId,
          durationTicks: invocation.durationTicks,
        },
      },
    ],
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
  /* v8 ignore start -- @preserve -- Unreachable: Metamagic asks a single-target save for no target, and no feature protects creatures from an Illusion spell. */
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

/** Pays for the casting and puts the phantasm on a target that failed its save. */
function finishCasting(
  input: ResolveInput,
  targetId: CombatantId,
  save: "succeeded" | "failed",
): BattleResolutionResult {
  const spent = spendConfiguredSpellCastResources({
    resolution: input,
    state: input.input.state,
    startConcentration: save === "failed",
  });
  if (spent.tag === "invalid") return spent;
  return resolvedResult(
    extendSavingThrowOngoingFeatures(
      save === "failed"
        ? stateWithPhantasm(spent.state, input, targetId)
        : spent.state,
      input.actorId,
      [targetId],
      input.fillSet.savingThrowRelationshipFacts,
    ),
  );
}

function resolve(input: ResolveInput): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      ATTACK_TARGET_HOLE_ID,
      spellSavingThrowOutcomeHoleId(invocation),
    ])
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A phantasm spell uses a target and a Saving Throw.",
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
      targetListMessage: "A phantasm spell requires one target choice.",
      invalidTargetMessage:
        "A phantasm spell's target must be a creature within range that the caster can see.",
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
    Match.when({ tag: "succeeded" }, ({ tag }) =>
      finishCasting(input, targetId, tag),
    ),
    Match.when(
      { tag: "failed" },
      ({ tag }) =>
        maybeOpenSpellSaveFailedInterruptWindow(
          input.input,
          invocation.sourceProcedureRef,
          [targetId],
        ) ?? finishCasting(input, targetId, tag),
    ),
    Match.exhaustive,
  );
}

export const saveGatedPhantasmProfile: SpellProcedureDeclaration<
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
      ...SpellPhantasmFactsFields,
      spellCombiningKey: SpellCombiningKeySchema,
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
