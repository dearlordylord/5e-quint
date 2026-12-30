// How much of the published battle catalog of levels 1 to 5 the compilers cover,
// and what each further piece would add.
//   curve.ts           the numbers of the README
//   curve.ts pieces    every missing piece with its class and its Units
//   curve.ts units     every Unit with what it lacks
import { join } from "node:path";

import { compileRecord } from "./compile";
import { ruleOf } from "./publish";
import {
  catalog,
  conditions,
  here,
  readJson,
  thirtyOne,
  unitOf,
} from "./records";

const classes = Object.entries(readJson(join(here, "classes.json")))
  .filter(([name]) => name !== "about")
  .flatMap(([name, { words }]: [string, any]) =>
    (words as string[]).map((word) => ({ name, word })),
  );
/** The class of a missing piece, by the most exact entry. */
function classOf(piece: string): string {
  const fitting = classes
    .filter(({ word }) =>
      word.endsWith("*") ? piece.startsWith(word.slice(0, -1)) : piece === word,
    )
    .toSorted(
      (one, other) =>
        Number(one.word.endsWith("*")) - Number(other.word.endsWith("*")) ||
        other.word.length - one.word.length,
    );
  if (!fitting[0]) throw new Error(`No class for ${piece}`);
  return fitting[0].name;
}
type Lacks = ReadonlyMap<string, ReadonlySet<string>>;
function lacksOf(second: boolean): Lacks {
  return new Map(
    catalog.map((id) => {
      const { rule, needs } = compileRecord(unitOf(id), second);
      // What compiles must also decode as a rule of the prototype.
      if (rule) ruleOf(unitOf(id), second);
      return [id, new Set(needs)];
    }),
  );
}
const only = (lacks: Lacks, kept: (piece: string) => boolean): Lacks =>
  new Map(
    [...lacks].map(([id, pieces]) => [id, new Set([...pieces].filter(kept))]),
  );
const covered = (lacks: Lacks) =>
  [...lacks].filter(([, pieces]) => pieces.size === 0).map(([id]) => id);
const usersOf = (lacks: Lacks) => {
  const users = new Map<string, string[]>();
  for (const [id, pieces] of lacks)
    for (const piece of pieces)
      users.set(piece, [...(users.get(piece) ?? []), id]);
  return users;
};
type Step = Readonly<{
  added: readonly string[];
  pieces: number;
  units: number;
}>;
/**
 * Next come the pieces of the Unit that complete the most Units for each piece.
 * No order is known to be best at every point, so a smaller number may exist.
 */
function order(lacks: Lacks): readonly Step[] {
  const open = new Map([...lacks].map(([id, pieces]) => [id, new Set(pieces)]));
  const steps: Step[] = [];
  let pieces = 0;
  let units = 0;
  const settle = () => {
    for (const [id, left] of open)
      if (left.size === 0) {
        open.delete(id);
        units += 1;
      }
  };
  settle();
  steps.push({ added: [], pieces, units });
  while (open.size > 0) {
    const worth = (pieces: ReadonlySet<string>) =>
      [...open.values()].filter((left) => left.isSubsetOf(pieces)).length /
      pieces.size;
    const next = [...open.values()]
      .map((left) => ({ left, worth: worth(left) }))
      .reduce((best, one) => (one.worth > best.worth ? one : best)).left;
    const added = [...next];
    for (const left of open.values())
      for (const piece of added) left.delete(piece);
    pieces += added.length;
    settle();
    steps.push({ added, pieces, units });
  }
  return steps;
}
const piecesFor = (steps: readonly Step[], share: number) =>
  steps.find(({ units }) => units >= share * catalog.length)!.pieces;
function draw(title: string, steps: readonly Step[], every: number) {
  console.log(`\n${title}`);
  const last = steps.at(-1)!.pieces;
  for (let at = 0; at < last + every; at += every) {
    const { units } = steps.findLast(({ pieces }) => pieces <= at)!;
    const line = "#".repeat(Math.round(units / 5));
    console.log(`${String(Math.min(at, last)).padStart(4)} ${line} ${units}`);
  }
}

const first = lacksOf(false);
const second = lacksOf(true);
const [what = "numbers"] = process.argv.slice(2);
if (what === "pieces")
  for (const [piece, ids] of [...usersOf(second)].toSorted(
    ([, one], [, other]) => other.length - one.length,
  ))
    console.log(
      `${ids.length}\t${classOf(piece)}\t${piece}\t${ids.join(", ")}`,
    );
