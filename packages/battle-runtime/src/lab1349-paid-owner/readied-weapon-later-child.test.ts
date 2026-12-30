import { afterEach, expect, test, vi } from "vitest";
import { triggeredUseDecisionFill } from "../battle-runtime.test-support.ts";
import { A, B, C, slotsSpent } from "../hunt-reactions-table.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";
import { laterReady } from "./readied-weapon-later-child.test-support.ts";

afterEach(() => vi.restoreAllMocks());

test.each([false, true])("native later Ready child returns to Slow but retains the parent Ready (saved=%s)", (saved) => {
  const table = laterReady(saved);
  table.take(C, "releaseReadiedAttack", { targetId: A });
  table.roll(14, 9);
  table.damage([4]);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([23, 25, 0]);
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  table.damage([5, 6]);
  expect([table.asks(), table.hp(A), table.hp(B), table.hp(C), slotsSpent(table, B)])
    .toEqual(["triggeredUseDecision", 12, 25, 30, 1]);
  const slow = table.hole("triggeredUseDecision");
  expect(slow.label).toBe("Use Slow");
  table.answer(triggeredUseDecisionFill(slow, "use"));
  expect(table.asks()).toBe("nothing");
  expect(table.creature(B).activeEffects.filter((effect) =>
    effect.kind === "speedModifier" && effect.sourceCombatantId === A)).toHaveLength(1);
  // Characterize the observed cleanup defect; this is not the frozen lawful result.
  expect(table.state().readiedResponses.has(A)).toBe(true);
  expect(table.state().readiedResponses.has(C)).toBe(false);
  for (const id of [A, B, C]) expect(table.creature(id).reactionAvailable).toBe(false);
  table.endTurn(B);
});

test.each([false, true])("selected later Ready child completes the original call (saved=%s)", (saved) => {
  selected();
  const table = laterReady(saved);
  table.take(C, "releaseReadiedAttack", { targetId: A });
  table.roll(14, 9);
  table.damage([4]);
  expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([23, 25, 0]);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  table.damage([5, 6]);
  const slow = table.hole("triggeredUseDecision");
  expect(slow.label).toBe("Use Slow");
  table.answer(triggeredUseDecisionFill(slow, "use"));
  expect([table.asks(), table.hp(A), table.hp(B), slotsSpent(table, B)])
    .toEqual(["nothing", 12, 25, 1]);
  expect(table.state().readiedResponses.has(A)).toBe(false);
  expect(table.state().readiedResponses.has(C)).toBe(false);
  expect(table.creature(B).activeEffects.filter((effect) => effect.kind === "speedModifier" &&
    effect.sourceCombatantId === A)).toHaveLength(1);
  for (const actor of [A, B, C]) expect(table.creature(actor).reactionAvailable).toBe(false);
  table.endTurn(B);
});


test.each([false, true])("native without the later child also retains the parent Ready (saved=%s)", (saved) => {
  const table = laterReady(saved, false);
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  table.damage([5, 6]);
  expect(table.hole("triggeredUseDecision").label).toBe("Use Slow");
  table.answer(triggeredUseDecisionFill(table.hole("triggeredUseDecision"), "use"));
  expect([table.asks(), table.hp(A), table.hp(B), slotsSpent(table, B)])
    .toEqual(["nothing", 19, 25, 1]);
  expect(table.state().readiedResponses.has(A)).toBe(true);
  expect(table.state().readiedResponses.has(C)).toBe(true);
  expect(table.creature(C).reactionAvailable).toBe(true);
  table.endTurn(B);
});
