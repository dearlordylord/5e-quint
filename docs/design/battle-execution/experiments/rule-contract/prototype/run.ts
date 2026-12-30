// The checks. Each prints what it did and exits 1 on any difference.
//   run.ts scenes            the frozen fight and the author's own scenes
//   run.ts orders [scene]    the same under every order of installation
//   run.ts restarts [scene]  a new process at every question
//   run.ts controls [job]    broken Cores and missing parts must be noticed
//   run.ts controls list     the jobs, which can run side by side
//   run.ts identity          what a question is, and what may not decide anything
//   run.ts judge [scene]     every declared value of a frozen scene is read
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { jobs, own, ownScenes, wrongAnswerProblems } from "./controls";
import * as realCore from "./core";
import type { Answer, Question } from "./core";
import { instancesIn, play, rulesIn } from "./frozen";
import { checkIdentity } from "./identity-checks";
import { mutations } from "./mutations";
import {
  UNWRITTEN,
  furtherScenes,
  playable,
  scenes,
  wrongAnswers,
} from "./settings";
import { inputs } from "./table";

const [what = "scenes", only] = process.argv.slice(2);
const chosen = playable.filter(({ id }) => !only || id === only);
let failed = 0;
const report = (problem: string | undefined, line: string) => {
  if (problem) failed += 1;
  console.log(problem ? `FAIL ${problem}` : `ok   ${line}`);
};

function permutations<A>(items: readonly A[]): A[][] {
  if (items.length < 2) return [[...items]];
  return items.flatMap((item, index) =>
    permutations(items.toSpliced(index, 1)).map((rest) => [item, ...rest]),
  );
}
function checkScenes() {
  let questions = 0;
  for (const scene of [...scenes, ...furtherScenes]) {
    const { problem, asked } = play(realCore, scene);
    questions += asked.length;
    const unwritten = UNWRITTEN[scene.id];
    if (unwritten && problem === `${scene.id} at ${unwritten}`)
      console.log(`--   ${problem}. A word is missing on purpose`);
    else report(problem, `${scene.id}, ${asked.length} questions`);
  }
  for (const scene of ownScenes)
    report(own(realCore, scene), `${scene.id} (own)`);
  const frozen = scenes.length + furtherScenes.length;
  console.log(`${frozen} frozen scenes, ${questions} questions`);
}

function checkOrders() {
  for (const scene of chosen) {
    const ids = (played: ReturnType<typeof play>) =>
      played.asked.map(({ question }) => question);
    const expected = ids(play(realCore, scene));
    const orders = permutations(rulesIn(scene));
    let problem: string | undefined;
    const compare = (played: ReturnType<typeof play>, order: string) => {
      problem ??=
        played.problem ??
        (isDeepStrictEqual(ids(played), expected)
          ? undefined
          : `${scene.id} asks something else installed ${order}`);
    };
    for (const installed of orders)
      compare(play(realCore, scene, { installed }), installed.join(", "));
    compare(play(realCore, scene, { reversed: true }), "backwards");
    // Rules move together above. Here any two instances change places.
    const count = instancesIn(scene);
    let swaps = 0;
    for (let one = 0; one < count; one += 1)
      for (let other = one + 1; other < count; other += 1) {
        swaps += 1;
        compare(play(realCore, scene, { swapped: [one, other] }), "swapped");
      }
    const total = orders.length + 1 + swaps;
    report(problem, `${scene.id} in ${total} arrangements`);
  }
  for (const scene of ownScenes) {
    if (only && only !== scene.id) continue;
    const orders = permutations(scene.rules);
    const problems = orders.flatMap(
      (rules) => own(realCore, scene, rules) ?? [],
    );
    report(problems[0], `${scene.id} in ${orders.length} arrangements`);
  }
}

