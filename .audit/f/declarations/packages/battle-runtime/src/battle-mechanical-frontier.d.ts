import { Result, Schema } from "effect";
import {
  BattleFillSchema,
  BattleMechanicalInterruptDecisionHoleSchema as BattleMechanicalInterruptDecisionHoleCodecSchema,
  BattleMechanicalHoleSchema as BattleMechanicalHoleCodecSchema,
  BattleMechanicalInterruptProcedureChoiceSchema,
  BattleMechanicalOrdinaryHoleSchema as BattleMechanicalOrdinaryHoleCodecSchema,
  BattlePendingProcedureSchema,
} from "./battle-reducer/battle-codecs.ts";
import type {
  BattleInputFrontier,
  BattleFill,
} from "./battle-state-execution.ts";
import type { BattlePendingProcedure } from "./battle-pending-procedure.ts";
import { BattleSubjectSchema, type BattleSubject } from "./battle-subjects.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
export declare const BattleMechanicalHoleSchema: typeof BattleMechanicalHoleCodecSchema;
export declare const BattleMechanicalOrdinaryHoleSchema: typeof BattleMechanicalOrdinaryHoleCodecSchema;
export declare const BattleMechanicalInterruptDecisionHoleSchema: typeof BattleMechanicalInterruptDecisionHoleCodecSchema;
export type BattleMechanicalHole = typeof BattleMechanicalHoleSchema.Type;
export type BattleMechanicalOrdinaryHole =
  typeof BattleMechanicalOrdinaryHoleSchema.Type;
export type BattleMechanicalInterruptDecisionHole =
  typeof BattleMechanicalInterruptDecisionHoleSchema.Type;
export type BattleMechanicalInterruptChoice =
  typeof BattleMechanicalInterruptProcedureChoiceSchema.Type;
export type BattleMechanicalOrdinaryFrontier = {
  readonly kind: "ordinaryHoles";
  readonly replaySubject: BattleSubject;
  readonly holes: ReadonlyNonEmptyArray<BattleMechanicalOrdinaryHole>;
  readonly pendingProcedure: BattlePendingProcedure;
  readonly acceptedFills: readonly BattleFill[];
};
export type BattleMechanicalInterruptFrontier = {
  readonly kind: "interruptDecision";
  readonly decisionHole: BattleMechanicalInterruptDecisionHole;
  readonly choices: ReadonlyNonEmptyArray<BattleMechanicalInterruptChoice>;
};
export type BattleMechanicalFrontier =
  | BattleMechanicalOrdinaryFrontier
  | BattleMechanicalInterruptFrontier;
/**
 * The single frontier projection consumed by the mechanical boundary.
 * Runtime resolution/session envelopes own this frontier; no committed
 * snapshot fields are duplicated here.
 */
export type BattleMechanicalFrontierResult = BattleInputFrontier;
export type BattleMechanicalFrontierIssue = {
  readonly tag: "interruptFrontierDecisionHoleMismatch";
};
export declare const BattleMechanicalInterruptChoiceSchema: typeof BattleMechanicalInterruptProcedureChoiceSchema;
type BattleMechanicalOrdinaryFrontierCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"ordinaryHoles">;
  readonly replaySubject: typeof BattleSubjectSchema;
  readonly holes: Schema.NonEmptyArray<
    typeof BattleMechanicalOrdinaryHoleSchema
  >;
  readonly pendingProcedure: typeof BattlePendingProcedureSchema;
  readonly acceptedFills: Schema.$Array<typeof BattleFillSchema>;
}>;
type BattleMechanicalInterruptFrontierCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"interruptDecision">;
  readonly decisionHole: typeof BattleMechanicalInterruptDecisionHoleSchema;
  readonly choices: Schema.NonEmptyArray<
    typeof BattleMechanicalInterruptChoiceSchema
  >;
}>;
type BattleMechanicalFrontierCodec = Schema.Union<
  readonly [
    BattleMechanicalOrdinaryFrontierCodec,
    BattleMechanicalInterruptFrontierCodec,
  ]
>;
export declare const BattleMechanicalFrontierSchema: Schema.Codec<
  BattleMechanicalFrontier,
  Schema.Codec.Encoded<BattleMechanicalFrontierCodec>,
  never,
  never
>;
export declare function battleMechanicalFrontier(input: {
  readonly result: BattleMechanicalFrontierResult;
  readonly acceptedFills: readonly BattleFill[];
}): Result.Result<BattleMechanicalFrontier, BattleMechanicalFrontierIssue>;
export {};
