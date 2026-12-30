// Fails if a character is not fully built, or a list of options does not say why
// each lawful option is there or absent. check.ts recomputes the numbers.
// Run from the repository root: pnpm exec tsx <this file> [folder of another version]
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { OptionReasons, Scene, Step } from "./types";

const here = dirname(fileURLToPath(import.meta.url));
const folder = resolve(process.argv[2] ?? here);
const load = (name: string) =>
  createRequire(import.meta.url)(join(folder, name));
const { cast, scenes } = load("fight.ts");
const { furtherCast, furtherScenes } = load("further-rules.ts");
const { quotes, rulings } = load("quotes.ts");
const reasons: Readonly<
  Record<string, Readonly<Record<string, OptionReasons>>>
> = existsSync(join(folder, "options.ts")) ? load("options.ts").options : {};
const allScenes: readonly Scene[] = [...scenes, ...furtherScenes];
const problems: string[] = [];

// ---- The names that the SRD gives ----

const srd = (file: string): string =>
  readFileSync(
    join(here, "../../../../../../.references/srd-5.2.1", file),
    "utf8",
  );
const headings = (text: string): readonly string[] =>
  [...text.matchAll(/^#{3,4} (.+)$/gm)].map(([, name = ""]) => name);
const [, origins = ""] = srd("character-origins.md").split(
  "### Background Descriptions",
);
const [backgroundText = "", speciesText = ""] = origins.split(
  "### Species Descriptions",
);
const backgrounds = headings(backgroundText);
const species = headings(speciesText);
const subclasses = new Map(
  [...srd("classes.md").matchAll(/^### (\w+) Subclass: (.+)$/gm)].map(
    ([, name = "", subclass = ""]) => [name, subclass],
  ),
);
const monsters = new Set(headings(srd("monsters-A-Z.md")));
const spells = new Set(headings(srd("spells.md")));

// ---- Every character ----

/** What is missing from a sheet. Its text names everything itself. */
function missing(build: string): readonly string[] {
  const block = /^Stat block ([^,:.]+)/.exec(build)?.[1];
  if (block !== undefined)
    return monsters.has(block) ? [] : [`a stat block called ${block}`];
  const found = new RegExp(
    `\\b(${[...subclasses.keys()].join("|")}) (\\d+)(?: \\((\\w+))?`,
  ).exec(build);
  if (found === null) return ["class and level", "species", "background"];
  const [, name = "", level, subclass] = found;
  const lacks: string[] = [];
  if (!species.some((one) => build.slice(0, found.index) === `${one} `))
    lacks.push("species");
  if (!backgrounds.some((one) => build.includes(`${one} background`)))
    lacks.push("background");
  const isNamed =
    subclass !== undefined && subclasses.get(name)?.startsWith(subclass);
  if (Number(level) >= 3 && !isNamed) lacks.push("subclass");
  return lacks;
}

type Sheet = string | Readonly<{ build?: string }>;
const buildOf = (sheet: Sheet | undefined): string | undefined =>
  typeof sheet === "string" ? sheet : sheet?.build;
/** The fight also keeps the initiative and the positions beside its sheets. */
const NO_SHEET = ["initiative", "positions"];
for (const [part, sheets] of Object.entries({ cast, furtherCast }))
  for (const [id, sheet] of Object.entries(sheets as Record<string, Sheet>)) {
    if (NO_SHEET.includes(id)) continue;
    const build = buildOf(sheet) ?? "";
    for (const lack of missing(build))
      problems.push(`${part}.${id} lacks ${lack}`);
  }

const inStep = (step: Step): readonly string[] =>
  [
    "by" in step ? step.by : undefined,
    "to" in step ? step.to : undefined,
    "target" in step ? step.target : undefined,
    "decider" in step ? step.decider : undefined,
  ].filter((id) => id !== undefined);
const inScene = ({ start, steps }: Scene): ReadonlySet<string> =>
  new Set([
    ...Object.keys(start)
      .filter((key) => !key.startsWith("effect."))
      .map((key) => key.split(".")[0] ?? ""),
    ...steps.flatMap(inStep),
  ]);
for (const scene of allScenes)
  for (const id of inScene(scene))
    if (
      buildOf(
        (furtherScenes.includes(scene) && furtherCast[id]) || cast[id],
      ) === undefined
    )
      problems.push(`${scene.id}: ${id} has no sheet`);

// ---- Every list of options ----

const isSpell = (option: string): boolean =>
  spells.has(
    option
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (first) => first.toUpperCase()),
  );
let lists = 0;
for (const { id, steps } of allScenes) {
  const given = reasons[id] ?? {};
  const choices = steps.filter((step) => step.step === "choice");
  for (const name of Object.keys(given))
    if (!choices.some((step) => step.id === name))
      problems.push(`${id}: reasons for ${name}, which is not a choice`);
  for (const step of choices) {
    lists += 1;
    const at = `${id} at ${step.id}`;
    const why = given[step.id];
    if (why === undefined) {
      problems.push(
        `${at}: no reason for ${step.legal.join(" | ")}, or for what is absent`,
      );
      continue;
    }
    for (const option of step.legal)
      if (!(option in why.offered))
        problems.push(`${at}: no reason for ${option}`);
    for (const option of Object.keys(why.offered))
      if (!step.legal.includes(option))
        problems.push(`${at}: ${option} is not offered`);
    for (const option of Object.keys(why.absent))
      if (step.legal.includes(option))
        problems.push(`${at}: ${option} is not absent`);
    if (Object.keys(why.absent).length === 0)
      problems.push(`${at}: nothing says why the list ends there`);
    const all = Object.entries({ ...why.offered, ...why.absent });
    for (const [option, { by, so }] of all)
      if (!(by in quotes || by in rulings) || so.trim() === "")
        problems.push(
          `${at}: the reason for ${option} names no rule or says nothing`,
        );
    // A spell may have a second way to be paid for.
    if (
      step.legal.includes("decline") &&
      step.legal.some(isSpell) &&
      !all.some(([, { so }]) => /\bslots?\b/.test(so))
    )
      problems.push(`${at}: nothing says which slots could cast the spell`);
  }
}

if (problems.length > 0) {
  console.error(problems.map((problem) => `FAIL ${problem}`).join("\n"));
  process.exitCode = 1;
} else
  console.log(
    `Every character in ${allScenes.length} scenes is fully built, and ${lists} lists of options say why.`,
  );
