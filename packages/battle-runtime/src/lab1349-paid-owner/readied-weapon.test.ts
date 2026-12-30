import { afterEach, expect, test, vi } from "vitest";
import * as Result from "effect/Result";
import * as transactions from "../battle-runtime-transaction.ts";
import {
  damageRollFillWithGroups,
  interruptDecisionFill,
} from "../battle-runtime.test-support.ts";
import { A, B, slotsSpent } from "../hunt-reactions-table.test-support.ts";
import { selected, weaponTable } from "./readied-weapon.test-support.ts";

afterEach(() => vi.restoreAllMocks());

test.each([false, true])(
  "shared weapon hit, saved at each question=%s",
  (saved) => {
    const latest = selected();
    const table = weaponTable(saved);
    table.ready(A, ({ kind }) => kind === "attack");
    table.endTurn(A);
    table.walk(B, 10);
    table.trigger(B, A);
    table.take(A, "releaseReadiedAttack", { targetId: B });
    table.roll(14);
    const window = table.window();
    expect(window.decisionHole.trigger).toBe("attackHit");
    const before = table.state();
    expect(
      table.refusal({
        kind: "interruptDecision",
        fill: interruptDecisionFill(window.decisionHole, {
          kind: "decline",
          responderId: A,
        }),
      }),
    ).not.toBeNull();
    const refused = latest();
    if (refused?.tag !== "invalid")
      throw new Error("Expected an actual refused wrong responder.");
    expect(refused.resolution.session.state).toEqual(before);
    table.take(B, "castTriggeredReactionSpell");
    expect([table.asks(), table.hp(B), slotsSpent(table, B)]).toEqual([
      "nothing",
      30,
      1,
    ]);
    expect(
      table.log.filter((question) => question === "attackRoll"),
    ).toHaveLength(1);
    table.walk(B, 20);
    table.endTurn(B);
  },
);

test.each([false, true])(
  "declining Shield accepts one weapon damage, saved=%s",
  (saved) => {
    const latest = selected();
    const table = weaponTable(saved);
    table.ready(A, ({ kind }) => kind === "attack");
    table.endTurn(A);
    table.walk(B, 10);
    table.trigger(B, A);
    table.take(A, "releaseReadiedAttack", { targetId: B });
    table.roll(14);
    table.pass(B);
    expect(table.asks()).toBe("rolledDice");
    const before = table.state();
    expect(
      table.refusal({
        kind: "ordinarySubject",
        subject: table.holes().replaySubject,
        fills: [damageRollFillWithGroups(table.hole("rolledDice"), [[9]])],
      }),
    ).not.toBeNull();
    const refused = latest();
    if (refused?.tag !== "invalid")
      throw new Error("Expected the actual invalid damage reply.");
    expect(refused.resolution.session.state).toEqual(before);
    table.damage([4]);
    if (table.asks() === "attackDamageDisposition") table.ordinaryDamage();
    expect([table.asks(), table.hp(B), slotsSpent(table, B)]).toEqual([
      "nothing",
      23,
      0,
    ]);
    expect(
      table.log.filter((question) => question === "attackRoll"),
    ).toHaveLength(1);
    table.walk(B, 20);
    table.endTurn(B);
  },
);

test("a failed restore without copying cannot take the live weapon's owner", () => {
  const restoreWithoutDependencies =
    transactions.restoreBattleRuntimeContinuation;
  const latest = selected();
  const table = weaponTable(false);
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", { targetId: B });
  table.roll(14);
  const pending = latest();
  if (pending?.tag !== "needsHoles")
    throw new Error("Expected the actual pending defense.");
  const retained = Result.getOrThrow(
    transactions.retainBattleRuntimeContinuation(
      pending.resolution.session,
      pending.transaction,
    ),
  );
  expect(Result.isFailure(restoreWithoutDependencies(retained))).toBe(true);
  // Keep the original live pair. The failed restore has no right to consume it.
  table.take(B, "castTriggeredReactionSpell");
  expect([table.asks(), table.hp(B), slotsSpent(table, B)]).toEqual([
    "nothing",
    30,
    1,
  ]);
});
