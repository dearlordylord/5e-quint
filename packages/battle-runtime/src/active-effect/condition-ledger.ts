// A creature's conditions, derived from what gives each one: its standalone
// conditions, and the conditions its active effects give.
// RAW:
// - .references/srd-5.2.1/rules-glossary.md, "Condition": "A condition is a
//   temporary game state. The definition of a condition says how it affects
//   its recipient, and various rules define how to end a condition."
// - "Unconscious": "You have the Incapacitated and Prone conditions ... When
//   this condition ends, you remain Prone."
// - "Immunity": a creature immune to a condition isn't affected by it.
// This module is a value leaf: it reads a creature's stored facts only.
import {
  applyCondition,
  removeCondition,
  type ConditionState,
} from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import { Match } from "effect";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { BattleActiveEffect } from "./types.ts";

const SAVE_GATED_CONDITION_WITH_REPEAT_CONDITIONS = [
  "prone",
  "incapacitated",
] as const satisfies ReadonlyArray<Condition>;
const SAVE_GATED_AREA_CONTROL_CONDITIONS = [
  "charmed",
  "incapacitated",
] as const satisfies ReadonlyArray<Condition>;

const CONDITION_APPLYING_ACTIVE_EFFECT_KINDS = [
  "spellCondition",
  "unitFeatureCondition",
  "unitFeatureConditionEndTurnSave",
  "targetActionEndedSpellCondition",
  "spellConditionRepeatSave",
  "spellConditionEndTurnSave",
  "spellConditionCountedEndTurnSave",
  "stagedSaveConditionPendingRepeat",
  "stagedSaveConditionApplied",
  "saveGatedConditionWithRepeat",
  "saveGatedAreaControl",
] as const satisfies ReadonlyArray<BattleActiveEffect["kind"]>;

/** An active effect that gives its creature one or more conditions while it lasts. */
export type ConditionApplyingActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: (typeof CONDITION_APPLYING_ACTIVE_EFFECT_KINDS)[number] }
>;

/** A condition-giving active effect that gives exactly one condition. */
export type SingleConditionApplyingActiveEffect = Exclude<
  ConditionApplyingActiveEffect,
  Extract<
    BattleActiveEffect,
    { readonly kind: "saveGatedConditionWithRepeat" | "saveGatedAreaControl" }
  >
>;

/** Whether this active effect gives its creature conditions. */
export function isConditionApplyingActiveEffect(
  effect: BattleActiveEffect,
): effect is ConditionApplyingActiveEffect {
  return (
    CONDITION_APPLYING_ACTIVE_EFFECT_KINDS as ReadonlyArray<
      BattleActiveEffect["kind"]
    >
  ).includes(effect.kind);
}

/** The one condition this active effect gives. */
export function activeEffectCondition(
  effect: SingleConditionApplyingActiveEffect,
): Condition {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      spellCondition: ({ condition }) => condition,
      unitFeatureCondition: ({ condition }) => condition,
      unitFeatureConditionEndTurnSave: ({ condition }) => condition,
      targetActionEndedSpellCondition: ({ condition }) => condition,
      spellConditionRepeatSave: ({ condition }) => condition,
      spellConditionEndTurnSave: ({ condition }) => condition,
      spellConditionCountedEndTurnSave: ({ condition }) => condition,
      stagedSaveConditionPendingRepeat: (): Condition => "incapacitated",
      stagedSaveConditionApplied: (): Condition => "unconscious",
    }),
  );
}

/** The conditions this active effect gives. */
export function activeEffectConditions(
  effect: ConditionApplyingActiveEffect,
): readonly Condition[] {
  if (effect.kind === "saveGatedConditionWithRepeat") {
    return SAVE_GATED_CONDITION_WITH_REPEAT_CONDITIONS;
  }
  if (effect.kind === "saveGatedAreaControl") {
    return SAVE_GATED_AREA_CONTROL_CONDITIONS;
  }
  return [activeEffectCondition(effect)];
}

/** The stored facts a creature's conditions derive from. */
export type ConditionLedgerCreature = Pick<
  BattleCreatureState,
  "standaloneConditions" | "activeEffects"
> &
  Partial<Pick<BattleCreatureState, "origin">>;

function conditionImmunities(
  activeEffects: readonly BattleActiveEffect[],
): readonly Extract<
  BattleActiveEffect,
  { readonly kind: "conditionImmunity" }
>[] {
  return activeEffects.filter(
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "conditionImmunity" }
    > => effect.kind === "conditionImmunity",
  );
}

/**
 * A creature's conditions: its standalone conditions and the conditions its
 * active effects give, less those an effect makes it immune to while that
 * effect lasts.
 */
export function combatantConditions(
  creature: ConditionLedgerCreature,
): ConditionState {
  const immunities = conditionImmunities(creature.activeEffects);
  const immuneToProne =
    immunities.some(({ condition }) => condition === "prone") ||
    (creature.origin?.kind === "statBlock" &&
      creature.origin.mechanics.immunities.conditions.includes("prone"));
  const standalone = immunities.reduce(
    (conditions, immunity) => removeCondition(conditions, immunity.condition),
    creature.standaloneConditions,
  );
  const conditions = creature.activeEffects
    .filter(isConditionApplyingActiveEffect)
    .flatMap(activeEffectConditions)
    .filter(
      (condition) =>
        !immunities.some((immunity) => immunity.condition === condition),
    )
    .reduce(applyCondition, standalone);
  return immuneToProne ? { ...conditions, prone: false } : conditions;
}

/**
 * Standalone conditions once a creature has these active effects. An effect
 * that gives Unconscious also gives Prone, which outlasts it: "When this
 * condition ends, you remain Prone." An effect's Unconscious that the creature
 * is immune to doesn't affect it, so it leaves no Prone behind.
 */
export function standaloneConditionsWithActiveEffects<
  Conditions extends ConditionState,
>(
  standaloneConditions: Conditions,
  activeEffects: readonly BattleActiveEffect[],
  origin: BattleCreatureState["origin"],
): Conditions {
  const preventsProne = (condition: string) =>
    condition === "unconscious" || condition === "prone";
  const immune =
    conditionImmunities(activeEffects).some(({ condition }) =>
      preventsProne(condition),
    ) ||
    (origin.kind === "statBlock" &&
      origin.mechanics.immunities.conditions.some(preventsProne));
  return !immune &&
    !standaloneConditions.prone &&
    activeEffects
      .filter(isConditionApplyingActiveEffect)
      .some((effect) => activeEffectConditions(effect).includes("unconscious"))
    ? { ...standaloneConditions, prone: true }
    : standaloneConditions;
}

/**
 * A creature with these active effects. Their conditions follow from them;
 * an effect's Unconscious leaves the creature Prone once it ends.
 */
export function battleCreatureWithActiveEffects(
  combatant: BattleCreatureState,
  activeEffects: readonly BattleActiveEffect[],
): BattleCreatureState {
  // The two branches are the same update. They are split so that each keeps
  // its knock-out lifecycle: a knocked-out creature's standalone conditions
  // stay `KnockedOutConditionState`, which one object over the union loses.
  return combatant.positiveHpUnconscious === null
    ? {
        ...combatant,
        activeEffects,
        standaloneConditions: standaloneConditionsWithActiveEffects(
          combatant.standaloneConditions,
          activeEffects,
          combatant.origin,
        ),
      }
    : {
        ...combatant,
        activeEffects,
        standaloneConditions: standaloneConditionsWithActiveEffects(
          combatant.standaloneConditions,
          activeEffects,
          combatant.origin,
        ),
      };
}
