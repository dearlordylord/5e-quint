import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  affectedPackages,
  typecheckExitCode,
  verificationPlan,
} from "./affected-typecheck.mjs";

const packages = [
  { name: "core", directory: "packages/core", dependencies: [] },
  { name: "consumer", directory: "packages/consumer", dependencies: ["core"] },
  { name: "app", directory: "packages/app", dependencies: ["consumer"] },
  { name: "independent", directory: "packages/independent", dependencies: [] },
];

test("shared source changes include transitive consumers", () => {
  assert.deepEqual(
    affectedPackages(packages, ["packages/core/src/types.ts"]).map(
      ({ name }) => name,
    ),
    ["core", "consumer", "app"],
  );
});
test("changed test files include their owning package and consumers", () => {
  assert.deepEqual(
    affectedPackages(packages, ["packages/consumer/src/check.test.ts"]).map(
      ({ name }) => name,
    ),
    ["consumer", "app"],
  );
});
test("root configuration and unknown ownership fail closed to all packages", () => {
  for (const path of [
    "tsconfig.json",
    "packages/unknown/src/check.ts",
    "scripts/check.mjs",
  ])
    assert.deepEqual(affectedPackages(packages, [path]), packages);
});
test("no changes require no package checks", () => {
  assert.deepEqual(affectedPackages(packages, []), []);
});

test("each known ChatGPT catalog producer requires all three complete early consumers", () => {
  const mcp = {
    name: "@dnd/mcp",
    directory: "packages/mcp",
    hasTests: true,
  };
  const plan = (paths) =>
    verificationPlan({
      base: "base",
      revision: "head",
      paths,
      lintPaths: paths,
      packages: [mcp],
      affected: [mcp],
    });
  const expected = [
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
  ];
  const triggers = [
    "packages/mcp/src/chatgpt/battle-tool-registration.ts",
    "packages/mcp/src/chatgpt/battle-tool-plans.ts",
    "packages/mcp/src/chatgpt/battle-subject-exposure.ts",
  ];
  for (const paths of [...triggers.map((path) => [path]), triggers]) {
    const result = plan(paths);
    assert.deepEqual(result.earlyTests, expected);
    assert.deepEqual(result.tests, [
      {
        package: "@dnd/mcp",
        cwd: "packages/mcp",
        argv: ["pnpm", "--filter", "@dnd/mcp", "run", "test"],
      },
    ]);
    assert.deepEqual(result.typechecks, [
      {
        package: "@dnd/mcp",
        cwd: "packages/mcp",
        argv: ["pnpm", "--filter", "@dnd/mcp", "run", "typecheck"],
      },
    ]);
    assert.deepEqual(result.packages, plan(triggers).packages);
  }
  for (const paths of [
    [],
    ["packages/mcp/src/chatgpt/unrelated.ts"],
    ["packages/mcp/src/chatgpt/battle-tool-registration.test.ts"],
    ["packages/mcp/src/chatgpt/battle-tool-registration.ts.extra"],
  ])
    assert.deepEqual(plan(paths).earlyTests, []);
});

test("the Battle fill codec also requires complete tool-catalog consumers", () => {
  const battle = {
    name: "@dnd/battle-runtime",
    directory: "packages/battle-runtime",
    hasTests: true,
  };
  const mcp = { name: "@dnd/mcp", directory: "packages/mcp", hasTests: true };
  const plan = (path) =>
    verificationPlan({
      base: "base",
      revision: "head",
      paths: [path],
      lintPaths: [path],
      packages: [battle, mcp],
      affected: [battle, mcp],
    });
  const path = "packages/battle-runtime/src/battle-reducer/battle-codecs.ts";
  const result = plan(path);
  assert.deepEqual(
    result.earlyTests,
    plan("packages/mcp/src/chatgpt/battle-tool-registration.ts").earlyTests,
  );
  assert.equal(result.earlyTests.length, 1);
  assert.deepEqual(result.earlyTests[0].argv.slice(5), [
    "src/hosted-protocol-host-factory.test.ts",
    "src/chatgpt/tool-surface.test.ts",
    "src/http-stdio-parity.test.ts",
  ]);
  assert.deepEqual(
    result.tests.map(({ package: name }) => name),
    [battle.name, mcp.name],
  );
  assert.deepEqual(
    result.typechecks.map(({ package: name }) => name),
    [battle.name, mcp.name],
  );
  for (const other of [
    path.replace(".ts", ".test.ts"),
    `${path}.extra`,
    "packages/mcp/src/play-session-continuation-descriptor.gen.ts",
  ])
    assert.deepEqual(plan(other).earlyTests, []);
});

