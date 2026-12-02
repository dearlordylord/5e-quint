import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { movementFeet, NonNegativeInteger } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import type {
  BattleAttackOutcomePoint,
  BattleShovePushDisposition,
  BattleState,
  TriggeredUseFills,
} from "./battle-state-execution.ts";
import {
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
} from "./battle-runtime.test-support.ts";
import {
  offeredTriggeredUse,
  resolveTriggeredUsesAtPoint,
  triggeredUseDecisionHoleId,
  triggeredUseEntry,
  triggeredUseFollowUp,
  triggeredUseOrderHoleId,
  type EarlierTriggeredUses,
  type TriggeredUseEntry,
} from "./battle-reducer/triggered-use-stage.ts";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  battleTablePositionId,
  combatantId,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "./identity.ts";

// SRD 5.2.1 rules-glossary.md, "Simultaneous Effects": "If two or more things
// happen at the same time on a turn, the person at the game table—player or
// GM—whose turn it is decides the order in which those things happen."
// ASSUMPTIONS.md A88: each use is then decided when its turn comes.

const point = {
  attackRollHoleId: holeId("battle:attack-roll"),
  outcome: "attackHit",
} as const satisfies BattleAttackOutcomePoint;

function useRef(ordinal: number): BattleProcedureExecutionRef {
  return battleProcedureExecutionRef(
    battleCharacterExecutionScopeRef(
      battleId("triggered-use-order"),
      combatantId("combatant:triggered-use-order:0"),
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(ordinal),
  );
}

const firstRef = useRef(0);
const secondRef = useRef(1);

const noFills: TriggeredUseFills = { orders: [], decisions: [], followUps: [] };

type Ran = { readonly label: string; readonly earlier: EarlierTriggeredUses };

/** A use owned by `actorId` whose body records when it runs. */
function recordingEntry(
  ran: Ran[],
  label: string,
  useRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
  movedCreatureIds: readonly CombatantId[] = [],
): TriggeredUseEntry {
  return triggeredUseEntry(
    offeredTriggeredUse({ useRef, actorId, label }),
    (_choice, earlier) => ({
      followUps: [],
      run: (state: BattleState) => {
        ran.push({ label, earlier });
        return { tag: "ok", state, shovePushes: [], movedCreatureIds };
      },
    }),
  );
}

function orderFill(
  useRefs: readonly [
    BattleProcedureExecutionRef,
    BattleProcedureExecutionRef,
    ...BattleProcedureExecutionRef[],
  ],
) {
  return {
    kind: "triggeredUseOrder" as const,
    holeId: triggeredUseOrderHoleId(point),
    value: { useRefs },
  };
}

function decisionFill(
  useRef: BattleProcedureExecutionRef,
  value: "use" | "decline",
) {
  return {
    kind: "triggeredUseDecision" as const,
    holeId: triggeredUseDecisionHoleId(point, useRef),
    value,
  };
}

describe("battle runtime: the order of the uses at an Outcome Point", () => {
  test("two uses ask the creature whose turn it is for their order first", () => {
    const state = fighterVsGoblinBattle();
    const ran: Ran[] = [];
    // Both uses are the goblin's; the order is the fighter's, whose turn it is.
    const result = resolveTriggeredUsesAtPoint({
      state,
      fills: noFills,
      point,
      entries: [
        recordingEntry(ran, "First", firstRef, goblinId),
        recordingEntry(ran, "Second", secondRef, goblinId),
      ],
    });
    expect(result).toEqual({
      tag: "needsHoles",
      holes: [
        expect.objectContaining({
          kind: "triggeredUseOrder",
          holeId: triggeredUseOrderHoleId(point),
          actorId: fighterId,
          point,
          uses: [
            { useRef: firstRef, actorId: goblinId, label: "First" },
            { useRef: secondRef, actorId: goblinId, label: "Second" },
          ],
        }),
      ],
    });
    expect(ran).toEqual([]);
  });

  test("one use asks for no order, and an order for it is invalid", () => {
    const state = fighterVsGoblinBattle();
    const entries = [recordingEntry([], "First", firstRef, fighterId)];
    expect(
      resolveTriggeredUsesAtPoint({ state, fills: noFills, point, entries }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [{ kind: "triggeredUseDecision" }],
    });
    expect(
      resolveTriggeredUsesAtPoint({
        state,
        fills: { ...noFills, orders: [orderFill([firstRef, firstRef])] },
        point,
        entries,
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "A triggered use order names the attackHit outcome, which offered fewer than two uses.",
    });
  });

  test("an order lists each offered use once", () => {
    const state = fighterVsGoblinBattle();
    const entries = [
      recordingEntry([], "First", firstRef, fighterId),
      recordingEntry([], "Second", secondRef, fighterId),
    ];
    const unoffered = useRef(2);
    for (const useRefs of [
      [firstRef, firstRef],
      [firstRef, unoffered],
      [firstRef, secondRef, unoffered],
    ] as const) {
      expect(
        resolveTriggeredUsesAtPoint({
          state,
          fills: { ...noFills, orders: [orderFill(useRefs)] },
          point,
          entries,
        }),
      ).toEqual({
        tag: "invalid",
        message:
          "A triggered use order must list each use its point offered once.",
      });
    }
  });

  test("an order names the point's order hole", () => {
    const state = fighterVsGoblinBattle();
    const entries = [
      recordingEntry([], "First", firstRef, fighterId),
      recordingEntry([], "Second", secondRef, fighterId),
    ];
    expect(
      resolveTriggeredUsesAtPoint({
        state,
        fills: {
          ...noFills,
          orders: [
            {
              ...orderFill([firstRef, secondRef]),
              holeId: triggeredUseDecisionHoleId(point, firstRef),
            },
          ],
        },
        point,
        entries,
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "A triggered use order names a hole the attackHit outcome does not ask for.",
    });
  });

  test("each use is decided when its turn in the order comes, after the uses before it ran", () => {
    const state = fighterVsGoblinBattle();
    const ran: Ran[] = [];
    const entries = [
      recordingEntry(ran, "First", firstRef, fighterId, [goblinId]),
      recordingEntry(ran, "Second", secondRef, fighterId),
    ];
    const secondFirst = orderFill([secondRef, firstRef]);
    // The second use, ordered first, is asked first.
    expect(
      resolveTriggeredUsesAtPoint({
        state,
        fills: { ...noFills, orders: [secondFirst] },
        point,
        entries,
      }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [{ kind: "triggeredUseDecision", useRef: secondRef }],
    });
    // Ordered first, the first use runs before the second is asked, and the
    // second sees that it moved the goblin.
    const firstFirst = orderFill([firstRef, secondRef]);
    expect(
      resolveTriggeredUsesAtPoint({
        state,
        fills: {
          ...noFills,
          orders: [firstFirst],
          decisions: [decisionFill(firstRef, "use")],
        },
        point,
        entries,
      }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [{ kind: "triggeredUseDecision", useRef: secondRef }],
    });
    ran.length = 0;
    const resolved = resolveTriggeredUsesAtPoint({
      state,
      fills: {
        ...noFills,
        orders: [firstFirst],
        decisions: [
          decisionFill(firstRef, "use"),
          decisionFill(secondRef, "use"),
        ],
      },
      point,
      entries,
    });
    expect(resolved).toMatchObject({
      tag: "ok",
      movedCreatureIds: [goblinId],
    });
    expect(ran.map((entry) => entry.label)).toEqual(["First", "Second"]);
    expect([...(ran[0]?.earlier.relocatedCreatureIds ?? [])]).toEqual([]);
    expect([...(ran[1]?.earlier.relocatedCreatureIds ?? [])]).toEqual([
      goblinId,
    ]);
  });

  test("a later use sees a creature an earlier use pushed, but not one a push left in place", () => {
    const state = fighterVsGoblinBattle();
    const pushingEntry = (
      useRef: BattleProcedureExecutionRef,
      disposition: BattleShovePushDisposition,
    ): TriggeredUseEntry =>
      triggeredUseEntry(
        offeredTriggeredUse({ useRef, actorId: fighterId, label: "Pushing" }),
        () => ({
          followUps: [],
          run: (current: BattleState) => ({
            tag: "ok",
            state: current,
            shovePushes: [{ targetId: goblinId, disposition }],
            movedCreatureIds: [],
          }),
        }),
      );
    const fills = {
      ...noFills,
      orders: [orderFill([firstRef, secondRef])],
      decisions: [
        decisionFill(firstRef, "use"),
        decisionFill(secondRef, "use"),
      ],
    };
    for (const [disposition, relocated] of [
      [
        {
          kind: "pushed",
          distanceFeet: movementFeet(10),
          destinationId: battleTablePositionId("pushed-goblin"),
          provokesOpportunityAttacks: false,
        },
        [goblinId],
      ],
      [
        {
          kind: "blocked",
          distanceFeet: movementFeet(0),
          reason: "blocked",
          provokesOpportunityAttacks: false,
        },
        [],
      ],
    ] as const) {
      const ran: Ran[] = [];
      resolveTriggeredUsesAtPoint({
        state,
        fills,
        point,
        entries: [
          pushingEntry(firstRef, disposition),
          recordingEntry(ran, "Second", secondRef, fighterId),
        ],
      });
      expect([...(ran[0]?.earlier.relocatedCreatureIds ?? [])]).toEqual(
        relocated,
      );
    }
  });

  test("a step of a use whose turn has come but which is not chosen is invalid", () => {
    const state = fighterVsGoblinBattle();
    const entries = [
      recordingEntry([], "First", firstRef, fighterId),
      recordingEntry([], "Second", secondRef, fighterId),
    ];
    const step = triggeredUseFollowUp(
      point,
      firstRef,
      "save",
      "savingThrowOutcome",
    );
    expect(
      resolveTriggeredUsesAtPoint({
        state,
        fills: {
          orders: [orderFill([firstRef, secondRef])],
          decisions: [],
          followUps: [
            {
              kind: "savingThrowOutcome",
              holeId: step.holeId,
              value: {
                outcomes: [
                  { targetId: goblinId, succeeded: true, withoutRoll: true },
                ],
              },
            },
          ],
        },
        point,
        entries,
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "A fill names a triggered use step the attackHit outcome did not ask for.",
    });
  });
});
