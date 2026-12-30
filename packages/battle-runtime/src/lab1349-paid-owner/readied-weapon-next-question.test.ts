import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { afterEach, expect, test, vi } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  attackTargetFill,
  testLibraryWeaponAttack,
  triggeredUseDecisionFill,
} from "../battle-runtime.test-support.ts";
import {
  A,
  B,
  battleOf,
  damageFacts,
  huntTable,
  person,
  slotsSpent,
  spells,
} from "../hunt-reactions-table.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";

afterEach(() => vi.restoreAllMocks());

function rebukeAfterReadiedClub(saved: boolean) {
  const initial = battleOf(
    false,
    person(A, 40, 30, {
      attack: testLibraryWeaponAttack("weapon_club"),
      characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
      weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
    }),
    person(B, 30, 30, spells(["hellish_rebuke"])),
  );
  const table = huntTable(initial.session(), saved, false);
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", { targetId: B, askTargetFacts: true });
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
  table.damage([2]);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  expect(table.hp(B)).toBe(25);
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  expect(table.asks()).toBe("rolledDice");
  return table;
}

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
  "selected call returns only after the remaining native work (saved=%s)",
  (saved) => {
    selected();
    const table = rebukeAfterReadiedClub(saved);
    table.damage([5, 6]);
    expect([
      table.asks(),
      table.hp(A),
      table.hp(B),
      slotsSpent(table, B),
    ]).toEqual(["triggeredUseDecision", 19, 25, 1]);
    const slow = table.hole("triggeredUseDecision");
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
    table.endTurn(B);
  },
);
