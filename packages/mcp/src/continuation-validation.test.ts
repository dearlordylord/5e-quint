import { Option } from "effect";
import { describe, expect, it } from "vitest";
import type { ContinuationTypeDescriptor } from "./continuation-type-descriptor.ts";
import { mismatchPath } from "./continuation-validation.ts";

type Kind = ContinuationTypeDescriptor["kind"];
type Shape = readonly [
  ContinuationTypeDescriptor,
  ...(readonly ContinuationTypeDescriptor[]),
];
type Case = {
  /** The descriptors, the first of which is the value's. */
  readonly shape: Shape;
  readonly fits: readonly unknown[];
  /** The values that don't fit, each with the place that is wrong. */
  readonly differs: readonly (readonly [value: unknown, path: string])[];
};

const TEXT = { kind: "string" } as const;
const COUNT = { kind: "number" } as const;
const isEven = (value: unknown) => typeof value === "number" && value % 2 === 0;
const HERE = "continuation";

/** An object told from others by its literal kind. */
const tagged = (tag: number, field: number): ContinuationTypeDescriptor => ({
  kind: "object",
  fields: {
    kind: { type: tag, optional: false },
    value: { type: field, optional: false },
  },
});

const CASES: Readonly<Record<Kind, Case>> = {
  literal: {
    shape: [{ kind: "literal", value: "wolf" }],
    fits: ["wolf"],
    differs: [
      ["ape", HERE],
      [undefined, HERE],
    ],
  },
  undefined: {
    shape: [{ kind: "undefined" }],
    fits: [undefined],
    differs: [
      [null, HERE],
      [0, HERE],
    ],
  },
  never: {
    shape: [{ kind: "never" }],
    fits: [],
    differs: [
      [undefined, HERE],
      ["wolf", HERE],
    ],
  },
  string: { shape: [TEXT], fits: ["", "wolf"], differs: [[1, HERE]] },
  number: {
    shape: [COUNT],
    fits: [0, -1.5],
    differs: [
      ["1", HERE],
      [Number.NaN, HERE],
      [Number.POSITIVE_INFINITY, HERE],
      [1n, HERE],
    ],
  },
  bigint: { shape: [{ kind: "bigint" }], fits: [1n], differs: [[1, HERE]] },
  none: {
    shape: [{ kind: "none" }],
    fits: [Option.none()],
    differs: [
      [Option.some(1), HERE],
      [undefined, HERE],
    ],
  },
  some: {
    shape: [{ kind: "some", value: 1 }, COUNT],
    fits: [Option.some(1)],
    differs: [
      [Option.none(), HERE],
      [1, HERE],
      [Option.some("1"), `${HERE}.some`],
    ],
  },
  schema: {
    shape: [{ kind: "schema", refinement: 0 }],
    fits: [2],
    differs: [
      [3, HERE],
      ["2", HERE],
    ],
  },
  refined: {
    shape: [{ kind: "refined", type: COUNT, refinement: 0 }],
    fits: [2],
    differs: [
      [3, HERE],
      ["2", HERE],
    ],
  },
  union: {
    shape: [
      { kind: "union", types: [1, 2, 3] },
      tagged(4, 6),
      tagged(5, 7),
      { kind: "undefined" },
      { kind: "literal", value: "name" },
      { kind: "literal", value: "count" },
      TEXT,
      COUNT,
    ],
    fits: [
      { kind: "name", value: "a" },
      { kind: "count", value: 1 },
      undefined,
    ],
    differs: [
      [{ kind: "name", value: 1 }, `${HERE}.value`],
      [{ kind: "count", value: "a" }, `${HERE}.value`],
      [{ kind: "other", value: 1 }, HERE],
      [1, HERE],
    ],
  },
  array: {
    shape: [{ kind: "array", value: 1 }, COUNT],
    fits: [[], [1, 2]],
    differs: [
      [[1, "2"], `${HERE}.item`],
      [new Set([1]), HERE],
    ],
  },
  set: {
    shape: [{ kind: "set", value: 1 }, COUNT],
    fits: [new Set(), new Set([1])],
    differs: [
      [new Set(["1"]), `${HERE}.item`],
      [[1], HERE],
    ],
  },
  map: {
    shape: [{ kind: "map", key: 1, value: 2 }, TEXT, COUNT],
    fits: [new Map(), new Map([["a", 1]])],
    differs: [
      [new Map([[1, 1]]), `${HERE}.mapKey`],
      [new Map([["a", "1"]]), `${HERE}.item`],
      [{ a: 1 }, HERE],
    ],
  },
  // One text, then any count of numbers, then one text. The flags are those of
  // TypeScript's tuples: 1 is required and 4 is the rest.
  tuple: {
    shape: [
      { kind: "tuple", elements: [1, 2, 1], flags: [1, 4, 1] },
      TEXT,
      COUNT,
    ],
    fits: [
      ["a", "b"],
      ["a", 1, 2, "b"],
    ],
    differs: [
      [["a"], HERE],
      [["a", 1, 2], `${HERE}.2`],
      [["a", "1", "b"], `${HERE}.1`],
      ["ab", HERE],
    ],
  },
  object: {
    shape: [
      {
        kind: "object",
        fields: {
          name: { type: 1, optional: false },
          count: { type: 2, optional: true },
        },
      },
      TEXT,
      COUNT,
    ],
    fits: [{ name: "a" }, { name: "a", count: 1 }],
    differs: [
      [{ count: 1 }, `${HERE}.name`],
      [{ name: "a", count: "1" }, `${HERE}.count`],
      [{ name: "a", count: undefined }, `${HERE}.count`],
      [{ name: "a", other: 1 }, `${HERE}.other`],
      [["a"], HERE],
      [null, HERE],
    ],
  },
  template: {
    shape: [
      { kind: "template", texts: ["act.", ":", ""], types: [1, 2] },
      TEXT,
      COUNT,
    ],
    fits: ["act.a:1", "act.:-2.5"],
    differs: [
      ["act.a:b", HERE],
      ["actXa:1", HERE],
      [1, HERE],
    ],
  },
};

describe("the shape of a saved game", () => {
  describe.each(Object.entries(CASES))("%s", (_kind, { shape, ...values }) => {
    const mismatch = (value: unknown) =>
      mismatchPath(
        { descriptors: shape, refinements: [isEven], root: 0 },
        value,
      );

    it("takes what fits", () => {
      expect(values.fits.map(mismatch)).toEqual(
        values.fits.map(() => undefined),
      );
    });

    it("says where a value differs", () => {
      expect(values.differs.map(([value]) => mismatch(value))).toEqual(
        values.differs.map(([, path]) => path),
      );
    });
  });
});
