// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-aura-of-life-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// A Concentration aura in a self-origin Emanation that moves with its caster.
// The caster is in its own aura and the table reports the other members, who
// gain the spell's grants while the spell lasts: Resistance to a damage type,
// a Hit Point maximum that can't be reduced, and 1 Hit Point regained by a
// member that starts its turn with 0 Hit Points.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Aura of Life": Action; Self; V;
//     Concentration up to 10 minutes; 30-foot Emanation; while in the aura,
//     you and your allies have Resistance to Necrotic damage and your Hit
//     Point maximums can't be reduced; an ally with 0 Hit Points that starts
//     its turn in the aura regains 1 Hit Point.
//   - .references/srd-5.2.1/rules-glossary.md "Emanation [Area of Effect]":
//     it moves with its origin, which isn't in its area unless its creator
//     decides otherwise ("you and your allies" includes the caster).
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
} from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleSpellExecutionSource,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { CombatantId as CombatantIdSchema } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import type { SpellEmanationAuraMemberGrant } from "../../procedure-execution/spell-procedure-execution.ts";
import {
  DamageTypeSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import type { BattleSourcedEffectOccurrenceTemplate } from "../../effect-execution-ref.ts";
import { replaceTargetActiveEffect } from "../active-effect-replacement.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { spellCastCandidate } from "../spell-cast-candidate.ts";
import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
  type SpellAdmissionContext,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellProcedureMapNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

type SpellEmanationAuraSpellInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "spellEmanationAura" }
>;
type SpellEmanationAuraMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;
type SpellEmanationAuraOperation =
  SpellEmanationAuraMechanics["operations"][number];
type SpellEmanationAuraAreaAttachment = Extract<
  SpellEmanationAuraMechanics["attachment"],
  { readonly kind: "area" }
>;

const SPELL_EMANATION_AURA_LEVEL = 4;
const SPELL_EMANATION_AURA_RADIUS_FEET = 30;
const SPELL_EMANATION_AURA_DURATION_MINUTES = 10;
const SPELL_EMANATION_AURA_RESISTED_DAMAGE_TYPE = "necrotic";
const SPELL_EMANATION_AURA_TURN_START_HIT_POINTS = 1;

export const SPELL_EMANATION_AURA_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "duration",
  "durationTicks",
  "attachment",
  "resistanceOperation",
  "hitPointMaximumOperation",
  "turnStartHealingOperation",
  "operationCount",
] as const;
type SpellEmanationAuraFailedFact =
  (typeof SPELL_EMANATION_AURA_FAILED_FACTS)[number];
type SpellEmanationAuraAdmissionIssue = SpellProcedureAdmissionIssue<
  "spellEmanationAura",
  SpellEmanationAuraFailedFact,
  SpellMechanicsBranchPath
