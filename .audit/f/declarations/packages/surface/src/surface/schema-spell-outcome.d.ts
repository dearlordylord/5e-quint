import { Schema } from "effect";
/**
 * When a feature fires on a spell's outcome: the outcome, and the spells it
 * fires for. A trigger with no filter fires for every spell of its owner's at
 * that outcome.
 */
export declare const SpellOutcomeTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"spell_outcome">;
  readonly on: Schema.Literals<
    readonly ["attack_missed", "saving_throw_succeeded"]
  >;
  readonly filter: Schema.optionalKey<
    Schema.Struct<{
      readonly spellLevel: Schema.optionalKey<
        Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
      >;
      readonly target: Schema.optionalKey<
        Schema.Literals<readonly ["creature", "object"]>
      >;
    }>
  >;
}>;
