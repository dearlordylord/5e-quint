// pnpm exec node .artifacts/bedr-binders/check.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
const cwd = new URL(".", import.meta.url);
const run = (input) =>
  spawnSync("dhall-to-json", [], { input, encoding: "utf8", cwd });
const compile = (input) => {
  const r = run(input);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
const plan = compile("./publish.dhall");
assert.deepEqual(plan, {
  aura: {
    at: "qualifyingHit",
    capture: "casterSpellSaveDC",
    owe: "attackerSave",
  },
  rebuke: {
    at: "damageResponseOffer",
    check: "canSeeDamageSource",
    rangeFeet: 60,
  },
});
const rules = readFileSync(new URL("rules.dhall", cwd), "utf8");
const stale = run(rules.replace("api.canSeeDamageSource", "api.sightAtHit"));
assert.notEqual(stale.status, 0);
assert.match(stale.stderr, /SightAtOffer[\s\S]*SightAtHit/);
// Counterexample: the implementation behind the abstract API can lie.
const publisher = readFileSync(new URL("publish.dhall", cwd), "utf8");
const broken = compile(
  publisher.replace("check = test", 'check = "sightAtHit"'),
);
assert.equal(broken.rebuke.check, "sightAtHit");
console.log("Plan matches. Stale author rejected. Stale publisher compiles.");
