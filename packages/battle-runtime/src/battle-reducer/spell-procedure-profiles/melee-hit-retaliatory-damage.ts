// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-melee-hit-retaliatory-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MELEE_HIT_RETALIATORY_DAMAGE
//
// A timed spell on its caster that sheds light, grants Resistance to one
// damage type, and deals damage of a paired type back to a creature whose
// melee attack roll hits the caster from within a distance. The damage itself
// is ../melee-hit-retaliatory-damage.ts.

import {
  movementFeet,
  PositiveInteger,
  type DamageType,
  type MovementFeet as MovementFeetValue,
} from "@dnd/shared/types";
import type { DamageTypeRef, DiceExpr } from "@dnd/surface/surface/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { Schema } from "effect";

import { DurationBattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import type { MeleeHitRetaliatoryDamageMode } from "../../procedure-execution/spell-procedure-execution.ts";
import { replaceAllocatedTargetSpellActiveEffects } from "../active-effect-replacement.ts";
import {
  DamageTypeSchema,
  DiceExprSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidate } from "../spell-cast-candidate.ts";
import { currentTurnAnchor } from "../spell-casting-turn.ts";
import { spellDamageTypeChoiceHole } from "../spells-damage-fills.ts";
import { illuminationEmissionFactsFromSurface } from "./illumination-emission-facts.ts";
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

const PROCEDURE = "meleeHitRetaliatoryDamage";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type Operation = SpellOngoingMechanics["operations"][number];

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported melee-hit retaliatory damage fact: ${failedFact}.`,
  };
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

/** What one operation of the spell does, if the procedure has a place for it. */
type OperationFacts =
  | {
      readonly kind: "illumination";
      readonly light: Invocation["light"];
    }
  | {
      readonly kind: "damageResisted";
      readonly choice: DamageTypeTableChoice;
    }
  | {
      readonly kind: "damageDealtBack";
      readonly choice: DamageTypeTableChoice;
      readonly damageExpr: DiceExpr;
      readonly attackerWithinFeet: MovementFeetValue;
    };
type OperationFactsOfKind<Kind extends OperationFacts["kind"]> = Extract<
  OperationFacts,
  { readonly kind: Kind }
>;

/** A damage type looked up in a table by a choice other operations share. */
type DamageTypeTableChoice = Extract<
  DamageTypeRef,
  { readonly kind: "choice_table" | "same_table_choice_as" }
>;

function damageTypeTableChoice(
  damageType: DamageTypeRef,
): DamageTypeTableChoice | undefined {
  return typeof damageType === "object" &&
    (damageType.kind === "choice_table" ||
      damageType.kind === "same_table_choice_as")
    ? damageType
    : undefined;
}

function positiveFeet(feet: number | undefined): MovementFeetValue | undefined {
  const positive =
    feet === undefined ? undefined : spellPositiveIntegerFromSurface(feet);
  return positive === undefined ? undefined : movementFeet(positive);
}

function operationFacts(operation: Operation): OperationFacts | undefined {
  if (spellOngoingOperationUnsupportedFacts(operation).length !== 0)
    return undefined;
  if (operation.trigger.kind !== "passive")
    return damageDealtBackFacts(operation);
  return operation.effect.kind === "emit_bright_and_dim_illumination"
    ? illuminationFacts(operation.effect)
    : damageResistedFacts(operation.effect);
}

function illuminationFacts(
  effect: Extract<
    Operation["effect"],
    { readonly kind: "emit_bright_and_dim_illumination" }
  >,
): OperationFactsOfKind<"illumination"> | undefined {
  const emission = illuminationEmissionFactsFromSurface({
    effect,
    opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
  })?.emission;
  if (emission?.kind !== "brightAndDim") return undefined;
  const { brightRadiusFeet, dimAdditionalFeet } = emission;
  return {
    kind: "illumination",
    light: { brightRadiusFeet, dimAdditionalFeet },
  };
}

function damageResistedFacts(
  effect: Operation["effect"],
): OperationFactsOfKind<"damageResisted"> | undefined {
  if (effect.kind !== "grant_resistance" || effect.sourceFilter !== undefined)
    return undefined;
  const choice = damageTypeTableChoice(effect.damageType);
  return choice === undefined ? undefined : { kind: "damageResisted", choice };
}

function damageDealtBackFacts({
  effect,
  trigger,
}: Operation): OperationFactsOfKind<"damageDealtBack"> | undefined {
  if (
    trigger.kind !== "on_attached_hit_by_attack_roll" ||
    trigger.attackKind !== "melee" ||
    trigger.attackerTypeFilter !== undefined ||
    effect.kind !== "retaliatory_damage"
  ) {
    return undefined;
  }
  const damageExpr = fixedRetaliationDamageExpression(effect.amount);
  const choice = damageTypeTableChoice(effect.damageType);
  const attackerWithinFeet = positiveFeet(trigger.attackerWithinFeet);
  return choice === undefined ||
    attackerWithinFeet === undefined ||
    damageExpr === undefined
    ? undefined
    : {
        kind: "damageDealtBack",
        choice,
        damageExpr,
        attackerWithinFeet,
      };
}

function fixedRetaliationDamageExpression(
  amount: Extract<
    Operation["effect"],
    { readonly kind: "retaliatory_damage" }
  >["amount"],
): DiceExpr | undefined {
  if (amount.kind !== "fixed") return undefined;
  const { expr } = amount;
  return expr.spellcastingMod === undefined &&
    expr.abilityModifier === undefined
    ? expr
    : undefined;
}

/** The modes of one shared table choice: the damage type it deals and the one it resists. */
function modesOfSharedChoice(
  resisted: DamageTypeTableChoice,
  dealt: DamageTypeTableChoice,
): readonly MeleeHitRetaliatoryDamageMode[] | undefined {
  if (
    resisted.holeId !== dealt.holeId ||
    resisted.kind === dealt.kind ||
    resisted.options.length !== dealt.options.length
  ) {
    return undefined;
  }
  const modes = dealt.options.flatMap(
    (option): readonly MeleeHitRetaliatoryDamageMode[] => {
      const paired = resisted.options.find(({ id }) => id === option.id);
      return paired === undefined
        ? []
        : [
            {
              damageType: option.damageType,
              resistedDamageType: paired.damageType,
            },
          ];
    },
  );
  const dealtTypes = new Set<DamageType>(
    modes.map(({ damageType }) => damageType),
  );
  // The caster picks a mode by the damage type it deals.
  return dealtTypes.size === dealt.options.length ? modes : undefined;
}

type MechanicsOperations = Pick<
  Invocation,
  "attackerWithinFeet" | "damageExpr" | "light" | "modes"
>;

function admitOperations(
  mechanics: SpellOngoingMechanics,
):
  | { readonly tag: "ok"; readonly facts: MechanicsOperations }
  | { readonly tag: "issues"; readonly issues: readonly [Issue, ...Issue[]] } {
  const operations = spellOngoingOperationOccurrences(mechanics).map(
    ({ operation, ordinal }) => ({ ordinal, facts: operationFacts(operation) }),
  );
  // Each operation must be one the procedure has a place for, and only once.
  const unsupported = spellProcedureNonEmpty(
    operations
      .filter(
        ({ facts }, index) =>
          facts === undefined ||
          operations
            .slice(0, index)
            .some((earlier) => earlier.facts?.kind === facts.kind),
      )
      .map(({ ordinal }) =>
        issue("operation", spellOngoingOperationPath(ordinal)),
      ),
  );
  if (unsupported !== undefined) return { tag: "issues", issues: unsupported };
  const facts = operations.map((operation) => operation.facts);
  const emission = factsOfKind(facts, "illumination");
  const resisted = factsOfKind(facts, "damageResisted");
  const dealt = factsOfKind(facts, "damageDealtBack");
  if (emission === undefined || resisted === undefined || dealt === undefined) {
    return {
      tag: "issues",
      issues: [issue("requiredOperations", spellMechanicsRootPath())],
    };
  }
  const modes = modesOfSharedChoice(resisted.choice, dealt.choice);
  return modes === undefined
    ? {
        tag: "issues",
        issues: [issue("sharedDamageTypeChoice", spellMechanicsRootPath())],
      }
    : {
        tag: "ok",
        facts: {
          light: emission.light,
          modes,
          damageExpr: dealt.damageExpr,
          attackerWithinFeet: dealt.attackerWithinFeet,
        },
      };
}

function factsOfKind<Kind extends OperationFacts["kind"]>(
  facts: readonly (OperationFacts | undefined)[],
  kind: Kind,
): OperationFactsOfKind<Kind> | undefined {
  return facts.find(
    (candidate): candidate is OperationFactsOfKind<Kind> =>
      candidate?.kind === kind,
  );
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] &
  MechanicsOperations & {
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
      ({ effect }) => effect.kind === "retaliatory_damage",
    )
  ) {
    return { tag: "notRepresented" };
  }
  const { duration } = mechanics;
  const operations = admitOperations(mechanics);
  const header = headerIssues(mechanics);
  if (operations.tag === "issues") {
    const [first, ...others] = operations.issues;
    return { tag: "unsupported", issues: [first, ...others, ...header] };
  }
  if (
    duration.kind !== "timed" ||
    !isSpellCanonicalDurationValue(duration.value)
  ) {
    return {
      tag: "unsupported",
      issues: [issue("duration", spellDurationValuePath()), ...header],
    };
  }
  const unsupported = spellProcedureNonEmpty(header);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };
  const facts: Facts = {
    ...source.spellDefinitionRuleFacts,
    ...operations.facts,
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
          ...spellOngoingOperationOccurrences(mechanics).flatMap(
            ({ ordinal }) => [
              spellOngoingOperationPath(ordinal),
              spellOngoingOperationEffectPath(ordinal),
            ],
          ),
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
                    ...operations.facts,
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
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  const choiceHole = spellDamageTypeChoiceHole(invocation);
  if (!fillsBelongToSpellCastHoles(fills, [choiceHole.holeId])) {
    return invalidResult(
      state,
      "invalidFill",
      "A spell that deals damage back uses one damage type choice.",
    );
  }
  const choice = fillSet.damageTypeChoice?.value;
  if (choice === undefined)
    return needsHolesResult(state, subject, [choiceHole]);
  const mode = invocation.modes.find(({ damageType }) => damageType === choice);
  if (mode === undefined) {
    return invalidResult(
      state,
      "invalidFill",
      "The damage type dealt back must be one of the spell's choices.",
    );
  }
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [actorId],
    castingResource: { kind: "magicAction" },
    applyEffect: (resourced) =>
      stateWithRetaliatoryDamageSpell(resourced, actorId, invocation, mode),
  });
}

/**
 * The spell on its caster. Castings of one spell don't combine, so an earlier
 * casting's effects end ("Combining Spell Effects": the most recent applies).
 */
function stateWithRetaliatoryDamageSpell(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
  mode: MeleeHitRetaliatoryDamageMode,
): BattleState {
  const earlierCastings = new Set(
    (state.combatants.get(casterId)?.activeEffects ?? []).flatMap((effect) =>
      effect.kind === PROCEDURE &&
      effect.spellCombiningKey === invocation.spellCombiningKey
        ? [effect.sourceProcedureRef]
        : [],
    ),
  );
  const source = {
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: casterId,
    expiresAt: invocation.expiresAt,
  };
  return replaceAllocatedTargetSpellActiveEffects(
    state,
    casterId,
    (effect) =>
      (effect.kind === PROCEDURE || effect.kind === "damageResistance") &&
      effect.sourceCombatantId === casterId &&
      earlierCastings.has(effect.sourceProcedureRef),
    [
      {
        ...source,
        kind: PROCEDURE,
        damage: { expr: invocation.damageExpr, damageType: mode.damageType },
        attackerWithinFeet: invocation.attackerWithinFeet,
        light: invocation.light,
        spellCombiningKey: invocation.spellCombiningKey,
        castOn: currentTurnAnchor(state),
      },
      {
        ...source,
        kind: "damageResistance",
        damageType: mode.resistedDamageType,
      },
    ],
  );
}

export const meleeHitRetaliatoryDamageProfile: SpellProcedureDeclaration<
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
      damageExpr: DiceExprSchema,
      modes: Schema.Array(
        Schema.Struct({
          damageType: DamageTypeSchema,
          resistedDamageType: DamageTypeSchema,
        }),
      ),
      attackerWithinFeet: MovementFeet,
      light: Schema.Struct({
        brightRadiusFeet: MovementFeet,
        dimAdditionalFeet: MovementFeet,
      }),
      expiresAt: DurationBattleActiveEffectExpirationSchema,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct: (_state, actorId, invocation) => [
    actionSpellCastCandidate(actorId, invocation.sourceProcedureRef, [
      spellDamageTypeChoiceHole(invocation),
    ]),
  ],
  resolve,
};
