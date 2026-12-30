// The five rules decode, their quotes are verbatim, and misplaced words do not
// decode. Run with tsx. Exits 1 on a difference.
import { readdirSync, readFileSync } from "node:fs";
import { decodeRule } from "./schema";

const here = new URL(".", import.meta.url);
const srd = new URL("../../../../../../.references/srd-5.2.1/", here);
const read = (url: URL) => readFileSync(url, "utf8");
const json = (name: string) =>
  JSON.parse(read(new URL(`rules/${name}.json`, here)));

let failed = 0;
const report = (ok: boolean, line: string) => {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${line}`);
};

const files = ["rules/", "neighbours/", "further/"].flatMap((folder) =>
  readdirSync(new URL(folder, here)).map(
    (file) => new URL(folder + file, here),
  ),
);
for (const file of files) {
  const rule = decodeRule(JSON.parse(read(file)));
  for (const { quote, at } of rule.srd) {
    const [name, line] = at.split(":");
    const text = read(new URL(name, srd)).split("\n")[Number(line) - 1];
    report(text.includes(quote), `${rule.id} quotes ${at}`);
  }
}

for (const file of ["core.ts", "truth.ts", "world.ts", "schema.ts"]) {
  const code = read(new URL(file, here));
  const known = files
    .map((rule) => decodeRule(JSON.parse(read(rule))))
    .flatMap(({ id, name }) => [id, name])
    .filter((word) => code.includes(word));
  report(known.length === 0, `${file} names no rule ${known.join(", ")}`);
}

type Path = readonly (string | number)[];
type Json = ReturnType<typeof JSON.parse>;
/** Changes one place of a rule. An absent `value` removes it. */
function mistake(label: string, name: string, path: Path, value?: Json) {
  const rule = json(name);
  const parent = path.slice(0, -1).reduce((at, key) => at[key], rule);
  const last = path[path.length - 1];
  if (value === undefined) delete parent[last];
  else parent[last] = value;
  // The complaint must be about this place, not about a slip in this file.
  const place = path.map((key) => `[${JSON.stringify(key)}]`).join("");
  let complaint = "none, it decodes";
  try {
    decodeRule(rule);
  } catch (error) {
    complaint = String(error);
  }
  report(complaint.includes(`at ${place}`), `refuses ${label}`);
}
const dodge = ["statements", 0] as const;
const halving = [...dodge, "do", 0] as const;
const held = ["statements", 0, "do", 0, "onFail", 0, "statements"] as const;
const bond = ["statements", 0, "do", 0, "statements"] as const;
const halved = json("uncanny_dodge").statements[0].do[0].statements[0];
const may = { by: "me", pay: "nothing" };

mistake(
  "a cost on a change",
  "uncanny_dodge",
  [...halving, "statements", 0, "pay"],
  ["reaction"],
);
mistake(
  "a decider on a change",
  "uncanny_dodge",
  [...halving, "statements", 0, "may"],
  may,
);
mistake(
  "a decider on a fact that is simply true",
  "warding_bond",
  [...bond, 0, "may"],
  may,
);
mistake(
  "a cost beside the decider and not under it",
  "hold_person",
  [...held, 1, "pay"],
  ["reaction"],
);
mistake("a cost without a decider", "uncanny_dodge", [...dodge, "may", "by"]);
mistake("a decider who names no price", "graze", [...dodge, "may", "pay"]);
mistake("an empty price", "graze", [...dodge, "may", "pay"], []);
mistake(
  "the same cost twice",
  "shield",
  [...dodge, "may", "pay"],
  ["reaction", "reaction"],
);
mistake(
  "a casting in a rule that is no spell",
  "uncanny_dodge",
  [...dodge, "may", "pay", 1],
  "casting",
);
mistake(
  "a halving begun for this attack that names another",
  "uncanny_dodge",
  [...halving, "statements", 0],
  { ...halved, from: { spell: { id: "magic_missile" } } },
);
mistake(
  "a halving of this attack that lasts longer than it",
  "uncanny_dodge",
  [...halving, "lasts"],
  { kind: "until_start_of_next_turn", of: "me" },
);
mistake("a halving that lives in nothing", "uncanny_dodge", halving, halved);
mistake(
  "an attacker at the end of a turn",
  "hold_person",
  [...held, 1, "do", 0, "who"],
  "attacker",
);
mistake(
  "the source of a rule that nothing began",
  "graze",
  [...dodge, "do", 0, "to"],
  "source",
);
mistake(
  "the damage taken where an attack only missed",
  "graze",
  [...dodge, "do", 0, "amount"],
  { kind: "same_as_damage_taken" },
);
mistake("a pattern that forgets the weapon", "graze", [
  ...dodge,
  "event",
  "weapon",
]);
mistake(
  "a response before a turn's end, which cannot change",
  "hold_person",
  [...held, 1],
  {
    ...json("hold_person").statements[0].do[0].onFail[0].statements[1],
    kind: "before",
  },
);
mistake("an end to a rule that is simply had", "graze", dodge, {
  kind: "end",
  when: [{ kind: "at_0_hit_points", who: "me" }],
});
mistake("a sixth kind of statement", "graze", dodge, {
  ...json("graze").statements[0],
  kind: "instead",
});
mistake("a place in the order", "graze", [...dodge, "order"], 1);
process.exitCode = failed ? 1 : 0;
