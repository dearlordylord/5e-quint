import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { REGENERATION_STEPS, runRegeneration } from "./regenerate.mjs";

test("a failed generator keeps its exit status and prevents later child writes", () => {
  const directory = mkdtempSync(join(tmpdir(), "regenerate-failure-"));
  const trace = join(directory, "trace");
  const messages = [];
  const child = (name, status) => ({
    name,
    command: process.execPath,
    args: [
      "-e",
      `require('node:fs').appendFileSync(${JSON.stringify(trace)}, ${JSON.stringify(name + "\n")}); process.exit(${status});`,
    ],
  });
  try {
    const result = runRegeneration(
      [child("first", 0), child("broken corpus", 23), child("must not run", 0)],
      { log() {}, error: (message) => messages.push(message) },
    );
    assert.deepEqual(result, { status: 23, signal: null });
    assert.equal(readFileSync(trace, "utf8"), "first\nbroken corpus\n");
    assert.match(
      messages.join("\n"),
      /Failed generator: broken corpus \(exit 23\)/,
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a generator that cannot start is named and stops regeneration", () => {
  const errors = [];
  const result = runRegeneration(
    [
      {
        name: "missing compiler",
        command: "/nonexistent/dnd-generator",
        args: [],
      },
    ],
    { log() {}, error: (message) => errors.push(message) },
  );
  assert.equal(result.status, 1);
  assert.match(errors.join("\n"), /Failed generator: missing compiler.*ENOENT/);
});

test("a signalled generator stops with its signal", () => {
  const errors = [];
  const result = runRegeneration(
    [
      {
        name: "terminated writer",
        command: process.execPath,
        args: ["-e", 'process.kill(process.pid, "SIGTERM")'],
      },
    ],
    { log() {}, error: (message) => errors.push(message) },
  );
  assert.equal(result.signal, "SIGTERM");
  assert.match(errors.join("\n"), /terminated writer \(signal SIGTERM\)/);
});

test("tracked artifact writers follow their input generators", () => {
  const index = (command) => {
    const found = REGENERATION_STEPS.findIndex(({ args }) =>
      args.includes(command),
    );
    assert.notEqual(found, -1, command);
    return found;
  };
  for (const [input, output] of [
    ["generate:surface-content-json", "generate:surface-publication"],
    ["generate:surface-publication", "generate:surface-portable-cases"],
    ["generate:surface-publication", "write:opaque-oracle-corpus"],
    ["generate:opaque-oracle-schemas", "write:opaque-oracle-corpus"],
    ["generate:surface-publication", "generate:stat-block-procedure-pressure"],
    [
      "generate:stat-block-procedure-pressure",
      "generate:stat-block-execution-reconciliation",
    ],
    ["rules-kernel-coverage:check", "unit-profile-coverage:check"],
    ["unit-profile-coverage:check", "sdk-raw-integration-inventory:check"],
    ["generate:continuation-codec", "check:authored-id-dispatch"],
  ]) {
    assert.ok(index(input) < index(output), `${input} before ${output}`);
  }
  assert.equal(
    REGENERATION_STEPS.some(({ args }) =>
      args.includes("generate:opaque-oracle-corpus"),
    ),
    false,
  );
});
