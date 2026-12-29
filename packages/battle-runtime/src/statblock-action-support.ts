// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
import type {
  CreatureNamedAttackRoll,
  CreatureTrait,
} from "@dnd/surface/surface/types";
import type {
  StatBlockProcedureEntry,
  StatBlockRecord,
} from "@dnd/surface/surface/stat-block-types";
import { Match } from "effect";
import type { BattleDruidWildShapeKnownFormSupportProfile } from "./druid-wild-shape-support-execution.ts";
import { statBlockIsWildShapeKnownFormEligible } from "./druid-wild-shape-form-eligibility.ts";
import { statBlockTraitSupport } from "./statblock-action-execution-support.ts";
export {
  creatureActionSectionIsSupported,
  creatureAttackRollMechanicsAreSupported,
  creatureNamedAttackRollIsSupported,
  statBlockTraitsAreSupported,
  supportedStatBlockTraitAttackRollModes,
} from "./statblock-action-execution-support.ts";

const WILD_SHAPE_FORM_EXECUTABLE_ATTACK_HIT_RIDER_CATEGORIES = [
  "attackHitTargetSizeConditionRider",
  "attackHitStraightMovementRider",
  "attackHitGrappleRider",
  "attackHitTimedConditionRider",
  "attackHitForcedMovementRider",
  "attackHitNextAttackRollRider",
  "attackHitSavingThrowRider",
  "attackHitLimitRider",
  "attackHitBurningRider",
  "attackHitAttachRider",
] as const;

const WILD_SHAPE_FORM_EXECUTABLE_ACTION_SURFACE_CATEGORIES = [
  "simpleLiteralAttackSingleDamage",
  "multiDamageComponentsOnHit",
  "alternativeDamageOnHit",
  "traitDerivedConditionalAttackRollAdvantage",
  "traitDerivedConditionalSavingThrowAdvantage",
  "traitDerivedStateRollMode",
  "traitDerivedUnprovokingMovement",
  "printedConditionalAttackRollAdvantage",
  ...WILD_SHAPE_FORM_EXECUTABLE_ATTACK_HIT_RIDER_CATEGORIES,
] as const;

const WILD_SHAPE_FORM_CLOSED_ATTACK_HIT_RIDER_CATEGORIES = [
  "attackHitConditionRider",
  "attackHitOtherRider",
] as const;

const WILD_SHAPE_FORM_ACTION_SECTION_CATEGORIES = [
  "statBlockActionMultiattack",
  "statBlockActionSaveGate",
  "statBlockActionSupport",
  "statBlockActionOption",
  "statBlockSpecialAction",
  "statBlockBonusActionSection",
  "statBlockReactionSection",
  "statBlockLegendaryActionSection",
] as const;

const WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORIES = [
  ...WILD_SHAPE_FORM_CLOSED_ATTACK_HIT_RIDER_CATEGORIES,
  ...WILD_SHAPE_FORM_ACTION_SECTION_CATEGORIES,
  "traitDerivedEmanationAura",
  "traitDerivedFailedSavingThrowSuccess",
  "traitDerivedReactionOnEveryTurn",
  "traitDerivedSaveDamageReplacement",
  "traitDerivedConstantCondition",
  "traitDerivedAutomaticMagicDefense",
  "traitDerivedMultipleHeads",
  "traitDerivedOpportunityAttackReactionPerExtraHead",
  "tableOrProseOnlyTrait",
] as const;

export const WILD_SHAPE_FORM_ACTION_SURFACE_CATEGORIES = [
  ...WILD_SHAPE_FORM_EXECUTABLE_ACTION_SURFACE_CATEGORIES,
  ...WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORIES,
] as const;

type WildShapeFormExecutableActionSurfaceCategory =
  (typeof WILD_SHAPE_FORM_EXECUTABLE_ACTION_SURFACE_CATEGORIES)[number];
type WildShapeFormClosedActionSurfaceCategory =
  (typeof WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORIES)[number];
export type WildShapeFormActionSurfaceCategory =
  (typeof WILD_SHAPE_FORM_ACTION_SURFACE_CATEGORIES)[number];

type WildShapeFormClosedSurfaceBoundary = {
  readonly owner: string;
  readonly reason: string;
};

export type WildShapeFormActionSurfaceInventoryEntry =
  | {
      readonly category: WildShapeFormExecutableActionSurfaceCategory;
      readonly exampleStatBlockIds: readonly StatBlockRecord["id"][];
    }
  | {
      readonly category: WildShapeFormClosedActionSurfaceCategory;
      readonly exampleStatBlockIds: readonly StatBlockRecord["id"][];
      readonly closedBoundary: WildShapeFormClosedSurfaceBoundary;
    };

const WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORY_SET: ReadonlySet<WildShapeFormActionSurfaceCategory> =
  new Set(WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORIES);

const WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_BOUNDARIES = {
  attackHitConditionRider: {
    owner: "battle-runtime generic Stat Block attack-hit condition rider owner",
    reason:
      "Attack-hit condition rider shapes outside the typed target Size Prone payload remain closed so the host attack cannot drop required condition-specific facts or over-apply the condition.",
  },
  attackHitOtherRider: {
    owner: "battle-runtime generic Stat Block attack-hit rider owner",
    reason:
      "Attack-hit prose with no parsed destination needs a typed payload or table owner before Wild Shape admits the host attack.",
  },
  statBlockActionMultiattack: {
    owner: "battle-runtime generic Stat Block Multiattack control owner",
    reason:
      "Surface actions.multiattacks entries need a Wild Shape selected-form admission witness that consumes the generic Multiattack control owner before the form admits them.",
  },
  statBlockActionSaveGate: {
    owner:
      "battle-runtime generic Stat Block save-gated action procedure owner",
    reason:
      "Surface actions.saves entries carry saving throw, recipient, and effect facts that need a generic save-gated Stat Block procedure owner before Wild Shape admits them.",
  },
  statBlockActionSupport: {
    owner: "battle-runtime generic Stat Block support-action procedure owner",
    reason:
      "Surface actions.supports entries carry self or ally effect facts that need a generic support-action procedure owner before Wild Shape admits them.",
  },
  statBlockActionOption: {
    owner: "battle-runtime generic Stat Block action-option procedure owner",
    reason:
      "Surface actionOptions delegate to Standard Action procedures; Wild Shape admission needs focused evidence for each delegated action kind, and this task does not promote generic Utilize or object-use execution.",
  },
  statBlockSpecialAction: {
    owner:
      "battle-runtime typed Stat Block special-action payload or table owner",
    reason:
      "Surface specials carry prose descriptions and need typed effect payloads or an explicit table owner before Wild Shape admits them.",
  },
  statBlockBonusActionSection: {
    owner:
      "battle-runtime Stat Block Bonus Action lifecycle and delegated procedure owners",
    reason:
      "Surface bonusActions spend a separate Bonus Action resource, and each contained action shape still needs its generic procedure owner before Wild Shape admits it.",
  },
  statBlockReactionSection: {
    owner: "battle-runtime Stat Block Reaction trigger and procedure owners",
    reason:
      "Surface reactions require trigger facts plus Reaction resource handling before Wild Shape admits the section or its contained procedure.",
  },
  statBlockLegendaryActionSection: {
    owner: "battle-runtime Stat Block Legendary Action lifecycle owner",
    reason:
      "Surface legendaryActions use Stat Block-only round resources and need a generic lifecycle owner before any Wild Shape form admits them.",
  },
  traitDerivedEmanationAura: {
    owner: "battle-runtime Stat Block trait Emanation aura",
    reason:
      "A trait's Emanation aura belongs to a creature's own Stat Block, and no Beast a Druid can become has one.",
  },
  traitDerivedReactionOnEveryTurn: {
    owner: "battle-runtime Stat Block trait Reaction on every turn",
    reason:
      "A trait's Reaction on every turn belongs to a creature's own Stat Block, and no Beast a Druid can become has one.",
  },
  traitDerivedSaveDamageReplacement: {
    owner: "battle-runtime Stat Block trait save damage replacement",
    reason:
      "A trait's save damage replacement belongs to a creature's own Stat Block, and no Beast a Druid can become has one.",
  },
  traitDerivedConstantCondition: {
    owner: "battle-runtime Stat Block trait constant condition",
    reason:
      "A trait's constant condition belongs to a creature's own Stat Block, and no Beast a Druid can become has one.",
  },
  traitDerivedAutomaticMagicDefense: {
    owner: "battle-runtime Stat Block trait automatic magic defense",
    reason:
      "A trait's automatic defense against magic belongs to a creature's own Stat Block, and no Beast a Druid can become has one.",
  },
  traitDerivedMultipleHeads: {
    owner: "battle-runtime Stat Block trait multiple heads",
    reason:
      "Heads that die and grow back belong to a creature's own Stat Block, and no Beast a Druid can become has them.",
  },
  traitDerivedOpportunityAttackReactionPerExtraHead: {
    owner: "battle-runtime Stat Block trait Opportunity Attack Reactions",
    reason:
      "A Reaction for each extra head belongs to a creature's own Stat Block, and no Beast a Druid can become has one.",
  },
  traitDerivedFailedSavingThrowSuccess: {
    owner: "battle-runtime Stat Block trait failed-saving-throw success",
    reason:
      "Choosing to succeed on a failed saving throw spends a Stat Block's own daily uses, and no Beast a Druid can become has the trait.",
  },
  tableOrProseOnlyTrait: {
    owner: "battle-runtime table/caller witness owners",
    reason:
      "Traits with table, spatial, exploration, or non-attack effects remain closed until a generic owner consumes their facts.",
  },
} as const satisfies Record<
  WildShapeFormClosedActionSurfaceCategory,
  WildShapeFormClosedSurfaceBoundary
