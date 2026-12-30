import { afterEach, expect, test, vi } from "vitest";
import * as core from "../battle-core-wait.ts";
import * as transactions from "../battle-runtime-transaction.ts";
import * as nativeAttacks from "../battle-reducer/opportunity-attacks.ts";
import { currentInterruptCheckpoint } from "../battle-reducer/battle-snapshot.ts";
import { interruptCheckpointIdentity } from "../battle-reducer/interrupt-checkpoint-identity.ts";
import type { BattleResolutionResult } from "../battle-state-execution.ts";
import { triggeredUseDecisionFill } from "../battle-runtime.test-support.ts";
import { A, B, C, slotsSpent } from "../hunt-reactions-table.test-support.ts";
import { readiedWeaponDeployment } from "./readied-weapon-deployment.ts";
import { laterReady } from "./readied-weapon-later-child.test-support.ts";

afterEach(() => vi.restoreAllMocks());

const faults = ["none", "copiedBinding", "earlyReturn"] as const;

test.each([false, true].flatMap((saved) => faults.map((fault) => ({ saved, fault }))))(
  "one selected caller retains authority across its native child: %j",
  ({ saved, fault }) => {
    const settle = transactions.settleBattleRuntimeTransaction;
    const restore = transactions.restoreBattleRuntimeContinuation;
    const native = nativeAttacks.resolveOpportunityAttackCommand;
    const write = core.withCoreControl;
    const read = core.coreControl;
    const bindings: core.CoreWaitBinding[] = [];
    const resumeCounts: Array<() => number> = [];
    const seen = new WeakSet<object>();
    let armed = false;
    let injected = false;
    let call: core.CoreWaitBinding | undefined;
    let lastInput: Parameters<typeof settle>[0] | undefined;
    let lastResult: ReturnType<typeof settle> | undefined;
    const deployment = {
      ...readiedWeaponDeployment,
      selectOfferedInterruptProcedure: (subject: Parameters<typeof readiedWeaponDeployment.selectOfferedInterruptProcedure>[0]) =>
        subject.tag === "runtimeCommand" && subject.command === "releaseReadiedAttack" &&
        subject.reactorId === A
          ? readiedWeaponDeployment.selectOfferedInterruptProcedure(subject)
          : undefined,
    };
    vi.spyOn(transactions, "settleBattleRuntimeTransaction").mockImplementation((input) => {
      lastInput = input;
      lastResult = settle({ ...input, interruptProcedureDeployment: deployment });
      return lastResult;
    });
    vi.spyOn(transactions, "restoreBattleRuntimeContinuation").mockImplementation((saved, catalog) =>
      restore(saved, catalog, deployment.dependencies));
    vi.spyOn(core, "coreControl").mockImplementation((result) => {
      const control = read(result);
      if (control?.kind === "boundCorePause") {
        bindings.push(control.binding);
        if (control.binding.window === "call") call = control.binding;
        if (!seen.has(control.pause)) {
          seen.add(control.pause);
          const resume = vi.spyOn(control.pause, "resume");
          resumeCounts.push(() => resume.mock.calls.length);
        }
      }
      return control;
    });
    function inject<T extends BattleResolutionResult>(
      result: T,
      control: Parameters<typeof core.withCoreControl>[1],
    ): T {
      if (armed && fault === "copiedBinding" && control.kind === "deferredCoreReturn") {
        armed = false;
        injected = true;
        return write(result, { ...control, binding: { ...control.binding } });
      }
      return write(result, control);
    }
    vi.spyOn(core, "withCoreControl").mockImplementation(inject);
    vi.spyOn(nativeAttacks, "resolveOpportunityAttackCommand").mockImplementation((input) => {
      if (input.subject.command === "releaseReadiedAttack" && input.subject.reactorId === A)
        throw new Error("The selected parent must not use its whole native resolver.");
      const result = native(input);
      if (armed && fault === "earlyReturn" && input.subject.command === "releaseReadiedAttack" &&
        input.subject.reactorId === C && result.tag === "resolved") {
        if (call === undefined) throw new Error("Expected the actual suspended caller.");
        expect(core.matchesCoreWaitOuter(currentInterruptCheckpoint(result.state), call)).toBe(false);
        armed = false;
        injected = true;
        return write(result, { kind: "deferredCoreReturn", binding: call });
      }
      return result;
    });

    const table = laterReady(saved);
    if (call === undefined) throw new Error("Expected the actual call binding.");
    const currentCall = call;
    const question = bindings.find((binding) => binding.window === "question" &&
      binding.routeId === currentCall.routeId && binding.outerCheckpoint === currentCall.outerCheckpoint);
    expect(question).toBeDefined();
    const frames = table.state().interruptStack.flatMap((entry) =>
      entry.kind === "interruptCheckpoint" ? [entry.frame] : []);
    const outer = frames.findIndex((frame) => interruptCheckpointIdentity(frame) === currentCall.outerCheckpoint);
    const nativeWindow = frames.findIndex((frame) => interruptCheckpointIdentity(frame) === currentCall.nativeCheckpoint);
    const offered = currentInterruptCheckpoint(table.state());
    if (offered === null) throw new Error("Expected the later Ready offer.");
    expect(outer).toBeGreaterThanOrEqual(0);
    expect(nativeWindow).toBeGreaterThan(outer);
    expect(frames.indexOf(offered)).toBeGreaterThan(nativeWindow);
    table.take(C, "releaseReadiedAttack", { targetId: A });
    table.roll(14, 9);
    if (fault === "earlyReturn") {
      armed = true;
      const before = table.state();
      const counts = resumeCounts.map((count) => count());
      expect(() => table.damage([4])).toThrow(/foreignTransaction/);
      expect(injected).toBe(true);
      expect(table.state()).toBe(before);
      expect(lastResult).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" } });
      expect(lastResult?.resolution.session.state).toEqual(before);
      expect(resumeCounts.map((count) => count())).toEqual(counts);
    }
    table.damage([4]);
    expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([23, 25, 0]);
    expect(table.window().decisionHole.trigger).toBe("afterDamage");
    expect(table.state().readiedResponses.has(A)).toBe(true);
    table.take(B, "castTriggeredReactionSpell");
    table.save(A);
    table.damage([5, 6]);
    expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([12, 25, 1]);
    const slow = table.hole("triggeredUseDecision");
    expect(slow.label).toBe("Use Slow");
    if (fault === "copiedBinding") {
      armed = true;
      const before = table.state();
      const counts = resumeCounts.map((count) => count());
      expect(() => table.answer(triggeredUseDecisionFill(slow, "use"))).toThrow(/foreignTransaction/);
      expect(injected).toBe(true);
      expect(table.state()).toBe(before);
      expect(lastResult).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" } });
      expect(lastResult?.resolution.session.state).toEqual(before);
      expect(resumeCounts.map((count) => count())).toEqual(counts);
    }
    table.answer(triggeredUseDecisionFill(slow, "use"));
    expect(table.asks()).toBe("nothing");
    expect(table.state().readiedResponses.has(A)).toBe(false);
    expect(table.state().readiedResponses.has(C)).toBe(false);
    expect(table.creature(B).activeEffects.filter((effect) => effect.kind === "speedModifier" &&
      effect.sourceCombatantId === A)).toHaveLength(1);
    expect(resumeCounts.some((count) => count() === 1)).toBe(true);
    expect(resumeCounts.every((count) => count() <= 1)).toBe(true);
    const counts = resumeCounts.map((count) => count());
    if (lastInput === undefined) throw new Error("Expected the actual completed transaction.");
    expect(settle({ ...lastInput, interruptProcedureDeployment: deployment })).toMatchObject({
      tag: "defect", issue: { tag: "foreignTransaction" },
    });
    expect(resumeCounts.map((count) => count())).toEqual(counts);
    for (const actor of [A, B, C]) expect(table.creature(actor).reactionAvailable).toBe(false);
    table.endTurn(B);
  },
);
