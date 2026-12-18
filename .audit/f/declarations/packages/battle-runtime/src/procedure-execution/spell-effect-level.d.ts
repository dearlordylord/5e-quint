import { Schema } from "effect";
export declare const BattleSpellEffectLevel: Schema.brand<
  Schema.Number,
  "BattleSpellEffectLevel"
>;
export type BattleSpellEffectLevel = typeof BattleSpellEffectLevel.Type;
export declare function parseBattleSpellEffectLevel(
  value: number,
): BattleSpellEffectLevel | null;
