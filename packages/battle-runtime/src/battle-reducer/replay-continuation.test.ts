import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, test } from "vitest";

import {
  battleId,
  characterSeed,
  combatantId,
  fighterId,
  startBattleRight,
  statBlockCreatureInit,
} from "../battle-runtime.test-support.ts";
import { DieRollResult } from "@dnd/shared/types";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  type BattleFill,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  reconstructReplayContinuationFills,
  ReplayContinuationExecution,
  resolveReplayContinuation,
} from "./replay-continuation.ts";
import { spellProcedureExecutionRegistry } from "./spell-procedure-profiles/execution-composition.ts";

const replayExecution = ReplayContinuationExecution.fromExecutionRegistry(
  spellProcedureExecutionRegistry(),
  () => {
    throw new Error(
      "A stale replay subject must not reach procedure execution.",
    );
  },
);

describe("reconstructReplayContinuationFills", () => {
  test("keeps the recorded prefix and appends only new submitted suffix fills", () => {
    const target = {
      kind: "targetChoice",
      holeId: holeId("replay-target"),
      value: combatantId("target"),
    } satisfies BattleFill;
    const damageType = {
      kind: "damageTypeChoice",
      holeId: holeId("replay-damage-type"),
      value: "fire",
    } satisfies BattleFill;

    expect(
      reconstructReplayContinuationFills([target], [{ ...target }, damageType]),
    ).toEqual([target, damageType]);
  });

  test("keeps one of a resubmitted fill of a kind without its own equality", () => {
    const damageType = {
      kind: "damageTypeChoice",
      holeId: holeId("replay-damage-type"),
      value: "fire",
    } satisfies BattleFill;
    const changed = { ...damageType, value: "cold" } satisfies BattleFill;

    expect(
      reconstructReplayContinuationFills([damageType], [{ ...damageType }]),
    ).toEqual([damageType]);
    expect(reconstructReplayContinuationFills([damageType], [changed])).toEqual(
      [damageType, changed],
    );
  });

  test("matches recorded semantic fills in order before retaining the suffix", () => {
    const firstTarget = {
      kind: "targetChoice",
      holeId: holeId("first-replay-target"),
      value: combatantId("first-target"),
    } satisfies BattleFill;
    const secondTarget = {
      kind: "targetChoice",
      holeId: holeId("second-replay-target"),
      value: combatantId("second-target"),
    } satisfies BattleFill;

    expect(
      reconstructReplayContinuationFills(
        [firstTarget, secondTarget],
        [{ ...secondTarget }, { ...firstTarget }],
      ),
    ).toEqual([firstTarget, secondTarget, { ...firstTarget }]);
  });
});

describe("an attack roll asked again once its duplicates are rolled for", () => {
  test("joins the recorded fills once, though it arrives after that roll", () => {
    const roll = {
      kind: "attackRoll",
      holeId: holeId("replay-roll"),
      value: {
        total: 12,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(9) },
      },
    } satisfies BattleFill;
    const duplicates = {
      kind: "rolledDice",
      holeId: holeId("replay-duplicates"),
      value: [{ results: [DieRollResult(1)] }],
    } satisfies BattleFill;
    const damage = {
      ...duplicates,
      holeId: holeId("replay-damage"),
    } satisfies BattleFill;

    expect(
      reconstructReplayContinuationFills(
        [roll, duplicates],
        [duplicates, { ...roll }, damage],
      ),
    ).toEqual([roll, duplicates, damage]);
  });
});

