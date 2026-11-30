// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.SPEED_COLLECTOR
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.ongoing-feature-size-change
//
// Every Speed reader asks this collector what changes a creature's Speed.
// Each source is written once here, with its name.
//
// RAW:
// - .references/srd-5.2.1/rules-glossary.md, "Speed", "Changes to Your
//   Speeds": "If an effect increases or decreases your Speed for a time, any
//   special speed you have increases or decreases by an equal amount".
// - "Grappled", "Paralyzed", "Petrified", "Restrained" and "Unconscious":
//   "Speed 0. Your Speed is 0 and can't increase."
// - .references/srd-5.2.1/equipment.md, "Strength": "that armor reduces the
//   wearer's speed by 10 feet unless the wearer has a Strength score equal to
//   or higher than the listed score."
// - .references/srd-5.2.1/equipment.md, "Slow": "you can reduce its Speed by
//   10 feet ... If the creature is hit more than once by weapons that have
//   this property, the Speed reduction doesn't exceed 10 feet."
// - .references/srd-5.2.1/classes.md, "Hamstring Blow": "The target's Speed
//   is reduced by 15 feet ... A target can be affected by only one Hamstring
//   Blow at a time".
// - .references/srd-5.2.1/rules-glossary.md, "Exhaustion [Condition]":
//   "Your Speed is reduced by a number of feet equal to 5 times your
//   Exhaustion level."
import { Match } from "effect";
import { movementDeltaFeet, type MovementDeltaFeet } from "@dnd/shared/types";
import {
  hasCondition,
  type ConditionFlag,
} from "@dnd/shared-algebras/conditions-algebra";
import type { SpeedChange } from "@dnd/shared-algebras/speed-algebra";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { PassiveSpeedBonusCondition } from "../unit-feature-execution-constants.ts";
import {
  combatantWearingArmor,
  combatantWearingArmorCategory,
  combatantWieldingShield,
} from "./creature-state-leaves.ts";
import { combatantD20AbilityScore } from "./druid-wild-shape.ts";
import { HEAVY_ARMOR_STRENGTH_SPEED_REDUCTION_FEET } from "./domain-constants.ts";
import { boundSaveGatedTurnConstraintBundleEffect } from "./spell-modifier-binding.ts";
import { activeOngoingFeatureSpeedBonusFeet } from "./creature-state-queries.ts";
import { exhaustionSpeedReductionFeet } from "./exhaustion.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import {
  SPEED_MODIFIER_FEATURES,
  type SpeedModifier,
  type SpeedModifierChange,
  type SpeedModifierFeature,
} from "../active-effect/speed-modifier.ts";

/** The spell or feature a Speed modifier effect came from. */
export const SPEED_MODIFIER_SOURCES = [
  "spellEffect",
  ...SPEED_MODIFIER_FEATURES,
] as const;
export type SpeedModifierSource = (typeof SPEED_MODIFIER_SOURCES)[number];

export const SPEED_DELTA_SOURCES = [
  "passiveFeature",
  "ongoingFeature",
  ...SPEED_MODIFIER_SOURCES,
  "heavyArmorStrength",
  "exhaustion",
] as const;
export type SpeedDeltaSource = (typeof SPEED_DELTA_SOURCES)[number];

export const SPEED_RATIO_SOURCES = [
  ...SPEED_MODIFIER_SOURCES,
  "turnConstraint",
] as const;
export type SpeedRatioSource = (typeof SPEED_RATIO_SOURCES)[number];

export const SPEED_ZERO_SOURCES = [
  "grappleLink",
  "targetCondition",
  ...SPEED_MODIFIER_SOURCES,
  "areaControlEffect",
] as const;
export type SpeedZeroSource = (typeof SPEED_ZERO_SOURCES)[number];

/** The conditions whose "Speed 0" holds a creature's every speed at 0. */
export const SPEED_ZERO_CONDITIONS = [
  "grappled",
  "paralyzed",
  "petrified",
  "restrained",
  "unconscious",
] as const satisfies readonly ConditionFlag[];
export type SpeedZeroCondition = (typeof SPEED_ZERO_CONDITIONS)[number];

