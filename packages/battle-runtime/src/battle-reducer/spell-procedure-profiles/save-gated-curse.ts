// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-bestow-curse
//
// SRD 5.2.1, spells.md, Bestow Curse. One creature within Touch range makes a
// Wisdom save. If it fails, the caster picks one curse for it, and the slot
// decides how long the curse lasts and whether it needs Concentration.

import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { PositiveInteger, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { AbilitySchema } from "@dnd/surface/surface/schema";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  Ability,
  ActivationPhase,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import { Match, Schema } from "effect";
import * as Result from "effect/Result";

import {
  SpellSlotDurationExpirationSchema,
  SpellCurseSchema,
} from "../../active-effect/codecs.ts";
import type { SpellCurse } from "../../active-effect/types.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../../effect-execution-ref.ts";
import type { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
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
import { failedSavingThrowTargetIds } from "../saving-throw-outcomes.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidatesForTargetHole } from "../spell-cast-candidate.ts";
import {
  NO_SAVE_METAMAGIC_SELECTIONS,
  spellSavingThrowOutcomeHole,
  spellSavingThrowOutcomeHoleId,
  spellTargetHole,
} from "../spells-holes-fills.ts";
import { spellFillSetTargetSelection } from "../spells-resolve-fill-set.ts";
import {
  maybeOpenSpellSaveFailedInterruptWindow,
  resolveSavingThrowOutcomes,
} from "../spells-resolve-save-gates.ts";
import { spellSingleTargetSelection } from "../spells-resolve-target-selection.ts";
import {
  spellCurseChoiceHole,
  spellCurseChoiceHoleId,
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
  everySlotTierDurationIsSupported,
  spellSlotDurationExpiration,
} from "./_slot-tiered-duration.ts";
import {
  admitSpellTargetAttachment,
  spellDurationEvidencePaths,
  spellProcedureNonEmpty,
  spellTouchRangeFeet,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "saveGatedCurse";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type ExecutableInvocation = BattleExecutableSpellInvocation<Invocation>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGatePhase = Extract<ActivationPhase, { readonly kind: "save_gate" }>;
type CurseOccurrence = Extract<
  SaveGatePhase["onFail"],
  { readonly kind: "curse_occurrence" }
>;
type CurseOperation = CurseOccurrence["options"][number]["operations"][number];
type RollAdvantageEffect = Extract<
  CurseOperation["effect"],
  { readonly kind: "modify_roll_advantage" }
>;
type CursePhase = SaveGatePhase & { readonly onFail: CurseOccurrence };

const PHASE = PositiveInteger(1);
const EFFECT = PositiveInteger(1);

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported spell curse fact: ${failedFact}.`,
  };
}

function sameStructure(left: unknown, right: unknown): boolean {
  return canonicalStructuralKey(left) === canonicalStructuralKey(right);
}

function headerIssues(mechanics: ActivationMechanics): readonly Issue[] {
  const supported = {
    level: mechanics.level === 3,
    school: mechanics.school === "necromancy",
    castingTime: sameStructure(mechanics.castingTime, { kind: "action" }),
    range: mechanics.range.kind === "touch",
    components: sameStructure(mechanics.components, {
      v: true,
      s: true,
      m: false,
    }),
    duration: everySlotTierDurationIsSupported(mechanics.duration),
  };
  return (
    [
      "level",
      "school",
      "castingTime",
      "range",
      "components",
      "duration",
    ] as const
  ).flatMap((fact) =>
    supported[fact] ? [] : [issue(fact, spellMechanicsHeaderPath(fact))],
  );
}

function targetsOneCreature(
  attachment: CursePhase["attachment"] | undefined,
): boolean {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "targetKinds",
  ]);
  return (
    result.tag === "admitted" &&
    sameStructure(result.attachment.value.selection, {
      mode: "one",
      targetKinds: ["creature"],
    })
  );
}

function phaseIssues(phase: CursePhase): readonly Issue[] {
  const { attachment, onFail, ...gate } = phase;
  return [
    ...(targetsOneCreature(attachment)
      ? []
      : [issue("attachment", spellActivationAttachmentPath(PHASE))]),
    ...(sameStructure(gate, {
      kind: "save_gate",
      ability: "wis",
      dc: { kind: "caster_spell_save_dc" },
      onSuccess: { kind: "none" },
    })
      ? []
      : [issue("saveGate", spellActivationPhasePath(PHASE))]),
    ...(sameStructure(onFail.removal, {
      kind: "all_curses_affecting_target_end",
      target: "attached_target",
    })
      ? []
      : [issue("curseRemoval", spellActivationEffectPath(PHASE, EFFECT))]),
  ];
}

const PASSIVE = { kind: "passive" };

/** The curse for each ability the caster can pick. */
function abilityCurses(
  operation: CurseOperation,
  effect: RollAdvantageEffect,
): readonly SpellCurse[] {
  const { abilityFilter } = effect;
  if (
    abilityFilter === undefined ||
    !("kind" in abilityFilter) ||
    abilityFilter.kind !== "hole"
  ) {
    return [];
  }
  const supported = sameStructure(operation, {
    trigger: PASSIVE,
    effect: {
      kind: "modify_roll_advantage",
      mode: "disadvantage",
      affects: "self_roll",
      on: ["ability_check", "saving_throw"],
      abilityFilter,
      saveAbilityFilter: {
        kind: "same_choice_as",
        holeId: abilityFilter.holeId,
      },
    },
  });
  return supported
    ? abilityFilter.value.options.map((ability: Ability) => ({
        kind: "abilityDisadvantage",
        ability,
      }))
    : [];
}

function attackCurses(operation: CurseOperation): readonly SpellCurse[] {
  return sameStructure(operation, {
    trigger: PASSIVE,
    effect: {
      kind: "modify_roll_advantage",
      mode: "disadvantage",
      affects: "self_roll",
      on: ["attack_roll"],
      attackRollTarget: "caster",
    },
  })
    ? [{ kind: "attacksAgainstCasterDisadvantage" }]
    : [];
}

function turnStartDodgeCurse(
  operation: CurseOperation,
  save: Extract<CurseOperation["effect"], { readonly kind: "save_gate" }>,
): readonly SpellCurse[] {
  const { ability, dc } = save;
  return sameStructure(operation, {
    trigger: { kind: "on_attached_turn_start" },
    effect: {
      kind: "save_gate",
      ability,
      dc,
      onFail: {
        kind: "take_standard_action",
        action: "dodge",
        cost: "included_in_effect",
      },
      onSuccess: { kind: "none" },
    },
  })
    ? [
        {
          kind: "turnStartDodge",
          save: { ability, dc, failureForces: "dodge" },
        },
      ]
    : [];
}

function extraDamageCurses(
  operation: CurseOperation,
  effect: Extract<CurseOperation["effect"], { readonly kind: "damage" }>,
): readonly SpellCurse[] {
  const { amount, damageType } = effect;
  if (amount.kind !== "fixed" || typeof damageType !== "string") return [];
  const { dice, dieSize } = amount.expr;
  const expr = { dice, dieSize };
  return sameStructure(operation, {
    trigger: {
      kind: "on_caster_deals_damage_to_attachment",
      damageSource: ["attack_roll", "spell"],
    },
    effect: { kind: "damage", damageType, amount: { kind: "fixed", expr } },
  })
    ? [{ kind: "extraDamageFromCaster", damage: { expr, damageType } }]
    : [];
}

function offeredCurses(operation: CurseOperation): readonly SpellCurse[] {
  const { effect } = operation;
  if (effect.kind === "save_gate")
    return turnStartDodgeCurse(operation, effect);
  if (effect.kind === "damage") return extraDamageCurses(operation, effect);
  return effect.kind === "modify_roll_advantage"
    ? [...abilityCurses(operation, effect), ...attackCurses(operation)]
    : [];
}

/**
 * The curses the caster can pick from, unless the profile can't run one of the
 * spell's options.
 */
function everyCurse(
  options: CurseOccurrence["options"],
): ReadonlyNonEmptyArray<SpellCurse> | undefined {
  const curses = options.map(({ operations: [operation, ...others] }) =>
    others.length === 0 ? offeredCurses(operation) : [],
  );
  return curses.some((option) => option.length === 0)
    ? undefined
    : spellProcedureNonEmpty(curses.flat());
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly curses: ReadonlyNonEmptyArray<SpellCurse>;
};

function cursePhase(mechanics: ActivationMechanics): CursePhase | undefined {
  return mechanics.phases.find(
    (phase): phase is CursePhase =>
      phase.kind === "save_gate" && phase.onFail.kind === "curse_occurrence",
  );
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
  const phase = cursePhase(mechanics);
  if (phase === undefined) return { tag: "notRepresented" };

  const effectPath = spellActivationEffectPath(PHASE, EFFECT);
  const curses = everyCurse(phase.onFail.options);
  const issues = [
    ...headerIssues(mechanics),
    ...(mechanics.phases.length === 1
      ? []
      : [issue("phases", spellMechanicsRootPath())]),
    ...phaseIssues(phase),
  ];
  if (curses === undefined) {
    return {
      tag: "unsupported",
      issues: [issue("curseOption", effectPath), ...issues],
    };
  }
  const unsupported = spellProcedureNonEmpty(issues);
  if (unsupported !== undefined) {
    return { tag: "unsupported", issues: unsupported };
  }

  const facts = { ...source.spellDefinitionRuleFacts, curses };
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
          ...spellDurationEvidencePaths(mechanics.duration),
          spellActivationPhasePath(PHASE),
          spellActivationAttachmentPath(PHASE),
        ],
        // No spell that ends a curse runs in battle yet, so the effect's
        // removal stays unowned.
        unowned: [effectPath],
      },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).flatMap(
          ({ facts: casting }): readonly Invocation[] => {
            const expiresAt = spellSlotDurationExpiration(
              casting.spell.spellDefinitionRuleFacts.duration,
              ctx.actor.combatantId,
            );
            /* v8 ignore next -- @preserve -- Admission refuses a record with a slot duration this can't read. */
            if (expiresAt === undefined) return [];
            return [
              {
                ...casting,
                procedure: PROCEDURE,
                actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                ability: phase.ability,
                dc: phase.dc,
                targeting: { kind: "singleCombatant" },
                rangeFeet: spellTouchRangeFeet(),
                curses,
                expiresAt,
              },
            ];
          },
        ),
    },
  };
}

function cursedState(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly invocation: ExecutableInvocation;
  readonly curse: SpellCurse;
}): BattleState {
  const { state, invocation } = input;
  const target = state.combatants.get(input.targetId);
  /* v8 ignore next -- @preserve -- The target selection proved this combatant exists, and paying for the casting removes none. */
  if (target === undefined) return state;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "spellCurse",
      sourceCombatantId: input.casterId,
      sourceProcedureRef: invocation.sourceProcedureRef,
      spellCombiningKey: invocation.spellCombiningKey,
      curse: input.curse,
      expiresAt: invocation.expiresAt,
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(target.combatantId, {
      ...owner,
      activeEffects: [...owner.activeEffects, effect],
    }),
  };
}

type CurseTargetSave =
  | { readonly tag: "succeeded" }
  | { readonly tag: "failed" }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

/** Asks for the target's save, or reads its outcome. */
function curseTargetSave(
  input: ResolveInput,
  targetId: CombatantId,
): CurseTargetSave {
  const { state, subject } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (fillSet.savingThrowOutcomes === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(state, subject, [
        spellSavingThrowOutcomeHole(state, actorId, invocation, {
          metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
          targetSelection: spellFillSetTargetSelection(fillSet),
        }),
      ]),
    };
  }
  const validation = resolveSavingThrowOutcomes({
    metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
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

type ChosenCurse =
  | { readonly tag: "chosen"; readonly curse: SpellCurse }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

/** Asks the caster for the curse, or reads the one they picked. */
function chosenCurse(input: ResolveInput): ChosenCurse {
  const { state, subject } = input.input;
  const { spellCurseChoice } = input.fillSet;
  if (spellCurseChoice === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(state, subject, [
        spellCurseChoiceHole(input.invocation),
      ]),
    };
  }
  const curse = input.invocation.curses.find((offered) =>
    sameStructure(offered, spellCurseChoice),
  );
  return curse === undefined
    ? {
        tag: "result",
        result: invalidResult(
          state,
          "invalidFill",
          "Curse choice must be one of the curses the spell offers.",
        ),
      }
    : { tag: "chosen", curse };
}

function resolveSucceededSave(
  input: ResolveInput,
  targetId: CombatantId,
): BattleResolutionResult {
  if (input.fillSet.spellCurseChoice !== undefined) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "A target that saved against the spell isn't cursed.",
    );
  }
  return finishCasting(input, targetId, undefined);
}

/** Pays for the casting and puts the curse, if any, on the target. */
function finishCasting(
  input: ResolveInput,
  targetId: CombatantId,
  curse: SpellCurse | undefined,
): BattleResolutionResult {
  const { actorId, invocation, fillSet } = input;
  const spent = spendConfiguredSpellCastResources({
    resolution: input,
    state: input.input.state,
    // Without a curse there is nothing to concentrate on. With one, the slot's
    // own duration decides.
    startConcentration: curse === undefined ? false : undefined,
  });
  if (spent.tag === "invalid") return spent;
  const affected =
    curse === undefined
      ? spent.state
      : cursedState({
          state: spent.state,
          casterId: actorId,
          targetId,
          invocation,
          curse,
        });
  return resolvedResult(
    extendSavingThrowOngoingFeatures(
      affected,
      actorId,
      [targetId],
      fillSet.savingThrowRelationshipFacts,
    ),
  );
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
  const chosen = chosenCurse(input);
  return chosen.tag === "result"
    ? chosen.result
    : finishCasting(input, targetId, chosen.curse);
}

function resolve(input: ResolveInput): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      ATTACK_TARGET_HOLE_ID,
      spellSavingThrowOutcomeHoleId(invocation),
      spellCurseChoiceHoleId(invocation),
    ])
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A curse spell uses a target, a Saving Throw and a curse choice.",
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
      targetListMessage: "A curse spell requires one target choice.",
      invalidTargetMessage:
        "A curse spell's target must be a creature within Touch range.",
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

  return Match.value(curseTargetSave(input, targetId)).pipe(
    Match.when({ tag: "result" }, ({ result }) => result),
    Match.when({ tag: "succeeded" }, () =>
      resolveSucceededSave(input, targetId),
    ),
    Match.when({ tag: "failed" }, () => resolveFailedSave(input, targetId)),
    Match.exhaustive,
  );
}

export const saveGatedCurseProfile: SpellProcedureDeclaration<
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
      rangeFeet: MovementFeet,
      curses: Schema.NonEmptyArray(SpellCurseSchema),
      expiresAt: SpellSlotDurationExpirationSchema,
      spellCombiningKey: SpellCombiningKeySchema,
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
