import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  booleanField,
  defineDriver,
  numberFromQuintInt,
  quintField,
  quintStateRecord,
  stateCheck,
  stringLiteralField,
} from "../battle-runtime-mbt-driver-kit.test-support.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import * as core from "../battle-core-wait.ts";
import * as transactions from "../battle-runtime-transaction.ts";
import { afterEach, expect, test, vi } from "vitest";
import { triggeredUseDecisionFill } from "../battle-runtime.test-support.ts";
import { A, B, slotsSpent } from "../hunt-reactions-table.test-support.ts";
import { rebukeAfterReadiedClub } from "./cold-weapon-recovery.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";

afterEach(() => vi.restoreAllMocks());

test.each([false, true])(
  "native returns from Rebuke to the legal Slow question (saved=%s)",
  (saved) => {
    const table = rebukeAfterReadiedClub(saved);
    table.damage([5, 6]);
    expect([
      table.asks(),
      table.hp(A),
      table.hp(B),
      slotsSpent(table, B),
    ]).toEqual(["triggeredUseDecision", 19, 25, 1]);
    const slow = table.hole("triggeredUseDecision");
    expect(slow).toMatchObject({
      label: "Use Slow",
      actorId: A,
      point: { outcome: "attackDamageDealt" },
    });
    table.answer(triggeredUseDecisionFill(slow, "use"));
    expect(table.creature(B).activeEffects).toContainEqual(
      expect.objectContaining({ kind: "speedModifier", sourceCombatantId: A }),
    );
    expect([
      table.asks(),
      table.hp(A),
      table.hp(B),
      slotsSpent(table, B),
    ]).toEqual(["nothing", 19, 25, 1]);
    table.endTurn(B);
  },
);

test.each([false, true])(
  "selected call returns once after the remaining native work (saved=%s)",
  (saved) => {
    selected();
    const resumeCounts: Array<() => number> = [];
    const callerResumeCounts: Array<() => number> = [];
    const seen = new WeakSet<object>();
    const readControl = core.coreControl;
    vi.spyOn(core, "coreControl").mockImplementation((result) => {
      const control = readControl(result);
      if (
        (control?.kind === "corePause" || control?.kind === "boundCorePause") &&
        !seen.has(control.pause)
      ) {
        seen.add(control.pause);
        const resumed = vi.spyOn(control.pause, "resume");
        const count = () => resumed.mock.calls.length;
        resumeCounts.push(count);
        if (control.pause.question !== undefined)
          callerResumeCounts.push(count);
      }
      return control;
    });
    const table = rebukeAfterReadiedClub(saved);
    table.damage([5, 6]);
    expect([
      table.asks(),
      table.hp(A),
      table.hp(B),
      slotsSpent(table, B),
    ]).toEqual(["triggeredUseDecision", 19, 25, 1]);
    const slow = table.hole("triggeredUseDecision");
    expect(callerResumeCounts.length).toBeGreaterThan(0);
    expect(callerResumeCounts.every((count) => count() === 0)).toBe(true);
    expect(table.state().readiedResponses.has(A)).toBe(true);
    const before = table.state();
    expect(
      table.refusal({
        kind: "ordinarySubject",
        subject: table.holes().replaySubject,
        fills: [
          {
            ...triggeredUseDecisionFill(slow, "use"),
            holeId: holeId("foreign-Slow-answer"),
          },
        ],
      }),
    ).not.toBeNull();
    expect(table.state()).toEqual(before);
    expect(callerResumeCounts.every((count) => count() === 0)).toBe(true);
    const settleSelected = vi
      .mocked(transactions.settleBattleRuntimeTransaction)
      .getMockImplementation();
    if (settleSelected === undefined)
      throw new Error("Expected the selected dependency.");
    let submitted:
      | Parameters<typeof transactions.settleBattleRuntimeTransaction>[0]
      | undefined;
    vi.mocked(transactions.settleBattleRuntimeTransaction).mockImplementation(
      (input) => {
        submitted = input;
        return settleSelected(input);
      },
    );
    table.answer(triggeredUseDecisionFill(slow, "use"));
    expect(
      table
        .creature(B)
        .activeEffects.filter(
          (effect) =>
            effect.kind === "speedModifier" && effect.sourceCombatantId === A,
        ),
    ).toHaveLength(1);
    expect([
      table.asks(),
      table.hp(A),
      table.hp(B),
      slotsSpent(table, B),
    ]).toEqual(["nothing", 19, 25, 1]);
    expect(table.state().readiedResponses.has(A)).toBe(false);
    expect(table.creature(A).reactionAvailable).toBe(false);
    expect(table.creature(B).reactionAvailable).toBe(false);
    expect(callerResumeCounts.reduce((sum, count) => sum + count(), 0)).toBe(1);
    expect(resumeCounts.some((count) => count() === 1)).toBe(true);
    expect(resumeCounts.every((count) => count() <= 1)).toBe(true);
    const calls = resumeCounts.map((count) => count());
    const completed = table.state();
    if (submitted === undefined)
      throw new Error("Expected the actual final accepted operation.");
    const replayed = transactions.settleBattleRuntimeTransaction(submitted);
    expect(resumeCounts.map((count) => count())).toEqual(calls);
    expect(replayed.tag).toBe("defect");
    if (replayed.tag !== "defect")
      throw new Error("Expected a refused completed token.");
    expect(replayed.issue.tag).toBe("foreignTransaction");
    expect(table.state()).toEqual(completed);
    expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([
      19, 25, 1,
    ]);
    table.endTurn(B);
  },
);