/** One named source that changes a creature's Speed. */
export type SpeedContribution =
  | {
      readonly role: "delta";
      readonly source: SpeedDeltaSource;
      readonly deltaFeet: MovementDeltaFeet;
    }
  | {
      readonly role: "ratio";
      readonly source: SpeedRatioSource;
      readonly numerator: number;
      readonly denominator: number;
    }
  | {
      readonly role: "zero";
      readonly source: Exclude<SpeedZeroSource, "targetCondition">;
    }
  | {
      readonly role: "zero";
      readonly source: "targetCondition";
      readonly condition: SpeedZeroCondition;
    };

/** Every source that changes the creature's Speed now, each named once. */
export function speedContributions(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly SpeedContribution[] {
  const modifiers = speedModifierContributions(combatant);
  return [
    ...deltaContributions(state, combatant, modifiers),
    ...ratioContributions(state, combatant, modifiers),
    ...zeroContributions(state, combatant, modifiers),
  ];
}

/** The deltas and ratios the speed algebra applies, in contribution order. */
export function speedChangesFromContributions(
  contributions: readonly SpeedContribution[],
): readonly SpeedChange[] {
  return contributions.flatMap((contribution): readonly SpeedChange[] =>
    Match.value(contribution).pipe(
      Match.when({ role: "delta" }, ({ deltaFeet }) => [
        { kind: "delta" as const, deltaFeet },
      ]),
      Match.when({ role: "ratio" }, ({ numerator, denominator }) => [
        { kind: "ratio" as const, numerator, denominator },
      ]),
      Match.when({ role: "zero" }, () => []),
      Match.exhaustive,
    ),
  );
}

/** Whether a source holds every speed at 0. */
export function speedIsZeroFromContributions(
  contributions: readonly SpeedContribution[],
): boolean {
  return contributions.some((contribution) => contribution.role === "zero");
}

function delta(
  source: SpeedDeltaSource,
  deltaFeet: number,
): readonly SpeedContribution[] {
  return deltaFeet === 0
    ? []
    : [{ role: "delta", source, deltaFeet: movementDeltaFeet(deltaFeet) }];
}

type SpeedModifierEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "speedModifier" }
>;

function isSpeedModifierEffect(
  effect: BattleActiveEffect,
): effect is SpeedModifierEffect {
  return effect.kind === "speedModifier";
}

type CappedSpeedReduction = SpeedModifierEffect &
  Extract<
    SpeedModifier,
    { readonly overlap: { readonly kind: "reductionCap" } }
  >;

function isCappedSpeedReduction(
  modifier: SpeedModifierEffect,
): modifier is CappedSpeedReduction {
  return modifier.overlap.kind === "reductionCap";
}

function modifierContribution(
  source: SpeedModifierSource,
  change: SpeedModifierChange,
): SpeedContribution {
  return Match.value(change).pipe(
    Match.when({ kind: "delta" }, ({ deltaFeet }) => ({
      role: "delta" as const,
      source,
      deltaFeet,
    })),
    Match.when({ kind: "ratio" }, ({ numerator, denominator }) => ({
      role: "ratio" as const,
      source,
      numerator,
      denominator,
    })),
    Match.when({ kind: "zero" }, () => ({ role: "zero" as const, source })),
    Match.exhaustive,
  );
}

// How potent a spell's Speed change is, for comparing castings of one spell
// (ASSUMPTIONS A81): the feet it adds or removes, or the factor it changes
// Speed by, up or down, so doubling and halving are equally potent. Every
// zero is as potent as another.
function speedChangePotency(change: SpeedModifierChange): number {
  return Match.value(change).pipe(
    Match.when({ kind: "delta" }, ({ deltaFeet }) =>
      Math.abs(Number(deltaFeet)),
    ),
    Match.when({ kind: "ratio" }, ({ numerator, denominator }) =>
      Math.max(numerator / denominator, denominator / numerator),
    ),
    Match.when({ kind: "zero" }, () => 0),
    Match.exhaustive,
  );
}

