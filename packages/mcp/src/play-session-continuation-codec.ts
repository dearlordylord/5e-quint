import { Result, Schema } from "effect";
import { restoreBattleRuntimeContinuation } from "@dnd/battle-runtime";
import { validateState } from "@drdice/prng";
import type {
  McpApplicationServices,
  McpPlaySessionRoot,
} from "./composition-root.ts";
import {
  ContinuationGraphSchema,
  decodeContinuationGraph,
  encodeContinuationGraph,
  type ContinuationGraph,
} from "./continuation-graph.ts";
import { parseCanonicalContinuation } from "./continuation-validation.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import { restorePlaySessionContinuation } from "./play-session-continuation-restore.ts";
import type { DiceSeed } from "./dice-sampling-service.ts";

export function encodePlaySessionContinuation(
  root: McpPlaySessionRoot,
): Result.Result<ContinuationGraph, string> {
  return Result.flatMap(retainPlaySessionContinuation(root), (continuation) =>
    encodeContinuationGraph(root, continuation),
  );
}

/**
 * The game a call leads to, unless its shape is one that the next call would
 * refuse to open. A game equal to the stored one has been opened already.
 */
export function encodeOpenablePlaySessionContinuation(
  root: McpPlaySessionRoot,
  stored: ContinuationGraph,
): Result.Result<ContinuationGraph, string> {
  return Result.flatMap(retainPlaySessionContinuation(root), (continuation) =>
    Result.flatMap(encodeContinuationGraph(root, continuation), (graph) => {
      if (JSON.stringify(graph) === JSON.stringify(stored))
        return Result.succeed(graph);
      return Result.flatMap(decodeContinuationGraph(root, graph), (decoded) =>
        Result.flatMap(parseCanonicalContinuation(decoded), ({ battle }) =>
          battle.tag === "activeBattle" && battle.battle.pending !== null
            ? Result.map(
                restoreBattleRuntimeContinuation(
                  battle.battle,
                  root.battleStatBlockExecutionCatalog,
                  root.battleProcedureDependencies,
                  root.moveDamageDeployment?.dependencies,
                ),
                () => graph,
              )
            : Result.succeed(graph),
        ),
      );
    }),
  );
}

export function decodePlaySessionContinuation(
  services: McpApplicationServices,
  seed: DiceSeed,
  graph: ContinuationGraph,
): Result.Result<McpPlaySessionRoot, string> {
  return Result.flatMap(
    decodeContinuationGraph(services, graph),
    (continuation) => {
      const parsed = parseCanonicalContinuation(continuation);
      if (Result.isFailure(parsed)) return Result.fail(parsed.failure);
      if (!validateState(parsed.success.dice).ok)
        return Result.fail(
          "Saved continuation has an invalid random-source state.",
        );
      return restorePlaySessionContinuation(services, seed, parsed.success);
    },
  );
}

export function parseContinuationGraph(
  value: unknown,
): Result.Result<ContinuationGraph, string> {
  return Result.mapError(
    Schema.decodeUnknownResult(ContinuationGraphSchema, {
      onExcessProperty: "error",
    })(value),
    (issue) => issue.message,
  );
}
