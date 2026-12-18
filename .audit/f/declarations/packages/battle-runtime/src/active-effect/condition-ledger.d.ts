import { type ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import type {
  BattleActiveEffect,
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectEnd,
} from "./types.ts";
/** Whether this active effect gives its creature conditions. */
export declare function isConditionActiveEffect(
  effect: BattleActiveEffect,
): effect is BattleActiveEffect & ConditionActiveEffect;
/** Whether this active effect is a condition effect with this kind of ending clause. */
export declare function isConditionActiveEffectEndingBy<
  End extends ConditionEffectEnd["kind"],
>(
  effect: BattleActiveEffect,
  end: End,
): effect is BattleActiveEffect & ConditionActiveEffectEndingBy<End>;
/** Whether this condition effect gives this condition. */
export declare function givesCondition(
  effect: ConditionActiveEffect,
  condition: Condition,
): boolean;
/** Whether this condition effect gives exactly these conditions, in this order. */
export declare function givesSameConditions(
  effect: ConditionActiveEffect,
  conditions: readonly Condition[],
): boolean;
/** The stored facts a creature's conditions derive from. */
export type ConditionLedgerCreature = Pick<
  BattleCreatureState,
  "standaloneConditions" | "activeEffects"
> &
  Partial<Pick<BattleCreatureState, "origin">>;
/**
 * Whether this effect's Charmed also gives the creature the Incapacitated
 * condition and a Speed of 0: it does unless the creature is immune to
 * Charmed.
 */
export declare function conditionEffectHasCharmedConsequences(
  creature: ConditionLedgerCreature,
  auraImmunities: readonly Condition[],
  effect: BattleActiveEffect,
): boolean;
/**
 * A creature's conditions: its standalone conditions and the conditions its
 * active effects give, less those an effect or an aura makes it immune to
 * while that effect or aura lasts. RAW: rules-glossary.md, "Immunity": "If
 * you have Immunity to a damage type or a condition, it doesn't affect you in
 * any way." `auraImmunities` are the conditions the auras the creature
 * benefits from make it immune to (Aura of Courage, Aura of Devotion): facts
 * of the battle, not of the creature, so the caller reads them from it.
 */
export declare function combatantConditionsUnderAuras(
  creature: ConditionLedgerCreature,
  auraImmunities: readonly Condition[],
): ConditionState;
/**
 * A creature's conditions apart from what the auras it benefits from make it
 * immune to. Whether an aura is active reads its origin's conditions this way
 * (ASSUMPTIONS A98).
 */
export declare function combatantConditionsApartFromAuras(
  creature: ConditionLedgerCreature,
): ConditionState;
/**
 * Standalone conditions once a creature has these active effects. An effect
 * that gives Unconscious also gives Prone, which outlasts it: "When this
 * condition ends, you remain Prone." An effect's Unconscious that the creature
 * is immune to doesn't affect it, so it leaves no Prone behind.
 */
export declare function standaloneConditionsWithActiveEffects<
  Conditions extends ConditionState,
>(
  standaloneConditions: Conditions,
  activeEffects: readonly BattleActiveEffect[],
  origin: BattleCreatureState["origin"],
): Conditions;
/**
 * A creature with these active effects. Their conditions follow from them;
 * an effect's Unconscious leaves the creature Prone once it ends.
 */
export declare function battleCreatureWithActiveEffects(
  combatant: BattleCreatureState,
  activeEffects: readonly BattleActiveEffect[],
): BattleCreatureState;
