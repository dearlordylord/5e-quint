// Plays the compiled rules in place of the handwritten JSON, through the
// prototype's own Core and its unedited judge.
//   play.ts compare    each compiled rule beside the handwritten one
//   play.ts scenes     every scene of the prototype
//   play.ts orders     every order of installation
//   play.ts controls   one changed field must change the play
import { isDeepStrictEqual } from "node:util";

import * as core from "../prototype/core";
import type { Instance } from "../prototype/core";
import { own, ownScenes } from "../prototype/controls";
import { instancesIn, play, rulesIn } from "../prototype/frozen";
import {
  UNWRITTEN,
  furtherScenes,
  playable,
  scenes,
} from "../prototype/settings";
import { documents, placesIn } from "../prototype/table";
import { compileRecord } from "./compile";
import { idInPlay, ruleOf, withCompiled } from "./publish";
import {
  changedUnit,
  handwritten,
  neighbours,
  thirtyOne,
  unitOf,
} from "./records";
import type { Unit } from "./records";

const [what = "scenes"] = process.argv.slice(2);

let failed = 0;
const report = (problem: string | undefined, line: string) => {
  if (problem) failed += 1;
  console.log(problem ? `FAIL ${line}\n       ${problem}` : `ok   ${line}`);
};
const all = [...thirtyOne, ...Object.keys(neighbours)];
const compiled = all.filter((id) => compileRecord(unitOf(id)).rule);

// ---- Beside the handwritten rule ----

/** Every difference, as the path to it. */
function differences(ours: any, theirs: any, path = ""): string[] {
  if (isDeepStrictEqual(ours, theirs)) return [];
  const isPlain = (one: any) => typeof one === "object" && one !== null;
  if (!isPlain(ours) || !isPlain(theirs))
    return [
      `${path}: ${JSON.stringify(ours)}, by hand ${JSON.stringify(theirs)}`,
    ];
  return [...new Set([...Object.keys(ours), ...Object.keys(theirs)])].flatMap(
    (key) => differences(ours[key], theirs[key], `${path}/${key}`),
  );
}
function checkCompare() {
  for (const id of all) {
    const byHand = handwritten(id);
    const unit = unitOf(id);
    const { needs, dropped } = compileRecord(unit);
    if (needs.length > 0) {
      console.log(`${id}: refused, ${needs.join(", ")}`);
      continue;
    }
    const rule = ruleOf(unit)!;
    const part = ({ spell, statements }: any) => ({ spell, statements });
    const found = differences(
      JSON.parse(JSON.stringify(part(rule))),
      part(byHand),
    );
    const lost = dropped.filter(({ lost }) => lost).map(({ what }) => what);
    console.log(
      `${id}: ${found.length === 0 ? "the same statements" : "differs"}${lost.length > 0 ? `, without: ${lost.join(", ")}` : ""}`,
    );
    for (const line of found) console.log(`       ${line}`);
    if (byHand.omits.length > 0)
      console.log(`       by hand it omits: ${byHand.omits.join(" ")}`);
  }
}

// ---- The scenes of the prototype ----

/** What has begun before a scene stands at a place in the handwritten text. */
const placed =
  (published: ReadonlyMap<string, unknown>) =>
  (one: Instance): Instance => {
    const at = placesIn(documents.get(one.rule)).indexOf(one.at);
    return at < 0
      ? one
      : { ...one, at: placesIn(published.get(one.rule))[at] ?? one.at };
  };
/** The first difference in each scene, or nothing. */
function everyScene(published: ReadonlyMap<string, unknown>) {
  return [
    ...[...scenes, ...furtherScenes].map((scene) => {
      const { problem } = play(core, scene, { published });
      const isKnown = problem === `${scene.id} at ${UNWRITTEN[scene.id]}`;
      return {
        ...{ id: scene.id, uses: rulesIn(scene) },
        problem: isKnown ? undefined : problem,
      };
    }),
    ...ownScenes.map((scene) => ({
      ...{ id: scene.id, uses: scene.rules.map(({ rule }) => rule) },
      problem: own(core, scene, scene.rules.map(placed(published)), published),
    })),
  ];
}
function checkScenes() {
  const published = withCompiled();
  const isOurs = new Set(compiled.map(idInPlay));
  let withOurs = 0;
  for (const { id, uses, problem } of everyScene(published)) {
    const ours = [...new Set(uses)].filter((rule) => isOurs.has(rule));
    if (ours.length > 0) withOurs += 1;
    report(problem, `${id} with ${ours.join(", ") || "no compiled rule"}`);
  }
  console.log(`${withOurs} scenes with at least one compiled rule`);
}

// ---- Orders ----

function permutations<A>(items: readonly A[]): A[][] {
  if (items.length < 2) return [[...items]];
  return items.flatMap((item, at) =>
    permutations(items.toSpliced(at, 1)).map((rest) => [item, ...rest]),
  );
}
function checkOrders() {
  const published = withCompiled();
  let arrangements = 0;
  for (const scene of playable) {
    const seen = (setup: object) => {
      const { problem, asked } = play(core, scene, { published, ...setup });
      return [problem, ...asked.map(({ question }) => question)];
    };
    const expected = seen({});
    const count = instancesIn(scene);
    const setups = [
      ...permutations(rulesIn(scene)).map((installed) => ({ installed })),
      { reversed: true },
      ...Array.from({ length: count }, (_, one) =>
        Array.from({ length: count - one - 1 }, (_, more) => ({
          swapped: [one, one + more + 1] as const,
        })),
      ).flat(),
    ];
    arrangements += setups.length;
    const different = setups.find(
      (setup) => !isDeepStrictEqual(seen(setup), expected),
    );
    report(
      different && JSON.stringify(different),
      `${scene.id} in ${setups.length} arrangements`,
    );
  }
  console.log(`${arrangements} arrangements of ${playable.length} scenes`);
}

if (what === "compare") checkCompare();
else if (what === "scenes") checkScenes();
else if (what === "orders") checkOrders();
else throw new Error(`Unknown check: ${what}`);
process.exitCode = failed ? 1 : 0;
