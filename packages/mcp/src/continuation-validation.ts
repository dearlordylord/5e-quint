import { Match, Option, Result } from "effect";
import type { PlaySessionContinuation } from "./play-session-continuation.ts";
import {
  continuationDescriptor,
  continuationRefinements,
  continuationRoot,
} from "./play-session-continuation-descriptor.gen.ts";

import type { ContinuationTypeDescriptor } from "./continuation-type-descriptor.ts";

type SavedShape = {
  readonly descriptors: readonly ContinuationTypeDescriptor[];
  readonly refinements: readonly ((value: unknown) => boolean)[];
  /** The descriptor of the whole value. */
  readonly root: number;
};
type Matcher = (value: unknown) => boolean;

const SAVED_GAME: SavedShape = {
  descriptors: continuationDescriptor,
  refinements: continuationRefinements,
  root: continuationRoot,
};
const SAVED_GAME_METADATA = prepareShapeMetadata(SAVED_GAME.descriptors);

export function parseCanonicalContinuation(
  value: unknown,
): Result.Result<PlaySessionContinuation, string> {
  let mismatch: string | undefined;
  const matches = (saved: unknown): saved is PlaySessionContinuation => {
    mismatch = mismatchInShape(SAVED_GAME, saved, SAVED_GAME_METADATA);
    return mismatch === undefined;
  };
  return matches(value)
    ? Result.succeed(value)
    : Result.fail(`Saved canonical state is invalid at ${mismatch}.`);
}

/** Where a value differs from its shape, or nothing if it doesn't. */
export function mismatchPath(
  shape: SavedShape,
  saved: unknown,
): string | undefined {
  return mismatchInShape(shape, saved, prepareShapeMetadata(shape.descriptors));
}

function mismatchInShape(
  { descriptors, refinements, root }: SavedShape,
  saved: unknown,
  metadata: ReturnType<typeof prepareShapeMetadata>,
): string | undefined {
  let failurePath = "continuation";
  let depth = 0;
  // Nearly every game fits, so the paths are only worked out for one that doesn't.
  let explaining = false;
  const path: string[] = ["continuation"];
  const accepted = new WeakMap<object, Set<number>>();
  const matchers: Matcher[] = [];
  function hasAcceptedObject(index: number, value: unknown): boolean {
    return (
      typeof value === "object" &&
      value !== null &&
      accepted.get(value)?.has(index) === true
    );
  }
  function acceptObject(index: number, value: unknown): void {
    if (typeof value !== "object" || value === null) return;
    const indices = accepted.get(value) ?? new Set<number>();
    indices.add(index);
    accepted.set(value, indices);
  }
  function check(index: number, value: unknown): boolean {
    const descriptor: ContinuationTypeDescriptor | undefined =
      descriptors[index];
    if (descriptor === undefined) return false;
    if (hasAcceptedObject(index, value)) return true;
    const previousPath = failurePath;
    const previousDepth = depth;
    const matches = (matchers[index] ??= matcherOf(descriptor));
    const result = matches(value);
    if (result) {
      failurePath = previousPath;
      depth = previousDepth;
      acceptObject(index, value);
    }
    if (!result && explaining && path.length >= depth) {
      depth = path.length;
      failurePath = path.join(".");
    }
    return result;
  }
  function at(index: number, value: unknown, key: string): boolean {
    path.push(key);
    const result = check(index, value);
    path.pop();
    return result;
  }
  function missing(key: string): false {
    if (explaining && path.length + 1 >= depth) {
      depth = path.length + 1;
      failurePath = [...path, key].join(".");
    }
    return false;
  }
  /**
   * Every node of a saved game comes through a matcher, so each descriptor's is
   * made once, with all that doesn't depend on the value.
   */
  function matcherOf(descriptor: ContinuationTypeDescriptor): Matcher {
    return Match.value(descriptor).pipe(
      Match.withReturnType<Matcher>(),
      Match.discriminatorsExhaustive("kind")({
        literal: (literal) => (value) => value === literal.value,
        undefined: () => (value) => value === undefined,
        never: () => () => false,
        string: () => (value) => typeof value === "string",
        number: () => (value) =>
          typeof value === "number" && Number.isFinite(value),
        bigint: () => (value) => typeof value === "bigint",
        none: () => (value) => Option.isOption(value) && Option.isNone(value),
        some:
          ({ value: index }) =>
          (value) =>
            Option.isOption(value) &&
            Option.isSome(value) &&
            at(index, value.value, "some"),
        schema:
          ({ refinement }) =>
          (value) =>
            refinements[refinement]?.(value) === true,
        refined: ({ type, refinement }) => {
          const matchesType = matcherOf(type);
          return (value) =>
            matchesType(value) && refinements[refinement]?.(value) === true;
        },
        union: (descriptor) => {
          const members = metadata.unionMembers(descriptor);
          return (value) => {
            const record = isRecord(value) ? value : undefined;
            return members.some(
              ({ index, discriminators }) =>
                (record === undefined ||
                  discriminators.every(
                    ([key, literal]) => record[key] === literal,
                  )) &&
                check(index, value),
            );
          };
        },
        array:
          ({ value: index }) =>
          (value) =>
            Array.isArray(value) &&
            value.every((entry) => at(index, entry, "item")),
        set:
          ({ value: index }) =>
          (value) =>
            value instanceof Set &&
            [...value].every((entry) => at(index, entry, "item")),
        map:
          ({ key, value: index }) =>
          (value) =>
            value instanceof Map &&
            [...value].every(
              ([mapKey, entry]) =>
                at(key, mapKey, "mapKey") && at(index, entry, "item"),
            ),
        tuple: tupleMatcher,
        object: (descriptor) => {
          const { fields } = descriptor;
          const entries = metadata.objectEntries(descriptor);
          return (value) => {
            if (!isRecord(value)) return false;
            const extra = Object.keys(value).find(
              (key) => !Object.hasOwn(fields, key),
            );
            if (extra !== undefined) return missing(extra);
            return entries.every(([key, field]) =>
              Object.hasOwn(value, key)
                ? at(field.type, value[key], key)
                : field.optional || missing(key),
            );
          };
        },
        template: (descriptor) => {
          const whole = metadata.templatePattern(descriptor);
          return (value) => typeof value === "string" && whole.test(value);
        },
      }),
    );
  }
  function tupleMatcher(
    descriptor: Extract<ContinuationTypeDescriptor, { kind: "tuple" }>,
  ): Matcher {
    const { elements } = descriptor;
    const { required, rest, suffixLength } = metadata.tupleBounds(descriptor);
    return (value) => {
      if (!Array.isArray(value)) return false;
      if (
        value.length < required ||
        (rest === -1 && value.length > elements.length)
      )
        return false;
      return value.every((entry, index) => {
        const position =
          rest === -1 || index < rest
            ? index
            : index >= value.length - suffixLength
              ? elements.length - (value.length - index)
              : rest;
        const element = elements[position];
        return element !== undefined && at(element, entry, String(index));
      });
    };
  }
  if (check(root, saved)) return undefined;
  explaining = true;
  check(root, saved);
  return failurePath;
}

