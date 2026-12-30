// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.CONSTANT_CONDITION
// KERNEL-COVERAGE: runtime-owner BATTLE.CONDITION.PETRIFIED_DEFENSES
// A creature's conditions, derived from what gives each one: its standalone
// conditions, those its Stat Block's traits say it has, and the conditions its
// active effects give.
// RAW:
// - .references/srd-5.2.1/rules-glossary.md, "Condition": "A condition is a
//   temporary game state. The definition of a condition says how it affects
//   its recipient, and various rules define how to end a condition."
// - "Unconscious": "You have the Incapacitated and Prone conditions ... When
//   this condition ends, you remain Prone."
// - "Immunity": a creature immune to a condition isn't affected by it.
// This module is a value leaf: it reads a creature's stored facts, and the
// condition immunities its caller reads from the battle: its auras' and those
// of the magic items the creature wears.
import {
  applyCondition,
  removeCondition,
  type ConditionState,
} from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import {
  creatureReturnedToTrueForm,
  spellShapeShiftedFormEffect,
} from "./assumed-form.ts";
import type {
  BattleActiveEffect,
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectEnd,
} from "./types.ts";
import {
  unhinderedMovementBlocksCondition,
  unhinderedMovementEffect,
} from "./unhindered-movement.ts";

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

/** A condition that lasts "until you or your allies deal damage to the target". */
export type ConditionEndedByCastersSide =
  ConditionActiveEffectEndingBy<"escape"> & {
    readonly end: {
      readonly escape: { readonly kind: "targetDamagedByCasterOrAlly" };
    };
  };

