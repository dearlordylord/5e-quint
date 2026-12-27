import assert from "node:assert/strict";
import { test } from "node:test";
import { writeFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

test("App standard and typed rules reject seeded violations and accept valid code", () => {
  const file = resolve(
    `packages/app/src/oxlint-standard-fixture-${process.pid}.ts`,
  );
  const run = (source) => {
    writeFileSync(file, source);
    const child = spawnSync(
      process.execPath,
      [
        "node_modules/oxlint/bin/oxlint",
        "--type-aware",
        "--config",
        "oxlint.config.ts",
        "--format",
        "json",
        file,
      ],
      { encoding: "utf8" },
    );
    assert.ok(child.stdout.startsWith("{"), child.stderr);
    return JSON.parse(child.stdout).diagnostics;
  };
  try {
    const bad = run(
      `export function sample(value: string) { Promise.resolve(1); if(value !== null) { return value as string; } return value; }`,
    );
    for (const name of [
      "no-floating-promises",
      "no-unnecessary-condition",
      "no-unnecessary-type-assertion",
    ])
      assert.ok(
        bad.some((d) => d.code.includes(name)),
        JSON.stringify(bad),
      );
    const good = run(
      `export async function sample(value: string | null) { await Promise.resolve(1); if(value !== null) { return value; } return "fallback"; }`,
    );
    assert.equal(good.length, 0, JSON.stringify(good));
  } finally {
    unlinkSync(file);
  }
});

test("existing scoped exceptions remain accepted", () => {
  const files = [
    "packages/app/src/components/character-creation/characterCreationRuntime.failures.test.ts",
    "packages/battle-runtime/src/battle-reducer/attack-outcome-codecs.ts",
    "packages/battle-runtime/src/battle-reducer/battle-object-lifecycle.ts",
    "packages/surface/src/surface/schema-spell.ts",
  ];
  const child = spawnSync(
    process.execPath,
    [
      "node_modules/oxlint/bin/oxlint",
      "--config",
      "oxlint.config.ts",
      "--format",
      "json",
      ...files,
    ],
    { encoding: "utf8" },
  );
  assert.equal(child.status, 0, child.stdout + child.stderr);
  assert.deepEqual(JSON.parse(child.stdout).diagnostics, []);
});
