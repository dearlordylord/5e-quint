import {
  computeTotalLevel,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  applyCondition,
  EMPTY_CONDITION_STATE,
  isIncapacitated,
} from "@dnd/shared-algebras/conditions-algebra";
import { Hp, characterLevel, resourceCount } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";

import { characterSheetProficiencyBonusForCharacterLevel } from "./ability-checks.ts";
import { characterSheetArmorClassState } from "./armor-class.ts";
import {
  projectCharacterSheetFeature,
  type CharacterSheetClassFeatureFacts,
  type CharacterSheetSpeciesTraitFacts,
} from "./character-feature-projection.ts";
import {
  characterSheetResources,
  replaceUseCountResourceExpenditure,
} from "./resources.ts";
import {
  characterSheetIssue,
  getRequiredUnit,
  type CharacterSheet,
  type CharacterSheetIssue,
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

// Effects that last until the feature ends and that the sheet does not keep.
// Temporary Hit Points are the one benefit the sheet records.
const UNTRACKED_SELF_EFFECT_KINDS = [
  "grant_resistance",
  "modify_damage_numeric",
  "modify_roll_advantage",
  "modify_save_dc",
  "grant_speed",
  "modify_speed",
  "set_size_category",
] as const satisfies readonly SelfActivationEffect["kind"][];

/**
 * Spends one use of a limited-use feature that a character activates on
 * itself with a Bonus Action, such as Rage or Large Form, outside a battle.
 * Its timed benefits are the table's to track. Temporary Hit Points it grants
 * replace smaller ones (ASSUMPTIONS.md A178).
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
  const activation = selfBonusActionActivation(unit.success);
  if (activation === undefined) {
    return characterSheetIssue(
      `${unit.success.name} can't be used on the Character Sheet outside a battle.`,
    );
  }
  const blocked = activationBlockedIssue(input, unit.success.name, activation);
  if (blocked !== undefined) return Result.fail(blocked);
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const resource = resources.success.find(
    (candidate) =>
      candidate.tag === "useCountResource" &&
      candidate.unitId === unit.success.id,
  );
  if (resource === undefined) {
    return characterSheetIssue(
      `The Character Sheet has no uses of ${unit.success.name}.`,
    );
  }
  if (resource.expended + resourceCount(1) > resource.count) {
    return characterSheetIssue(`${unit.success.name} has no remaining uses.`);
  }
  return Result.succeed({
    ...input.sheet,
    hitPoints: withTemporaryHitPoints(
      input.sheet.hitPoints,
      grantedTemporaryHitPoints(input.sheet, activation),
    ),
    resourceExpenditures: replaceUseCountResourceExpenditure({
      expenditures: input.sheet.resourceExpenditures,
      unitId: unit.success.id,
      expended: resourceCount(resource.expended + resourceCount(1)),
    }),
  });
}

function selfBonusActionActivation(
  unit: UnitRecord,
): SelfActivation | undefined {
  const projection = projectCharacterSheetFeature(unit);
  if (
    projection.tag !== "readable" ||
    (projection.value.kind !== "class_feature" &&
      projection.value.kind !== "species_trait")
  ) {
    return undefined;
  }
  const { mechanics } = projection.value.facts;
  return mechanics.family === "activation" && isSheetSpendable(mechanics)
    ? mechanics
    : undefined;
}

function isSheetSpendable(activation: SelfActivation): boolean {
  return (
    activation.resource?.kind === "use_count" &&
    activation.activationCost.kind === "bonus_action" &&
    activation.phases.every(
      (phase) =>
        phase.kind === "direct" &&
        phase.attachment.kind === "self" &&
        phase.effects !== undefined &&
        phase.effects.every(isSheetSpendableSelfEffect),
    )
  );
}

function isSheetSpendableSelfEffect(effect: SelfActivationEffect): boolean {
  return (
    UNTRACKED_SELF_EFFECT_KINDS.some((kind) => kind === effect.kind) ||
    (effect.kind === "grant_temp_hp" &&
      effect.amount.kind === "proficiency_bonus")
  );
}

function activationBlockedIssue(
  input: {
    readonly sheet: CharacterSheet<SheetBuildHistory>;
    readonly unitLibrary: UnitCatalog;
  },
  name: string,
  activation: SelfActivation,
): CharacterSheetIssue | undefined {
  const conditions = input.sheet.conditions.reduce(
    (state, condition) => applyCondition(state, condition),
    EMPTY_CONDITION_STATE,
  );
  if (input.sheet.hitPoints.tag !== "positive" || isIncapacitated(conditions)) {
    return {
      tag: "characterSheetIssue",
      message: `${name} needs a Bonus Action, which an Incapacitated character can't take.`,
    };
  }
  return forbiddenArmorIssue(input, name, activation);
}

function forbiddenArmorIssue(
  input: {
    readonly sheet: CharacterSheet<SheetBuildHistory>;
    readonly unitLibrary: UnitCatalog;
  },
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
  activation: SelfActivation,
): number {
  const grantsTemporaryHitPoints = activation.phases.some(
    (phase) =>
      phase.kind === "direct" &&
      (phase.effects ?? []).some((effect) => effect.kind === "grant_temp_hp"),
  );
  return grantsTemporaryHitPoints
    ? characterSheetProficiencyBonusForCharacterLevel(
        characterLevel(computeTotalLevel(sheet.build.progression)),
      )
    : 0;
}

function withTemporaryHitPoints(
  hitPoints: CharacterSheet<SheetBuildHistory>["hitPoints"],
  granted: number,
): CharacterSheet<SheetBuildHistory>["hitPoints"] {
  return hitPoints.tempHp >= granted
    ? hitPoints
    : { ...hitPoints, tempHp: Hp(granted) };
}