describe("a recorded target that a ward moved", () => {
  const wardedId = combatantId("warded");
  const wardCasterId = combatantId("ward-caster");
  const movedToId = combatantId("moved-to");
  const targetHoleId = holeId("replay-target");
  const target = (value: CombatantId, answeredHoleId = targetHoleId) =>
    ({
      kind: "targetChoice",
      holeId: answeredHoleId,
      value,
    }) satisfies BattleFill;
  const allocation = (...counts: readonly (readonly [CombatantId, number])[]) =>
    ({
      kind: "spellTargetAllocation",
      holeId: targetHoleId,
      value: {
        allocations: counts.map(([targetId, count]) => ({ targetId, count })),
      },
      spatialFacts: [],
    }) satisfies BattleFill;
  const outcomeHoleId = (warded: CombatantId) =>
    holeId(
      `battle:targeting-save-interdiction:ward:${wardCasterId}:attacker:${warded}:${targetHoleId}:attackRoll`,
    );
  const moved = (from: CombatantId, to: CombatantId) =>
    ({
      kind: "targetingSaveInterdictionOutcome",
      holeId: outcomeHoleId(from),
      value: {
        succeeded: false,
        withoutRoll: true,
        failedOutcome: {
          kind: "newTarget",
          targetId: to,
          replacementTargetKind: "attackRoll",
          spatialFacts: [],
        },
      },
    }) satisfies BattleFill;
  const other = combatantId("other");

  test.each([
    {
      name: "the original target",
      recorded: target(movedToId),
      submitted: target(wardedId),
      outcomes: [moved(wardedId, movedToId)],
    },
    {
      name: "the original target, moved twice",
      recorded: target(other),
      submitted: target(wardedId),
      outcomes: [moved(wardedId, movedToId), moved(movedToId, other)],
    },
    {
      name: "the original allocation, which also names the ward's caster",
      recorded: allocation([wardCasterId, 1], [movedToId, 2]),
      submitted: allocation([wardCasterId, 1], [wardedId, 2]),
      outcomes: [moved(wardedId, movedToId)],
    },
    {
      name: "the original allocation, merged with the new target's",
      recorded: allocation([movedToId, 3]),
      submitted: allocation([wardedId, 2], [movedToId, 1]),
      outcomes: [moved(wardedId, movedToId)],
    },
  ])("counts $name once", ({ recorded, submitted, outcomes }) => {
    expect(
      reconstructReplayContinuationFills([recorded], [submitted, ...outcomes]),
    ).toEqual([recorded, ...outcomes]);
  });

  test.each([
    {
      name: "no outcome",
      recorded: target(movedToId),
      submitted: target(wardedId),
      outcomes: [],
    },
    {
      name: "a target the ward isn't on",
      recorded: target(movedToId),
      submitted: target(other),
      outcomes: [moved(wardedId, movedToId)],
    },
    {
      name: "the ward's caster",
      recorded: target(movedToId),
      submitted: target(wardCasterId),
      outcomes: [moved(wardedId, movedToId)],
    },
    {
      name: "an outcome for another target question",
      recorded: target(movedToId, holeId("other-target")),
      submitted: target(wardedId, holeId("other-target")),
      outcomes: [moved(wardedId, movedToId)],
    },
    {
      name: "an allocation with other counts",
      recorded: allocation([movedToId, 2], [other, 1]),
      submitted: allocation([wardedId, 1], [other, 2]),
      outcomes: [moved(wardedId, movedToId)],
    },
  ])(
    "leaves a changed target to fill the hole twice: $name",
    ({ recorded, submitted, outcomes }) => {
      expect(
        reconstructReplayContinuationFills(
          [recorded],
          [submitted, ...outcomes],
        ),
      ).toEqual([recorded, submitted, ...outcomes]);
    },
  );

  test("counts a recorded targeting save's outcome once, in any order", () => {
    const passed = {
      kind: "targetingSaveInterdictionOutcome",
      holeId: outcomeHoleId(other),
      value: { succeeded: true, withoutRoll: true },
    } satisfies BattleFill;

    expect(
      reconstructReplayContinuationFills(
        [passed, target(movedToId)],
        [target(wardedId), moved(wardedId, movedToId), { ...passed }],
      ),
    ).toEqual([passed, target(movedToId), moved(wardedId, movedToId)]);
  });
});

describe("a recorded roll the replay asks again", () => {
  const attackRoll = (
    total: number,
    naturalD20: number,
    d20TestAddedDice?: NonNullable<
      Extract<
        BattleFill,
        { readonly kind: "attackRoll" }
      >["value"]["d20TestAddedDice"]
    >,
  ) =>
    ({
      kind: "attackRoll",
      holeId: holeId("replay-attack-roll"),
      value: {
        total,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(naturalD20) },
        ...(d20TestAddedDice === undefined ? {} : { d20TestAddedDice }),
      },
    }) satisfies BattleFill;
  const addedDie = [
    {
      kind: "addDie",
      effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
      dieRoll: DieRollResult(4),
    },
  ] as const;

  test("keeps raw roll evidence when accepting later added dice", () => {
    expect(
      reconstructReplayContinuationFills(
        [attackRoll(12, 10)],
        [attackRoll(12, 10, addedDie)],
      ),
    ).toEqual([attackRoll(12, 10, addedDie)]);
  });

  test("takes the later added dice, on a roll no Reaction lowered", () => {
    expect(
      reconstructReplayContinuationFills(
        [attackRoll(13, 11)],
        [attackRoll(13, 11, addedDie)],
      ),
    ).toEqual([attackRoll(13, 11, addedDie)]);
  });

  test("refuses an altered raw total on a roll asked again", () => {
    expect(
      reconstructReplayContinuationFills(
        [attackRoll(13, 11)],
        [attackRoll(25, 11, addedDie)],
      ),
    ).toEqual([attackRoll(13, 11), attackRoll(25, 11, addedDie)]);
    expect(
      reconstructReplayContinuationFills(
        [attackRoll(9, 10)],
        [attackRoll(20, 10, addedDie)],
      ),
    ).toEqual([attackRoll(9, 10), attackRoll(20, 10, addedDie)]);
  });

  test("leaves a changed roll to fill the hole twice", () => {
    expect(
      reconstructReplayContinuationFills(
        [attackRoll(9, 10)],
        [attackRoll(12, 11, addedDie)],
      ),
    ).toEqual([attackRoll(9, 10), attackRoll(12, 11, addedDie)]);
  });
});

describe("resolveReplayContinuation", () => {
  test("reports a procedure-neutral diagnostic when no replay frame owns the subject", () => {
    const state = startBattleRight({
      battleId: battleId("battle-stale-replay-subject"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });

    expect(
      resolveReplayContinuation({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "endTurn",
        },
        fills: [],
        execution: replayExecution,
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Interrupted procedure replay must be resolved before other battle subjects.",
    });
  });
});