test("typecheck failures and changed inputs cannot pass; emergency outcomes retain 137", () => {
  assert.equal(typecheckExitCode({ status: 0 }, true), 0);
  assert.equal(typecheckExitCode({ status: 0 }, false), 1);
  assert.equal(typecheckExitCode({ status: 2 }, true), 1);
  assert.equal(typecheckExitCode({ status: 137 }, true), 137);
  assert.equal(
    typecheckExitCode({ status: null, signal: "SIGKILL" }, false),
    137,
  );
});

function planFixture(t) {
  const root = mkdtempSync(join(tmpdir(), "dnd-verification-plan-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (command, args) =>
    spawnSync(command, args, { cwd: root, encoding: "utf8" });
  const git = (...args) => {
    const result = run("git", args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  mkdirSync(join(root, "scripts"));
  for (const file of [
    "affected-typecheck.mjs",
    "plan-verification.mjs",
    "workspace-projects.mjs",
    "verification-receipts.mjs",
  ])
    copyFileSync(join(import.meta.dirname, file), join(root, "scripts", file));
  writeFileSync(
    join(root, "scripts/record-execution.cjs"),
    'require("node:fs").writeFileSync(require("node:path").join(__dirname,"unexpected-check"),JSON.stringify({cwd:process.cwd()}));\n',
  );
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      private: true,
      scripts: {
        typecheck:
          ". scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run typecheck:turbo",
        "typecheck:turbo":
          "scripts/assert-resource-lock.sh broad && node scripts/typecheck-workspace.mjs",
      },
    }),
  );
  writeFileSync(
    join(root, "scripts/typecheck-workspace.mjs"),
    'throw new Error("planning must not execute this");\n',
  );
  writeFileSync(join(root, "tsconfig.workspace.json"), "{}\n");
  writeFileSync(
    join(root, "pnpm-workspace.yaml"),
    "packages:\n  - packages/*\n",
  );
  const manifests = [
    { name: "surface", dependencies: {} },
    { name: "sheet", dependencies: { surface: "workspace:*" } },
    { name: "battle", dependencies: { surface: "workspace:*" } },
    { name: "mcp", dependencies: { sheet: "workspace:*" } },
    { name: "unrelated", dependencies: {} },
    { name: "prototype", dependencies: {}, test: false },
  ];
  for (const { name, dependencies, test: hasTests = true } of manifests) {
    mkdirSync(join(root, "packages", name, "content"), { recursive: true });
    writeFileSync(
      join(root, "packages", name, "package.json"),
      JSON.stringify({
        name,
        private: true,
        dependencies,
        scripts: {
          typecheck: "node ../../scripts/record-execution.cjs",
          ...(hasTests
            ? { test: "node ../../scripts/record-execution.cjs" }
            : {}),
        },
      }),
    );
  }
  writeFileSync(
    join(root, "packages/surface/content/summon_dragon.json"),
    '{"materialCostGp":null}\n',
  );
  git("init", "--quiet");
  git("add", ".");
  const commit = () =>
    git(
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "--quiet",
      "-m",
      "fixture",
    );
  commit();
  const base = git("rev-parse", "HEAD");
  const plan = (...args) =>
    run(process.execPath, ["scripts/plan-verification.mjs", ...args]);
  return { root, git, commit, base, plan };
}

test("committed Surface data changes plan Sheet, Runtime and transitive consumers without running checks", (t) => {
  const fixture = planFixture(t);
  writeFileSync(
    join(fixture.root, "packages/surface/content/summon_dragon.json"),
    '{"materialCostGp":500}\n',
  );
  fixture.git("add", ".");
  fixture.commit();
  const before = fixture.git("status", "--porcelain");
  assert.equal(before, "");
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.equal(plan.kind, "plan");
  assert.equal(plan.base, fixture.base);
  assert.equal(plan.revision, fixture.git("rev-parse", "HEAD"));
  assert.deepEqual(plan.changedPaths, [
    "packages/surface/content/summon_dragon.json",
  ]);
  assert.deepEqual(plan.packages.map(({ name }) => name).sort(), [
    "battle",
    "mcp",
    "sheet",
    "surface",
  ]);
  assert.equal(
    plan.packages.find(({ name }) => name === "sheet").reason,
    "downstream-consumer",
  );
  for (const script of ["typecheck", "test"]) {
    const commands = plan[script === "test" ? "tests" : "typechecks"];
    assert.deepEqual(
      commands.find(({ package: name }) => name === "sheet"),
      {
        package: "sheet",
        cwd: "packages/sheet",
        argv: ["pnpm", "--filter", "sheet", "run", script],
      },
    );
  }
  assert.equal(fixture.git("status", "--porcelain"), before);
  assert.equal(
    existsSync(join(fixture.root, "scripts/unexpected-check")),
    false,
  );
  assert.equal(existsSync(join(fixture.root, "node_modules")), false);
});

test("unowned root inputs widen the plan to every package and expose packages without tests", (t) => {
  const fixture = planFixture(t);
  mkdirSync(join(fixture.root, "plans"));
  writeFileSync(join(fixture.root, "plans/catalog.json"), "{}\n");
  writeFileSync(
    join(fixture.root, "packages/surface/content/summon_dragon.json"),
    '{"materialCostGp":500}\n',
  );
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.unownedPaths, ["plans/catalog.json"]);
  assert.equal(plan.packages.length, 6);
  assert.equal(plan.typechecks.length, 6);
  assert.equal(plan.tests.length, 5);
  assert.deepEqual(plan.changedPaths, [
    "packages/surface/content/summon_dragon.json",
    "plans/catalog.json",
  ]);
  assert.equal(
    plan.packages.find(({ name }) => name === "surface").reason,
    "changed-package",
  );
  assert.deepEqual(
    plan.packages.find(({ name }) => name === "prototype"),
    {
      name: "prototype",
      directory: "packages/prototype",
      reason: "workspace-fallback",
      hasTests: false,
    },
  );
  assert(!plan.tests.some(({ package: name }) => name === "prototype"));
});