// RAW: "Combining Spell Effects": castings of one spell don't combine; of
// each kind of change, only the most potent applies, or the most recent of
// equally potent castings.
function spellModifierContributions(
  modifiers: readonly SpeedModifierEffect[],
): readonly SpeedContribution[] {
  const castings = modifiers.flatMap((modifier) =>
    modifier.overlap.kind === "sameSpell"
      ? [
          {
            spellCombiningKey: modifier.overlap.spellCombiningKey,
            change: modifier.change,
          },
        ]
      : [],
  );
  const changeKinds = [...new Set(castings.map(({ change }) => change.kind))];
  return changeKinds.flatMap((kind) =>
    combinedSpellEffects(
      castings.filter((casting) => casting.change.kind === kind),
      (casting) => speedChangePotency(casting.change),
    ).map((casting) => modifierContribution("spellEffect", casting.change)),
  );
}

// A feature's modifiers overlap as its text states: only the most recent
// applies (Hamstring Blow), or together they reduce Speed by no more than a
// cap (Slow). Each modifier of a feature whose text states neither applies
// (Stunning Strike).
function featureModifierContributions(
  modifiers: readonly SpeedModifierEffect[],
  feature: SpeedModifierFeature,
): readonly SpeedContribution[] {
  const mostRecent = modifiers.filter(
    (modifier) =>
      modifier.overlap.kind === "mostRecentOnly" &&
      modifier.overlap.feature === feature,
  );
  const capped = modifiers
    .filter(isCappedSpeedReduction)
    .filter((modifier) => modifier.overlap.feature === feature);
  const each = modifiers.filter(
    (modifier) =>
      modifier.overlap.kind === "eachApplies" &&
      modifier.overlap.feature === feature,
  );
  const latest = mostRecent.at(-1);
  const cappedReduction = Math.min(
    Math.max(0, ...capped.map(({ overlap }) => Number(overlap.capFeet))),
    capped.reduce((total, { change }) => total - Number(change.deltaFeet), 0),
  );
  return [
    ...(latest === undefined
      ? []
      : [modifierContribution(feature, latest.change)]),
    ...each.map(({ change }) => modifierContribution(feature, change)),
    ...delta(feature, -cappedReduction),
  ];
}

function speedModifierContributions(
  combatant: BattleCreatureState,
): readonly SpeedContribution[] {
  const modifiers = combatant.activeEffects.filter(isSpeedModifierEffect);
  return [
    ...spellModifierContributions(modifiers),
    ...SPEED_MODIFIER_FEATURES.flatMap((feature) =>
      featureModifierContributions(modifiers, feature),
    ),
  ];
}

function withRole<Role extends SpeedContribution["role"]>(
  contributions: readonly SpeedContribution[],
  role: Role,
): readonly Extract<SpeedContribution, { readonly role: Role }>[] {
  return contributions.filter(
    (
      contribution,
    ): contribution is Extract<SpeedContribution, { readonly role: Role }> =>
      contribution.role === role,
  );
}

function deltaContributions(
  state: BattleState,
  combatant: BattleCreatureState,
  modifiers: readonly SpeedContribution[],
): readonly SpeedContribution[] {
  return [
    ...delta("passiveFeature", passiveSpeedBonusDelta(state, combatant)),
    ...delta(
      "ongoingFeature",
      activeOngoingFeatureSpeedBonusFeet(state, combatant),
    ),
    ...withRole(modifiers, "delta"),
    ...delta("heavyArmorStrength", heavyArmorStrengthDelta(state, combatant)),
    ...delta(
      "exhaustion",
      -exhaustionSpeedReductionFeet(combatant.exhaustionLevel),
    ),
  ];
}

