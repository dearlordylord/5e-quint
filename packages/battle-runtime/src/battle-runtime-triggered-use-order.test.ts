import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Hp, movementFeet, NonNegativeInteger } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import type {
  BattleAttackOutcomePoint,
  BattleShovePushDisposition,
  BattleSimultaneousEffectRef,
  BattleState,
  TriggeredUseFills,
} from "./battle-state-execution.ts";
import {
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
} from "./battle-runtime.test-support.ts";
import {
  followUpAttackEntry,
  offeredTriggeredUse,
  resolveTriggeredUseBodiesAfterAttackDamage,
  resolveTriggeredUsesAfterAttackDamage,
  resolveTriggeredUsesAtPoint,
  resolveTriggeredUsesBeforeAttackDamage,
  triggeredUsesAfterAttackDamageFromOrder,
  triggeredUseDecisionHoleId,
  triggeredUseEntry,
  triggeredUseFollowUp,
  simultaneousEffectOrderHoleId,
  type EarlierTriggeredUses,
  type TriggeredUseBodyEntry,
  NO_REACTION_WINDOWS,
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
// ASSUMPTIONS.md A88: each use is then decided when its turn comes, and at a
// weapon attack's hit the attack's damage is one of the things ordered.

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

/** A use owned by `actorId`, acting on the goblin, whose body records when it runs. */
function recordingEntry(
  ran: Ran[],
  label: string,
  useRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
  movedCreatureIds: readonly CombatantId[] = [],
): TriggeredUseBodyEntry {
  return triggeredUseEntry(
    offeredTriggeredUse({ useRef, actorId, actsOn: [goblinId], label }),
    (_choice, earlier) => ({
      followUps: [],
      run: (state: BattleState) => {
        ran.push({ label, earlier });
        return { tag: "ok", state, shovePushes: [], movedCreatureIds };
      },
    }),
  );
}

const damage = { kind: "attackDamage" } as const;

type OrderedThing = BattleProcedureExecutionRef | typeof damage;

/** An order of uses (by ref) and the attack's damage. */
function orderFill(
  effects: readonly [OrderedThing, OrderedThing, ...OrderedThing[]],
) {
  const ref = (effect: OrderedThing): BattleSimultaneousEffectRef =>
    typeof effect === "string"
      ? { kind: "triggeredUse", useRef: effect }
      : effect;
  const [first, second, ...rest] = effects;
  return {
    kind: "simultaneousEffectOrder" as const,
    holeId: simultaneousEffectOrderHoleId(point),
    value: {
      effects: [ref(first), ref(second), ...rest.map(ref)] as const,
    },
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
          kind: "simultaneousEffectOrder",
          holeId: simultaneousEffectOrderHoleId(point),
          actorId: fighterId,
          point,
          effects: [
            {
              kind: "triggeredUse",
              useRef: firstRef,
              actorId: goblinId,
              label: "First",
            },
            {
              kind: "triggeredUse",
              useRef: secondRef,
              actorId: goblinId,
              label: "Second",
            },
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
        "A simultaneous effect order names the attackHit outcome, where the things that happen come in only one order.",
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
          "A simultaneous effect order must list each thing that happens at its point once.",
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
        "A simultaneous effect order names a hole the attackHit outcome does not ask for.",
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
    ): TriggeredUseBodyEntry =>
      triggeredUseEntry(
        offeredTriggeredUse({
          useRef,
          actorId: fighterId,
          actsOn: [goblinId],
          label: "Pushing",
        }),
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

describe("battle runtime: the attack's damage among the things at its hit", () => {
  test("one use and the damage ask for their order; no use asks none", () => {
    const state = fighterVsGoblinBattle();
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: noFills,
        point,
        entries: [recordingEntry([], "First", firstRef, fighterId)],
        damageUses: [],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [
        {
          kind: "simultaneousEffectOrder",
          actorId: fighterId,
          effects: [
            { kind: "triggeredUse", useRef: firstRef, label: "First" },
            { kind: "attackDamage", label: "The attack's damage" },
          ],
        },
      ],
    });
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: noFills,
        point,
        entries: [],
        damageUses: [],
      }),
    ).toMatchObject({ tag: "ok", afterDamage: { entries: [] } });
  });

  test("an order at the hit lists the damage once", () => {
    const state = fighterVsGoblinBattle();
    const entries = [recordingEntry([], "First", firstRef, fighterId)];
    for (const effects of [
      [firstRef, secondRef],
      [firstRef, damage, damage],
    ] as const) {
      expect(
        resolveTriggeredUsesBeforeAttackDamage({
          reactionWindows: NO_REACTION_WINDOWS,
          state,
          fills: { ...noFills, orders: [orderFill(effects)] },
          point,
          entries,
          damageUses: [],
        }),
      ).toEqual({
        tag: "invalid",
        message:
          "A simultaneous effect order must list each thing that happens at its point once.",
      });
    }
    // Where the damage is not among the things at a point, the order can't list it.
    expect(
      resolveTriggeredUsesAtPoint({
        state,
        fills: {
          ...noFills,
          orders: [orderFill([firstRef, secondRef, damage])],
        },
        point,
        entries: [
          recordingEntry([], "First", firstRef, fighterId),
          recordingEntry([], "Second", secondRef, fighterId),
        ],
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "A simultaneous effect order must list each thing that happens at its point once.",
    });
  });

  test("a use ordered after the damage runs after it, seeing what the uses before the damage moved", () => {
    const state = fighterVsGoblinBattle();
    const ran: Ran[] = [];
    const entries = [
      recordingEntry(ran, "First", firstRef, fighterId, [goblinId]),
      recordingEntry(ran, "Second", secondRef, fighterId),
    ];
    const fills = {
      ...noFills,
      orders: [orderFill([firstRef, damage, secondRef])],
      decisions: [decisionFill(firstRef, "use")],
    };
    const before = resolveTriggeredUsesBeforeAttackDamage({
      reactionWindows: NO_REACTION_WINDOWS,
      state,
      fills,
      point,
      entries,
      damageUses: [],
    });
    // The second use is not asked before the damage.
    expect(before).toMatchObject({ tag: "ok", movedCreatureIds: [goblinId] });
    expect(ran.map((entry) => entry.label)).toEqual(["First"]);
    if (before.tag !== "ok")
      throw new Error("Expected the uses before the damage.");
    expect(
      resolveTriggeredUsesAfterAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state: before.state,
        fills,
        afterDamage: before.afterDamage,
      }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [{ kind: "triggeredUseDecision", useRef: secondRef }],
    });
    expect(
      resolveTriggeredUsesAfterAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state: before.state,
        fills: {
          ...fills,
          decisions: [...fills.decisions, decisionFill(secondRef, "use")],
        },
        afterDamage: before.afterDamage,
      }),
    ).toMatchObject({ tag: "ok" });
    expect(ran.map((entry) => entry.label)).toEqual(["First", "Second"]);
    expect([...(ran[1]?.earlier.relocatedCreatureIds ?? [])]).toEqual([
      goblinId,
    ]);
  });

  test("a use joining the damage is not ordered; it is decided when the damage's turn comes", () => {
    const state = fighterVsGoblinBattle();
    const ran: Ran[] = [];
    const entries = [recordingEntry(ran, "First", firstRef, fighterId)];
    const sneakAttackRef = useRef(2);
    const damageUses = [
      offeredTriggeredUse({
        useRef: sneakAttackRef,
        actorId: fighterId,
        actsOn: [goblinId],
        label: "Extra damage",
      }),
    ];
    // The order lists the use and the damage, not the use joining the damage.
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: noFills,
        point,
        entries,
        damageUses,
      }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [
        {
          kind: "simultaneousEffectOrder",
          effects: [
            { kind: "triggeredUse", useRef: firstRef },
            { kind: "attackDamage" },
          ],
        },
      ],
    });
    // An order naming the use joining the damage is refused.
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: { ...noFills, orders: [orderFill([sneakAttackRef, damage])] },
        point,
        entries: [],
        damageUses,
      }),
    ).toMatchObject({ tag: "invalid" });
    // The use ordered before the damage runs first; then the damage's turn
    // asks for the decision on the use joining it.
    const fills = {
      ...noFills,
      orders: [orderFill([firstRef, damage])],
      decisions: [decisionFill(firstRef, "use")],
    };
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills,
        point,
        entries,
        damageUses,
      }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [
        {
          kind: "triggeredUseDecision",
          useRef: sneakAttackRef,
          actorId: fighterId,
        },
      ],
    });
    expect(ran.map((entry) => entry.label)).toEqual(["First"]);
    for (const [choice, chosenDamageUses] of [
      ["use", [{ useRef: sneakAttackRef, choice: "use" }]],
      ["decline", []],
    ] as const) {
      expect(
        resolveTriggeredUsesBeforeAttackDamage({
          reactionWindows: NO_REACTION_WINDOWS,
          state,
          fills: {
            ...fills,
            decisions: [
              ...fills.decisions,
              decisionFill(sneakAttackRef, choice),
            ],
          },
          point,
          entries,
          damageUses,
        }),
      ).toMatchObject({
        tag: "ok",
        chosenDamageUses,
        afterDamage: { damageUses },
      });
    }
  });

  test("a use ordered after the damage is not asked when the damage killed the creature it acts on", () => {
    const state = fighterVsGoblinBattle();
    const ran: Ran[] = [];
    const fills = {
      ...noFills,
      orders: [orderFill([damage, firstRef])],
    };
    const before = resolveTriggeredUsesBeforeAttackDamage({
      reactionWindows: NO_REACTION_WINDOWS,
      state,
      fills,
      point,
      entries: [recordingEntry(ran, "First", firstRef, fighterId)],
      damageUses: [],
    });
    if (before.tag !== "ok")
      throw new Error("Expected the uses before the damage.");
    const goblin = state.combatants.get(goblinId);
    if (goblin === undefined || goblin.positiveHpUnconscious !== null)
      throw new Error("Expected the conscious Goblin.");
    // A Stat Block creature dies at 0 Hit Points.
    const combatants = new Map(state.combatants).set(goblinId, {
      ...goblin,
      hp: Hp(0),
    });
    expect(
      resolveTriggeredUsesAfterAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state: { ...state, combatants },
        fills,
        afterDamage: before.afterDamage,
      }),
    ).toMatchObject({ tag: "ok" });
    expect(ran).toEqual([]);
  });
});

