// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-aura-of-life-emanation-aura spell.invocation-holy-aura-emanation-aura spell.invocation-conjure-minor-elementals-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// A Concentration aura in a self-origin Emanation that moves with its caster.
// The table reports the members, who gain the spell's grants while the spell
// lasts: Resistance to a damage type, a Hit Point maximum that can't be
// reduced, 1 Hit Point regained by a member that starts its turn with 0 Hit
// Points, Advantage on saving throws, Disadvantage on attack rolls against
// the member, a saving throw for an attacker of some creature types that
// hits the member with a melee attack roll, and extra damage of a type the
// caster picks for each attack when the caster hits the member.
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
//   - .references/srd-5.2.1/spells.md "Conjure Minor Elementals": Action;
//     Self; V, S; Concentration up to 10 minutes; 15-foot Emanation; any
//     attack you make deals an extra 2d8 damage when you hit a creature in
//     the Emanation, Acid, Cold, Fire, or Lightning (your choice when you
//     make the attack); +1d8 per slot level above 4.
//   - .references/srd-5.2.1/rules-glossary.md "Emanation [Area of Effect]":
//     it moves with its origin, which isn't in its area unless its creator
//     decides otherwise ("you and your allies" includes the caster; "creatures
//     of your choice" includes it when it chooses itself).
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { EffectAtom, SpellMechanics } from "@dnd/surface/surface/types";
import { attackOutcomeTriggerFiresOnlyFor } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { attackOutcomeTriggerForAuthoredTrigger } from "../../procedure-admission/attack-outcome-trigger.ts";
import { emanationAuraMembersWithout } from "../emanation-aura.ts";
import { supportedDamageAmountExpr } from "../spells-execution-facts.ts";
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
  SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES,
  type SpellEmanationAuraMemberGrant,
} from "../../procedure-execution/spell-procedure-execution.ts";
import {
  CreatureTypeSchema,
  DiceExprSchema,
} from "@dnd/surface/surface/schema";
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
import { currentTurnAnchor } from "../spell-casting-turn.ts";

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
type DamageAmount = Extract<EffectAtom, { readonly kind: "damage" }>["amount"];

type OriginAttackHitDamageGrant = Extract<
  SpellEmanationAuraMemberGrant,
  { readonly kind: "originAttackHitDamage" }
>;

// A grant as the record gives it: an attack's extra damage, whose dice the
// spell slot scales, is fixed only at casting.
type SpellEmanationAuraMemberGrantFact =
  | Exclude<
      SpellEmanationAuraMemberGrant,
      { readonly kind: "originAttackHitDamage" }
    >
  | {
      readonly kind: "originAttackHitDamage";
      readonly damage: {
        readonly amount: DamageAmount;
        readonly damageTypeChoices: OriginAttackHitDamageGrant["damage"]["damageTypeChoices"];
      };
    };

