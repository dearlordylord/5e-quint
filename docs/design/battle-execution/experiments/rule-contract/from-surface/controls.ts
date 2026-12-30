// A compiled rule must follow its record. Run: pnpm exec tsx controls.ts
//   1. Every plain value of every record that compiles is changed to others that
//      Surface's own decoder accepts. The strongest answer counts: a scene
//      notices, only the rule changes, the rule names it as omitted, or the
//      compiler refuses. A star means that Surface accepts no other value, so
//      the changed record went to the compiler undecoded.
//   2. A record with an unknown word is refused in every place, never skipped.
import { isDeepStrictEqual } from "node:util";

import { compileRecord } from "./compile";
import { everyScene } from "./every-scene";
import { idInPlay, ruleOf, withCompiled, withSight } from "./publish";
import { catalog, changedUnit, neighbours, thirtyOne, unitOf } from "./records";
import type { Unit } from "./records";

const chosen = process.argv[2];
const ids = [...thirtyOne, ...Object.keys(neighbours)].filter(
  (id) => compileRecord(unitOf(id)).rule && (!chosen || id === chosen),
);

type Path = readonly (string | number)[];
/** Every plain value of the record, with the path to it. */
function leaves(node: any, path: Path = []): { path: Path; value: any }[] {
  if (typeof node !== "object" || node === null) return [{ path, value: node }];
  return Object.entries(node).flatMap(([key, value]) =>
    leaves(value, [...path, Array.isArray(node) ? Number(key) : key]),
  );
}
const keyOf = (path: Path) =>
  path.findLast((step) => typeof step === "string") as string;
/** What the catalog writes at the same key, for changing one word to another. */
const words = new Map<string, Set<unknown>>();
for (const id of catalog)
  for (const { path, value } of leaves(unitOf(id).mechanics))
    if (typeof value === "string")
      words.set(keyOf(path), (words.get(keyOf(path)) ?? new Set()).add(value));
const others = (path: Path, value: unknown): unknown[] => {
  if (typeof value === "number") return [value + 1, value + 5, value * 2];
  if (typeof value === "boolean") return [!value, undefined];
  return [...(words.get(keyOf(path)) ?? [])].filter((one) => one !== value);
};
const place = (at: any, path: Path, value: unknown) => {
  const last = path.at(-1)!;
  const holder = path.slice(0, -1).reduce((node, step) => node[step], at);
  if (value === undefined) delete holder[last];
  else holder[last] = value;
};
/** The first four other values that Surface accepts there. */
function* changed(id: string, path: Path, value: unknown) {
  let accepted = 0;
  const change = (other: unknown) => (mechanics: any) =>
    place(mechanics, path, other);
  for (const other of others(path, value)) {
    let unit: Unit;
    try {
      unit = changedUnit(id, change(other));
    } catch {
      // Surface has no such record.
      continue;
    }
    yield { other, unit, isLawful: true };
    accepted += 1;
    if (accepted === 4) return;
  }
  // Surface knows one value only, so the compiler alone is asked.
  if (accepted === 0)
    for (const other of others(path, value).slice(0, 4)) {
      const unit = structuredClone(unitOf(id));
      change(other)(unit.mechanics);
      yield { other, unit, isLawful: false };
    }
}

