import { Result } from "effect";
import {
  retainBattleRuntimeContinuation,
  type BattleActiveEffect,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import {
  decodeContinuationGraph,
  encodeContinuationGraph,
} from "./continuation-graph.ts";
import { parseCanonicalContinuation } from "./continuation-validation.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";

export function requireSuccess<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

/**
 * Reads back a Play Session saved with this battle, after `edit` has changed
 * the battle's effects as damage to the save would.
 */
export function reopenedWithEffects(
  session: BattleRuntimeSession,
  edit: (effect: BattleActiveEffect) => unknown,
): ReturnType<typeof parseCanonicalContinuation> {
  const root = createMcpPlaySessionRoot();
  const battle = requireSuccess(retainBattleRuntimeContinuation(session, null));
  const saved = {
    ...requireSuccess(retainPlaySessionContinuation(root)),
    battle: {
      tag: "activeBattle",
      selectionId: null,
      battle: {
        ...battle,
        sessions: battle.sessions.map((entry) => ({
          ...entry,
          state: {
            ...entry.state,
            combatants: new Map(
              [...entry.state.combatants].map(([id, combatant]) => [
                id,
                {
                  ...combatant,
                  activeEffects: combatant.activeEffects.map(edit),
                },
              ]),
            ),
          },
        })),
      },
    },
  };
  const graph = requireSuccess(encodeContinuationGraph(root, saved));
  return parseCanonicalContinuation(
    requireSuccess(decodeContinuationGraph(root, graph)),
  );
}
