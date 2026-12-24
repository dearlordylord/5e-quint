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

const SAVED_GAME: SavedShape = {
  descriptors: continuationDescriptor,
  refinements: continuationRefinements,
  root: continuationRoot,
};

export function parseCanonicalContinuation(
  value: unknown,
): Result.Result<PlaySessionContinuation, string> {
  let mismatch: string | undefined;
  const matches = (saved: unknown): saved is PlaySessionContinuation => {
    mismatch = mismatchPath(SAVED_GAME, saved);
    return mismatch === undefined;
  };
  return matches(value)
    ? Result.succeed(value)
    : Result.fail(`Saved canonical state is invalid at ${mismatch}.`);
}

/** Where a value differs from its shape, or nothing if it doesn't. */
export function mismatchPath(
  { descriptors, refinements, root }: SavedShape,
  saved: unknown,
): string | undefined {
  let failurePath = "continuation";
  let depth = 0;
  const path: string[] = ["continuation"];
  const accepted = new WeakMap<object, Set<number>>();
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
    const result = match(descriptor, value);
    if (result) {
      failurePath = previousPath;
      depth = previousDepth;
      acceptObject(index, value);
    }
    if (!result && path.length >= depth) {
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
  function matchesDiscriminator(index: number, value: unknown): boolean {
    if (!isRecord(value)) return true;
    const descriptor: ContinuationTypeDescriptor | undefined =
      descriptors[index];
    if (descriptor?.kind !== "object") return true;
    return ["kind", "tag"].every((key) => {
      const field = descriptor.fields[key];
      const literal = field === undefined ? undefined : descriptors[field.type];
      return literal?.kind !== "literal" || value[key] === literal.value;
    });
  }
  function missing(key: string): false {
    if (path.length + 1 >= depth) {
      depth = path.length + 1;
      failurePath = [...path, key].join(".");
    }
    return false;
  }
  function match(
    descriptor: ContinuationTypeDescriptor,
    value: unknown,
  ): boolean {
    // Every node of a saved game comes through here, so the cases are looked up
    // by their kind and not tried in turn.
    return Match.value(descriptor).pipe(
      Match.discriminatorsExhaustive("kind")({
        literal: (literal) => value === literal.value,
        undefined: () => value === undefined,
        never: () => false,
        string: () => typeof value === "string",
        number: () => typeof value === "number" && Number.isFinite(value),
        bigint: () => typeof value === "bigint",
        none: () => Option.isOption(value) && Option.isNone(value),
        some: ({ value: index }) =>
          Option.isOption(value) &&
          Option.isSome(value) &&
          at(index, value.value, "some"),
        schema: ({ refinement }) => refinements[refinement]?.(value) === true,
        refined: ({ type, refinement }) =>
          match(type, value) && refinements[refinement]?.(value) === true,
        union: ({ types }) =>
          types
            .filter((index) => matchesDiscriminator(index, value))
            .some((index) => check(index, value)),
        array: ({ value: index }) =>
          Array.isArray(value) &&
          value.every((entry) => at(index, entry, "item")),
        set: ({ value: index }) =>
          value instanceof Set &&
          [...value].every((entry) => at(index, entry, "item")),
        map: ({ key, value: index }) =>
          value instanceof Map &&
          [...value].every(
            ([mapKey, entry]) =>
              at(key, mapKey, "mapKey") && at(index, entry, "item"),
          ),
        tuple: ({ elements, flags }) => {
          if (!Array.isArray(value)) return false;
          const rest = flags.findIndex((flag) => (flag & 12) !== 0);
          const suffixLength = rest === -1 ? 0 : elements.length - rest - 1;
          if (
            value.length < flags.filter((flag) => (flag & 1) !== 0).length ||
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
        },
        object: ({ fields }) => {
          if (!isRecord(value)) return false;
          const extra = Object.keys(value).find(
            (key) => !Object.hasOwn(fields, key),
          );
          if (extra !== undefined) return missing(extra);
          return Object.entries(fields).every(([key, field]) =>
            Object.hasOwn(value, key)
              ? at(field.type, value[key], key)
              : field.optional || missing(key),
          );
        },
        template: ({ texts, types }) =>
          typeof value === "string" &&
          new RegExp(
            `^${texts.map((text, index) => escape(text) + (types[index] === undefined ? "" : pattern(types[index]))).join("")}$`,
            "u",
          ).test(value),
      }),
    );
  }
  return check(root, saved) ? undefined : failurePath;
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