const right = new Set(
  everyScene(withSight(withCompiled()))
    .filter(({ problem }) => !problem)
    .map(({ id }) => id),
);
const counts = new Map<string, number>();
const say = (kind: string, line: string, quiet = false) => {
  counts.set(kind, (counts.get(kind) ?? 0) + 1);
  if (!quiet) console.log(`${kind.padEnd(10)} ${line}`);
};
const plain = (unit: Unit) => JSON.parse(JSON.stringify(ruleOf(unit)));
const spoken = ({ spell, statements }: any) => ({ spell, statements });
/** What this change comes to, and how much it says about the compiler. */
function verdict(id: string, path: Path, before: any, unit: Unit) {
  let compiled: ReturnType<typeof compileRecord>;
  try {
    compiled = compileRecord(unit);
  } catch (error) {
    // A record of no known shape. No rule comes out of it either.
    return { kind: "refused", by: String(error) };
  }
  const { needs, rule } = compiled;
  if (!rule) return { kind: "refused", by: needs.join(", ") };
  let after: any;
  try {
    after = plain(unit);
  } catch {
    return { kind: "refused", by: "the contract's schema" };
  }
  if (isDeepStrictEqual(spoken(before), spoken(after))) {
    // The rule names it among its omissions, or no compiler reads it on purpose.
    if (!isDeepStrictEqual(before.omits, after.omits))
      return { kind: "omitted", by: "" };
    // Three families are one function, so their name alone changes nothing.
    const isLeft = path.some((step) =>
      [
        ...["family", "school", "components", "filter"],
        ...["holeId", "label", "displayName"],
      ].includes(step as string),
    );
    const isLight = /RadiusFeet|AdditionalFeet/.test(keyOf(path));
    return { kind: isLeft || isLight ? "left" : "UNREAD", by: "" };
  }
  const published = withSight(withCompiled(new Map([[id, unit]])));
  const noticed = everyScene(
    published,
    (scene, rules) => right.has(scene) && rules.includes(idInPlay(id)),
  ).find(({ problem }) => problem);
  return noticed
    ? { kind: "noticed", by: noticed.id }
    : { kind: "unnoticed", by: "" };
}
const strength = [
  "noticed",
  "unnoticed",
  "UNREAD",
  "omitted",
  "left",
  "refused",
];
for (const id of ids) {
  const before = plain(unitOf(id));
  for (const { path, value } of leaves(unitOf(id).mechanics)) {
    const what = `${id} ${path.join(".")}: ${JSON.stringify(value)}`;
    const seen: { kind: string; by: string; other: unknown }[] = [];
    let isLawful = true;
    for (const one of changed(id, path, value)) {
      ({ isLawful } = one);
      seen.push({ ...verdict(id, path, before, one.unit), other: one.other });
      if (seen.at(-1)!.kind === "noticed") break;
    }
    const [best] = seen.toSorted(
      (one, other) => strength.indexOf(one.kind) - strength.indexOf(other.kind),
    );
    if (best)
      say(
        isLawful ? best.kind : `${best.kind}*`,
        `${what} to ${JSON.stringify(best.other)} ${best.by}`,
        !["unnoticed", "UNREAD"].includes(best.kind),
      );
    else say("no other", what, true);
  }
}
console.log([...counts].map(([kind, count]) => `${kind} ${count}`).join(", "));

// ---- Unknown words ----

let skipped = 0;
let tried = 0;
for (const id of ids) {
  const unit = unitOf(id);
  const kinds = leaves(unit.mechanics).filter(({ path }) =>
    ["kind", "family"].includes(path.at(-1) as string),
  );
  for (const { path } of kinds) {
    const mechanics = structuredClone(unit.mechanics);
    place(mechanics, path, "a word nobody knows");
    tried += 1;
    if (compileRecord({ kind: unit.kind, mechanics }).rule) {
      skipped += 1;
      console.log(`SKIPPED    ${id} ${path.join(".")}`);
    }
  }
  // The same for a field that no compiler has heard of.
  const places = new Set(kinds.map(({ path }) => JSON.stringify(path)));
  for (const text of places) {
    const path: Path = [...JSON.parse(text).slice(0, -1), "another_field"];
    const mechanics = structuredClone(unit.mechanics);
    place(mechanics, path, true);
    tried += 1;
    if (compileRecord({ kind: unit.kind, mechanics }).rule) {
      skipped += 1;
      console.log(`SKIPPED    ${id} ${path.join(".")}`);
    }
  }
}
console.log(`${tried} unknown words and fields, ${skipped} skipped`);
if (skipped > 0 || ["UNREAD", "UNREAD*"].some((kind) => counts.has(kind)))
  process.exitCode = 1;