/** Whether damage from this condition's caster or the caster's allies ends it. */
export function isConditionEndedByCastersSide(
  effect: BattleActiveEffect,
): effect is BattleActiveEffect & ConditionEndedByCastersSide {
  return (
    isConditionActiveEffectEndingBy(effect, "escape") &&
    effect.end.escape.kind === "targetDamagedByCasterOrAlly"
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

// The conditions an effect on the creature, or what its caller grants, makes it
// immune to.
function effectAndGrantedConditionImmunities(
  creature: ConditionLedgerCreature,
  grantedImmunities: readonly Condition[],
): readonly Condition[] {
  return [
    ...conditionImmunities(creature.activeEffects).map(
      ({ condition }) => condition,
    ),
    ...grantedImmunities,
  ];
}

function statBlockConditionImmunities({
  origin,
}: ConditionLedgerCreature): readonly (Condition | "exhaustion")[] {
  return origin?.kind === "statBlock"
    ? origin.mechanics.immunities.conditions
    : [];
}

// The conditions its Stat Block's traits say it has, which nothing in the battle
// gave it: "The stalker has the Invisible condition."
function statBlockConstantConditions({
  origin,
}: ConditionLedgerCreature): readonly Condition[] {
  return origin?.kind === "statBlock"
    ? origin.mechanics.constantConditions
    : [];
}

/**
 * Whether this effect's Charmed also gives the creature the Incapacitated
 * condition and a Speed of 0: it does unless the creature is immune to
 * Charmed.
 */
export function conditionEffectHasCharmedConsequences(
  creature: ConditionLedgerCreature,
  grantedImmunities: readonly Condition[],
  effect: BattleActiveEffect,
): boolean {
  return (
    isConditionActiveEffect(effect) &&
    effect.speed?.kind === "zeroWhileCharmed" &&
    givesCondition(effect, "charmed") &&
    !effectAndGrantedConditionImmunities(creature, grantedImmunities).includes(
      "charmed",
    ) &&
    !statBlockConditionImmunities(creature).includes("charmed")
  );
}

/**
 * A creature's conditions: its standalone conditions, those its Stat Block's
 * traits say it has, those its active effects give, those of a monster holding
 * on to it included, and those a grapple or a soundless area gives it, less
 * those an effect, an aura or a worn magic item makes it immune to while that
 * lasts, and those its Stat Block makes it immune to. RAW: rules-glossary.md,
 * "Immunity": "If you have Immunity to a damage type or a condition, it
 * doesn't affect you in any way." `grantedImmunities` are the conditions the
 * auras the creature benefits from (Aura of Courage, Aura of Devotion) and the
 * magic items it still wears (Periapt of Proof against Poison) make it immune
 * to: facts of the battle, not of the creature, so the caller reads them from
 * it. `battleConditions`, the conditions it has while Grappled or in a
 * soundless area, are too. An effect that keeps movement free also stops
 * magical Paralyzed and Restrained while it lasts (Freedom of Movement). A
 * Petrified creature has Immunity to the Poisoned condition
 * (rules-glossary.md, "Petrified").
 */
export function combatantConditionsUnderImmunities(
  creature: ConditionLedgerCreature,
  grantedImmunities: readonly Condition[],
  battleConditions: readonly Condition[],
): ConditionState {
  const conditions = conditionsLessImmunities(
    creature,
    grantedImmunities,
    battleConditions,
  );
  return conditions.petrified && !grantedImmunities.includes("poisoned")
    ? conditionsLessImmunities(
        creature,
        [...grantedImmunities, "poisoned"],
        battleConditions,
      )
    : conditions;
}

function conditionsLessImmunities(
  creature: ConditionLedgerCreature,
  grantedImmunities: readonly Condition[],
  battleConditions: readonly Condition[],
): ConditionState {
  const immunities = effectAndGrantedConditionImmunities(
    creature,
    grantedImmunities,
  );
  const statBlockImmunities = statBlockConditionImmunities(creature);
  const immuneToProne = [...immunities, ...statBlockImmunities].includes(
    "prone",
  );
  const standalone = immunities.reduce(
    (conditions, immunity) => removeCondition(conditions, immunity),
    statBlockConstantConditions(creature).reduce(
      applyCondition,
      creature.standaloneConditions,
    ),
  );
  const movementIsFree = unhinderedMovementEffect(creature) !== undefined;
  const conditions = creature.activeEffects
    .filter(isConditionActiveEffect)
    .filter((effect) => !dependsOnConditionIn(effect, immunities))
    .flatMap((effect): readonly Condition[] => {
      const given: readonly Condition[] = conditionEffectHasCharmedConsequences(
        creature,
        grantedImmunities,
        effect,
      )
        ? [...effect.conditions, "incapacitated"]
        : effect.conditions;
      return movementIsFree
        ? given.filter(
            (condition) =>
              !unhinderedMovementBlocksCondition(effect, condition),
          )
        : given;
    })
    .concat(battleConditions, monsterHoldConditions(creature))
    .filter(
      (condition) =>
        !immunities.includes(condition) &&
        !statBlockImmunities.includes(condition),
    )
    .reduce(applyCondition, standalone);
  return immuneToProne ? { ...conditions, prone: false } : conditions;
}

// Whether the effect gives its conditions only while one of these affects the
// creature: "While Poisoned, the target has the Unconscious condition".
function dependsOnConditionIn(
  effect: ConditionActiveEffect,
  conditions: readonly Condition[],
): boolean {
  const [required] = effect.conditions;
  return (
    effect.end.kind === "dependentConditionEndsOnDamage" &&
    required !== undefined &&
    conditions.includes(required)
  );
}

function monsterHoldConditions({
  activeEffects,
}: ConditionLedgerCreature): readonly Condition[] {
  return activeEffects.flatMap(monsterHoldEffectConditions);
}

// What a monster that holds on to the creature gives it: the Cloaker's own
// condition, or the one a Darkmantle or an Animated Rug that covers it gives.
function monsterHoldEffectConditions(
  effect: BattleActiveEffect,
): readonly Condition[] {
  return effect.kind === "attachedMonster"
    ? [effect.targetCondition, effect.covering?.condition].filter(
        (condition) => condition !== undefined,
      )
    : effect.kind === "smotheringGrapple"
      ? [effect.covering.condition]
      : [];
}

/** The conditions that the effect itself gives, whatever the creature is immune to. */
export function activeEffectConditions(
  effect: BattleActiveEffect,
): readonly Condition[] {
  return isConditionActiveEffect(effect)
    ? effect.conditions
    : monsterHoldEffectConditions(effect);
}

/**
 * A creature's conditions apart from what the auras it benefits from and the
 * magic items it wears make it immune to, and from what a grapple or a soundless
 * area gives it. Whether an aura is active reads its origin's conditions this way
 * (ASSUMPTIONS A98), and a character takes these back to its sheet.
 */
export function combatantOwnConditions(
  creature: ConditionLedgerCreature,
): ConditionState {
  return combatantConditionsUnderImmunities(creature, [], []);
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
  creature: BattleCreatureState,
  activeEffects: readonly BattleActiveEffect[],
): BattleCreatureState {
  const combatant =
    spellShapeShiftedFormEffect({ activeEffects }) === undefined
      ? creatureReturnedToTrueForm(creature)
      : creature;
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
