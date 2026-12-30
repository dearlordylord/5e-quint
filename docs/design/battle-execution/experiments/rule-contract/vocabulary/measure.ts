// Counts the words of the coded rules and of the same Units in packages/surface.
// Run: pnpm exec tsx measure.ts [words|curve|plot|alone|units|stability|again]
import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  drawSample,
  early,
  frame,
  here,
  random,
  readJson,
  shuffled,
  written,
} from "./inventory.ts";

type Coded = Readonly<{
  id: string;
  skeleton: string;
  laws: readonly string[];
  beyond: readonly string[];
  omits: readonly string[];
}>;
type Level = "coarse" | "middle" | "fine";
const levels: readonly Level[] = ["coarse", "middle", "fine"];
const lexicon = readJson(join(here, "lexicon.json")).words as Record<
  string,
  { coarse: string; prototype?: true }
>;
const places = [
  "on",
  "if",
  "pay",
  "who",
  "do",
  "give",
  "change",
  "amt",
  "lasts",
];
const wordPattern = new RegExp(
  `\\b(${places.join("|")}):([a-z0-9_]+)(?:\\[([^\\]]*)\\])?`,
  "g",
);

/** The distinct words of a skeleton at each level. */
function wordsOf(skeleton: string, level: Level): ReadonlySet<string> {
  const found = new Set<string>();
  for (const [, place, name, args] of skeleton.matchAll(wordPattern)) {
    const word = `${place}:${name}`;
    const entry = lexicon[word];
    if (!entry) throw new Error(`"${word}" is not in lexicon.json`);
    if (level === "coarse") found.add(entry.coarse);
    else if (level === "middle" || !args) found.add(word);
    else for (const arg of args.split(",")) found.add(`${word}[${arg}]`);
  }
  return found;
}

