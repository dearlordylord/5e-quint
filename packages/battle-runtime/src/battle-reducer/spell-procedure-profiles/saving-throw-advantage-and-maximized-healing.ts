// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MAXIMIZED_HEALING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-saving-throw-advantage-and-maximized-healing
//
// SRD 5.2.1, spells.md, "Beacon of Hope": "Choose any number of creatures
// within range. For the duration, each target has Advantage on Wisdom saving
// throws and Death Saving Throws and regains the maximum number of Hit Points
// possible from any healing."

import type { Ability } from "@dnd/shared/game-facts";
import type {
  MovementFeet as MovementFeetType,
  PositiveInteger,
} from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { Schema } from "effect";

import { ConcentrationBattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import type {
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { allocateBattleEffectOccurrencesForCreature } from "../../effect-execution-ref.ts";
import { CombatantId } from "../../identity.ts";
import {
  AbilitySchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { spellSelectionResolution } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidatesForTargetHole } from "../spell-cast-candidate.ts";
import { sameStringSet } from "../spells-execution-facts.ts";
import { spellTargetListSelection } from "../spells-resolve-target-selection.ts";
import {
  spellTargetListHole,
  spellTargetListHoleId,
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
  spellConsumedMaterialEvidencePaths,
  spellDefinitionPointRangeFeet,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellDurationTicksFromCanonicalValue,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellProcedureNonEmpty,
  type SpellCanonicalDurationValue,
  type SpellMechanicsAdmissionSource,
  type SpellOngoingMechanics,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "savingThrowAdvantageAndMaximizedHealing";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type OngoingEffect = SpellOngoingMechanics["operations"][number]["effect"];

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported saving throw Advantage and maximized healing fact: ${failedFact}.`,
  };
}

function targetsAnyNumberOfCreatures(
  attachment: SpellOngoingMechanics["attachment"],
): boolean {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "targetKinds",
  ]);
  if (result.tag !== "admitted") return false;
  const { mode, targetKinds } = result.attachment.value.selection;
  return (
    mode === "any_number" &&
    targetKinds?.length === 1 &&
    targetKinds[0] === "creature"
  );
}

function headerIssues(mechanics: SpellOngoingMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(targetsAnyNumberOfCreatures(mechanics.attachment)
      ? []
      : [issue("attachment", spellOngoingAttachmentPath())]),
    ...(mechanics.initialPhase === undefined
      ? []
      : [issue("initialPhase", spellOngoingInitialPhasePath())]),
    ...(mechanics.authoredConditionalMechanics === undefined
      ? []
      : [issue("authoredConditionalMechanics", spellMechanicsRootPath())]),
    ...spellDurationChildCoordinates(mechanics.duration).map((child) =>
      issue("durationModifier", spellDurationChildPath(child)),
    ),
  ];
}

const SAVING_THROW_ADVANTAGE_EFFECT_FIELDS: ReadonlySet<string> = new Set([
  "kind",
  "mode",
  "on",
  "saveAbilityFilter",
]);

/**
 * The ability whose saving throws an effect gives Advantage on, if it gives
 * Advantage on that ability's saving throws and on Death Saving Throws, and
 * does nothing else.
 */
function savingThrowAdvantageAbility(
  effect: OngoingEffect,
): Ability | undefined {
  if (effect.kind !== "modify_roll_advantage") return undefined;
  const abilities = effect.saveAbilityFilter;
  if (
    abilities === undefined ||
    "kind" in abilities ||
    abilities.length !== 1 ||
    effect.mode !== "advantage" ||
    !sameStringSet(effect.on, ["saving_throw", "death_saving_throw"]) ||
    !Object.keys(effect).every((field) =>
      SAVING_THROW_ADVANTAGE_EFFECT_FIELDS.has(field),
    )
  )
    return undefined;
  return abilities[0];
}

function operationFacts(mechanics: SpellOngoingMechanics): {
  readonly savingThrowAbility: Ability | undefined;
  readonly ordinals: readonly PositiveInteger[];
  readonly issues: readonly Issue[];
} {
  const issues: Issue[] = [];
  const ordinals: PositiveInteger[] = [];
  let savingThrowAbility: Ability | undefined;
  let maximizesHealing = false;
  for (const { operation, ordinal } of spellOngoingOperationOccurrences(
    mechanics,
  )) {
    ordinals.push(ordinal);
    if (
      operation.trigger.kind !== "passive" ||
      spellOngoingOperationUnsupportedFacts(operation).length !== 0
    ) {
      issues.push(
        issue("passiveOperation", spellOngoingOperationPath(ordinal)),
      );
    }
    const ability = savingThrowAdvantageAbility(operation.effect);
    if (ability !== undefined && savingThrowAbility === undefined) {
      savingThrowAbility = ability;
    } else if (
      operation.effect.kind === "maximize_healing_received" &&
      !maximizesHealing
    ) {
      maximizesHealing = true;
    } else {
      issues.push(issue("effect", spellOngoingOperationEffectPath(ordinal)));
    }
  }
  return { savingThrowAbility, ordinals, issues };
}

function concentrationDuration(
  duration: SpellOngoingMechanics["duration"],
): SpellCanonicalDurationValue | undefined {
  return duration.kind === "concentration" &&
    isSpellCanonicalDurationValue(duration.upTo)
    ? duration.upTo
    : undefined;
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly durationTicks: ReturnType<
    typeof spellDurationTicksFromCanonicalValue
  >;
  readonly rangeFeet: MovementFeetType;
  readonly savingThrowAbility: Ability;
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
      ({ effect }) => effect.kind === "maximize_healing_received",
    )
  ) {
    return { tag: "notRepresented" };
  }

  const { savingThrowAbility, ordinals, issues } = operationFacts(mechanics);
  const durationValue = concentrationDuration(mechanics.duration);
  const rangeFeet = spellDefinitionPointRangeFeet(mechanics.range);
  const validationIssues = [...headerIssues(mechanics), ...issues];
  if (savingThrowAbility === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("requiredOperations", spellMechanicsRootPath()),
        ...validationIssues,
      ],
    };
  }
  if (durationValue === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("duration", spellDurationValuePath()),
        ...validationIssues,
      ],
    };
  }
  if (rangeFeet === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("range", spellMechanicsHeaderPath("range")),
        ...validationIssues,
      ],
    };
  }
  const unsupported = spellProcedureNonEmpty(validationIssues);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };

  const facts = {
    ...source.spellDefinitionRuleFacts,
    durationTicks: spellDurationTicksFromCanonicalValue(durationValue),
    rangeFeet,
    savingThrowAbility,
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
          ...ordinals.flatMap((ordinal) => [
            spellOngoingOperationPath(ordinal),
            spellOngoingOperationEffectPath(ordinal),
          ]),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) => {
        const effectSource = {
          sourceCombatantId: ctx.actor.combatantId,
          expiresAt: {
            kind: "concentration" as const,
            combatantId: ctx.actor.combatantId,
            durationTicks: facts.durationTicks,
          },
        };
        return leveledSpellInvocationOptions(spell, ctx).flatMap(
          (slot): readonly Invocation[] =>
            Number(slot.spellLevel) < facts.level
              ? []
              : [
                  {
                    ...slot.facts,
                    procedure: PROCEDURE,
                    actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                    targeting: {
                      kind: "targetList",
                      minTargets: 1,
                      maxTargets: "allLegalTargets",
                    },
                    rangeFeet: facts.rangeFeet,
                    activeEffects: {
                      savingThrowAdvantage: {
                        ...effectSource,
                        kind: "savingThrowRollMode",
                        ability: facts.savingThrowAbility,
                        mode: "advantage",
                      },
                      deathSavingThrowAdvantage: {
                        ...effectSource,
                        kind: "deathSavingThrowAdvantage",
                      },
                      maximizedHealing: {
                        ...effectSource,
                        kind: "hitPointRegainMaximized",
                      },
                    },
                  },
                ],
        );
      },
    },
  };
}

function resolve(input: SpellProcedureProfileResolveInput<Invocation>) {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (!fillsBelongToSpellCastHoles(fills, [spellTargetListHoleId(invocation)]))
    return invalidResult(
      state,
      "invalidFill",
      "Maximized healing spells use one target list fill.",
    );
  const selection = spellSelectionResolution(
    state,
    subject,
    spellTargetListSelection({
      state,
      actorId,
      invocation,
      fillSet,
      // The two single-target messages are unreachable: the spell always takes
      // any number of targets.
      singleTargetListMessage:
        "Maximized healing spells take one list of any number of targets.",
      invalidSingleTargetMessage:
        "A maximized healing spell's target must be a creature within range.",
      multiTargetChoiceMessage:
        "Maximized healing spells require a target list.",
    }),
  );
  if (selection.tag === "resolution") return selection.result;

  const { targetIds } = selection.selection;
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds,
    castingResource: { kind: "magicAction" },
    applyEffect: (resourced) =>
      targetIds.reduce(
        (next, targetId) => withActiveEffects(next, input, targetId),
        resourced,
      ),
  });
}

function withActiveEffects(
  state: BattleState,
  {
    actorId,
    invocation,
  }: Pick<
    SpellProcedureProfileResolveInput<Invocation>,
    "actorId" | "invocation"
  >,
  targetId: CombatantId,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) return state;
  const source = {
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
  };
  const { savingThrowAdvantage, deathSavingThrowAdvantage, maximizedHealing } =
    invocation.activeEffects;
  const { owner, effects } = allocateBattleEffectOccurrencesForCreature({
    owner: target,
    effects: [
      { ...savingThrowAdvantage, ...source },
      { ...deathSavingThrowAdvantage, ...source },
      { ...maximizedHealing, ...source },
    ],
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...owner,
      activeEffects: [...owner.activeEffects, ...effects],
    }),
  };
}

const ActiveEffectSourceSchemaFields = {
  ...BattleEffectOccurrenceTemplateSchemaFields,
  sourceCombatantId: CombatantId,
  expiresAt: ConcentrationBattleActiveEffectExpirationSchema,
};

export const savingThrowAdvantageAndMaximizedHealingProfile: SpellProcedureDeclaration<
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
      targeting: Schema.Struct({
        kind: Schema.Literal("targetList"),
        minTargets: Schema.Literal(1),
        maxTargets: Schema.Literal("allLegalTargets"),
      }),
      activeEffects: Schema.Struct({
        savingThrowAdvantage: Schema.Struct({
          ...ActiveEffectSourceSchemaFields,
          kind: Schema.Literal("savingThrowRollMode"),
          ability: AbilitySchema,
          mode: Schema.Literal("advantage"),
        }),
        deathSavingThrowAdvantage: Schema.Struct({
          ...ActiveEffectSourceSchemaFields,
          kind: Schema.Literal("deathSavingThrowAdvantage"),
        }),
        maximizedHealing: Schema.Struct({
          ...ActiveEffectSourceSchemaFields,
          kind: Schema.Literal("hitPointRegainMaximized"),
        }),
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
      spellTargetListHole(state, actorId, invocation),
    ),
  resolve,
};
