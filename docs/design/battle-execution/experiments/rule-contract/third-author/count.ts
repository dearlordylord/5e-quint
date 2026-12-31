// Counts what the twelve rules lacked, what the coded skeletons had predicted,
// and how the words grow. Checks every quoted second user against the SRD.
import { readFileSync, readdirSync } from "node:fs";

const here = new URL(".", import.meta.url);
const json = (path: string) =>
  JSON.parse(readFileSync(new URL(path, here), "utf8"));
const srd = (at: string) => {
  const [file, line] = at.split(":") as [string, string];
  const path = `../../../../../../.references/srd-5.2.1/${file}`;
  return readFileSync(new URL(path, here), "utf8").split("\n")[
    Number(line) - 1
  ]!;
};
const missing: Record<string, { words: string[]; arguments: string[] }> =
  json("missing.json").rules;
const words: Record<
  string,
  {
    skeleton: string | null;
    users: { unit: string; at: string; quote: string }[];
  }
> = json("words.json").words;
const coded = new Map<string, string>(
  json("../vocabulary/coded.json").units.map((unit: any) => [
    unit.id,
    unit.skeleton,
  ]),
);

for (const [word, { users }] of Object.entries(words))
  for (const { unit, at, quote } of users)
    if (!srd(at).includes(quote)) {
      process.exitCode = 1;
      console.log(`FAIL ${word}: ${unit} is not quoted from ${at}`);
    }

/** What the second version can say, in the words of the lexicon. */
const lexicon = json("../vocabulary/lexicon.json").words;
const SECOND = [
  ..."on:attack_aimed on:drops_to_0 on:falls pay:bonus_action pay:uses pay:once_per_turn".split(
    " ",
  ),
  ..."who:chosen_up_to who:each_in_area who:point give:option do:choose_one do:attack_roll".split(
    " ",
  ),
  ..."do:take_action do:cancel do:leave_1_hit_point give:advantage give:set_speed".split(
    " ",
  ),
  ..."change:roll_again amt:per_slot lasts:this_turn".split(" "),
];
const has = (word: string) => lexicon[word]?.prototype || SECOND.includes(word);
const predictedOf = (id: string) =>
  [
    ...new Set(
      [
        ...coded
          .get(id)!
          .matchAll(/\b(on|if|pay|who|do|give|change|amt|lasts):[a-z0-9_]+/g),
      ].map(([word]) => word),
    ),
  ].filter((word) => !has(word));

const mine = new Set<string>();
const predicted = new Set<string>();
console.log("rule\tpredicted\tneeded\tfirst asked here (predicted, needed)");
for (const [id, { words: lacked }] of Object.entries(missing)) {
  const foreseen = predictedOf(id);
  const [p, m] = [
    foreseen.filter((word) => !predicted.has(word)),
    lacked.filter((word) => !mine.has(word)),
  ];
  for (const word of p) predicted.add(word);
  for (const word of m) mine.add(word);
  console.log(
    `${id}\t${foreseen.length}\t${lacked.length}\t${p.length}, ${m.length}`,
  );
}
for (const word of mine)
  if (!words[word]) throw new Error(`words.json lacks ${word}`);
for (const word of Object.keys(words))
  if (!mine.has(word)) throw new Error(`nobody lacks ${word}`);
const uses = Object.values(missing).reduce(
  (sum, { words }) => sum + words.length,
  0,
);
console.log(
  `distinct: predicted ${predicted.size}, needed ${mine.size}. With repeats needed ${uses}`,
);
const named = new Set(Object.values(words).map(({ skeleton }) => skeleton));
console.log(
  `predicted and not needed: ${[...predicted].filter((word) => !named.has(word)).join(" ") || "none"}`,
);
console.log(
  `needed and nowhere in the skeletons: ${Object.keys(words)
    .filter(
      (word) =>
        !words[word]!.skeleton || !predicted.has(words[word]!.skeleton!),
    )
    .join(" ")}`,
);
const few = Object.entries(words).filter(([, { users }]) => users.length < 2);
console.log(
  `fewer than two other users: ${few.map(([word, { users }]) => `${word} (${users.length})`).join(", ")}`,
);

// Every key and every fixed value, as prototype/words.ts counts them.
const FREE = ["id", "name", "srd", "omits", "oncePerTurn", "chosen"];
const tokens = (at: unknown): string[] =>
  typeof at === "string"
    ? [at]
    : Array.isArray(at)
      ? at.flatMap(tokens)
      : typeof at === "object" && at !== null
        ? Object.entries(at).flatMap(([key, value]) =>
            FREE.includes(key)
              ? [key]
              : [...(/^\d+$/.test(key) ? [] : [key]), ...tokens(value)],
          )
        : [];
const all = new Set<string>();
const LAST = ["property_light", "rogue_cunning_action", "rogue_steady_aim"];
const prototype = ["rules", "neighbours", "further"].flatMap((folder) =>
  readdirSync(new URL(`../prototype/${folder}/`, here)).map((file) =>
    json(`../prototype/${folder}/${file}`),
  ),
);
for (const rule of prototype.filter(({ id }) => !LAST.includes(id)))
  tokens(rule).forEach((word) => all.add(word));
const at19 = all.size;
const refused = readdirSync(new URL("refused/", here));
const whole = (id: string) =>
  json(
    refused.includes(`${id}.json`) ? `refused/${id}.json` : `rules/${id}.json`,
  );
const three = new Set(all);
for (const rule of prototype) tokens(rule).forEach((word) => three.add(word));
const at22 = three.size;
for (const id of Object.keys(missing))
  for (const word of tokens(whole(id))) {
    all.add(word);
    three.add(word);
  }
console.log(
  `every key and value: 19 rules ${at19}, 31 rules ${all.size}. With Light, Cunning Action and Steady Aim: 22 rules ${at22}, 34 rules ${three.size}`,
);
