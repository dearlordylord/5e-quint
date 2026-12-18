import { Schema } from "effect";
export declare const SpellExecutionFactsSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"actionSpell">;
      readonly familiarTouchDelivery: Schema.Boolean;
      readonly readiedSpellCompatible: Schema.Boolean;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bonusActionSpell">;
      readonly familiarTouchDelivery: Schema.Boolean;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bonusActionDashSpell">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"triggeredReactionSpell">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackHitBonusActionSpell">;
    }>,
  ]
>;
export type SpellExecutionFacts = typeof SpellExecutionFactsSchema.Type;
