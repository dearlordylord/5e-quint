import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import {
  verificationInputs,
  verificationRuntime,
  readReceipt,
  writeReceipt,
  receiptCoversSourceCheck,
} from "./verification-receipts.mjs";
import {
  CYCLOMATIC_COMPLEXITY_THRESHOLD,
  CYCLOMATIC_COMPLEXITY_VARIANT,
  complexityBaselineIssues,
  complexityMeasurementsFromEslint,
  complexityRegressionsAgainstBaseline,
} from "./cyclomatic-complexity-policy.mjs";
import {
  NON_PRODUCTION_TYPESCRIPT_GLOBS,
  PRODUCTION_TYPESCRIPT_INCLUDE,
  sourceGlobsUnder,
} from "./workspace-source-policy.mjs";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "./shared-host-test-policy.mjs";
import { workspacePrivateManifestIssues } from "./workspace-private-manifests.mjs";
import { installedLockfileIssue } from "./installed-lockfile.mjs";
import { rootDocumentationIssues } from "./workspace-documentation-policy.mjs";
import qualityMilestonePlan from "./quality-milestone-plan.cjs";
import { readVerificationDeadlinePolicy } from "./verification-deadline-policy.mjs";

const { QUALITY_MILESTONE_PLAN } = qualityMilestonePlan;

const ROOT = resolve(import.meta.dirname, "..");
const PACKAGE_ROOT = join(ROOT, "packages");
const COMPLEXITY_BASELINE_PATH = join(
  ROOT,
  "cyclomatic-complexity-baseline.json",
);
const COMMON_COVERAGE_EXCLUDES = sourceGlobsUnder("src");
const COVERAGE_REPORT_DIRECTORY = "coverage";
const COVERAGE_SUMMARY_REPORT = "coverage-summary.json";
const COVERAGE_DETAIL_REPORT = "coverage-final.json";
const COVERAGE_REPORTERS = [
  "--coverage.reporter=text-summary",
  "--coverage.reporter=json-summary",
  "--coverage.reporter=json",
];

// CI runs the coverage gate as parallel jobs, one per shard. Each production
// package names its shard in PACKAGE_POLICIES; the groups balance measured
// wall time (2026-12-30: MCP 63 to 75 minutes as one job, Opaque Oracle about 5,
// the others less than MCP). Local `pnpm coverage` still runs every shard.
const COVERAGE_SHARDS = Object.freeze([
  "surface",
  "mcp",
  "opaque-oracle",
  "runtimes-and-libraries",
]);

// Shards whose suite CI runs in this many parts, each on its own runner. The
// coverage floors then apply to the merged parts, never to one part. The
// workflow reads the numbers from here.
const COVERAGE_SHARD_PARTS = Object.freeze({ mcp: 3 });
const COVERAGE_PARTS_DIRECTORY = "coverage-parts";

