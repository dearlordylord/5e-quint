import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import test from "node:test";

import generator from "./generate-surface-content-json.ts";

const { generateSurfaceContentJson } = generator;

test("canonical Dhall peers are restored in order without touching helper sources or authored JSON", () => {
  const directory = mkdtempSync(join(tmpdir(), "surface-peer-generator-"));
  try {
    for (const name of ["b.dhall", "a.dhall", "_helper.dhall"])
      writeFileSync(join(directory, name), name);
    writeFileSync(join(directory, "a.json"), "stale\n");
    writeFileSync(join(directory, "authored.json"), "authored\n");
    const seen = [];
    const compile = (source, output) => {
      seen.push(basename(source));
      writeFileSync(
        output,
        JSON.stringify({ source: basename(source) }) + "\n",
      );
    };
    assert.equal(generateSurfaceContentJson(directory, compile), 2);
    const first = readdirSync(directory).map((name) => [
      name,
      readFileSync(join(directory, name), "utf8"),
    ]);
    assert.deepEqual(seen, ["a.dhall", "b.dhall"]);
    generateSurfaceContentJson(directory, compile);
    assert.deepEqual(
      readdirSync(directory).map((name) => [
        name,
        readFileSync(join(directory, name), "utf8"),
      ]),
      first,
    );
    assert.equal(
      readFileSync(join(directory, "authored.json"), "utf8"),
      "authored\n",
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("compiler failure preserves the previous peer, names its source and removes temporary output", () => {
  const directory = mkdtempSync(join(tmpdir(), "surface-peer-failure-"));
  let temporaryOutput;
  try {
    writeFileSync(join(directory, "a.dhall"), "invalid source");
    writeFileSync(join(directory, "a.json"), "previous peer\n");
    writeFileSync(join(directory, "b.dhall"), "later source");
    assert.throws(
      () =>
        generateSurfaceContentJson(directory, (_source, output) => {
          temporaryOutput = output;
          writeFileSync(output, "partial output");
          return "compiler rejected source";
        }),
      /a.dhall: compiler rejected source/,
    );
    assert.equal(
      readFileSync(join(directory, "a.json"), "utf8"),
      "previous peer\n",
    );
    assert.deepEqual(readdirSync(directory), ["a.dhall", "a.json", "b.dhall"]);
    assert.throws(() => readdirSync(dirname(temporaryOutput)), {
      code: "ENOENT",
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
