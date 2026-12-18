import type {
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import {
  type SpellDamageRollAbilityModifierAddition,
  type SpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import type { AttackDamageComponent } from "./statblock-attacks.ts";
/**
 * Whether an attack's damage roll offers the modifiers, reading the casters'
 * features and their castings' uses in `state`. A damage roll owner that
 * doesn't (an attack on an object, which no spell damage rider reaches)
 * rejects them.
 */
export type AttackSpellDamageRollAbilityModifierOffer =
  | {
      readonly tag: "offered";
      readonly state: BattleState;
    }
  | {
      readonly tag: "unoffered";
    };
export declare const ATTACK_SPELL_DAMAGE_ROLL_ABILITY_MODIFIERS_UNOFFERED: AttackSpellDamageRollAbilityModifierOffer;
type AttackDamageRollModifiers = Pick<
  BattleRolledDiceFill,
  "spellDamageRollAbilityModifiers"
>;
/**
 * The modifiers the attack's damage roll offers: on each spell roll among its
 * groups, those its casting hasn't used yet.
 */
export declare function attackSpellDamageRollAbilityModifierOptions(
  offer: AttackSpellDamageRollAbilityModifierOffer,
  components: readonly AttackDamageComponent[],
): SpellDamageRollAbilityModifierOptions;
/**
 * Why the modifiers the attack's damage roll fill names don't match what the
 * roll offers: a modifier on a group that isn't a spell's roll, or one its
 * casting can't take. The rolls are checked in order with each one's uses
 * recorded, so one casting can't take a feature's modifier twice.
 */
export declare function attackSpellDamageRollAbilityModifiersIssue(
  offer: AttackSpellDamageRollAbilityModifierOffer,
  components: readonly AttackDamageComponent[],
  fill: BattleRolledDiceFill,
): string | null;
/**
 * The amounts the fill's modifiers add to the attack's spell rolls. Its
 * validation ({@link attackSpellDamageRollAbilityModifiersIssue}) checks them
 * against the offer; the amounts read each feature's modifier alone, so they
 * stay the same once the uses are recorded.
 */
export declare function attackSpellDamageRollAbilityModifierAdditions(
  state: BattleState,
  components: readonly AttackDamageComponent[],
  fill: AttackDamageRollModifiers,
): readonly SpellDamageRollAbilityModifierAddition[];
/** The state with the modifiers the attack's spell rolls took recorded. */
export declare function stateWithAttackSpellDamageRollAbilityModifierUses(
  state: BattleState,
  components: readonly AttackDamageComponent[],
  fill: BattleRolledDiceFill,
): BattleState;
export {};
