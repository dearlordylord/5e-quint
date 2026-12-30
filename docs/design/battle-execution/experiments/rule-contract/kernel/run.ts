// Plays the frozen scenes with a kernel and the fake host. Nothing here is an
// expectation. The judges are the prototype's, unedited.
//   run.ts scenes [silent]
import { own, wrongAnswerProblems } from "../prototype/controls";
import { play } from "../prototype/frozen";
import { lawScenes } from "../prototype/law-scenes";
import { ownScenes } from "../prototype/own-scenes";
import { UNWRITTEN, furtherScenes, scenes } from "../prototype/settings";
import type { Core } from "../prototype/table";
import { battleWith } from "./fake-host";
import type { KernelOf } from "./host";
import { kernelOf } from "./kernel";
import { silentKernel } from "./silent";

const [, with_] = process.argv.slice(2);
/** The judges ask only for these five members of the prototype's Core. */
const asCore = (kernelOf: KernelOf) => battleWith(kernelOf) as unknown as Core;

const groups = {
  "frozen fight": scenes.map(({ id }, at) => ({
    id,
    judge: (core: Core) => play(core, scenes[at]).problem,
  })),
  "further rules": furtherScenes.map(({ id }, at) => ({
    id,
    judge: (core: Core) => play(core, furtherScenes[at]).problem,
  })),
  "first author's": ownScenes.map((scene) => ({
    id: scene.id,
    judge: (core: Core) => own(core, scene),
  })),
  laws: lawScenes.map((scene) => ({
    id: scene.id,
    judge: (core: Core) => own(core, scene),
  })),
};
const core = asCore(with_ === "silent" ? silentKernel : kernelOf);

void wrongAnswerProblems;
for (const [group, scenes] of Object.entries(groups)) {
  const passed: string[] = [];
  for (const { id, judge } of scenes) {
    const problem = judge(core);
    if (!problem) passed.push(id);
    else if (problem.includes("TypeError") || problem.includes("Reference"))
      console.log(problem);
  }
  void UNWRITTEN;
  console.log(
    `${group}: ${passed.length} of ${scenes.length}: ${passed.join(", ")}`,
  );
}