/** A frozen scene with one value changed must fail. */
function checkJudge() {
  let changed = 0;
  const unread: string[] = [];
  for (const scene of chosen)
    for (const { what, scene: wrong } of mutations(scene)) {
      changed += 1;
      if (!play(realCore, wrong).problem) unread.push(`${scene.id}: ${what}`);
    }
  for (const line of unread) report(line, line);
  console.log(`${changed} changed values, ${unread.length} not read`);
}

// ---- Restarts ----

const byDefault = (question: Question): Answer =>
  question.kind === "yes_no"
    ? true
    : question.kind === "choose"
      ? question.among[0].id
      : question.kind === "choose_some"
        ? [question.among[0].id]
        : Array(question.count).fill(1);
/** Answers of the wrong form for the question that is open. */
const misshapen = (question: Question) => {
  const { id: to } = question;
  const answers: unknown[] = [null, "", "decline", 1, [], [0], [21], {}];
  if (question.kind === "yes_no") answers.push([1]);
  else answers.push(true, false);
  if (question.kind === "roll")
    answers.push(
      Array(question.count + 1).fill(1),
      Array(question.count).fill(1.5),
      Array(question.count).fill(question.sides + 1),
    );
  return answers.map((answer) => ({ to, answer }));
};

function inNewProcess(job: unknown): Promise<any> {
  const file = fileURLToPath(new URL("resume.ts", import.meta.url));
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", file], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    let text = "";
    child.stdout.on("data", (part) => (text += part));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(JSON.parse(text))
        : reject(new Error(`exit ${code}`)),
    );
    child.stdin.end(JSON.stringify(job));
  });
}

async function checkRestarts() {
  // Every question that any scene asks, with an answer that fits it there.
  const everywhere = new Map(
    playable.flatMap((scene) =>
      play(realCore, scene).asked.map(({ question }) => [
        question.id,
        { to: question.id, answer: byDefault(question) },
      ]),
    ),
  );
  let restarts = 0;
  let refusals = 0;
  for (const scene of chosen) {
    const played = play(realCore, scene);
    const seen = JSON.parse(
      JSON.stringify(inputs(realCore, played.first, played.inputs)),
    );
    const problems = await Promise.all(
      played.asked.map(async ({ save, question, given }) => {
        const wrong = [
          ...[...everywhere.values()].filter(({ to }) => to !== question.id),
          ...misshapen(question),
        ];
        const rest = played.inputs.slice(given);
        const result = await inNewProcess({ save, wrong, rest });
        restarts += 1;
        refusals += wrong.length;
        const place = `${scene.id} restarted at ${question.id}`;
        if (result.accepted.length > 0)
          return `${place} accepted ${JSON.stringify(result.accepted[0])}`;
        if (!result.unchanged) return `${place} changed the save`;
        return isDeepStrictEqual(result.seen, seen.slice(given))
          ? undefined
          : `${place} goes on differently`;
      }),
    );
    report(
      problems.find((problem) => problem),
      `${scene.id}, ${problems.length} new processes`,
    );
  }
  console.log(`${restarts} restarts, ${refusals} wrong answers`);
}

if (what === "scenes") {
  checkScenes();
  const [wrong] = wrongAnswerProblems(realCore);
  report(wrong, `${wrongAnswers.length} frozen wrong answers`);
} else if (what === "orders") checkOrders();
else if (what === "restarts") void checkRestarts().then(finish);
else if (what === "controls") {
  if (only === "list") for (const job of jobs.keys()) console.log(job);
  else
    for (const [name, job] of jobs)
      if (!only || only === name)
        for (const { line, problem, redundant } of job())
          if (redundant) console.log(`--   ${line}: ${redundant}`);
          else report(problem, line);
} else if (what === "judge") checkJudge();
else if (what === "identity")
  for (const { line, problem } of checkIdentity(realCore))
    report(problem, line);
else throw new Error(`Unknown check: ${what}`);
function finish() {
  process.exitCode = failed ? 1 : 0;
}
finish();
