// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-use-count-resource
import {
  characterBuildFeatureUnitIds,
  computeTotalLevel,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Hp, characterLevel } from "@dnd/shared/types";
import { giantAncestryBenefitBattleRun } from "@dnd/surface/surface/mechanics-admission";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Match, Result } from "effect";

import { characterSheetProficiencyBonusForCharacterLevel } from "./ability-checks.ts";
import { characterSheetArmorClassState } from "./armor-class.ts";
import {
  projectCharacterSheetFeature,
  type CharacterSheetClassFeatureFacts,
  type CharacterSheetSpeciesTraitFacts,
} from "./character-feature-projection.ts";
import { characterSheetResources, spendOneUse } from "./resources.ts";
import {
  characterSheetIsIncapacitated,
  characterSheetIssue,
  getRequiredUnit,
  type CharacterSheet,
  type CharacterSheetIssue,
  type CharacterSheetResourceState,
  type SheetBuildHistory,
} from "./sheet-types.ts";

type SelfActivation = Extract<
  | CharacterSheetClassFeatureFacts["mechanics"]
  | CharacterSheetSpeciesTraitFacts["mechanics"],
  { readonly family: "activation" }
>;
type SelfActivationEffect = NonNullable<
  Extract<
    SelfActivation["phases"][number],
    { readonly kind: "direct" }
  >["effects"]
>[number];

// Effects that last until the feature ends and that the table tracks.
// Temporary Hit Points are the one benefit the sheet records.
const UNTRACKED_SELF_EFFECT_KINDS = [
  "grant_resistance",
  "modify_damage_numeric",
  "modify_roll_advantage",
  "modify_save_dc",
  "grant_speed",
  "modify_speed",
  "set_size_category",
  "grant_sense",
] as const satisfies readonly SelfActivationEffect["kind"][];

/** What the sheet does for a feature whose use it can spend. */
type SheetSpendableFeature = {
  readonly activation: SelfActivation;
  /** Whether it grants Temporary Hit Points equal to the Proficiency Bonus. */
  readonly grantsProficiencyBonusTemporaryHitPoints: boolean;
};

type SheetInCatalog = {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
};

/**
 * Spends one use of a limited-use feature that a character activates on
 * itself with a Bonus Action, such as Rage, Large Form or Cloud's Jaunt,
 * outside a battle. Its timed benefits, and where a teleport takes the
 * character, are the table's to track. Temporary Hit Points it grants replace
 * smaller ones (ASSUMPTIONS.md A178).
 */
export function spendCharacterSheetLimitedUse<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly unitId: UnitRecord["id"];
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const unit = getRequiredUnit(input.unitLibrary, input.unitId);
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  const feature = sheetSpendableFeature(unit.success);
  if (feature !== undefined) {
    return spendSelfActivationUse(input, unit.success, feature);
  }
  const choice = benefitChoice(input.sheet, unit.success);
  return choice === "teleport"
    ? spendBonusActionBenefitUse(input, unit.success)
    : characterSheetIssue(notSpendableMessage(unit.success.name, choice));
}

function notSpendableMessage(
  name: string,
  choice: Exclude<ReturnType<typeof benefitChoice>, "teleport">,
): string {
  return Match.value(choice).pipe(
    Match.when(
      "afterHit",
      () =>
        `${name} is used in a battle, when the character hits with an attack roll: the Character Sheet can't spend its uses outside one.`,
    ),
    Match.when(
      "damageTaken",
      () =>
        `${name} is used in a battle, as a Reaction to the rolled damage of a weapon or stat block attack that hits the character: the Character Sheet can't spend its uses outside one.`,
    ),
    Match.when(
      "retaliation",
      () =>
        `${name} is used in a battle, as a Reaction when a creature within 60 feet damages the character: the Character Sheet can't spend its uses outside one.`,
    ),
    Match.when(
      "notBenefitChoice",
      () => `${name} can't be used on the Character Sheet outside a battle.`,
    ),
    Match.exhaustive,
  );
}

function spendSelfActivationUse<History extends SheetBuildHistory>(
  input: SheetInCatalog & { readonly sheet: CharacterSheet<History> },
  unit: UnitRecord,
  feature: SheetSpendableFeature,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { name } = unit;
  const blocked = activationBlockedIssue(input, name, feature.activation);
  if (blocked !== undefined) return Result.fail(blocked);
  const resource = useCountResource(input, unit);
  if (Result.isFailure(resource)) return Result.fail(resource.failure);
  return Result.mapError(
    spendOneUse({
      sheet: input.sheet,
      resource: resource.success,
      name,
      temporaryHitPoints: grantedTemporaryHitPoints(input.sheet, feature),
    }),
    (issue) =>
      hasBattleOnlyCost(input, unit.id)
        ? {
            ...issue,
            message: `${issue.message} The Character Sheet can't take its other cost yet; a Battle can.`,
          }
        : issue,
  );
}

/** A chosen benefit that is a Bonus Action and changes nothing the sheet records, as Cloud's Jaunt. */
function spendBonusActionBenefitUse<History extends SheetBuildHistory>(
  input: SheetInCatalog & { readonly sheet: CharacterSheet<History> },
  unit: UnitRecord,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  if (characterSheetIsIncapacitated(input.sheet)) {
    return characterSheetIssue(incapacitatedMessage(unit.name));
  }
  const resource = useCountResource(input, unit);
  return Result.isFailure(resource)
    ? Result.fail(resource.failure)
    : spendOneUse({
        sheet: input.sheet,
        resource: resource.success,
        name: unit.name,
        temporaryHitPoints: Hp(0),
      });
}

function useCountResource(
  input: SheetInCatalog,
  unit: UnitRecord,
): Result.Result<
  Extract<CharacterSheetResourceState, { readonly tag: "useCountResource" }>,
  CharacterSheetIssue
