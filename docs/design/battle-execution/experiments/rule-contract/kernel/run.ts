// Plays every scene with a kernel and the fake host.
//   run.ts scenes            the kernel, and beside it a kernel that says nothing
//   run.ts orders [2/8]      the same questions in every order of installation,
//                            here for every eighth scene from the second on
//   run.ts restarts          a new process at every question
//   run.ts controls          broken kernels, data and hosts must be noticed
//   run.ts boundary          what the kernel can see, and that it names no rule
import { isDeepStrictEqual } from "node:util";
import { UNWRITTEN } from "../prototype/settings";
import { checkBoundary } from "./boundary";
import { checkControls } from "./controls";
import { asCore, groups, others } from "./judges";
import { kernelOf } from "./kernel";
import { checkRestarts } from "./restarts";
import { silentKernel } from "./silent";

const [what = "scenes", part = "1/1"] = process.argv.slice(2);
let failed = 0;
const report = (problem: string | undefined, line: string) => {
  if (problem) failed += 1;
  console.log(problem ? `FAIL ${problem}` : `ok   ${line}`);
};
const isUnwritten = (id: string, problem: string | undefined) =>
  problem !== undefined && problem === `${id} at ${UNWRITTEN[id]}`;

if (what === "scenes") {
  const core = asCore(kernelOf);
  const silent = asCore(silentKernel);
  let questions = 0;
  for (const [group, scenes] of Object.entries(groups)) {
    let passed = 0;
    const alsoSilent: string[] = [];
    for (const { id, judge } of scenes) {
      const judged = judge(core);
      questions += judged.questions.length;
      if (!judged.problem) passed += 1;
      else if (isUnwritten(id, judged.problem))
        console.log(`--   ${judged.problem}. A word is missing on purpose`);
      else report(judged.problem, id);
      if (!judge(silent).problem) alsoSilent.push(id);
    }
    const line = `${group}: ${passed} of ${scenes.length}`;
    report(
      undefined,
      `${line}. Without any rule: ${alsoSilent.join(", ") || "none"}`,
    );
  }
  for (const { id, judge } of others) report(judge(core), id);
  console.log(`${questions} questions`);
} else if (what === "orders") {
  const permutations = (items: readonly number[]): number[][] =>
    items.length < 2
      ? [[...items]]
      : items.flatMap((item, at) =>
          permutations(items.toSpliced(at, 1)).map((rest) => [item, ...rest]),
        );
  const core = asCore(kernelOf);
  let total = 0;
  const [turn, turns] = part.split("/").map(Number);
  const mine = Object.values(groups)
    .flat()
    .filter((_, at) => at % turns === turn - 1);
  for (const { id, judge } of mine) {
    const first = judge(core);
    if (isUnwritten(id, first.problem)) continue;
    let count = 0;
    judge(core, (length) => {
      count = length;
      return Array.from({ length }, (_, at) => at);
    });
    const orders = permutations(Array.from({ length: count }, (_, at) => at));
    let problem = first.problem;
    for (const order of orders) {
      const { problem: here, questions } = judge(core, () => order);
      problem ??=
        here ??
        (isDeepStrictEqual(questions, first.questions)
          ? undefined
          : `${id} asks something else installed ${order}`);
    }
    total += orders.length;
    report(problem, `${id} in ${orders.length} orders`);
  }
  console.log(`${total} orders`);
} else if (what === "controls") checkControls(report);
else if (what === "boundary")
  for (const { line, problem } of checkBoundary()) report(problem, line);
else if (what === "restarts") void checkRestarts(report).then(finish);
else throw new Error(`Unknown check: ${what}`);
finish();
function finish() {
  process.exitCode = failed ? 1 : 0;
}
