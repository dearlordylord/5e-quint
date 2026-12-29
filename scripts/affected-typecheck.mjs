import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { verificationInputs } from "./verification-receipts.mjs";
import { workspaceProjectPaths } from "./workspace-projects.mjs";

const ROOT = resolve(import.meta.dirname, "..");

function capture(command, args, root = ROOT) {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || `${command} failed`);
  return result.stdout;
}

export function affectedPackages(packages, paths) {
  const owners = new Set();
  for (const path of paths) {
    const owner = packages.find((pkg) => path.startsWith(`${pkg.directory}/`));
    if (owner === undefined) return packages;
    owners.add(owner.name);
  }
  for (;;) {
    const previousSize = owners.size;
    for (const pkg of packages) {
      if (pkg.dependencies.some((name) => owners.has(name)))
        owners.add(pkg.name);
    }
    if (owners.size === previousSize)
      return packages.filter((pkg) => owners.has(pkg.name));
  }
}

export function typecheckExitCode(result, inputsStable) {
  if (result.status === 137 || result.signal === "SIGKILL") return 137;
  return result.status === 0 && inputsStable ? 0 : 1;
}

export function affectedWorkspace(root, revision) {
  const base = capture(
    "git",
    ["rev-parse", "--verify", "--end-of-options", `${revision}^{commit}`],
    root,
  ).trim();
  const packages = workspaceProjectPaths(root)
    .filter((path) => path !== root)
    .map((path) => {
      const manifest = JSON.parse(
        readFileSync(resolve(path, "package.json"), "utf8"),
      );
      assert.equal(
        typeof manifest.scripts?.typecheck,
        "string",
        `${manifest.name} must own a public typecheck`,
      );
      return {
        name: manifest.name,
        directory: relative(root, path),
        hasTests: typeof manifest.scripts?.test === "string",
        dependencies: Object.keys({
          ...manifest.dependencies,
          ...manifest.devDependencies,
          ...manifest.peerDependencies,
          ...manifest.optionalDependencies,
        }),
      };
    });
  const paths = [
    ...new Set(
      [
        ...capture(
          "git",
          ["diff", "--no-renames", "--name-only", "-z", base, "--"],
          root,
        ).split("\0"),
        ...capture(
          "git",
          ["ls-files", "--others", "--exclude-standard", "-z"],
          root,
        ).split("\0"),
      ].filter(Boolean),
    ),
  ];
  const affected = affectedPackages(packages, paths);
  return {
    base,
    revision: capture("git", ["rev-parse", "HEAD"], root).trim(),
    paths,
    lintPaths: paths.filter(
      (path) =>
        /\.(?:[cm]?[jt]sx?)$/u.test(path) &&
        !/\.gen\./u.test(path) &&
        existsSync(resolve(root, path)),
    ),
    packages,
    affected,
  };
}

export function workspaceTypecheckCommand(root) {
  const { scripts } = JSON.parse(
    readFileSync(resolve(root, "package.json"), "utf8"),
  );
  assert.equal(
    scripts?.typecheck,
    ". scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run typecheck:turbo",
    "Workspace typecheck public lock route is missing or changed",
  );
  assert.equal(
    scripts?.["typecheck:turbo"],
    "scripts/assert-resource-lock.sh broad && node scripts/typecheck-workspace.mjs",
    "Workspace typecheck under-broad route is missing or changed",
  );
  for (const file of [
    "scripts/typecheck-workspace.mjs",
    "tsconfig.workspace.json",
  ])
    assert(
      existsSync(resolve(root, file)),
      `Workspace typecheck requires ${file}`,
    );
  return {
    cwd: ".",
    argv: ["pnpm", "typecheck"],
    underBroadArgv: ["pnpm", "run", "typecheck:turbo"],
  };
}

