const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const {
  selectedIdentityReplayEvidenceTag,
} = require("./unit-profile-coverage-config.cjs");

const packageOwnerPathPattern = /^(packages\/[^/]+)\//;
const defaultTestScriptPattern = /^vitest run((?:\s+--exclude\s+"[^"]+")*)$/;
const disabledTestPattern =
  /\b(?:describe|it|test)\.(?:skip|skipIf|runIf|only|todo)\b/;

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

function defaultLaneOwnerIssues({
  computedExpectations,
  defaultLaneFiles,
  ownerPath,
  text,
}) {
  if (!defaultLaneFiles.has(ownerPath)) {
    return [
      `${ownerPath} owns selected identity replay evidence but default \`pnpm test\` does not run it.`,
    ];
  }
  return [
    ...(disabledTestPattern.test(text)
      ? [
          `${ownerPath} owns selected identity replay evidence but disables tests with skip, only, todo or a condition.`,
        ]
      : []),
    ...computedExpectations.map(
      (name) =>
        `${ownerPath} takes a selected identity expectation from ${name}(), which also computes the runtime result; write the expected values out.`,
    ),
  ];
}

function selectedIdentityEvidenceLaneIssues({
  defaultLaneFiles,
  readOwner,
  scannedClaims,
  unitEvidence,
}) {
  return selectedIdentityOwnerPaths(unitEvidence).flatMap((ownerPath) =>
    isUnmigratedMbtOwner(ownerPath, scannedClaims)
      ? []
      : defaultLaneOwnerIssues({
          computedExpectations: [
            ...new Set(
              scannedClaims.selectedUnitIdentityReplays
                .filter((replay) => replay.ownerPath === ownerPath)
                .flatMap((replay) => replay.computedExpectations ?? []),
            ),
          ],
          defaultLaneFiles,
          ownerPath,
          text: readOwner(ownerPath),
        }),
  );
}

module.exports = {
  defaultTestExcludeArgs,
  listDefaultLaneOwnerFiles,
  selectedIdentityEvidenceLaneIssues,
};
