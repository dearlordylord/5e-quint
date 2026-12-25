// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.magic-action-restore-or-save-damage
import { classLevel, movementFeet, type MovementFeet } from "@dnd/shared/types";
import type {
  AuthoredUnitSource,
  DiceAmount,
} from "@dnd/surface/surface/types";
import {
  findCharacterClassLevel,
  type CharacterBattleClassLevel,
} from "./character-class-level.ts";
import type { ClassSpellcastingSpellSaveDc } from "./unit-feature-support.ts";

export const MAGIC_ACTION_RESTORE_OR_SAVE_DAMAGE_SUPPORT_PROFILE =
  "magicActionRestoreOrSaveDamage";

type AuthoredMechanics = Extract<
  Extract<AuthoredUnitSource, { readonly kind: "class_feature" }>["mechanics"],
  { readonly family: "magic_action_heal_or_save_damage" }
>;

export const RESTORE_OR_SAVE_DAMAGE_TYPES = ["necrotic", "radiant"] as const;

/** The d8s at each class level where the count goes up. */
const DICE_TIERS = [
  { atLevel: 7, dice: 2 },
  { atLevel: 13, dice: 3 },
  { atLevel: 18, dice: 4 },
] as const;

type RestoreOrSaveDamageDice = 1 | (typeof DICE_TIERS)[number]["dice"];

/**
 * A Magic action that spends one resource use on another creature the user can
 * see within range: it restores the rolled total, or deals it as damage of a
 * type the user chooses, halved on a successful save (Divine Spark).
 */
export type MagicActionRestoreOrSaveDamageProfile = {
  readonly activationCost: {
    readonly kind: "standardAction";
    readonly action: "magic";
  };
  readonly spends: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
    readonly amount: 1;
  };
  readonly target: {
    readonly kind: "anotherVisibleCreatureWithinRange";
    readonly rangeFeet: MovementFeet;
  };
  readonly amount: {
    readonly dice: RestoreOrSaveDamageDice;
    readonly dieSize: 8;
    readonly abilityModifier: "wis";
  };
  readonly save: {
    readonly ability: "con";
    readonly dc: ClassSpellcastingSpellSaveDc;
  };
  readonly damageTypes: typeof RESTORE_OR_SAVE_DAMAGE_TYPES;
  readonly onSuccess: "halfDamage";
};

export type BattleMagicActionRestoreOrSaveDamageSupportProfile = {
  readonly kind: typeof MAGIC_ACTION_RESTORE_OR_SAVE_DAMAGE_SUPPORT_PROFILE;
  readonly restoreOrDamage: MagicActionRestoreOrSaveDamageProfile;
};

export type MagicActionRestoreOrSaveDamageUnitProfile =
  BattleMagicActionRestoreOrSaveDamageSupportProfile & {
    readonly unit: AuthoredUnitSource;
  };

export function magicActionRestoreOrSaveDamageProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): MagicActionRestoreOrSaveDamageUnitProfile | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "magic_action_heal_or_save_damage"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  const featureClassLevel =
    classLevels === undefined
      ? classLevel(unit.acquiredAtLevel)
      : findCharacterClassLevel(classLevels, unit.className);
  if (
    !supportedMechanics(mechanics) ||
    featureClassLevel === undefined ||
    featureClassLevel < unit.acquiredAtLevel
  ) {
    return null;
  }
  return {
    kind: MAGIC_ACTION_RESTORE_OR_SAVE_DAMAGE_SUPPORT_PROFILE,
    unit,
    restoreOrDamage: {
      activationCost: { kind: "standardAction", action: "magic" },
      spends: { resourceUnitId: mechanics.spends.resourceUnitId, amount: 1 },
      target: {
        kind: "anotherVisibleCreatureWithinRange",
        rangeFeet: movementFeet(30),
      },
      amount: {
        dice: diceAtLevel(Number(featureClassLevel)),
        dieSize: 8,
        abilityModifier: "wis",
      },
      save: {
        ability: "con",
        dc: { kind: "classSpellcastingSpellSaveDc", className: unit.className },
      },
      damageTypes: RESTORE_OR_SAVE_DAMAGE_TYPES,
      onSuccess: "halfDamage",
    },
  };
}

export function battleMagicActionRestoreOrSaveDamageSupportForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): BattleMagicActionRestoreOrSaveDamageSupportProfile | "unsupported" | null {
  const profile = magicActionRestoreOrSaveDamageProfileForUnit(
    unit,
    classLevels,
  );
  if (profile !== null) {
    return { kind: profile.kind, restoreOrDamage: profile.restoreOrDamage };
  }
  return unit.kind === "class_feature" &&
    unit.mechanics.family === "magic_action_heal_or_save_damage"
    ? "unsupported"
    : null;
}

function diceAtLevel(level: number): RestoreOrSaveDamageDice {
  return DICE_TIERS.reduce<RestoreOrSaveDamageDice>(
    (dice, tier) => (level >= tier.atLevel ? tier.dice : dice),
    1,
  );
}

/** One use, 30 feet, a Constitution save, Necrotic or Radiant, and the dice. */
function supportedMechanics(mechanics: AuthoredMechanics): boolean {
  return (
    mechanics.spends.amount === 1 &&
    mechanics.targetSelection.rangeFeet === 30 &&
    mechanics.save.ability === "con" &&
    sameStrings(
      mechanics.damage.damageTypeChoice,
      RESTORE_OR_SAVE_DAMAGE_TYPES,
    ) &&
    authoredDiceMatch(mechanics.amount)
  );
}

/** The authored amount is 1d8 plus the Wisdom modifier, with the tiers above. */
function authoredDiceMatch(amount: DiceAmount): boolean {
  return (
    amount.kind === "threshold_tiers" &&
    amount.axis === "class" &&
    baseDiceMatch(amount.base) &&
    amount.tiers.length === DICE_TIERS.length &&
    amount.tiers.every(tierMatches)
  );
}

type ThresholdTiers = Extract<DiceAmount, { readonly kind: "threshold_tiers" }>;

function baseDiceMatch(base: ThresholdTiers["base"]): boolean {
  return (
    base.dice === 1 &&
    base.dieSize === 8 &&
    base.abilityModifier === "wis" &&
    base.flat === undefined &&
    base.spellcastingMod === undefined
  );
}

function tierMatches(
  tier: ThresholdTiers["tiers"][number],
  index: number,
): boolean {
  const expected = DICE_TIERS[index];
  return (
    expected !== undefined &&
    tier.atLevel === expected.atLevel &&
    tier.override.dice === expected.dice &&
    tier.override.dieSize === undefined &&
    tier.override.flat === undefined
  );
}

function sameStrings(
  actual: readonly string[],
  expected: readonly string[],
): boolean {
  return (
    actual.length === expected.length &&
    actual.every((value, index) => value === expected[index])
  );
}
