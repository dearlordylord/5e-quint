import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { battleProcedureExecutionRefForTest } from "../battle-runtime.test-support.ts";
import {
  type AttackDamageDieFloorChoiceFill,
  attackDamageDieFloorChoiceDiceIssue,
} from "./attack-damage-die-floor-choice.ts";

const groups = [
  { results: [DieRollResult(1), DieRollResult(2)] },
  { results: [DieRollResult(4)] },
];

function choice(
  dice: AttackDamageDieFloorChoiceFill["dice"],
): AttackDamageDieFloorChoiceFill {
  return {
    procedureRef: battleProcedureExecutionRefForTest("die-floor-choice"),
    dice,
  };
}

describe("attack damage die floor chosen die by die", () => {
  test("accepts any mix of floored and kept low dice", () => {
    expect(
      attackDamageDieFloorChoiceDiceIssue(
        choice([["apply", "decline"], ["decline"]]),
        groups,
      ),
    ).toBeNull();
  });

  test("refuses a choice whose dice do not match the rolled dice", () => {
    const mismatched: readonly AttackDamageDieFloorChoiceFill["dice"][] = [
      [["apply", "decline"]],
      [["apply"], ["decline"]],
    ];
    for (const dice of mismatched) {
      expect(attackDamageDieFloorChoiceDiceIssue(choice(dice), groups)).toBe(
        "Attack damage die floor choice must select for each rolled damage die.",
      );
    }
  });

  test("refuses the floor on a die showing 3 or more", () => {
    expect(
      attackDamageDieFloorChoiceDiceIssue(
        choice([["decline", "decline"], ["apply"]]),
        groups,
      ),
    ).toBe(
      "Attack damage die floor applies only to a damage die showing 1 or 2.",
    );
  });
});
