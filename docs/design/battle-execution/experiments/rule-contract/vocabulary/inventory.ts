// Lists every published Unit of character levels 1 to 5, says which matter in
// battle, and draws the sample. Run: pnpm exec tsx inventory.ts [frame|sample|text ID...]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../../../../..");
const surface = join(root, "packages/surface");
const srd = join(root, ".references/srd-5.2.1");
export const readJson = (path: string) =>
  JSON.parse(readFileSync(path, "utf8")) as any;

export type Kind =
  | "spell"
  | "class_feature"
  | "species_trait"
  | "feat"
  | "mastery"
  | "condition";
export type Unit = Readonly<{
  id: string;
  name: string;
  kind: Kind;
  /** Character level at which it first appears. */
  level: number;
  at: string;
  /** The record in packages/surface. A condition has none. */
  mechanics: unknown;
}>;

const files = new Map<string, readonly string[]>();
function linesOf(file: string): readonly string[] {
  const known = files.get(file);
  if (known) return known;
  const read = readFileSync(join(srd, file), "utf8").split("\n");
  files.set(file, read);
  return read;
}
const depth = (line: string) => /^(#+) /.exec(line)?.[1]?.length ?? 0;

/** From a heading to the line before the next heading of its rank. */
function section(file: string, title: string, after: string | undefined) {
  const lines = linesOf(file);
  const plain = (line: string) =>
    line.replace(/^#+ /, "").replace("’", "'").trim();
  const from = after
    ? lines.findIndex((line) => line.toLowerCase() === `## ${after}`)
    : 0;
  const start = lines.findIndex(
    (line, i) =>
      i >= from &&
      depth(line) > 0 &&
      plain(line) === title.replace("’", "'").trim(),
  );
  if (start < 0) throw new Error(`No heading "${title}" in ${file}`);
  let end = start + 1;
  // "Otherworldly Steed" is a stat block that the file ranks above its spell.
  while (
    end < lines.length &&
    (depth(lines[end]!) === 0 || depth(lines[end]!) > depth(lines[start]!))
  )
    end++;
  return `${file}:${start + 1}-${end}`;
}

/** The first place the record names, as file and lines. */
function locate(sectionText: string, className: string | undefined): string {
  const first = sectionText.split(";")[0]!.trim();
  const byLine = /^([\w-]+\.md):(\d+)(?:-(\d+))?/.exec(first);
  if (byLine) return `${byLine[1]}:${byLine[2]}-${byLine[3] ?? byLine[2]}`;
  const byName = /^([\w-]+\.md)#(.+)$/.exec(first);
  if (!byName) throw new Error(`Unreadable source "${sectionText}"`);
  return section(byName[1]!, byName[2]!, className);
}

export function textAt(at: string): string {
  const [, file, from, to] = /^(.+):(\d+)-(\d+)$/.exec(at)!;
  return linesOf(file!)
    .slice(Number(from) - 1, Number(to))
    .join("\n")
    .trim();
}

const spellLevelToCharacterLevel = [1, 1, 3, 5];
const featLevel: Record<string, number> = {
  origin: 1,
  fighting_style: 1,
  general: 4,
  epic_boon: 19,
};
function firstLevel(record: any): number | undefined {
  switch (record.kind) {
    case "spell":
      return spellLevelToCharacterLevel[record.mechanics.level];
    case "class_feature":
      return record.acquiredAtLevel;
    case "species_trait":
      return record.acquiredAtCharacterLevel ?? 1;
    case "feat":
      return featLevel[record.category];
    case "mastery":
      return 1;
    default:
      return undefined;
  }
}

const published = new Set<string>(
  readJson(join(surface, "src/surface/srd-unit-publication-membership.json"))
    .unitIds,
);
const records = readdirSync(join(surface, "content"))
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => readJson(join(surface, "content", name)))
  .filter((record) => typeof record.kind === "string");

const conditions: Unit[] = linesOf("rules-glossary.md").flatMap((line) => {
  const name = /^#### (.+) \[Condition\]$/.exec(line)?.[1];
  return name
    ? [
        {
          id: `condition_${name.toLowerCase()}`,
          name,
          kind: "condition" as const,
          level: 1,
          at: section("rules-glossary.md", `${name} [Condition]`, undefined),
          mechanics: undefined,
        },
      ]
    : [];
});

/** Every published Unit that first appears at character levels 1 to 5. */
export const early: readonly Unit[] = [
  ...records.flatMap((record): Unit[] => {
    const level = firstLevel(record);
    if (level === undefined || level > 5 || !published.has(record.id))
      return [];
    return [
      {
        id: record.id,
        name: record.name,
        kind: record.kind,
        level,
        at: locate(record.provenance.section, record.className),
        mechanics: record.mechanics,
      },
    ];
  }),
  ...conditions,
];

const leftOut = readJson(join(here, "left-out.json"));
const reasons = new Map<string, string>([
  ...[
    "grants_another_unit",
    "only_during_a_rest_or_study",
    "information_social_or_scenery",
  ].flatMap((reason) =>
    (leftOut[reason] as string[]).map((id) => [id, reason] as const),
  ),
  ...Object.keys(leftOut.same_text_as).map(
    (id) => [id, "same_text_as_another"] as const,
  ),
]);
for (const id of reasons.keys())
  if (!early.some((unit) => unit.id === id))
    throw new Error(`left-out.json names ${id}, which is not in the list`);

/** One entry for each different rule text that matters in battle. */
export const frame = early.filter((unit) => !reasons.has(unit.id));

/** The ten of the prototype and the ten of the second author. */
export const written = [
  "shield",
  "rogue_uncanny_dodge",
  "hold_person",
  "warding_bond",
  "mastery_graze",
  "mastery_push",
  "flaming_sphere",
  "hellish_rebuke",
  "bane",
  "magic_missile",
  "counterspell",
  "fireball",
  "fire_shield",
  "feather_fall",
  "mastery_nick",
  "feat_great_weapon_fighting",
  "feat_savage_attacker",
  "bless",
  "sanctuary",
  "orc_relentless_endurance",
];
/** Fire Shield is a level 4 spell, so it is written but not in the frame. */
export const fireShield: Unit = {
  id: "fire_shield",
  name: "Fire Shield",
  kind: "spell",
  level: 7,
  at: section("spells.md", "Fire Shield", undefined),
  mechanics: records.find((record) => record.id === "fire_shield")?.mechanics,
};

export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(items: readonly T[], next: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

export const kinds: readonly Kind[] = [
  "spell",
  "class_feature",
  "species_trait",
  "feat",
  "mastery",
  "condition",
];
const sampleSize = 60;
const atLeast = 3;
export function drawSample(): readonly Unit[] {
  const next = random(1349);
  const open = frame.filter((unit) => !written.includes(unit.id));
  return kinds.flatMap((kind) => {
    const stratum = open.filter((unit) => unit.kind === kind);
    const share = Math.round((sampleSize * stratum.length) / open.length);
    return shuffled(stratum, next).slice(0, Math.max(atLeast, share));
  });
}

const count = (units: readonly Unit[]) =>
  kinds
    .map((kind) => `${kind} ${units.filter((u) => u.kind === kind).length}`)
    .join(", ");

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command = "frame", ...ids] = process.argv.slice(2);
  if (command === "text") {
    const wanted = [...early, fireShield];
    for (const id of ids) {
      const unit = wanted.find((candidate) => candidate.id === id);
      if (!unit) throw new Error(`Unknown Unit ${id}`);
      console.log(`\n==== ${unit.id} ${unit.at}\n${textAt(unit.at)}`);
    }
  } else {
    const sample = drawSample();
    const unpublished = records.filter(
      (record) => (firstLevel(record) ?? 99) <= 5 && !published.has(record.id),
    );
    console.log(`levels 1-5: ${early.length} (${count(early)})`);
    for (const reason of new Set(reasons.values()))
      console.log(
        `left out, ${reason}: ${[...reasons.values()].filter((r) => r === reason).length}`,
      );
    console.log(`matter in battle: ${frame.length} (${count(frame)})`);
    console.log(
      `not published, so not listed: ${unpublished.map((r) => r.id).join(", ")}`,
    );
    console.log(`already written: ${written.length}`);
    console.log(`random sample: ${sample.length} (${count(sample)})`);
    if (command === "sample")
      for (const unit of sample) console.log(`${unit.id}\t${unit.at}`);
    if (command === "write") {
      const row = (unit: Unit) => ({
        id: unit.id,
        kind: unit.kind,
        level: unit.level,
        at: unit.at,
        battle: reasons.get(unit.id) ?? "yes",
      });
      writeFileSync(
        join(here, "inventory.json"),
        `${JSON.stringify({ units: early.map(row), sample: sample.map((unit) => unit.id) }, null, 1)}\n`,
      );
    }
  }
}
