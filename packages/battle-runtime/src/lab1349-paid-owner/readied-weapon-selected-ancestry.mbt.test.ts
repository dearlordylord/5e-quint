import { afterEach, expect, test, vi } from "vitest";
import { MBT_TEST_TIMEOUT_MS, mbtSpecPath, runMbt } from "@dnd/shared/mbt-runner";
import {
  booleanField, defineDriver, numberFromQuintInt, quintField, quintStateRecord,
  stateCheck, stringLiteralField,
} from "../battle-runtime-mbt-driver-kit.test-support.ts";
import * as core from "../battle-core-wait.ts";
import * as transactions from "../battle-runtime-transaction.ts";
import { snapshotBattle } from "../battle-reducer/battle-snapshot.ts";
import { interruptCheckpointIdentity } from "../battle-reducer/interrupt-checkpoint-identity.ts";
import type { BattleResolutionResult } from "../battle-state-execution.ts";
import { triggeredUseDecisionFill } from "../battle-runtime.test-support.ts";
import { A, B, C, slotsSpent } from "../hunt-reactions-table.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";
import { laterReady } from "./readied-weapon-later-child.test-support.ts";

afterEach(() => vi.restoreAllMocks());
type Table = ReturnType<typeof laterReady>;
const questions = ["childOffer", "afterDamage", "slow", "done"] as const;
type Projection = {
  question: (typeof questions)[number];
  attackerHp: number; defenderHp: number; childHp: number;
  slotsSpent: number; slowEffects: number;
  attackerReaction: boolean; defenderReaction: boolean; childReaction: boolean;
  attackerReady: boolean; childReady: boolean;
};

function rebukeDamage(table: Table) {
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  table.damage([5, 6]);
}

function finishSlow(table: Table, use: boolean) {
  const slow = table.hole("triggeredUseDecision");
  expect(slow.label).toBe("Use Slow");
  table.answer(triggeredUseDecisionFill(slow, use ? "use" : "decline"));
}

function project(table: Table): Projection {
  const asks = table.asks();
  const question = asks === "nothing" ? "done"
    : asks === "triggeredUseDecision" ? "slow"
    : table.window().decisionHole.trigger === "reportedReadyTrigger" ? "childOffer"
    : table.window().decisionHole.trigger === "afterDamage" ? "afterDamage" : undefined;
  if (question === undefined) throw new Error(`Unexpected actual frontier: ${asks}`);
  return {
    question, attackerHp: table.hp(A), defenderHp: table.hp(B), childHp: table.hp(C),
    slotsSpent: slotsSpent(table, B),
    slowEffects: table.creature(B).activeEffects.filter((effect) =>
      effect.kind === "speedModifier" && effect.sourceCombatantId === A).length,
    attackerReaction: table.creature(A).reactionAvailable,
    defenderReaction: table.creature(B).reactionAvailable,
    childReaction: table.creature(C).reactionAvailable,
    attackerReady: table.state().readiedResponses.has(A),
    childReady: table.state().readiedResponses.has(C),
  };
}

const check = stateCheck((raw: unknown): Projection => {
  const b = quintStateRecord(quintField(quintStateRecord(raw), "battle"));
  return {
    question: stringLiteralField(b, "question", questions),
    attackerHp: numberFromQuintInt(quintField(b, "attackerHp"), "attackerHp"),
    defenderHp: numberFromQuintInt(quintField(b, "defenderHp"), "defenderHp"),
    childHp: numberFromQuintInt(quintField(b, "childHp"), "childHp"),
    slotsSpent: numberFromQuintInt(quintField(b, "slotsSpent"), "slotsSpent"),
    slowEffects: numberFromQuintInt(quintField(b, "slowEffects"), "slowEffects"),
    attackerReaction: booleanField(b, "attackerReaction"),
    defenderReaction: booleanField(b, "defenderReaction"),
    childReaction: booleanField(b, "childReaction"),
    attackerReady: booleanField(b, "attackerReady"), childReady: booleanField(b, "childReady"),
  };
}, (expected, actual) => { expect(actual).toEqual(expected); return true; });

test.each([false, true].flatMap((saved) => [false, true].map((use) => ({ saved, use }))))(
  "Quint holds both selected calls to the original result: %j",
  async ({ saved, use }) => {
    selected();
    let completed = 0;
    const driver = defineDriver({ init: {}, doChildAttack: {}, doRebukeDamage: {},
      doUseSlow: {}, doDeclineSlow: {} }, () => {
      let table: Table;
      return {
        init: () => { table = laterReady(saved); },
        doChildAttack: () => {
          table.take(C, "releaseReadiedAttack", { targetId: A });
          expect(table.asks()).toBe("attackRoll");
          table.roll(14, 9);
          expect(table.asks()).toBe("rolledDice");
          table.damage([4]);
        },
        doRebukeDamage: () => rebukeDamage(table),
        doUseSlow: () => { finishSlow(table, true); completed++; },
        doDeclineSlow: () => { finishSlow(table, false); completed++; },
        getState: () => project(table),
      };
    });
    await runMbt({
      spec: mbtSpecPath(import.meta.dirname, "../battle-runtime-readied-weapon-later-child.mbt.qnt"),
      init: "init", step: use ? "useStep" : "declineStep", driver,
      maxSteps: 3, needsAllSteps: true, stateCheck: check,
    });
    expect(completed).toBeGreaterThan(0);
    console.info({ saved, use, completed });
  }, MBT_TEST_TIMEOUT_MS,
);

