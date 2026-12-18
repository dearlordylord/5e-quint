import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import { type ConditionLedgerCreature } from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
} from "../battle-state-execution.ts";
import { type EmanationAuraBattle } from "./emanation-aura-membership.ts";
/** The battle facts a combatant's conditions derive from. */
export type CombatantConditionsBattle = EmanationAuraBattle;
/**
 * Battle facts with no auras: what a creature's conditions read once it has
 * left the battle, as when its character takes them back to its sheet.
 */
export declare const BATTLE_WITHOUT_AURAS: CombatantConditionsBattle;
/**
 * The combatant's conditions: its standalone conditions and those its active
 * effects give, less those an effect, or an active aura it benefits from,
 * makes it immune to.
 */
export declare function combatantConditions(
  battle: CombatantConditionsBattle,
  creature: ConditionLedgerCreature & Pick<BattleCreatureState, "combatantId">,
): ConditionState;
/**
 * Whether this effect's Charmed also gives the combatant the Incapacitated
 * condition and a Speed of 0: not while an effect or an active aura makes it
 * immune to Charmed.
 */
export declare function combatantConditionEffectHasCharmedConsequences(
  battle: CombatantConditionsBattle,
  creature: ConditionLedgerCreature & Pick<BattleCreatureState, "combatantId">,
  effect: BattleActiveEffect,
): boolean;
