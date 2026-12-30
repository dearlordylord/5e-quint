// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.SPEED_COLLECTOR
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.ongoing-feature-size-change
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-burden-relief-template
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
// - .references/srd-5.2.1/spells.md, "Freedom of Movement": "spells and other
//   magical effects can [not] reduce the target's Speed". Only the spells'
//   sources below are magical (ASSUMPTIONS A127).
import { isConditionActiveEffect } from "../active-effect/condition-ledger.ts";
import { attachmentsOf } from "./attachments.ts";
import {
  combatantConditionEffectHasCharmedConsequences,
  combatantConditions,
} from "./combatant-conditions.ts";
import { Match } from "effect";
import { movementDeltaFeet, type MovementDeltaFeet } from "@dnd/shared/types";
import {
  hasCondition,
  type ConditionFlag,
} from "@dnd/shared-algebras/conditions-algebra";
import { armorBurdensApply } from "@dnd/shared-algebras/armor-magic-algebra";
import type { SpeedChange } from "@dnd/shared-algebras/speed-algebra";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { PassiveSpeedBonusCondition } from "../unit-feature-execution-constants.ts";
import {
  combatantArmorMagicInEffect,
  combatantWearingArmor,
  combatantWearingArmorCategory,
  combatantWieldingShield,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import { combatantD20AbilityScore } from "./druid-wild-shape.ts";
import { HEAVY_ARMOR_STRENGTH_SPEED_REDUCTION_FEET } from "./domain-constants.ts";
import { boundSaveGatedTurnConstraintBundleEffect } from "./spell-modifier-binding.ts";
import { activeOngoingFeatureSpeedBonusFeet } from "./creature-state-queries.ts";
import { exhaustionSpeedReductionFeet } from "./exhaustion.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import { unhinderedMovementEffect } from "../active-effect/unhindered-movement.ts";
import {
  SPEED_REDUCTION_CAP_FEET,
  type FeatureSpeedModifier,
  type SpeedModifierChange,
  type SpeedReductionCapFeature,
} from "../active-effect/speed-modifier.ts";

// A feature's Speed modifiers name it as their source, in the role of its
// change: the compiler rejects a feature missing from its role's list.
export const SPEED_DELTA_SOURCES = [
  "passiveFeature",
  "ongoingFeature",
  "spellEffect",
  "weaponMasterySlow",
  "frostsChill",
  "hamstringBlow",
  "statBlockAttack",
  "heavyArmorStrength",
  "exhaustion",
] as const;
export type SpeedDeltaSource = (typeof SPEED_DELTA_SOURCES)[number];

export const SPEED_RATIO_SOURCES = [
  "spellEffect",
  "stunningStrike",
  "turnConstraint",
] as const;
export type SpeedRatioSource = (typeof SPEED_RATIO_SOURCES)[number];

export const SPEED_ZERO_SOURCES = [
  "death",
  "grappleLink",
  "attachment",
  "targetCondition",
  "spellEffect",
  "steadyAim",
  "conditionEffect",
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
type SpellSpeedModifierEffect = Extract<
  SpeedModifierEffect,
  { readonly overlap: { readonly kind: "sameSpell" } }
>;
type FeatureSpeedModifierEffect = Exclude<
  SpeedModifierEffect,
  SpellSpeedModifierEffect
>;
type CappedSpeedReductionEffect = Extract<
  SpeedModifierEffect,
  { readonly overlap: { readonly kind: "reductionCap" } }
>;

function isSpeedModifierEffect(
  effect: BattleActiveEffect,
): effect is SpeedModifierEffect {
  return effect.kind === "speedModifier";
}

function isSpellSpeedModifierEffect(
  modifier: SpeedModifierEffect,
): modifier is SpellSpeedModifierEffect {
  return modifier.overlap.kind === "sameSpell";
}

function isFeatureSpeedModifierEffect(
  modifier: SpeedModifierEffect,
): modifier is FeatureSpeedModifierEffect {
  return modifier.overlap.kind !== "sameSpell";
}

function isCappedSpeedReductionEffect(
  modifier: FeatureSpeedModifierEffect,
): modifier is CappedSpeedReductionEffect {
  return modifier.overlap.kind === "reductionCap";
}

function spellContribution(change: SpeedModifierChange): SpeedContribution {
  return Match.value(change).pipe(
    Match.when({ kind: "delta" }, ({ deltaFeet }) => ({
      role: "delta" as const,
      source: "spellEffect" as const,
      deltaFeet,
    })),
    Match.when({ kind: "ratio" }, ({ numerator, denominator }) => ({
      role: "ratio" as const,
      source: "spellEffect" as const,
      numerator,
      denominator,
    })),
    Match.when({ kind: "zero" }, () => ({
      role: "zero" as const,
      source: "spellEffect" as const,
    })),
    Match.exhaustive,
  );
}

// A feature's modifier names its feature, in the role of its change.
function featureContribution(
  modifier: FeatureSpeedModifier,
): SpeedContribution {
  return Match.value(modifier).pipe(
    Match.when(
      { change: { kind: "delta" } },
      ({ overlap, change }): SpeedContribution => ({
        role: "delta",
        source: overlap.feature,
        deltaFeet: change.deltaFeet,
      }),
    ),
    Match.when(
      { change: { kind: "ratio" } },
      ({ overlap, change }): SpeedContribution => ({
        role: "ratio",
        source: overlap.feature,
        numerator: change.numerator,
        denominator: change.denominator,
      }),
    ),
    Match.when(
      { change: { kind: "zero" } },
      ({ overlap }): SpeedContribution => ({
        role: "zero",
        source: overlap.feature,
      }),
    ),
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

function speedChangeReduces(change: SpeedModifierChange): boolean {
  return Match.value(change).pipe(
    Match.when({ kind: "delta" }, ({ deltaFeet }) => Number(deltaFeet) < 0),
    Match.when(
      { kind: "ratio" },
      ({ numerator, denominator }) => numerator < denominator,
    ),
    Match.when({ kind: "zero" }, () => true),
    Match.exhaustive,
  );
}

// RAW: "Combining Spell Effects": castings of one spell don't combine; of
// each kind of change, only the most potent applies, or the most recent of
// equally potent castings.
function spellModifierContributions(
  modifiers: readonly SpellSpeedModifierEffect[],
): readonly SpeedContribution[] {
  const changeKinds = [...new Set(modifiers.map(({ change }) => change.kind))];
  return changeKinds.flatMap((kind) =>
    combinedSpellEffects(
      modifiers
        .filter(({ change }) => change.kind === kind)
        .map(({ overlap, change }) => ({
          spellCombiningKey: overlap.spellCombiningKey,
          change,
        })),
      (casting) => speedChangePotency(casting.change),
    ).map((casting) => spellContribution(casting.change)),
  );
}

// Of a feature whose text names only the most recent (Hamstring Blow, Steady
// Aim), the last to begin applies.
function mostRecentContributions(
  modifiers: readonly FeatureSpeedModifierEffect[],
): readonly SpeedContribution[] {
  return modifiers.flatMap((modifier, index) =>
    modifier.overlap.kind === "mostRecentOnly" &&
    !modifiers
      .slice(index + 1)
      .some((later) => later.overlap.feature === modifier.overlap.feature)
      ? [featureContribution(modifier)]
      : [],
  );
}

// A capped feature's reductions together reduce Speed by no more than its
// cap: two Slows reduce it by 10 feet.
function cappedReductionContributions(
  modifiers: readonly FeatureSpeedModifierEffect[],
): readonly SpeedContribution[] {
  const capped = modifiers.filter(isCappedSpeedReductionEffect);
  const features: readonly SpeedReductionCapFeature[] = [
    ...new Set(capped.map(({ overlap }) => overlap.feature)),
  ];
  return features.flatMap((feature) => {
    const reduction = capped
      .filter(({ overlap }) => overlap.feature === feature)
      .reduce((total, { change }) => total - Number(change.deltaFeet), 0);
    return delta(
      feature,
      -Math.min(Number(SPEED_REDUCTION_CAP_FEET[feature]), reduction),
    );
  });
}

// A feature's modifiers overlap as its text states: only the most recent
// applies, or together they reduce Speed by no more than a cap. Each
// modifier of a feature whose text states neither applies (Stunning Strike, a
// Stat Block attack).
function featureModifierContributions(
  modifiers: readonly FeatureSpeedModifierEffect[],
): readonly SpeedContribution[] {
  return [
    ...mostRecentContributions(modifiers),
    ...modifiers
      .filter(({ overlap }) => overlap.kind === "eachApplies")
      .map(featureContribution),
    ...cappedReductionContributions(modifiers),
  ];
}

function speedModifierContributions(
  combatant: BattleCreatureState,
): readonly SpeedContribution[] {
  const modifiers = combatant.activeEffects.filter(isSpeedModifierEffect);
  const movementIsFree = unhinderedMovementEffect(combatant) !== undefined;
  return [
    ...spellModifierContributions(
      modifiers
        .filter(isSpellSpeedModifierEffect)
        .filter(({ change }) => !movementIsFree || !speedChangeReduces(change)),
    ),
    ...featureModifierContributions(
      modifiers.filter(isFeatureSpeedModifierEffect),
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
    armorBurdensApply(combatantArmorMagicInEffect(state, combatant)) &&
    combatantD20AbilityScore(state, combatant, "str") <
      Number(strengthRequirement)
    ? -HEAVY_ARMOR_STRENGTH_SPEED_REDUCTION_FEET
    : 0;
}

function ratioContributions(
  state: BattleState,
  combatant: BattleCreatureState,
  modifiers: readonly SpeedContribution[],
): readonly SpeedContribution[] {
  const movementIsFree = unhinderedMovementEffect(combatant) !== undefined;
  const turnConstraint = combatant.activeEffects.flatMap((effect) => {
    if (effect.kind !== "saveGatedTurnConstraintBundle" || movementIsFree)
      return [];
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

function charmedSpeedIsZero(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  const movementIsFree = unhinderedMovementEffect(combatant) !== undefined;
  return combatant.activeEffects.some(
    (effect) =>
      combatantConditionEffectHasCharmedConsequences(
        state,
        combatant,
        effect,
      ) &&
      !(
        movementIsFree &&
        isConditionActiveEffect(effect) &&
        effect.magical === true
      ),
  );
}

function zeroContributions(
  state: BattleState,
  combatant: BattleCreatureState,
  modifiers: readonly SpeedContribution[],
): readonly SpeedContribution[] {
  return [
    ...(zeroHpLifecycleIsTerminal(combatant)
      ? [{ role: "zero" as const, source: "death" as const }]
      : []),
    // A grapple link holds the target even before its condition is set.
    ...(state.grapples.some(
      (grapple) => grapple.targetId === combatant.combatantId,
    )
      ? [{ role: "zero" as const, source: "grappleLink" as const }]
      : []),
    ...(attachmentsOf(state, combatant.combatantId).some(
      ({ effect }) => effect.sourceMovesOnlyWithTarget === true,
    )
      ? [{ role: "zero" as const, source: "attachment" as const }]
      : []),
    ...SPEED_ZERO_CONDITIONS.filter((condition) =>
      hasCondition(combatantConditions(state, combatant), condition),
    ).map((condition) => ({
      role: "zero" as const,
      source: "targetCondition" as const,
      condition,
    })),
    ...withRole(modifiers, "zero"),
    ...(charmedSpeedIsZero(state, combatant)
      ? [{ role: "zero" as const, source: "conditionEffect" as const }]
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
