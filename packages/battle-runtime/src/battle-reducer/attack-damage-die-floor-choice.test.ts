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
const components = [{ operation: "add" as const }, {}];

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
        components,
      ),
    ).toBeNull();
  });

  test("refuses a choice whose dice do not match the rolled dice", () => {
    const mismatched: readonly AttackDamageDieFloorChoiceFill["dice"][] = [
      [["apply", "decline"]],
      [["apply"], ["decline"]],
    ];
    for (const dice of mismatched) {
      expect(
        attackDamageDieFloorChoiceDiceIssue(choice(dice), groups, components),
      ).toBe(
        "Attack damage die floor choice must select for each rolled damage die.",
      );
    }
  });

  test("refuses the floor on a die showing 3 or more", () => {
    expect(
      attackDamageDieFloorChoiceDiceIssue(
        choice([["decline", "decline"], ["apply"]]),
        groups,
        components,
      ),
    ).toBe(
      "Attack damage die floor applies only to a damage die showing 1 or 2.",
    );
  });

  test("refuses the floor on a die that takes damage away", () => {
    expect(
      attackDamageDieFloorChoiceDiceIssue(
        choice([["apply", "decline"], ["apply"]]),
        [
          { results: [DieRollResult(1), DieRollResult(2)] },
          { results: [DieRollResult(1)] },
        ],
        [{}, { operation: "subtract" }],
      ),
    ).toBe(
      "Attack damage die floor applies only to a die that adds to the damage.",
    );
  });
});
