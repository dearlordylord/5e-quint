import assert from "node:assert/strict";
import { test } from "node:test";

import { readMbtSpecs } from "./mbt-warm-cache.mjs";

const FILE = "/repo/packages/battle-runtime/src/sample.mbt.test.ts";

function read(options) {
  return readMbtSpecs(
    FILE,
    `const SPEC = path.resolve(import.meta.dirname, "../constant.mbt.qnt");
    await runMbt({ ${options}, driver, maxSteps: 3, stateCheck: check });`,
  );
}

test("reads the options that decide a cache entry", () => {
  assert.deepEqual(
    read(
      'spec: mbtSpecPath(import.meta.dirname, "a.mbt.qnt"), init: "init", step: "step", invariants: ["safe"]',
    ),
    {
      specs: [
        {
          spec: "/repo/packages/battle-runtime/a.mbt.qnt",
          init: "init",
          step: "step",
          invariants: ["safe"],
        },
      ],
      unreadable: [],
    },
  );
});

test("reads a constant spec path and both branches of a condition", () => {
  const { specs } = read('spec: SPEC, init: reversed ? "initLast" : "init"');
  assert.deepEqual(specs, [
    {
      spec: "/repo/packages/battle-runtime/constant.mbt.qnt",
      init: "initLast",
    },
    { spec: "/repo/packages/battle-runtime/constant.mbt.qnt", init: "init" },
  ]);
});

test("reports a call whose options exist only at run time", () => {
  assert.deepEqual(read("spec: SPEC, step: stepFor(action)"), {
    specs: [],
    unreadable: [`${FILE}:2: cannot read stepFor(action)`],
  });
});

test("reports a runMbt import under another name", () => {
  const text = `import { runMbt as replay } from "@dnd/shared/mbt-runner";
    await replay({ spec: mbtSpecPath(import.meta.dirname, "a.mbt.qnt") });`;
  assert.deepEqual(readMbtSpecs(FILE, text), {
    specs: [],
    unreadable: [
      `${FILE}:1: runMbt is renamed or passed on, so its calls are not read`,
    ],
  });
});

test("reports a parameter that has the name of a constant", () => {
  const text = `const SPEC = path.resolve(import.meta.dirname, "../constant.mbt.qnt");
    const replay = (SPEC) => runMbt({ spec: SPEC });`;
  assert.deepEqual(readMbtSpecs(FILE, text), {
    specs: [],
    unreadable: [`${FILE}:2: cannot read SPEC`],
  });
});