type SpellEmanationAuraMechanicsFacts = SpellProcedureMechanicsFacts & {
  readonly radiusFeet: MovementFeetType;
  readonly originRole: (typeof SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES)[number];
  readonly memberGrants: readonly [
    SpellEmanationAuraMemberGrantFact,
    ...SpellEmanationAuraMemberGrantFact[],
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
  readonly membersChosen: boolean;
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

// The aura's self-origin Emanation, with whether the caster chooses its
// members: a hole over a self-origin Emanation can only be that choice, since
// the area's origin and size are fixed, so the creatures in it are all that
// is left to choose.
function spellEmanationAuraArea(
  attachment: SpellEmanationAuraMechanics["attachment"],
): SpellEmanationAuraArea | undefined {
  const chosen = attachment.kind === "hole";
  const area = chosen ? attachment.value : attachment;
  const radiusFeet =
    area.kind === "area" ? fixedEmanationRadiusFeet(area) : undefined;
  return radiusFeet === undefined
    ? undefined
    : { radiusFeet, membersChosen: chosen };
}

// Whether the caster is a member: an aura over everyone in it that gives its
// members something includes its caster (Aura of Life's "you and your
// allies"); one over "creatures of your choice", a choice the table makes in
// the member reports, includes the caster when it chooses itself. An aura
// that makes its caster's hits on its members deal extra damage includes the
// caster only as its caster decides, as the glossary says of an Emanation's
// origin, which the table reports too (Conjure Minor Elementals).
function spellEmanationAuraOriginRole(
  area: SpellEmanationAuraArea,
  memberGrants: readonly SpellEmanationAuraMemberGrantFact[],
): (typeof SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES)[number] {
  return area.membersChosen ||
    memberGrants.some((grant) => grant.kind === "originAttackHitDamage")
    ? "reported"
    : "member";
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
): SpellEmanationAuraMemberGrantFact | undefined {
  return isPlainRollMode(effect, "advantage", "saving_throw") &&
    (effect.affects ?? "self_roll") === "self_roll"
    ? { kind: "savingThrowAdvantage" }
    : undefined;
}

// "Disadvantage on attack rolls against them" (Holy Aura).
function attackRollDisadvantageGrant(
  effect: RollModeEffect,
): SpellEmanationAuraMemberGrantFact | undefined {
  return isPlainRollMode(effect, "disadvantage", "attack_roll") &&
    effect.affects === "rolls_against_self"
    ? { kind: "attackRollDisadvantageAgainst" }
    : undefined;
}

function passiveMemberGrant(
  effect: SpellEmanationAuraEffect,
): SpellEmanationAuraMemberGrantFact | undefined {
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
): SpellEmanationAuraMemberGrantFact | undefined {
  const { predicate } = operation;
  const hitPoints =
    predicate?.kind === "at_hp_threshold" &&
    predicate.threshold === 0 &&
    predicate.comparison === "eq" &&
    operation.usageLimit === undefined &&
    operation.targetLimit === undefined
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
    effect.amount.expr.dice !== 0 ||
    [
      effect.amount.expr.spellcastingMod,
      effect.amount.expr.abilityModifier,
    ].some((modifier) => modifier !== undefined)
  ) {
    return undefined;
  }
  const hitPoints = effect.amount.expr.flat;
  return Schema.is(HitPointsRegainedSchema)(hitPoints)
    ? PositiveInteger(hitPoints)
    : undefined;
}

const isBattleCondition = Schema.is(BattleConditionSchema);

// "When a Fiend or an Undead hits an affected creature with a melee attack
// roll, the attacker must succeed on a Constitution saving throw or have the
// Blinded condition until the end of its next turn" (Holy Aura).
function meleeHitAttackerSaveGrant(
  operation: SpellEmanationAuraOperation,
): SpellEmanationAuraMemberGrantFact | undefined {
  const attackerCreatureTypes = meleeHitAttackerCreatureTypes(operation);
  const save = attackerSave(operation.effect);
  return attackerCreatureTypes === undefined || save === undefined
    ? undefined
    : { kind: "meleeHitAttackerSave", attackerCreatureTypes, ...save };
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
    operation.usageLimit === undefined &&
    operation.targetLimit === undefined
    ? trigger.attackerTypeFilter
    : undefined;
}

type MeleeHitAttackerSaveGrant = Extract<
  SpellEmanationAuraMemberGrant,
  { readonly kind: "meleeHitAttackerSave" }
>;

// The attacker's saving throw against the caster's spell save DC, on a
// failure having a condition until the end of its next turn, if the effect is
// such a saving throw.
function attackerSave(
  effect: SpellEmanationAuraEffect,
):
  | Pick<MeleeHitAttackerSaveGrant, "ability" | "failedSaveCondition">
  | undefined {
  if (effect.kind !== "save_gate" || effect.onFail.kind !== "apply_condition")
    return undefined;
  const onFail = effect.onFail;
  return effect.dc.kind === "caster_spell_save_dc" &&
    onFail.duration === "end_of_next_turn" &&
    effect.onSuccess.kind === "none" &&
    isBattleCondition(onFail.condition)
    ? { ability: effect.ability, failedSaveCondition: onFail.condition }
    : undefined;
}

// "Any attack you make deals an extra 2d8 damage when you hit a creature in
// the Emanation. This damage is Acid, Cold, Fire, or Lightning (your choice
// when you make the attack)" (Conjure Minor Elementals): the caster's hit on
// a creature, whatever the attack, with no other condition.
function originAttackHitDamageGrant(
  operation: SpellEmanationAuraOperation,
  level: number,
): SpellEmanationAuraMemberGrantFact | undefined {
  const damageTypeChoices = isCasterCreatureHitOperation(operation)
    ? attackHitDamageTypeChoices(operation.effect)
    : undefined;
  return damageTypeChoices === undefined ||
    operation.effect.kind !== "damage" ||
    !isSlotScaledDice(operation.effect.amount, level)
    ? undefined
    : {
        kind: "originAttackHitDamage",
        damage: { amount: operation.effect.amount, damageTypeChoices },
      };
}

const CASTER_CREATURE_HIT = { target: "creature" } as const;

// The caster's hit with any attack on a creature, every such hit.
function isCasterCreatureHitOperation(
  operation: SpellEmanationAuraOperation,
): boolean {
  const { trigger } = operation;
  if (
    trigger.kind !== "attack_outcome" ||
    operation.predicate !== undefined ||
    operation.usageLimit !== undefined ||
    operation.targetLimit !== undefined
  ) {
    return false;
  }
  const outcome = attackOutcomeTriggerForAuthoredTrigger(trigger);
  const [facets, ...others] = outcome.filter.anyOf;
  return (
    attackOutcomeTriggerFiresOnlyFor(
      outcome,
      "attackHit",
      CASTER_CREATURE_HIT,
    ) &&
    others.length === 0 &&
    Object.entries(facets).every(
      ([facet, value]) => value === undefined || facet === "target",
    )
  );
}

// The damage types the caster picks from for each attack: a choice the
// damage's type leaves open.
function attackHitDamageTypeChoices(
  effect: SpellEmanationAuraEffect,
): OriginAttackHitDamageGrant["damage"]["damageTypeChoices"] | undefined {
  if (effect.kind !== "damage" || typeof effect.damageType === "string") {
    return undefined;
  }
  const { damageType } = effect;
  const choice = damageType.kind === "hole" ? damageType.value : damageType;
  if (typeof choice === "string" || choice.kind !== "choice") return undefined;
  const [first, ...rest] = choice.options;
  return first === undefined ? undefined : [first, ...rest];
}

// Dice that grow by whole dice for each slot level above the spell's.
function isSlotScaledDice(amount: DamageAmount, level: number): boolean {
  if (amount.kind !== "linear_per_level") return false;
  return (
    amount.axis === "slot" &&
    amount.startingAtLevel === level &&
    amount.base.dice > 0 &&
    hasOnlyDice(amount)
  );
}

// Dice and nothing else: no flat or modifier term, and per level whole dice
// of the base's size.
function hasOnlyDice(
  amount: Extract<DamageAmount, { readonly kind: "linear_per_level" }>,
): boolean {
  const { base, perLevel } = amount;
  return (
    [
      base.flat,
      base.spellcastingMod,
      base.abilityModifier,
      perLevel?.flat,
      perLevel?.dieSize,
    ].every((modifier) => modifier === undefined) && (perLevel?.dice ?? 0) > 0
  );
}

// The grant one operation gives the aura's members, if it gives one the
// battle supports.
function spellEmanationAuraMemberGrant(
  operation: SpellEmanationAuraOperation,
  level: number,
): SpellEmanationAuraMemberGrantFact | undefined {
  if (operation.trigger.kind === "on_attached_turn_start") {
    return turnStartHealingGrant(operation);
  }
  if (operation.trigger.kind === "attack_outcome") {
    return originAttackHitDamageGrant(operation, level);
  }
  return isPassiveOperation(operation)
    ? passiveMemberGrant(operation.effect)
    : meleeHitAttackerSaveGrant(operation);
}

type SpellEmanationAuraShape = {
  readonly radiusFeet: number;
  readonly originRole: (typeof SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES)[number];
  readonly mechanics: SpellEmanationAuraMechanics;
  readonly memberGrants: readonly [
    SpellEmanationAuraMemberGrantFact,
    ...SpellEmanationAuraMemberGrantFact[],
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
  const grants = mechanics.operations.map((operation) =>
    spellEmanationAuraMemberGrant(operation, mechanics.level),
  );
  const [first, ...rest] = grants.flatMap((grant) => grant ?? []);
  return area === undefined || first === undefined || grants.includes(undefined)
    ? undefined
    : {
        radiusFeet: area.radiusFeet,
        originRole: spellEmanationAuraOriginRole(area, [first, ...rest]),
        mechanics,
        memberGrants: [first, ...rest],
      };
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
    (slot): readonly SpellEmanationAuraSpellInvocation[] => {
      const memberGrants = spellEmanationAuraMemberGrantsForSlot(
        facts,
        slot.spellLevel,
      );
      return Number(slot.spellLevel) < facts.level || memberGrants === undefined
        ? []
        : [
            {
              ...slot.facts,
              procedure: "spellEmanationAura",
              actionCost: spellAdmissionActionCost(ctx, "magicAction"),
              originRole: facts.originRole,
              targeting: {
                kind: "selfOriginEmanation",
                radiusFeet: facts.radiusFeet,
              },
              memberGrants,
              expiresAt: {
                kind: "concentration",
                combatantId: ctx.actor.combatantId,
                durationTicks: durationTicks.success,
              },
              rangeFeet: movementFeet(0),
            },
          ];
    },
  );
}

// The grants a casting at this slot level gives: an attack's extra damage
// with the dice the slot gives it.
function spellEmanationAuraMemberGrantsForSlot(
  facts: SpellEmanationAuraMechanicsFacts,
  slotLevel: SpellSlotLevel,
): SpellEmanationAuraSpellInvocation["memberGrants"] | undefined {
  const grants = facts.memberGrants.map((grant) =>
    grant.kind === "originAttackHitDamage"
      ? originAttackHitDamageForSlot(grant, facts.level, slotLevel)
      : grant,
  );
  const [first, ...rest] = grants.flatMap((grant) => grant ?? []);
  return first === undefined || grants.includes(undefined)
    ? undefined
    : [first, ...rest];
}

function originAttackHitDamageForSlot(
  grant: Extract<
    SpellEmanationAuraMemberGrantFact,
    { readonly kind: "originAttackHitDamage" }
  >,
  spellLevel: SpellEmanationAuraMechanicsFacts["level"],
  slotLevel: SpellSlotLevel,
): OriginAttackHitDamageGrant | undefined {
  const expr = supportedDamageAmountExpr({
    amount: grant.damage.amount,
    spellLevel,
    slotLevel,
  });
  return expr === null
    ? undefined
    : {
        kind: "originAttackHitDamage",
        damage: { expr, damageTypeChoices: grant.damage.damageTypeChoices },
      };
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
    originRole: shape.originRole,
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
    castOn: currentTurnAnchor(state),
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
    emanationAuraMembers: emanationAuraMembersWithout(withAura, {
      originId: actorId,
      auraRef: invocation.sourceProcedureRef,
    }),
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
  Schema.Struct({
    kind: Schema.Literal("originAttackHitDamage"),
    damage: Schema.Struct({
      expr: DiceExprSchema,
      damageTypeChoices: Schema.NonEmptyArray(DamageTypeSchema),
    }),
  }),
]);

const SpellEmanationAuraInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("spellEmanationAura"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    actionCost: Schema.Literals(["magicAction", "bonusAction"]),
    originRole: Schema.Literals(SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES),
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
