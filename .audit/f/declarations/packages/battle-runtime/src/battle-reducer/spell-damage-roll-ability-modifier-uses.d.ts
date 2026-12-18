import type { DamageType } from "@dnd/shared/types";
import type { DiceExpr } from "@dnd/surface/surface/types";
import type { BattleTurnAnchor } from "../active-effect/types.ts";
import {
  type BattleFill,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleSpellCasting,
  type BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { type SpellDamageRollAbilityModifierOptions } from "./spell-damage-roll-ability-modifier.ts";
/**
 * The state with the modifiers the damage rolls took recorded as the
 * casting's uses, so the casting's later rolls don't offer them again.
 */
export declare function stateWithSpellDamageRollAbilityModifierUses(
  state: BattleState,
  casterId: CombatantId,
  casting: BattleSpellCasting,
  damageRolls: readonly BattleFill[],
): BattleState;
/**
 * A cast's result with the modifiers its damage rolls took recorded against
 * the casting: the cast subject's spell procedure on the current turn.
 */
export declare function castResultWithSpellDamageRollAbilityModifierUses(
  result: BattleResolutionResult,
  cast: {
    readonly subject: {
      readonly actorId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
    };
    readonly fills: readonly BattleFill[];
  },
): BattleResolutionResult;
/**
 * A lasting spell's later damage roll's source: the caster, the spell
 * procedure they cast and the turn they cast it on.
 */
export type LaterSpellDamageRollSource = {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly castOn: BattleTurnAnchor;
};
/**
 * The modifiers the caster can add to a lasting spell's later damage roll:
 * those of features whose filter admits the spell that its casting hasn't
 * used on an earlier roll (ASSUMPTIONS.md A95).
 */
export declare function laterSpellDamageRollAbilityModifierOptions(
  state: BattleState,
  source: LaterSpellDamageRollSource,
  damageType: DamageType,
): SpellDamageRollAbilityModifierOptions;
/**
 * The amount the modifiers a later damage roll names add to it. Its fill's
 * validation ({@link validateLaterSpellDamageRollFill}) checks them against
 * the hole's offer; the amount reads the feature's modifier alone, so it stays
 * the same once the roll's use is recorded for the casting.
 */
export declare function laterSpellDamageRollAbilityModifierAmount(
  state: BattleState,
  source: LaterSpellDamageRollSource,
  damageType: DamageType,
  roll: Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">,
): number;
/**
 * Why a later damage roll fill doesn't match its hole: a modifier the hole
 * doesn't offer, or dice that don't match the roll.
 */
export declare function validateLaterSpellDamageRollFill(
  state: BattleState,
  source: LaterSpellDamageRollSource,
  damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  },
  roll: BattleRolledDiceFill,
): string | null;
/**
 * Why one of a turn's later damage rolls doesn't match its hole, checked in
 * order with each earlier roll's modifiers recorded for its casting, so two
 * rolls of one casting can't both take a feature's modifier.
 */
export declare function laterSpellDamageRollsIssue(
  state: BattleState,
  rolls: readonly {
    readonly source: LaterSpellDamageRollSource;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly roll: BattleRolledDiceFill;
  }[],
): string | null;
/** The state with a later damage roll's modifiers recorded for its casting. */
export declare function stateWithLaterSpellDamageRollAbilityModifierUses(
  state: BattleState,
  source: LaterSpellDamageRollSource,
  roll: BattleRolledDiceFill,
): BattleState;
