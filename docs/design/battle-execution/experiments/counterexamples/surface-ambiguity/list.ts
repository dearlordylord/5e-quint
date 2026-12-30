// Every battle Unit of levels 1 to 5 whose record may be misread or says too
// little: class of the gap, SRD sentence with its line, and native reader.
// Run: pnpm exec tsx list.ts [levels, such as 1-3]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Result } from "effect";

import { registeredSpellProcedureDeclarations } from "../../../../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/registry.ts";
import { projectSpellDefinitionRuleFacts } from "../../../../../../packages/battle-runtime/src/procedure-admission/spell-definition-rule-facts.ts";
import { battleUnitSupportProfilesForUnit } from "../../../../../../packages/battle-runtime/src/unit-feature-support.ts";
import {
  catalog,
  levelOf,
  unitOf,
} from "../../rule-contract/from-surface/records.ts";
import {
  early,
  fireShield,
  textAt,
} from "../../rule-contract/vocabulary/inventory.ts";

type Claim = Readonly<{
  quote: string;
  probe?: string;
  word?: string;
  says?: string;
}>;
const here = dirname(fileURLToPath(import.meta.url));
const { about: _, ...gaps } = JSON.parse(
  readFileSync(join(here, "gaps.json"), "utf8"),
) as { about: string } & Record<string, Record<string, readonly Claim[]>>;
const [from, to] = (process.argv[2] ?? "1-5").split("-").map(Number) as [
  number,
  number,
];
const placeOf = new Map(
  [...early, fireShield].map(({ id, at }) => [id, at] as const),
);
const plain = (text: string) =>
  text.replaceAll("’", "'").replaceAll("\n", " ").replaceAll("_", "");

function readersOf(id: string): readonly string[] {
  const unit = unitOf(id) as any;
  if (unit.kind === "spell") {
    const source = {
      mechanics: unit.mechanics,
      spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(unit.mechanics),
    } as any;
    return Object.entries(registeredSpellProcedureDeclarations()).flatMap(
      ([procedure, { admission }]: [string, any]) =>
        admission.kind === "authored" &&
        admission.admitMechanics(source).tag === "supported"
          ? [procedure]
          : [],
    );
  }
  const profiles = battleUnitSupportProfilesForUnit({
    unit,
    classLevels: (unit.className
      ? [{ className: unit.className, level: 5 }]
      : []) as never,
  });
  return Result.isFailure(profiles)
    ? []
    : profiles.success.map((profile: any) =>
        typeof profile === "string" ? profile : profile.kind,
      );
}

let wrong = 0;
const fail = (message: string) => {
  wrong += 1;
  console.log(`FAIL ${message}`);
};
const counts = new Map<string, number>();
for (const [gap, units] of Object.entries(gaps)) {
  console.log(`\n${gap}`);
  const rows = Object.entries(units)
    .map(([id, claims]) => ({ id, claims, level: levelOf(id) }))
    .filter(({ level }) => level >= from && level <= to)
    .toSorted((one, other) => one.level - other.level);
  counts.set(gap, rows.length);
  for (const { id, claims, level } of rows) {
    const place = placeOf.get(id)!;
    const [file, lines] = place.split(":") as [string, string];
    const text = textAt(place);
    const record = JSON.stringify(unitOf(id).mechanics);
    console.log(
      `  ${level}  ${id}  [${readersOf(id).join(", ") || "no reader"}]`,
    );
    for (const { quote, probe, word, says } of claims) {
      const at = plain(text).indexOf(quote);
      if (at < 0) fail(`${id}: the text has no "${quote}"`);
      if (probe !== undefined && new RegExp(probe, "i").test(record))
        fail(`${id}: the record does hold /${probe}/`);
      if (word !== undefined && !record.includes(word))
        fail(`${id}: the record has no ${word}`);
      // Underscores are left out of the plain text, so count on the line itself.
      const line =
        Number(lines.split("-")[0]) +
        text
          .split("\n")
          .findIndex((one) => plain(one).includes(quote.slice(0, 25)));
      console.log(`       ${file}:${line} "${quote}"${says ? ` ${says}` : ""}`);
    }
  }
}
// Nothing with "you can see" may be missing above.
const sorted = new Set(
  Object.entries(gaps)
    .filter(([gap]) => gap.startsWith("sight") || gap === "no target to see")
    .flatMap(([, units]) => Object.keys(units)),
);
const sees = catalog.filter((id) =>
  /you can see/.test(textAt(placeOf.get(id)!).replaceAll("\n", " ")),
);
const held = (probe: RegExp) =>
  sees.filter((id) => probe.test(JSON.stringify(unitOf(id).mechanics)));
for (const id of sees)
  if (
    !sorted.has(id) &&
    !/isible|sight|seen/i.test(JSON.stringify(unitOf(id).mechanics))
  )
    fail(`${id} says "you can see" and stands in no class`);
console.log(
  `\n${[...counts].map(([gap, count]) => `${gap}: ${count}`).join("\n")}`,
);
console.log(
  `"you can see" stands in the text of ${sees.length} Units; facts.ts finds a word for it in ${held(/isible|sight|seen/i).length}, and with caster_can_see there are ${held(/isible|sight|seen|can_see/i).length}`,
);
if (wrong > 0) process.exitCode = 1;
