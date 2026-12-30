// Counts the words an author must know, the same way for any version of the
// rules: every key and every fixed value in the JSON. Names, quotes, numbers
// and the ids of spells are not words.
//   words.ts FOLDER...   for the rules in these folders. Default: this version
import { readdirSync, readFileSync } from "node:fs";

const FREE = ["id", "name", "srd", "omits", "oncePerTurn"];
/** The order in which the rules came. The last three were only needed by Nick. */
const ORDER = [
  ...["shield", "rogue_uncanny_dodge", "hold_person", "warding_bond"],
  ...["mastery_graze"],
  ...["mastery_push", "flaming_sphere", "hellish_rebuke", "bane"],
  ...["magic_missile"],
  ...["counterspell", "fireball", "fire_shield", "feather_fall"],
  ...["mastery_nick"],
  ...["savage_attacker", "bless", "sanctuary", "relentless_endurance"],
  ...["property_light", "rogue_cunning_action", "rogue_steady_aim"],
];
const words = (at: unknown): string[] =>
  typeof at === "string"
    ? [at]
    : Array.isArray(at)
      ? at.flatMap(words)
      : typeof at === "object" && at !== null
        ? Object.entries(at).flatMap(([key, value]) =>
            FREE.includes(key) ? [key] : [key, ...words(value)],
          )
        : [];

const here = new URL(".", import.meta.url);
const folders = process.argv.slice(2);
const from = folders.length > 0 ? folders : ["rules", "neighbours", "further"];
const rules = new Map<string, any>();
for (const folder of from)
  for (const file of readdirSync(new URL(`${folder}/`, here))) {
    const text = readFileSync(new URL(`${folder}/${file}`, here), "utf8");
    const rule = JSON.parse(text);
    if (!rules.has(rule.id)) rules.set(rule.id, rule);
  }

const users = new Map<string, string[]>();
let number = 0;
for (const id of ORDER) {
  const rule = rules.get(id);
  if (!rule) continue;
  number += 1;
  const its = [...new Set(words(rule))];
  const fresh = its.filter((word) => !users.has(word));
  for (const word of its) users.set(word, [...(users.get(word) ?? []), id]);
  console.log(
    `${number}\t${id}\t${users.size}\t+${fresh.length}\t${fresh.join(" ")}`,
  );
}
const single = [...users].filter(([, ids]) => ids.length === 1);
console.log(`used by one rule here: ${single.length}`);
for (const [word, [id]] of single) console.log(`  ${word}\t${id}`);
