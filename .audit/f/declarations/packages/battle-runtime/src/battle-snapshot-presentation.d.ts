import { Result, Schema } from "effect";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  AvailableBattleAct,
  BattleActPresentation,
  BattleInterruptDecisionFrontier,
  BattleInterruptProcedureChoice,
  BattleInterruptChoicePresentationIssues,
  BattlePresentationIssues,
  BattlePresentedSnapshot,
  BattleSnapshotPresentationIssues,
} from "./battle-state-execution.ts";
import { type BattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  BattleActDiscoveryCandidateSchema,
  BattleActPresentationSchema,
  BattleCheckpointFrontierHolesSchema,
  BattleInterruptDecisionFrontierSchema,
  BattleInterruptProcedureChoiceWithSubjectSchema,
  BattleInterruptProcedureModifierChoiceSchema,
  BattlePresentedSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
declare const NonEmptyTrimmedStringSchema: Schema.Trimmed;
type BattleAvailableActCodec = Schema.Struct<
  typeof BattleActDiscoveryCandidateSchema.fields & {
    readonly label: typeof NonEmptyTrimmedStringSchema;
    readonly summary: typeof NonEmptyTrimmedStringSchema;
    readonly presentation: typeof BattleActPresentationSchema;
  }
>;
declare const BattleAvailableActSchema: BattleAvailableActCodec;
type BattlePresentedInterruptModifierChoiceCodec = Schema.Struct<{
  readonly choice: typeof BattleInterruptProcedureModifierChoiceSchema;
}>;
type BattlePresentedInterruptProcedureChoiceCodec = Schema.Struct<{
  readonly choice: typeof BattleInterruptProcedureChoiceWithSubjectSchema;
  readonly presentation: typeof BattleActPresentationSchema;
}>;
type BattlePresentedInterruptChoiceCodec = Schema.Union<
  readonly [
    BattlePresentedInterruptModifierChoiceCodec,
    BattlePresentedInterruptProcedureChoiceCodec,
  ]
>;
declare const BattlePresentedInterruptChoiceSchema: BattlePresentedInterruptChoiceCodec;
type BattlePresentedCheckpointFrontierCodec = Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"acts">;
      readonly acts: Schema.$Array<typeof BattleAvailableActSchema>;
    }>,
    typeof BattleCheckpointFrontierHolesSchema,
    Schema.Struct<
      Omit<typeof BattleInterruptDecisionFrontierSchema.fields, "choices"> & {
        readonly choices: Schema.NonEmptyArray<
          typeof BattlePresentedInterruptChoiceSchema
        >;
      }
    >,
  ]
>;
type BattlePresentedCheckpointFrontierEnvelopeCodec = Schema.Struct<{
  readonly checkpoint: typeof BattlePresentedSnapshotSchema;
  readonly frontier: BattlePresentedCheckpointFrontierCodec;
}>;
export declare const BattlePresentedCheckpointFrontierEnvelopeSchema: Schema.Codec<
  BattlePresentedCheckpointFrontierEnvelope,
  Schema.Codec.Encoded<BattlePresentedCheckpointFrontierEnvelopeCodec>,
  never,
  never
>;
export type BattlePresentedInterruptChoice =
  | {
      readonly choice: Extract<
        BattleInterruptProcedureChoice,
        {
          readonly kind: "reactionModifier";
        }
      >;
    }
  | {
      readonly choice: Exclude<
        BattleInterruptProcedureChoice,
        {
          readonly kind: "reactionModifier";
        }
      >;
      readonly presentation: BattleActPresentation;
    };
export type BattlePresentedCheckpointFrontierEnvelope = {
  readonly checkpoint: BattlePresentedSnapshot;
  readonly frontier:
    | {
        readonly kind: "acts";
        readonly acts: readonly Omit<AvailableBattleAct, "routeEvents">[];
      }
    | Extract<
        BattleCheckpointFrontierEnvelope["frontier"],
        {
          kind: "holes";
        }
      >
    | (Omit<BattleInterruptDecisionFrontier, "choices"> & {
        readonly choices: ReadonlyNonEmptyArray<BattlePresentedInterruptChoice>;
      });
};
export declare function battlePresentedSnapshot(
  session: BattleRuntimeSession,
): Result.Result<BattlePresentedSnapshot, BattleSnapshotPresentationIssues>;
export declare function presentBattleSnapshot(
  session: BattleRuntimeSession,
  snapshot: import("./battle-state-execution.ts").BattleSnapshot,
): Result.Result<BattlePresentedSnapshot, BattleSnapshotPresentationIssues>;
/**
 * Join authored presentation facts onto the runtime-owned envelope.  The
 * checkpoint and frontier remain the same single runtime envelope; only the
 * consumer-facing display names and act/choice labels are added here.
 */
export declare function presentBattleCheckpointFrontierEnvelope(
  session: BattleRuntimeSession,
  envelope: BattleCheckpointFrontierEnvelope,
): Result.Result<
  BattlePresentedCheckpointFrontierEnvelope,
  BattlePresentationIssues
>;
export declare function battlePresentedCheckpointFrontierEnvelope(
  session: BattleRuntimeSession,
): Result.Result<
  BattlePresentedCheckpointFrontierEnvelope,
  BattlePresentationIssues
>;
export declare function presentBattleInterruptChoices(
  session: BattleRuntimeSession,
  choices: ReadonlyNonEmptyArray<BattleInterruptProcedureChoice>,
): Result.Result<
  ReadonlyNonEmptyArray<BattlePresentedInterruptChoice>,
  BattleInterruptChoicePresentationIssues
>;
export {};
