import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { RangeSchema } from "./schema-spell.ts";
import {
  isFixedDistancePointRange,
  isThresholdTierPointRange,
  type Range,
} from "./types.ts";

describe("Surface range narrowing", () => {
  test("distinguishes fixed-distance and threshold-tier point ranges", () => {
    const fixed = Schema.decodeUnknownSync(RangeSchema)({
      kind: "point",
      feet: 60,
    });
    const tiered = Schema.decodeUnknownSync(RangeSchema)({
      kind: "point",
      feet: {
        kind: "threshold_tiers",
        axis: "character",
        base: 15,
        tiers: [{ atLevel: 5, value: 30 }],
      },
    });

    expect(isFixedDistancePointRange(fixed)).toBe(true);
    expect(isThresholdTierPointRange(fixed)).toBe(false);
    expect(isFixedDistancePointRange(tiered)).toBe(false);
    expect(isThresholdTierPointRange(tiered)).toBe(true);
  });

  test.each([-1, 2.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects an invalid distance of %s in fixed and scaled ranges",
    (feet) => {
      const decode = Schema.decodeUnknownSync(RangeSchema);
      expect(() => decode({ kind: "point", feet })).toThrow();
      expect(() =>
        decode({
          kind: "point",
          feet: {
            kind: "threshold_tiers",
            axis: "character",
            base: 15,
            tiers: [{ atLevel: 5, value: feet }],
          },
        }),
      ).toThrow();
    },
  );

  test.each([
    ["character", 0],
    ["class", 3.5],
    ["slot", 10],
    ["proficiency_bonus", 7],
  ])("rejects an invalid %s threshold of %s", (axis, atLevel) => {
    expect(() =>
      Schema.decodeUnknownSync(RangeSchema)({
        kind: "point",
        feet: {
          kind: "threshold_tiers",
          axis,
          base: 15,
          tiers: [{ atLevel, value: 30 }],
        },
      }),
    ).toThrow();
  });

  test("does not classify non-point ranges as point ranges", () => {
    const touch = { kind: "touch" } as const satisfies Range;

    expect(isFixedDistancePointRange(touch)).toBe(false);
    expect(isThresholdTierPointRange(touch)).toBe(false);
  });
});
