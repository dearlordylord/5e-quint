// The third author's own scenes, with compiled rules in place of the handwritten
// ones. Run: pnpm exec tsx third.ts
import "../third-author/own-table";

import * as core from "../prototype/core";
import { play, rulesIn } from "../prototype/frozen";
import { judgedScenes, published } from "../third-author/settings";
import { compileRecord } from "./compile";
import { idInPlay, ruleOf, withCompiled } from "./publish";
import { changedUnit, thirtyOne, unitOf } from "./records";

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
  if (!rules.includes("shield_of_faith")) continue;
  // The control: a bonus of 3 in the record, which Surface would accept.
  const wrong = changedUnit("shield_of_faith", ({ phases }) => {
    phases[0].effects[0].delta.dice = 3;
  });
  const control = play(core, scene, {
    published: new Map([...ours, ["shield_of_faith", ruleOf(wrong)]]),
  }).problem;
  console.log(`  ${control ? "ctl" : "CTL"}  +3 in the record: ${control}`);
  if (!control) process.exitCode = 1;
}
