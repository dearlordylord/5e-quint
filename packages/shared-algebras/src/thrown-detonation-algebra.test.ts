// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-thrown-detonation
import { DifficultyClass, movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";

import {
  thrownDetonationDamageDice,
  type ThrownDetonation,
} from "./thrown-detonation-algebra.ts";

const beads: ThrownDetonation = {
  throwRangeFeet: movementFeet(60),
  radiusFeet: movementFeet(20),
  save: { ability: "dex", dc: DifficultyClass.make(15) },
  damage: {
    damageType: "fire",
    dieSize: 6,
    dice: 8,
    dicePerFurtherCharge: 1,
    maximumDice: 12,
  },
};

// SRD 5.2.1 magic-items.md "Necklace of Fireballs": "increase the damage of the
// Fireball by 1d6 for each bead after the first (maximum 12d6)."
test("each charge after the first adds its dice, up to the maximum", () => {
  expect(
    [1, 2, 4, 5, 6, 9].map((charges) =>
      thrownDetonationDamageDice(beads, charges),
    ),
  ).toEqual([8, 9, 11, 12, 12, 12].map((dice) => ({ dice, dieSize: 6 })));
});
