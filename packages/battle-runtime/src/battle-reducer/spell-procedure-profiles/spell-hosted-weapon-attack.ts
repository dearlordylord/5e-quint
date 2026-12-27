import type { AdmittedSpellFacts } from "./profile.ts";
import { isSpellEmanationTargetDamageTypeHoleId } from "../spell-emanation-target-damage.ts";
import {
  BATTLE_WITHOUT_AURAS,
  type CombatantConditionsBattle,
} from "../combatant-conditions.ts";
import { cantripSpellInvocationFacts } from "./profile.ts";
import { spellAdmissionActionCost } from "./profile.ts";
import { characterBattleLevel } from "../../character-class-level.ts";
import { optionalProperty } from "../../optional-property.ts";
import {
  ammunitionForAttackIsReady,
  spendAmmunitionForAcceptedAttack,
  weaponAttackAmmunitionOptions,
} from "../../battle-ammunition.ts";
import type { BattleSpellExecutionSource } from "../../battle-state-execution.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-hosted-weapon-attack magic-item.ammunition-bonus-template
import { DiceExprSchema } from "@dnd/surface/surface/schema";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.WEAPON_HOSTED_ATTACK_AND_RIDERS
//
// The spellHostedWeaponAttack Spell Procedure Profile: an action cantrip that
// hosts one existing proficient character weapon attack through the Magic
// action, replacing the attack/damage ability with the caster's spellcasting
// ability and adding spell damage at higher character levels.
//
// RAW anchors:
//   - SRD 5.2.1 Playing-the-Game "Attack Rolls": weapon attack rolls add
//     Proficiency Bonus when proficient, and features can replace the normal
//     Strength/Dexterity ability modifier.
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Attack Roll, Damage Type, and
//     Spell Invocation.