>;
type SpellEmanationAuraFailure = {
  readonly failedFact: SpellEmanationAuraFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
type SpellEmanationAuraMechanicsFacts = SpellProcedureMechanicsFacts & {
  readonly radiusFeet: MovementFeetType;
};

// The operations in the order the record lists them, each with the fact that
// fails when it doesn't hold its role.
const SPELL_EMANATION_AURA_OPERATION_ROLES = [
  { failedFact: "resistanceOperation", holds: isResistedDamageTypeOperation },
  {
    failedFact: "hitPointMaximumOperation",
    holds: isHitPointMaximumOperation,
  },
  {
    failedFact: "turnStartHealingOperation",
    holds: isTurnStartHealingOperation,
  },
] as const;

const SPELL_EMANATION_AURA_MEMBER_GRANTS = [
  {
    kind: "resistedDamageType",
    damageType: SPELL_EMANATION_AURA_RESISTED_DAMAGE_TYPE,
  },
  { kind: "hitPointMaximumProtection" },
  {
    kind: "zeroHitPointTurnStartHealing",
    hitPoints: PositiveInteger(SPELL_EMANATION_AURA_TURN_START_HIT_POINTS),
  },
] as const satisfies readonly [
  SpellEmanationAuraMemberGrant,
  ...SpellEmanationAuraMemberGrant[],
];

const SPELL_EMANATION_AURA_CONSUMED_PATHS = [
  spellMechanicsHeaderPath("level"),
  spellMechanicsHeaderPath("school"),
  spellMechanicsHeaderPath("range"),
  spellMechanicsHeaderPath("components"),
  spellMechanicsHeaderPath("duration"),
  spellMechanicsHeaderPath("castingTime"),
  spellMechanicsHeaderPath("family"),
  spellDurationValuePath(),
  spellOngoingAttachmentPath(),
  ...SPELL_EMANATION_AURA_OPERATION_ROLES.flatMap((_, index) => [
    spellOngoingOperationPath(PositiveInteger(index + 1)),
    spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
  ]),
] as const;

// The area facts a caster-attached aura leaves unset: the table reports its
// members, so it filters no occupants and the caster designates no one.
function hasNoOtherAreaFacts(
  attachment: SpellEmanationAuraAreaAttachment,
): boolean {
  return (
    attachment.selection === undefined &&
    attachment.occupantDispositionFilter === undefined &&
    attachment.occupantPerceptionFilter === undefined &&
    attachment.excludedAreas === undefined &&
    attachment.rangeOrigin === undefined &&
    attachment.unaffectedCreatures === undefined
  );
}

function isSpellEmanationAuraArea(
  attachment: SpellEmanationAuraMechanics["attachment"],
): boolean {
  return (
    attachment.kind === "area" &&
    attachment.origin.kind === "self" &&
    attachment.shape.kind === "emanation" &&
    attachment.shape.radiusFeet === SPELL_EMANATION_AURA_RADIUS_FEET &&
    hasNoOtherAreaFacts(attachment)
  );
}

// A passive operation that lasts as long as the member is in the aura.
function isPassiveOperation(operation: SpellEmanationAuraOperation): boolean {
  return (
    operation.trigger.kind === "passive" &&
    operation.predicate === undefined &&
    operation.usageLimit === undefined &&
    operation.targetLimit === undefined
  );
}

function isResistedDamageTypeOperation(
  operation: SpellEmanationAuraOperation,
): boolean {
  return (
    isPassiveOperation(operation) &&
    operation.effect.kind === "grant_resistance" &&
    operation.effect.damageType === SPELL_EMANATION_AURA_RESISTED_DAMAGE_TYPE &&
    operation.effect.sourceFilter === undefined
  );
}

function isHitPointMaximumOperation(
  operation: SpellEmanationAuraOperation,
): boolean {
  return (
    isPassiveOperation(operation) &&
    operation.effect.kind === "block_max_hp_reduction"
  );
}

// "If an ally with 0 Hit Points starts its turn in the aura, that ally
// regains 1 Hit Point."
function isTurnStartHealingOperation(
  operation: SpellEmanationAuraOperation,
): boolean {
  const { predicate } = operation;
  return (
    operation.trigger.kind === "on_attached_turn_start" &&
    predicate?.kind === "at_hp_threshold" &&
    predicate.threshold === 0 &&
    predicate.comparison === "eq" &&
    operation.usageLimit === undefined &&
    isTurnStartHealingEffect(operation.effect)
  );
}

function isTurnStartHealingEffect(
  effect: SpellEmanationAuraOperation["effect"],
): boolean {
  return (
    effect.kind === "heal_hp" &&
    effect.target === "target_creature" &&
    effect.amount.kind === "fixed" &&
    effect.amount.expr.dice === 0 &&
    effect.amount.expr.flat === SPELL_EMANATION_AURA_TURN_START_HIT_POINTS
  );
}

function isSpellEmanationAuraRepresentation(
  mechanics: SpellMechanics,
): mechanics is SpellEmanationAuraMechanics {
  return (
    mechanics.family === "ongoing_effect" &&
    mechanics.range.kind === "self" &&
    isSpellEmanationAuraArea(mechanics.attachment) &&
    mechanics.operations.some(isHitPointMaximumOperation)
  );
}

function failureIf(
  supported: boolean,
  failedFact: SpellEmanationAuraFailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly SpellEmanationAuraFailure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

function spellEmanationAuraHeaderFailures(
  mechanics: SpellEmanationAuraMechanics,
): readonly SpellEmanationAuraFailure[] {
  const { duration } = mechanics;
  const durationTicks = ongoingAreaSpellDurationTicks(duration);
  return [
    ...failureIf(
      mechanics.level === SPELL_EMANATION_AURA_LEVEL,
      "level",
      spellMechanicsHeaderPath("level"),
    ),
    ...failureIf(
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...failureIf(
      duration.kind === "concentration" &&
        duration.upTo.unit === "minute" &&
        duration.upTo.amount === SPELL_EMANATION_AURA_DURATION_MINUTES,
      "duration",
      spellDurationValuePath(),
    ),
    ...failureIf(
      durationTicks !== undefined && Result.isSuccess(durationTicks),
      "durationTicks",
      spellDurationValuePath(),
    ),
  ];
}

// Each operation must hold its role, in order, with no others.
function spellEmanationAuraOperationFailures(
  operations: readonly SpellEmanationAuraOperation[],
): readonly SpellEmanationAuraFailure[] {
  const roleFailures = SPELL_EMANATION_AURA_OPERATION_ROLES.flatMap(
    (role, index) => {
      const operation = operations[index];
      return failureIf(
        operation !== undefined && role.holds(operation),
        role.failedFact,
        spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
      );
    },
  );
  const extra = operations
    .slice(SPELL_EMANATION_AURA_OPERATION_ROLES.length)
    .map(
      (_, index): SpellEmanationAuraFailure => ({
        failedFact: "operationCount",
        mechanicsPath: spellOngoingOperationPath(
          PositiveInteger(
            SPELL_EMANATION_AURA_OPERATION_ROLES.length + index + 1,
          ),
        ),
      }),
    );
  return [...roleFailures, ...extra];
}

function spellEmanationAuraAdmissionIssue(
  failure: SpellEmanationAuraFailure,
): SpellEmanationAuraAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "spellEmanationAura",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported Emanation aura spell mechanics fact: ${failure.failedFact}.`,
  };
}

function admitSpellEmanationAura(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: SpellEmanationAuraMechanicsFacts,
): readonly SpellEmanationAuraSpellInvocation[] {
  const durationTicks = ongoingAreaSpellDurationTicks(facts.duration);
  if (durationTicks === undefined || Result.isFailure(durationTicks)) {
    return [];
  }
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly SpellEmanationAuraSpellInvocation[] =>
      Number(slot.spellLevel) < SPELL_EMANATION_AURA_LEVEL
        ? []
        : [
            {
              ...slot.facts,
              procedure: "spellEmanationAura",
              actionCost: spellAdmissionActionCost(ctx, "magicAction"),
              targeting: {
                kind: "selfOriginEmanation",
                radiusFeet: facts.radiusFeet,
              },
              memberGrants: SPELL_EMANATION_AURA_MEMBER_GRANTS,
              expiresAt: {
                kind: "concentration",
                combatantId: ctx.actor.combatantId,
                durationTicks: durationTicks.success,
              },
              rangeFeet: movementFeet(0),
            },
          ],
  );
}

function spellEmanationAuraMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "spellEmanationAura",
  SpellEmanationAuraMechanicsFacts,
  SpellEmanationAuraSpellInvocation,
  SpellEmanationAuraAdmissionIssue
> {
  const { mechanics } = source;
  if (!isSpellEmanationAuraRepresentation(mechanics)) {
    return { tag: "notRepresented" };
  }
  const [first, ...rest] = [
    ...spellEmanationAuraHeaderFailures(mechanics),
    ...spellEmanationAuraOperationFailures(mechanics.operations),
  ];
  if (first !== undefined) {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(
        [first, ...rest],
        spellEmanationAuraAdmissionIssue,
      ),
    };
  }
  const facts = {
    ...source.spellDefinitionRuleFacts,
    radiusFeet: movementFeet(SPELL_EMANATION_AURA_RADIUS_FEET),
  } satisfies SpellEmanationAuraMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "spellEmanationAura",
      facts,
      evidence: {
        consumed: [
          ...SPELL_EMANATION_AURA_CONSUMED_PATHS,
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (executionSource, ctx) =>
        admitSpellEmanationAura(executionSource, ctx, facts),
    },
  };
}

function discoverSpellEmanationAuraCastAct(
  _state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<SpellEmanationAuraSpellInvocation>,
): readonly BattleActDiscoveryCandidate[] {
  return [
    spellCastCandidate(
      invocation.actionCost === "bonusAction"
        ? "bonusActionSpell"
        : "actionSpell",
      actorId,
      invocation.sourceProcedureRef,
      [],
    ),
  ];
}

// The caster's aura replaces its earlier casting's, whose reported members
// don't carry over: the table reports the new aura's members.
function applySpellEmanationAuraEffect(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<SpellEmanationAuraSpellInvocation>,
): BattleState {
  const nextEffect = {
    kind: "spellEmanationAura" as const,
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
    expiresAt: invocation.expiresAt,
  } satisfies BattleSourcedEffectOccurrenceTemplate;
  const withAura = replaceTargetActiveEffect(
    state,
    actorId,
    (effect) =>
      effect.kind === "spellEmanationAura" &&
      effect.sourceProcedureRef === invocation.sourceProcedureRef,
    nextEffect,
  );
  return {
    ...withAura,
    emanationAuraMembers: withAura.emanationAuraMembers.filter(
      (entry) =>
        entry.originId !== actorId ||
        entry.auraRef !== invocation.sourceProcedureRef,
    ),
  };
}

function resolveSpellEmanationAura(
  input: SpellProcedureProfileResolveInput<SpellEmanationAuraSpellInvocation>,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!fillsBelongToSpellCastHoles(input.input.fills)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Emanation aura spells take no target, roll, damage, or save fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [input.actorId],
    castingResource: { kind: input.invocation.actionCost },
    applyEffect: (state) =>
      applySpellEmanationAuraEffect(state, input.actorId, input.invocation),
  });
}

const HitPointsRegainedSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("Integer"),
  Schema.brand("PositiveInteger"),
);

const SpellEmanationAuraMemberGrantSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("resistedDamageType"),
    damageType: DamageTypeSchema,
  }),
  Schema.Struct({ kind: Schema.Literal("hitPointMaximumProtection") }),
  Schema.Struct({
    kind: Schema.Literal("zeroHitPointTurnStartHealing"),
    hitPoints: HitPointsRegainedSchema,
  }),
]);

const SpellEmanationAuraInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("spellEmanationAura"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    actionCost: Schema.Literals(["magicAction", "bonusAction"]),
    targeting: Schema.Struct({
      kind: Schema.Literal("selfOriginEmanation"),
      radiusFeet: MovementFeet,
    }),
    memberGrants: Schema.NonEmptyArray(SpellEmanationAuraMemberGrantSchema),
    expiresAt: Schema.Struct({
      kind: Schema.Literal("concentration"),
      combatantId: CombatantIdSchema,
      durationTicks: ElapsedTimeTicksSchema,
    }),
    rangeFeet: MovementFeet,
    spellCombiningKey: SpellCombiningKeySchema,
  }),
);

export const spellEmanationAuraProfile: SpellProcedureDeclaration<
  "spellEmanationAura",
  SpellEmanationAuraSpellInvocation,
  SpellEmanationAuraMechanicsFacts,
  SpellEmanationAuraAdmissionIssue
> = {
  procedure: "spellEmanationAura",
  executionSchema: SpellEmanationAuraInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: spellEmanationAuraMechanicsAdmission,
  discoverCastAct: discoverSpellEmanationAuraCastAct,
  resolve: resolveSpellEmanationAura,
};
