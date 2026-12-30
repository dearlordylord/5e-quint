// KERNEL-COVERAGE: runtime-owner SHEET.ARMOR_CLASS.BASE_FORMULA_CHOICE
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.armor-class-base-formula
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-armor-class-bonus
import {
  characterBuildAbilityScoresInEffect,
  characterBuildArmorTraining,
  characterBuildFeatureUnitIds,
  characterBuildWornItemIssueMessage,
  characterBuildWornItems,
  characterCreationIssueMessage,
  characterEquipmentItemSourceFromId,
  loadoutItemIsAttuned,
  unattunedTemplateMagic,
  type CharacterBuildProjection,
  type CharacterEquipmentItemId,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  abilityModifier,
  armorClass,
  armorClassDelta,
  currentArmorClass,
  defaultArmorClassState,
  defaultUnarmoredArmorClassBase,
  loadoutHandUses,
  zeroAbilityModifiers,
  type ArmorClassBaseSource,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import type {
  ArmorMagic,
  HeldArmorMagic,
  UnattunedTemplateMagic,
} from "@dnd/shared-algebras/armor-magic-algebra";
import { wornItemArmorClassBonuses } from "@dnd/shared-algebras/worn-item-algebra";
import { abilityScoreToMod } from "@dnd/shared-algebras/ability-score-algebra";
import type {
  ClassFeatureComponentMechanics,
  EquipmentPredicate,
  AuthoredUnitFacts,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { passiveArmorClassBonusProfileForUnit } from "@dnd/surface/surface/passive-armor-class-bonus";
import {
  magicTemplateVariantIssueMessage,
  resolveMagicTemplateVariant,
  type MagicTemplateBaseItemRecord,
  type MagicTemplateVariantResolution,
} from "@dnd/surface/surface/unit-catalog-core";
import { Result, Option, Schema } from "effect";
import { AbilityScore } from "@dnd/shared/types";

import {
  admitArmorMagicTemplateVariant,
  admitShieldMagicTemplateVariant,
} from "./armor-magic-template.ts";
import {
  projectCharacterSheetClassFeature,
  type CharacterSheetClassFeatureFacts,
} from "./character-feature-projection.ts";
import {
  projectCharacterSheetEquipmentDefinition,
  type CharacterSheetArmorDefinitionFacts,
  type CharacterSheetEquipmentDefinitionProjection,
  type CharacterSheetShieldDefinitionFacts,
} from "./equipment-definition-projection.ts";

import {
  characterSheetIssue,
  getRequiredUnit,
  type CharacterSheetArmorClassBaseChoice,
  type CharacterSheetArmorClassProjection,
  type CharacterSheetArmorClassStateInput,
  type CharacterSheetIssue,
} from "./sheet-types.ts";

const CHARACTER_SHEET_ARMOR_CLASS_ROUTE = [
  {
    kind: "retainCharacterSheetSelectedReferences",
    subject: "selectedReferenceProjection",
    owner: "selectedReference",
  },
  {
    kind: "projectCharacterSheetFacts",
    subject: "armorClassProjection",
    owner: "buildProjection",
  },
] as const satisfies CharacterSheetArmorClassProjection["qRoute"];

export function characterSheetArmorClassState(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<ArmorClassState, CharacterSheetIssue> {
  const { build, unitLibrary } = input;
  const loadout = build.equipment.loadout;
  const defaultState = defaultArmorClassState();
  const armorTraining = characterBuildArmorTraining(build, unitLibrary);
  /* v8 ignore start -- @preserve -- Armor training failure means the parsed build and Unit catalog no longer correlate. */
  if (Result.isFailure(armorTraining)) {
    return characterSheetIssue(
      armorTraining.failure.map(characterCreationIssueMessage).join("; "),
    );
  }
  /* v8 ignore stop -- @preserve */

  const equipment = selectedLoadoutEquipment(input);
  if (Result.isFailure(equipment)) {
    return Result.fail(equipment.failure);
  }
  const { armor, shield } = equipment.success;

  const wornItems = characterBuildWornItems({
    equipment: build.equipment,
    unitLibrary,
  });
  if (Result.isFailure(wornItems))
    return characterSheetIssue(
      wornItems.failure.map(characterBuildWornItemIssueMessage).join(" "),
    );

  const base = selectedArmorClassBase(input, armor?.facts, shield?.facts);
  /* v8 ignore next -- @preserve -- Base selection rejection is malformed stored choice or build/catalog input. */
  if (Result.isFailure(base)) return Result.fail(base.failure);

  return Result.map(selectedFeatBonuses(input), (featBonuses) => ({
    ...defaultState,
    abilityModifiers: characterSheetAbilityModifiers(
      characterBuildAbilityScoresInEffect(build, unitLibrary),
    ),
    base: base.success,
    bonuses: [
      ...selectedArmorMagicBonuses(armor),
      ...selectedShieldBonuses(shield),
      ...wornItems.success.flatMap(wornItemArmorClassBonuses),
      ...featBonuses,
    ],
    armorTraining: new Set(armorTraining.success),
    ...loadoutHandUses({
      holdsShield: shield !== undefined,
      holdsOffHandWeapon: loadout.offHandWeapon != null,
      mainWeaponGrip: loadout.weapon?.grip,
    }),
  }));
}

type SelectedArmor = {
  readonly facts: CharacterSheetArmorDefinitionFacts;
  /** Undefined for nonmagical armor. */
  readonly magic: ArmorMagic | undefined;
};

type SelectedShield = {
  readonly unitId: UnitRecord["id"];
  readonly facts: CharacterSheetShieldDefinitionFacts;
  /** Undefined for a nonmagical Shield. */
  readonly magic: HeldArmorMagic | undefined;
};

type SelectedLoadoutEquipment = {
  readonly armor: SelectedArmor | undefined;
  readonly shield: SelectedShield | undefined;
};

function selectedLoadoutEquipment({
  build,
  unitLibrary,
}: CharacterSheetArmorClassStateInput): Result.Result<
  SelectedLoadoutEquipment,
  CharacterSheetIssue
> {
  const { armor, shield } = build.equipment.loadout;
  return Result.gen(function* () {
    return {
      armor:
        armor == null
          ? undefined
          : yield* selectedArmor(armor, {
              unitLibrary,
              attuned: loadoutItemIsAttuned(build.equipment, "armor"),
            }),
      shield:
        shield == null
          ? undefined
          : yield* selectedShield(shield, {
              unitLibrary,
              attuned: loadoutItemIsAttuned(build.equipment, "shield"),
            }),
    };
  });
}

type SelectedItemContext = {
  readonly unitLibrary: UnitCatalog;
  /** Whether the character is attuned to the selected item. */
  readonly attuned: boolean;
};

function selectedArmor(
  itemId: CharacterEquipmentItemId,
  { unitLibrary, attuned }: SelectedItemContext,
): Result.Result<SelectedArmor, CharacterSheetIssue> {
  return Result.gen(function* () {
    const { unit, definition, magicVariantId } = yield* selectedEquipmentItem(
      itemId,
      unitLibrary,
    );
    if (unit.kind !== "armor" || definition.kind !== "armor")
      return yield* characterSheetIssue(
        "The selected armor loadout root must project armor facts.",
      );
    return {
      facts: definition.facts,
      magic: yield* selectedItemMagic({
        item: unit,
        variantId: magicVariantId,
        unitCatalog: unitLibrary,
        attuned,
        admit: admitArmorMagicTemplateVariant,
      }),
    };
  });
}

function selectedShield(
  itemId: CharacterEquipmentItemId,
  { unitLibrary, attuned }: SelectedItemContext,
): Result.Result<SelectedShield, CharacterSheetIssue> {
  return Result.gen(function* () {
    const { unit, definition, magicVariantId } = yield* selectedEquipmentItem(
      itemId,
      unitLibrary,
    );
    if (unit.kind !== "shield" || definition.kind !== "shield")
      return yield* characterSheetIssue(
        "The selected shield loadout root must project shield facts.",
      );
    return {
      unitId: unit.id,
      facts: definition.facts,
      magic: yield* selectedItemMagic({
        item: unit,
        variantId: magicVariantId,
        unitCatalog: unitLibrary,
        attuned,
        admit: admitShieldMagicTemplateVariant,
      }),
    };
  });
}

type SelectedEquipmentItem = {
  readonly unit: AuthoredUnitFacts;
  readonly definition: CharacterSheetEquipmentDefinitionProjection;
  readonly magicVariantId: string | undefined;
};

function selectedEquipmentItem(
  itemId: CharacterEquipmentItemId,
  unitLibrary: UnitCatalog,
): Result.Result<SelectedEquipmentItem, CharacterSheetIssue> {
  return Result.gen(function* () {
    const { unitId, magicVariantId } =
      characterEquipmentItemSourceFromId(itemId);
    const unit = yield* getRequiredUnit(unitLibrary, unitId);
    const definition = yield* selectedEquipmentDefinition(unit);
    return { unit, definition, magicVariantId };
  });
}

/**
 * The item's magic, or undefined for an item that names no magic variant.
 * Magic that waits for Attunement does nothing, so its mechanics aren't read.
 */
function selectedItemMagic<Magic extends ArmorMagic | HeldArmorMagic>(input: {
  readonly item: MagicTemplateBaseItemRecord;
  readonly variantId: string | undefined;
  readonly unitCatalog: UnitCatalog;
  readonly attuned: boolean;
  readonly admit: (
    variant: MagicTemplateVariantResolution,
  ) => Result.Result<Magic, string>;
}): Result.Result<
  Magic | UnattunedTemplateMagic | undefined,
  CharacterSheetIssue
> {
  const { item, variantId, unitCatalog, attuned, admit } = input;
  if (variantId === undefined) return Result.succeed(undefined);
  const resolved = resolveMagicTemplateVariant({
    item,
    variantId,
    unitCatalog,
  });
  if (Result.isFailure(resolved))
    return characterSheetIssue(
      magicTemplateVariantIssueMessage(resolved.failure),
    );
  const unattuned = unattunedTemplateMagic(resolved.success, attuned);
  return unattuned === undefined
    ? orCharacterSheetIssue(admit(resolved.success), (message) => message)
    : Result.succeed(unattuned);
}

function selectedArmorClassBase(
  input: CharacterSheetArmorClassStateInput,
  armorFacts: CharacterSheetArmorDefinitionFacts | undefined,
  shieldFacts: SelectedShield["facts"] | undefined,
): Result.Result<ArmorClassBaseSource, CharacterSheetIssue> {
  if (armorFacts !== undefined)
    return Result.succeed(armorBaseSource(armorFacts));
  return selectedUnarmoredBaseSource(input, {
    wearingArmor: false,
    wieldingShield: shieldFacts !== undefined,
  });
}

/** Magic armor's bonus counts while the armor is worn. */
function selectedArmorMagicBonuses(
  armor: SelectedArmor | undefined,
): ArmorClassState["bonuses"] {
  return armor?.magic?.kind === "bonusTemplate"
    ? [
        {
          kind: "wearing_armor",
          bonus: armorClassDelta(armor.magic.bonus),
          categories: [armor.facts.category],
          sourceUnitId: armor.magic.templateUnitId,
        },
      ]
    : [];
}

/**
 * A Shield's own bonus, and a magic Shield's "in addition to the Shield's
 * normal bonus to AC". Both need training: "If you use a Shield and lack
 * training with it, you don't gain its AC bonus" (SRD 5.2.1 rules-glossary.md
 * "Armor Training").
 */
function selectedShieldBonuses(
  shield: SelectedShield | undefined,
): ArmorClassState["bonuses"] {
  if (shield === undefined) return [];
  const { bonus, handUse, trainingRequired } =
    shield.facts.armorClassProjection;
  const base = { kind: "shield", handUse, trainingRequired } as const;
  return [
    { ...base, bonus: armorClassDelta(bonus), sourceUnitId: shield.unitId },
    ...(shield.magic?.kind !== "bonusTemplate"
      ? []
      : [
          {
            ...base,
            bonus: armorClassDelta(shield.magic.bonus),
            sourceUnitId: shield.magic.templateUnitId,
          },
        ]),
  ];
}

function selectedFeatBonuses({
  build,
  unitLibrary,
}: CharacterSheetArmorClassStateInput): Result.Result<
  ArmorClassState["bonuses"],
  CharacterSheetIssue
> {
  return Result.gen(function* () {
    const bonuses: ArmorClassState["bonuses"][number][] = [];
    for (const unitId of characterBuildFeatureUnitIds(build, unitLibrary)) {
      const profile = passiveArmorClassBonusProfileForUnit(
        yield* getRequiredUnit(unitLibrary, unitId),
      );
      if (profile !== null)
        bonuses.push({
          kind: "wearing_armor",
          bonus: armorClassDelta(profile.bonus),
          categories: profile.condition.categories,
          sourceUnitId: unitId,
        });
    }
    return bonuses;
  });
}

function selectedEquipmentDefinition(
  unit: AuthoredUnitFacts,
): Result.Result<
  CharacterSheetEquipmentDefinitionProjection,
  CharacterSheetIssue
> {
  return orCharacterSheetIssue(
    projectCharacterSheetEquipmentDefinition(unit),
    (issues) => issues.map(({ message }) => message).join("; "),
  );
}

function orCharacterSheetIssue<Success, Failure>(
  result: Result.Result<Success, Failure>,
  message: (failure: Failure) => string,
): Result.Result<Success, CharacterSheetIssue> {
  return Result.mapError(result, (failure) => ({
    tag: "characterSheetIssue",
    message: message(failure),
  }));
}

/** What Battle needs from the worn armor and held Shield, besides their AC. */
export type CharacterSheetSelectedEquipmentFacts = {
  readonly armor?: {
    /**
     * The Strength score the armor's table lists. SRD 5.2.1 equipment.md,
     * "Strength": "that armor reduces the wearer's speed by 10 feet unless the
     * wearer has a Strength score equal to or higher than the listed score."
     */
    readonly strengthRequirement?: AbilityScore;
    /**
     * SRD 5.2.1 equipment.md, "Stealth": "the wearer has Disadvantage on
     * Dexterity (Stealth) checks."
     */
    readonly stealthDisadvantage?: true;
    /** Omission means nonmagical armor. */
    readonly magic?: ArmorMagic;
  };
  readonly shield?: {
    /** Omission means a nonmagical Shield. */
    readonly magic?: HeldArmorMagic;
  };
};

/**
 * The base armor's burdens stay beside the magic that lifts them (Mithral
 * Armor), so whoever suppresses the magic gets the burdens back.
 */
export function characterSheetSelectedEquipmentFacts(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<CharacterSheetSelectedEquipmentFacts, CharacterSheetIssue> {
  return Result.gen(function* () {
    const { armor, shield } = yield* selectedLoadoutEquipment(input);
    const strengthRequirement = yield* armorStrengthRequirement(armor?.facts);
    return {
      ...(armor === undefined
        ? {}
        : {
            armor: {
              ...(strengthRequirement === undefined
                ? {}
                : { strengthRequirement }),
              ...(armor.facts.stealthDisadvantage === undefined
                ? {}
                : { stealthDisadvantage: armor.facts.stealthDisadvantage }),
              ...(armor.magic === undefined ? {} : { magic: armor.magic }),
            },
          }),
      ...(shield === undefined
        ? {}
        : {
            shield: shield.magic === undefined ? {} : { magic: shield.magic },
          }),
    };
  });
}

function armorStrengthRequirement(
  armorFacts: CharacterSheetArmorDefinitionFacts | undefined,
): Result.Result<AbilityScore | undefined, CharacterSheetIssue> {
  const strengthRequirement = armorFacts?.strengthRequirement;
  if (strengthRequirement === undefined) return Result.succeed(undefined);
  /* v8 ignore start -- @preserve -- The equipment projection admits only positive integer requirements; one above the highest ability score is malformed catalog data. */
  if (!Schema.is(AbilityScore)(strengthRequirement)) {
    return characterSheetIssue(
      `Armor Strength requirement ${strengthRequirement} is not an ability score.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(strengthRequirement);
}

export function characterSheetUnarmoredArmorClassBase(
  input: CharacterSheetArmorClassStateInput & {
    readonly wieldingShield: boolean;
  },
): Result.Result<
  Extract<ArmorClassBaseSource, { readonly kind: "ability_sum" }>,
  CharacterSheetIssue
> {
  return selectedUnarmoredBaseSource(input, {
    wearingArmor: false,
    wieldingShield: input.wieldingShield,
  });
}

export function characterSheetArmorClass(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<ReturnType<typeof currentArmorClass>, CharacterSheetIssue> {
  const state = characterSheetArmorClassState(input);
  if (Result.isSuccess(state)) {
    return Result.succeed(currentArmorClass(state.success));
  }
  /* v8 ignore start -- @preserve -- The scalar wrapper propagates malformed Armor Class state input unchanged. */
  return Result.fail(state.failure);
  /* v8 ignore stop -- @preserve */
}

export function characterSheetArmorClassProjection(
  input: CharacterSheetArmorClassStateInput,
): Result.Result<CharacterSheetArmorClassProjection, CharacterSheetIssue> {
  return Result.map(characterSheetArmorClassState(input), (state) => ({
    state,
    armorClass: currentArmorClass(state),
    qRoute: CHARACTER_SHEET_ARMOR_CLASS_ROUTE,
  }));
}

type CharacterSheetArmorClassBaseCandidate = {
  readonly choice: CharacterSheetArmorClassBaseChoice;
  readonly base: Extract<
    ArmorClassBaseSource,
    { readonly kind: "ability_sum" }
  >;
};
type CharacterSheetArmorClassEquipmentState = {
  readonly wearingArmor: boolean;
  readonly wieldingShield: boolean;
};
type ModifyAcSetBaseGrant = Extract<
  Extract<
    ClassFeatureComponentMechanics,
    { readonly family: "passive" }
  >["grants"][number],
  { readonly kind: "modify_ac_set_base" }
>;

function selectedUnarmoredBaseSource(
  input: CharacterSheetArmorClassStateInput,
  equipment: CharacterSheetArmorClassEquipmentState,
): Result.Result<
  Extract<ArmorClassBaseSource, { readonly kind: "ability_sum" }>,
  CharacterSheetIssue
> {
  const defaultBase = {
    choice: { kind: "default_unarmored" },
    base: defaultUnarmoredArmorClassBase(),
  } as const satisfies CharacterSheetArmorClassBaseCandidate;
  const classFeatureCandidateResult =
    characterSheetClassFeatureArmorClassBaseCandidates(
      input.build,
      input.unitLibrary,
      equipment,
    );
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: feature ids admitted into the build must still resolve while Armor Class candidates are projected. */
  if (Result.isFailure(classFeatureCandidateResult)) {
    return Result.fail(classFeatureCandidateResult.failure);
  }
  /* v8 ignore stop -- @preserve */
  const candidates = [defaultBase, ...classFeatureCandidateResult.success];
  const choiceIssue = (problem: string) =>
    characterSheetIssue(
      `${problem} ${equipment.wieldingShield ? "with" : "without"} a Shield; choose one of: ${candidates.map(({ choice }) => (choice.kind === "class_feature" ? choice.unitId : choice.kind)).join(", ")}.`,
    );
  const baseChoice = input.baseChoice;
  if (baseChoice !== undefined) {
    const selected = candidates.find((candidate) =>
      armorClassChoiceEquals(candidate.choice, baseChoice),
    );
    return selected === undefined
      ? choiceIssue("Selected Armor Class base formula is not available")
      : Result.succeed(selected.base);
  }
  const [classFeatureBase, ...otherClassFeatureBases] =
    classFeatureCandidateResult.success;
  if (classFeatureBase === undefined) return Result.succeed(defaultBase.base);
  if (otherClassFeatureBases.length === 0)
    return Result.succeed(classFeatureBase.base);
  return choiceIssue(
    "Multiple class-feature Armor Class base formulas are available",
  );
}

function characterSheetClassFeatureArmorClassBaseCandidates(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  equipment: CharacterSheetArmorClassEquipmentState,
): Result.Result<
  readonly CharacterSheetArmorClassBaseCandidate[],
  CharacterSheetIssue
> {
  const candidates: CharacterSheetArmorClassBaseCandidate[] = [];
  for (const unitId of characterBuildFeatureUnitIds(build, unitLibrary)) {
    const unit = getRequiredUnit(unitLibrary, unitId);
    /* v8 ignore next -- @preserve -- A build-owned Armor Class feature id must resolve in the same Unit catalog. */
    if (Result.isFailure(unit)) return Result.fail(unit.failure);
    candidates.push(
      ...armorClassBaseCandidatesForUnit(unit.success, equipment),
    );
  }
  return Result.succeed(candidates);
}

function armorClassBaseCandidatesForUnit(
  unit: AuthoredUnitFacts,
  equipment: CharacterSheetArmorClassEquipmentState,
): readonly CharacterSheetArmorClassBaseCandidate[] {
  const projection = projectCharacterSheetClassFeature(unit);
  if (Option.isNone(projection)) return [];
  return armorClassBaseCandidatesForClassFeatureMechanics(
    unit.id,
    projection.value.mechanics,
    equipment,
  );
}

function armorClassBaseCandidatesForClassFeatureMechanics(
  unitId: UnitRecord["id"],
  mechanics: CharacterSheetClassFeatureFacts["mechanics"],
  equipment: CharacterSheetArmorClassEquipmentState,
): readonly CharacterSheetArmorClassBaseCandidate[] {
  if (mechanics.family === "composite") {
    return mechanics.parts.flatMap((part) =>
      armorClassBaseCandidatesForClassFeatureComponent(unitId, part, equipment),
    );
  }
  if (mechanics.family !== "passive") return [];
  return armorClassBaseCandidatesForClassFeatureComponent(
    unitId,
    mechanics,
    equipment,
  );
}

function armorClassBaseCandidatesForClassFeatureComponent(
  unitId: UnitRecord["id"],
  mechanics: ClassFeatureComponentMechanics,
  equipment: CharacterSheetArmorClassEquipmentState,
): readonly CharacterSheetArmorClassBaseCandidate[] {
  /* v8 ignore next -- @preserve -- Unsupported authored AC data: this component projector is reached only for admitted passive mechanics. */
  if (mechanics.family !== "passive") return [];
  if (!equipmentPredicateMatches(mechanics.condition, equipment)) {
    return [];
  }
  return mechanics.grants.flatMap((grant) => {
    if (grant.kind !== "modify_ac_set_base") return [];
    const base = armorClassBaseSourceForFormula(unitId, grant.formula);
    /* v8 ignore start -- @preserve -- Unsupported authored AC data: V8 maps the untranslatable-formula edge to this whole conditional, but admission permits only formulas this projector can translate. */
    if (base !== undefined) {
      return [{ choice: { kind: "class_feature", unitId }, base }];
    }
    return [];
    /* v8 ignore stop -- @preserve */
  });
}

/** Whether the predicate asks where one item is, worn, held or carried. */
function isItemPredicate(predicate: EquipmentPredicate): predicate is Extract<
  EquipmentPredicate,
  {
    readonly kind:
      | "holding_item"
      | "item_on_person"
      | "peering_through_item"
      | "wearing_item";
  }
> {
  return (
    predicate.kind === "holding_item" ||
    predicate.kind === "item_on_person" ||
    predicate.kind === "peering_through_item" ||
    predicate.kind === "wearing_item"
  );
}

function equipmentPredicateMatches(
  predicate: EquipmentPredicate | undefined,
  equipment: CharacterSheetArmorClassEquipmentState,
): boolean {
  if (predicate === undefined || predicate.kind === "always") return true;
  if (predicate.kind === "unarmored") return !equipment.wearingArmor;
  if (predicate.kind === "not_wielding_shield")
    return !equipment.wieldingShield;
  if (predicate.kind === "all_of") {
    return predicate.predicates.every((part) =>
      equipmentPredicateMatches(part, equipment),
    );
  }
  /* v8 ignore next -- @preserve -- Unsupported authored AC profile: these predicates require item-specific state this base projector does not admit. */
  if (isItemPredicate(predicate)) return false;
  /* v8 ignore next -- @preserve -- Unsupported authored AC profile: Monk-weapon predicates require weapon qualification state this base projector does not admit. */
  if (predicate.kind === "unarmed_or_monk_weapons_only") return false;
  /* v8 ignore next -- @preserve -- Unsupported authored AC profile: wearing-armor predicates do not admit an unarmored base formula. */
  if (predicate.kind === "wearing_armor") return false;
  if (predicate.kind === "not_wearing_armor") return !equipment.wearingArmor;
  /* v8 ignore next -- @preserve -- Unsupported authored AC profile: wielding-weapon predicates require weapon-specific state this base projector does not admit. */
  if (predicate.kind === "wielding_weapon") return false;
  /* v8 ignore next -- @preserve -- Internal invariant: EquipmentPredicate is exhaustively handled above. */
  const exhaustive: never = predicate;
  return exhaustive;
}

function armorClassBaseSourceForFormula(
  sourceUnitId: UnitRecord["id"],
  formula: ModifyAcSetBaseGrant["formula"],
): Extract<ArmorClassBaseSource, { readonly kind: "ability_sum" }> | undefined {
  if (formula.kind === "base_plus_dex") {
    return {
      kind: "ability_sum",
      base: armorClass(formula.base),
      abilityModifiers: ["dex"],
      source: "spell_base_plus_ability",
    };
  }
  if (formula.kind === "base_plus_dex_con") {
    return {
      kind: "ability_sum",
      base: armorClass(formula.base),
      abilityModifiers: ["dex", "con"],
      source: "unarmored_defense",
      sourceUnitId,
    };
  }
  if (formula.kind === "base_plus_dex_wis") {
    return {
      kind: "ability_sum",
      base: armorClass(formula.base),
      abilityModifiers: ["dex", "wis"],
      source: "unarmored_defense",
      sourceUnitId,
    };
  }
  /* v8 ignore start -- @preserve -- Unsupported authored AC data: V8 maps the escaped-roster edge to this final conditional, but admission permits base_plus_dex_cha after the three preceding formulas. */
  if (formula.kind === "base_plus_dex_cha") {
    return {
      kind: "ability_sum",
      base: armorClass(formula.base),
      abilityModifiers: ["dex", "cha"],
      source: "class_feature_base_plus_ability",
      sourceUnitId,
    };
  }
  return undefined;
  /* v8 ignore stop -- @preserve */
}

function armorBaseSource(
  armor: CharacterSheetArmorDefinitionFacts,
): ArmorClassBaseSource {
  return {
    kind: "armor",
    formula: armor.acFormula,
    category: armor.category,
  };
}

function characterSheetAbilityModifiers(
  abilityScores: CharacterBuildProjection["abilityScores"],
): ArmorClassState["abilityModifiers"] {
  return {
    ...zeroAbilityModifiers(),
    str: abilityModifier(abilityScoreToMod(abilityScores.str)),
    dex: abilityModifier(abilityScoreToMod(abilityScores.dex)),
    con: abilityModifier(abilityScoreToMod(abilityScores.con)),
    int: abilityModifier(abilityScoreToMod(abilityScores.int)),
    wis: abilityModifier(abilityScoreToMod(abilityScores.wis)),
    cha: abilityModifier(abilityScoreToMod(abilityScores.cha)),
  };
}

function armorClassChoiceEquals(
  left: CharacterSheetArmorClassBaseChoice,
  right: CharacterSheetArmorClassBaseChoice,
): boolean {
  return left.kind === "default_unarmored"
    ? right.kind === "default_unarmored"
    : right.kind === "class_feature" && left.unitId === right.unitId;
}
