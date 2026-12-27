const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const {
  disablesTests,
  selectedIdentityExpectationReasons,
} = require("./selected-identity-expectations.cjs");
const {
  selectedIdentityReplayEvidenceTag,
} = require("./unit-profile-coverage-config.cjs");
const {
  validateCoverageInputs,
} = require("./unit-profile-coverage-validation.cjs");

const packageOwnerPathPattern = /^(packages\/[^/]+)\//;
const defaultTestScriptPattern = /^vitest run((?:\s+--exclude\s+"[^"]+")*)$/;

function selectedIdentityOwnerPaths(unitEvidence) {
  return [
    ...new Set(
      unitEvidence
        .filter(
          (row) => row.evidence?.tag === selectedIdentityReplayEvidenceTag,
        )
        .map((row) => row.evidence.ownerPath)
        .filter((ownerPath) => typeof ownerPath === "string"),
    ),
  ].sort();
}

function defaultTestExcludeArgs(testScript) {
  const match = defaultTestScriptPattern.exec(testScript ?? "");
  if (match === null) return undefined;
  return [...match[1].matchAll(/--exclude\s+"([^"]+)"/g)].flatMap(
    ([, pattern]) => ["--exclude", pattern],
  );
}

// Vitest itself lists the files, so package config and script filters count.
function listDefaultLaneTestFiles(root, packagePath) {
  const packageRoot = path.join(root, packagePath);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"),
  );
  const excludeArgs = defaultTestExcludeArgs(manifest.scripts?.test);
  if (excludeArgs === undefined) {
    throw new Error(
      `${packagePath}/package.json test script must be \`vitest run\` with only quoted --exclude arguments, so its default test files can be listed.`,
    );
  }
  const result = spawnSync(
    path.join(packageRoot, "node_modules/.bin/vitest"),
    ["list", "--filesOnly", "--json", ...excludeArgs],
    { cwd: packageRoot, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (result.status !== 0) {
    throw new Error(
      `Could not list default test files of ${packagePath}: ${result.error?.message ?? result.stderr}`,
    );
  }
  return JSON.parse(result.stdout).map(({ file }) =>
    path.relative(root, file).split(path.sep).join("/"),
  );
}

function listDefaultLaneOwnerFiles(root, unitEvidence) {
  const packagePaths = new Set(
    selectedIdentityOwnerPaths(unitEvidence).flatMap(
      (ownerPath) => packageOwnerPathPattern.exec(ownerPath)?.[1] ?? [],
    ),
  );
  return new Set(
    [...packagePaths].flatMap((packagePath) =>
      listDefaultLaneTestFiles(root, packagePath),
    ),
  );
}

// #1440 migration only. Delete this function and its call when no
// selected-identity-replay evidence row names an .mbt.test.ts owner.
function isUnmigratedMbtOwner(ownerPath, scannedClaims) {
  return (
    ownerPath.endsWith(".mbt.test.ts") &&
    scannedClaims.unitIdentityQntReplays.some(
      (claim) => claim.ownerPath === ownerPath,
    )
  );
}

function defaultLaneOwnerIssues(root, ownerPath, defaultLaneFiles) {
  if (!defaultLaneFiles.has(ownerPath)) {
    return [
      `${ownerPath} owns selected identity replay evidence but default \`pnpm test\` does not run it.`,
    ];
  }
  const filePath = path.join(root, ownerPath);
  return [
    ...(disablesTests(fs.readFileSync(filePath, "utf8"), filePath)
      ? [
          `${ownerPath} owns selected identity replay evidence but disables tests with skip, only, todo, fails or a condition.`,
        ]
      : []),
    ...selectedIdentityExpectationReasons(filePath).map(
      (reason) => `${ownerPath} ${reason}`,
    ),
  ];
}

function selectedIdentityEvidenceLaneIssues({
  defaultLaneFiles,
  root,
  scannedClaims,
  unitEvidence,
}) {
  return selectedIdentityOwnerPaths(unitEvidence).flatMap((ownerPath) =>
    isUnmigratedMbtOwner(ownerPath, scannedClaims)
      ? []
      : defaultLaneOwnerIssues(root, ownerPath, defaultLaneFiles),
  );
}

// Listing the lanes starts Vitest and needs valid evidence rows, so it waits
// until the inputs are valid.
function validateCoverageInputsAndLane(
  inputs,
  options,
  {
    listLaneFiles = listDefaultLaneOwnerFiles,
    validateInputs = validateCoverageInputs,
  } = {},
) {
  const issues = validateInputs(inputs, options);
  if (issues.length > 0) return issues;
  return selectedIdentityEvidenceLaneIssues({
    ...inputs,
    defaultLaneFiles: listLaneFiles(inputs.root, inputs.unitEvidence),
  });
}

module.exports = {
  defaultTestExcludeArgs,
  validateCoverageInputsAndLane,
};