function readCoded(file: string): readonly Coded[] {
  const units = readJson(join(here, file)).units as readonly Coded[];
  for (const unit of units) {
    let open = 0;
    for (const c of unit.skeleton) {
      if (c === "{") open++;
      if (c === "}") open--;
      if (open < 0) break;
    }
    if (open !== 0) throw new Error(`${unit.id}: braces do not match`);
    const rest = unit.skeleton
      .replace(wordPattern, "")
      .replace(/[{};]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const plain = [
      "before",
      "after",
      "end",
      "fail",
      "success",
      "hit",
    ] as readonly string[];
    for (const token of rest)
      if (!plain.includes(token))
        throw new Error(`${unit.id}: "${token}" is neither word nor statement`);
  }
  return units;
}
const coded = readCoded("coded.json");
const sampleIds = drawSample().map((unit) => unit.id);
const expected = [...written, ...sampleIds];
if (
  coded.length !== expected.length ||
  expected.some((id) => !coded.some((unit) => unit.id === id))
)
  throw new Error("coded.json and the sample differ");
for (const word of Object.keys(lexicon))
  if (!coded.some((unit) => wordsOf(unit.skeleton, "middle").has(word)))
    throw new Error(`lexicon.json has "${word}", which no rule uses`);
const byId = new Map(coded.map((unit) => [unit.id, unit]));
const codedSample = sampleIds.map((id) => byId.get(id)!);

// ---- The Surface vocabulary, read from the published records ----

/** Facts of a casting, which the contract keeps in a rule's header. */
const header = [
  "castingTime",
  "range",
  "components",
  "school",
  "level",
  "ritual",
];
/** Names, texts and references. */
const metadata =
  /^(holeId|id|label|m|displayName|name|description|examples|sound|choiceKey|limitGroup|\w*[uU]nitId|\w*Ids?|unit|axis)$/;
const categories: Readonly<Record<string, readonly string[]>> = {
  trigger: [
    "trigger",
    "triggers",
    "earlyEnd",
    "revertTriggers",
    "onEvent",
    "events",
    "repeatAttack",
    "abilityCheckTrigger",
    "triggerOccurrence",
  ],
  operation: [
    "effect",
    "effects",
    "onFail",
    "onHit",
    "onSuccess",
    "onMiss",
    "onPass",
    "onFailure",
    "onFailAgain",
    "onEnd",
    "grants",
    "grant",
    "phases",
    "initialPhase",
    "next",
    "continue",
    "fallback",
    "operations",
    "modifiers",
    "speed",
    "speeds",
    "movement",
    "healing",
    "damage",
    "turnBehavior",
    "additions",
    "followUpAttack",
    "reroll",
    "abilityCheck",
    "initiative",
    "change",
    "exhaustion",
    "expulsion",
    "battleExecution",
    "melee",
    "ranged",
    "authoredConditionalMechanics",
  ],
  condition: [
    "condition",
    "predicate",
    "predicates",
    "when",
    "appliesIf",
    "requires",
    "precondition",
    "eligibility",
    "autoSuccessIfTarget",
    "restriction",
    "suppressedBy",
    "requiredActiveFeature",
    "creatureSizeFilter",
    "saveAbilityFilter",
    "weaponFilter",
    "damageSourceFilter",
    "abilityFilter",
    "skillFilter",
    "activationFilter",
    "attackWeapon",
    "eligibleWeapons",
    "allowedObscurement",
  ],
  amount: [
    "amount",
    "delta",
    "dc",
    "effectSaveDc",
    "count",
    "cap",
    "formula",
    "bonus",
    "dice",
    "die",
    "dieSize",
    "damageDie",
    "feet",
    "reduction",
    "pool",
    "points",
    "radiusFeet",
    "hp",
    "ac",
    "attackBonus",
    "attackRollBonus",
    "distance",
    "choiceCount",
    "combinedLevelCap",
    "maxChallengeRating",
    "attackLimit",
  ],
  duration: [
    "duration",
    "lifecycle",
    "expiresOn",
    "base",
    "createdSlotExpiry",
    "permanentAfter",
  ],
  target: [
    "attachment",
    "value",
    "shape",
    "targetShape",
    "origin",
    "placement",
    "target",
    "targetSelection",
    "anchor",
    "area",
    "destination",
    "creature",
    "object",
    "surface",
    "relativePosition",
    "closeableObject",
  ],
  cost: [
    "cost",
    "activationCost",
    "commandCost",
    "spend",
    "spends",
    "spendOptions",
    "usageLimit",
    "resetCadence",
    "resource",
    "recovers",
    "gain",
    "limit",
    "limits",
    "from",
    "to",
  ],
};
const categoryOf = new Map(
  Object.entries(categories).flatMap(([category, keys]) =>
    keys.map((key) => [key, category] as const),
  ),
);

/** `coarse`: discriminators. `middle`: discriminators in their place. `fine`: also each closed literal and flag. */
function surfaceWords(mechanics: unknown, level: Level): ReadonlySet<string> {
  const found = new Set<string>();
  const walk = (value: unknown, key: string): void => {
    if (Array.isArray(value)) {
      for (const item of value)
        if (typeof item === "string") literal(item, key);
        else walk(item, key);
      return;
    }
    if (typeof value !== "object" || value === null) return;
    for (const [name, inner] of Object.entries(value)) {
      if (header.includes(name)) continue;
      if ((name === "kind" || name === "family") && typeof inner === "string") {
        const place =
          name === "family" ? "family" : (categoryOf.get(key) ?? "other");
        found.add(level === "coarse" ? inner : `${place}:${inner}`);
      } else if (typeof inner === "string") literal(inner, name);
      else if (typeof inner === "boolean") literal(String(inner), name);
      else walk(inner, name);
    }
  };
  const literal = (value: string, key: string): void => {
    if (level === "fine" && !metadata.test(key))
      found.add(`${key}=${value.slice(0, 40)}`);
  };
  walk(mechanics, "mechanics");
  return found;
}

// ---- Counting ----

const count = (sets: readonly ReadonlySet<string>[]) => {
  const uses = new Map<string, number>();
  for (const set of sets)
    for (const word of set) uses.set(word, (uses.get(word) ?? 0) + 1);
  return uses;
};
const once = (uses: ReadonlyMap<string, number>) =>
  [...uses.values()].filter((n) => n === 1).length;
const percent = (part: number, whole: number) =>
  `${Math.round((100 * part) / whole)}%`;

type Point = Readonly<{
  n: number;
  words: number;
  low: number;
  high: number;
  once: number;
}>;
const orders = 200;
/** Mean over 200 random orders, with the 5th and 95th percentile. */
function curve(
  sets: readonly ReadonlySet<string>[],
  at: readonly number[],
): readonly Point[] {
  const next = random(1349);
  const seen = at.map(() => ({ words: [] as number[], once: [] as number[] }));
  for (let order = 0; order < orders; order++) {
    const uses = new Map<string, number>();
    shuffled(sets, next).forEach((set, i) => {
      for (const word of set) uses.set(word, (uses.get(word) ?? 0) + 1);
      const slot = at.indexOf(i + 1);
      if (slot < 0) return;
      seen[slot]!.words.push(uses.size);
      seen[slot]!.once.push(once(uses) / uses.size);
    });
  }
  const mean = (list: readonly number[]) =>
    list.reduce((sum, value) => sum + value, 0) / list.length;
  return at.map((n, i) => {
    const words = [...seen[i]!.words].sort((a, b) => a - b);
    return {
      n,
      words: mean(words),
      low: words[Math.floor(0.05 * orders)]!,
      high: words[Math.floor(0.95 * orders)]!,
      once: mean(seen[i]!.once),
    };
  });
}

const withRecord = codedSample.filter(
  (unit) => early.find((candidate) => candidate.id === unit.id)?.mechanics,
);
const recordOf = (id: string) =>
  early.find((unit) => unit.id === id)!.mechanics;
const frameRecords = frame.filter((unit) => unit.mechanics !== undefined);

const round = (value: number) => value.toFixed(0);
function printCurve(
  title: string,
  sets: readonly ReadonlySet<string>[],
  at: readonly number[],
): readonly Point[] {
  const points = curve(sets, at);
  console.log(`\n${title}`);
  console.log(
    "rules\twords\t5-95%\tnew per rule since the row above\tused once",
  );
  points.forEach((point, i) => {
    const before = points[i - 1] ?? { n: 0, words: 0 };
    console.log(
      [
        point.n,
        round(point.words),
        `${point.low}-${point.high}`,
        ((point.words - before.words) / (point.n - before.n)).toFixed(1),
        percent(point.once, 1),
      ].join("\t"),
    );
  });
  return points;
}

/** Continues the straight line through the last half of the curve on log paper. */
function slope(sets: readonly ReadonlySet<string>[]): number {
  const n = sets.length;
  const half = Math.round(n / 2);
  const [a, b] = curve(sets, [half, n]);
  return Math.log(b!.words / a!.words) / Math.log(n / half);
}
/** Chao's lower bound for the number of words, from those used once and twice. */
function chao(uses: ReadonlyMap<string, number>, n: number): number {
  const twice = [...uses.values()].filter((value) => value === 2).length;
  const single = once(uses);
  return (
    uses.size + (((n - 1) / n) * (single * (single - 1))) / (2 * (twice + 1))
  );
}

const command = process.argv[2] ?? "all";
const show = (name: string) => command === "all" || command === name;

if (show("words")) {
  console.log("== Words of the contract, by place (all 83 rules, middle) ==");
  const uses = count(coded.map((unit) => wordsOf(unit.skeleton, "middle")));
  for (const place of places) {
    const own = [...uses].filter(([word]) => word.startsWith(`${place}:`));
    const single = own.filter(([, n]) => n === 1).length;
    const isNew = own.filter(([word]) => !lexicon[word]!.prototype).length;
    console.log(
      `${place}\t${own.length} words\t${isNew} not in the prototype\t${single} used once`,
    );
  }
  for (const level of levels) {
    const all = count(coded.map((unit) => wordsOf(unit.skeleton, level)));
    console.log(
      `${level}\t${all.size} words\t${once(all)} used once (${percent(once(all), all.size)})`,
    );
  }
  for (const level of levels)
    console.log(
      `the twenty written rules alone, ${level}: ${count(written.map((id) => wordsOf(byId.get(id)!.skeleton, level))).size}`,
    );
  const laws = count(coded.map((unit) => new Set(unit.laws)));
  console.log(
    `laws of Core\t${laws.size}\t${once(laws)} met once\t${coded.filter((u) => u.laws.length > 0).length} rules need one`,
  );
  const beyond = coded.filter((unit) => unit.beyond.length > 0);
  console.log(`beyond the five kinds: ${beyond.map((u) => u.id).join(", ")}`);
  const kindUses = (pattern: RegExp) =>
    coded.filter((unit) => pattern.test(unit.skeleton)).length;
  console.log(
    `rules with give ${kindUses(/\bgive:/)}, before ${kindUses(/\bbefore\b/)}, change ${kindUses(/\bchange:/)}, after ${kindUses(/\bafter\b/)}, end ${kindUses(/\bend\b/)}, an option ${kindUses(/give:option/)}`,
  );
  console.log(
    `random rules with an option: ${codedSample.filter((unit) => unit.skeleton.includes("give:option")).length}. Rules that leave out a sentence: ${coded.filter((unit) => unit.omits.length > 0).length}`,
  );
  const noNew = coded.filter((unit) =>
    [...wordsOf(unit.skeleton, "middle")].every(
      (word) => lexicon[word]!.prototype,
    ),
  );
  console.log(
    `rules the prototype's words can say: ${noNew.length} (${noNew.map((u) => u.id).join(", ")})`,
  );

  const common = [...uses]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([word]) => word);
  const total = [...uses.values()].reduce((sum, n) => sum + n, 0);
  const covered = common.reduce((sum, word) => sum + uses.get(word)!, 0);
  const whole = coded.filter((unit) =>
    [...wordsOf(unit.skeleton, "middle")].every((word) =>
      common.includes(word),
    ),
  );
  console.log(
    `the 30 commonest words are ${percent(covered, total)} of all uses and say ${whole.length} rules completely`,
  );

  console.log("\n== Words of the Surface, whole frame of the catalog ==");
  const all = frameRecords.map((unit) =>
    surfaceWords(unit.mechanics, "middle"),
  );
  const surfaceUses = count(all);
  for (const category of ["family", ...Object.keys(categories), "other"]) {
    const own = [...surfaceUses].filter(([w]) => w.startsWith(`${category}:`));
    const top = [...own]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([word, n]) => `${word.slice(category.length + 1)} ${n}`);
    console.log(
      `${category}\t${own.length} words\t${own.filter(([, n]) => n === 1).length} used once\t${top.join(", ")}`,
    );
  }
  for (const level of levels) {
    const sets = frameRecords.map((u) => surfaceWords(u.mechanics, level));
    const total = count(sets);
    console.log(
      `${level}\t${total.size} words in ${sets.length} Units\t${once(total)} used once (${percent(once(total), total.size)})`,
    );
  }
}

