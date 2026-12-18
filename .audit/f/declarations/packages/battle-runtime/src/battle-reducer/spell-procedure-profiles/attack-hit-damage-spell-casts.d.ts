import type {
  AttackSpellDamageAddition,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import type { BattleTurnAnchor } from "../../active-effect/types.ts";
type AfterHitDamageExecution = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "afterHitDamage";
  }
>;
type AfterHitTimedDamageAndSaveExecution = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "afterHitTimedDamageAndSave";
  }
>;
type AfterHitDamageAndIlluminationExecution = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "afterHitDamageAndIllumination";
  }
>;
/** The casting at the hit: the battle, its caster and the creature hit. */
type AttackHitDamageSpellCastInput<Invocation> = {
  readonly input: {
    readonly state: BattleState;
    readonly casterId: CombatantId;
    readonly target: BattleCreatureState;
  };
  readonly invocation: Invocation;
};
/**
 * Divine Smite cast at the hit whose order took it, once the Reaction window
 * on its casting closed without countering it: its Bonus Action and spell slot
 * (or free cast) are spent. The damage it adds to the attack is
 * {@link afterHitDamageSpellDamage}, which the hit's damage roll takes.
 */
export declare function resolveAfterHitDamage(
  input: AttackHitDamageSpellCastInput<AfterHitDamageExecution>,
): BattleResolutionResult;
/** Who cast a spell at the hit, on which turn. */
export type AttackHitDamageSpellCasting = {
  readonly casterId: CombatantId;
  readonly castOn: BattleTurnAnchor;
};
/**
 * The damage Divine Smite adds to the attack whose hit cast it ("The target
 * takes an extra 2d8 Radiant damage from the attack. The damage increases by
 * 1d8 if the target is a Fiend or an Undead").
 */
export declare function afterHitDamageSpellDamage(
  invocation: AfterHitDamageExecution,
  casting: AttackHitDamageSpellCasting,
  target: BattleCreatureState,
): AttackSpellDamageAddition;
/**
 * Searing Smite cast at the hit whose order took it, once the Reaction window
 * on its casting closed without countering it: its Bonus Action and spell slot
 * are spent and its effect on the target applies. The damage it adds to the
 * attack is {@link afterHitTimedDamageAndSaveSpellDamage}.
 */
export declare function resolveAfterHitTimedDamageAndSave(
  input: AttackHitDamageSpellCastInput<AfterHitTimedDamageAndSaveExecution>,
): BattleResolutionResult;
/** The damage Searing Smite adds to the attack whose hit cast it ("As you hit the target, it takes an extra 1d6 Fire damage from the attack"). */
export declare function afterHitTimedDamageAndSaveSpellDamage(
  invocation: AfterHitTimedDamageAndSaveExecution,
  casting: AttackHitDamageSpellCasting,
): AttackSpellDamageAddition;
/**
 * Shining Smite cast at the hit whose order took it, once the Reaction window
 * on its casting closed without countering it: its Bonus Action and spell slot
 * are spent and its effect on the target applies. The damage it adds to the
 * attack is {@link afterHitDamageAndIlluminationSpellDamage}.
 */
export declare function resolveAfterHitDamageAndIllumination(
  input: AttackHitDamageSpellCastInput<AfterHitDamageAndIlluminationExecution>,
): BattleResolutionResult;
/** The damage Shining Smite adds to the attack whose hit cast it ("The target hit by the strike takes an extra 2d6 Radiant damage from the attack"). */
export declare function afterHitDamageAndIlluminationSpellDamage(
  invocation: AfterHitDamageAndIlluminationExecution,
  casting: AttackHitDamageSpellCasting,
): AttackSpellDamageAddition;
export {};
