// What the published record of each written Unit holds, and what the text says
// beyond it. Run: pnpm exec tsx facts.ts [all]
import { join } from "node:path";

import { early, fireShield, textAt } from "../vocabulary/inventory.ts";
import { catalog, here, readJson, thirtyOne, unitOf } from "./records";

const columns: Readonly<Record<string, readonly string[]>> = {
  triggers: ["trigger", "triggers"],
  conditions: ["condition", "predicate", "predicates", "typeFilter"],
  amounts: ["amount", "delta", "count", "die", "dc", "reduction"],
  durations: ["duration", "earlyEnd", "usageLimit", "resetCadence"],
};
/** Every `kind`, or plain name, that stands at one of these keys. */
function at(keys: readonly string[], node: any): string[] {
  if (typeof node !== "object" || node === null) return [];
  if (Array.isArray(node)) return node.flatMap((one) => at(keys, one));
  return Object.entries(node).flatMap(([key, value]) => {
    const names = keys.includes(key)
      ? [value].flat().flatMap((one: any) => one?.kind ?? one)
      : [];
    return [
      ...names.filter((name) => typeof name === "string"),
      ...at(keys, value),
    ];
  });
}

const leftOut = readJson(join(here, "left-out.json"));
const texts = new Map(
  [...early, fireShield].map(({ id, at }) => [id, { at, text: textAt(at) }]),
);
const light = "That extra attack must be made with a different Light weapon";
let wrong = 0;
for (const id of process.argv[2] === "all" ? catalog : thirtyOne) {
  const { mechanics } = unitOf(id);
  const { at: place, text } = texts.get(id)!;
  console.log(`\n${id}  ${place}\n  family: ${mechanics.family}`);
  for (const [column, keys] of Object.entries(columns)) {
    const found = [...new Set(at(keys, mechanics))];
    if (found.length > 0) console.log(`  ${column}: ${found.join(", ")}`);
  }
  for (const { quote, probe, says } of leftOut[id] ?? []) {
    // The Light property is no Unit. Its text stands beside the weapons.
    const from = quote.startsWith(light)
      ? { at: "equipment.md:76-78", text: textAt("equipment.md:76-78") }
      : { at: place, text };
    const straight = from.text.replaceAll("’", "'").replaceAll("\n", " ");
    const [file, lines] = from.at.split(":") as [string, string];
    const line =
      Number(lines.split("-")[0]) +
      from.text.slice(0, straight.indexOf(quote)).split("\n").length -
      1;
    const isQuoted = straight.includes(quote);
    const isHeld = new RegExp(probe).test(JSON.stringify(mechanics));
    if (!isQuoted || isHeld) wrong += 1;
    console.log(
      `  ${isQuoted ? (isHeld ? "HELD" : "left out") : "NO SUCH TEXT"}: "${quote}" (${file}:${line})${says ? ` ${says}` : ""}`,
    );
  }
}
const lacking = thirtyOne.filter((id) => leftOut[id]);
console.log(
  `\n${lacking.length} of ${thirtyOne.length} records leave out a sentence that matters in battle`,
);
// The commonest gap, over the whole catalog.
const sees = catalog.filter((id) =>
  /you can see/.test(texts.get(id)!.text.replaceAll("\n", " ")),
);
const blind = sees.filter(
  (id) => !/isible|sight|seen/i.test(JSON.stringify(unitOf(id).mechanics)),
);
console.log(
  `"you can see" stands in the text of ${sees.length} of ${catalog.length} battle Units, and ${blind.length} of their records say nothing of sight`,
);
if (wrong > 0) {
  console.log(`FAIL ${wrong} claims about what is left out are wrong`);
  process.exitCode = 1;
}
