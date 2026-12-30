import { classLevel } from "@dnd/shared/types";
import { afterEach, expect, test, vi } from "vitest";
import {
  characterBattleFeatureInitForTest,
  supportedBattleUnitRef,
  uncannyDodgeUnit,
  unitLibrary,
} from "../battle-runtime.test-support.ts";
import {
  A,
  B,
  battleOf,
  huntTable,
  longsword,
  person,
} from "../hunt-reactions-table.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";

afterEach(() => vi.restoreAllMocks());
function readiedAgainstDodge() {
  const initial = battleOf(
    false,
    person(A, 40, 30, longsword),
    person(B, 30, 30, {
      classLevels: [{ className: "rogue", level: 5 }],
      unitFeatures: [
        characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
          { className: "rogue", level: classLevel(5) },
        ]),
      ],
      characterUnitRefs: [
        supportedBattleUnitRef(unitLibrary.requireUnit("rogue_uncanny_dodge")),
      ],
    }),
  );
  const table = huntTable(initial.session(), false, false);
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", { targetId: B });
  return table;
}

test("native readied weapon offers the existing Uncanny Dodge", () => {
  const table = readiedAgainstDodge();
  table.roll(14, 9);
  expect(table.window().decisionHole.trigger).toBe("attackDamage");
  table.take(B, "attackDamageReduction");
  table.damage([5]);
  expect([table.asks(), table.hp(B)]).toEqual(["nothing", 26]);
  expect(table.creature(B).reactionAvailable).toBe(false);
  table.endTurn(B);
});

// A recorded experiment limit, deliberately not a claim that Dodge works in Core.
// Remove this observation if the general call boundary later admits the window.
test("selected weapon currently refuses that independent damage Reaction", () => {
  selected();
  const table = readiedAgainstDodge();
  expect(() => table.roll(14, 9)).toThrow(
    "The selected Core call did not open its native response window.",
  );
  expect(table.hp(B)).toBe(30);
});
