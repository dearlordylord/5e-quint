import { movementFeet } from "@dnd/shared/types";
import { attackTargetFill } from "../battle-runtime.test-support.ts";
import { afterEach, expect, test, vi } from "vitest";
import {
  A,
  B,
  battleOf,
  damageFacts,
  huntTable,
  longsword,
  person,
  spells,
} from "../hunt-reactions-table.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";

afterEach(() => vi.restoreAllMocks());
function readiedAgainstRebuke() {
  const initial = battleOf(
    false,
    person(A, 40, 30, longsword),
    person(B, 30, 30, spells(["hellish_rebuke"])),
  );
  const table = huntTable(initial.session(), false, false);
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", {
    targetId: B,
    askTargetFacts: true,
  });
  const target = table.hole("targetChoice");
  expect(damageFacts(target)).not.toHaveLength(0);
  table.answer(
    attackTargetFill(
      target,
      A,
      B,
      undefined,
      damageFacts(target),
      movementFeet(5),
    ),
  );
  table.roll(14, 9);
  return table;
}

test("native readied weapon offers the existing Hellish Rebuke after damage", () => {
  const table = readiedAgainstRebuke();
  table.damage([5]);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  expect(table.hp(B)).toBe(22);
  table.pass(B);
  expect([table.asks(), table.hp(B)]).toEqual(["nothing", 22]);
  table.endTurn(B);
});

// Records the experiment's current limit, not support for this composition.
// Drop this observation when a general call boundary actually admits it.
test("selected weapon currently refuses the independent damage Reaction", () => {
  selected();
  const table = readiedAgainstRebuke();
  expect(() => table.damage([5])).toThrow(
    "The selected Core call did not open its native response window.",
  );
  expect(table.hp(B)).toBe(30);
});
