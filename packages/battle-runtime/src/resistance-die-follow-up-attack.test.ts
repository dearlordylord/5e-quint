// spells.md:4632, Resistance: "When the creature takes damage of the chosen type
// before the spell ends, the creature reduces the total damage taken by 1d4. A
// creature can benefit from this spell only once per turn." Cleave's and Horde
// Breaker's hits are such damage to the second creature (equipment.md:98,
// classes.md:6823).
import { describe, expect, test } from "vitest";
import {
  FIRST,
  MISS,
  RESISTANCE_DIE,
  SECOND,
  THIRD,
  WEAPON_DIE,
  followUpBattle,
  followUpTable,
} from "./follow-up-attack-table.test-support.ts";

const STRENGTH = 3;
const dieOf = (id: string) => `Resistance die of ${id}`;
const isDie = (name: string) => name.startsWith("Resistance die of ");

describe("the Resistance die on Cleave's and Horde Breaker's hits", () => {
  test.each([
    { use: "Cleave", damage: WEAPON_DIE },
    { use: "Horde Breaker", damage: WEAPON_DIE + STRENGTH },
  ] as const)(
    "$use's hit uses up the second creature's Resistance for the turn",
    ({ use, damage }) => {
      const table = followUpTable(
        followUpBattle({ uses: [use], wards: [SECOND] }),
      );
      table.playTo();
      expect(table.lost(SECOND)).toBe(damage - RESISTANCE_DIE);
      expect(table.wardIsUsed(SECOND)).toBe(true);
    },
  );

  test("Horde Breaker's and Cleave's hits each take the die of their own creature", () => {
    const table = followUpTable(
      followUpBattle({
        uses: ["Cleave", "Horde Breaker"],
        wards: [FIRST, SECOND, THIRD],
      }),
    );
    expect(table.playTo().asked.filter(isDie)).toEqual(
      [FIRST, SECOND, THIRD].map(dieOf),
    );
    expect(table.lost(SECOND)).toBe(WEAPON_DIE - RESISTANCE_DIE);
    expect(table.lost(THIRD)).toBe(WEAPON_DIE + STRENGTH - RESISTANCE_DIE);
  });

  test("Horde Breaker with every answer in one message leaves Cleave's die to Cleave's creature", () => {
    const session = followUpBattle({
      uses: ["Cleave", "Horde Breaker"],
      wards: [SECOND, THIRD],
    });
    // The first attack misses, so Horde Breaker's hit is the one Cleave follows.
    const calm = followUpTable(session, { rolls: [MISS] });
    const { asked, answers } = calm.playTo();
    expect(asked.filter(isDie)).toEqual([SECOND, THIRD].map(dieOf));

    const atOnce = followUpTable(session, { rolls: [MISS] });
    expect(atOnce.send(...answers)).toEqual({ tag: "settled" });
    expect(atOnce.lost(SECOND)).toBe(WEAPON_DIE + STRENGTH - RESISTANCE_DIE);
    expect(atOnce.lost(THIRD)).toBe(WEAPON_DIE - RESISTANCE_DIE);
  });

  test.each(["Cleave", "Horde Breaker"] as const)(
    "%s asks nothing about 0 Hit Points when the die keeps the creature above them",
    (use) => {
      const damage = use === "Cleave" ? WEAPON_DIE : WEAPON_DIE + STRENGTH;
      const table = followUpTable(
        followUpBattle({
          uses: [use],
          wards: [SECOND],
          secondHitPoints: damage - RESISTANCE_DIE + 1,
        }),
      );
      expect(table.playTo().asked.at(-1)).toBe(dieOf(SECOND));
      expect(table.lost(SECOND)).toBe(damage - RESISTANCE_DIE);
    },
  );

  test.each(["Cleave", "Horde Breaker"] as const)(
    "%s's hit with a flat weapon, which rolls no damage, is lowered too",
    (use) => {
      const flat = followUpBattle({ uses: [use], flatDamage: 5 });
      const warded = followUpBattle({
        uses: [use],
        flatDamage: 5,
        wards: [SECOND],
      });
      const [bare, lowered] = [flat, warded].map((session) => {
        const table = followUpTable(session);
        table.playTo();
        return table.lost(SECOND);
      });
      expect(bare).toBeGreaterThan(RESISTANCE_DIE);
      expect(lowered).toBe(Number(bare) - RESISTANCE_DIE);
    },
  );
});
