import { Brand, Result, Schema } from "effect";
export declare const TIME_SPAN_SECONDS_PER_ROUND = 6;
export declare const TIME_SPAN_SECONDS_PER_MINUTE = 60;
export declare const ELAPSED_TIME_TICKS_PER_MINUTE: number;
export declare const ELAPSED_TIME_TICKS_PER_HOUR: number;
export declare const ELAPSED_TIME_HOURS_PER_DAY = 24;
export declare const ELAPSED_TIME_TICKS_PER_DAY: number;
export declare const TIME_SPAN_UNITS: readonly [
  "round",
  "minute",
  "hour",
  "day",
];
export type TimeSpanUnit = (typeof TIME_SPAN_UNITS)[number];
export type ElapsedTimeTicks = number & Brand.Brand<"ElapsedTimeTicks">;
export declare const ElapsedTimeTicksSchema: Schema.brand<
  Schema.Number,
  "ElapsedTimeTicks"
>;
export type PositiveElapsedTimeTicks = ElapsedTimeTicks &
  Brand.Brand<"PositiveElapsedTimeTicks">;
export declare const PositiveElapsedTimeTicksSchema: Schema.brand<
  Schema.brand<Schema.Number, "ElapsedTimeTicks">,
  "PositiveElapsedTimeTicks"
>;
export type PositiveInt = number & Brand.Brand<"PositiveInt">;
export type BoundaryCrossingsRemaining = number &
  Brand.Brand<"BoundaryCrossingsRemaining">;
export type TimeSpanDuration = {
  readonly kind: "timeSpan";
  readonly unit: TimeSpanUnit;
  readonly amount: PositiveInt;
};
export type ElapsedTimeParseError =
  | {
      readonly kind: "unsupportedUnit";
      readonly unit: string;
    }
  | {
      readonly kind: "fractionalAmount";
      readonly amount: number;
    }
  | {
      readonly kind: "negativeAmount";
      readonly amount: number;
    }
  | {
      readonly kind: "nonPositiveAmount";
      readonly amount: number;
    };
export type SurfaceTimeSpanDurationValue = {
  readonly unit: string;
  readonly amount: number;
};
export declare function isTimeSpanUnit(unit: string): unit is TimeSpanUnit;
export declare function parseElapsedTimeTicks(
  value: number,
): Result.Result<ElapsedTimeTicks, ElapsedTimeParseError>;
export declare function elapsedTimeTicks(value: number): ElapsedTimeTicks;
export declare function parsePositiveElapsedTimeTicks(
  value: number,
): Result.Result<PositiveElapsedTimeTicks, ElapsedTimeParseError>;
export declare function boundaryCrossingsRemaining(
  value: number,
): BoundaryCrossingsRemaining;
export declare function parseBoundaryCrossingsRemaining(
  value: number,
): Result.Result<BoundaryCrossingsRemaining, ElapsedTimeParseError>;
export declare function parsePositiveInt(
  value: number,
): Result.Result<PositiveInt, ElapsedTimeParseError>;
export declare function decrementBoundaryCrossingsRemaining(
  value: BoundaryCrossingsRemaining,
): BoundaryCrossingsRemaining | null;
export declare function elapsedTimeTicksFromUnit(
  unit: TimeSpanUnit,
  amount: number,
): Result.Result<ElapsedTimeTicks, ElapsedTimeParseError>;
export declare function elapsedTimeTicksFromTimeSpanDuration(
  duration: SurfaceTimeSpanDurationValue,
): Result.Result<ElapsedTimeTicks, ElapsedTimeParseError>;
export declare function timeSpanDuration(
  value: SurfaceTimeSpanDurationValue,
): Result.Result<TimeSpanDuration, ElapsedTimeParseError>;
export declare function elapsedTimeTicksFromMinutes(
  minutes: number,
): Result.Result<ElapsedTimeTicks, ElapsedTimeParseError>;
export declare function elapsedTimeTicksFromHours(
  hours: number,
): Result.Result<ElapsedTimeTicks, ElapsedTimeParseError>;
export declare function formatTimeSpanDuration(
  duration: TimeSpanDuration,
): string;
export declare function formatElapsedTimeTicks(ticks: ElapsedTimeTicks): string;
export declare function describeElapsedTimeParseError(
  error: ElapsedTimeParseError,
): string;
