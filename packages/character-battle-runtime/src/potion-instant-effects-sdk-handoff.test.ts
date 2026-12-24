// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_HEALING BATTLE.ITEM.OWNED_CONSUMABLE_RESTORATION BATTLE.ITEM.OWNED_CONSUMABLE_POISON
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-healing magic-item.owned-consumable-restoration magic-item.owned-consumable-poison
import type { BattleHole } from "@dnd/battle-runtime";
import { characterSheetCurrentHp } from "@dnd/character-sheet-runtime";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { describe, expect, test } from "vitest";
import { combatantConditions } from "../../battle-runtime/src/battle-reducer/combatant-conditions.ts";
import {
  damageRollFillWithGroups,
  savingThrowOutcomeFill,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  anHourLater,
  holderId,
  potionBattle,
  settledHolderSheet,
  usePotion,
} from "./potion-sdk.test-support.ts";
import {
  requireCharacterCombatant,
  requireHoleFromList,
} from "./sdk-integration.test-support.ts";

const roll = (faces: readonly number[]) => (holes: readonly BattleHole[]) =>
  damageRollFillWithGroups(requireHoleFromList(holes, "rolledDice"), [faces]);

describe("potions that work at once", () => {
  test.each([
    ["greater", 4, 4],
    ["superior", 8, 8],
    ["supreme", 10, 20],
  ] as const)(
    "a Potion of Healing (%s) heals the sheet and is used up",
    (tier, dice, flat) => {
      const wounded = potionBattle(
        `magic_item_potion_of_healing_${tier}`,
        undefined,
        { currentHp: 1 },
      );
      const settled = settledHolderSheet(
        wounded,
        usePotion(wounded.session, "drink", [roll(Array(dice).fill(1))]),
      );
      expect(Number(characterSheetCurrentHp(settled))).toBe(1 + dice + flat);
      expect(settled.build.equipment.owned).toEqual([]);
    },
  );

  test("an Elixir of Health cures the sheet's conditions, but not its Exhaustion", () => {
    const sick = potionBattle("magic_item_elixir_of_health", undefined, {
      conditions: ["blinded", "charmed", "deafened", "poisoned"],
      exhaustionLevel: 2,
    });
    const settled = settledHolderSheet(sick, usePotion(sick.session, "drink"));
    expect(settled.conditions).toEqual(["charmed"]);
    expect(settled.exhaustionLevel).toBe(2);
    expect(settled.build.equipment.owned).toEqual([]);
  });

  test("a Potion of Vitality removes the sheet's Exhaustion and Poisoned", () => {
    const tired = potionBattle("magic_item_potion_of_vitality", undefined, {
      conditions: ["blinded", "poisoned"],
      exhaustionLevel: 3,
    });
    const untouched = settledHolderSheet(tired, tired.session);
    expect(untouched.exhaustionLevel).toBe(3);
    const settled = settledHolderSheet(
      tired,
      usePotion(tired.session, "drink"),
    );
    expect(settled.conditions).toEqual(["blinded"]);
    expect(settled.exhaustionLevel).toBe(0);
    expect(settled.build.equipment.owned).toEqual([]);
  });

  test("a Potion of Poison harms the sheet, and its condition ends in an hour", () => {
    const battle = potionBattle("magic_item_potion_of_poison");
    const poisoned = usePotion(battle.session, "drink", [
      roll([1, 2, 3, 4]),
      (holes) =>
        savingThrowOutcomeFill(
          requireHoleFromList(holes, "savingThrowOutcome"),
          [{ targetId: holderId, succeeded: false, withoutRoll: true }],
        ),
    ]);
    const { state } = poisoned;
    expect(
      hasCondition(
        combatantConditions(state, requireCharacterCombatant(state, holderId)),
        "poisoned",
      ),
    ).toBe(true);
    const settled = settledHolderSheet(battle, anHourLater(poisoned));
    expect(settled.conditions).toEqual([]);
    expect(
      characterSheetCurrentHp(battle.sheet) - characterSheetCurrentHp(settled),
    ).toBe(10);
    expect(settled.build.equipment.owned).toEqual([]);
  });
});
