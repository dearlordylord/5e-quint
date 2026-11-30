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
import type {
  BattleActiveEffect,
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectEnd,
} from "./types.ts";

const SAVE_GATED_CONDITION_WITH_REPEAT_CONDITIONS = [
  "prone",
  "incapacitated",
] as const satisfies ReadonlyArray<Condition>;

const CONDITION_APPLYING_ACTIVE_EFFECT_KINDS = [
  "condition",
  "stagedSaveConditionPendingRepeat",
  "stagedSaveConditionApplied",
  "saveGatedConditionWithRepeat",
] as const satisfies ReadonlyArray<BattleActiveEffect["kind"]>;

/** An active effect that gives its creature one or more conditions while it lasts. */
export type ConditionApplyingActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: (typeof CONDITION_APPLYING_ACTIVE_EFFECT_KINDS)[number] }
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

/** Whether this active effect is a condition effect with this kind of ending clause. */
export function isConditionActiveEffectEndingBy<
  End extends ConditionEffectEnd["kind"],
>(
  effect: BattleActiveEffect,
  end: End,
): effect is BattleActiveEffect & ConditionActiveEffectEndingBy<End> {
  return effect.kind === "condition" && effect.end.kind === end;
}

/** The conditions this active effect gives. */
export function activeEffectConditions(
  effect: ConditionApplyingActiveEffect,
): readonly Condition[] {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      condition: ({ conditions }) => conditions,
      stagedSaveConditionPendingRepeat: () => ["incapacitated" as const],
      stagedSaveConditionApplied: () => ["unconscious" as const],
      saveGatedConditionWithRepeat: () =>
        SAVE_GATED_CONDITION_WITH_REPEAT_CONDITIONS,
    }),
  );
}

/** Whether this condition effect gives this condition. */
export function givesCondition(
  effect: ConditionActiveEffect,
  condition: Condition,
): boolean {
  const conditions: readonly Condition[] = effect.conditions;
  return conditions.includes(condition);
}

/** Whether this condition effect gives exactly these conditions, in this order. */
export function givesSameConditions(
  effect: ConditionActiveEffect,
  conditions: readonly Condition[],
): boolean {
  return (
    effect.conditions.length === conditions.length &&
    effect.conditions.every(
      (condition, index) => condition === conditions[index],
    )
  );
}

/** The stored facts a creature's conditions derive from. */
export type ConditionLedgerCreature = Pick<
  BattleCreatureState,
  "standaloneConditions" | "activeEffects"
>;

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
  const standalone = immunities.reduce(
    (conditions, immunity) => removeCondition(conditions, immunity.condition),
    creature.standaloneConditions,
  );
  return creature.activeEffects
    .filter(isConditionApplyingActiveEffect)
    .flatMap(activeEffectConditions)
    .filter(
      (condition) =>
        !immunities.some((immunity) => immunity.condition === condition),
    )
    .reduce(applyCondition, standalone);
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
): Conditions {
  const immuneToUnconscious = conditionImmunities(activeEffects).some(
    (immunity) => immunity.condition === "unconscious",
  );
  return !immuneToUnconscious &&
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
        ),
      }
    : {
        ...combatant,
        activeEffects,
        standaloneConditions: standaloneConditionsWithActiveEffects(
          combatant.standaloneConditions,
          activeEffects,
        ),
      };
}