if (show("curve")) {
  const at = [5, 10, 20, 30, 40, 50, codedSample.length];
  for (const level of levels)
    printCurve(
      `Contract, ${codedSample.length} random rules, ${level}`,
      codedSample.map((unit) => wordsOf(unit.skeleton, level)),
      at,
    );
  printCurve(
    "Contract, random rules and the twenty written ones, middle",
    coded.map((unit) => wordsOf(unit.skeleton, "middle")),
    [5, 10, 20, 30, 40, 50, 63, coded.length],
  );
  printCurve(
    `Laws of Core, ${codedSample.length} random rules`,
    codedSample.map((unit) => new Set(unit.laws)),
    at,
  );
  console.log("\nWords by place, random rules, middle\nplace\t20\t40\t63");
  for (const place of places) {
    const sets = codedSample.map(
      (unit) =>
        new Set(
          [...wordsOf(unit.skeleton, "middle")].filter((word) =>
            word.startsWith(`${place}:`),
          ),
        ),
    );
    const points = curve(sets, [20, 40, codedSample.length]);
    console.log(
      [place, ...points.map((point) => round(point.words))].join("\t"),
    );
  }
  const same = withRecord.length;
  const whole = frameRecords.length;
  console.log(
    `\nThe same ${same} Units in both vocabularies, then the Surface for all ${whole}`,
  );
  for (const level of levels) {
    const contract = withRecord.map((unit) => wordsOf(unit.skeleton, level));
    const surface = withRecord.map((unit) =>
      surfaceWords(recordOf(unit.id), level),
    );
    printCurve(`Contract, same Units, ${level}`, contract, [10, 20, 40, same]);
    printCurve(`Surface, same Units, ${level}`, surface, [10, 20, 40, same]);
    const full = printCurve(
      `Surface, whole frame, ${level}`,
      frameRecords.map((unit) => surfaceWords(unit.mechanics, level)),
      [10, 20, 40, same, 100, 150, 200, whole],
    );
    const truth = full.at(-1)!.words;
    const straight = (sets: readonly ReadonlySet<string>[]) =>
      count(sets).size * (whole / same) ** slope(sets);
    console.log(
      `forecast for ${whole} Units, ${level}: Surface by line ${round(straight(surface))}, by Chao ${round(chao(count(surface), same))}, really ${round(truth)}`,
    );
    console.log(
      `  contract by line ${round(straight(contract))}, by line and corrected as the Surface needs ${round((straight(contract) * truth) / straight(surface))}, by Chao ${round(chao(count(contract), same))}, by the Surface's own growth ${round((count(contract).size * truth) / count(surface).size)}`,
    );
  }
}

