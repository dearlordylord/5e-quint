// KERNEL-COVERAGE: runtime-owner BATTLE.CONDITION.PETRIFIED_DEFENSES
// A creature's conditions, derived from what gives each one: its standalone
// conditions, and the conditions its active effects give.
// RAW:
// - .references/srd-5.2.1/rules-glossary.md, "Condition": "A condition is a
//   temporary game state. The definition of a condition says how it affects
//   its recipient, and various rules define how to end a condition."
// - "Unconscious": "You have the Incapacitated and Prone conditions ... When
//   this condition ends, you remain Prone."
// - "Immunity": a creature immune to a condition isn't affected by it.
// This module is a value leaf: it reads a creature's stored facts, and the
// condition immunities its caller reads from the battle's auras.
import {
  applyCondition,
  removeCondition,
  type ConditionState,
} from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import type {
  BattleActiveEffect,
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectEnd,
} from "./types.ts";

/** Whether this active effect gives its creature conditions. */
export function isConditionActiveEffect(
  effect: BattleActiveEffect,
): effect is BattleActiveEffect & ConditionActiveEffect {
  return effect.kind === "condition";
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

// The conditions an effect on the creature, or an aura it benefits from, makes
// it immune to.
function effectAndAuraConditionImmunities(
  creature: ConditionLedgerCreature,
  auraImmunities: readonly Condition[],
): readonly Condition[] {
  return [
    ...conditionImmunities(creature.activeEffects).map(
      ({ condition }) => condition,
    ),
    ...auraImmunities,
  ];
}

/**
 * Whether this effect's Charmed also gives the creature the Incapacitated
 * condition and a Speed of 0: it does unless the creature is immune to
 * Charmed.
 */
export function conditionEffectHasCharmedConsequences(
  creature: ConditionLedgerCreature,
  auraImmunities: readonly Condition[],
  effect: BattleActiveEffect,
): boolean {
  return (
    isConditionActiveEffect(effect) &&
    effect.speed?.kind === "zeroWhileCharmed" &&
    givesCondition(effect, "charmed") &&
    !effectAndAuraConditionImmunities(creature, auraImmunities).includes(
      "charmed",
    ) &&
    !(
      creature.origin?.kind === "statBlock" &&
      creature.origin.mechanics.immunities.conditions.includes("charmed")
    )
  );
}

/**
 * A creature's conditions: its standalone conditions, the conditions its
 * active effects give, those of a monster attached to it included, and those a
 * grapple gives it, less those an effect or an aura makes it immune to while
 * that effect or aura lasts. RAW:
 * rules-glossary.md, "Immunity": "If you have Immunity to a damage type or a
 * condition, it doesn't affect you in any way." `auraImmunities` are the conditions the auras the creature
 * benefits from make it immune to (Aura of Courage, Aura of Devotion): facts
 * of the battle, not of the creature, so the caller reads them from it.
 * `grappleConditions`, the conditions it has while Grappled, are too. A
 * Petrified creature has Immunity to the Poisoned condition (rules-glossary.md,
 * "Petrified").
 */
export function combatantConditionsUnderAuras(
  creature: ConditionLedgerCreature,
  auraImmunities: readonly Condition[],
  grappleConditions: readonly Condition[],
): ConditionState {
  const conditions = conditionsLessImmunities(
    creature,
    auraImmunities,
    grappleConditions,
  );
  return conditions.petrified && !auraImmunities.includes("poisoned")
    ? conditionsLessImmunities(
        creature,
        [...auraImmunities, "poisoned"],
        grappleConditions,
      )
    : conditions;
}

function conditionsLessImmunities(
  creature: ConditionLedgerCreature,
  auraImmunities: readonly Condition[],
  grappleConditions: readonly Condition[],
): ConditionState {
  const immunities = effectAndAuraConditionImmunities(creature, auraImmunities);
  const immuneToProne =
    immunities.includes("prone") ||
    (creature.origin?.kind === "statBlock" &&
      creature.origin.mechanics.immunities.conditions.includes("prone"));
  const standalone = immunities.reduce(
    (conditions, immunity) => removeCondition(conditions, immunity),
    creature.standaloneConditions,
  );
  const conditions = creature.activeEffects
    .filter(isConditionActiveEffect)
    .filter((effect) => !dependsOnConditionIn(effect, immunities))
    .flatMap((effect): readonly Condition[] =>
      conditionEffectHasCharmedConsequences(creature, auraImmunities, effect)
        ? [...effect.conditions, "incapacitated"]
        : effect.conditions,
    )
    .concat(
      unappliedConditionsAffecting(creature, [
        ...grappleConditions,
        ...monsterHoldConditions(creature),
      ]),
    )
    .filter((condition) => !immunities.includes(condition))
    .reduce(applyCondition, standalone);
  return immuneToProne ? { ...conditions, prone: false } : conditions;
}

// Whether the effect gives its conditions only while one of these affects the
// creature: "While Poisoned, the target has the Unconscious condition".
function dependsOnConditionIn(
  effect: ConditionActiveEffect,
  conditions: readonly Condition[],
): boolean {
  return (
    effect.end.kind === "dependentConditionEndsOnDamage" &&
    conditions.includes(effect.conditions[0])
  );
}

// What a monster that holds on to the creature gives it: the Cloaker's own
// condition, or the one a Darkmantle or an Animated Rug that covers it gives.
function monsterHoldConditions({
  activeEffects,
}: ConditionLedgerCreature): readonly Condition[] {
  return activeEffects.flatMap((effect) =>
    effect.kind === "attachedMonster"
      ? [effect.targetCondition, effect.covering?.condition].filter(
          (condition) => condition !== undefined,
        )
      : effect.kind === "smotheringGrapple"
        ? [effect.covering.condition]
        : [],
  );
}

// A stat block's own condition immunities also keep off the conditions of a
// grapple or an attached monster: no application checked them, as one does for
// a standalone condition.
function unappliedConditionsAffecting(
  creature: ConditionLedgerCreature,
  conditions: readonly Condition[],
): readonly Condition[] {
  const { origin } = creature;
  return origin?.kind === "statBlock"
    ? conditions.filter(
        (condition) =>
          !origin.mechanics.immunities.conditions.includes(condition),
      )
    : conditions;
}

/**
 * A creature's conditions apart from what the auras it benefits from make it
 * immune to, and from what a grapple gives it. Whether an aura is active reads
 * its origin's conditions this way (ASSUMPTIONS A98).
 */
export function combatantConditionsApartFromAuras(
  creature: ConditionLedgerCreature,
): ConditionState {
  return combatantConditionsUnderAuras(creature, [], []);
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
  const immunities = conditionImmunities(activeEffects).map(
    ({ condition }) => condition,
  );
  const immune =
    immunities.some(preventsProne) ||
    (origin.kind === "statBlock" &&
      origin.mechanics.immunities.conditions.some(preventsProne));
  return !immune &&
    !standaloneConditions.prone &&
    activeEffects
      .filter(isConditionActiveEffect)
      .some(
        (effect) =>
          givesCondition(effect, "unconscious") &&
          !dependsOnConditionIn(effect, immunities),
      )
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
