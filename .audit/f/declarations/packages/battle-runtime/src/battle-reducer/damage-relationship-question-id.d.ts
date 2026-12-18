import { Schema } from "effect";
export declare const BattleDamageRelationshipQuestionIdSchema: Schema.brand<
  Schema.String,
  "BattleDamageRelationshipQuestionId"
>;
export type BattleDamageRelationshipQuestionId =
  typeof BattleDamageRelationshipQuestionIdSchema.Type;
export declare function damageRelationshipQuestionId(
  semanticParts: readonly string[],
): BattleDamageRelationshipQuestionId;
