import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  closeSync,
  openSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
const { emitCachedDeclarations } = createRequire(import.meta.url)(
  "./declaration-cache.ts",
);
function scenario(enabled, brokenSink, mutate) {
  const root = mkdtempSync("/home/node/.cache/declaration-diagnostic-");
  const source = join(root, "source");
  const tool = join(root, "tool");
  mkdirSync(source);
  mkdirSync(tool);
  mkdirSync(join(tool, "bin"));
  mkdirSync(join(root, "outputs"));
  const file = join(source, "index.ts");
  writeFileSync(file, "export const value=1;");
  const config = join(source, "tsconfig.json");
  writeFileSync(
    config,
    JSON.stringify({
      files: ["index.ts"],
      compilerOptions: { types: [], noLib: true },
    }),
  );
  writeFileSync(
    join(tool, "package.json"),
    JSON.stringify({
      type: "module",
      imports: { "#getExePath": "./getter.mjs" },
    }),
  );
  const compiler = join(tool, "bin/tsc");
  writeFileSync(compiler, `console.log(${JSON.stringify(file)});`);
  writeFileSync(
    join(tool, "getter.mjs"),
    `export default()=>${JSON.stringify(compiler)};`,
  );
  let count = 0;
  const prior = process.env.DND_DECLARATION_INPUT_DIAGNOSTICS;
  process.env.DND_DECLARATION_INPUT_DIAGNOSTICS = enabled ? "1" : "0";
  if (brokenSink) {
    closeSync(2);
    assert.equal(openSync("/dev/full", "w"), 2);
  }
  try {
    const result = emitCachedDeclarations({
      repoRoot: source,
      compiler,
      config,
      ownerPaths: [],
      loadedOwners: [],
      copiedPaths: [],
      cacheRoot: join(root, "cache"),
      destination: join(root, "outputs/result"),
      compile(directory) {
        count++;
        writeFileSync(
          join(directory, "index.d.ts"),
          "export declare const value: number;",
        );
        if (mutate) writeFileSync(file, `export const value=${count + 1};`);
        return { kind: "ok" };
      },
      admit() {
        return { kind: "ok" };
      },
    });
    return { result, count, file };
  } finally {
    if (prior === undefined)
      delete process.env.DND_DECLARATION_INPUT_DIAGNOSTICS;
    else process.env.DND_DECLARATION_INPUT_DIAGNOSTICS = prior;
    rmSync(root, { recursive: true, force: true });
  }
}
function run(enabled, broken, mutate) {
  const child = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      fileURLToPath(import.meta.url),
      "scenario",
      String(enabled),
      String(broken),
      String(mutate),
    ],
    { encoding: "utf8" },
  );
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.signal, null);
  return {
    ...JSON.parse(child.stdout),
    events: child.stderr.trim() ? child.stderr.trim().split("\n") : [],
  };
}
if (process.argv[2] === "scenario") {
  console.log(
    JSON.stringify(scenario(...process.argv.slice(3).map((x) => x === "true"))),
  );
} else {
  test("real cache rejects mutations with diagnostic enabled, disabled, or actual failing /dev/full stderr fd", () => {
    const on = run(true, false, true);
    assert.equal(on.result.kind, "failure");
    assert.equal(on.count, 3);
    assert.equal(
      on.result.message,
      "Declaration inputs did not remain stable within retry budget",
    );
    const events = on.events.map((x) => JSON.parse(x));
    assert(
      events.some(
        (x) =>
          x.reason === "metadataChanged" &&
          x.path === on.file &&
          x.beforeWitness !== x.afterWitness,
      ),
    );
    assert(!on.events.join("").includes("export const"));
    for (const [enabled, broken] of [
      [false, false],
      [true, true],
    ]) {
      const r = run(enabled, broken, true);
      assert.deepEqual(r.result, on.result);
      assert.equal(r.count, 3);
      assert.equal(r.events.length, 0);
    }
  });
  test("stable actual inputs accepted with diagnostic enabled, disabled, or actual failing /dev/full stderr fd", () => {
    for (const [enabled, broken] of [
      [true, false],
      [false, false],
      [true, true],
    ]) {
      const r = run(enabled, broken, false);
      assert.equal(r.result.kind, "ok");
      assert.equal(r.count, 1);
      assert.equal(r.events.length, 0);
    }
  });
}