/** Value-independent preparation; no saved values or validation results live here. */
function prepareShapeMetadata(
  descriptors: readonly ContinuationTypeDescriptor[],
) {
  function pattern(index: number): string {
    const descriptor: ContinuationTypeDescriptor | undefined =
      descriptors[index];
    if (descriptor === undefined) return "(?!)";
    return Match.value(descriptor).pipe(
      Match.when({ kind: "literal" }, ({ value }) => escape(String(value))),
      Match.when({ kind: "string" }, () => "[\\s\\S]*"),
      Match.when(
        { kind: "number" },
        () => "[-+]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][-+]?[0-9]+)?",
      ),
      Match.when({ kind: "bigint" }, () => "-?[0-9]+"),
      Match.when(
        { kind: "union" },
        ({ types }) => `(?:${types.map(pattern).join("|")})`,
      ),
      Match.when({ kind: "refined" }, ({ type }) =>
        type.kind === "number" ? "[-+]?[0-9]+" : "[\\s\\S]*",
      ),
      Match.orElse(() => "(?!)"),
    );
  }
  /** The literals that tell an object of this type from the others of a union. */
  function discriminatorsOf(
    index: number,
  ): readonly (readonly [key: string, literal: unknown])[] {
    const descriptor: ContinuationTypeDescriptor | undefined =
      descriptors[index];
    if (descriptor?.kind !== "object") return [];
    return ["kind", "tag"].flatMap((key) => {
      const field = descriptor.fields[key];
      const literal = field === undefined ? undefined : descriptors[field.type];
      return literal?.kind === "literal" ? [[key, literal.value] as const] : [];
    });
  }
  return {
    objectEntries: prepareOnce(
      ({ fields }: Extract<ContinuationTypeDescriptor, { kind: "object" }>) =>
        Object.entries(fields),
    ),
    unionMembers: prepareOnce(
      ({ types }: Extract<ContinuationTypeDescriptor, { kind: "union" }>) =>
        types.map((index) => ({
          index,
          discriminators: discriminatorsOf(index),
        })),
    ),
    tupleBounds: prepareOnce(
      ({
        elements,
        flags,
      }: Extract<ContinuationTypeDescriptor, { kind: "tuple" }>) => {
        const required = flags.filter((flag) => (flag & 1) !== 0).length;
        const rest = flags.findIndex((flag) => (flag & 12) !== 0);
        return {
          required,
          rest,
          suffixLength: rest === -1 ? 0 : elements.length - rest - 1,
        };
      },
    ),
    templatePattern: prepareOnce(
      ({
        texts,
        types,
      }: Extract<ContinuationTypeDescriptor, { kind: "template" }>) =>
        new RegExp(
          `^${texts.map((text, index) => escape(text) + (types[index] === undefined ? "" : pattern(types[index]))).join("")}$`,
          "u",
        ),
    ),
  };
}

function prepareOnce<Descriptor extends ContinuationTypeDescriptor, Metadata>(
  prepare: (descriptor: Descriptor) => Metadata,
): (descriptor: Descriptor) => Metadata {
  const prepared = new WeakMap<Descriptor, Metadata>();
  return (descriptor) => {
    const previous = prepared.get(descriptor);
    if (previous !== undefined) return previous;
    const metadata = prepare(descriptor);
    prepared.set(descriptor, metadata);
    return metadata;
  };
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return (
    typeof value === "object" &&
    value !== null &&
    (Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null)
  );
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}
