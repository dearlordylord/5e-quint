import { describe, expect, test } from "vitest";
import { Option, Result } from "effect";

import {
  abilityScoreAssignment,
  abilityScoreMethodIssues,
  abilityScoreToMod,
  abilityScoreValues,
  isPointBuyAssignment,
  isStandardArrayAssignment,
  isRandomGenerationAssignment,
  isValidAbilityScoreAssignment,
  pointBuyCost,
  totalPointBuyCost,
} from "./ability-score-algebra.ts";

describe("ability score assignment algebra", () => {
  test("parses raw scores into durable AbilityScore values", () => {
    const result = abilityScoreAssignment({
      str: 15,
      dex: 14,
      con: 13,
      int: 8,
      wis: 10,
      cha: 12,
    });

    expect(Result.isSuccess(result)).toBe(true);
    if (Result.isFailure(result)) return;
    expect(isValidAbilityScoreAssignment("standardArray", result.success)).toBe(
      true,
    );
  });

  test("returns typed issues for missing or out-of-range scores", () => {
    expect(abilityScoreAssignment(null)).toEqual(
      Result.fail([{ tag: "abilityScoreAssignmentNotObject" }]),
    );
    expect(abilityScoreAssignment({ str: 15 })).toEqual(
      Result.fail([
        { tag: "missingNumericAbilityScore", ability: "dex" },
        { tag: "missingNumericAbilityScore", ability: "con" },
        { tag: "missingNumericAbilityScore", ability: "int" },
        { tag: "missingNumericAbilityScore", ability: "wis" },
        { tag: "missingNumericAbilityScore", ability: "cha" },
      ]),
    );
    expect(
      abilityScoreAssignment({
        str: 31,
        dex: 14,
        con: 13,
        int: 8,
        wis: 10,
        cha: 12,
      }),
    ).toEqual(
      Result.fail([{ tag: "invalidAbilityScore", ability: "str", value: 31 }]),
    );
    expect(
      abilityScoreAssignment({
        str: 1.5,
        dex: 14,
        con: 13,
        int: 8,
        wis: 10,
        cha: 12,
      }),
    ).toEqual(
      Result.fail([{ tag: "invalidAbilityScore", ability: "str", value: 1.5 }]),
    );
  });

  test("computes modifiers, point-buy costs, and assignment policies", () => {
    expect(abilityScoreToMod(8)).toBe(-1);
    expect(
      Array.from({ length: 8 }, (_, index) =>
        Option.getOrNull(pointBuyCost(index + 8)),
      ),
    ).toEqual([0, 1, 2, 3, 4, 5, 7, 9]);
    expect(Option.isNone(pointBuyCost(16))).toBe(true);

    const standardArray = {
      str: 15,
      dex: 14,
      con: 13,
      int: 12,
      wis: 10,
      cha: 8,
    };
    expect(abilityScoreValues(standardArray)).toEqual([15, 14, 13, 12, 10, 8]);
    expect(isStandardArrayAssignment(standardArray)).toBe(true);
    expect(isPointBuyAssignment(standardArray)).toBe(true);
    expect(isValidAbilityScoreAssignment("pointBuy", standardArray)).toBe(true);
    expect(Option.getOrNull(totalPointBuyCost(standardArray))).toBe(27);

    const invalid = { ...standardArray, str: 16 };
    expect(isStandardArrayAssignment(invalid)).toBe(false);
    expect(isPointBuyAssignment(invalid)).toBe(false);
    expect(Option.isNone(totalPointBuyCost(invalid))).toBe(true);
  });

  test("admits Random Generation scores from 3 to 18 in any combination", () => {
    const rolled = { str: 18, dex: 3, con: 16, int: 9, wis: 12, cha: 12 };
    expect(isRandomGenerationAssignment(rolled)).toBe(true);
    expect(isValidAbilityScoreAssignment("randomGeneration", rolled)).toBe(
      true,
    );
    expect(isValidAbilityScoreAssignment("standardArray", rolled)).toBe(false);
    expect(isValidAbilityScoreAssignment("pointBuy", rolled)).toBe(false);
    expect(isRandomGenerationAssignment({ ...rolled, dex: 2 })).toBe(false);
    expect(isRandomGenerationAssignment({ ...rolled, str: 19 })).toBe(false);
    expect(isRandomGenerationAssignment({ ...rolled, wis: 12.5 })).toBe(false);
  });

  test("explains the exact point-buy cost and each named score bound", () => {
    const scores = { str: 15, dex: 15, con: 15, int: 15, wis: 15, cha: 15 };
    expect(abilityScoreMethodIssues("pointBuy", scores)).toEqual([
      { tag: "pointBuyBudgetExceeded", total: 54, budget: 27 },
    ]);
    expect(
      abilityScoreMethodIssues("pointBuy", { ...scores, str: 7, cha: 16 }),
    ).toEqual([
      {
        tag: "scoreOutsideMethodRange",
        ability: "str",
        value: 7,
        min: 8,
        max: 15,
      },
      {
        tag: "scoreOutsideMethodRange",
        ability: "cha",
        value: 16,
        min: 8,
        max: 15,
      },
    ]);
    expect(isPointBuyAssignment(scores)).toBe(false);
    expect(
      isPointBuyAssignment({ str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }),
    ).toBe(true);
  });

  test("accounts for missing and repeated standard-array values with multiplicity", () => {
    expect(
      abilityScoreMethodIssues("standardArray", {
        str: 15,
        dex: 15,
        con: 15,
        int: 12,
        wis: 10,
        cha: 8,
      }),
    ).toEqual([
      { tag: "standardArrayMismatch", missing: [14, 13], extra: [15, 15] },
    ]);
    expect(
      abilityScoreMethodIssues("standardArray", {
        str: 8,
        dex: 10,
        con: 12,
        int: 13,
        wis: 14,
        cha: 15,
      }),
    ).toEqual([]);
  });

  test("keeps fractional, nonfinite and out-of-range assignments invalid", () => {
    const valid = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
    for (const value of [7, 16, 8.5, NaN, Infinity]) {
      expect(isPointBuyAssignment({ ...valid, str: value })).toBe(false);
    }
    for (const value of [2, 19, 3.5, NaN, Infinity]) {
      expect(isRandomGenerationAssignment({ ...valid, str: value })).toBe(
        false,
      );
    }
  });
});