export function verificationPlan(
  { base, revision, paths, lintPaths, packages, affected },
  { typechecks = "packages", workspaceCommand } = {},
) {
  assert(
    ["packages", "workspace"].includes(typechecks),
    "Unknown typecheck strategy",
  );
  if (typechecks === "workspace")
    assert(workspaceCommand, "Workspace typecheck route is required");
  const owner = (path) =>
    packages.find((pkg) => path.startsWith(`${pkg.directory}/`));
  const unownedPaths = paths.filter((path) => owner(path) === undefined);
  const sharedLintInputs =
    paths.some((path) =>
      /(?:^|\/)package\.json$|(?:^|\/)tsconfig[^/]*\.json$|^pnpm-(?:lock|workspace)\.yaml$|^oxlint\.|^scripts\/eslint-rules\//u.test(
        path,
      ),
    ) || unownedPaths.some((path) => /\.(?:[cm]?[jt]sx?)$/u.test(path));
  const command = (pkg, script) => ({
    package: pkg.name,
    cwd: pkg.directory,
    argv: ["pnpm", "--filter", pkg.name, "run", script],
  });
  const changedToolCatalog = paths.some((path) =>
    [
      "packages/mcp/src/chatgpt/battle-tool-registration.ts",
      "packages/mcp/src/chatgpt/battle-tool-plans.ts",
      "packages/mcp/src/chatgpt/battle-subject-exposure.ts",
      "packages/battle-runtime/src/battle-reducer/battle-codecs.ts",
    ].includes(path),
  );
  const changedDiceRefusals = paths.some((path) =>
    [
      "packages/battle-runtime/src/battle-reducer/unit-features.ts",
      "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/damage-helpers.ts",
      "packages/battle-runtime/src/battle-reducer/damage-helpers.ts",
    ].includes(path),
  );
  return {
    kind: "plan",
    base,
    revision,
    changedPaths: paths,
    earlyTests: [
      ...(paths.some((path) =>
        [
          "packages/surface/content/magic_item_potions_of_healing.dhall",
          "packages/surface/content/magic_item_potions_of_healing.json",
        ].includes(path),
      )
        ? [
            {
              package: "@dnd/character-battle-runtime",
              cwd: "packages/character-battle-runtime",
              argv: [
                "pnpm",
                "--filter",
                "@dnd/character-battle-runtime",
                "run",
                "test",
                "src/wand-of-paralysis-sdk-handoff.test.ts",
              ],
            },
            {
              package: "@dnd/mcp",
              cwd: "packages/mcp",
              argv: [
                "pnpm",
                "--filter",
                "@dnd/mcp",
                "run",
                "test",
                "src/starting-equipment-weapons-play.test.ts",
                "src/potion-of-healing-created-play.test.ts",
                "src/creation-fixture-options.test.ts",
              ],
            },
          ]
        : []),
      ...(changedToolCatalog
        ? [
            {
              package: "@dnd/mcp",
              cwd: "packages/mcp",
              argv: [
                "pnpm",
                "--filter",
                "@dnd/mcp",
                "run",
                "test",
                "src/hosted-protocol-host-factory.test.ts",
                "src/chatgpt/tool-surface.test.ts",
                "src/http-stdio-parity.test.ts",
              ],
            },
          ]
        : []),
      ...(paths.includes(
        "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/ongoing-spell-end.ts",
      )
        ? [
            {
              package: "@dnd/battle-runtime",
              cwd: "packages/battle-runtime",
              argv: [
                "pnpm",
                "--filter",
                "@dnd/battle-runtime",
                "run",
                "test",
                "src/unit-profile-admission-resilient-sphere.test.ts",
              ],
            },
          ]
        : []),
      ...(changedDiceRefusals
        ? [
            {
              package: "@dnd/battle-runtime",
              cwd: "packages/battle-runtime",
              argv: [
                "pnpm",
                "--filter",
                "@dnd/battle-runtime",
                "run",
                "test",
                "src/dragonborn-breath-weapon-runtime.test.ts",
                "src/druid-lands-aid-area-save-damage-healing.test.ts",
              ],
            },
          ]
        : []),
      ...(changedDiceRefusals
        ? [
            {
              package: "@dnd/mcp",
              cwd: "packages/mcp",
              argv: [
                "pnpm",
                "--filter",
                "@dnd/mcp",
                "run",
                "test",
                "src/cleric-divine-spark-play.test.ts",
                "src/lowering-dice-features-play.test.ts",
              ],
            },
          ]
        : []),
      ...(paths.includes(
        "packages/battle-runtime/src/battle-reducer/spells-targeting.ts",
      )
        ? [
            {
              package: "@dnd/mcp",
              cwd: "packages/mcp",
              argv: [
                "pnpm",
                "--filter",
                "@dnd/mcp",
                "run",
                "test",
                "src/impossible-readied-spell.test.ts",
                "src/resilient-sphere-played.test.ts",
                "src/sphere-and-familiar-targets-play.test.ts",
              ],
            },
          ]
        : []),
    ],
    unownedPaths,
    packages: affected.map((pkg) => ({
      name: pkg.name,
      directory: pkg.directory,
      reason: paths.some((path) => owner(path)?.name === pkg.name)
        ? "changed-package"
        : unownedPaths.length > 0
          ? "workspace-fallback"
          : "downstream-consumer",
      hasTests: pkg.hasTests,
    })),
    typechecks: affected.map((pkg) => command(pkg, "typecheck")),
    typecheckExecution: {
      strategy: typechecks,
      commands:
        affected.length === 0
          ? []
          : typechecks === "workspace"
            ? [workspaceCommand]
            : affected.map((pkg) => command(pkg, "typecheck")),
    },
    lints:
      sharedLintInputs || lintPaths.length > 0
        ? [
            {
              cwd: ".",
              underBroadArgv: [
                "node",
                "scripts/run-oxlint.mjs",
                ...(sharedLintInputs ? [] : lintPaths),
              ],
              argv: [
                "pnpm",
                "lint:oxlint",
                ...(sharedLintInputs ? [] : lintPaths),
              ],
            },
          ]
        : [],
    tests: affected
      .filter((pkg) => pkg.hasTests)
      .map((pkg) => command(pkg, "test")),
  };
}

