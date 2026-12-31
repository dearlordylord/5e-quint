// Plays the compiled rules in place of the handwritten JSON, through the
// prototype's own Core and its unedited judge.
//   play.ts compare    each compiled rule beside the handwritten one
//   play.ts scenes     every scene of the prototype
//   play.ts more       four Units that nobody wrote by hand
//   play.ts orders [scene]   every order of installation
import { isDeepStrictEqual } from "node:util";

import * as core from "../prototype/core";
import { own } from "../prototype/controls";
import { instancesIn, play, rulesIn } from "../prototype/frozen";
import { playable } from "../prototype/settings";
import { compileRecord } from "./compile";
import { everyScene } from "./every-scene";
import { moreScenes, unwritten } from "./more-scenes";
import { idInPlay, ruleOf, withCompiled, withSight } from "./publish";
import { handwritten, neighbours, thirtyOne, unitOf } from "./records";

const [what = "scenes", only] = process.argv.slice(2);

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

// ---- Scenes ----

function checkScenes() {
  const isOurs = new Set(compiled.map(idInPlay));
  let withOurs = 0;
  const put = new Map(
    everyScene(withSight(withCompiled())).map(({ id, problem }) => [
      id,
      problem,
    ]),
  );
  for (const { id, uses, problem } of everyScene(withCompiled())) {
    const ours = [...new Set(uses)].filter((rule) => isOurs.has(rule));
    if (ours.length > 0) withOurs += 1;
    report(problem, `${id} with ${ours.join(", ") || "no compiled rule"}`);
    if (problem)
      console.log(
        `       with "that you can see" put back: ${put.get(id) ?? "ok"}`,
      );
  }
  console.log(`${withOurs} scenes with at least one compiled rule`);
}
/** Four Units that nobody wrote by hand. */
function checkMore() {
  const published = new Map([
    ...withCompiled(),
    ...unwritten.map((id) => [id, ruleOf(unitOf(id))] as const),
  ]);
  for (const scene of moreScenes) {
    const orders = permutations(scene.rules);
    const problem = orders
      .map((rules) => own(core, scene, rules, published))
      .find((one) => one);
    report(problem, `${scene.id} in ${orders.length} arrangements`);
    for (const rule of new Set(scene.rules.map(({ rule }) => rule))) {
      const without = new Map<string, any>(published);
      without.set(rule, {
        ...without.get(rule),
        statements: [{ kind: "give", effect: { kind: "modify_ac", bonus: 0 } }],
      });
      let control: string | undefined;
      try {
        control = own(core, scene, scene.rules, without);
      } catch (error) {
        control = `${error}`;
      }
      report(
        control ? undefined : `${rule} emptied, and nobody notices`,
        `  ${rule} emptied: ${control}`,
      );
    }
  }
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
    if (only && scene.id !== only) continue;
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
  console.log(`${arrangements} arrangements`);
}

if (what === "compare") checkCompare();
else if (what === "scenes") checkScenes();
else if (what === "more") checkMore();
else if (what === "orders") checkOrders();
else if (what === "list") for (const { id } of playable) console.log(id);
else throw new Error(`Unknown check: ${what}`);
process.exitCode = failed ? 1 : 0;
