import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const source = dirname(fileURLToPath(import.meta.url));
const inventory = ["list", "--recursive", "--depth", "-1", "--json"];
const commands = [
  ["--filter", "@dnd/mcp", "run", "check:continuation-codec"],
  ["exec", "tsc", "-p", "tsconfig.workspace.json", "--checkers", "2"],
  [
    "--filter",
    "@fixture/browser",
    "--filter",
    "@fixture/cli",
    "--workspace-concurrency=1",
    "--recursive",
    "--no-bail",
    "run",
    "typecheck",
  ],
];

// Run the actual entry point; only pnpm is replaced. No compiler is invoked.
function runFixture({ stage, outcome, memory = {} }) {
  const root = mkdtempSync(join(tmpdir(), "typecheck-workspace-runner-"));
  try {
    const put = (path, body) => {
      const target = join(root, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, body);
    };
    for (const name of ["typecheck-workspace.mjs", "workspace-projects.mjs"]) {
      mkdirSync(join(root, "scripts"), { recursive: true });
      copyFileSync(join(source, name), join(root, "scripts", name));
    }
    mkdirSync(join(root, "node_modules"), { recursive: true });
    symlinkSync(
      dirname(require.resolve("typescript/package.json")),
      join(root, "node_modules/typescript"),
      "dir",
    );
    const config = { compilerOptions: { strict: true }, include: ["**/*.ts"] };
    put(
      "tsconfig.workspace.json",
      JSON.stringify({ ...config, include: ["packages/mcp/**/*.ts"] }),
    );
    for (const [directory, name, typecheck] of [
      ["mcp", "@dnd/mcp", "pnpm run check:continuation-codec && tsc --noEmit"],
      ["browser", "@fixture/browser", "tsc --noEmit"],
      ["cli", "@fixture/cli", "tsc --noEmit"],
    ]) {
      put(`packages/${directory}/tsconfig.json`, JSON.stringify(config));
      put(
        `packages/${directory}/package.json`,
        JSON.stringify({ name, scripts: { typecheck } }),
      );
    }
    put(
      "bin/pnpm",
      `#!${process.execPath}
const fs = require("node:fs");
const path = require("node:path");
const argv = process.argv.slice(2);
const log = path.join(process.env.FIXTURE_ROOT, "calls.jsonl");
const calls = fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\\n") : [];
fs.appendFileSync(log, JSON.stringify({argv, cwd: process.cwd(), memory: process.env.GOMEMLIMIT}) + "\\n");
if (argv[0] === "list") {
  console.log(JSON.stringify([".", "packages/mcp", "packages/browser", "packages/cli"].map(p => ({path: path.resolve(process.env.FIXTURE_ROOT, p)}))));
} else if (calls.length - 1 === Number(process.env.FIXTURE_STAGE)) {
  if (process.env.FIXTURE_OUTCOME === "SIGKILL") process.kill(process.pid, "SIGKILL");
  else process.exit(Number(process.env.FIXTURE_OUTCOME));
}
`,
    );
    // Executable permission belongs only to the synthetic pnpm, not product files.
    chmodSync(join(root, "bin/pnpm"), 0o755);
    const env = { ...process.env };
    delete env.GOMEMLIMIT;
    delete env.DND_LOCK_DEFAULT_GOMEMLIMIT;
    const result = spawnSync(
      process.execPath,
      [join(root, "scripts/typecheck-workspace.mjs")],
      {
        cwd: tmpdir(),
        encoding: "utf8",
        timeout: 10_000,
        env: {
          ...env,
          ...memory,
          PATH: `${join(root, "bin")}:${env.PATH ?? ""}`,
          FIXTURE_ROOT: root,
          FIXTURE_STAGE: String(stage ?? -1),
          FIXTURE_OUTCOME: String(outcome ?? 0),
        },
      },
    );
    assert.equal(result.error, undefined, result.stderr);
    assert.equal(result.signal, null, result.stderr);
    const calls = readFileSync(join(root, "calls.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    return { status: result.status, stderr: result.stderr, calls, root };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function assertCalls(result, count, memory = "6GiB") {
  assert.deepEqual(
    result.calls.map(({ argv }) => argv),
    [inventory, ...commands.slice(0, count)],
  );
  for (const call of result.calls) {
    assert.equal(call.cwd, resolve(result.root));
    assert.equal(call.memory, memory);
  }
}

for (const [stage, name] of [
  "codec",
  "shared program",
  "standalone packages",
].entries()) {
  test(`${name} failure stops before any subsequent command`, () => {
    const result = runFixture({ stage, outcome: 2 });
    assert.equal(result.status, 1, result.stderr);
    assertCalls(result, stage + 1);
  });
  for (const outcome of [137, "SIGKILL"]) {
    test(`${name} preserves emergency outcome ${outcome}`, () => {
      const result = runFixture({ stage, outcome });
      assert.equal(result.status, 137, result.stderr);
      assertCalls(result, stage + 1);
    });
  }
}

test("success keeps ordered commands, workspace inventory, cwd and explicit memory", () => {
  const result = runFixture({ memory: { GOMEMLIMIT: "8GiB" } });
  assert.equal(result.status, 0, result.stderr);
  assertCalls(result, 3, "8GiB");
});
