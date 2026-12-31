// Plays my scenes through the prototype's own judge and Core.
//   bench.ts scenes      with my rules, and with each of them emptied
//   bench.ts orders      every order of installation, backwards, and swaps
//   bench.ts restarts    a new process at every question
// The judge is prototype/frozen.ts, unedited. Only the table behind it changes.
import { spawn } from "node:child_process";
import "./own-table";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

import * as core from "../prototype/core";
import { instancesIn, play, rulesIn } from "../prototype/frozen";
import { inputs, saved, take } from "../prototype/table";
import { scenes } from "./scenes";
import {
  TABLES,
  judgedScenes,
  mine,
  nearest,
  published,
  sheets,
  unread,
} from "./settings";

const [what = "scenes"] = process.argv.slice(2);
type Played = ReturnType<typeof play>;
const divergence = (played: Played) => played.problem;
const textOf = (rule: string) => mine.get(rule) ?? nearest.get(rule);

/** At the end only: what the judge does not read from the world. */
function leftover(id: string, played: Played): string[] {
  const scene = scenes.find((one) => one.id === id)!;
  let save = played.first;
  for (const input of played.inputs) save = saved(take(core, save, input));
  const { world } = core.open(save);
  const expected = { ...scene.start, ...scene.end };
  return unread(scene).flatMap((key) => {
    const [who, field] = key.split(".") as [string, string];
    const now: any = world.creatures[who];
    const seen =
      field === "slots2"
        ? now.slots[2]
        : field === "maxHp"
          ? now.maxHp
          : field === "blessCastings"
            ? now.freeCastings.bless
            : undefined;
    if (seen === undefined) return [`${key} is nowhere in the world`];
    return seen === expected[key]
      ? []
      : [`${key} is ${seen}, not ${expected[key]}`];
  });
}
/** Decodes and says nothing. */
const emptied = (rule: string) =>
  new Map<string, unknown>([
    ...published,
    [
      rule,
      {
        ...textOf(rule),
        statements: [{ kind: "give", effect: { kind: "modify_ac", bonus: 0 } }],
      },
    ],
  ]);

/** The scene, silent about one key. */
const without = (scene: any, key: string) => {
  const cut = (state: object = {}) =>
    Object.fromEntries(Object.entries(state).filter(([name]) => name !== key));
  return {
    ...{ ...scene, start: cut(scene.start), end: cut(scene.end) },
    steps: scene.steps.map((step: any) =>
      step.then ? { ...step, then: cut(step.then) } : step,
    ),
  };
};

function checkScenes() {
  for (const scene of judgedScenes) {
    const { tests } = scenes.find(({ id }) => id === scene.id)!;
    const has = textOf(tests) !== undefined;
    const layer = mine.has(tests)
      ? "my rule"
      : has
        ? "the nearest text"
        : TABLES[scene.id]!.withoutTheSheet
          ? "the sheet"
          : "no rule";
    const played = play(core, scene, { published });
    const problem = divergence(played);
    console.log(
      `${problem ? "FAIL" : "ok  "} ${scene.id} with ${layer}, ${played.asked.length} questions${problem ? `\n       ${problem}` : ""}`,
    );
    const { forgive } = TABLES[scene.id]!;
    if (forgive) {
      const { problem: next } = play(core, without(scene, forgive), {
        published,
      });
      console.log(`       past ${forgive}: ${next}`);
    }
    if (!problem)
      for (const line of leftover(scene.id, played))
        console.log(`       unread: ${line}`);
    if (layer === "the sheet") {
      sheets.withoutTheRule = true;
      const bare = divergence(play(core, scene, { published }));
      sheets.withoutTheRule = false;
      console.log(`  ${bare ? "ctl" : "CTL"}  the bare sheet: ${bare}`);
    }
    if (!has) continue;
    const control = divergence(
      play(core, scene, { published: emptied(tests) }),
    );
    console.log(
      control
        ? `  ctl  emptied: ${control}`
        : "  CTL  emptied, and nobody notices",
    );
  }
}
const playable = judgedScenes.filter(
  (scene) => !divergence(play(core, scene, { published })),
);

function permutations<A>(items: readonly A[]): A[][] {
  if (items.length < 2) return [[...items]];
  return items.flatMap((item, at) =>
    permutations(items.toSpliced(at, 1)).map((rest) => [item, ...rest]),
  );
}
function checkOrders() {
  for (const scene of judgedScenes) {
    const ids = (played: Played) => [
      played.problem,
      ...played.asked.map(({ question }) => question),
    ];
    const expected = ids(play(core, scene, { published }));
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
    const different = setups.find(
      (setup) =>
        !isDeepStrictEqual(
          ids(play(core, scene, { published, ...setup })),
          expected,
        ),
    );
    console.log(
      `${different ? "FAIL" : "ok  "} ${scene.id} in ${setups.length} arrangements${different ? `: ${JSON.stringify(different)}` : ""}`,
    );
    if (different) process.exitCode = 1;
  }
}

function inNewProcess(job: unknown): Promise<any> {
  const file = fileURLToPath(
    new URL("../prototype/resume.ts", import.meta.url),
  );
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", file], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    let text = "";
    child.stdout.on("data", (part) => (text += part));
    child.on("close", (code) =>
      code === 0
        ? resolve(JSON.parse(text))
        : reject(new Error(`exit ${code}`)),
    );
    child.stdin.end(JSON.stringify(job));
  });
}
async function checkRestarts() {
  const everywhere = judgedScenes.flatMap((scene) =>
    play(core, scene, { published }).asked.map(({ question, answer }) => ({
      to: question.id,
      answer,
    })),
  );
  let restarts = 0;
  let refusals = 0;
  for (const scene of judgedScenes) {
    const played = play(core, scene, { published });
    const seen = JSON.parse(
      JSON.stringify(inputs(core, played.first, played.inputs)),
    );
    for (const { save, question, given, step } of played.asked) {
      const wrong = [
        ...everywhere.filter(({ to }) => to !== question.id),
        ...[null, "", "decline", 1, [], [0], [21], {}].map((answer) => ({
          to: question.id,
          answer,
        })),
      ];
      const result = await inNewProcess({
        save,
        wrong,
        rest: played.inputs.slice(given),
      });
      restarts += 1;
      refusals += wrong.length;
      if (
        result.accepted.length > 0 ||
        !result.unchanged ||
        !isDeepStrictEqual(result.seen, seen.slice(given))
      ) {
        process.exitCode = 1;
        console.log(
          `FAIL ${scene.id} restarted at ${step}: ${JSON.stringify(result.accepted[0] ?? "goes on differently")}`,
        );
      }
    }
    console.log(
      `     ${scene.id}, ${played.asked.length} questions${played.problem ? " before its divergence" : ""}`,
    );
  }
  console.log(
    `${restarts} restarts, ${refusals} wrong answers refused, ${playable.length} scenes to their end`,
  );
}
if (what === "scenes") checkScenes();
else if (what === "orders") checkOrders();
else void checkRestarts();
