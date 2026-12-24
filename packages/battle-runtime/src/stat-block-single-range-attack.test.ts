// RAW: .references/srd-5.2.1/playing-the-game.md, "Range": "If a ranged attack
// [...] has a single range, you can't attack a target beyond this range."
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  attackTargetFill,
  fighterId,
  goblinId,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./index.ts";
import {
  afterMultiattack,
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleWith,
  hpLost,
} from "./stat-block-attack-rider.test-support.ts";

describe("Stat Block attacks with a single range", () => {
  test.each([
    ["barbed_devil", "Hurl Flame", 150, 17],
    ["horned_devil", "Hurl Flame", 150, 26],
    ["iron_golem", "Fiery Bolt", 120, 36],
    ["stone_golem", "Force Bolt", 120, 22],
  ] as const)(
    "%s's %s reaches a target %i feet away, and none beyond",
    (attacker, attackName, rangeFeet, damage) => {
      const state = battleWith(attacker, { onlyItsActions: true });
      const hole = attackTargetHole(state, attackName);
      const targetedAt = (distanceFeet: number) =>
        resolveBattleSubject({
          state,
          subject: attackSubject(state, attackName),
          fills: [
            attackTargetFill(
              hole,
              goblinId,
              fighterId,
              undefined,
              [],
              movementFeet(distanceFeet),
            ),
          ],
        });

      expect(hole.attack).toMatchObject({
        targetConstraint: {
          kind: "rangedRange",
          normalFeet: rangeFeet,
          longFeet: rangeFeet,
        },
      });
      expect(targetedAt(rangeFeet).tag).toBe("needsHoles");
      expect(targetedAt(rangeFeet + 5)).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
      expect(
        hpLost(
          state,
          battleAfterAttack({
            state,
            attackName,
            distanceFeet: movementFeet(rangeFeet),
          }),
        ),
      ).toBe(damage);
    },
  );

  test.each([
    ["iron_golem", "Bladed Arm", 30, "Fiery Bolt", 36],
    ["stone_golem", "Slam", 24, "Force Bolt", 22],
  ] as const)(
    "%s's Multiattack makes two attacks, each %s or its bolt",
    (attacker, melee, meleeDamage, bolt, boltDamage) => {
      const state = afterMultiattack(
        battleWith(attacker, { onlyItsActions: true }),
      );
      const first = battleAfterAttack({ state, attackName: melee });
      const second = battleAfterAttack({
        state: first,
        attackName: bolt,
        distanceFeet: movementFeet(60),
      });
      const bolts = battleAfterAttack({
        state: battleAfterAttack({ state, attackName: bolt }),
        attackName: bolt,
      });

      expect(hpLost(state, second)).toBe(meleeDamage + boltDamage);
      expect(hpLost(state, bolts)).toBe(2 * boltDamage);
      expect(
        resolveBattleSubject({
          state: second,
          subject: attackSubject(second, bolt),
          fills: [],
        }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    },
  );

  test("the Violet Fungus's Multiattack makes two Rotting Touch attacks", () => {
    const state = afterMultiattack(battleWith("violet_fungus"));
    const touch = (before: BattleState) =>
      battleAfterAttack({ state: before, attackName: "Rotting Touch" });

    expect(hpLost(state, touch(touch(state)))).toBe(8);
  });
});
