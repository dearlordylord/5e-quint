import { Schema } from "effect";
export declare const DifficultyClass: Schema.brand<
  Schema.Number,
  "DifficultyClass"
>;
export type DifficultyClass = typeof DifficultyClass.Type;
export declare function difficultyClass(n: number): DifficultyClass;
export declare const AbilityModifier: Schema.brand<
  Schema.Number,
  "AbilityModifier"
>;
export type AbilityModifier = typeof AbilityModifier.Type;
export declare function abilityModifier(n: number): AbilityModifier;