test("a planned package command uses the owning directory even when launched from the workspace root", (t) => {
  const fixture = planFixture(t);
  writeFileSync(
    join(fixture.root, "packages/surface/content/summon_dragon.json"),
    '{"materialCostGp":500}\n',
  );
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  const [command, ...args] = plan.tests.find(
    ({ package: name }) => name === "sheet",
  ).argv;
  const execution = spawnSync(command, args, {
    cwd: fixture.root,
    encoding: "utf8",
  });
  assert.equal(execution.status, 0, execution.stderr);
  const marker = JSON.parse(
    readFileSync(join(fixture.root, "scripts/unexpected-check"), "utf8"),
  );
  assert.equal(marker.cwd, join(fixture.root, "packages/sheet"));
});

test("planning requires an explicit base instead of silently treating a clean composition as no work", (t) => {
  const fixture = planFixture(t);
  for (const args of [[], ["--base"], ["--base", fixture.base, "extra"]]) {
    const result = fixture.plan(...args);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /plan:verification --base/);
  }
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.changedPaths, []);
  assert.deepEqual(plan.packages, []);
  assert.deepEqual(plan.lints, []);
});

test("changed test code selects the current public type-aware lint before expensive checks", (t) => {
  const fixture = planFixture(t);
  const file = "packages/surface/src/surface/schema-base.test.ts";
  mkdirSync(join(fixture.root, "packages/surface/src/surface"), {
    recursive: true,
  });
  writeFileSync(
    join(fixture.root, file),
    "const encodedRange = { normal: 0, long: 30 };\ntype Encoded = typeof encodedRange;\n",
  );
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.lints, [
    {
      cwd: ".",
      argv: ["pnpm", "lint:oxlint", file],
      underBroadArgv: ["node", "scripts/run-oxlint.mjs", file],
    },
  ]);
  assert.equal(
    existsSync(join(fixture.root, "scripts/unexpected-check")),
    false,
  );
});

