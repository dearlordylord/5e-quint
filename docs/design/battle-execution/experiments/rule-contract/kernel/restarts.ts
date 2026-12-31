// A restart at every question of every scene. The battle comes back from its own
// save and its own accepted answers. The kernel has nothing to bring back.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import type { Core } from "../prototype/table";
import type { Save } from "../prototype/world";
import { asCore, groups } from "./judges";
import { kernelOf } from "./kernel";

type Input = Readonly<{ save: Save; to: string; answer: unknown }>;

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

const AT_ONCE = 6;
export async function checkRestarts(
  report: (problem: string | undefined, line: string) => void,
) {
  const core = asCore(kernelOf);
  let restarts = 0;
  let refusals = 0;
  for (const { id, judge } of Object.values(groups).flat()) {
    const inputs: Input[] = [];
    judge({
      ...core,
      submit(save: Save, to: string, answer: unknown) {
        const next = core.submit(save, to, answer);
        inputs.push(JSON.parse(JSON.stringify({ save, to, answer })));
        return next;
      },
    } as unknown as Core);
    const jobs = [...inputs];
    const problems: string[] = [];
    const work = async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const { save, to, answer } = job;
        const wrong = inputs.filter((one) => one.to !== to);
        const seen = await inNewProcess({ save, to, answer, wrong });
        restarts += 1;
        refusals += wrong.length;
        const expected = {
          accepted: [],
          before: core.open(save),
          after: core.open(core.submit(save, to, answer)),
        };
        if (!isDeepStrictEqual(seen, JSON.parse(JSON.stringify(expected))))
          problems.push(`${id} restarted at ${to} goes on differently`);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    report(problems[0], `${id}, ${inputs.length} new processes`);
  }
  console.log(`${restarts} restarts, ${refusals} answers to other questions`);
}