import {
  attackBonus,
  PositiveInteger,
  type CharacterLevel,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { weaponMatchesProficiency } from "@dnd/shared-algebras/weapon-proficiency-algebra";
import type {
  Attachment,
  DamageType,
  DiceAmount,
  DiceExpr,
  EffectAtom,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import { Match } from "effect";
import {
  attackExecutionAmmunitionMagicBonus,
  type BoundCharacterWeaponAttackActionOption,
} from "../../battle-action-options.ts";
import { WeaponMagicBonusSchema } from "../../character-weapon-execution-schema.ts";
import {
  type AttackSpellDamageAddition,
  type BattleActDiscoveryCandidate,
  type BattleExecutableSpellInvocation,
  type BattleResolutionResult,
  type BattleState,
  type CharacterBattleCreatureState,
  type SpellHostedWeaponAttackBonusDamageApplicability,
  type SpellHostedWeaponAttackInvocation,
} from "../../battle-state-execution.ts";
import { BattleObjectId, type CombatantId } from "../../identity.ts";
import { weaponAttackWithWeaponAttackDamageEnhancement } from "../attack-damage-apply.ts";
import { resolveSelectedAttackProcedure } from "../attack-main.ts";
import { isCharacterBattleCreatureState } from "../creature-state-execution.ts";
import { activeDruidWildShapeEffect } from "../druid-wild-shape.ts";
import { spellDamageTypeChoiceHole } from "../spells-damage-fills.ts";
import {
  sameStringSet,
  thresholdTierDamageExpr,
} from "../spells-execution-facts.ts";
import { loadoutHeldWeaponSlotIsUsable } from "../wild-shape-equipment.ts";
import { loadoutWeaponIsHeld } from "../character-effective-loadout.ts";
import { attackTargetHole } from "../hole-helpers.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "../battle-runtime-protocol.ts";
import { invalidResult } from "../result-helpers.ts";
import { spendSpellCastResources } from "../spells-resolve-resources.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";
import { Schema } from "effect";
import {
  AbilityModifier,
  AttackBonus,
  CantripSpellAccessSchema,
  DamageTypeSchema,
  CantripSpellInvocationResourceSchema,
} from "../codec-building-blocks.ts";
import {
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellMechanicsObjectHasOnlyKeys,
  spellProcedureNonEmpty,
  spellUniqueMechanicsIssues,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsEvidence,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import { currentTurnAnchor } from "../spell-casting-turn.ts";

type SpellHostedWeaponAttackResolveInput =
  SpellProcedureProfileResolveInput<SpellHostedWeaponAttackInvocation>;

type SpellHostedWeaponAttackEffect = Extract<
  EffectAtom,
  { readonly kind: "make_weapon_attack" }
>;
type SpellHostedWeaponAttackAuthoredBonusDamage = NonNullable<
  SpellHostedWeaponAttackEffect["bonusDamage"]
>;
type SpellHostedWeaponAttackDamageTypeChoices = NonNullable<
  SpellHostedWeaponAttackEffect["damageTypeChoice"]
>;
type SupportedSpellHostedWeaponAttackDamageTypeChoices =
  | readonly ["radiant", "weapon_normal"]
  | readonly ["weapon_normal", "radiant"];
type SpellHostedWeaponAttackMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SpellHostedWeaponAttackPhase = Extract<
  SpellHostedWeaponAttackMechanics["phases"][number],
  { readonly kind: "direct" }
>;
type SpellHostedWeaponAttackSelfAttachment = Extract<
  Attachment,
  { readonly kind: "self" }
>;
type SpellHostedWeaponAttackBonusAmount = Extract<
  DiceAmount,
  { readonly kind: "threshold_tiers" }
>;
type SpellHostedWeaponAttackBonusTier =
  SpellHostedWeaponAttackBonusAmount["tiers"][number];
type SpellHostedWeaponAttackBonusOverride =
  SpellHostedWeaponAttackBonusTier["override"];
type SpellHostedWeaponAttackBonusTierIndex = 0 | 1 | 2;
type SupportedSpellHostedWeaponAttackBonusTier<
  Index extends SpellHostedWeaponAttackBonusTierIndex,
> = SpellHostedWeaponAttackBonusTier & {
  readonly atLevel: (typeof SPELL_HOSTED_BONUS_DAMAGE_TIER_TABLE)[Index]["atLevel"];
  readonly override: SpellHostedWeaponAttackBonusOverride & {
    readonly dice: (typeof SPELL_HOSTED_BONUS_DAMAGE_TIER_TABLE)[Index]["dice"];
    readonly dieSize?: undefined;
    readonly flat?: undefined;
  };
};
type SupportedSpellHostedWeaponAttackBonusAmount =
  SpellHostedWeaponAttackBonusAmount & {
    readonly axis: "character";
    readonly base: DiceExpr & {
      readonly dice: 0;
      readonly dieSize: 6;
      readonly flat?: undefined;
      readonly spellcastingMod?: undefined;
      readonly abilityModifier?: undefined;
    };
    readonly tiers: readonly [
      SupportedSpellHostedWeaponAttackBonusTier<0>,
      SupportedSpellHostedWeaponAttackBonusTier<1>,
      SupportedSpellHostedWeaponAttackBonusTier<2>,
    ];
  };
type SupportedSpellHostedWeaponAttackBonusDamage = Omit<
  SpellHostedWeaponAttackAuthoredBonusDamage,
  "amount" | "damageType"
> & {
  readonly damageType: "radiant";
  readonly amount: SupportedSpellHostedWeaponAttackBonusAmount;
};
type SpellHostedWeaponAttackCastingTime = Extract<
  SpellHostedWeaponAttackMechanics["castingTime"],
  { readonly kind: "action" }
>;
type SpellHostedWeaponAttackRange = Extract<
  SpellMechanics["range"],
  { readonly kind: "self" }
>;
type SpellHostedWeaponAttackDuration = Extract<
  SpellMechanics["duration"],
  { readonly kind: "instantaneous" }
>;
const DAMAGE_TYPE_CHOICES = [
  "radiant",
  "weapon_normal",
] as const satisfies ReadonlyArray<
  SpellHostedWeaponAttackDamageTypeChoices[number]
>;
type SpellHostedWeaponAttackMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly damageTypeChoices: SupportedSpellHostedWeaponAttackDamageTypeChoices;
  readonly bonusDamage: SupportedSpellHostedWeaponAttackBonusDamage;
};

// oxlint-disable-next-line dnd/type-only-unused -- This module-private tuple is the canonical source for SpellHostedWeaponAttackFailedFact.
const SPELL_HOSTED_WEAPON_ATTACK_FAILED_FACTS = [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "castingTime",
  "phase",
  "phaseCount",
  "attachment",
  "weaponAttackEffect",
  "bonusDamage",
  "damageTypeChoice",
] as const;
type SpellHostedWeaponAttackFailedFact =
  (typeof SPELL_HOSTED_WEAPON_ATTACK_FAILED_FACTS)[number];
type SpellHostedWeaponAttackMechanicsIssue = {
  readonly failedFact: SpellHostedWeaponAttackFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};

const SPELL_HOSTED_PHASE_FIELDS = [
  "kind",
  "attachment",
  "effects",
  "mode",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackPhase>;
const SPELL_HOSTED_CASTING_TIME_FIELDS = [
  "kind",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackCastingTime>;
const SPELL_HOSTED_RANGE_FIELDS = ["kind"] as const satisfies ReadonlyArray<
  keyof SpellHostedWeaponAttackRange
>;
const SPELL_HOSTED_COMPONENT_FIELDS = [
  "v",
  "s",
  "m",
] as const satisfies ReadonlyArray<keyof SpellMechanics["components"]>;
const SPELL_HOSTED_DURATION_FIELDS = ["kind"] as const satisfies ReadonlyArray<
  keyof SpellHostedWeaponAttackDuration
>;
const SPELL_HOSTED_ROOT_FIELDS = [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "castingTime",
  "family",
  "phases",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackMechanics>;
const SPELL_HOSTED_SELF_ATTACHMENT_FIELDS = [
  "kind",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackSelfAttachment>;
const SPELL_HOSTED_EFFECT_FIELDS = [
  "kind",
  "weapon",
  "abilityOverride",
  "damageTypeChoice",
  "bonusDamage",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackEffect>;
const SPELL_HOSTED_BONUS_DAMAGE_FIELDS = [
  "damageType",
  "amount",
] as const satisfies ReadonlyArray<
  keyof SpellHostedWeaponAttackAuthoredBonusDamage
>;
const SPELL_HOSTED_BONUS_AMOUNT_FIELDS = [
  "kind",
  "axis",
  "base",
  "tiers",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackBonusAmount>;
const SPELL_HOSTED_BONUS_BASE_FIELDS = [
  "dice",
  "dieSize",
  "flat",
] as const satisfies ReadonlyArray<keyof DiceExpr>;
const SPELL_HOSTED_BONUS_TIER_FIELDS = [
  "atLevel",
  "override",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackBonusTier>;
const SPELL_HOSTED_BONUS_OVERRIDE_FIELDS = [
  "dice",
] as const satisfies ReadonlyArray<keyof SpellHostedWeaponAttackBonusOverride>;
const SPELL_HOSTED_BONUS_DAMAGE_TIER_TABLE = [
  { atLevel: 5, dice: 1 },
  { atLevel: 11, dice: 2 },
  { atLevel: 17, dice: 3 },
] as const;

function spellHostedWeaponAttackIssueResult(
  issue: SpellHostedWeaponAttackMechanicsIssue,
) {
  return {
    tag: "spellProcedureAdmissionIssue" as const,
    procedure: "spellHostedWeaponAttack" as const,
    failedFact: issue.failedFact,
    mechanicsPath: issue.mechanicsPath,
    message: `Unsupported spellHostedWeaponAttack mechanics fact: ${issue.failedFact}.`,
  };
}

function spellHostedWeaponAttackSemanticCandidate(
  mechanics: SpellMechanics,
): boolean {
  return (
    mechanics.family === "activation" &&
    mechanics.phases.some(
      (phase) =>
        phase.kind === "direct" &&
        phase.effects?.some(
          (effect) => effect.kind === "make_weapon_attack",
        ) === true,
    )
  );
}

function spellHostedWeaponAttackDistinctiveHeaderFallback(
  mechanics: SpellMechanics,
): boolean {
  return (
    mechanics.family === "activation" &&
    mechanics.level === 0 &&
    mechanics.castingTime.kind === "action" &&
    mechanics.range.kind === "self" &&
    mechanics.duration.kind === "instantaneous"
  );
}

function spellHostedWeaponAttackBonusTierIsCanonical<
  const Index extends SpellHostedWeaponAttackBonusTierIndex,
>(
  tier: SpellHostedWeaponAttackBonusTier | undefined,
  index: Index,
): tier is SupportedSpellHostedWeaponAttackBonusTier<Index> {
  const expected = SPELL_HOSTED_BONUS_DAMAGE_TIER_TABLE[index];
  return (
    tier !== undefined &&
    spellMechanicsObjectHasOnlyKeys(tier, SPELL_HOSTED_BONUS_TIER_FIELDS) &&
    spellMechanicsObjectHasOnlyKeys(
      tier.override,
      SPELL_HOSTED_BONUS_OVERRIDE_FIELDS,
    ) &&
    tier.atLevel === expected.atLevel &&
    tier.override.dice === expected.dice &&
    tier.override.dieSize === undefined &&
    tier.override.flat === undefined
  );
}

type SpellHostedWeaponAttackBonusAmountEnvelope =
  SpellHostedWeaponAttackBonusAmount & { readonly axis: "character" };

function spellHostedWeaponAttackBonusAmountEnvelopeIsCanonical(
  amount: DiceAmount,
): amount is SpellHostedWeaponAttackBonusAmountEnvelope {
  return (
    amount.kind === "threshold_tiers" &&
    spellMechanicsObjectHasOnlyKeys(amount, SPELL_HOSTED_BONUS_AMOUNT_FIELDS) &&
    amount.axis === "character" &&
    amount.tiers.length === SPELL_HOSTED_BONUS_DAMAGE_TIER_TABLE.length
  );
}

function spellHostedWeaponAttackBonusBaseIsCanonical(
  base: DiceExpr,
): base is SupportedSpellHostedWeaponAttackBonusAmount["base"] {
  return (
    spellMechanicsObjectHasOnlyKeys(base, SPELL_HOSTED_BONUS_BASE_FIELDS) &&
    base.dice === 0 &&
    base.dieSize === 6 &&
    base.flat === undefined &&
    base.spellcastingMod === undefined &&
    base.abilityModifier === undefined
  );
}

function spellHostedWeaponAttackBonusAmountIsCanonical(
  amount: DiceAmount,
): amount is SupportedSpellHostedWeaponAttackBonusAmount {
  if (!spellHostedWeaponAttackBonusAmountEnvelopeIsCanonical(amount)) {
    return false;
  }
  return (
    spellHostedWeaponAttackBonusBaseIsCanonical(amount.base) &&
    spellHostedWeaponAttackBonusTierIsCanonical(amount.tiers[0], 0) &&
    spellHostedWeaponAttackBonusTierIsCanonical(amount.tiers[1], 1) &&
    spellHostedWeaponAttackBonusTierIsCanonical(amount.tiers[2], 2)
  );
}

function spellHostedWeaponAttackBonusDamageFacts(
  bonusDamage: SpellHostedWeaponAttackAuthoredBonusDamage,
): SupportedSpellHostedWeaponAttackBonusDamage | undefined {
  return spellMechanicsObjectHasOnlyKeys(
    bonusDamage,
    SPELL_HOSTED_BONUS_DAMAGE_FIELDS,
  ) &&
    bonusDamage.damageType === "radiant" &&
    spellHostedWeaponAttackBonusAmountIsCanonical(bonusDamage.amount)
    ? {
        ...bonusDamage,
        damageType: bonusDamage.damageType,
        amount: bonusDamage.amount,
      }
    : undefined;
}

function spellHostedWeaponAttackEffectShapeIsSupported(
  effect: SpellHostedWeaponAttackEffect | undefined,
): effect is SpellHostedWeaponAttackEffect {
  return (
    effect !== undefined &&
    spellMechanicsObjectHasOnlyKeys(effect, SPELL_HOSTED_EFFECT_FIELDS) &&
    effect.weapon === "material_component" &&
    effect.abilityOverride === "spellcasting"
  );
}

function isSupportedSpellHostedWeaponAttackDamageTypeChoices(
  choices: SpellHostedWeaponAttackDamageTypeChoices,
): choices is SupportedSpellHostedWeaponAttackDamageTypeChoices {
  return sameStringSet(choices, DAMAGE_TYPE_CHOICES);
}

function spellHostedWeaponAttackDamageTypeChoices(
  effect: SpellHostedWeaponAttackEffect | undefined,
): SupportedSpellHostedWeaponAttackDamageTypeChoices | undefined {
  const choices = effect?.damageTypeChoice;
  return choices !== undefined &&
    isSupportedSpellHostedWeaponAttackDamageTypeChoices(choices)
    ? choices
    : undefined;
}

function spellHostedWeaponAttackSelfAttachmentIsSupported(
  attachment: Attachment | undefined,
): attachment is SpellHostedWeaponAttackSelfAttachment {
  return (
    attachment?.kind === "self" &&
    spellMechanicsObjectHasOnlyKeys(
      attachment,
      SPELL_HOSTED_SELF_ATTACHMENT_FIELDS,
    )
  );
}

function spellHostedWeaponAttackMechanicsEvidence(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  phaseIndex: number,
  effectIndex: number,
): SpellProcedureMechanicsEvidence {
  const phaseOrdinal = PositiveInteger(phaseIndex + 1);
  const consumed: [SpellMechanicsBranchPath, ...SpellMechanicsBranchPath[]] = [
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("family"),
    spellActivationPhasePath(phaseOrdinal),
    spellActivationAttachmentPath(phaseOrdinal),
    spellActivationEffectPath(phaseOrdinal, PositiveInteger(effectIndex + 1)),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
  return { consumed, unowned: [] };
}

type SpellHostedIssuePush = (
  failedFact: SpellHostedWeaponAttackFailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
) => void;

function spellHostedRepresentedMechanics(
  mechanics: SpellMechanics,
): Extract<SpellMechanics, { readonly family: "activation" }> | undefined {
  if (
    !spellHostedWeaponAttackSemanticCandidate(mechanics) &&
    !spellHostedWeaponAttackDistinctiveHeaderFallback(mechanics)
  )
    return undefined;
  return mechanics.family === "activation" ? mechanics : undefined;
}

type SpellHostedPhaseInspection = Readonly<{
  phaseIndex: number;
  inspectedPhaseIndex: number;
  phase:
    | Extract<
        Extract<
          SpellMechanics,
          { readonly family: "activation" }
        >["phases"][number],
        { readonly kind: "direct" }
      >
    | undefined;
  effectIndex: number;
}>;

function spellHostedPhaseInspection(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
): SpellHostedPhaseInspection {
  const phaseIndex = mechanics.phases.findIndex(
    (phase) =>
      phase.kind === "direct" &&
      phase.effects?.some((effect) => effect.kind === "make_weapon_attack") ===
        true,
  );
  const inspectedPhaseIndex = phaseIndex >= 0 ? phaseIndex : 0;
  const candidate = mechanics.phases[inspectedPhaseIndex];
  const phase = candidate?.kind === "direct" ? candidate : undefined;
  return {
    phaseIndex,
    inspectedPhaseIndex,
    phase,
    effectIndex:
      phase?.effects?.findIndex(
        (effect) => effect.kind === "make_weapon_attack",
      ) ?? -1,
  };
}

function inspectSpellHostedDefinition(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  push: SpellHostedIssuePush,
): void {
  if (mechanics.level !== 0) push("level", spellMechanicsHeaderPath("level"));
  if (!spellMechanicsObjectHasOnlyKeys(mechanics, SPELL_HOSTED_ROOT_FIELDS))
    push("phase", spellMechanicsHeaderPath("family"));
  if (mechanics.school !== "divination")
    push("school", spellMechanicsHeaderPath("school"));
}

function inspectSpellHostedEnvelope(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  push: SpellHostedIssuePush,
): void {
  if (
    mechanics.range.kind !== "self" ||
    !spellMechanicsObjectHasOnlyKeys(mechanics.range, SPELL_HOSTED_RANGE_FIELDS)
  )
    push("range", spellMechanicsHeaderPath("range"));
  if (
    mechanics.components.v !== false ||
    mechanics.components.s !== true ||
    typeof mechanics.components.m !== "string" ||
    !spellMechanicsObjectHasOnlyKeys(
      mechanics.components,
      SPELL_HOSTED_COMPONENT_FIELDS,
    )
  )
    push("components", spellMechanicsHeaderPath("components"));
}

function inspectSpellHostedTiming(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  push: SpellHostedIssuePush,
): void {
  if (
    mechanics.duration.kind !== "instantaneous" ||
    !spellMechanicsObjectHasOnlyKeys(
      mechanics.duration,
      SPELL_HOSTED_DURATION_FIELDS,
    )
  )
    push("duration", spellMechanicsHeaderPath("duration"));
  if (
    mechanics.castingTime.kind !== "action" ||
    mechanics.castingTime.ritual !== undefined ||
    !spellMechanicsObjectHasOnlyKeys(
      mechanics.castingTime,
      SPELL_HOSTED_CASTING_TIME_FIELDS,
    )
  )
    push("castingTime", spellMechanicsHeaderPath("castingTime"));
}

function inspectSpellHostedPhaseCount(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  phaseIndex: number,
  push: SpellHostedIssuePush,
): void {
  if (mechanics.phases.length === 1) return;
  for (const [index] of mechanics.phases.entries()) {
    if (index === phaseIndex) continue;
    push("phaseCount", spellActivationPhasePath(PositiveInteger(index + 1)));
  }
  if (mechanics.phases.length === 0)
    push("phaseCount", spellActivationPhasePath(PositiveInteger(1)));
}

function inspectSpellHostedPhase(
  inspection: SpellHostedPhaseInspection,
  push: SpellHostedIssuePush,
): void {
  const phaseOrdinal = PositiveInteger(inspection.inspectedPhaseIndex + 1);
  if (inspection.phaseIndex < 0 || inspection.phaseIndex !== 0)
    push("phase", spellActivationPhasePath(phaseOrdinal));
  const phase = inspection.phase;
  if (
    phase === undefined ||
    !spellMechanicsObjectHasOnlyKeys(phase, SPELL_HOSTED_PHASE_FIELDS) ||
    phase.mode !== undefined ||
    !spellHostedWeaponAttackSelfAttachmentIsSupported(phase.attachment)
  )
    push("attachment", spellActivationAttachmentPath(phaseOrdinal));
}

function inspectSpellHostedEffectCount(
  inspection: SpellHostedPhaseInspection,
  push: SpellHostedIssuePush,
): void {
  const effects = inspection.phase?.effects ?? [];
  const phaseOrdinal = PositiveInteger(inspection.inspectedPhaseIndex + 1);
  if (effects.length === 1) return;
  for (const [index] of effects.entries()) {
    if (index === inspection.effectIndex) continue;
    push(
      "weaponAttackEffect",
      spellActivationEffectPath(phaseOrdinal, PositiveInteger(index + 1)),
    );
  }
  if (effects.length === 0)
    push(
      "weaponAttackEffect",
      spellActivationEffectPath(phaseOrdinal, PositiveInteger(1)),
    );
}

function spellHostedEffectPath(
  inspection: SpellHostedPhaseInspection,
): SpellMechanicsBranchPath {
  return spellActivationEffectPath(
    PositiveInteger(inspection.inspectedPhaseIndex + 1),
    PositiveInteger(Math.max(1, inspection.effectIndex + 1)),
  );
}

type SpellHostedRequiredFacts =
  | {
      readonly tag: "supported";
      readonly damageTypeChoices: SupportedSpellHostedWeaponAttackDamageTypeChoices;
      readonly bonusDamage: SpellHostedWeaponAttackMechanicsFacts["bonusDamage"];
    }
  | {
      readonly tag: "unsupported";
      readonly failedFact:
        | "weaponAttackEffect"
        | "damageTypeChoice"
        | "bonusDamage";
    };

function spellHostedRequiredFacts(input: {
  readonly weaponEffect: SpellHostedWeaponAttackEffect | undefined;
  readonly effectShapeSupported: boolean;
  readonly damageTypeChoices:
    | SupportedSpellHostedWeaponAttackDamageTypeChoices
    | undefined;
  readonly bonusDamage:
    | SpellHostedWeaponAttackMechanicsFacts["bonusDamage"]
    | undefined;
}): SpellHostedRequiredFacts {
  if (input.weaponEffect === undefined || !input.effectShapeSupported)
    return { tag: "unsupported", failedFact: "weaponAttackEffect" };
  if (input.damageTypeChoices === undefined)
    return { tag: "unsupported", failedFact: "damageTypeChoice" };
  if (input.bonusDamage === undefined)
    return { tag: "unsupported", failedFact: "bonusDamage" };
  return {
    tag: "supported",
    damageTypeChoices: input.damageTypeChoices,
    bonusDamage: input.bonusDamage,
  };
}

type SpellHostedEffectInspection = Readonly<{
  weaponEffect: SpellHostedWeaponAttackEffect | undefined;
  effectShapeSupported: boolean;
  damageTypeChoices:
    | SupportedSpellHostedWeaponAttackDamageTypeChoices
    | undefined;
  bonusDamage: SpellHostedWeaponAttackMechanicsFacts["bonusDamage"] | undefined;
  effectPath: SpellMechanicsBranchPath;
}>;

function spellHostedEffectInspection(
  inspection: SpellHostedPhaseInspection,
): SpellHostedEffectInspection {
  const effect =
    inspection.phase !== undefined && inspection.effectIndex >= 0
      ? inspection.phase.effects?.[inspection.effectIndex]
      : undefined;
  const weaponEffect =
    effect?.kind === "make_weapon_attack" ? effect : undefined;
  return {
    weaponEffect,
    effectShapeSupported:
      spellHostedWeaponAttackEffectShapeIsSupported(weaponEffect),
    damageTypeChoices: spellHostedWeaponAttackDamageTypeChoices(weaponEffect),
    bonusDamage:
      weaponEffect?.bonusDamage === undefined
        ? undefined
        : spellHostedWeaponAttackBonusDamageFacts(weaponEffect.bonusDamage),
    effectPath: spellHostedEffectPath(inspection),
  };
}

function inspectSpellHostedEffectFacts(
  effect: SpellHostedEffectInspection,
  push: SpellHostedIssuePush,
): void {
  if (effect.weaponEffect === undefined || !effect.effectShapeSupported)
    push("weaponAttackEffect", effect.effectPath);
  if (effect.damageTypeChoices === undefined)
    push("damageTypeChoice", effect.effectPath);
  if (effect.bonusDamage === undefined) push("bonusDamage", effect.effectPath);
}

function spellHostedUnsupportedInspection(
  issues: readonly [
    SpellHostedWeaponAttackMechanicsIssue,
    ...SpellHostedWeaponAttackMechanicsIssue[],
  ],
) {
  const [first, ...rest] = issues.map(spellHostedWeaponAttackIssueResult);
  return { tag: "unsupported" as const, issues: [first, ...rest] as const };
}

function admitSpellHostedWeaponAttackMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "spellHostedWeaponAttack",
  SpellHostedWeaponAttackMechanicsFacts,
  SpellHostedWeaponAttackInvocation,
  ReturnType<typeof spellHostedWeaponAttackIssueResult>
> {
  const mechanics = spellHostedRepresentedMechanics(source.mechanics);
  if (mechanics === undefined) return { tag: "notRepresented" };
  const inspection = spellHostedPhaseInspection(mechanics);
  const effect = spellHostedEffectInspection(inspection);
  const issues: SpellHostedWeaponAttackMechanicsIssue[] = [];
  const push = (
    failedFact: SpellHostedWeaponAttackFailedFact,
    mechanicsPath: SpellMechanicsBranchPath,
  ) => issues.push({ failedFact, mechanicsPath });
  inspectSpellHostedDefinition(mechanics, push);
  inspectSpellHostedEnvelope(mechanics, push);
  inspectSpellHostedTiming(mechanics, push);
  inspectSpellHostedPhaseCount(mechanics, inspection.phaseIndex, push);
  inspectSpellHostedPhase(inspection, push);
  inspectSpellHostedEffectCount(inspection, push);
  inspectSpellHostedEffectFacts(effect, push);
  const uniqueIssues = spellProcedureNonEmpty(
    spellUniqueMechanicsIssues(issues),
  );
  if (uniqueIssues !== undefined)
    return spellHostedUnsupportedInspection(uniqueIssues);
  const required = spellHostedRequiredFacts({
    weaponEffect: effect.weaponEffect,
    effectShapeSupported: effect.effectShapeSupported,
    damageTypeChoices: effect.damageTypeChoices,
    bonusDamage: effect.bonusDamage,
  });
  if (required.tag === "unsupported") {
    return {
      tag: "unsupported",
      issues: [
        spellHostedWeaponAttackIssueResult({
          failedFact: required.failedFact,
          mechanicsPath: effect.effectPath,
        }),
      ],
    };
  }
  const facts = {
    ...source.spellDefinitionRuleFacts,
    damageTypeChoices: required.damageTypeChoices,
    bonusDamage: required.bonusDamage,
  } satisfies SpellHostedWeaponAttackMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "spellHostedWeaponAttack",
      facts,
      evidence: spellHostedWeaponAttackMechanicsEvidence(
        mechanics,
        inspection.inspectedPhaseIndex,
        inspection.effectIndex,
      ),
      admit: (executionSource, ctx) =>
        admitSpellHostedWeaponAttack(executionSource, ctx, facts),
    },
  };
}

function admitSpellHostedWeaponAttack(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: SpellHostedWeaponAttackMechanicsFacts,
): readonly SpellHostedWeaponAttackInvocation[] {
  const castingFacts = cantripSpellInvocationFacts(spell, ctx);
  if (castingFacts === null) return [];

  const actor = ctx.actor;
  if (
    !isCharacterBattleCreatureState(actor) ||
    actor.origin.spellcasting === undefined
  )
    return [];
  const characterLevel = characterBattleLevel(actor.origin.classLevels);
  const origin = actor.origin;
  const spellcasting = actor.origin.spellcasting;
  // Outside a battle no aura reaches the actor.
  return spellHostedWeaponAttacks(
    ctx.battle?.conditionFacts ?? BATTLE_WITHOUT_AURAS,
    actor,
  )
    .filter(({ attack }) =>
      origin.weaponProficiencies.some((proficiency) =>
        weaponMatchesProficiency(attack.weapon, proficiency),
      ),
    )
    .map(
      ({ objectId, attack }): SpellHostedWeaponAttackInvocation => ({
        ...castingFacts,
        procedure: "spellHostedWeaponAttack",

        actionCost: spellAdmissionActionCost(ctx, "magicAction"),
        componentWeapon: { objectId, attack },
        spellcastingAbilityModifier: ctx.castingSource.abilityModifier,
        attackBonus: attackBonus(
          Number(ctx.castingSource.abilityModifier) +
            Number(spellcasting.proficiencyBonus),
        ),
        damageTypeChoices: [
          ...new Set(
            facts.damageTypeChoices.map((choice) =>
              choice === "weapon_normal"
                ? attack.weapon.damage.damageType
                : "radiant",
            ),
          ),
        ],
        bonusDamage: spellHostedWeaponAttackBonusDamageApplicability(
          facts.bonusDamage,
          characterLevel,
        ),
      }),
    );
}

function spellHostedWeaponAttackBonusDamageApplicability(
  bonusDamage: SupportedSpellHostedWeaponAttackBonusDamage,
  characterLevel: CharacterLevel,
): SpellHostedWeaponAttackBonusDamageApplicability {
  const firstApplicableTier = bonusDamage.amount.tiers[0];
  return characterLevel < firstApplicableTier.atLevel
    ? { kind: "notApplicable" }
    : {
        kind: "applicable",
        damage: {
          expr: thresholdTierDamageExpr(bonusDamage.amount, characterLevel),
          damageType: bonusDamage.damageType,
        },
      };
}

function spellHostedWeaponAttacks(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
): readonly {
  readonly objectId: BattleObjectId;
  readonly attack: BoundCharacterWeaponAttackActionOption;
}[] {
  const origin = actor.origin;
  const activeWildShape = activeDruidWildShapeEffect(state, actor);
  return [
    ...(origin.attack === null ||
    (activeWildShape !== null &&
      !loadoutHeldWeaponSlotIsUsable({
        loadout: origin.selectedLoadout,
        activeWildShape,
        objectKind: "mainWeapon",
        itemId: origin.attack.weaponObjectId,
      }))
      ? []
      : [
          {
            objectId: origin.attack.weaponObjectId,
            attack: origin.attack,
          },
        ]),
    ...(origin.offHandAttack === undefined ||
    (activeWildShape !== null &&
      !loadoutHeldWeaponSlotIsUsable({
        loadout: origin.selectedLoadout,
        activeWildShape,
        objectKind: "offHandWeapon",
        itemId: origin.offHandAttack.weaponObjectId,
      }))
      ? []
      : [
          {
            objectId: origin.offHandAttack.weaponObjectId,
            attack: origin.offHandAttack,
          },
        ]),
  ]
    .filter(({ attack }) => attack.weapon.costGp >= 0.01)
    .flatMap(({ objectId, attack }) =>
      weaponAttackAmmunitionOptions(attack, actor.ammunitionStocks).map(
        (option) => ({ objectId, attack: option }),
      ),
    );
}

const byKind = Match.discriminator("kind");

function discoverSpellHostedWeaponAttackCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: import("../../battle-state-execution.ts").BattleExecutableSpellInvocation<SpellHostedWeaponAttackInvocation>,
): readonly BattleActDiscoveryCandidate[] {
  const componentWeapon = spellHostedWeaponAttackForExecution(
    state,
    actorId,
    invocation,
  );
  if (componentWeapon === undefined) {
    return [];
  }
  if (
    !ammunitionForAttackIsReady(
      state,
      state.combatants.get(actorId),
      componentWeapon.attack,
    )
  ) {
    return [];
  }
  const targetHole = attackTargetHole(state, actorId, componentWeapon.attack);
  return targetHole.choices.length === 0
    ? []
    : [
        {
          subject: {
            tag: "actionSpell",
            actorId,
            procedureRef: invocation.sourceProcedureRef,
            mode: { tag: "cast" },
          },
          initialHoles: [spellDamageTypeChoiceHole(invocation), targetHole],
        },
      ];
}

function resolveSpellHostedWeaponAttack(
  input: SpellHostedWeaponAttackResolveInput,
): BattleResolutionResult {
  const componentWeapon = spellHostedWeaponAttackForExecution(
    input.input.state,
    input.actorId,
    input.invocation,
  );
  if (componentWeapon === undefined) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Spell-hosted weapon attack component weapon is no longer available.",
    );
  }
  if (
    !ammunitionForAttackIsReady(
      input.input.state,
      input.input.state.combatants.get(input.actorId),
      componentWeapon.attack,
    )
  ) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Spell-hosted weapon attack requires matching ammunition and hands available to operate the weapon.",
    );
  }
  if (input.fillSet.damageTypeChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellDamageTypeChoiceHole(input.invocation),
    ]);
  }
  const selectedDamageType = input.fillSet.damageTypeChoice.value;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!input.invocation.damageTypeChoices.includes(selectedDamageType)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell-hosted weapon attack damage type must be Radiant or the selected weapon's normal damage type.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const attack = weaponAttackWithWeaponAttackDamageEnhancement(
    input.input.state,
    input.actorId,
    spellHostedWeaponAttack(
      input.invocation,
      componentWeapon.attack,
      selectedDamageType,
    ),
    componentWeapon.objectId,
  );
  // The spell's damage type and the table's facts for the window on its own
  // casting belong to the spell, not to the attack it makes; the damage type
  // of an Emanation's extra damage on the hit belongs to the attack.
  const attackFills = input.input.fills.filter(
    (fill) =>
      (fill.kind !== "damageTypeChoice" ||
        isSpellEmanationTargetDamageTypeHoleId(fill.holeId)) &&
      fill.holeId !== SPELL_CAST_REACTION_FACTS_HOLE_ID,
  );
  const hostedWeaponDamageAdditions =
    spellHostedWeaponAttackBonusDamageAdditions(
      input.input.state,
      input.invocation,
      input.actorId,
    );
  const {
    replayingInterruptedProcedure: _replayingInterruptedProcedure,
    handledInterruptTrigger: _handledInterruptTrigger,
    pendingAttackDamageReductions: _pendingAttackDamageReductions,
    ...baseInput
  } = input.input;
  const replayOptions = {
    ...(input.input.replayingInterruptedProcedure === undefined
      ? {}
      : {
          replayingInterruptedProcedure:
            input.input.replayingInterruptedProcedure,
        }),
    ...optionalProperty(
      "handledInterruptTrigger",
      input.input.handledInterruptTrigger,
    ),
    ...(input.input.pendingAttackDamageReductions === undefined
      ? {}
      : {
          pendingAttackDamageReductions:
            input.input.pendingAttackDamageReductions,
        }),
  };
  return resolveSelectedAttackProcedure(
    {
      ...baseInput,
      ...replayOptions,
      subject: baseInput.subject,
      fills: attackFills,
      ...optionalProperty(
        "hostedSpellDamageAdditions",
        hostedWeaponDamageAdditions,
      ),
    },
    attack,
    (state, actorId, acceptedAttack, timing) =>
      spendSpellCastResources({
        state:
          timing.kind === "acceptedAttack"
            ? spendAmmunitionForAcceptedAttack({
                state,
                actorId,
                attack: acceptedAttack,
                ...optionalProperty(
                  "metamagicApplications",
                  input.metamagicApplications,
                ),
              })
            : state,
        actorId,
        invocation: input.invocation,
        errorState: input.input.state,
        startConcentration: false,
      }),
  );
}

