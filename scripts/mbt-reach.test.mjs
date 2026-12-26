import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { reachRows, unreachedActions } from "./mbt-reach.mjs";

const FILE = "a.mbt.test.ts";
const run = (...reached) => ({
  file: FILE,
  actions: ["init", "step", "doHit", "doMiss"],
  reached,
});

function report(t, records, ...flags) {
  const directory = mkdtempSync(path.join(tmpdir(), "mbt-reach-"));
  t.after(() => rmSync(directory, { recursive: true }));
  const file = path.join(directory, "reach.jsonl");
  writeFileSync(
    file,
    records.map((record) => `${JSON.stringify(record)}\n`).join(""),
  );
  return spawnSync(
    process.execPath,
    [path.join(import.meta.dirname, "mbt-reach.mjs"), file, ...flags],
    { encoding: "utf8" },
  );
}

test("joins the runs of a file", () => {
  assert.deepEqual(unreachedActions([run("doHit"), run("doMiss")]), {
    [FILE]: [],
  });
  assert.deepEqual(unreachedActions([run("doHit"), run("doHit")]), {
    [FILE]: ["doMiss"],
  });
});

test("tells a listed gap from another unreached action and from a closed one", () => {
  const known = { [FILE]: ["doMiss", "doRenamed"], "other.mbt.test.ts": ["x"] };
  assert.deepEqual(reachRows({ [FILE]: ["doHit", "doMiss"] }, known), [
    [FILE, "doHit", "rare, or a new gap"],
    [FILE, "doMiss", "listed gap"],
    [FILE, "doRenamed", "listed, but reached or not recorded"],
  ]);
});

test("an unreached action does not fail the report", (t) => {
  const { status, stdout } = report(t, [run("doHit")]);
  assert.equal(status, 0);
  assert.match(
    stdout,
    /\| a\.mbt\.test\.ts \| doMiss \| rare, or a new gap \|/,
  );
});

test("prints a new list", (t) => {
  const reachedAll = { ...run("doHit", "doMiss"), file: "b.mbt.test.ts" };
  const { stdout } = report(t, [run("doHit"), reachedAll], "--list");
  assert.deepEqual(JSON.parse(stdout), { [FILE]: ["doMiss"] });
});

test("fails without records", (t) => {
  const { status, stderr } = report(t, []);
  assert.equal(status, 1);
  assert.match(stderr, /No runMbt call was recorded/);
});

test("the list names files that exist", () => {
  const known = JSON.parse(
    readFileSync(
      path.join(import.meta.dirname, "mbt-known-unreached.json"),
      "utf8",
    ),
  );
  for (const file of Object.keys(known))
    assert.ok(existsSync(path.join(import.meta.dirname, "..", file)), file);
});
