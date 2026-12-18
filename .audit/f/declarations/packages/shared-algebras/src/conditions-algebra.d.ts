import { type Condition } from "@dnd/shared/types";
export type ConditionFlag = Exclude<Condition, "incapacitated">;
export type ConditionState = Readonly<Record<ConditionFlag, boolean>> & {
  readonly directIncapacitated: boolean;
};
export declare const EMPTY_CONDITION_STATE: ConditionState;
export declare const isIncapacitated: (state: ConditionState) => boolean;
/**
 * The conditions under which a creature automatically fails Strength and
 * Dexterity saving throws. RAW: .references/srd-5.2.1/rules-glossary.md,
 * Paralyzed, Petrified, Stunned and Unconscious: "You automatically fail
 * Strength and Dexterity saving throws."
 */
export declare const STRENGTH_AND_DEXTERITY_SAVE_FAILING_CONDITIONS: readonly [
  "paralyzed",
  "petrified",
  "stunned",
  "unconscious",
];
export type StrengthAndDexteritySaveFailingCondition =
  (typeof STRENGTH_AND_DEXTERITY_SAVE_FAILING_CONDITIONS)[number];
/** The conditions this creature has that fail its Strength and Dexterity saves. */
export declare const strengthAndDexteritySaveFailingConditions: (
  state: ConditionState,
) => readonly StrengthAndDexteritySaveFailingCondition[];
export declare const conditionStatesEqual: (
  left: ConditionState,
  right: ConditionState,
) => boolean;
export declare const hasCondition: (
  state: ConditionState,
  condition: Condition,
) => boolean;
export declare const applyCondition: (
  state: ConditionState,
  condition: Condition,
) => ConditionState;
export declare const removeCondition: (
  state: ConditionState,
  condition: Condition,
) => ConditionState;