const questions = ["rebukeDamage", "slow", "done"] as const;
type Projection = {
  question: (typeof questions)[number];
  attackerHp: number;
  defenderHp: number;
  slotsSpent: number;
  slowEffects: number;
  attackerReaction: boolean;
  defenderReaction: boolean;
};

test.each([
  { saved: false, use: true },
  { saved: true, use: true },
  { saved: false, use: false },
  { saved: true, use: false },
])(
  "Quint holds the call through its remaining native question: %j",
  async ({ saved, use }) => {
    selected();
    let completions = 0;
    const driver = defineDriver(
      { init: {}, doRebukeDamage: {}, doUseSlow: {}, doDeclineSlow: {} },
      () => {
        let table: ReturnType<typeof rebukeAfterReadiedClub>;
        return {
          init: () => {
            table = rebukeAfterReadiedClub(saved);
          },
          doRebukeDamage: () => {
            table.damage([5, 6]);
          },
          doUseSlow: () => {
            table.answer(
              triggeredUseDecisionFill(
                table.hole("triggeredUseDecision"),
                "use",
              ),
            );
            completions++;
          },
          doDeclineSlow: () => {
            table.answer(
              triggeredUseDecisionFill(
                table.hole("triggeredUseDecision"),
                "decline",
              ),
            );
            completions++;
          },
          getState: (): Projection => {
            const asks = table.asks();
            const question =
              asks === "rolledDice"
                ? "rebukeDamage"
                : asks === "triggeredUseDecision"
                  ? "slow"
                  : asks === "nothing"
                    ? "done"
                    : undefined;
            if (question === undefined)
              throw new Error(`Unexpected actual question: ${asks}`);
            return {
              question,
              attackerHp: table.hp(A),
              defenderHp: table.hp(B),
              slotsSpent: slotsSpent(table, B),
              slowEffects: table
                .creature(B)
                .activeEffects.filter(
                  (effect) =>
                    effect.kind === "speedModifier" &&
                    effect.sourceCombatantId === A,
                ).length,
              attackerReaction: table.creature(A).reactionAvailable,
              defenderReaction: table.creature(B).reactionAvailable,
            };
          },
        };
      },
    );
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "../battle-runtime-readied-weapon-slow-return.mbt.qnt",
      ),
      init: "init",
      step: use ? "useStep" : "declineStep",
      driver,
      maxSteps: 2,
      needsAllSteps: true,
      stateCheck: stateCheck(
        (raw: unknown): Projection => {
          const b = quintStateRecord(
            quintField(quintStateRecord(raw), "battle"),
          );
          return {
            question: stringLiteralField(b, "question", questions),
            attackerHp: numberFromQuintInt(
              quintField(b, "attackerHp"),
              "attackerHp",
            ),
            defenderHp: numberFromQuintInt(
              quintField(b, "defenderHp"),
              "defenderHp",
            ),
            slotsSpent: numberFromQuintInt(
              quintField(b, "slotsSpent"),
              "slotsSpent",
            ),
            slowEffects: numberFromQuintInt(
              quintField(b, "slowEffects"),
              "slowEffects",
            ),
            attackerReaction: booleanField(b, "attackerReaction"),
            defenderReaction: booleanField(b, "defenderReaction"),
          };
        },
        (expected, actual) => {
          expect(actual).toEqual(expected);
          return true;
        },
      ),
    });
    expect(completions).toBeGreaterThan(0);
    console.info({ saved, use, completions });
  },
  MBT_TEST_TIMEOUT_MS,
);
