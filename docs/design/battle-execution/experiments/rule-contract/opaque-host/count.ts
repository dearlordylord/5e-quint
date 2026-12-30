// The corrected count. What the splitter does with all 91 is computed. The
// verdicts are read by hand (verdicts.json), and only ten Units were played.
import { Result } from "effect";
import { readFileSync } from "node:fs";

import { registeredSpellProcedureDeclarations } from "../../../../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/registry.ts";
import { projectSpellDefinitionRuleFacts } from "../../../../../../packages/battle-runtime/src/procedure-admission/spell-definition-rule-facts.ts";
import { battleUnitSupportProfilesForUnit } from "../../../../../../packages/battle-runtime/src/unit-feature-support.ts";
import { compileRecord } from "../from-surface/compile";
import { catalog, unitOf } from "../from-surface/records";
import { pool } from "./draw";
import { split } from "./split";
import type { Tells, Words } from "./host";
import { units as played } from "./units";
import { placeName } from "./words";

const { units, pieces } = JSON.parse(
  readFileSync(new URL("verdicts.json", import.meta.url), "utf8"),
) as {
  units: Record<string, Record<string, string>>;
  pieces: Record<string, { holds: boolean | "open"; units: string[] }>;
};
const share = (count: number, of = catalog.length) =>
  `${count} of ${of}, ${Math.round((100 * count) / of)}%`;

// ---- What the splitter does with the 91 ----

/** Done at once. Everything else that isn't damage lasts for a time. */
const AT_ONCE = [
  ...["heal_hp", "grant_temp_hp", "remove_condition", "teleport"],
  ...["revive_dead_creature", "make_stable", "force_move"],
  ...["push_unsecured_objects", "audible"],
];
const tells = ({ kind, condition }: Words): Tells =>
  kind === "damage"
    ? { damage: true }
    : AT_ONCE.includes(kind) || condition === "prone"
      ? {}
      : { lasts: true };
const read = pool.filter((id) => compileRecord(unitOf(id)).rule);
const carried = new Map(pool.map((id) => [id, split(unitOf(id), tells)]));
const noPlace = pool.filter((id) => !carried.get(id)!.rule);
console.log(`${pool.length} Units supposedly need nothing new.`);
console.log(`  ${read.length} of them Core can read whole.`);
console.log(
  `  ${pool.length - read.length - noPlace.length} split without another word of Core.`,
);
console.log(`  ${noPlace.length} find no place: ${noPlace.join(", ")}`);

// ---- Color Spray and Shield say the same and mean something else ----

const lasts = (id: string) =>
  /"lasts":\{"kind":"(\w+)"/.exec(JSON.stringify(carried.get(id)!.rule))![1];
console.log(
  `  Color Spray lasts ${lasts("color_spray")}, Shield ${lasts("shield")}`,
);

// ---- The verdicts ----

const against = Object.values(units).flatMap((group) => Object.keys(group));
const wrong = against.filter((id) => !pool.includes(id) || !unitOf(id));
if (wrong.length || new Set(against).size !== against.length)
  throw new Error(`Not once in the pool: ${wrong}`);
for (const [why, group] of Object.entries(units))
  console.log(
    `  ${Object.keys(group).length}: ${why}: ${Object.keys(group).join(", ")}`,
  );
const holding = pool.length - against.length;
console.log(`So ${share(holding)} hold.`);
const ofPieces = Object.values(pieces);
const more = ofPieces.flatMap(({ units }) => units);
console.log(
  `Of the ${ofPieces.length} pieces ${ofPieces.filter(({ holds }) => holds === true).length} hold, ${ofPieces.filter(({ holds }) => holds === "open").length} is open. They bring ${more.length} Units and not 25, so ${share(holding + more.length)}.`,
);

// ---- What the host has to own ----

const kinds = new Map<string, string[]>();
for (const id of pool)
  for (const words of new Set(
    carried.get(id)!.unread.map((one) => placeName(one)),
  ))
    kinds.set(words, [...(kinds.get(words) ?? []), id]);
const withUnread = pool.filter((id) => carried.get(id)!.unread.length > 0);
const single = [...kinds.values()].filter((ids) => ids.length === 1).length;
console.log(
  `The host needs ${kinds.size} kinds of unread words for ${withUnread.length} Units, ${single} of them for one Unit.`,
);
/** As in from-surface/native.ts. */
function readersOf(id: string): readonly string[] {
  const unit: any = unitOf(id);
  if (unit.kind === "spell") {
    const source: any = {
      mechanics: unit.mechanics,
      spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(unit.mechanics),
    };
    return Object.entries(registeredSpellProcedureDeclarations()).flatMap(
      ([procedure, { admission }]: [string, any]) =>
        admission.kind === "authored" &&
        admission.admitMechanics(source).tag === "supported"
          ? [procedure]
          : [],
    );
  }
  const found: any = battleUnitSupportProfilesForUnit({
    unit,
    classLevels: (unit.className
      ? [{ className: unit.className, level: 5 }]
      : []) as never,
  });
  return Result.isFailure(found)
    ? []
    : found.success.map((one: any) =>
        typeof one === "string" ? one : one.kind,
      );
}
for (const [name, ids] of [
  ["the same Units", withUnread],
  ["all 91", pool],
] as const) {
  const readers = new Map(ids.map((id) => [id, readersOf(id)]));
  const some = ids.filter((id) => readers.get(id)!.length > 0);
  const distinct = new Set([...readers.values()].flat());
  console.log(
    `Native code has ${distinct.size} readers for ${some.length} of ${name === "all 91" ? name : `${ids.length} of them`}.`,
  );
}
console.log(`Played here: ${played.length} Units.`);
