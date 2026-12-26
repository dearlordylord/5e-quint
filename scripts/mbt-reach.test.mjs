import assert from "node:assert/strict";
import { test } from "node:test";

import { judgeReach } from "./mbt-reach.mjs";

const FILE = "a.mbt.test.ts";
const run = (...reached) => ({
  file: FILE,
  actions: ["init", "step", "doHit", "doMiss"],
  reached,
});

test("joins the runs of a file and names a new gap", () => {
  assert.deepEqual(judgeReach([run("doHit"), run("doMiss")], {}).problems, []);
  assert.deepEqual(judgeReach([run("doHit"), run("doHit")], {}).problems, [
    `No trace takes doMiss: ${FILE}`,
  ]);
});

test("accepts a known gap, and names it when a trace closes it", () => {
  const known = { [FILE]: ["doMiss"] };
  assert.deepEqual(judgeReach([run("doHit")], known).problems, []);
  const { problems, closed } = judgeReach([run("doHit", "doMiss")], known);
  assert.deepEqual(problems, []);
  assert.deepEqual(closed, [`doMiss: ${FILE}`]);
});

test("fails on an entry whose action or file is gone", () => {
  const known = { [FILE]: ["doRenamed"], "gone.mbt.test.ts": ["doHit"] };
  const records = [run("doHit", "doMiss")];
  assert.equal(judgeReach(records, known, () => false).problems.length, 2);
  assert.equal(judgeReach(records, known, () => true).problems.length, 1);
});

test("fails without records", () => {
  assert.equal(judgeReach([], {}).problems.length, 1);
});