function spellHostedWeaponAttack(
  invocation: SpellHostedWeaponAttackResolveInput["invocation"],
  attack: BoundCharacterWeaponAttackActionOption,
  damageType: DamageType,
): BoundCharacterWeaponAttackActionOption {
  return {
    ...attack,
    abilityModifier: invocation.spellcastingAbilityModifier,
    attackBonus: invocation.attackBonus,
    damageAbilityModifier: invocation.spellcastingAbilityModifier,
    weapon: {
      ...attack.weapon,
      damage:
        attack.weapon.damage.damageType === damageType
          ? attack.weapon.damage
          : { ...attack.weapon.damage, damageType },
    },
  };
}

function spellHostedWeaponAttackForExecution(
  state: BattleState,
  actorId: CombatantId,
  {
    componentWeaponObjectId,
    ammunitionMagicBonus,
  }: BattleExecutableSpellInvocation<SpellHostedWeaponAttackInvocation>,
):
  | {
      readonly objectId: BattleObjectId;
      readonly attack: BoundCharacterWeaponAttackActionOption;
    }
  | undefined {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || !isCharacterBattleCreatureState(actor)) {
    return undefined;
  }
  return loadoutWeaponIsHeld(state, actorId, componentWeaponObjectId)
    ? spellHostedWeaponAttacks(state, actor).find(
        ({ objectId, attack }) =>
          objectId === componentWeaponObjectId &&
          attackExecutionAmmunitionMagicBonus(attack) === ammunitionMagicBonus,
      )
    : undefined;
}

