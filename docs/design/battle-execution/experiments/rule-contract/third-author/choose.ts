// Picks twelve rules that nobody chose. Reads only the ids of coded.json, never
// a skeleton. Run: pnpm exec tsx choose.ts
//   choose.ts text   also prints the SRD text of the twelve
import { readdirSync, readFileSync } from "node:fs";

const SEED = 20261230;
const here = new URL(".", import.meta.url);
const srd = new URL("../../../../../../.references/srd-5.2.1/", here);
const json = (path: string) =>
  JSON.parse(readFileSync(new URL(path, here), "utf8"));

/** Where the prototype's rule and the Unit have different ids. */
const sameRule: Record<string, string> = {
  savage_attacker: "feat_savage_attacker",
  relentless_endurance: "orc_relentless_endurance",
};
const written = new Set(
  ["rules", "neighbours", "further"].flatMap((folder) =>
    readdirSync(new URL(`../prototype/${folder}/`, here)).map((file) => {
      const { id } = json(`../prototype/${folder}/${file}`);
      return sameRule[id] ?? id;
    }),
  ),
);
const ids: string[] = json("../vocabulary/coded.json").units.map(
  ({ id }: { id: string }) => id,
);
const pool = ids.filter((id) => !written.has(id)).sort();

// mulberry32 and Fisher-Yates from the end.
let state = SEED >>> 0;
const random = () => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const order = [...pool];
for (let i = order.length - 1; i > 0; i -= 1) {
  const j = Math.floor(random() * (i + 1));
  [order[i], order[j]] = [order[j]!, order[i]!];
}

/**
 * A Unit is skipped only when its text has none of these, so nothing in it can
 * touch a creature in a fight. The first version (5f2f902061) knew neither
 * "check" nor "cast" and read nothing of a text that is one line long, as a
 * mastery property is. It skipped Magic Initiate, Primal Knowledge and Topple,
 * which all matter in a fight. The correction skips nobody, so these are simply
 * the first twelve of the shuffle.
 */
const inBattle =
  /attack|damage|hit points?|saving throw|\bsave\b|armor class|\bAC\b|\bspeed\b|difficult terrain|initiative|advantage|condition|invisible|reaction|bonus action|obscured|dispel|resistance|immunity|ability check|\bcast\b/i;
const units = new Map<string, { at: string; level: number }>(
  json("../vocabulary/inventory.json").units.map((unit: any) => [
    unit.id,
    unit,
  ]),
);
const text = (id: string) => {
  const [file, lines] = units.get(id)!.at.split(":") as [string, string];
  const [from, to] = lines.split("-").map(Number) as [number, number];
  return readFileSync(new URL(file, srd), "utf8")
    .split("\n")
    .slice(from - 1, to);
};

const withoutHeading = (lines: readonly string[]) =>
  lines.filter((line) => !line.startsWith("#")).join("\n");

const chosen: string[] = [];
for (const id of order) {
  if (chosen.length === 12) break;
  const word = inBattle.exec(withoutHeading(text(id)))?.[0];
  const { at, level } = units.get(id)!;
  if (word) chosen.push(id);
  console.log(
    word
      ? `${chosen.length}\t${id}\tlevel ${level}\t${at}\t"${word}"`
      : `skip\t${id}\tlevel ${level}\t${at}\tno word of battle in its text`,
  );
}
console.log(`pool ${pool.length} of ${ids.length}, seed ${SEED}`);
if (process.argv[2] === "text")
  for (const id of chosen) {
    const { at } = units.get(id)!;
    const first = Number(at.split(":")[1]!.split("-")[0]);
    console.log(`\n== ${id} (${at})`);
    text(id).forEach((line, i) => console.log(`${first + i}: ${line}`));
  }