if (show("plot")) {
  const bar = (label: string, points: readonly Point[]) => {
    console.log(`\n${label}`);
    for (const point of points)
      console.log(
        `${String(point.n).padStart(4)} ${"#".repeat(Math.round(point.words / 10))} ${round(point.words)}`,
      );
  };
  bar(
    "Contract, random rules",
    curve(
      codedSample.map((unit) => wordsOf(unit.skeleton, "middle")),
      [10, 20, 30, 40, 50, codedSample.length],
    ),
  );
  bar(
    "Surface, every Unit of the frame that has a record",
    curve(
      frameRecords.map((unit) => surfaceWords(unit.mechanics, "middle")),
      [10, 20, 30, 40, 50, 63, 100, 150, 200, frameRecords.length],
    ),
  );
}

if (show("alone")) {
  const uses = count(coded.map((unit) => wordsOf(unit.skeleton, "middle")));
  const others = readJson(join(here, "second-users.json")).words as Record<
    string,
    string | null
  >;
  const alone = [...uses].filter(([, n]) => n === 1).map(([word]) => word);
  const user = (word: string) =>
    coded.find((unit) => wordsOf(unit.skeleton, "middle").has(word))!.id;
  if (alone.sort().join() !== Object.keys(others).sort().join())
    throw new Error("second-users.json does not match the words used once");
  for (const [word, other] of Object.entries(others))
    if (
      other !== null &&
      (other === user(word) || !frame.some((unit) => unit.id === other))
    )
      throw new Error(`${word}: ${other} is not another Unit of the frame`);
  const none = alone.filter((word) => others[word] === null);
  const inSample = none.filter((word) => sampleIds.includes(user(word)));
  console.log(
    `\n== Words that one coded rule uses: ${alone.length}. No other Unit of the frame was found for ${none.length} ==`,
  );
  console.log(none.map((word) => `${word} (${user(word)})`).join(", "));
  const owners = (words: readonly string[]) =>
    codedSample.filter((unit) =>
      [...wordsOf(unit.skeleton, "middle")].some((word) =>
        words.includes(word),
      ),
    ).length;
  const sampleUses = count(
    codedSample.map((unit) => wordsOf(unit.skeleton, "middle")),
  );
  console.log(
    `of the ${sampleIds.length} random rules, ${owners([...sampleUses].filter(([, n]) => n === 1).map(([word]) => word))} have a word that no other of them uses, and ${owners(none)} have one that no other Unit of the frame uses`,
  );
  console.log(
    `${inSample.length} of them belong to the ${sampleIds.length} random rules, so about ${round((inSample.length / sampleIds.length) * frame.length)} in the whole frame of ${frame.length}`,
  );
}