function main() {
  const args = process.argv.slice(2);
  assert(
    args.length === 0 || (args.length === 2 && args[0] === "--base"),
    "Usage: pnpm typecheck:affected [--base <revision>]",
  );
  const lock = spawnSync("bash", ["scripts/assert-resource-lock.sh", "broad"], {
    cwd: ROOT,
    stdio: "inherit",
  });
  assert.equal(
    lock.status,
    0,
    "Use the public pnpm typecheck:affected command",
  );
  const fingerprint = verificationInputs(ROOT);
  const { base, affected } = affectedWorkspace(ROOT, args[1] ?? "HEAD");
  const startedAt = performance.now();
  const result =
    affected.length === 0
      ? { status: 0 }
      : spawnSync(
          "pnpm",
          [
            ...affected.flatMap((pkg) => ["--filter", pkg.name]),
            "--workspace-concurrency=1",
            "--recursive",
            "run",
            "typecheck",
          ],
          { cwd: ROOT, stdio: "inherit" },
        );
  const stable = fingerprint === verificationInputs(ROOT);
  const exitCode = typecheckExitCode(result, stable);
  const execution =
    result.error !== undefined
      ? { kind: "spawnFailure", message: result.error.message }
      : result.signal != null
        ? { kind: "signal", signal: result.signal }
        : { kind: "exit", code: result.status };
  const evidence = {
    revision: capture("git", ["rev-parse", "HEAD"]).trim(),
    base,
    inputSha256: fingerprint,
    packages: affected.map((pkg) => pkg.name),
    durationMilliseconds: Math.round(performance.now() - startedAt),
    status: exitCode === 0 ? "PASS" : "FAIL",
    execution,
    inputsStable: stable,
  };
  process.stdout.write(`${JSON.stringify(evidence)}\n`);
  process.exitCode = exitCode;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    main();
  } catch (error) {
    if (error?.exitCode !== 137) throw error;
    console.error(error.stack);
    process.exitCode = 137;
  }
}