// Every production package must appear here. Library coverage floors are
// temporary non-regression ratchets remeasured with Vitest 4.1.11 and
// @vitest/coverage-v8 4.1.11's AST remapper on 2026-08-22. The previous
// 2026-07-26 values came from Vitest 3's legacy remapper and are not
// comparable. Issue #227's real target remains 99% for every metric in every
// package.
// Duplication ceilings remain at issue #228's real 2% target except
// for an explicitly identified temporary ratchet. Libraries are consumed as
// TypeScript source by their owning applications; the root Turbo build
// discovers the packages that own build scripts.
const PACKAGE_POLICIES = {
  app: {
    coverage: "packageConfig",
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  "battle-runtime": {
    // Recertified on 2026-09-09 at integration/cleanroom-sr-04g commit
    // 8b1d235c5 after the accepted SR-04 source reconstruction increased the
    // executable surface beyond the 2026-09-02 floor. The ordinary suite passed
    // 4,241 tests with 38,754/41,555 statements, 30,417/34,267 branches,
    // 13,219/13,712 functions, and 37,433/39,556 lines covered. These floors sit
    // one hundredth below that measured baseline as non-regression ratchets.
    // Issue #227's 99% target remains the destination.
    coverage: {
      lines: 94.62,
      statements: 93.24,
      functions: 96.39,
      branches: 88.75,
    },
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  "character-battle-runtime": {
    // Recertified on 2026-09-02 against the accepted workspace baseline;
    // the candidate adds two covered statements/functions/lines without
    // increasing any absolute uncovered count. Issue #227's 99% target remains.
    coverage: {
      lines: 99.08,
      statements: 99.05,
      functions: 98.48,
      branches: 97.89,
    },
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  "character-creation-runtime": {
    // Recertified on 2026-09-02 against the accepted workspace tree.
    // Issue #227's 99% target remains the destination for this ratchet.
    coverage: {
      lines: 98.38,
      statements: 98.02,
      functions: 99.06,
      branches: 96.07,
    },
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  "character-sheet-runtime": {
    // Recertified on 2026-09-09 after merging master weapon-admission work into
    // the SR-04 candidate. The ordinary suite passed 589 tests with
    // 3,444/3,544 statements, 2,524/2,662 branches, 1,019/1,041 functions, and
    // 3,283/3,358 lines covered. Changed floors sit one hundredth below the
    // displayed measured baseline; the already-passing branch floor is retained.
    // Issue #227's 99% target remains the destination for this ratchet.
    coverage: {
      lines: 97.75,
      statements: 97.16,
      functions: 97.87,
      branches: 94.81,
    },
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  mcp: {
    // Remeasured on 2026-08-26 after the recoverable/public MCP expansion.
    // Issue #227's 99% target remains the destination for this ratchet.
    coverage: {
      lines: 89.78,
      statements: 88.27,
      functions: 90.85,
      branches: 81.15,
    },
    coverageShard: "mcp",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  "opaque-oracle": {
    // Initial contract coverage ratchet; raise toward issue #227's 99% target
    // as the later battle and fixture increments add their focused cases.
    coverage: {
      lines: 68.18,
      statements: 61.87,
      functions: 69.08,
      branches: 47.9,
    },
    coverageShard: "opaque-oracle",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  shared: {
    coverage: {
      lines: 98.16,
      statements: 98.18,
      functions: 96.2,
      branches: 98.18,
    },
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  "shared-algebras": {
    coverage: {
      lines: 98.99,
      statements: 99.03,
      functions: 98.37,
      branches: 98.01,
    },
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  surface: {
    // Non-regression floor; issue #227 owns the 99% target.
    // Statements were reviewed at 85b717d1a: 7,852/8,118. The branch floor was
    // recertified at 441fa7260 after 51 files and 723 tests passed: 3,662/3,865
    // (94.74%), with one hundredth of margin below the displayed baseline.
    coverage: {
      lines: 96.95,
      statements: 96.72,
      functions: 96.9,
      branches: 94.73,
    },
    coverageShard: "surface",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
  "tactical-space": {
    coverage: {
      lines: 99.56,
      statements: 99.58,
      functions: 100,
      branches: 98.62,
    },
    coverageShard: "runtimes-and-libraries",
    circularBaseline: 0,
    duplicationCeiling: 2,
  },
};

const WORKSPACE_PACKAGE_KINDS = new Set(["production", "throwawayPrototype"]);

function discoveredPackages(packageRoot = PACKAGE_ROOT) {
  return readdirSync(packageRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const packageJsonPath = join(packageRoot, entry.name, "package.json");
      if (!existsSync(packageJsonPath)) return [];
      const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));
      return [
        {
          name: entry.name,
          kind: packageJson.dndWorkspacePackageKind,
          scripts: packageJson.scripts ?? {},
        },
      ];
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

function packageKindIssues(discovered) {
  return discovered
    .filter((entry) => !WORKSPACE_PACKAGE_KINDS.has(entry.kind))
    .map((entry) => entry.name);
}

function productionPackageNames(discovered) {
  return discovered
    .filter((entry) => entry.kind === "production")
    .map((entry) => entry.name);
}

function inventoryIssues(discovered, configured) {
  const missing = discovered.filter((name) => !configured.includes(name));
  const stale = configured.filter((name) => !discovered.includes(name));
  return { missing, stale };
}

function testExecutionIssues(discovered) {
  return discovered.flatMap(({ name, kind, scripts }) => {
    const hooks = ["pretest", "posttest"].filter((hook) => hook in scripts);
    const hookIssues = hooks.map(
      (hook) =>
        `${name}: ${hook} must be owned explicitly by a verification lane`,
    );
    if (kind !== "production") {
      return [
        ...hookIssues,
        ...(scripts.test === undefined
          ? []
          : [`${name}: test has no production coverage owner`]),
      ];
    }
    const supportedCommand =
      scripts.test === "vitest run" ||
      scripts.test === 'vitest run --exclude "**/*.mbt.test.ts"';
    return [
      ...hookIssues,
      ...(supportedCommand
        ? []
        : [
            `${name}: test must be a Vitest run without custom steps or selection; found ${JSON.stringify(scripts.test)}`,
          ]),
    ];
  });
}

function checkInventory() {
  const documentationIssues = rootDocumentationIssues(ROOT);
  if (documentationIssues.length > 0) {
    throw new Error(documentationIssues.join("\n"));
  }
  const installationIssue = installedLockfileIssue(ROOT);
  if (installationIssue !== undefined) throw new Error(installationIssue);
  const publicManifests = workspacePrivateManifestIssues(ROOT);
  if (publicManifests.length > 0) {
    throw new Error(
      `Internal workspace manifests must declare private: true: ${publicManifests.join(", ")}.`,
    );
  }
  const discovered = discoveredPackages();
  const kindIssues = packageKindIssues(discovered);
  if (kindIssues.length > 0) {
    throw new Error(
      `Workspace packages must declare dndWorkspacePackageKind as production or throwawayPrototype: ${kindIssues.join(", ")}.`,
    );
  }
  const configured = Object.keys(PACKAGE_POLICIES).sort();
  const issues = inventoryIssues(
    productionPackageNames(discovered),
    configured,
  );
  if (issues.missing.length > 0 || issues.stale.length > 0) {
    throw new Error(
      `Workspace quality inventory mismatch. Missing: ${issues.missing.join(", ") || "none"}; stale: ${issues.stale.join(", ") || "none"}.`,
    );
  }
  const shardIssues = coverageShardIssues();
  if (shardIssues.length > 0) {
    throw new Error(`Coverage shard mismatch:\n${shardIssues.join("\n")}`);
  }
  const testIssues = testExecutionIssues(discovered);
  if (testIssues.length > 0) {
    throw new Error(
      `Workspace test ownership mismatch:\n${testIssues.join("\n")}`,
    );
  }
}

function run(command, args, options = {}) {
  const env = options.env ?? process.env;
  readVerificationDeadlinePolicy(env);
  const result = spawnSync(
    "bash",
    [
      "-c",
      '. "$1"; shift; with_resource_lock_owner "$@"',
      "verification-stage-owner",
      join(ROOT, "scripts/resource-lock-owner.sh"),
      join(ROOT, "scripts/with-verification-stage-deadline.sh"),
      options.stage ?? command,
      command,
      ...args,
    ],
    {
      cwd: options.cwd ?? ROOT,
      encoding: "utf8",
      stdio: options.capture === true ? "pipe" : "inherit",
      env,
    },
  );
  if (result.error !== undefined) throw result.error;
  return result;
}

function validateQualityMilestonePlan(plan) {
  assert(Array.isArray(plan), "The quality milestone plan must be an array.");
  assert(plan.length > 0, "The quality milestone plan must not be empty.");
  const priorIds = new Set();
  for (const check of plan) {
    assert.equal(
      typeof check.id,
      "string",
      "Every quality milestone check must have a string id.",
    );
    assert.notEqual(check.id, "", "Quality milestone ids must not be empty.");
    assert.equal(
      priorIds.has(check.id),
      false,
      `Duplicate quality milestone id: ${check.id}.`,
    );
    assert.equal(
      typeof check.command,
      "string",
      `Quality milestone check ${check.id} must have a string command.`,
    );
    assert.notEqual(
      check.command,
      "",
      `Quality milestone check ${check.id} must have a command.`,
    );
    assert(
      Array.isArray(check.args) &&
        check.args.every((argument) => typeof argument === "string"),
      `Quality milestone check ${check.id} must have string arguments.`,
    );
    assert(
      Array.isArray(check.prerequisites) &&
        check.prerequisites.every(
          (prerequisite) => typeof prerequisite === "string",
        ),
      `Quality milestone check ${check.id} must have string prerequisites.`,
    );
    assert.equal(
      new Set(check.prerequisites).size,
      check.prerequisites.length,
      `Quality milestone check ${check.id} has duplicate prerequisites.`,
    );
    for (const prerequisite of check.prerequisites) {
      assert(
        priorIds.has(prerequisite),
        `Quality milestone prerequisite ${prerequisite} for ${check.id} must name an earlier check.`,
      );
    }
    priorIds.add(check.id);
  }
}

function elapsedMilliseconds(startedAt, finishedAt) {
  return Number(finishedAt - startedAt) / 1_000_000;
}

function failureDescription(result) {
  if (result.error !== undefined) {
    return `spawn error: ${result.error instanceof Error ? result.error.message : String(result.error)}`;
  }
  if (result.signal !== null && result.signal !== undefined) {
    return `signal ${result.signal}`;
  }
  if (result.status === 124) return "execution deadline exceeded";
  return `exit ${result.status ?? "unknown"}`;
}

function outcomeLine(outcome) {
  const duration = `${(outcome.durationMilliseconds / 1_000).toFixed(3)}s`;
  if (outcome.status === "PASS") {
    return `PASS ${duration} ${outcome.id}`;
  }
  if (outcome.status === "FAIL") {
    return `FAIL ${duration} ${outcome.id} (${outcome.failure})`;
  }
  return `BLOCKED ${duration} ${outcome.id} (blocked by ${outcome.blockedBy.join(", ")})`;
}

function executeQualityMilestoneCheck(check, execute) {
  try {
    return execute(check);
  } catch (error) {
    return { status: null, signal: null, error };
  }
}

export function executeQualityMilestone(
  plan,
  {
    collectAll = false,
    execute = (check) => run(check.command, check.args, { stage: check.id }),
    now = () => process.hrtime.bigint(),
    write = (message) => process.stdout.write(message),
  } = {},
) {
  validateQualityMilestonePlan(plan);
  const outcomes = [];
  const outcomesById = new Map();
  let emergencyCheckId;
  let stoppedBy;
  const recordOutcome = (outcome) => {
    outcomes.push(outcome);
    outcomesById.set(outcome.id, outcome);
    write(`${outcomeLine(outcome)}\n`);
  };

  for (const check of plan) {
    const blockedBy =
      (emergencyCheckId ?? stoppedBy) === undefined
        ? check.prerequisites.filter(
            (prerequisite) => outcomesById.get(prerequisite)?.status !== "PASS",
          )
        : [emergencyCheckId ?? stoppedBy];
    if (blockedBy.length > 0) {
      const outcome = {
        status: "BLOCKED",
        id: check.id,
        durationMilliseconds: 0,
        blockedBy,
      };
      recordOutcome(outcome);
      continue;
    }

    write(`RUN ${check.id}: ${check.command} ${check.args.join(" ")}\n`);
    const startedAt = now();
    const result = executeQualityMilestoneCheck(check, execute);
    const durationMilliseconds = elapsedMilliseconds(startedAt, now());
    const outcome =
      result.error === undefined && result.status === 0
        ? { status: "PASS", id: check.id, durationMilliseconds }
        : {
            status: "FAIL",
            id: check.id,
            durationMilliseconds,
            failure: failureDescription(result),
          };
    recordOutcome(outcome);
    if (outcome.status === "FAIL" && !collectAll) stoppedBy = check.id;
    if (result.status === 137 || result.signal === "SIGKILL") {
      emergencyCheckId = check.id;
    }
  }

  write("\nQUALITY MILESTONE SUMMARY\n");
  for (const outcome of outcomes) write(`${outcomeLine(outcome)}\n`);
  const exitCode =
    emergencyCheckId !== undefined
      ? 137
      : outcomes.some((outcome) => outcome.status !== "PASS")
        ? 1
        : 0;
  return { outcomes, exitCode };
}

function parseQualityMilestoneArguments(args) {
  const usage = "Usage: quality:milestone [--collect-all] [--defer <ids>]";
  let collectAll = false;
  let deferred = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--collect-all" && !collectAll) collectAll = true;
    else if (
      args[index] === "--defer" &&
      deferred.length === 0 &&
      index + 1 < args.length
    ) {
      deferred = args[index + 1].split(",");
      index += 1;
    } else throw new Error(usage);
  }
  assert(
    deferred.every((id) => id !== ""),
    `${usage}: --defer needs comma-separated check ids.`,
  );
  return { collectAll, deferred };
}

function runQualityMilestone() {
  const { collectAll, deferred } = parseQualityMilestoneArguments(
    process.argv.slice(3),
  );
  runRecordedChecks(
    qualityMilestonePlan.qualityMilestonePlan({ collectAll, deferred }),
    {
      mode: collectAll ? "diagnostic" : "milestone",
      collectAll,
      deferred,
    },
  );
}

function selectedRepairPlan(ids) {
  assert(
    ids.length > 0 && ids.every((id) => id !== "coverage"),
    "Use coverage:diagnose for coverage repair; name pre-coverage check ids.",
  );
  const wanted = new Set(ids);
  for (const id of wanted) {
    const check = QUALITY_MILESTONE_PLAN.find((entry) => entry.id === id);
    assert(check, `Unknown quality check: ${id}`);
    for (const prerequisite of check.prerequisites) wanted.add(prerequisite);
  }
  return QUALITY_MILESTONE_PLAN.filter((check) => wanted.has(check.id));
}

function runRecordedChecks(plan, { mode, collectAll = false, deferred = [] }) {
  const inputSha256 = verificationInputs(ROOT);
  const result = executeQualityMilestone(plan, { collectAll });
  const inputsStable =
    result.exitCode !== 137 && verificationInputs(ROOT) === inputSha256;
  const path = join(
    ROOT,
    ".scratch/verification",
    `${mode}-${randomUUID()}.json`,
  );
  writeReceipt(path, {
    mode,
    deferred,
    inputSha256,
    inputsStable,
    inputVerification:
      result.exitCode === 137 ? "emergencyStopped" : "compared",
    plan,
    ...result,
    createdAt: new Date().toISOString(),
  });
  if (result.exitCode === 137)
    process.stderr.write(
      "Emergency exit; input stability was not checked. Stop verification and inspect the resource failure.\n",
    );
  else if (!inputsStable)
    process.stderr.write(
      "Source changed during verification; receipt is invalid.\n",
    );
  process.stdout.write(`Verification receipt: ${path}\n`);
  process.exitCode =
    result.exitCode === 137 ? 137 : inputsStable ? result.exitCode : 1;
}

function runQualityRepair(args) {
  assert(
    args.length === 2 && args[0] === "--checks",
    "Usage: quality:repair --checks <comma-separated milestone ids>",
  );
  runRecordedChecks(selectedRepairPlan(args[1].split(",")), { mode: "repair" });
}

function inspectQualityReceipt(args) {
  assert(
    args.length === 4 && args[0] === "--receipt" && args[2] === "--checks",
    "Usage: quality:receipt --receipt <file> --checks <comma-separated ids>",
  );
  const receipt = readReceipt(resolve(args[1]));
  const environment = verificationRuntime();
  const fingerprint = verificationInputs(ROOT, receipt?.runtime ?? environment);
  const checks = selectedRepairPlan(args[3].split(","));
  const valid = checks.every((check) =>
    receiptCoversSourceCheck(receipt, fingerprint, check),
  );
  process.stdout.write(
    JSON.stringify({
      scope: checks.map(({ id }) => id),
      sourceEvidenceCurrent: valid,
      executionEnvironmentMatches:
        receipt !== null &&
        Object.entries(environment).every(
          ([key, value]) => receipt.runtime[key] === value,
        ),
      artifactPreconditionsVerified: false,
      acceptance: false,
    }) + "\n",
  );
  process.exitCode = valid ? 0 : 1;
}

function checkCircularDependencies() {
  checkInventory();
  for (const [packageName, policy] of Object.entries(PACKAGE_POLICIES)) {
    const packageDirectory = join(PACKAGE_ROOT, packageName);
    const result = run(
      "pnpm",
      [
        "exec",
        "madge",
        "--extensions",
        "ts,tsx",
        "--circular",
        "--json",
        "--exclude",
        ".*\\.(test|mbt\\.test|gen)\\.(ts|tsx)$",
        "src",
      ],
      { cwd: packageDirectory, capture: true },
    );
    if (
      (result.status !== 0 && result.status !== 1) ||
      result.stdout.trim() === ""
    ) {
      process.stderr.write(result.stderr);
      throw new Error(`${packageName} circular-dependency analysis failed.`);
    }
    const cycles = JSON.parse(result.stdout);
    if (!Array.isArray(cycles)) {
      throw new Error(
        `${packageName} circular-dependency analysis returned a non-array report.`,
      );
    }
    if (result.status === 1 && cycles.length === 0) {
      process.stderr.write(result.stderr);
      throw new Error(
        `${packageName} circular-dependency analysis failed without reporting a cycle.`,
      );
    }
    if (cycles.length > policy.circularBaseline) {
      throw new Error(
        `${packageName} has ${cycles.length} circular dependencies; the ratchet allows at most ${policy.circularBaseline}.`,
      );
    }
    process.stdout.write(
      `${packageName}: ${cycles.length} circular dependencies (ceiling ${policy.circularBaseline}, target 0)\n`,
    );
  }
}

function checkDuplication() {
  checkInventory();
  for (const [packageName, policy] of Object.entries(PACKAGE_POLICIES)) {
    const reportDirectory = mkdtempSync(
      join(tmpdir(), `dnd-jscpd-${packageName}-`),
    );
    try {
      const result = run(
        "pnpm",
        [
          "exec",
          "jscpd",
          "src",
          "--threshold",
          "100",
          "--ignore",
          NON_PRODUCTION_TYPESCRIPT_GLOBS.join(","),
          "--reporters",
          "json",
          "--output",
          reportDirectory,
        ],
        { cwd: join(PACKAGE_ROOT, packageName), capture: true },
      );
      if (result.status !== 0) {
        process.stderr.write(result.stderr);
        throw new Error(`${packageName} duplication analysis failed.`);
      }
      const percentage = duplicationPercentage(
        join(reportDirectory, "jscpd-report.json"),
      );
      if (percentage > policy.duplicationCeiling) {
        throw new Error(
          `${packageName} duplication is ${percentage}%; the ratchet allows at most ${policy.duplicationCeiling}% (target 2%).`,
        );
      }
      process.stdout.write(
        `${packageName}: ${percentage}% duplication (ceiling ${policy.duplicationCeiling}%, target 2%)\n`,
      );
    } finally {
      rmSync(reportDirectory, { recursive: true, force: true });
    }
  }
}

function duplicationPercentage(reportPath) {
  if (!existsSync(reportPath)) return 0;
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  return report.statistics.total.percentage;
}

async function checkCyclomaticComplexity(pruneBaseline) {
  checkInventory();
  const { complexityResults } =
    await import("./cyclomatic-complexity-oxlint.mjs");
  const { complexityIdentityResolver } =
    await import("./cyclomatic-complexity-identities.mjs");
  const results = complexityResults(ROOT, Object.keys(PACKAGE_POLICIES));
  const fatalDiagnostics = results.flatMap((result) =>
    result.messages
      .filter((message) => message.fatal === true)
      .map(
        (message) =>
          `${relative(ROOT, result.filePath)}:${message.line ?? 0}:${message.column ?? 0}: ${message.message}`,
      ),
  );
  if (fatalDiagnostics.length > 0) {
    throw new Error(
      `Cyclomatic complexity analysis failed:\n${fatalDiagnostics.join("\n")}`,
    );
  }

  const measurements = complexityMeasurementsFromEslint(
    ROOT,
    results,
    complexityIdentityResolver(),
  );
  const baseline = JSON.parse(readFileSync(COMPLEXITY_BASELINE_PATH, "utf8"));
  if (pruneBaseline) {
    const policyIssues = complexityBaselineIssues(
      { ...baseline, files: measurements },
      CYCLOMATIC_COMPLEXITY_THRESHOLD,
      CYCLOMATIC_COMPLEXITY_VARIANT,
      measurements,
    );
    const regressions = complexityRegressionsAgainstBaseline(
      baseline,
      measurements,
    );
    if (policyIssues.length > 0 || regressions.length > 0) {
      throw new Error(
        `Cyclomatic complexity baseline cannot be pruned:\n${[
          ...policyIssues,
          ...regressions,
        ].join("\n")}`,
      );
    }
    writeFileSync(
      COMPLEXITY_BASELINE_PATH,
      `${JSON.stringify(
        {
          threshold: CYCLOMATIC_COMPLEXITY_THRESHOLD,
          variant: CYCLOMATIC_COMPLEXITY_VARIANT,
          files: measurements,
        },
        undefined,
        2,
      )}\n`,
    );
    process.stdout.write("Pruned the cyclomatic complexity baseline.\n");
    return;
  }

  const issues = complexityBaselineIssues(
    baseline,
    CYCLOMATIC_COMPLEXITY_THRESHOLD,
    CYCLOMATIC_COMPLEXITY_VARIANT,
    measurements,
  );
  if (issues.length > 0) {
    throw new Error(
      `Cyclomatic complexity baseline is out of sync:\n${issues.join("\n")}\nReduce regressions; after improvements, run pnpm check:complexity:prune.`,
    );
  }
  const violationCount = Object.values(measurements).reduce(
    (count, identities) => count + Object.keys(identities).length,
    0,
  );
  process.stdout.write(
    `Cyclomatic complexity is within the exact baseline: ${violationCount} existing violations across ${Object.keys(measurements).length} files; new production functions must be at most ${CYCLOMATIC_COMPLEXITY_THRESHOLD}.\n`,
  );
}

/**
 * One worker keeps a shared host usable. A GitHub runner has four cores for
 * this job alone, and with one worker the MCP suite came near the job's limit.
 */
function coverageWorkers(environment) {
  return environment.GITHUB_ACTIONS === "true" ? 2 : 1;
}

function coverageArguments(coverage, workers = coverageWorkers(process.env)) {
  const execution = [
    "run",
    "test",
    "--coverage",
    `--maxWorkers=${workers}`,
    "--coverage.reportOnFailure",
    ...COVERAGE_REPORTERS,
    `--coverage.reportsDirectory=${COVERAGE_REPORT_DIRECTORY}`,
  ];
  if (coverage === "packageConfig") return execution;
  return [
    ...execution,
    "--exclude",
    "**/*.mbt.test.ts",
    "--coverage.reporter=text-summary",
    `--coverage.include=${PRODUCTION_TYPESCRIPT_INCLUDE}`,
    ...COMMON_COVERAGE_EXCLUDES.map(
      (excluded) => `--coverage.exclude=${excluded}`,
    ),
    `--coverage.thresholds.lines=${coverage.lines}`,
    `--coverage.thresholds.statements=${coverage.statements}`,
    `--coverage.thresholds.functions=${coverage.functions}`,
    `--coverage.thresholds.branches=${coverage.branches}`,
    `--testTimeout=${SHARED_HOST_TEST_TIMEOUT_MILLISECONDS}`,
  ];
}

function coveragePartFile({ index, count }) {
  return `blob-${index}-${count}.json`;
}

/** The whole run's arguments without its floors, for one part of the files. */
function coveragePartArguments(
  coverage,
  part,
  workers = coverageWorkers(process.env),
) {
  return [
    ...coverageArguments(coverage, workers).filter(
      (argument) => !argument.startsWith("--coverage.thresholds."),
    ),
    `--shard=${part.index}/${part.count}`,
    "--reporter=default",
    // Naming a reporter turns off Vitest's own choice of this one in CI.
    ...(process.env.GITHUB_ACTIONS === "true"
      ? ["--reporter=github-actions"]
      : []),
    "--reporter=blob",
    `--outputFile.blob=${COVERAGE_PARTS_DIRECTORY}/${coveragePartFile(part)}`,
  ];
}

/** The whole run's arguments, floors included, over the parts' results. */
function coverageMergeArguments(
  coverage,
  workers = coverageWorkers(process.env),
) {
  return [
    ...coverageArguments(coverage, workers),
    `--merge-reports=${COVERAGE_PARTS_DIRECTORY}`,
  ];
}

function coverageEnvironment(environment = process.env) {
  return {
    ...environment,
    RUN_QNT_PROOFS: "0",
    RUN_QNT_INDUCTIVE_PROOFS: "0",
  };
}

function coverageReportPath(packageDirectory, reportName) {
  return join(packageDirectory, COVERAGE_REPORT_DIRECTORY, reportName);
}

function readCoverageReport(packageDirectory, reportName) {
  const reportPath = coverageReportPath(packageDirectory, reportName);
  if (!existsSync(reportPath)) return undefined;
  try {
    return JSON.parse(readFileSync(reportPath, "utf8"));
  } catch (error) {
    return {
      __parseError: error instanceof Error ? error.message : String(error),
    };
  }
}

function coverageReportFilePath(packageDirectory, reportFilePath) {
  return relative(ROOT, resolve(packageDirectory, reportFilePath));
}

function addCoverageLocationLines(lines, location) {
  const startLine = location?.start?.line;
  const endLine = location?.end?.line ?? startLine;
  if (!Number.isInteger(startLine) || !Number.isInteger(endLine)) return;
  for (let line = startLine; line <= endLine; line += 1) lines.add(line);
}

function uncoveredCoverageLocations(fileCoverage) {
  const locations = {
    lines: new Set(),
    branches: new Set(),
    functions: new Set(),
  };
  for (const [statementId, count] of Object.entries(fileCoverage.s ?? {})) {
    if (count === 0) {
      addCoverageLocationLines(
        locations.lines,
        fileCoverage.statementMap?.[statementId],
      );
    }
  }
  for (const [branchId, counts] of Object.entries(fileCoverage.b ?? {})) {
    const branchLocations = fileCoverage.branchMap?.[branchId]?.locations ?? [];
    for (const [locationIndex, count] of counts.entries()) {
      if (count === 0) {
        addCoverageLocationLines(
          locations.branches,
          branchLocations[locationIndex],
        );
      }
    }
  }
  for (const [functionId, count] of Object.entries(fileCoverage.f ?? {})) {
    if (count === 0) {
      addCoverageLocationLines(
        locations.functions,
        fileCoverage.fnMap?.[functionId]?.loc,
      );
    }
  }
  return locations;
}

function sortedLines(lines) {
  return [...lines].sort((left, right) => left - right).join(", ");
}

function formatCoverageMetric(metric, threshold) {
  const thresholdText =
    threshold === undefined ? "" : ` (threshold ${threshold}%)`;
  return `${metric.pct}% (${metric.covered}/${metric.total})${thresholdText}`;
}

function coverageFailureDiagnostics(
  packageName,
  packageDirectory,
  coveragePolicy,
) {
  const summary = readCoverageReport(packageDirectory, COVERAGE_SUMMARY_REPORT);
  const details = readCoverageReport(packageDirectory, COVERAGE_DETAIL_REPORT);
  const output = [
    `\nCOVERAGE DIAGNOSTICS ${packageName}`,
    `Command: pnpm coverage:diagnose --package ${packageName}`,
    "Repair this package with the package-only command; do not rerun the full milestone yet.",
    `Reports: ${coverageReportPath(packageDirectory, COVERAGE_SUMMARY_REPORT)} and ${coverageReportPath(packageDirectory, COVERAGE_DETAIL_REPORT)}`,
  ];

  if (summary?.__parseError !== undefined) {
    output.push(
      `Could not parse ${COVERAGE_SUMMARY_REPORT}: ${summary.__parseError}`,
    );
  } else if (summary?.total !== undefined) {
    const thresholds = coveragePolicy === "packageConfig" ? {} : coveragePolicy;
    output.push("Coverage totals:");
    for (const metricName of ["lines", "statements", "functions", "branches"]) {
      const metric = summary.total[metricName];
      if (metric !== undefined) {
        output.push(
          `  ${metricName}: ${formatCoverageMetric(metric, thresholds[metricName])}`,
        );
      }
    }
  } else {
    output.push(
      `No readable ${COVERAGE_SUMMARY_REPORT} was produced; inspect the Vitest output above.`,
    );
  }

  if (details?.__parseError !== undefined) {
    output.push(
      `Could not parse ${COVERAGE_DETAIL_REPORT}: ${details.__parseError}`,
    );
  } else if (details !== undefined) {
    const uncovered = Object.entries(details)
      .map(([filePath, fileCoverage]) => ({
        filePath: coverageReportFilePath(packageDirectory, filePath),
        locations: uncoveredCoverageLocations(fileCoverage),
      }))
      .filter(({ locations }) =>
        Object.values(locations).some((lines) => lines.size > 0),
      )
      .sort((left, right) => left.filePath.localeCompare(right.filePath));
    for (const locationKind of ["lines", "branches", "functions"]) {
      const entries = uncovered
        .filter(({ locations }) => locations[locationKind].size > 0)
        .map(
          ({ filePath, locations }) =>
            `  ${filePath}: ${sortedLines(locations[locationKind])}`,
        );
      if (entries.length > 0) {
        output.push(`Uncovered ${locationKind}:`);
        output.push(...entries);
      }
    }
    if (uncovered.length === 0) {
      output.push(
        "No uncovered statement, branch, or function locations were present in the per-file report.",
      );
    }
  } else {
    output.push(
      `No readable ${COVERAGE_DETAIL_REPORT} was produced; the failure may have occurred before coverage collection.`,
    );
  }
  return `${output.join("\n")}\n`;
}

const COVERAGE_USAGE =
  "Usage: workspace-quality-harness.mjs coverage [--shard <coverage-shard> [--part <index>/<count>]]";

function requireCoverageShard(shard) {
  if (!COVERAGE_SHARDS.includes(shard)) {
    throw new Error(
      `Unknown coverage shard ${JSON.stringify(shard)}. Choose one of: ${COVERAGE_SHARDS.join(", ")}.`,
    );
  }
  return shard;
}

/** The shards CI runs in one job each. */
function wholeCoverageShards() {
  return COVERAGE_SHARDS.filter((shard) => !(shard in COVERAGE_SHARD_PARTS));
}

function coveragePartNames(shard) {
  const count = COVERAGE_SHARD_PARTS[shard];
  if (count === undefined) {
    throw new Error(`Coverage shard ${shard} does not run in parts.`);
  }
  return Array.from({ length: count }, (_, index) => `${index + 1}/${count}`);
}

function parseCoverageArguments(args) {
  if (args.length === 0) return {};
  if (![2, 4].includes(args.length) || args[0] !== "--shard") {
    throw new Error(COVERAGE_USAGE);
  }
  const shard = requireCoverageShard(args[1]);
  if (args.length === 2) return { shard };
  if (args[2] !== "--part") throw new Error(COVERAGE_USAGE);
  const names = coveragePartNames(shard);
  if (!names.includes(args[3])) {
    throw new Error(
      `Unknown part ${JSON.stringify(args[3])} of coverage shard ${shard}. Choose one of: ${names.join(", ")}.`,
    );
  }
  return {
    shard,
    part: { index: names.indexOf(args[3]) + 1, count: names.length },
  };
}

function parsePartedCoverageShard(command, args) {
  if (args.length !== 2 || args[0] !== "--shard") {
    throw new Error(
      `Usage: workspace-quality-harness.mjs ${command} --shard <coverage-shard>`,
    );
  }
  const shard = requireCoverageShard(args[1]);
  coveragePartNames(shard);
  return shard;
}

function coverageShardPackages(shard, policies = PACKAGE_POLICIES) {
  return Object.entries(policies)
    .filter(
      ([, policy]) => shard === undefined || policy.coverageShard === shard,
    )
    .map(([packageName]) => packageName);
}

function coverageShardIssues(policies = PACKAGE_POLICIES) {
  return [
    ...Object.entries(policies)
      .filter(([, policy]) => !COVERAGE_SHARDS.includes(policy.coverageShard))
      .map(
        ([packageName, policy]) =>
          `${packageName}: unknown coverage shard ${JSON.stringify(policy.coverageShard)}`,
      ),
    ...COVERAGE_SHARDS.filter(
      (shard) => coverageShardPackages(shard, policies).length === 0,
    ).map((shard) => `coverage shard ${shard} has no packages`),
    // A part would be held to floors that its own Vitest config sets.
    ...Object.entries(policies)
      .filter(
        ([, policy]) =>
          policy.coverageShard in COVERAGE_SHARD_PARTS &&
          policy.coverage === "packageConfig",
      )
      .map(
        ([packageName, policy]) =>
          `${packageName}: coverage shard ${policy.coverageShard} runs in parts, so its floors must be in PACKAGE_POLICIES`,
      ),
  ];
}

/** Runs the gate's Vitest command; its floors, if it has any, decide too. */
function requireCoverageRun(packageName, packageDirectory, coverage, args) {
  const result = run("pnpm", args, {
    cwd: packageDirectory,
    env: coverageEnvironment(),
  });
  if (result.status !== 0) {
    process.stderr.write(
      coverageFailureDiagnostics(packageName, packageDirectory, coverage),
    );
    throw new Error(`${packageName} coverage gate failed.`);
  }
}

function runCoveragePart(packageName, packageDirectory, coverage, part) {
  // A run that dies must not leave an earlier result to merge.
  rmSync(
    join(packageDirectory, COVERAGE_PARTS_DIRECTORY, coveragePartFile(part)),
    { force: true },
  );
  const result = run("pnpm", coveragePartArguments(coverage, part), {
    cwd: packageDirectory,
    env: coverageEnvironment(),
  });
  if (result.status !== 0) {
    throw new Error(
      `${packageName} coverage part ${part.index}/${part.count} failed.`,
    );
  }
}

/** Vitest merges whatever files it finds, so a lost part must fail here. */
function requireCoverageParts(packageName, packageDirectory, count) {
  const directory = join(packageDirectory, COVERAGE_PARTS_DIRECTORY);
  const expected = Array.from({ length: count }, (_, index) =>
    coveragePartFile({ index: index + 1, count }),
  );
  const found = existsSync(directory) ? readdirSync(directory) : [];
  const { missing, stale } = inventoryIssues(expected, found);
  if (missing.length > 0 || stale.length > 0) {
    throw new Error(
      `${packageName} coverage parts in ${directory} are incomplete. Missing: ${missing.join(", ") || "none"}; unexpected: ${stale.join(", ") || "none"}.`,
    );
  }
}

function mergeCoverageParts(packageName, packageDirectory, coverage, count) {
  requireCoverageParts(packageName, packageDirectory, count);
  requireCoverageRun(
    packageName,
    packageDirectory,
    coverage,
    coverageMergeArguments(coverage),
  );
}

function checkCoverage(args = []) {
  checkInventory();
  const { shard, part } = parseCoverageArguments(args);
  for (const packageName of coverageShardPackages(shard)) {
    const { coverage } = PACKAGE_POLICIES[packageName];
    const packageDirectory = join(PACKAGE_ROOT, packageName);
    if (part === undefined) {
      requireCoverageRun(
        packageName,
        packageDirectory,
        coverage,
        coverageArguments(coverage),
      );
    } else {
      runCoveragePart(packageName, packageDirectory, coverage, part);
    }
  }
}

function checkMergedCoverage(args) {
  checkInventory();
  const shard = parsePartedCoverageShard("coverage:merge", args);
  for (const packageName of coverageShardPackages(shard)) {
    mergeCoverageParts(
      packageName,
      join(PACKAGE_ROOT, packageName),
      PACKAGE_POLICIES[packageName].coverage,
      COVERAGE_SHARD_PARTS[shard],
    );
  }
}

function parseCoverageDiagnosticPackage(args) {
  if (args.length !== 2 || args[0] !== "--package") {
    throw new Error(
      "Usage: workspace-quality-harness.mjs coverage:diagnose --package <production-package>",
    );
  }
  return args[1];
}

function runCoverageDiagnostic(args) {
  checkInventory();
  const packageName = parseCoverageDiagnosticPackage(args);
  const policy = PACKAGE_POLICIES[packageName];
  if (policy === undefined) {
    throw new Error(
      `Unknown production package ${JSON.stringify(packageName)}. Choose one of: ${Object.keys(PACKAGE_POLICIES).join(", ")}.`,
    );
  }
  const packageDirectory = join(PACKAGE_ROOT, packageName);
  const result = run("pnpm", coverageArguments(policy.coverage), {
    cwd: packageDirectory,
    env: coverageEnvironment(),
  });
  if (result.status !== 0) {
    process.stderr.write(
      coverageFailureDiagnostics(
        packageName,
        packageDirectory,
        policy.coverage,
      ),
    );
    process.exitCode = result.status ?? 1;
    return;
  }
  process.stdout.write(
    `Coverage diagnostic passed for ${packageName}; the package is ready for the full milestone.\n`,
  );
}

function deadlineSelfTest() {
  const fixtureRoot = mkdtempSync(join(tmpdir(), "dnd-stage-deadline-"));
  const descendantPidPath = join(fixtureRoot, "descendant-pid");
  const priorDeadline = process.env.DND_VERIFICATION_STAGE_TIMEOUT_MS;
  try {
    process.env.DND_VERIFICATION_STAGE_TIMEOUT_MS = "5000";
    const check = (id, script, prerequisites = []) => ({
      id,
      command: process.execPath,
      args: ["--input-type=module", "-e", script],
      prerequisites,
    });
    const descendant = [
      'import { readFileSync, writeFileSync } from "node:fs";',
      'const stat = readFileSync(`/proc/${process.pid}/stat`, "utf8");',
      'const startTime = stat.slice(stat.lastIndexOf(") ") + 2).split(" ")[19];',
      `writeFileSync(${JSON.stringify(descendantPidPath)}, JSON.stringify({ pid: process.pid, startTime }));`,
      "setInterval(() => {}, 1000);",
    ].join("\n");
    const parent = [
      'import { spawn } from "node:child_process";',
      `spawn(${JSON.stringify(process.execPath)}, ["--input-type=module", "-e", ${JSON.stringify(descendant)}], { detached: true, env: {}, stdio: "ignore" });`,
      "setInterval(() => {}, 1000);",
    ].join("\n");
    const afterCleanup = [
      'import assert from "node:assert/strict";',
      'import { existsSync, readFileSync } from "node:fs";',
      `const { pid } = JSON.parse(readFileSync(${JSON.stringify(descendantPidPath)}, "utf8"));`,
      'assert.equal(existsSync(`/proc/${pid}`), false, "Escaped descendant must be reaped before the next stage");',
    ].join("\n");
    const messages = [];
    const result = executeQualityMilestone(
      [
        check("deadline-fixture", parent),
        check("dependent-fixture", "process.exit(99)", ["deadline-fixture"]),
        check("after-cleanup-fixture", afterCleanup),
      ],
      { collectAll: true, write: (message) => messages.push(message) },
    );
    assert.deepEqual(
      result.outcomes.map((outcome) => outcome.status),
      ["FAIL", "BLOCKED", "PASS"],
    );
    assert.equal(result.outcomes[0].failure, "execution deadline exceeded");
    assert.equal(result.exitCode, 1);
    assert.match(
      messages.join(""),
      /FAIL .* deadline-fixture \(execution deadline exceeded\)/,
    );
    assert.match(messages.join(""), /blocked by deadline-fixture/);
  } catch (error) {
    if (existsSync(descendantPidPath))
      process.stderr.write(
        `Deadline fixture descendant identity: ${readFileSync(descendantPidPath, "utf8")}\n`,
      );
    throw error;
  } finally {
    if (priorDeadline === undefined)
      delete process.env.DND_VERIFICATION_STAGE_TIMEOUT_MS;
    else process.env.DND_VERIFICATION_STAGE_TIMEOUT_MS = priorDeadline;
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
  process.stdout.write(
    "Milestone stage deadline and descendant cleanup self-test passed.\n",
  );
}

// The workflow jobs that run each check CI defers out of the milestone job, and
// the step that runs it in each. The self-test reads the deferred ids from the
// workflow and requires each job to feed the quality gate, and to build first
// unless it only merges results.
const DEFERRED_CHECK_JOBS = Object.freeze({
  coverage: Object.freeze([
    Object.freeze({
      job: "coverage",
      run: /^\s*run: pnpm coverage --shard \$\{\{ matrix\.shard \}\}\s*$/m,
      builds: true,
    }),
    Object.freeze({
      job: "coverage-parts",
      run: /^\s*run: pnpm coverage --shard mcp --part \$\{\{ matrix\.part \}\}\s*$/m,
      builds: true,
    }),
    Object.freeze({
      job: "coverage-merge",
      run: /^\s*run: pnpm coverage:merge --shard mcp\s*$/m,
      builds: false,
    }),
  ]),
  typecheck: Object.freeze([
    Object.freeze({
      job: "typecheck",
      run: /^\s*run: pnpm typecheck\s*$/m,
      builds: true,
    }),
  ]),
});

function deferredCheckJobs(deferred) {
  return deferred.flatMap((id) =>
    DEFERRED_CHECK_JOBS[id].map((check) => ({ id, ...check })),
  );
}

// Splits a workflow's `jobs:` section into each job's text, keyed by job id.
function workflowJobs(workflow) {
  const jobsSection = workflow.slice(workflow.search(/^jobs:\s*$/m));
  const headers = [...jobsSection.matchAll(/^ {2}([\w-]+):\s*$/gm)];
  return new Map(
    headers.map((header, index) => [
      header[1],
      jobsSection.slice(header.index, headers[index + 1]?.index),
    ]),
  );
}

function assertDeferredChecksGated(workflow, deferred) {
  const jobs = workflowJobs(workflow);
  const gate = jobs.get("quality-gate");
  assert(gate, "The quality workflow must have a quality-gate job.");
  assert.match(
    gate,
    /^ {4}if: always\(\)\s*$/m,
    "The quality gate must run even when a job it needs fails.",
  );
  const gateNeeds = gate
    .match(/^ {4}needs: \[([^\]]*)\]\s*$/m)?.[1]
    .split(",")
    .map((need) => need.trim());
  assert(gateNeeds, "The quality gate must list the jobs it needs.");
  for (const needed of [
    "quality",
    ...deferredCheckJobs(deferred).map(({ job }) => job),
  ]) {
    assert(
      gateNeeds.includes(needed),
      `The quality gate must need the ${needed} job.`,
    );
    assert(
      gate.includes(`needs.${needed}.result != 'success'`),
      `The quality gate must fail when the ${needed} job does not succeed.`,
    );
  }
  for (const { id, job, run, builds } of deferredCheckJobs(deferred)) {
    const text = jobs.get(job);
    assert(
      text,
      `The quality workflow must run deferred ${id} in its ${job} job.`,
    );
    assert.doesNotMatch(
      text,
      /^ {4}continue-on-error:/m,
      `The ${job} job must not tolerate failure.`,
    );
    const steps = text.split(/^ {6}- /m).slice(1);
    const requiredSteps = [
      ...(builds ? [["build", /^\s*run: pnpm build\s*$/m]] : []),
      [id, run],
    ];
    for (const [label, command] of requiredSteps) {
      const step = steps.find((candidate) => command.test(candidate));
      assert(step, `The ${job} job must run ${label}.`);
      assert.doesNotMatch(
        step,
        /^ {8}(?:if|continue-on-error):/m,
        `The ${job} ${label} step must not be conditional or tolerate failure.`,
      );
    }
    const checkStep = text.search(run);
    assert(checkStep >= 0, `The ${job} job must run the deferred ${id} check.`);
    if (!builds) continue;
    const build = text.search(/^\s*run: pnpm build\s*$/m);
    assert(
      build >= 0 && build < checkStep,
      `The ${job} job must run pnpm build before ${id}, as the milestone plan does.`,
    );
  }
}

/** The merge job carries the shard's check name and refuses a failed part. */
function assertCoveragePartsWorkflow(workflow) {
  assert.deepEqual(
    Object.keys(COVERAGE_SHARD_PARTS),
    ["mcp"],
    "The quality workflow has parts and merge jobs for the MCP shard only.",
  );
  assert.match(
    workflow,
    /node scripts\/workspace-quality-harness\.mjs coverage:parts --shard mcp\)/,
    "The parts matrix must come from the harness's part list.",
  );
  const jobs = workflowJobs(workflow);
  const parts = jobs.get("coverage-parts");
  const merge = jobs.get("coverage-merge");
  assert.match(
    parts,
    /^ {8}part: \$\{\{ fromJSON\(needs\.coverage-shards\.outputs\.mcp-parts\) \}\}$/m,
  );
  assert.match(merge, /^ {4}name: Coverage \(mcp\)$/m);
  assert.match(
    merge,
    /^ {4}if: always\(\)$/m,
    "The merge must fail, not be skipped, when a part fails.",
  );
  assert.match(merge, /^ {4}needs: coverage-parts$/m);
  assert.match(
    merge,
    /^ {8}if: needs\.coverage-parts\.result != 'success'\n {8}run: \|\n(?: {10}.*\n)* {10}exit 1$/m,
    "The merge job must fail when a part did not succeed.",
  );
  const directory = `packages/mcp/${COVERAGE_PARTS_DIRECTORY}`;
  assert(
    parts.includes(`path: ${directory}/\n`) &&
      parts.includes("if-no-files-found: error"),
    "Each part must upload its result.",
  );
  assert(
    merge.includes(`path: ${directory}\n`) &&
      merge.includes("merge-multiple: true"),
    "The merge must download every part into one directory.",
  );
}

/** Files as Vitest itself divides them for the arguments CI passes. */
async function vitestTestFiles(packageDirectory, args) {
  const { createVitest, parseCLI } = await import("vitest/node");
  // `pnpm run test` puts these arguments after the package's `vitest run`.
  assert.deepEqual(args.slice(0, 2), ["run", "test"]);
  const { options } = parseCLI(["vitest", "run", ...args.slice(2)]);
  const vitest = await createVitest("test", {
    ...options,
    root: packageDirectory,
    watch: false,
  });
  try {
    const all = await vitest.globTestSpecifications();
    const { shard, sequence } = vitest.config;
    const selected =
      shard === undefined
        ? all
        : await new sequence.sequencer(vitest).shard(all);
    return selected.map(({ moduleId }) => moduleId);
  } finally {
    await vitest.close();
  }
}

async function coveragePartsPartitionSelfTest() {
  for (const [shard, count] of Object.entries(COVERAGE_SHARD_PARTS)) {
    for (const packageName of coverageShardPackages(shard)) {
      const { coverage } = PACKAGE_POLICIES[packageName];
      const directory = join(PACKAGE_ROOT, packageName);
      const whole = await vitestTestFiles(
        directory,
        coverageArguments(coverage),
      );
      const parts = [];
      for (let index = 1; index <= count; index += 1) {
        const part = await vitestTestFiles(
          directory,
          coveragePartArguments(coverage, { index, count }),
        );
        assert(part.length > 0 && part.length < whole.length);
        parts.push(...part);
      }
      assert.deepEqual(
        parts.sort(),
        whole.sort(),
        `Every ${packageName} test file must be in exactly one coverage part.`,
      );
    }
  }
}

function coveragePartsMergeSelfTest(fixtureRoot) {
  const name = "coverage-parts-fixture";
  const directory = join(fixtureRoot, name);
  const source = join(directory, "src");
  mkdirSync(source, { recursive: true });
  writeFileSync(
    join(directory, "package.json"),
    JSON.stringify({ private: true, scripts: { test: "vitest run" } }),
  );
  writeFileSync(
    join(source, "sign.ts"),
    [
      "export function sign(value: number): string {",
      '  if (value > 0) return "positive";',
      '  if (value < 0) return "negative";',
      '  return "zero";',
      "}",
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(source, "unimported.ts"),
    "export const unimported = () => 1;\n",
  );
  // Each file covers another statement, so no part reaches the merged coverage.
  const cases = [
    [1, "positive"],
    [-1, "negative"],
    [0, "zero"],
  ];
  for (const [value, expected] of cases) {
    writeFileSync(
      join(source, `${expected}.test.ts`),
      [
        'import { expect, test } from "vitest";',
        'import { sign } from "./sign.ts";',
        `test("${expected}", () => expect(sign(${value})).toBe("${expected}"));`,
        "",
      ].join("\n"),
    );
  }
  const totals = () =>
    readCoverageReport(directory, COVERAGE_SUMMARY_REPORT).total;
  const noFloor = { lines: 0, statements: 0, functions: 0, branches: 0 };
  requireCoverageRun(name, directory, noFloor, coverageArguments(noFloor));
  const whole = totals();
  assert(whole.statements.pct > 0 && whole.statements.pct < 100);
  const floors = Object.fromEntries(
    Object.keys(noFloor).map((metric) => [metric, whole[metric].pct]),
  );
  const count = cases.length;
  const runPart = (index) =>
    runCoveragePart(name, directory, floors, { index, count });
  const merge = (coverage) =>
    mergeCoverageParts(name, directory, coverage, count);
  for (let index = 1; index < count; index += 1) {
    runPart(index);
    assert(
      totals().statements.covered < whole.statements.covered,
      "A part below the floors must still pass.",
    );
  }
  assert.throws(() => merge(floors), /Missing: blob-3-3\.json/);
  runPart(count);
  merge(floors);
  assert.deepEqual(totals(), whole, "Merged parts must equal the whole run.");
  for (const metric of Object.keys(floors)) {
    assert.throws(
      () => merge({ ...floors, [metric]: floors[metric] + 0.01 }),
      /coverage gate failed/,
      `The merge must apply the ${metric} floor.`,
    );
  }
  const extra = join(directory, COVERAGE_PARTS_DIRECTORY, "blob-1-2.json");
  writeFileSync(extra, "");
  assert.throws(() => merge(floors), /unexpected: blob-1-2\.json/);
  rmSync(extra);
  // A failed test turns its part red; its result must not merge to green.
  writeFileSync(
    join(source, "zero.test.ts"),
    'import { test } from "vitest";\ntest("fails", () => { throw new Error("fixture failure"); });\n',
  );
  let failedParts = 0;
  for (let index = 1; index <= count; index += 1) {
    try {
      runPart(index);
    } catch (error) {
      assert.match(error.message, /coverage part \d\/3 failed/);
      failedParts += 1;
    }
  }
  assert.equal(failedParts, 1);
  assert.throws(() => merge(noFloor), /coverage gate failed/);
}

async function selfTest() {
  const workflowControls = run(process.execPath, [
    "--test",
    "scripts/verification-workflow.test.mjs",
    "scripts/linux-verification/runner.test.mjs",
    "scripts/workspace-private-manifests.test.mjs",
    "scripts/package-manager-policy.test.mjs",
    "scripts/installed-lockfile.test.mjs",
    "scripts/workspace-documentation-policy.test.mjs",
  ]);
  assert.equal(
    workflowControls.status,
    0,
    "Verification workflow controls failed",
  );
  deadlineSelfTest();
  assert.equal(
    run(process.execPath, [
      "--test",
      join(ROOT, "scripts/verification-deadline-policy.test.mjs"),
      join(ROOT, "scripts/verification-budget.test.mjs"),
      join(ROOT, "scripts/affected-typecheck.test.mjs"),
      join(ROOT, "scripts/typecheck-workspace.test.mjs"),
      join(ROOT, "scripts/typecheck-workspace-runner.test.mjs"),
    ]).status,
    0,
    "Shared deadline, affected-package selection and workspace typecheck plan self-tests must pass.",
  );
  checkInventory();
  const rootPackage = JSON.parse(
    readFileSync(join(ROOT, "package.json"), "utf8"),
  );
  assert.equal(
    rootPackage.scripts["typecheck:affected"],
    ". scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh node scripts/affected-typecheck.mjs",
    "The affected-package typecheck must own the broad workspace lock.",
  );
  assert.equal(
    rootPackage.scripts["check:affected-typecheck"],
    ". scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh node scripts/affected-typecheck.integration.mjs",
    "The typecheck boundary fixture must own the broad workspace lock.",
  );
  assert.equal(
    rootPackage.scripts.quality,
    "node scripts/quality-milestone-guidance.cjs",
    "The ordinary quality command must fail fast with milestone guidance.",
  );
  assert.equal(
    rootPackage.scripts["quality:milestone"],
    ". scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run quality:body",
    "The milestone quality command must own the broad workspace lock.",
  );
  assert.equal(
    rootPackage.scripts["smoke:deployment-lifecycle"],
    "sh scripts/verification-platform.sh sh -c 'pnpm run build && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run smoke:deployment-lifecycle:body'",
    "Standalone consumer verification must own the broad workspace lock.",
  );
  assert.equal(
    rootPackage.scripts["smoke:deployment-lifecycle:body"],
    "scripts/assert-resource-lock.sh broad && pnpm exec tsx scripts/deployment-lifecycle-smoke.ts",
    "The consumer body must assert the inherited lock without reacquiring it.",
  );
  const qualityWorkflow = readFileSync(
    join(ROOT, ".github/workflows/quality.yml"),
    "utf8",
  );
  const milestoneRuns = [
    ...qualityWorkflow.matchAll(
      /^\s*(?:run: )?pnpm quality:milestone --defer ([\w,-]+)(?:\s|$)/gm,
    ),
  ];
  assert.equal(
    milestoneRuns.length,
    1,
    "The quality workflow must run the milestone quality command exactly once, with --defer.",
  );
  assert.equal(
    (qualityWorkflow.match(/pnpm quality:milestone/g) ?? []).length,
    1,
    "The quality workflow must not run the milestone in any other form.",
  );
  const ciDeferred = parseQualityMilestoneArguments([
    "--defer",
    milestoneRuns[0][1],
  ]).deferred;
  assert.deepEqual(
    [...ciDeferred].sort(),
    Object.keys(DEFERRED_CHECK_JOBS).sort(),
    "Every check the workflow defers must have its own job, and only those.",
  );
  assertDeferredChecksGated(qualityWorkflow, ciDeferred);
  assertCoveragePartsWorkflow(qualityWorkflow);
  for (const { job } of deferredCheckJobs(ciDeferred)) {
    const condition = `needs.${job}.result != 'success'`;
    const ungated = qualityWorkflow.replace(/^ {2}quality-gate:[^]*/m, (gate) =>
      gate.replace(condition, "false"),
    );
    assert.throws(
      () => assertDeferredChecksGated(ungated, ciDeferred),
      new RegExp(`must fail when the ${job} job does not succeed`),
    );
  }
  const requiredCommands = [
    /^\s*run: pnpm build\s*$/m,
    ...deferredCheckJobs(ciDeferred).map((check) => check.run),
  ];
  for (const command of requiredCommands) {
    for (const setting of [
      "if: false",
      "if: ${{ false }}",
      "continue-on-error: true",
    ]) {
      const disabledCheck = qualityWorkflow.replace(
        command,
        (line) => `        ${setting}\n        ${line.trim()}`,
      );
      assert.throws(
        () => assertDeferredChecksGated(disabledCheck, ciDeferred),
        /must not be conditional or tolerate failure/,
        `The workflow self-test must reject ${setting} on ${command}.`,
      );
    }
  }
  assert.match(
    qualityWorkflow,
    /^\s*run: pnpm coverage --shard \$\{\{ matrix\.shard \}\}\s*$/m,
    "The quality workflow must run each coverage shard.",
  );
  assert.match(
    qualityWorkflow,
    /node scripts\/workspace-quality-harness\.mjs coverage:shards/,
    "The coverage matrix must come from the harness's shard list.",
  );
  assert.doesNotMatch(
    qualityWorkflow,
    /run: pnpm quality\s*(?:#.*)?$/m,
    "The quality workflow must not use the guarded development command.",
  );
  const qualityGuidance = run(
    process.execPath,
    [join(ROOT, "scripts/quality-milestone-guidance.cjs")],
    { capture: true },
  );
  assert.equal(
    qualityGuidance.status,
    64,
    "The guarded quality command must fail before starting verification.",
  );
  assert.match(qualityGuidance.stderr, /pnpm quality:milestone/);
  assert.match(qualityGuidance.stderr, /Raw Swarm deterministic verification/);
  assert.equal(
    rootPackage.scripts["quality:body"],
    "scripts/assert-resource-lock.sh broad && node scripts/workspace-quality-harness.mjs milestone",
    "The quality body must assert the inherited broad lock and invoke the collector.",
  );
  assert.equal(
    rootPackage.scripts["check:srd-stat-block-catalog"],
    "pnpm exec tsx scripts/check-srd-stat-block-catalog.ts",
    "The public SRD Stat Block catalog diagnostic must retain its exact alias.",
  );
  validateQualityMilestonePlan(QUALITY_MILESTONE_PLAN);
  const milestoneIds = QUALITY_MILESTONE_PLAN.map(({ id }) => id);
  assert.equal(
    new Set(milestoneIds).size,
    milestoneIds.length,
    "The canonical quality milestone plan must contain unique ids.",
  );
  assert.equal(
    milestoneIds.some((id) => id === "deployment-lifecycle"),
    true,
    "The deployment lifecycle smoke must remain in the canonical plan.",
  );
  assert.equal(
    milestoneIds.some((id) => /effect[34]|cohort|certification/u.test(id)),
    false,
    "Migration-only quality checks must not remain in the canonical plan.",
  );
  assert(
    QUALITY_MILESTONE_PLAN.every(
      (check) =>
        Object.isFrozen(check) &&
        Object.isFrozen(check.args) &&
        Object.isFrozen(check.prerequisites),
    ),
    "The quality milestone plan and its records must be immutable.",
  );
  assert.equal(Object.isFrozen(QUALITY_MILESTONE_PLAN), true);
  const catalogDiagnosticIndex = QUALITY_MILESTONE_PLAN.findIndex(
    (check) => check.id === "srd-stat-block-catalog",
  );
  assert.equal(
    QUALITY_MILESTONE_PLAN[catalogDiagnosticIndex - 1].id,
    "surface-content-publication",
    "The catalog diagnostic must immediately follow Surface publication checks.",
  );
  assert.equal(
    QUALITY_MILESTONE_PLAN[catalogDiagnosticIndex + 1].id,
    "stat-block-procedure-pressure-self-test",
    "The catalog diagnostic must precede the execution-evidence families.",
  );
  assert.deepEqual(QUALITY_MILESTONE_PLAN[catalogDiagnosticIndex].args, [
    "check:srd-stat-block-catalog",
  ]);
  assert.deepEqual(QUALITY_MILESTONE_PLAN.at(-1).args, [
    "run",
    "coverage:body",
  ]);
  assert.deepEqual(
    QUALITY_MILESTONE_PLAN.at(-1).prerequisites,
    QUALITY_MILESTONE_PLAN.slice(0, -1).map(({ id }) => id),
  );
  assert.deepEqual(
    qualityMilestonePlan.qualityMilestonePlan({ collectAll: true }).at(-1)
      .prerequisites,
    ["build"],
  );
  assert.deepEqual(
    QUALITY_MILESTONE_PLAN.find(({ id }) => id === "deployment-lifecycle")
      .prerequisites,
    ["build"],
  );
  assert.deepEqual(
    qualityMilestonePlan.qualityMilestonePlan({ deferred: ["coverage"] }),
    QUALITY_MILESTONE_PLAN.slice(0, -1),
    "Deferring coverage must leave every other check unchanged.",
  );
  assert.deepEqual(
    qualityMilestonePlan.qualityMilestonePlan({ deferred: ciDeferred }),
    QUALITY_MILESTONE_PLAN.filter(({ id }) => !ciDeferred.includes(id)),
    "CI's deferred plan must keep every other check unchanged.",
  );
  assert.throws(
    () =>
      qualityMilestonePlan.qualityMilestonePlan({ deferred: ["typecheck"] }),
    /Cannot defer typecheck: coverage depends on it\./u,
  );
  assert.throws(
    () => qualityMilestonePlan.qualityMilestonePlan({ deferred: ["unknown"] }),
    /Cannot defer unknown quality check: unknown\./u,
  );
  assert.deepEqual(parseQualityMilestoneArguments([]), {
    collectAll: false,
    deferred: [],
  });
  assert.deepEqual(
    parseQualityMilestoneArguments(["--defer", "coverage", "--collect-all"]),
    { collectAll: true, deferred: ["coverage"] },
  );
  for (const malformed of [
    ["--defer"],
    ["--defer", ""],
    ["--defer", "coverage,"],
    ["--collect-all", "--collect-all"],
    ["--defer", "coverage", "--defer", "typecheck"],
    ["--unknown"],
  ]) {
    assert.throws(() => parseQualityMilestoneArguments(malformed));
  }
  assert.deepEqual(parseCoverageArguments([]), {});
  assert.deepEqual(parseCoverageArguments(["--shard", "surface"]), {
    shard: "surface",
  });
  assert.deepEqual(
    parseCoverageArguments(["--shard", "mcp", "--part", "2/3"]),
    { shard: "mcp", part: { index: 2, count: 3 } },
  );
  for (const [malformed, message] of [
    [["--shard"], /Usage:/u],
    [["--shard", "mcp", "--part"], /Usage:/u],
    [["--shard", "everything"], /Unknown coverage shard "everything"/u],
    [["--shard", "mcp", "--part", "4/3"], /Unknown part "4\/3"/u],
    [["--shard", "mcp", "--part", "1/2"], /Unknown part "1\/2"/u],
    [["--shard", "surface", "--part", "1/3"], /does not run in parts/u],
  ]) {
    assert.throws(() => parseCoverageArguments(malformed), message);
  }
  assert.equal(
    parsePartedCoverageShard("coverage:merge", ["--shard", "mcp"]),
    "mcp",
  );
  assert.throws(
    () => parsePartedCoverageShard("coverage:merge", ["--shard", "surface"]),
    /does not run in parts/u,
  );
  assert.deepEqual(
    [...wholeCoverageShards(), ...Object.keys(COVERAGE_SHARD_PARTS)].sort(),
    [...COVERAGE_SHARDS].sort(),
    "CI must run every coverage shard, whole or in parts.",
  );
  assert.deepEqual(
    coverageShardIssues({
      ...PACKAGE_POLICIES,
      mcp: { ...PACKAGE_POLICIES.mcp, coverage: "packageConfig" },
    }),
    [
      "mcp: coverage shard mcp runs in parts, so its floors must be in PACKAGE_POLICIES",
    ],
  );
  assert.deepEqual(coverageShardIssues(), []);
  const shardedPackages = COVERAGE_SHARDS.flatMap((shard) =>
    coverageShardPackages(shard),
  );
  assert.deepEqual(
    [...shardedPackages].sort(),
    Object.keys(PACKAGE_POLICIES).sort(),
    "Every production package must be in exactly one coverage shard.",
  );
  assert.deepEqual(
    coverageShardPackages(undefined),
    Object.keys(PACKAGE_POLICIES),
    "Coverage without a shard must run every production package.",
  );
  assert.deepEqual(
    coverageShardIssues({
      only: { coverageShard: "surface" },
      unknown: { coverageShard: "elsewhere" },
    }),
    [
      'unknown: unknown coverage shard "elsewhere"',
      "coverage shard mcp has no packages",
      "coverage shard opaque-oracle has no packages",
      "coverage shard runtimes-and-libraries has no packages",
    ],
  );
  assert.equal(
    rootPackage.scripts["test:turbo"],
    "scripts/assert-resource-lock.sh broad && turbo test --concurrency=1 -- --maxWorkers=1",
    "Standalone ordinary tests must remain available behind the broad lock.",
  );
  const fixtureCheck = (id, prerequisites = []) => ({
    id,
    command: "fixture",
    args: [id],
    prerequisites,
  });
  for (const failedGate of [
    "typecheck",
    "authored-id-dispatch",
    "stat-block-execution-reconciliation",
  ]) {
    for (const collectAll of [false, true]) {
      const calls = [];
      let clock = 0n;
      const result = executeQualityMilestone(
        qualityMilestonePlan.qualityMilestonePlan({ collectAll }),
        {
          collectAll,
          execute: (check) => {
            calls.push(check.id);
            clock += check.id === "coverage" ? 10_000_000_000n : 1_000_000n;
            return { status: check.id === failedGate ? 1 : 0, signal: null };
          },
          now: () => clock,
          write: () => {},
        },
      );
      assert.equal(calls.includes("coverage"), collectAll);
      assert.equal(result.exitCode, 1);
      assert.equal(
        result.outcomes.at(-1).status,
        collectAll ? "PASS" : "BLOCKED",
      );
      if (!collectAll)
        assert.deepEqual(result.outcomes.at(-1).blockedBy, [failedGate]);
      assert.equal(
        result.outcomes.at(-1).durationMilliseconds,
        collectAll ? 10_000 : 0,
      );
    }
  }
  const earlyFailureMeasurements = [true, false].map((collectAll) => {
    const calls = [];
    const startedAt = process.hrtime.bigint();
    const result = executeQualityMilestone(
      qualityMilestonePlan.qualityMilestonePlan({ collectAll }),
      {
        collectAll,
        execute: (check) => {
          calls.push(check.id);
          if (check.id === "coverage") {
            return spawnSync(
              process.execPath,
              ["-e", "setTimeout(() => {}, 100)"],
              { encoding: "utf8" },
            );
          }
          return { status: check.id === "typecheck" ? 1 : 0, signal: null };
        },
        write: () => {},
      },
    );
    assert.equal(result.exitCode, 1);
    return {
      collectAll,
      coverageInvocations: calls.filter((id) => id === "coverage").length,
      elapsedMilliseconds: elapsedMilliseconds(
        startedAt,
        process.hrtime.bigint(),
      ),
    };
  });
  assert.deepEqual(
    earlyFailureMeasurements.map(
      ({ coverageInvocations }) => coverageInvocations,
    ),
    [1, 0],
  );
  process.stdout.write(
    `Controlled early-failure fixture: ${JSON.stringify(earlyFailureMeasurements)}\n`,
  );

  const successfulCalls = [];
  const successfulMilestone = executeQualityMilestone(QUALITY_MILESTONE_PLAN, {
    execute: (check) => {
      successfulCalls.push(check.id);
      return { status: 0, signal: null };
    },
    now: () => 0n,
    write: () => {},
  });
  assert.deepEqual(
    successfulCalls,
    QUALITY_MILESTONE_PLAN.map(({ id }) => id),
  );
  assert.equal(successfulMilestone.exitCode, 0);

  const collectingPlan = [
    fixtureCheck("failure"),
    fixtureCheck("dependent", ["failure"]),
    fixtureCheck("independent-pass"),
    fixtureCheck("independent-failure"),
    fixtureCheck("transitive-dependent", ["dependent"]),
  ];
  const collectingCalls = [];
  let collectingOutput = "";
  let collectingClock = 0n;
  const collectingResult = executeQualityMilestone(collectingPlan, {
    collectAll: true,
    execute: (check) => {
      collectingCalls.push(check.id);
      return {
        status:
          check.id === "failure"
            ? 2
            : check.id === "independent-failure"
              ? 3
              : 0,
        signal: null,
      };
    },
    now: () => {
      const current = collectingClock;
      collectingClock += 1_000_000_000n;
      return current;
    },
    write: (message) => {
      collectingOutput += message;
    },
  });
  assert.deepEqual(collectingCalls, [
    "failure",
    "independent-pass",
    "independent-failure",
  ]);
  assert.deepEqual(
    collectingResult.outcomes.map((outcome) => outcome.status),
    ["FAIL", "BLOCKED", "PASS", "FAIL", "BLOCKED"],
  );
  assert.deepEqual(collectingResult.outcomes[1].blockedBy, ["failure"]);
  assert.deepEqual(collectingResult.outcomes[4].blockedBy, ["dependent"]);
  assert.equal(collectingResult.outcomes[0].durationMilliseconds, 1_000);
  assert.equal(collectingResult.outcomes[1].durationMilliseconds, 0);
  assert.equal(collectingResult.exitCode, 1);
  assert.match(collectingOutput, /FAIL 1\.000s failure \(exit 2\)/);
  assert.match(
    collectingOutput,
    /BLOCKED 0\.000s dependent \(blocked by failure\)/,
  );
  assert.match(collectingOutput, /PASS 1\.000s independent-pass/);
  assert.match(collectingOutput, /QUALITY MILESTONE SUMMARY/);

  const allPassResult = executeQualityMilestone(
    [fixtureCheck("first"), fixtureCheck("second")],
    {
      execute: () => ({ status: 0, signal: null }),
      now: () => 0n,
      write: () => {},
    },
  );
  assert.deepEqual(
    allPassResult.outcomes.map((outcome) => outcome.status),
    ["PASS", "PASS"],
  );
  assert.equal(allPassResult.exitCode, 0);

  const spawnFailureResult = executeQualityMilestone(
    [fixtureCheck("spawn-failure"), fixtureCheck("after-spawn-failure")],
    {
      execute: (check) => {
        if (check.id === "spawn-failure") throw new Error("synthetic spawn");
        return { status: 0, signal: null };
      },
      now: () => 0n,
      write: () => {},
    },
  );
  assert.deepEqual(
    spawnFailureResult.outcomes.map((outcome) => outcome.status),
    ["FAIL", "BLOCKED"],
  );
  assert.match(spawnFailureResult.outcomes[0].failure, /synthetic spawn/);

  const signalFailureResult = executeQualityMilestone(
    [fixtureCheck("signal-failure"), fixtureCheck("after-signal-failure")],
    {
      execute: (check) =>
        check.id === "signal-failure"
          ? { status: null, signal: "SIGTERM" }
          : { status: 0, signal: null },
      now: () => 0n,
      write: () => {},
    },
  );
  assert.deepEqual(
    signalFailureResult.outcomes.map((outcome) => outcome.status),
    ["FAIL", "BLOCKED"],
  );
  assert.equal(signalFailureResult.outcomes[0].failure, "signal SIGTERM");
  assert.equal(signalFailureResult.exitCode, 1);

  const emergencyCalls = [];
  const emergencyResult = executeQualityMilestone(
    [
      fixtureCheck("emergency"),
      fixtureCheck("independent-after-emergency"),
      fixtureCheck("another-independent-after-emergency"),
    ],
    {
      execute: (check) => {
        emergencyCalls.push(check.id);
        return { status: 137, signal: null };
      },
      now: () => 0n,
      write: () => {},
    },
  );
  assert.deepEqual(emergencyCalls, ["emergency"]);
  assert.deepEqual(
    emergencyResult.outcomes.map((outcome) => outcome.status),
    ["FAIL", "BLOCKED", "BLOCKED"],
  );
  assert.equal(emergencyResult.exitCode, 137);

  const signalEmergencyCalls = [];
  const signalEmergencyResult = executeQualityMilestone(
    [
      fixtureCheck("signal-emergency"),
      fixtureCheck("independent-after-signal-emergency"),
      fixtureCheck("another-independent-after-signal-emergency"),
    ],
    {
      execute: (check) => {
        signalEmergencyCalls.push(check.id);
        return { status: null, signal: "SIGKILL" };
      },
      now: () => 0n,
      write: () => {},
    },
  );
  assert.deepEqual(signalEmergencyCalls, ["signal-emergency"]);
  assert.deepEqual(
    signalEmergencyResult.outcomes.map((outcome) => outcome.status),
    ["FAIL", "BLOCKED", "BLOCKED"],
  );
  assert.equal(signalEmergencyResult.outcomes[0].failure, "signal SIGKILL");
  assert.equal(signalEmergencyResult.exitCode, 137);
  assert.throws(
    () =>
      validateQualityMilestonePlan([
        fixtureCheck("dependent", ["not-yet-run"]),
        fixtureCheck("not-yet-run"),
      ]),
    /must name an earlier check/,
  );
  assert.throws(
    () =>
      validateQualityMilestonePlan([
        fixtureCheck("duplicate"),
        fixtureCheck("duplicate"),
      ]),
    /Duplicate quality milestone id/,
  );
  const configured = Object.keys(PACKAGE_POLICIES);
  assert.deepEqual(inventoryIssues(configured, configured), {
    missing: [],
    stale: [],
  });
  const testPackage = (kind, scripts) => ({
    name: "fixture",
    kind,
    scripts,
  });
  assert.deepEqual(
    testExecutionIssues([
      testPackage("production", { test: "vitest run" }),
      testPackage("production", {
        test: 'vitest run --exclude "**/*.mbt.test.ts"',
      }),
      testPackage("throwawayPrototype", {}),
    ]),
    [],
  );
  for (const test of [
    undefined,
    "vitest run && node extra-check.cjs",
    "vitest run src/selected.test.ts",
    "vitest run --config other.config.ts",
    "RUN_QNT_PROOFS=1 vitest run",
  ]) {
    assert.equal(
      testExecutionIssues([testPackage("production", { test })]).length,
      1,
      `Custom or absent test commands must not lose verification: ${test}`,
    );
  }
  assert.match(
    testExecutionIssues([
      testPackage("throwawayPrototype", { test: "vitest run" }),
    ]).join("\n"),
    /no production coverage owner/,
  );
  assert.equal(
    testExecutionIssues([
      testPackage("production", {
        test: "vitest run",
        pretest: "node prepare.cjs",
        posttest: "node verify.cjs",
      }),
    ]).length,
    2,
  );
  assert.equal(coverageWorkers({}), 1);
  assert.equal(coverageWorkers({ GITHUB_ACTIONS: "true" }), 2);
  assert.deepEqual(coverageArguments("packageConfig", 1), [
    "run",
    "test",
    "--coverage",
    "--maxWorkers=1",
    "--coverage.reportOnFailure",
    "--coverage.reporter=text-summary",
    "--coverage.reporter=json-summary",
    "--coverage.reporter=json",
    "--coverage.reportsDirectory=coverage",
  ]);
  assert.equal(parseCoverageDiagnosticPackage(["--package", "mcp"]), "mcp");
  assert.throws(
    () => parseCoverageDiagnosticPackage(["mcp"]),
    /Usage: workspace-quality-harness\.mjs coverage:diagnose/,
  );
  const fixtureRoot = mkdtempSync(join(ROOT, ".quality-self-test-"));
  try {
    const packageRoot = join(fixtureRoot, "packages");
    const unlistedPackage = join(packageRoot, "unlisted-package");
    mkdirSync(unlistedPackage, { recursive: true });
    writeFileSync(
      join(unlistedPackage, "package.json"),
      JSON.stringify({ name: "unlisted-package", private: false }),
    );
    const unclassified = discoveredPackages(packageRoot);
    assert.deepEqual(packageKindIssues(unclassified), ["unlisted-package"]);
    writeFileSync(
      join(unlistedPackage, "package.json"),
      JSON.stringify({
        name: "unlisted-package",
        private: false,
        dndWorkspacePackageKind: "production",
      }),
    );
    const classified = discoveredPackages(packageRoot);
    assert.deepEqual(packageKindIssues(classified), []);
    assert.deepEqual(
      inventoryIssues(productionPackageNames(classified), configured),
      { missing: ["unlisted-package"], stale: configured },
    );

    const absentDuplicationReport = join(
      fixtureRoot,
      "absent-jscpd-report.json",
    );
    assert.equal(duplicationPercentage(absentDuplicationReport), 0);
    const duplicationReport = join(fixtureRoot, "jscpd-report.json");
    writeFileSync(
      duplicationReport,
      JSON.stringify({ statistics: { total: { percentage: 1.25 } } }),
    );
    assert.equal(duplicationPercentage(duplicationReport), 1.25);

    const coverageFixture = join(fixtureRoot, "coverage-fixture");
    const coverageSource = join(coverageFixture, "src");
    const coverageReports = join(coverageFixture, "coverage");
    mkdirSync(coverageSource, { recursive: true });
    writeFileSync(
      join(coverageFixture, "package.json"),
      JSON.stringify({ private: true, scripts: { test: "vitest run" } }),
    );
    writeFileSync(
      join(coverageSource, "passing.test.ts"),
      [
        'test("keeps proof execution opt-in", () => {',
        '  expect(process.env.RUN_QNT_PROOFS).toBe("0");',
        '  expect(process.env.RUN_QNT_INDUCTIVE_PROOFS).toBe("0");',
        '  expect(process.env.COVERAGE_FIXTURE_INPUT).toBe("retained");',
        "});",
        "",
      ].join("\n"),
    );
    writeFileSync(
      join(coverageSource, "unimported.ts"),
      "export const unimportedProductionValue = 1;\n",
    );
    const coverageResult = run(
      "pnpm",
      [
        ...coverageArguments("packageConfig"),
        "--globals",
        "--coverage.provider=v8",
        `--coverage.include=${PRODUCTION_TYPESCRIPT_INCLUDE}`,
        "--coverage.exclude=src/**/*.test.ts",
      ],
      {
        cwd: coverageFixture,
        capture: true,
        env: coverageEnvironment({
          ...process.env,
          RUN_QNT_PROOFS: "1",
          RUN_QNT_INDUCTIVE_PROOFS: "1",
          COVERAGE_FIXTURE_INPUT: "retained",
        }),
      },
    );
    if (coverageResult.status !== 0) {
      process.stderr.write(coverageResult.stderr);
      throw new Error("Unimported-production coverage self-test failed.");
    }
    const summary = JSON.parse(
      readFileSync(join(coverageReports, "coverage-summary.json"), "utf8"),
    );
    const unimportedEntry = Object.entries(summary).find(([file]) =>
      file.endsWith("/src/unimported.ts"),
    );
    assert.notEqual(unimportedEntry, undefined);
    assert.equal(unimportedEntry[1].lines.covered, 0);
    assert.equal(
      existsSync(join(coverageReports, "coverage-final.json")),
      true,
    );
    const diagnostics = coverageFailureDiagnostics(
      "coverage-fixture",
      coverageFixture,
      "packageConfig",
    );
    assert.match(diagnostics, /COVERAGE DIAGNOSTICS coverage-fixture/);
    assert.match(diagnostics, /Uncovered lines:/);
    assert.match(diagnostics, /src\/unimported\.ts: 1/);
    coveragePartsMergeSelfTest(fixtureRoot);
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
  await coveragePartsPartitionSelfTest();
  for (const policy of Object.values(PACKAGE_POLICIES)) {
    if (policy.coverage !== "packageConfig") {
      const args = coverageArguments(policy.coverage);
      assert(
        args.includes(`--coverage.include=${PRODUCTION_TYPESCRIPT_INCLUDE}`),
      );
      assert(
        args.includes(`--testTimeout=${SHARED_HOST_TEST_TIMEOUT_MILLISECONDS}`),
      );
      assert(args.includes("--coverage.reportOnFailure"));
      for (const reporter of COVERAGE_REPORTERS)
        assert(args.includes(reporter));
      assert(
        args.includes(
          `--coverage.reportsDirectory=${COVERAGE_REPORT_DIRECTORY}`,
        ),
      );
      assert(
        !COMMON_COVERAGE_EXCLUDES.some(
          (excluded) => excluded === "src/**/*.ts" || excluded === "src/**",
        ),
      );
    }
  }
  process.stdout.write(
    "Workspace quality inventory and unimported-production coverage policy self-test passed.\n",
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const command = process.argv[2];
    if (command === "--self-test") await selfTest();
    else if (command === "--deadline-self-test") deadlineSelfTest();
    else if (command === "inventory") checkInventory();
    else if (command === "circular") checkCircularDependencies();
    else if (command === "complexity") await checkCyclomaticComplexity(false);
    else if (command === "complexity:prune")
      await checkCyclomaticComplexity(true);
    else if (command === "duplication") checkDuplication();
    else if (command === "coverage") checkCoverage(process.argv.slice(3));
    else if (command === "coverage:shards")
      process.stdout.write(`${JSON.stringify(wholeCoverageShards())}\n`);
    else if (command === "coverage:parts")
      process.stdout.write(
        `${JSON.stringify(coveragePartNames(parsePartedCoverageShard(command, process.argv.slice(3))))}\n`,
      );
    else if (command === "coverage:merge")
      checkMergedCoverage(process.argv.slice(3));
    else if (command === "coverage:diagnose")
      runCoverageDiagnostic(process.argv.slice(3));
    else if (command === "milestone") runQualityMilestone();
    else if (command === "repair") runQualityRepair(process.argv.slice(3));
    else if (command === "receipt")
      inspectQualityReceipt(process.argv.slice(3));
    else {
      throw new Error(
        "Usage: workspace-quality-harness.mjs --self-test|--deadline-self-test|inventory|circular|complexity|complexity:prune|duplication|coverage [--shard <coverage-shard> [--part <index>/<count>]]|coverage:shards|coverage:parts --shard <coverage-shard>|coverage:merge --shard <coverage-shard>|coverage:diagnose --package <production-package>|milestone [--collect-all] [--defer <ids>]|repair --checks <ids>|receipt --receipt <file> --checks <ids>",
      );
    }
  } catch (error) {
    if (error?.exitCode !== 137) throw error;
    console.error(error.stack);
    process.exitCode = 137;
  }
}
