import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const run = (...args) => spawnSync("lake", ["env", "lean", "--run", "oracle/BardicAwareness.lean", ...args], {
  cwd, encoding: "utf8", timeout: 120_000,
});
const clean = run();
assert.equal(clean.status, 0, `${clean.stdout}\n${clean.stderr}`);
assert.match(clean.stdout, /Unconscious rejected; conscious granted the die/);
const planted = run("--plant");
assert.equal(planted.status, 1, `${planted.stdout}\n${planted.stderr}`);
assert.match(planted.stdout, /reached Bardic Inspiration on Unconscious ally; planted=true; result=Except.ok/);
assert.match(planted.stderr, /F80: Bardic Inspiration must reject the Unconscious target/);
console.log("Bardic awareness: clean model passes; removing the awareness gate reaches an accepted grant and fails the check");