if (show("units")) {
  const uses = count(coded.map((unit) => wordsOf(unit.skeleton, "middle")));
  for (const unit of coded) {
    const own = [...wordsOf(unit.skeleton, "middle")];
    const missing = own.filter((word) => !lexicon[word]!.prototype);
    const alone = own.filter((word) => uses.get(word) === 1);
    console.log(
      `${unit.id}\t${own.length} words\t${missing.length} missing\t${alone.length} alone: ${alone.join(" ")}`,
    );
  }
}

if (show("stability") && existsSync(join(here, "recoded.json"))) {
  const second = readCoded("recoded.json");
  console.log("\n== The same author, twice ==");
  for (const level of levels) {
    let shared = 0;
    let union = 0;
    for (const unit of second) {
      const a = wordsOf(byId.get(unit.id)!.skeleton, level);
      const b = wordsOf(unit.skeleton, level);
      const both = [...a].filter((word) => b.has(word)).length;
      shared += both;
      union += a.size + b.size - both;
      if (level === "middle") {
        const onlyA = [...a].filter((word) => !b.has(word));
        const onlyB = [...b].filter((word) => !a.has(word));
        console.log(
          `${unit.id}\t${both} of ${a.size + b.size - both}\tfirst only: ${onlyA.join(" ")}\tsecond only: ${onlyB.join(" ")}`,
        );
      }
    }
    const firstTotal = count(
      second.map((u) => wordsOf(byId.get(u.id)!.skeleton, level)),
    ).size;
    const secondTotal = count(
      second.map((u) => wordsOf(u.skeleton, level)),
    ).size;
    console.log(
      `${level}\tagreement ${percent(shared, union)}\tdistinct words ${firstTotal} then ${secondTotal}`,
    );
  }
}

/** The fifteen rules of the second pass, drawn apart from the sample. */
if (command === "again")
  console.log(shuffled(sampleIds, random(2026)).slice(0, 15).join(" "));
