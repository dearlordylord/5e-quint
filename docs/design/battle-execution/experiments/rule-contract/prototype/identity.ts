// What a question, an instance and a save are the same by. Text that a reader
// could confuse, such as "a attacks b", is never built from names.
import { createHash } from "node:crypto";

/** Causes, instances, clauses and places, from the outside in. */
export type Path = readonly (string | number | Path)[];
export const text = (path: Path) => JSON.stringify(path);
export const byText = (one: string, other: string) =>
  one < other ? -1 : one > other ? 1 : 0;
export const byId = (one: { id: string }, other: { id: string }) =>
  byText(one.id, other.id);

/** JSON in which the place of a key in its object leaves no trace. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join()}]`;
  if (typeof value !== "object" || value === null)
    return JSON.stringify(value) ?? "null";
  const keys = Object.keys(value).toSorted(byText);
  return `{${keys
    .filter((key) => (value as any)[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonical((value as any)[key])}`)
    .join()}}`;
}
export const digest = (...parts: readonly unknown[]) =>
  createHash("sha256").update(canonical(parts)).digest("hex").slice(0, 32);

export const repeated = (ids: readonly string[]) =>
  ids.find((id, index) => ids.indexOf(id) !== index);