> {
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const resource = resources.success.find(
    (candidate) =>
      candidate.tag === "useCountResource" && candidate.unitId === unit.id,
  );
  return resource?.tag === "useCountResource"
    ? Result.succeed(resource)
    : characterSheetIssue(`The Character Sheet has no uses of ${unit.name}.`);
}

function incapacitatedMessage(name: string): string {
  return `${name} needs a Bonus Action, which an Incapacitated character can't take.`;
}

/**
 * Whether another feature lets the character pay for this one differently once
 * its uses are gone, as Sorcery Incarnate does for Innate Sorcery.
 */
function hasBattleOnlyCost(
  { sheet, unitLibrary }: SheetInCatalog,
  unitId: UnitRecord["id"],
): boolean {
  return characterBuildFeatureUnitIds(sheet.build, unitLibrary).some((id) => {
    const owned = getRequiredUnit(unitLibrary, id);
    return (
      Result.isSuccess(owned) &&
      owned.success.kind === "class_feature" &&
      owned.success.mechanics.family === "feature_augment" &&
      owned.success.mechanics.featureUnitId === unitId &&
      owned.success.mechanics.additions.some(
        ({ kind }) => kind === "activation_alternate_cost",
      )
    );
  });
}

/**
 * Whether the trait is a choice of benefits, and whether a battle runs the one
 * the character chose, and how.
 */
function benefitChoice(
  sheet: CharacterSheet<SheetBuildHistory>,
  unit: UnitRecord,
): "notBenefitChoice" | ReturnType<typeof giantAncestryBenefitBattleRun> {
  const projection = projectCharacterSheetFeature(unit);
  if (
    projection.tag !== "readable" ||
    projection.value.kind !== "species_trait" ||
    projection.value.facts.mechanics.family !==
      "species_ancestry_benefit_choice"
  ) {
    return "notBenefitChoice";
  }
  const benefitId = sheet.build.speciesChoiceFacts?.giantAncestry?.benefitId;
  const chosen = projection.value.facts.mechanics.options.find(
    (option) => option.id === benefitId,
  );
  return chosen === undefined
    ? "notBenefitChoice"
    : giantAncestryBenefitBattleRun(chosen);
}

function sheetSpendableFeature(
  unit: UnitRecord,
): SheetSpendableFeature | undefined {
  const projection = projectCharacterSheetFeature(unit);
  if (
    projection.tag !== "readable" ||
    (projection.value.kind !== "class_feature" &&
      projection.value.kind !== "species_trait")
  ) {
    return undefined;
  }
  const { mechanics } = projection.value.facts;
  if (mechanics.family !== "activation") return undefined;
  const effects = bonusActionSelfEffects(mechanics);
  return effects?.every(isSheetSpendableSelfEffect) === true
    ? {
        activation: mechanics,
        grantsProficiencyBonusTemporaryHitPoints: effects.some(
          isProficiencyBonusTemporaryHitPoints,
        ),
      }
    : undefined;
}

/** What a limited-use Bonus Action does to its own user, if it only does that. */
function bonusActionSelfEffects(
  activation: SelfActivation,
): readonly SelfActivationEffect[] | undefined {
  if (
    activation.resource?.kind !== "use_count" ||
    activation.activationCost.kind !== "bonus_action"
  ) {
    return undefined;
  }
  const effects: SelfActivationEffect[] = [];
  for (const phase of activation.phases) {
    if (
      phase.kind !== "direct" ||
      phase.attachment.kind !== "self" ||
      phase.effects === undefined
    ) {
      return undefined;
    }
    effects.push(...phase.effects);
  }
  return effects;
}

function isSheetSpendableSelfEffect(effect: SelfActivationEffect): boolean {
  return (
    UNTRACKED_SELF_EFFECT_KINDS.some((kind) => kind === effect.kind) ||
    isProficiencyBonusTemporaryHitPoints(effect)
  );
}

function isProficiencyBonusTemporaryHitPoints(
  effect: SelfActivationEffect,
): boolean {
  return (
    effect.kind === "grant_temp_hp" &&
    effect.amount.kind === "proficiency_bonus"
  );
}

function activationBlockedIssue(
  input: SheetInCatalog,
  name: string,
  activation: SelfActivation,
): CharacterSheetIssue | undefined {
  return characterSheetIsIncapacitated(input.sheet)
    ? { tag: "characterSheetIssue", message: incapacitatedMessage(name) }
    : forbiddenArmorIssue(input, name, activation);
}

function forbiddenArmorIssue(
  input: SheetInCatalog,
  name: string,
  activation: SelfActivation,
): CharacterSheetIssue | undefined {
  const forbiddenArmor =
    activation.ongoingFeature?.lifecycle.earlyEndArmorCategories ?? [];
  if (forbiddenArmor.length === 0) return undefined;
  const armorClass = characterSheetArmorClassState({
    build: input.sheet.build,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(armorClass)) return armorClass.failure;
  const { base } = armorClass.success;
  return base.kind === "armor" &&
    forbiddenArmor.some((category) => category === base.category)
    ? {
        tag: "characterSheetIssue",
        message: `${name} can't be used while wearing ${base.category} armor.`,
      }
    : undefined;
}

function grantedTemporaryHitPoints(
  sheet: CharacterSheet<SheetBuildHistory>,
  { grantsProficiencyBonusTemporaryHitPoints }: SheetSpendableFeature,
): Hp {
  return Hp(
    grantsProficiencyBonusTemporaryHitPoints
      ? characterSheetProficiencyBonusForCharacterLevel(
          characterLevel(computeTotalLevel(sheet.build.progression)),
        )
      : 0,
  );
}
