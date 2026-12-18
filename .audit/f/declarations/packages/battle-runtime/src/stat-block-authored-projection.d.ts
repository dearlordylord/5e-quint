import * as Result from "effect/Result";
import type { Size } from "@dnd/shared/types";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import type { BattleStatBlockPresentationSource } from "./battle-runtime-context.ts";
import { type BattleStatBlockExecutionSource } from "./stat-block-execution-state.ts";
import type { BattleStatBlockProjectionFailure } from "./stat-block-projection-failure.ts";
export type AuthoredStatBlockProjection = {
  readonly runtime: BattleStatBlockExecutionSource;
  readonly presentation: BattleStatBlockPresentationSource;
};
export declare function resolveAuthoredStatBlockSize(
  record: StatBlockRecord,
  selectedSize: Size | undefined,
): Result.Result<StatBlockRecord, BattleStatBlockProjectionFailure>;
/**
 * The catalog admission boundary. The authored record is consumed once;
 * execution receives only literal mechanics and ordinal bindings while the
 * presentation companion retains source identity and exact prose.
 */
export declare function projectAuthoredStatBlock(
  record: StatBlockRecord,
): Result.Result<AuthoredStatBlockProjection, BattleStatBlockProjectionFailure>;
export declare function projectAuthoredStatBlockWithCreatureType(
  record: StatBlockRecord,
  creatureType: BattleStatBlockExecutionSource["statBlock"]["creatureType"],
): Result.Result<AuthoredStatBlockProjection, BattleStatBlockProjectionFailure>;
