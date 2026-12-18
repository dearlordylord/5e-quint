// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-aura-of-life-emanation-aura spell.invocation-holy-aura-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// A Concentration aura in a self-origin Emanation that moves with its caster.
// The table reports the members, who gain the spell's grants while the spell
// lasts: Resistance to a damage type, a Hit Point maximum that can't be
// reduced, 1 Hit Point regained by a member that starts its turn with 0 Hit
// Points, Advantage on saving throws, Disadvantage on attack rolls against
// the member, and a saving throw for an attacker of some creature types that
// hits the member with a melee attack roll.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Aura of Life": Action; Self; V;
//     Concentration up to 10 minutes; 30-foot Emanation; while in the aura,
//     you and your allies have Resistance to Necrotic damage and your Hit
//     Point maximums can't be reduced; an ally with 0 Hit Points that starts
//     its turn in the aura regains 1 Hit Point.
//   - .references/srd-5.2.1/spells.md "Holy Aura": Action; Self; V, S, M;
//     Concentration up to 1 minute; 30-foot Emanation; while in the aura,
//     creatures of your choice have Advantage on all saving throws, and other
//     creatures have Disadvantage on attack rolls against them; a Fiend or an
//     Undead that hits an affected creature with a melee attack roll must
//     succeed on a Constitution saving throw or have the Blinded condition
//     until the end of its next turn.
//   - .references/srd-5.2.1/rules-glossary.md "Emanation [Area of Effect]":
//     it moves with its origin, which isn't in its area unless its creator
//     decides otherwise ("you and your allies" includes the caster; "creatures
//     of your choice" includes it when it chooses itself).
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
import {
  SPELL_EMANATION_AURA_CASTER_MEMBERSHIPS,
  type SpellEmanationAuraCasterMembership,
  type SpellEmanationAuraMemberGrant,
} from "../../procedure-execution/spell-procedure-execution.ts";
import { CreatureTypeSchema } from "@dnd/surface/surface/schema";
import {
  AbilitySchema,
  BattleConditionSchema,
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

export const SPELL_EMANATION_AURA_FAILED_FACTS = [
  "castingTime",
  "duration",
  "durationTicks",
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
  readonly casterMembership: SpellEmanationAuraCasterMembership;
  readonly memberGrants: readonly [
    SpellEmanationAuraMemberGrant,
    ...SpellEmanationAuraMemberGrant[],
  ];
};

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

type SpellEmanationAuraArea = {
  readonly radiusFeet: number;
  readonly casterMembership: SpellEmanationAuraCasterMembership;
};

// The Emanation's size, when the spell gives it one fixed size.
function fixedEmanationRadiusFeet(
  area: SpellEmanationAuraAreaAttachment,
): number | undefined {
  return area.origin.kind === "self" &&
    area.shape.kind === "emanation" &&
    typeof area.shape.radiusFeet === "number" &&
    hasNoOtherAreaFacts(area)
    ? area.shape.radiusFeet
    : undefined;
}

// The aura's self-origin Emanation, with whether its caster is a member: an
// Emanation over everyone in it includes its caster (Aura of Life's "you and
// your allies"); one over "creatures of your choice", a choice the table makes
// in the member reports, includes the caster when it chooses itself.
function spellEmanationAuraArea(
  attachment: SpellEmanationAuraMechanics["attachment"],
): SpellEmanationAuraArea | undefined {
  const chosen = attachment.kind === "hole";
  const area = chosen ? attachment.value : attachment;
  const radiusFeet =
    area.kind === "area" ? fixedEmanationRadiusFeet(area) : undefined;
  return radiusFeet === undefined
    ? undefined
    : { radiusFeet, casterMembership: chosen ? "whenChosen" : "always" };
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

type SpellEmanationAuraEffect = SpellEmanationAuraOperation["effect"];
type RollModeEffect = Extract<
  SpellEmanationAuraEffect,
  { readonly kind: "modify_roll_advantage" }
>;

// Advantage or Disadvantage on one kind of roll, with no filter narrowing
// which rolls of that kind it reaches.
function isPlainRollMode(
  effect: RollModeEffect,
  mode: RollModeEffect["mode"],
  on: RollModeEffect["on"][number],
): boolean {
  return (
    effect.mode === mode &&
    effect.on.length === 1 &&
    effect.on[0] === on &&
    Object.keys(effect).every((key) => ROLL_MODE_PLAIN_KEYS.has(key))
  );
}

const ROLL_MODE_PLAIN_KEYS: ReadonlySet<string> = new Set([
  "kind",
  "mode",
  "on",
  "affects",
]);

// "Advantage on all saving throws" (Holy Aura).
function savingThrowAdvantageGrant(
  effect: RollModeEffect,
): SpellEmanationAuraMemberGrant | undefined {
  return isPlainRollMode(effect, "advantage", "saving_throw") &&
    (effect.affects ?? "self_roll") === "self_roll"
    ? { kind: "savingThrowAdvantage" }
    : undefined;
}

// "Disadvantage on attack rolls against them" (Holy Aura).
function attackRollDisadvantageGrant(
  effect: RollModeEffect,
): SpellEmanationAuraMemberGrant | undefined {
  return isPlainRollMode(effect, "disadvantage", "attack_roll") &&
    effect.affects === "rolls_against_self"
    ? { kind: "attackRollDisadvantageAgainst" }
    : undefined;
}

function passiveMemberGrant(
  effect: SpellEmanationAuraEffect,
): SpellEmanationAuraMemberGrant | undefined {
  if (effect.kind === "grant_resistance") {
    const { damageType, sourceFilter } = effect;
    return sourceFilter === undefined && typeof damageType === "string"
      ? { kind: "resistedDamageType", damageType }
      : undefined;
  }
  if (effect.kind === "block_max_hp_reduction") {
    return { kind: "hitPointMaximumProtection" };
  }
  return effect.kind === "modify_roll_advantage"
    ? (savingThrowAdvantageGrant(effect) ?? attackRollDisadvantageGrant(effect))
    : undefined;
}

// "If an ally with 0 Hit Points starts its turn in the aura, that ally
// regains 1 Hit Point" (Aura of Life).
function turnStartHealingGrant(
  operation: SpellEmanationAuraOperation,
): SpellEmanationAuraMemberGrant | undefined {
  const { predicate } = operation;
  const hitPoints =
    predicate?.kind === "at_hp_threshold" &&
    predicate.threshold === 0 &&
    predicate.comparison === "eq" &&
    operation.usageLimit === undefined
      ? fixedHealingHitPoints(operation.effect)
      : undefined;
  return hitPoints === undefined
    ? undefined
    : { kind: "zeroHitPointTurnStartHealing", hitPoints };
}

// The Hit Points a fixed healing of the member regains, if it is one.
function fixedHealingHitPoints(
  effect: SpellEmanationAuraOperation["effect"],
): PositiveInteger | undefined {
  if (
    effect.kind !== "heal_hp" ||
    effect.target !== "target_creature" ||
    effect.amount.kind !== "fixed" ||
    effect.amount.expr.dice !== 0
  ) {
    return undefined;
  }
  const hitPoints = effect.amount.expr.flat;
  return hitPoints !== undefined && Number.isInteger(hitPoints) && hitPoints > 0
    ? PositiveInteger(hitPoints)
    : undefined;
}

type SaveGateEffect = Extract<
  SpellEmanationAuraEffect,
  { readonly kind: "save_gate" }
>;

// The attacker's saving throw against the caster's spell save DC, on a
// failure having a condition until the end of its next turn.
const isBattleCondition = Schema.is(BattleConditionSchema);

function isAttackerSaveForCondition(effect: SaveGateEffect): boolean {
  return (
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onFail.kind === "apply_condition" &&
    effect.onFail.duration === "end_of_next_turn" &&
    effect.onSuccess.kind === "none"
  );
}

// "When a Fiend or an Undead hits an affected creature with a melee attack
// roll, the attacker must succeed on a Constitution saving throw or have the
// Blinded condition until the end of its next turn" (Holy Aura).
function meleeHitAttackerSaveGrant(
  operation: SpellEmanationAuraOperation,
): SpellEmanationAuraMemberGrant | undefined {
  const { effect } = operation;
  const attackerCreatureTypes = meleeHitAttackerCreatureTypes(operation);
  const failedSaveCondition = attackerSaveCondition(effect);
  return attackerCreatureTypes === undefined ||
    failedSaveCondition === undefined ||
    effect.kind !== "save_gate"
    ? undefined
    : {
        kind: "meleeHitAttackerSave",
        attackerCreatureTypes,
        ability: effect.ability,
        failedSaveCondition,
      };
}

// The creature types of the attackers whose melee hit on a member triggers
// the operation, if a melee hit by such an attacker alone triggers it.
function meleeHitAttackerCreatureTypes(
  operation: SpellEmanationAuraOperation,
): MeleeHitAttackerSaveGrant["attackerCreatureTypes"] | undefined {
  const { trigger } = operation;
  return trigger.kind === "on_attached_hit_by_attack_roll" &&
    trigger.attackKind === "melee" &&
    trigger.attackerWithinFeet === undefined &&
    operation.predicate === undefined &&
    operation.usageLimit === undefined
    ? trigger.attackerTypeFilter
    : undefined;
}

type MeleeHitAttackerSaveGrant = Extract<
  SpellEmanationAuraMemberGrant,
  { readonly kind: "meleeHitAttackerSave" }
>;

// The condition an attacker that fails the saving throw has, if the effect is
// such a saving throw.
function attackerSaveCondition(
  effect: SpellEmanationAuraOperation["effect"],
): MeleeHitAttackerSaveGrant["failedSaveCondition"] | undefined {
  return effect.kind === "save_gate" &&
    isAttackerSaveForCondition(effect) &&
    effect.onFail.kind === "apply_condition" &&
    isBattleCondition(effect.onFail.condition)
    ? effect.onFail.condition
    : undefined;
}

// The grant one operation gives the aura's members, if it gives one the
// battle supports.
function spellEmanationAuraMemberGrant(
  operation: SpellEmanationAuraOperation,
): SpellEmanationAuraMemberGrant | undefined {
  if (operation.trigger.kind === "on_attached_turn_start") {
    return turnStartHealingGrant(operation);
  }
  return isPassiveOperation(operation)
    ? passiveMemberGrant(operation.effect)
    : meleeHitAttackerSaveGrant(operation);
}

type SpellEmanationAuraShape = SpellEmanationAuraArea & {
  readonly mechanics: SpellEmanationAuraMechanics;
  readonly memberGrants: readonly [
    SpellEmanationAuraMemberGrant,
    ...SpellEmanationAuraMemberGrant[],
  ];
};

// A self-range ongoing spell in a self-origin Emanation, each of whose
// operations gives its members a grant the battle supports.
function spellEmanationAuraShape(
  mechanics: SpellMechanics,
): SpellEmanationAuraShape | undefined {
  if (
    mechanics.family !== "ongoing_effect" ||
    mechanics.range.kind !== "self"
  ) {
    return undefined;
  }
  const area = spellEmanationAuraArea(mechanics.attachment);
  const grants = mechanics.operations.map(spellEmanationAuraMemberGrant);
  const [first, ...rest] = grants.flatMap((grant) => grant ?? []);
  return area === undefined || first === undefined || grants.includes(undefined)
    ? undefined
    : { ...area, mechanics, memberGrants: [first, ...rest] };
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
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...failureIf(
      duration.kind === "concentration",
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

const SPELL_EMANATION_AURA_HEADER_PATHS = [
  spellMechanicsHeaderPath("level"),
  spellMechanicsHeaderPath("school"),
  spellMechanicsHeaderPath("range"),
  spellMechanicsHeaderPath("components"),
  spellMechanicsHeaderPath("duration"),
  spellMechanicsHeaderPath("castingTime"),
  spellMechanicsHeaderPath("family"),
  spellDurationValuePath(),
  spellOngoingAttachmentPath(),
] as const;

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
      Number(slot.spellLevel) < facts.level
        ? []
        : [
            {
              ...slot.facts,
              procedure: "spellEmanationAura",
              actionCost: spellAdmissionActionCost(ctx, "magicAction"),
              casterMembership: facts.casterMembership,
              targeting: {
                kind: "selfOriginEmanation",
                radiusFeet: facts.radiusFeet,
              },
              memberGrants: facts.memberGrants,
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
  const shape = spellEmanationAuraShape(source.mechanics);
  if (shape === undefined) {
    return { tag: "notRepresented" };
  }
  const { mechanics } = shape;
  const [first, ...rest] = spellEmanationAuraHeaderFailures(mechanics);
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
    radiusFeet: movementFeet(shape.radiusFeet),
    casterMembership: shape.casterMembership,
    memberGrants: shape.memberGrants,
  } satisfies SpellEmanationAuraMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "spellEmanationAura",
      facts,
      evidence: {
        consumed: [
          ...SPELL_EMANATION_AURA_HEADER_PATHS,
          ...mechanics.operations.flatMap((_, index) => [
            spellOngoingOperationPath(PositiveInteger(index + 1)),
            spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
          ]),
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
  Schema.Struct({ kind: Schema.Literal("savingThrowAdvantage") }),
  Schema.Struct({ kind: Schema.Literal("attackRollDisadvantageAgainst") }),
  Schema.Struct({
    kind: Schema.Literal("meleeHitAttackerSave"),
    attackerCreatureTypes: Schema.NonEmptyArray(CreatureTypeSchema),
    ability: AbilitySchema,
    failedSaveCondition: BattleConditionSchema,
  }),
]);

const SpellEmanationAuraInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("spellEmanationAura"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    actionCost: Schema.Literals(["magicAction", "bonusAction"]),
    casterMembership: Schema.Literals(SPELL_EMANATION_AURA_CASTER_MEMBERSHIPS),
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
  // A member grant whose saving throw the caster sets the DC of (Holy Aura's
  // attacker save) needs the caster's spell save DC.
  casterRequirements: (facts) => ({
    spellAttackBonus: "unused",
    spellSaveDc: facts.memberGrants.some(
      (grant) => grant.kind === "meleeHitAttackerSave",
    )
      ? "required"
      : "unused",
  }),
  admitMechanics: spellEmanationAuraMechanicsAdmission,
  discoverCastAct: discoverSpellEmanationAuraCastAct,
  resolve: resolveSpellEmanationAura,
};