function spellHostedWeaponAttackBonusDamageAdditions(
  state: BattleState,
  invocation: BattleExecutableSpellInvocation<SpellHostedWeaponAttackInvocation>,
  actorId: CombatantId,
): ReadonlyNonEmptyArray<AttackSpellDamageAddition> | undefined {
  return Match.value(invocation.bonusDamage).pipe(
    byKind("notApplicable", () => undefined),
    byKind(
      "applicable",
      ({ damage }): ReadonlyNonEmptyArray<AttackSpellDamageAddition> => [
        {
          kind: "attackSpellDamageAddition",
          sourceProcedure: "spellHostedWeaponAttack",
          sourceProcedureRef: invocation.sourceProcedureRef,
          sourceCombatantId: actorId,
          castOn: currentTurnAnchor(state),
          damage,
        },
      ],
    ),
    Match.exhaustive,
  );
}

export const SpellHostedWeaponAttackInvocationSchema =
  spellProcedureExecutionSchema(
    Schema.Struct({
      access: CantripSpellAccessSchema,
      resource: CantripSpellInvocationResourceSchema,
      procedure: Schema.Literal("spellHostedWeaponAttack"),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      actionCost: Schema.Literal("magicAction"),
      componentWeaponObjectId: BattleObjectId,
      ammunitionMagicBonus: Schema.optionalKey(WeaponMagicBonusSchema),
      spellcastingAbilityModifier: AbilityModifier,
      attackBonus: AttackBonus,
      damageTypeChoices: Schema.Array(DamageTypeSchema),
      bonusDamage: Schema.Union([
        Schema.Struct({ kind: Schema.Literal("notApplicable") }),
        Schema.Struct({
          kind: Schema.Literal("applicable"),
          damage: Schema.Struct({
            expr: DiceExprSchema,
            damageType: DamageTypeSchema,
          }),
        }),
      ]),
    }),
  );
export const spellHostedWeaponAttackProfile: SpellProcedureDeclaration<
  "spellHostedWeaponAttack",
  SpellHostedWeaponAttackInvocation,
  AdmittedSpellFacts<typeof admitSpellHostedWeaponAttackMechanics>
> = {
  procedure: "spellHostedWeaponAttack",
  executionSchema: SpellHostedWeaponAttackInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: admitSpellHostedWeaponAttackMechanics,
  discoverCastAct: discoverSpellHostedWeaponAttackCastAct,
  resolve: resolveSpellHostedWeaponAttack,
};