test.each([false, true])("a selected child cannot skip another selected owner (saved=%s)", (saved) => {
  const latest = selected();
  const write = core.withCoreControl;
  const read = core.coreControl;
  const seen = new WeakSet<object>();
  let childResumeCount: (() => number) | undefined;
  vi.spyOn(core, "coreControl").mockImplementation((result) => {
    const control = read(result);
    if (control?.kind === "boundCorePause" && control.binding.subject.tag === "runtimeCommand" &&
      control.binding.subject.command === "releaseReadiedAttack" && control.binding.subject.reactorId === C &&
      !seen.has(control.pause)) {
      seen.add(control.pause);
      const resume = vi.spyOn(control.pause, "resume");
      childResumeCount = () => resume.mock.calls.length;
    }
    return control;
  });
  let armed = false;
  let injected = false;
  function inject<T extends BattleResolutionResult>(result: T,
    control: Parameters<typeof core.withCoreControl>[1]): T {
    if (!armed || result.tag !== "needsHoles" || control.kind !== "boundCorePause" ||
      control.binding.window !== "question" || control.binding.subject.tag !== "runtimeCommand" ||
      control.binding.subject.command !== "releaseReadiedAttack" || control.binding.subject.reactorId !== C)
      return write(result, control);
    const outer = result.state.interruptStack.find((entry) => entry.kind === "interruptCheckpoint" &&
      entry.frame.activeInterrupt?.procedureRouteId !== undefined &&
      entry.frame.activeInterrupt.subject.tag === "runtimeCommand" &&
      entry.frame.activeInterrupt.subject.command === "releaseReadiedAttack" &&
      entry.frame.activeInterrupt.subject.reactorId === A);
    if (outer?.kind !== "interruptCheckpoint" || outer.frame.activeInterrupt === undefined)
      throw new Error("Expected A's actual selected checkpoint.");
    const childIndex = result.state.interruptStack.findIndex((entry) => entry.kind === "interruptCheckpoint" &&
      interruptCheckpointIdentity(entry.frame) === control.binding.outerCheckpoint);
    if (childIndex < 0) throw new Error("Expected C's actual selected checkpoint.");
    const foreign = { ...outer, frame: { ...outer.frame,
      activeInterrupt: { ...outer.frame.activeInterrupt, procedureRouteId: "unrepresented-selected-owner" },
    } };
    const state = { ...result.state, interruptStack: [
      ...result.state.interruptStack.slice(0, childIndex), foreign,
      ...result.state.interruptStack.slice(childIndex),
    ] };
    armed = false;
    injected = true;
    return write({ ...result, state, snapshot: snapshotBattle(state) }, control);
  }
  vi.spyOn(core, "withCoreControl").mockImplementation(inject);
  const table = laterReady(saved);
  table.take(C, "releaseReadiedAttack", { targetId: A });
  const before = table.state();
  armed = true;
  expect(() => table.roll(14, 9)).toThrow(/foreignTransaction/);
  expect(injected).toBe(true);
  expect(latest()).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" } });
  expect(latest()?.resolution.session.state).toEqual(before);
  table.roll(14, 9);
  const resumedChild = childResumeCount;
  if (resumedChild === undefined) throw new Error("Expected C's actual accepted pause.");
  expect(resumedChild()).toBe(0);
  const settleSelected = vi.mocked(transactions.settleBattleRuntimeTransaction).getMockImplementation();
  if (settleSelected === undefined) throw new Error("Expected the selected dependency.");
  let childInput: Parameters<typeof transactions.settleBattleRuntimeTransaction>[0] | undefined;
  vi.mocked(transactions.settleBattleRuntimeTransaction).mockImplementation((input) => {
    childInput = input;
    return settleSelected(input);
  });
  table.damage([4]);
  expect(resumedChild()).toBe(1);
  const afterChild = table.state();
  if (childInput === undefined) throw new Error("Expected the actual accepted C damage input.");
  expect(settleSelected(childInput)).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" } });
  expect(resumedChild()).toBe(1);
  expect(table.state()).toBe(afterChild);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([23, 25, 0]);
  rebukeDamage(table);
  finishSlow(table, true);
  expect(project(table)).toMatchObject({ question: "done", attackerHp: 12,
    defenderHp: 25, slotsSpent: 1, slowEffects: 1, attackerReady: false, childReady: false });
  table.endTurn(B);
});