function heavyArmorStrengthDelta(
  state: BattleState,
  combatant: BattleCreatureState,
): number {
  if (combatant.origin.kind !== "character") return 0;
  const strengthRequirement =
    combatant.origin.selectedLoadout.armor?.strengthRequirement;
  return strengthRequirement !== undefined &&
    combatantWearingArmor(state, combatant) &&
    combatantD20AbilityScore(combatant, "str") < Number(strengthRequirement)
    ? -HEAVY_ARMOR_STRENGTH_SPEED_REDUCTION_FEET
    : 0;
}

function ratioContributions(
  state: BattleState,
  combatant: BattleCreatureState,
  modifiers: readonly SpeedContribution[],
): readonly SpeedContribution[] {
  const turnConstraint = combatant.activeEffects.flatMap((effect) => {
    if (effect.kind !== "saveGatedTurnConstraintBundle") return [];
    const bound = boundSaveGatedTurnConstraintBundleEffect(state, effect);
    return bound === undefined ? [] : [bound.constraints.speedRatio];
  })[0];
  return [
    ...withRole(modifiers, "ratio"),
    ...(turnConstraint === undefined
      ? []
      : [
          {
            role: "ratio" as const,
            source: "turnConstraint" as const,
            numerator: turnConstraint.numerator,
            denominator: turnConstraint.denominator,
          },
        ]),
  ];
}

function zeroContributions(
  state: BattleState,
  combatant: BattleCreatureState,
  modifiers: readonly SpeedContribution[],
): readonly SpeedContribution[] {
  return [
    // A grapple link holds the target even before its condition is set.
    ...(state.grapples.some(
      (grapple) => grapple.targetId === combatant.combatantId,
    )
      ? [{ role: "zero" as const, source: "grappleLink" as const }]
      : []),
    ...SPEED_ZERO_CONDITIONS.filter((condition) =>
      hasCondition(combatant.conditions, condition),
    ).map((condition) => ({
      role: "zero" as const,
      source: "targetCondition" as const,
      condition,
    })),
    ...withRole(modifiers, "zero"),
    ...(combatant.activeEffects.some(
      (effect) => effect.kind === "saveGatedAreaControl",
    )
      ? [{ role: "zero" as const, source: "areaControlEffect" as const }]
      : []),
  ];
}

/** The Speed bonus a character's passive features give it now, in feet. */
export function passiveSpeedBonusDelta(
  state: BattleState,
  combatant: BattleCreatureState,
): number {
  if (combatant.origin.kind !== "character") {
    return 0;
  }
  let total = 0;
  for (const binding of combatant.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      (procedure.kind !== "unitFeature" &&
        procedure.kind !== "unitSupportProfile") ||
      typeof procedure.execution !== "object"
    ) {
      continue;
    }
    const speed =
      procedure.execution.kind === "passiveSpeedBonus"
        ? procedure.kind === "unitFeature"
          ? procedure.execution.speed
          : procedure.execution
        : procedure.execution.kind === "passiveSpeedKindGrants"
          ? procedure.kind === "unitFeature"
            ? procedure.execution.speedKindGrants.speed
            : procedure.execution.speed
          : undefined;
    if (
      speed !== undefined &&
      passiveSpeedBonusConditionApplies(state, combatant, speed.condition)
    ) {
      total += Number(speed.deltaFeet);
    }
  }
  return total;
}

function passiveSpeedBonusConditionApplies(
  state: BattleState,
  combatant: BattleCreatureState,
  condition: PassiveSpeedBonusCondition,
): boolean {
  return Match.value(condition).pipe(
    Match.when(
      { kind: "notWearingArmor" },
      ({ categories }) =>
        !categories.some((category) =>
          combatantWearingArmorCategory(state, combatant, category),
        ),
    ),
    Match.when(
      { kind: "unarmoredUnshielded" },
      () =>
        !combatantWearingArmor(state, combatant) &&
        !combatantWieldingShield(state, combatant),
    ),
    Match.exhaustive,
  );
}
