import assert from "node:assert/strict";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { retainBattleRuntimeContinuation } from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "../../battle-runtime/src/call-lightning.test-support.ts";
import { battleAreaId } from "../../battle-runtime/src/identity.ts";
import {
  requireHole,
  resolveBattleSubject,
  spellAct,
  spellBattle,
  spellRecord,
} from "../../battle-runtime/src/unit-profile-admission.test-support.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import {
  decodeContinuationGraph,
  encodeContinuationGraph,
} from "./continuation-graph.ts";
import { parseCanonicalContinuation } from "./continuation-validation.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";

function value<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

describe("a saved Guardian of Faith", () => {
  const root = createMcpPlaySessionRoot();
  const session = spellBattle({
    preparedSpells: [spellRecord("guardian_of_faith")],
    spellSlots: [{ spellLevel: 4, count: 1 }],
  });
  const { subject, initialHoles } = spellAct({
    session,
    spellId: "guardian_of_faith",
    slotLevel: 4,
  });
  const cast = resolveBattleSubject({
    state: session.state,
    subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: requireHole(initialHoles, "spellAreaChoice").holeId,
        value: {
          kind: "unoccupiedSpaceOriginEmanationArea",
          areaId: battleAreaId("saved-guardian"),
          casterSightFacts: POINT_IN_PLAIN_VIEW,
        },
      },
    ],
  });
  assert(cast.tag === "resolved");
  const battle = value(
    retainBattleRuntimeContinuation(
      battleRuntimeSessionForTest({ ...session, state: cast.state }),
      null,
    ),
  );

  const reopened = (damageDealt: number) => {
    const saved = {
      ...value(retainPlaySessionContinuation(root)),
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
                    activeEffects: combatant.activeEffects.map((effect) =>
                      "damageDealt" in effect
                        ? { ...effect, damageDealt }
                        : effect,
                    ),
                  },
                ]),
              ),
            },
          })),
        },
      },
    };
    const graph = value(encodeContinuationGraph(root, saved));
    return parseCanonicalContinuation(
      value(decodeContinuationGraph(root, graph)),
    );
  };

  test.each([0, 20, 59])("reopens with %d damage dealt", (damageDealt) => {
    expect(value(reopened(damageDealt)).battle.tag).toBe("activeBattle");
  });

  test.each([-40, 0.5])("is refused with %d damage dealt", (damageDealt) => {
    expect(reopened(damageDealt)).toMatchObject({
      _tag: "Failure",
      failure: expect.stringContaining("damageDealt"),
    });
  });
});
