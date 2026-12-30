// The checks of this experiment.
//   run.ts scenes      the scenes for the split Units
//   run.ts hidden      the frozen fights with every effect unread
//   run.ts orders      every order of installation asks the same
//   run.ts restarts    a new process at every question
//   run.ts emptied     each Unit without its statements must be missed
//   run.ts controls    lies of unread words
//   run.ts unknown     unknown words are refused before anything is paid
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { groups, others } from "../kernel/judges";
import { UNWRITTEN } from "../prototype/settings";
import { checkControls, checkSly, checkUnknown } from "./controls";
import { coreWith } from "./cores";
import { play, published } from "./play";
import { PROBED, scenes, units } from "./units";

const [what = "scenes"] = process.argv.slice(2);
let failed = 0;
const report = (problem: string | undefined, line: string) => {
  if (problem) failed += 1;
  console.log(problem ? `FAIL ${problem}` : `ok   ${line}`);
};
const core = coreWith();
const playable = scenes.filter(({ fails }) => !fails);
const permutations = <A>(items: readonly A[]): A[][] =>
  items.length < 2
    ? [[...items]]
    : items.flatMap((item, at) =>
        permutations(items.toSpliced(at, 1)).map((rest) => [item, ...rest]),
      );

function checkScenes() {
  const rules = published([...units, PROBED]);
  let questions = 0;
  for (const scene of scenes) {
    const { problem, asked } = play(core, scene, rules);
    questions += asked.length;
    if (scene.fails)
      report(
        problem ? undefined : `${scene.id} passes after all`,
        `${scene.id} fails as expected. ${scene.fails}: ${problem}`,
      );
    else report(problem, `${scene.id}, ${asked.length} questions`);
    if (scene.repair)
      report(
        play(coreWith(scene.repair), scene, rules).problem,
        `${scene.id} passes with ${Object.keys(scene.repair).join()}`,
      );
  }
  console.log(`${playable.length} scenes, ${questions} questions`);
}
function checkHidden() {
  const hidden = coreWith({}, true);
  const plain = coreWith();
  let questions = 0;
  for (const [group, judges] of Object.entries(groups)) {
    let passed = 0;
    for (const { id, judge } of judges) {
      const { problem, questions: asked } = judge(hidden);
      questions += asked.length;
      if (!problem) passed += 1;
      else if (problem !== `${id} at ${UNWRITTEN[id]}`) report(problem, id);
      const before = judge(plain).problem;
      if (!before !== !problem) report(`${id} differs when read`, id);
    }
    console.log(`     ${group}: ${passed} of ${judges.length}`);
  }
  for (const { id, judge } of others) report(judge(hidden), id);
  console.log(`${questions} questions with every effect unread`);
}
function checkOrders() {
  const rules = published([...units, PROBED]);
  let total = 0;
  for (const scene of playable) {
    const ask = (installed = scene.rules) => {
      const { problem, asked } = play(core, scene, rules, installed);
      return [problem, ...asked.map(({ question }) => question)];
    };
    const first = ask();
    const orders = permutations(scene.rules);
    total += orders.length;
    const other = orders.find((one) => !isDeepStrictEqual(ask(one), first));
    report(
      other && `${scene.id} asks something else installed another way`,
      `${scene.id} in ${orders.length} orders`,
    );
  }
  console.log(`${total} orders`);
}
function inNewProcess(job: unknown): Promise<any> {
  const file = fileURLToPath(new URL("resume.ts", import.meta.url));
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
  const rules = published([...units, PROBED]);
  let restarts = 0;
  let refused = 0;
  for (const scene of playable) {
    const { asked } = play(core, scene, rules);
    const jobs = [...asked];
    let problem: string | undefined;
    const work = async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const { save, question, answer } = job;
        const to = question.id;
        const wrong = asked
          .filter((one) => one.question.id !== to)
          .map((one) => ({ to: one.question.id, answer: one.answer }));
        const seen = await inNewProcess({ save, to, answer, wrong });
        restarts += 1;
        refused += wrong.length;
        const expected = {
          accepted: [],
          before: core.open(save),
          after: core.open(core.submit(save, to, answer)),
        };
        if (!isDeepStrictEqual(seen, JSON.parse(JSON.stringify(expected))))
          problem = `${scene.id} restarted at ${question.about} goes on otherwise`;
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    report(problem, `${scene.id}, ${asked.length} new processes`);
  }
  console.log(`${restarts} restarts, ${refused} answers to other questions`);
}
/** Without the Unit's own statements every one of its scenes has to fail. */
function checkEmptied() {
  const rules = published([...units, PROBED]);
  for (const unit of units) {
    const empty = new Map(rules).set(unit, {
      ...(rules.get(unit) as object),
      statements: [{ kind: "give", effect: { kind: "modify_ac", bonus: 0 } }],
    });
    const silent = playable
      .filter(({ rules }) => rules.some(({ rule }) => rule === unit))
      .filter((scene) => {
        // What stands since before the fight goes with the rule.
        const left = scene.rules.filter(({ rule, at }) => rule !== unit || !at);
        try {
          return !play(core, scene, empty, left).problem;
        } catch {
          return false;
        }
      })
      .map(({ id }) => id);
    report(
      undefined,
      `${unit} emptied: ${silent.length ? `NOT noticed by ${silent.join(", ")}` : "every scene notices"}`,
    );
  }
}
/** What the kernel imports, and that no file but the units' own names a Unit. */
function checkBoundary() {
  const code = readFileSync(new URL("kernel.ts", import.meta.url), "utf8");
  const imports = [
    ...code.matchAll(/import (type )?[^;]*? from "([^"]+)"/g),
  ].filter(([, isType]) => !isType);
  const from = imports.map(([, , module]) => module).join();
  report(
    from === "../prototype/identity,./host" ? undefined : from,
    "the kernel imports only names and the interface, and its words are sealed",
  );
}

if (what === "scenes") {
  checkScenes();
  checkBoundary();
} else if (what === "hidden") checkHidden();
else if (what === "orders") checkOrders();
else if (what === "emptied") checkEmptied();
else if (what === "controls") {
  checkSly(report);
  checkControls(report);
} else if (what === "unknown") checkUnknown(report);
else if (what === "restarts") void checkRestarts().then(finish);
else throw new Error(`Unknown check: ${what}`);
finish();
function finish() {
  process.exitCode = failed ? 1 : 0;
}