else if (what === "units")
  for (const [id, pieces] of second)
    console.log(
      `${id}\t${[...pieces].map((piece) => `${piece} (${classOf(piece)})`).join(", ") || "covered"}`,
    );
else {
  const words = (pass: boolean, ids: readonly string[]) =>
    new Set(ids.flatMap((id) => compileRecord(unitOf(id), pass).used));
  const isFamily = (word: string) => word.startsWith("family:");
  for (const [name, lacks, pass] of [
    ["for the 31", first, false],
    ["with all that the contract can say", second, true],
  ] as const) {
    const done = covered(lacks);
    const lost = done.filter((id) =>
      compileRecord(unitOf(id), pass).dropped.some(({ lost }) => lost),
    );
    // Only what a covered rule really uses is a compiler that has worked.
    const used = [
      ...words(pass, [
        ...done,
        ...thirtyOne.filter((id) => compileRecord(unitOf(id), pass).rule),
      ]),
    ];
    console.log(
      `compilers ${name}: ${used.filter(isFamily).length} families and ${used.filter((word) => !isFamily(word)).length} words cover ${done.length} of ${catalog.length} records, ${lost.length} of them without a part that matters`,
    );
    console.log(
      `  not among the 31: ${done.filter((id) => !thirtyOne.includes(id)).join(", ")}`,
    );
    console.log(
      `  open: ${usersOf(lacks).size} missing pieces, ${[...lacks.values()].filter(({ size }) => size === 1).length} Units lack one, ${[...lacks.values()].filter(({ size }) => size > 5).length} lack more than five`,
    );
  }
  console.log(
    `${conditions.length} conditions of the glossary have no record at all`,
  );
  const users = usersOf(second);
  console.log(
    `${[...users.values()].filter(({ length }) => length === 1).length} of ${users.size} pieces serve one Unit`,
  );
  const families = new Map<string, number>();
  for (const id of catalog) {
    const { family } = unitOf(id).mechanics;
    families.set(family, (families.get(family) ?? 0) + 1);
  }
  const known = words(true, catalog);
  const left = [...families].filter(([name]) => !known.has(`family:${name}`));
  console.log(
    `${families.size} families, ${left.length} without a compiler, which hold ${left.reduce((sum, [, count]) => sum + count, 0)} Units`,
  );

  console.log(
    `  they hold ${left
      .map(([name, count]) => ({ name, count }))
      .toSorted((one, other) => other.count - one.count)
      .slice(0, 4)
      .map(({ name, count }) => `${name} ${count}`)
      .join(", ")}, and so on`,
  );

  const all = order(second);
  draw("Units covered after so many further pieces, all pieces", all, 40);
  const kinds = ["law", "host", "value", "sheet", "surface"];
  console.log("\nclass     pieces  one Unit  Units that lack one");
  for (const kind of kinds) {
    const own = [...users].filter(([piece]) => classOf(piece) === kind);
    const units = new Set(own.flatMap(([, ids]) => ids));
    console.log(
      `${kind.padEnd(8)} ${String(own.length).padStart(7)} ${String(own.filter(([, ids]) => ids.length === 1).length).padStart(9)} ${String(units.size).padStart(9)}`,
    );
  }
  const laws = order(
    only(second, (piece) => ["law", "surface"].includes(classOf(piece))),
  );
  draw(
    "Units covered if host, value and sheet pieces are handed on unread",
    laws,
    20,
  );
  for (const [name, steps] of [
    ["all pieces", all],
    ["laws only", laws],
  ] as const)
    console.log(
      `${name}: ${[0.25, 0.5, 0.75, 0.9, 1].map((share) => `${share * 100}% after ${piecesFor(steps, share)}`).join(", ")}`,
    );
  for (const [title, steps] of [
    ["The first twenty steps, all pieces", all],
    ["The first twelve steps, laws only", laws],
  ] as const) {
    console.log(`\n${title}`);
    let before = steps[0]!.units;
    const shown = steps === all ? 21 : 13;
    for (const { added, units } of steps.slice(1, shown)) {
      console.log(
        `  +${units - before} for ${added.length}: ${added.join(", ")}`,
      );
      before = units;
    }
  }
  console.log("\nThe pieces that most Units lack");
  for (const [piece, ids] of [...users]
    .toSorted(([, one], [, other]) => other.length - one.length)
    .slice(0, 20)) {
    const alone = ids.filter((id) => second.get(id)!.size === 1).length;
    console.log(
      `  ${String(ids.length).padStart(3)} lack it, alone it adds ${alone}  ${piece} (${classOf(piece)})`,
    );
  }
}
