import { Schema } from "effect";
import * as Result from "effect/Result";
import { describe, expect, test } from "vitest";

import animalMessenger from "../../content/animal_messenger.json";
import bestowCurse from "../../content/bestow_curse.json";
import magicCircle from "../../content/magic_circle.json";
import planarBinding from "../../content/planar_binding.json";
import { decodeUnitRecordSync } from "./schema.ts";
import { TimeSpanDurationValueSchema } from "./schema-base.ts";
import {
  CastingTimeSchema,
  DurationSchema,
  ReanimationReassertWindowSchema,
} from "./schema-spell.ts";

describe("Surface time-span duration schemas", () => {
  test("rejects fractional duration values at the content boundary", () => {
    const decoded = Schema.decodeUnknownResult(
      Schema.toType(TimeSpanDurationValueSchema),
    )({
      unit: "minute",
      amount: 1.5,
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });

  test("accepts round as an authored time-span unit", () => {
    const decoded = Schema.decodeUnknownResult(
      Schema.toType(TimeSpanDurationValueSchema),
    )({
      unit: "round",
      amount: 1,
    });

    expect(Result.isSuccess(decoded)).toBe(true);
  });

  test("rejects seconds as authored game-language duration units", () => {
    const decoded = Schema.decodeUnknownResult(
      Schema.toType(TimeSpanDurationValueSchema),
    )({
      unit: "second",
      amount: 6,
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });

  test("rejects fractional extended casting times", () => {
    const decoded = Schema.decodeUnknownResult(
      Schema.toType(CastingTimeSchema),
    )({
      kind: "minutes",
      amount: 1.5,
      ritual: false,
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });

  test("rejects fractional reanimation reassertion windows", () => {
    const decoded = Schema.decodeUnknownResult(
      Schema.toType(ReanimationReassertWindowSchema),
    )({
      hours: 24.5,
      maxReassertPerCast: 1,
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });
});

describe("Surface slot-tier duration branches", () => {
  const decodeDuration = Schema.decodeUnknownResult(DurationSchema);
  const encodeDuration = Schema.encodeSync(DurationSchema);
  const durationAtSlot = (atSlot: number) => ({
    kind: "slot_tiered",
    base: { kind: "timed", value: { unit: "hour", amount: 1 } },
    tiers: [{ atSlot, duration: { kind: "permanent" } }],
  });

  test.each([1, 9])("roundtrips level %i thresholds", (atSlot) => {
    const input = durationAtSlot(atSlot);
    const result = decodeDuration(input);
    expect(Result.isSuccess(result)).toBe(true);
    if (Result.isSuccess(result))
      expect(encodeDuration(result.success)).toEqual(input);
  });

  test.each([-1, 0, 1.5, 10])("rejects level %s thresholds", (atSlot) => {
    expect(Result.isFailure(decodeDuration(durationAtSlot(atSlot)))).toBe(true);
  });

  test.each([bestowCurse, planarBinding])(
    "retains $name authored branches",
    (input) => {
      expect(decodeUnitRecordSync(input)).toMatchObject({
        kind: "spell",
        mechanics: { duration: input.mechanics.duration },
      });
    },
  );
});

describe("Surface duration amount upcast tiers", () => {
  const decodeTimeSpan = Schema.decodeUnknownResult(
    TimeSpanDurationValueSchema,
  );
  const encodeTimeSpan = Schema.encodeSync(TimeSpanDurationValueSchema);
  const timeSpanAtSlot = (atSlot: number) => ({
    unit: "hour",
    amount: 24,
    upcastTiers: [{ atSlot, amount: 48 }],
  });

  test.each([1, 9])("roundtrips level %i thresholds", (atSlot) => {
    const input = timeSpanAtSlot(atSlot);
    const result = decodeTimeSpan(input);
    expect(Result.isSuccess(result)).toBe(true);
    if (Result.isSuccess(result))
      expect(encodeTimeSpan(result.success)).toEqual(input);
  });

  test.each([-1, 0, 1.5, 10])("rejects level %s thresholds", (atSlot) => {
    expect(Result.isFailure(decodeTimeSpan(timeSpanAtSlot(atSlot)))).toBe(true);
  });

  test.each([animalMessenger, magicCircle])(
    "retains $name authored tier amounts and thresholds",
    (input) => {
      expect(decodeUnitRecordSync(input)).toMatchObject({
        kind: "spell",
        mechanics: { duration: input.mechanics.duration },
      });
    },
  );
});
