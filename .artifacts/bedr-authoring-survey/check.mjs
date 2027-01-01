import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { cases } from "./cases.mjs";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const record = (fields) =>
  "{ " +
  Object.entries(fields)
    .map(
      ([k, v]) =>
        k + " = " + (typeof v === "boolean" ? (v ? "True" : "False") : v),
    )
    .join(", ") +
  " }";
const rows = Object.entries(cases).flatMap(([name, examples]) =>
  examples.map(([want, result, now, held, origin]) => ({
    name,
    want,
    result,
    now,
    held,
    origin,
  })),
);
const applications = rows.map(({ name, result, now, origin, held }) =>
  [
    "rules." + name,
    ...[result, now, origin, held].filter(Boolean).map(record),
  ].join(" "),
);
const input =
  "let rules = ./rules.dhall in [ " + applications.join(",\n") + " ]";
const outputs = JSON.parse(
  execFileSync("dhall-to-json", [], { input, cwd, encoding: "utf8" }),
);
if (outputs.length !== rows.length || Object.keys(cases).length !== 24)
  throw Error("Incomplete sample");
for (const [i, row] of rows.entries()) {
  if (outputs[i].join(" ") !== row.want)
    throw Error(JSON.stringify({ row, got: outputs[i] }));
  if (process.argv.includes("--trace"))
    console.log(applications[i], "→", outputs[i]);
}
console.log(
  Object.keys(cases).length,
  "clauses,",
  rows.length,
  "observations match",
);
function conflicts(label, project) {
  const seen = new Map(),
    lost = new Set();
  for (const row of rows) {
    const key = JSON.stringify([row.name, project(row)]);
    if (seen.has(key) && seen.get(key) !== row.want) lost.add(row.name);
    seen.set(key, row.want);
  }
  console.log(label, lost.size, [...lost].join(" "));
}
const all = (r) => [r.result, r.now, r.held, r.origin];
conflicts("result only", (r) => r.result);
conflicts("result + current", (r) => [r.result, r.now]);
conflicts("result + current + held", (r) => [r.result, r.now, r.held]);
conflicts("all", all);
conflicts("all but individual dice", (r) =>
  r.name === "orb" ? r.result.x + r.result.y + r.result.z : all(r),
);

const tables = JSON.parse(
  execFileSync("dhall-to-json", ["--file", "tables.dhall"], { cwd }),
);
const required = (value) => {
  if (value == null) throw Error("Missing observation");
  return value;
};
function resume(saved, result, now, origin) {
  const { table, facts, held } = JSON.parse(saved);
  const read = {
    damageDealt: () => result.dealt,
    largeOrSmaller: () => now.largeOrSmaller,
    paidForHit: () => required(result.hit) === required(held.paidHit),
    tookDamage: () => required(result.taken) > 0,
    exemptSource: () => origin.sear,
    sameUse: () => required(origin.use) === required(held.use),
    failedSave: () => held.failed,
    reactionAvailable: () => now.reaction,
  };
  let steps = table;
  for (const fact of facts) {
    const bit = read[fact]();
    if (typeof bit !== "boolean") throw Error("Missing observation: " + fact);
    steps = steps[Number(bit)];
  }
  return steps.join(" ");
}
const published = rows.filter((r) => Object.hasOwn(tables, r.name));
if (published.length !== 11) throw Error("Incomplete table sample");
for (const { name, want, result, now, held, origin } of published) {
  const saved = JSON.stringify({ ...tables[name], held });
  if (resume(saved, result, now, origin) !== want)
    throw Error("Wrong restored decision: " + name);
}
console.log("JSON round trips:", published.length);

for (const [name, broken] of Object.entries({
  trip: { paidHit: 2 },
  turn: { use: 7 },
  whispers: { failed: true },
})) {
  const missed = published.filter(
    (r) =>
      r.name === name &&
      resume(
        JSON.stringify({ ...tables[name], held: broken }),
        r.result,
        r.now,
        r.origin,
      ) !== r.want,
  );
  if (!missed.length) throw Error("Control escaped: " + name);
  console.log("Wrong saved context detected:", name, missed.length);
}

const synthetic = JSON.stringify({ ...tables.synthetic, held: { paidHit: 9 } });
for (const [hit, reaction, expected] of [
  [9, true, "useReactionToMove"],
  [9, false, "dexSave"],
  [10, true, ""],
]) {
  const got = resume(synthetic, { dealt: true, hit }, { reaction });
  if (got !== expected) throw Error("Unexpected synthetic branch: " + got);
  console.log("Synthetic", hit, reaction, "→", got || "no step");
}
