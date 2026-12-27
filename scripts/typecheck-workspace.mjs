import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { workspaceProjectPaths } from "./workspace-projects.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const CONFIG = "tsconfig.workspace.json";

// These change where modules resolve or what is written, not what is an error.
const NEUTRAL_OPTIONS = new Set(["paths", "resolveJsonModule"]);

/** The shared program keeps over 4 GiB live, more than the lock's default. */
export function memoryLimit({ GOMEMLIMIT, DND_LOCK_DEFAULT_GOMEMLIMIT }) {
  return !GOMEMLIMIT || GOMEMLIMIT === DND_LOCK_DEFAULT_GOMEMLIMIT
    ? "6GiB"
    : GOMEMLIMIT;
}

function readConfig(path) {
  const { config, error } = ts.readConfigFile(path, (file) =>
    readFileSync(file, "utf8"),
  );
  assert.equal(error, undefined, `${path} must parse`);
  return config;
}

/** Options for which the shared program would check a package less strictly. */
export function weakenedOptions(shared, own) {
  return [...new Set([...Object.keys(shared), ...Object.keys(own)])]
    .filter((name) => !NEUTRAL_OPTIONS.has(name))
    .filter((name) => {
      const [sharedValue, ownValue] = [shared[name], own[name]];
      if (JSON.stringify(sharedValue) === JSON.stringify(ownValue))
        return false;
      const sharedOnlyAddsAFlag =
        sharedValue === true && (ownValue === undefined || ownValue === false);
      return !(sharedOnlyAddsAFlag && name !== "skipLibCheck");
    });
}

// The shared program reads neither `extends`, `files` nor a package's `include`.
function assertPlainConfig({ name, directory, config }) {
  assert.deepEqual(
    { keys: Object.keys(config).sort(), include: config.include },
    { keys: ["compilerOptions", "include"], include: ["**/*.ts"] },
    `${name}: tsconfig.json must hold only "compilerOptions" and "include": ["**/*.ts"]. Remove the rest, or take ${directory} out of ${CONFIG} so that it is checked alone.`,
  );
}

// The shared run calls no package script; of their extras it repeats only this.
const EXTRA_CHECKS = { "@dnd/mcp": "pnpm run check:continuation-codec && " };

function assertPlainScript({ name, directory, script }) {
  const extra = EXTRA_CHECKS[name] ?? "";
  const plain = `${extra}tsc --noEmit`;
  assert(
    [plain, `${plain} --singleThreaded`].includes(script),
    `${name}: \`pnpm typecheck\` does not call this package's "typecheck" script, so it must be "${plain}". Run anything more from scripts/typecheck-workspace.mjs, or take ${directory} out of ${CONFIG} so that it is checked alone.`,
  );
}

/** Splits the workspace into the shared program and packages checked alone. */
export function typecheckPlan(shared, packages) {
  const included = new Set(
    shared.include.map((pattern) => {
      const match = /^(packages\/[^/*]+)\/\*\*\/\*\.ts$/u.exec(pattern);
      assert(match, `${CONFIG} must include whole packages, not ${pattern}`);
      return match[1];
    }),
  );
  for (const pkg of packages.filter(({ directory }) =>
    included.has(directory),
  )) {
    assertPlainConfig(pkg);
    assertPlainScript(pkg);
    assert.deepEqual(
      weakenedOptions(shared.compilerOptions, pkg.config.compilerOptions),
      [],
      `${pkg.name} is stricter than ${CONFIG}`,
    );
  }
  const known = new Set(packages.map(({ directory }) => directory));
  assert.deepEqual(
    [...included].filter((directory) => !known.has(directory)),
    [],
    `${CONFIG} includes packages that are not in the workspace`,
  );
  return {
    alone: packages.filter(({ directory }) => !included.has(directory)),
  };
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.signal === "SIGKILL" || result.status === 137) process.exit(137);
  return result.status === 0;
}

function main() {
  process.env.GOMEMLIMIT = memoryLimit(process.env);
  const shared = readConfig(resolve(ROOT, CONFIG));
  const packages = workspaceProjectPaths(ROOT)
    .filter((path) => path !== ROOT)
    .map((path) => {
      const manifest = JSON.parse(
        readFileSync(resolve(path, "package.json"), "utf8"),
      );
      return {
        name: manifest.name,
        script: manifest.scripts?.typecheck,
        directory: relative(ROOT, path),
        config: readConfig(resolve(path, "tsconfig.json")),
      };
    });
  const { alone } = typecheckPlan(shared, packages);
  const passed = [
    run("pnpm", ["--filter", "@dnd/mcp", "run", "check:continuation-codec"]),
    run("pnpm", ["exec", "tsc", "-p", CONFIG, "--checkers", "2"]),
    run("pnpm", [
      ...alone.flatMap(({ name }) => ["--filter", name]),
      "--workspace-concurrency=1",
      "--recursive",
      "--no-bail",
      "run",
      "typecheck",
    ]),
  ];
  process.exitCode = passed.every(Boolean) ? 0 : 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  main();