test("shared lint policy changes select full lint rather than just checking the config file", (t) => {
  const fixture = planFixture(t);
  writeFileSync(join(fixture.root, "oxlint.config.ts"), "export default {};\n");
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).lints, [
    {
      cwd: ".",
      argv: ["pnpm", "lint:oxlint"],
      underBroadArgv: ["node", "scripts/run-oxlint.mjs"],
    },
  ]);
});

test("data-only changes do not invent a lint run with an empty source inventory", (t) => {
  const fixture = planFixture(t);
  writeFileSync(
    join(fixture.root, "packages/surface/content/summon_dragon.json"),
    '{"materialCostGp":500}\n',
  );
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).lints, []);
});

test("the affected typecheck entrypoint cannot return a successful plan even without lifecycle environment", (t) => {
  const fixture = planFixture(t);
  for (const lifecycle of [
    undefined,
    "typecheck:affected",
    "plan:verification",
  ]) {
    const env = { ...process.env };
    if (lifecycle === undefined) delete env.npm_lifecycle_event;
    else env.npm_lifecycle_event = lifecycle;
    const result = spawnSync(
      process.execPath,
      ["scripts/affected-typecheck.mjs", "--plan", "--base", fixture.base],
      { cwd: fixture.root, encoding: "utf8", env },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Usage: pnpm typecheck:affected/);
    assert.equal(result.stdout, "");
  }
});

test("lint follows Oxlint policy for generated directories and declarations", (t) => {
  const fixture = planFixture(t);
  const files = [
    "packages/surface/src/generated/aggregate.ts",
    "packages/surface/src/ambient.d.ts",
  ];
  for (const file of files) {
    mkdirSync(join(fixture.root, file, ".."), { recursive: true });
    writeFileSync(join(fixture.root, file), "export {};\n");
  }
  const result = fixture.plan("--base", fixture.base);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).lints[0].argv, [
    "pnpm",
    "lint:oxlint",
    ...files.slice().sort(),
  ]);
});

test("JSON inputs of shared lint rules select full root lint", (t) => {
  for (const file of [
    "scripts/eslint-rules/explicit-call-results-files.json",
    "scripts/eslint-rules/workspace-import-direction-policy.json",
  ]) {
    const fixture = planFixture(t);
    mkdirSync(join(fixture.root, "scripts/eslint-rules"), { recursive: true });
    writeFileSync(join(fixture.root, file), "[]\n");
    const result = fixture.plan("--base", fixture.base);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout).lints, [
      {
        cwd: ".",
        argv: ["pnpm", "lint:oxlint"],
        underBroadArgv: ["node", "scripts/run-oxlint.mjs"],
      },
    ]);
  }
});

test("workspace execution replaces repeated calls without changing affected inventory or running checks", (t) => {
  const fixture = planFixture(t);
  writeFileSync(
    join(fixture.root, "packages/surface/content/summon_dragon.json"),
    "{}\n",
  );
  const ordinary = fixture.plan("--base", fixture.base);
  const selected = fixture.plan(
    "--base",
    fixture.base,
    "--typechecks",
    "workspace",
  );
  assert.equal(ordinary.status, 0, ordinary.stderr);
  assert.equal(selected.status, 0, selected.stderr);
  const defaultPlan = JSON.parse(ordinary.stdout);
  const workspacePlan = JSON.parse(selected.stdout);
  assert.deepEqual(workspacePlan.packages, defaultPlan.packages);
  assert.deepEqual(workspacePlan.typechecks, defaultPlan.typechecks);
  assert.deepEqual(defaultPlan.typecheckExecution, {
    strategy: "packages",
    commands: defaultPlan.typechecks,
  });
  assert.equal(defaultPlan.typecheckExecution.commands.length, 4);
  assert.deepEqual(workspacePlan.typecheckExecution, {
    strategy: "workspace",
    commands: [
      {
        cwd: ".",
        argv: ["pnpm", "typecheck"],
        underBroadArgv: ["pnpm", "run", "typecheck:turbo"],
      },
    ],
  });
  assert.equal(
    existsSync(join(fixture.root, "scripts/unexpected-check")),
    false,
  );
  assert.equal(existsSync(join(fixture.root, "node_modules")), false);
});