describe("battle runtime: follow-up attacks among the things at a hit", () => {
  const cleaveRef = useRef(2);
  const hordeBreakerRef = useRef(3);

  function followUp(ref: BattleProcedureExecutionRef, label: string) {
    return followUpAttackEntry({
      useRef: ref,
      procedure:
        ref === hordeBreakerRef
          ? "huntersPreyHordeBreaker"
          : "weaponMasteryCleave",
      actorId: fighterId,
      label,
    });
  }

  test("one follow-up attack and the damage ask for no order: the attack comes after the damage", () => {
    const state = fighterVsGoblinBattle();
    const before = resolveTriggeredUsesBeforeAttackDamage({
      reactionWindows: NO_REACTION_WINDOWS,
      state,
      fills: noFills,
      point,
      entries: [followUp(cleaveRef, "Use Cleave")],
      damageUses: [],
    });
    expect(before).toMatchObject({
      tag: "ok",
      afterDamage: {
        entries: [{ kind: "followUpAttack", offered: { useRef: cleaveRef } }],
      },
    });
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: { ...noFills, orders: [orderFill([damage, cleaveRef])] },
        point,
        entries: [followUp(cleaveRef, "Use Cleave")],
        damageUses: [],
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "A simultaneous effect order names the attackHit outcome, where the things that happen come in only one order.",
    });
  });

  test("two follow-up attacks ask for their order, after the damage", () => {
    const state = fighterVsGoblinBattle();
    const entries = [
      followUp(cleaveRef, "Use Cleave"),
      followUp(hordeBreakerRef, "Use Horde Breaker"),
    ];
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: noFills,
        point,
        entries,
        damageUses: [],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      holes: [
        {
          kind: "simultaneousEffectOrder",
          effects: [
            { kind: "attackDamage" },
            { kind: "triggeredUse", useRef: cleaveRef },
            { kind: "triggeredUse", useRef: hordeBreakerRef },
          ],
        },
      ],
    });
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: {
          ...noFills,
          orders: [orderFill([damage, hordeBreakerRef, cleaveRef])],
        },
        point,
        entries,
        damageUses: [],
      }),
    ).toMatchObject({
      tag: "ok",
      afterDamage: {
        entries: [
          { offered: { useRef: hordeBreakerRef } },
          { offered: { useRef: cleaveRef } },
        ],
      },
    });
  });

  test("an order that puts a follow-up attack before the damage is refused", () => {
    const state = fighterVsGoblinBattle();
    expect(
      resolveTriggeredUsesBeforeAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state,
        fills: {
          ...noFills,
          orders: [orderFill([firstRef, cleaveRef, damage])],
        },
        point,
        entries: [
          recordingEntry([], "First", firstRef, fighterId),
          followUp(cleaveRef, "Use Cleave"),
        ],
        damageUses: [],
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "A simultaneous effect order must put each thing that always follows the attack's damage after it.",
    });
  });

  test("the run after the damage stops at a follow-up attack's turn, keeping the things after it", () => {
    const state = fighterVsGoblinBattle();
    const ran: Ran[] = [];
    const entries = [
      recordingEntry(ran, "First", firstRef, fighterId, [goblinId]),
      followUp(cleaveRef, "Use Cleave"),
      recordingEntry(ran, "Second", secondRef, fighterId),
    ];
    const fills = {
      ...noFills,
      orders: [orderFill([damage, firstRef, cleaveRef, secondRef])],
      decisions: [decisionFill(firstRef, "use")],
    };
    const before = resolveTriggeredUsesBeforeAttackDamage({
      reactionWindows: NO_REACTION_WINDOWS,
      state,
      fills,
      point,
      entries,
      damageUses: [],
    });
    if (before.tag !== "ok")
      throw new Error("Expected the uses before the damage.");
    expect(ran).toEqual([]);
    const turn = resolveTriggeredUsesAfterAttackDamage({
      reactionWindows: NO_REACTION_WINDOWS,
      state: before.state,
      fills,
      afterDamage: before.afterDamage,
    });
    expect(turn).toMatchObject({
      tag: "followUpAttack",
      useRef: cleaveRef,
      movedCreatureIds: [goblinId],
      remaining: [{ offered: { useRef: secondRef } }],
    });
    expect(ran.map((entry) => entry.label)).toEqual(["First"]);
    if (turn.tag !== "followUpAttack")
      throw new Error("Expected the follow-up attack's turn.");
    expect([...turn.earlier.relocatedCreatureIds]).toEqual([goblinId]);

    // Resumed after the follow-up attack, the order gives the things after it.
    const resumedRefs = (
      resumed: ReturnType<typeof triggeredUsesAfterAttackDamageFromOrder>,
    ) => {
      if (resumed.tag !== "ok") throw new Error(resumed.message);
      return resumed.afterDamage.entries.map((entry) => entry.offered.useRef);
    };
    expect(
      resumedRefs(
        triggeredUsesAfterAttackDamageFromOrder(
          { state: turn.state, fills, point, entries, damageUses: [] },
          turn.earlier,
          { kind: "followUpAttack", useRef: cleaveRef },
        ),
      ),
    ).toEqual([secondRef]);
    // An order that does not list where the work resumes is invalid.
    expect(
      triggeredUsesAfterAttackDamageFromOrder(
        { state: turn.state, fills, point, entries, damageUses: [] },
        turn.earlier,
        { kind: "followUpAttack", useRef: hordeBreakerRef },
      ),
    ).toEqual({
      tag: "invalid",
      message:
        "A simultaneous effect order does not list the thing the hit's work resumes after.",
    });
    // Without an order, the one follow-up attack comes right after the damage.
    const alone = {
      state,
      fills: noFills,
      point,
      entries: [followUp(cleaveRef, "C")],
      damageUses: [],
    };
    expect(
      resumedRefs(
        triggeredUsesAfterAttackDamageFromOrder(alone, turn.earlier, {
          kind: "attackDamage",
        }),
      ),
    ).toEqual([cleaveRef]);
    expect(
      resumedRefs(
        triggeredUsesAfterAttackDamageFromOrder(alone, turn.earlier, {
          kind: "followUpAttack",
          useRef: cleaveRef,
        }),
      ),
    ).toEqual([]);
  });

  test("an attack offering no follow-up attack refuses one after its damage", () => {
    const state = fighterVsGoblinBattle();
    expect(
      resolveTriggeredUseBodiesAfterAttackDamage({
        state,
        fills: noFills,
        afterDamage: {
          point,
          entries: [followUp(cleaveRef, "Use Cleave")],
          earlier: { relocatedCreatureIds: new Set() },
          damageUses: [],
        },
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "A follow-up attack is ordered after the damage of an attack that offers none.",
    });
    expect(
      resolveTriggeredUseBodiesAfterAttackDamage({
        state,
        fills: noFills,
        afterDamage: {
          point,
          entries: [],
          earlier: { relocatedCreatureIds: new Set() },
          damageUses: [],
        },
      }),
    ).toMatchObject({ tag: "ok" });
  });

  test("a follow-up attack ordered after the damage is not made when its attacker is dead", () => {
    const state = fighterVsGoblinBattle();
    const before = resolveTriggeredUsesBeforeAttackDamage({
      reactionWindows: NO_REACTION_WINDOWS,
      state,
      fills: noFills,
      point,
      entries: [followUp(cleaveRef, "Use Cleave")],
      damageUses: [],
    });
    if (before.tag !== "ok")
      throw new Error("Expected the uses before the damage.");
    const gone = new Map(state.combatants);
    gone.delete(fighterId);
    expect(
      resolveTriggeredUsesAfterAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state: { ...state, combatants: gone },
        fills: noFills,
        afterDamage: before.afterDamage,
      }),
    ).toMatchObject({ tag: "ok" });
    // The creature it will attack is chosen when its turn comes, so a dead
    // first target does not stop it.
    const goblin = state.combatants.get(goblinId);
    if (goblin === undefined || goblin.positiveHpUnconscious !== null)
      throw new Error("Expected the conscious Goblin.");
    expect(
      resolveTriggeredUsesAfterAttackDamage({
        reactionWindows: NO_REACTION_WINDOWS,
        state: {
          ...state,
          combatants: new Map(state.combatants).set(goblinId, {
            ...goblin,
            hp: Hp(0),
          }),
        },
        fills: noFills,
        afterDamage: before.afterDamage,
      }),
    ).toMatchObject({ tag: "followUpAttack", useRef: cleaveRef });
  });
});
