// Plays the frozen fight. Exits 1 if anything is not as frozen.
import * as core from "./core";
import { play, scenes } from "./frozen";
let failed = 0;
for (const scene of scenes) {
  const { problem, asked } = play(core, scene);
  if (problem) failed += 1;
  console.log(
    problem ? `FAIL ${problem}` : `ok   ${scene.id}, ${asked.length} questions`,
  );
}
console.log(`${scenes.length - failed} of ${scenes.length} scenes`);
process.exitCode = failed ? 1 : 0;