test("workspace selection has no execution when nothing changed", (t) => {
  const fixture = planFixture(t);
  const result = fixture.plan(
    "--base",
    fixture.base,
    "--typechecks",
    "workspace",
  );
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).typecheckExecution, {
    strategy: "workspace",
    commands: [],
  });
});

test("workspace planning fails closed for missing or changed routes", (t) => {
  for (const missing of [
    "typecheck",
    "typecheck:turbo",
    "scripts/typecheck-workspace.mjs",
    "tsconfig.workspace.json",
  ]) {
    const fixture = planFixture(t);
    if (missing.startsWith("scripts/") || missing.endsWith(".json")) {
      rmSync(join(fixture.root, missing));
    } else {
      const path = join(fixture.root, "package.json");
      const manifest = JSON.parse(readFileSync(path, "utf8"));
      manifest.scripts[missing] = "node scripts/record-execution.cjs";
      writeFileSync(path, JSON.stringify(manifest));
    }
    const result = fixture.plan(
      "--base",
      fixture.base,
      "--typechecks",
      "workspace",
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Workspace typecheck/);
    assert.equal(result.stdout, "");
  }
});

test("planner rejects unknown strategies, incomplete options and extra arguments", (t) => {
  const fixture = planFixture(t);
  for (const tail of [
    ["--typechecks", "turbo"],
    ["--typechecks"],
    ["--unknown", "workspace"],
    ["--typechecks", "workspace", "extra"],
  ]) {
    const result = fixture.plan("--base", fixture.base, ...tail);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Usage:/);
    assert.equal(result.stdout, "");
  }
});

test("ongoing spell end membership guard requires the complete Sphere runtime consumer", () => {
  const plan = (paths) =>
    verificationPlan({
      base: "base",
      revision: "head",
      paths,
      lintPaths: [],
      packages,
      affected: packages,
    });
  const guard =
    "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/ongoing-spell-end.ts";
  const actual = plan([guard]);
  assert.deepEqual(actual.earlyTests, [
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
  ]);
  const catalog = "packages/battle-runtime/src/battle-reducer/battle-codecs.ts";
  assert.deepEqual(plan([catalog, guard, guard]).earlyTests, [
    ...plan([catalog]).earlyTests,
    ...actual.earlyTests,
  ]);
  for (const field of [
    "packages",
    "typechecks",
    "typecheckExecution",
    "tests",
    "lints",
  ])
    assert.deepEqual(
      actual[field],
      plan([guard.replace("ongoing-spell-end.ts", "other.ts")])[field],
    );
});

test("Sphere consumer prerequisite does not broaden to unrelated or test paths", () => {
  for (const path of [
    "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/other.ts",
    "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/ongoing-spell-end.test.ts",
    "packages/battle-runtime/src/unit-profile-admission-resilient-sphere.test.ts",
  ]) {
    const actual = verificationPlan({
      base: "base",
      revision: "head",
      paths: [path],
      lintPaths: [],
      packages,
      affected: packages,
    });
    assert.deepEqual(actual.earlyTests, []);
  }
});