>;

type WildShapeFormActionSurfaceInventoryEntryInput = {
  readonly category: WildShapeFormActionSurfaceCategory;
  readonly exampleStatBlockIds: readonly StatBlockRecord["id"][];
};

export function wildShapeFormActionSurfaceInventory(input: {
  readonly forms: readonly StatBlockRecord[];
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): readonly WildShapeFormActionSurfaceInventoryEntry[] {
  const eligibleForms = input.forms.filter((form) =>
    statBlockIsWildShapeKnownFormEligible({ form, profile: input.profile }),
  );
  return WILD_SHAPE_FORM_ACTION_SURFACE_CATEGORIES.map((category) => ({
    category,
    exampleStatBlockIds: eligibleForms.flatMap((form) =>
      wildShapeFormActionSurfaceCategories(form).includes(category)
        ? [form.id]
        : [],
    ),
  }))
    .filter((entry) => entry.exampleStatBlockIds.length > 0)
    .map(wildShapeFormActionSurfaceInventoryEntry);
}

function wildShapeFormActionSurfaceInventoryEntry(
  entry: WildShapeFormActionSurfaceInventoryEntryInput,
): WildShapeFormActionSurfaceInventoryEntry {
  const { category, exampleStatBlockIds } = entry;
  if (wildShapeFormActionSurfaceCategoryIsClosed(category)) {
    return {
      category,
      exampleStatBlockIds,
      closedBoundary:
        WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_BOUNDARIES[category],
    };
  }
  return {
    category,
    exampleStatBlockIds,
  };
}

function wildShapeFormActionSurfaceCategoryIsClosed(
  category: WildShapeFormActionSurfaceCategory,
): category is WildShapeFormClosedActionSurfaceCategory {
  return WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORY_SET.has(category);
}

function wildShapeFormActionSurfaceCategories(
  form: StatBlockRecord,
): readonly WildShapeFormActionSurfaceCategory[] {
  const source = form.statBlock;
  const categories = new Set<WildShapeFormActionSurfaceCategory>();
  addStatBlockSectionCategories(categories, source);
  const sections = [
    source.actions,
    source.bonusActions,
    source.reactions,
    source.legendaryActions?.entries,
  ];
  for (const entry of sections.flatMap((entries) => entries ?? [])) {
    addStatBlockProcedureCategory(categories, entry);
  }
  for (const trait of source.traits ?? []) {
    addStatBlockTraitCategory(categories, trait);
  }

  return WILD_SHAPE_FORM_ACTION_SURFACE_CATEGORIES.filter((category) =>
    categories.has(category),
  );
}

function addStatBlockSectionCategories(
  categories: Set<WildShapeFormActionSurfaceCategory>,
  source: StatBlockRecord["statBlock"],
): void {
  if (source.bonusActions !== undefined) {
    categories.add("statBlockBonusActionSection");
  }
  if (source.reactions !== undefined) {
    categories.add("statBlockReactionSection");
  }
  if (source.legendaryActions !== undefined) {
    categories.add("statBlockLegendaryActionSection");
  }
}

function addStatBlockProcedureCategory(
  categories: Set<WildShapeFormActionSurfaceCategory>,
  entry: StatBlockProcedureEntry,
): void {
  if (entry.kind === "textOnly") {
    categories.add("statBlockSpecialAction");
    return;
  }
  Match.value(entry.procedure).pipe(
    Match.discriminatorsExhaustive("kind")({
      multiattack: () => categories.add("statBlockActionMultiattack"),
      save: () => categories.add("statBlockActionSaveGate"),
      support: () => categories.add("statBlockActionSupport"),
      action_option: () => categories.add("statBlockActionOption"),
      spellcasting: () => categories.add("statBlockSpecialAction"),
      attack_roll: (procedure) =>
        addAttackRollActionSurfaceCategories(categories, procedure),
    }),
  );
}

function addStatBlockTraitCategory(
  categories: Set<WildShapeFormActionSurfaceCategory>,
  trait: CreatureTrait,
): void {
  Match.value(statBlockTraitSupport(trait)).pipe(
    Match.discriminatorsExhaustive("kind")({
      attackRollMode: () =>
        categories.add("traitDerivedConditionalAttackRollAdvantage"),
      savingThrowRollMode: () =>
        categories.add("traitDerivedConditionalSavingThrowAdvantage"),
      stateRollMode: () => categories.add("traitDerivedStateRollMode"),
      emanationAura: () => categories.add("traitDerivedEmanationAura"),
      unprovokingMovement: () =>
        categories.add("traitDerivedUnprovokingMovement"),
      reactionOnEveryTurn: () =>
        categories.add("traitDerivedReactionOnEveryTurn"),
      saveDamageReplacement: () =>
        categories.add("traitDerivedSaveDamageReplacement"),
      constantCondition: () => categories.add("traitDerivedConstantCondition"),
      automaticMagicDefense: () =>
        categories.add("traitDerivedAutomaticMagicDefense"),
      multipleHeads: () => categories.add("traitDerivedMultipleHeads"),
      opportunityAttackReactionPerExtraHead: () =>
        categories.add("traitDerivedOpportunityAttackReactionPerExtraHead"),
      failedSavingThrowSuccess: () =>
        categories.add("traitDerivedFailedSavingThrowSuccess"),
      summonerHealingLink: () => categories.add("tableOrProseOnlyTrait"),
      textOnly: () => categories.add("tableOrProseOnlyTrait"),
      unsupported: () => categories.add("tableOrProseOnlyTrait"),
    }),
  );
}

function addAttackRollActionSurfaceCategories(
  categories: Set<WildShapeFormActionSurfaceCategory>,
  procedure: CreatureNamedAttackRoll,
): void {
  const damageCount = procedure.onHit.filter(
    (effect) =>
      effect.kind === "damage" || effect.kind === "damage_with_alternative",
  ).length;
  if (damageCount === 1) {
    categories.add("simpleLiteralAttackSingleDamage");
  } else if (damageCount > 1) {
    categories.add("multiDamageComponentsOnHit");
  }
  if (procedure.advantageWhen !== undefined) {
    categories.add("printedConditionalAttackRollAdvantage");
  }
  addAttackHitEffectCategories(categories, procedure);
}

function addAttackHitEffectCategories(
  categories: Set<WildShapeFormActionSurfaceCategory>,
  procedure: CreatureNamedAttackRoll,
): void {
  for (const effect of procedure.onHit) {
    if (effect.kind === "damage") continue;
    categories.add(attackHitEffectCategory(effect));
  }
}

const attackHitEffectCategories: Partial<
  Record<
    CreatureNamedAttackRoll["onHit"][number]["kind"],
    WildShapeFormActionSurfaceCategory
  >
> = {
  damage_with_alternative: "alternativeDamageOnHit",
  apply_condition_if_target_size_at_most: "attackHitTargetSizeConditionRider",
  straight_movement_rider: "attackHitStraightMovementRider",
  grapple_target: "attackHitGrappleRider",
  forced_movement: "attackHitForcedMovementRider",
  next_attack_roll_disadvantage: "attackHitNextAttackRollRider",
  next_attack_roll_advantage: "attackHitNextAttackRollRider",
  prevent_reactions: "attackHitLimitRider",
  decrease_speed: "attackHitLimitRider",
  reduce_speed_to_zero: "attackHitLimitRider",
  start_burning: "attackHitBurningRider",
  attach_to_target: "attackHitAttachRider",
  apply_condition_until_long_rest_save: "attackHitTimedConditionRider",
  target_saving_throw: "attackHitSavingThrowRider",
};

function attackHitEffectCategory(
  effect: CreatureNamedAttackRoll["onHit"][number],
): WildShapeFormActionSurfaceCategory {
  return effect.kind === "apply_condition" && "expiresAt" in effect
    ? "attackHitTimedConditionRider"
    : (attackHitEffectCategories[effect.kind] ?? "attackHitOtherRider");
}
