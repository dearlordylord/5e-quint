// The third author's own scenes, with compiled rules in place of the handwritten
// ones. Run: pnpm exec tsx third.ts
import "../third-author/own-table";

import * as core from "../prototype/core";
import { play, rulesIn } from "../prototype/frozen";
import { judgedScenes, published } from "../third-author/settings";
import { compileRecord } from "./compile";
import { idInPlay, withCompiled } from "./publish";
import { thirtyOne, unitOf } from "./records";

const compiled = thirtyOne.filter((id) => compileRecord(unitOf(id)).rule);
const texts = withCompiled(undefined, compiled);
const ours = new Map([
  ...published,
  ...compiled.map((id) => [idInPlay(id), texts.get(idInPlay(id))] as const),
]);
for (const scene of judgedScenes) {
  // The other scenes stop at a missing word with the handwritten rules too.
  if (play(core, scene, { published }).problem) continue;
  const { problem } = play(core, scene, { published: ours });
  const rules = rulesIn(scene).filter((rule) =>
    compiled.some((id) => idInPlay(id) === rule),
  );
  console.log(
    `${problem ? "FAIL" : "ok  "} ${scene.id} with ${rules.join(", ") || "no compiled rule"}${problem ? `\n       ${problem}` : ""}`,
  );
  if (problem) process.exitCode = 1;
}