test("unit-feature dice refusals require both complete existing consumers", () => {
  const plan = (paths) =>
    verificationPlan({
      base: "base",
      revision: "head",
      paths,
      lintPaths: [],
      packages,
      affected: packages,
    });
  const unitFeatures =
    "packages/battle-runtime/src/battle-reducer/unit-features.ts";
  const damageHelpers =
    "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/damage-helpers.ts";
  const expected = [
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
  ];
  for (const paths of [
    [unitFeatures],
    [damageHelpers],
    ["packages/battle-runtime/src/battle-reducer/damage-helpers.ts"],
    [unitFeatures, damageHelpers, unitFeatures],
  ])
    assert.deepEqual(plan(paths).earlyTests, expected);
  const catalog = "packages/battle-runtime/src/battle-reducer/battle-codecs.ts";
  const sphere =
    "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/ongoing-spell-end.ts";
  assert.deepEqual(plan([catalog, sphere, unitFeatures]).earlyTests, [
    ...plan([catalog]).earlyTests,
    ...plan([sphere]).earlyTests,
    ...expected,
  ]);
  for (const field of [
    "packages",
    "typechecks",
    "typecheckExecution",
    "tests",
    "lints",
  ])
    assert.deepEqual(
      plan([unitFeatures])[field],
      plan(["packages/battle-runtime/src/battle-reducer/other.ts"])[field],
    );
});

test("dice refusal prerequisites do not trigger for unrelated files or the consumer tests themselves", () => {
  for (const path of [
    "packages/battle-runtime/src/battle-reducer/unit-features.test.ts",
    "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/damage-helpers.test.ts",
    "packages/battle-runtime/src/dragonborn-breath-weapon-runtime.test.ts",
    "packages/battle-runtime/src/druid-lands-aid-area-save-damage-healing.test.ts",
  ])
    assert.deepEqual(
      verificationPlan({
        base: "base",
        revision: "head",
        paths: [path],
        lintPaths: [],
        packages,
        affected: packages,
      }).earlyTests,
      [],
    );
});

test("spell targeting changes require all three complete Total Cover play consumers", () => {
  const plan = (paths) =>
    verificationPlan({
      base: "base",
      revision: "head",
      paths,
      lintPaths: [],
      packages,
      affected: packages,
    });
  const producer =
    "packages/battle-runtime/src/battle-reducer/spells-targeting.ts";
  const expected = [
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
  ];
  assert.deepEqual(plan([producer]).earlyTests, expected);
  assert.deepEqual(plan([producer, producer]).earlyTests, expected);
  for (const path of [
    producer.replace(".ts", ".test.ts"),
    "packages/mcp/src/resilient-sphere-played.test.ts",
    "packages/battle-runtime/src/battle-reducer/spells-resolve.test.ts",
  ])
    assert.deepEqual(plan([path]).earlyTests, []);
  const dice = "packages/battle-runtime/src/battle-reducer/unit-features.ts";
  assert.deepEqual(plan([dice, producer]).earlyTests, [
    ...plan([dice]).earlyTests,
    ...expected,
  ]);
  for (const field of [
    "packages",
    "typechecks",
    "typecheckExecution",
    "tests",
    "lints",
  ])
    assert.deepEqual(
      plan([producer])[field],
      plan(["packages/battle-runtime/src/battle-reducer/other.ts"])[field],
    );
});

test("healing potion data requires complete inventory and character purchase consumers", () => {
  const plan = (paths) =>
    verificationPlan({
      base: "base",
      revision: "head",
      paths,
      lintPaths: [],
      packages,
      affected: packages,
    });
  const expected = [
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
  ];
  for (const extension of ["dhall", "json"]) {
    const producer = `packages/surface/content/magic_item_potions_of_healing.${extension}`;
    assert.deepEqual(plan([producer]).earlyTests, expected);
    assert.deepEqual(plan([producer, producer]).earlyTests, expected);
    for (const field of [
      "packages",
      "typechecks",
      "typecheckExecution",
      "tests",
      "lints",
    ])
      assert.deepEqual(
        plan([producer])[field],
        plan(["packages/surface/content/other.json"])[field],
      );
  }
  for (const path of [
    "packages/surface/content/magic_item_potions_of_healing.json.bak",
    "packages/character-battle-runtime/src/wand-of-paralysis-sdk-handoff.test.ts",
  ])
    assert.deepEqual(plan([path]).earlyTests, []);
  const catalog = "packages/mcp/src/chatgpt/battle-tool-registration.ts";
  assert.deepEqual(
    plan([
      catalog,
      "packages/surface/content/magic_item_potions_of_healing.json",
    ]).earlyTests,
    [...expected, ...plan([catalog]).earlyTests],
  );
});
