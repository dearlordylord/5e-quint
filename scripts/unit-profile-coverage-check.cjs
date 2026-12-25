#!/usr/bin/env node

const {
  coveragePaths,
  deterministicAdmissionProjectionEvidenceTag,
  executableProfileKinds,
  isUnitFeatureProfileId,
  selectedIdentityReplayEvidenceTag,
} = require("./unit-profile-coverage-config.cjs");
const {
  discoverAuthoredSurfaceUnits,
  discoverInventory,
} = require("./unit-profile-coverage-discovery.cjs");
const {
  readJson,
  readJsonl,
  writeOrCompare,
} = require("./unit-profile-coverage-io.cjs");
const {
  buildMatrix,
  renderReport,
} = require("./unit-profile-coverage-report.cjs");
const { checkTablePlays } = require("./table-plays.cjs");
const {
  buildLevel1FullSupport,
  buildLevel12FullSupport,
  buildLevel13FullSupport,
  buildLevel14FullSupport,
  buildLevel15FullSupport,
  buildLevel16FullSupport,
  buildLevel17FullSupport,
  buildLevel18FullSupport,
  buildLevel19FullSupport,
  buildLevel110FullSupport,
  renderLevel1FullSupport,
  renderLevel12FullSupport,
  renderLevel13FullSupport,
  renderLevel14FullSupport,
  renderLevel15FullSupport,
  renderLevel16FullSupport,
  renderLevel17FullSupport,
  renderLevel18FullSupport,
  renderLevel19FullSupport,
  renderLevel110FullSupport,
  validateLevelEightSpellLevelFourCarryForward,
  validateLevelTenSpellLevelFiveCarryForward,
} = require("./level1-full-support-report.cjs");
const {
  buildSrdUnitInventory,
  renderSrdUnitInventory,
  validateSrdUnitInventory,
} = require("./srd-unit-inventory.cjs");
const {
  buildUltraGoldenGate,
  renderLevel12UltraGoldenSummary,
  renderUltraGoldenGate,
  validateMcpScenarioEvidence,
} = require("./ultra-golden-gate.cjs");
const {
  buildLevel12QntMbtJoin,
  renderLevel12QntMbtJoin,
} = require("./level12-qnt-mbt-join-report.cjs");
const {
  buildMiningAuditForFrontier,
  miningAuditFrontiersWithBands,
  renderLevelOneSevenMiningAudit,
} = require("./level1-7-mining-audit-report.cjs");
const {
  buildSpellProcedureMbtEvidenceGate,
  renderSpellProcedureMbtEvidenceGate,
} = require("./spell-procedure-mbt-evidence-gate.cjs");
const {
  buildFeatureProcedureMbtEvidenceGate,
  renderFeatureProcedureMbtEvidenceGate,
} = require("./feature-procedure-mbt-evidence-gate.cjs");
const { scanClaimFiles } = require("./unit-profile-coverage-claim-scan.cjs");
const {
  listDefaultLaneOwnerFiles,
  selectedIdentityEvidenceLaneIssues,
} = require("./selected-identity-evidence-lane.cjs");
const { runSelfTest } = require("./unit-profile-coverage-self-test.cjs");
const {
  validateCoverageInputs,
} = require("./unit-profile-coverage-validation.cjs");
const { buildKernelCoverage } = require("./rules-kernel-coverage-check.cjs");

const fs = require("node:fs");
const path = require("node:path");
const {
  createGeneratedMarkdownSnapshots,
} = require("./generated-markdown-snapshots.cjs");
const root = process.env.UNIT_PROFILE_COVERAGE_ROOT ?? process.cwd();
const write = process.argv.includes("--write");
const selfTest = process.argv.includes("--self-test");
const selectedIdentityHardGate = process.argv.includes(
  "--selected-identity-hard-gate",
);
const paths = coveragePaths(root);

function validateSupportedUnitFeatureRulesKernelJoins(
  rulesKernelSupportedUnitJoin,
) {
  return rulesKernelSupportedUnitJoin.units.flatMap((unit) =>
    unit.profiles
      .filter(
        (profile) =>
          isUnitFeatureProfileId(profile.profileId) &&
          profile.joinStatus !== "covered",
      )
      .map(
        (profile) =>
          `supported Unit ${unit.unitId} unit-feature profile ${profile.profileId} has rules-kernel join status ${profile.joinStatus}.`,
      ),
  );
}

function uniqueSorted(values) {
  return Array.from(new Set(values)).sort();
}

function sameStrings(left, right) {
  if (left.length !== right.length) return false;
  return left.every((value, index) => value === right[index]);
}

function describeOwnerDelta(actual, expected) {
  const actualSet = new Set(actual);
  const expectedSet = new Set(expected);
  const missing = expected.filter((ownerPath) => !actualSet.has(ownerPath));
  const stale = actual.filter((ownerPath) => !expectedSet.has(ownerPath));
  return [
    missing.length > 0 ? `missing ${missing.join(", ")}` : undefined,
    stale.length > 0 ? `stale ${stale.join(", ")}` : undefined,
  ]
    .filter(Boolean)
    .join("; ");
}

function validateUnitFeatureProfileScopedOwnerEvidence({
  featureProcedureMbtEvidenceGate,
  level12QntMbtJoin,
  profiles,
}) {
  const issues = [];
  const profileOwnersById = new Map(
    profiles
      .filter((profile) => isUnitFeatureProfileId(profile.id))
      .map((profile) => [profile.id, uniqueSorted(profile.qntOwners ?? [])]),
  );
  const validateRow = (row, context) => {
    if (
      !isUnitFeatureProfileId(row.profileId) ||
      row.tag !== "obligation-evidence"
    ) {
      return;
    }
    const expected = profileOwnersById.get(row.profileId);
    if (expected === undefined) return;
    const actual = uniqueSorted(
      (row.qntOwners ?? []).map((owner) => owner.ownerPath),
    );
    if (sameStrings(actual, expected)) return;
    const delta = describeOwnerDelta(actual, expected);
    issues.push(
      `${context} for ${row.profileId} emits non-profile-scoped QNT owner evidence (${delta}).`,
    );
  };
  for (const scope of featureProcedureMbtEvidenceGate.scopes ?? []) {
    for (const [index, row] of (scope.rows ?? []).entries()) {
      validateRow(
        row,
        `feature-procedure evidence gate ${scope.scopeId} row ${index + 1}`,
      );
    }
  }
  for (const [index, row] of (level12QntMbtJoin.rows ?? []).entries()) {
    validateRow(row, `level1-2 qnt-mbt join row ${index + 1}`);
  }
  return issues;
}

function validateLevelSevenRogueEvasionEvidence({
  level17FullSupport,
  unitClaims,
  unitEvidence,
}) {
  const issues = [];
  const rogueEvasionUnitId = "rogue_evasion";
  const saveDamageReplacementProfileId = "unit-feature.save-damage-replacement";
  const claim = unitClaims.find((row) => row.unitId === rogueEvasionUnitId);
  if (
    claim?.claim?.tag !== "supported-profile" ||
    !claim.claim.profileIds?.includes(saveDamageReplacementProfileId)
  ) {
    issues.push(
      "level-1-7 rogue_evasion must retain a supported-profile claim for unit-feature.save-damage-replacement.",
    );
  }
  const hasDeterministicAdmissionEvidence = unitEvidence.some(
    (row) =>
      row.unitId === rogueEvasionUnitId &&
      row.evidence?.tag === deterministicAdmissionProjectionEvidenceTag &&
      row.evidence.ownerPath ===
        "packages/battle-runtime/src/unit-profile-admission-class-roll-and-resource-features.test.ts",
  );
  if (!hasDeterministicAdmissionEvidence) {
    issues.push(
      "level-1-7 rogue_evasion must retain deterministic admission projection evidence.",
    );
  }
  const hasSelectedIdentityReplayEvidence = unitEvidence.some(
    (row) =>
      row.unitId === rogueEvasionUnitId &&
      row.evidence?.tag === selectedIdentityReplayEvidenceTag &&
      row.evidence.ownerPath ===
        "packages/battle-runtime/src/rule-core-features.mbt.test.ts",
  );
  if (!hasSelectedIdentityReplayEvidence) {
    issues.push(
      "level-1-7 rogue_evasion must retain selected-identity replay evidence.",
    );
  }
  const supportedGroup = level17FullSupport.groups.find(
    (group) => group.status === "supported-profile",
  );
  if (!supportedGroup?.unitIds.includes(rogueEvasionUnitId)) {
    issues.push(
      "level-1-7 full-support report must classify rogue_evasion as supported-profile.",
    );
  }
  const rulesKernelJoin =
    level17FullSupport.rulesKernelSupportedUnitJoin.units.find(
      (unit) => unit.unitId === rogueEvasionUnitId,
    );
  if (
    rulesKernelJoin?.joinStatus !== "covered" ||
    !rulesKernelJoin.profiles.some(
      (profile) =>
        profile.profileId === saveDamageReplacementProfileId &&
        profile.joinStatus === "covered",
    )
  ) {
    issues.push(
      "level-1-7 rogue_evasion must retain covered rules-kernel support for unit-feature.save-damage-replacement.",
    );
  }
  return issues;
}

function main() {
  const markdown = createGeneratedMarkdownSnapshots({
    root,
    receiptPath: path.join(
      path.dirname(paths.report),
      "generated-reports.sha256",
    ),
    write,
    render: process.argv.includes("--render-reports"),
  });
  const output = { root, write, markdown };
  const collections = readJson(paths.collections);
  const profiles = readJsonl(root, paths.profiles);
  const unitClaims = readJsonl(root, paths.unitClaims);
  const unitEvidence = readJsonl(root, paths.unitEvidence);
  const taskClaims = readJsonl(root, paths.taskClaims);
  const rulesKernelObligations = readJsonl(root, paths.rulesKernelObligations);
  const rulesKernelProfileObligations = readJsonl(
    root,
    paths.rulesKernelProfileObligations,
  );
  const characterCreationOwnerEvidence = readJson(
    paths.characterCreationOwnerEvidence,
  );
  const characterSheetOwnerEvidence = readJson(
    paths.characterSheetOwnerEvidence,
  );
  const sharedAlgebraOwnerEvidence = readJson(paths.sharedAlgebraOwnerEvidence);
  const mcpScenarioEvidence = readJson(paths.mcpScenarioEvidence);
  const inventory = discoverInventory(root, collections.collections);
  const authoredSurfaceUnits = discoverAuthoredSurfaceUnits(root);
  const srdUnitInventory = buildSrdUnitInventory({
    root,
    inventory,
    unitClaims,
    unitEvidence,
    characterCreationOwnerEvidence,
    characterSheetOwnerEvidence,
    sharedAlgebraOwnerEvidence,
  });
  const scannedClaims = scanClaimFiles(root);
  const issues = validateCoverageInputs(
    {
      root,
      collections,
      inventory,
      authoredSurfaceUnits,
      profiles,
      unitClaims,
      unitEvidence,
      taskClaims,
      scannedClaims,
      srdUnitInventory,
    },
    { selectedIdentityHardGate },
  );
  if (issues.length === 0) {
    issues.push(
      ...selectedIdentityEvidenceLaneIssues({
        defaultLaneFiles: listDefaultLaneOwnerFiles(root, unitEvidence),
        readOwner: (ownerPath) =>
          fs.readFileSync(path.join(root, ownerPath), "utf8"),
        scannedClaims,
        unitEvidence,
      }),
    );
  }
  const rulesKernelCoverage = buildKernelCoverage({ root });
  issues.push(
    ...rulesKernelCoverage.issues.map((issue) => `rules-kernel: ${issue}`),
  );
  issues.push(...validateSrdUnitInventory(srdUnitInventory, unitClaims));
  issues.push(...validateMcpScenarioEvidence(mcpScenarioEvidence, { root }));
  // The plays join claims with their profiles, so both have to be valid first.
  const tablePlays =
    issues.length === 0
      ? checkTablePlays({ root, unitClaims, profiles, write })
      : { rows: [], issues: [] };
  issues.push(...tablePlays.issues);
  if (issues.length > 0) {
    for (const issue of issues)
      console.error(`unit-profile-coverage: ${issue}`);
    process.exitCode = 1;
    return;
  }

  const matrix = buildMatrix(
    {
      collections,
      inventory,
      authoredSurfaceUnits,
      profiles,
      unitClaims,
      unitEvidence,
      tablePlays: tablePlays.rows,
      taskClaims,
      rulesKernelObligations,
      rulesKernelProfileObligations,
      rulesKernelQntOwnerRoles: rulesKernelCoverage.matrix.qntOwnerRoles,
    },
    {
      executableProfileKinds,
      deterministicAdmissionProjectionEvidenceTag,
      selectedIdentityReplayEvidenceTag,
    },
  );
  const level1FullSupport = buildLevel1FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level12FullSupport = buildLevel12FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level13FullSupport = buildLevel13FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level14FullSupport = buildLevel14FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level15FullSupport = buildLevel15FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level16FullSupport = buildLevel16FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level17FullSupport = buildLevel17FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level18FullSupport = buildLevel18FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level19FullSupport = buildLevel19FullSupport(matrix, srdUnitInventory, {
    root,
  });
  const level110FullSupport = buildLevel110FullSupport(
    matrix,
    srdUnitInventory,
    {
      root,
    },
  );
  const miningAudits = miningAuditFrontiersWithBands.map((frontier) => ({
    frontier,
    report: buildMiningAuditForFrontier(srdUnitInventory, frontier),
  }));
  const ultraGoldenGate = buildUltraGoldenGate({
    level1FullSupport,
    level12FullSupport,
    level13FullSupport,
    level14FullSupport,
    level15FullSupport,
    level16FullSupport,
    level17FullSupport,
    level18FullSupport,
    level19FullSupport,
    level110FullSupport,
    mcpScenarioEvidence,
    rulesKernelMatrix: rulesKernelCoverage.matrix,
    selectedIdentityReplayEvidenceTag,
    unitMatrix: matrix,
  });
  const level12QntMbtJoin = buildLevel12QntMbtJoin({
    level12FullSupport,
    rulesKernelMatrix: rulesKernelCoverage.matrix,
  });
  const spellProcedureMbtEvidenceGate = buildSpellProcedureMbtEvidenceGate({
    level1FullSupport,
    level12FullSupport,
    rulesKernelMatrix: rulesKernelCoverage.matrix,
  });
  const featureProcedureMbtEvidenceGate = buildFeatureProcedureMbtEvidenceGate({
    level1FullSupport,
    level12FullSupport,
    rulesKernelMatrix: rulesKernelCoverage.matrix,
  });
  const postBuildIssues = validateSupportedUnitFeatureRulesKernelJoins(
    matrix.rulesKernelProfileJoin.supportedUnitJoin,
  ).concat(
    validateUnitFeatureProfileScopedOwnerEvidence({
      featureProcedureMbtEvidenceGate,
      level12QntMbtJoin,
      profiles,
    }),
    validateLevelSevenRogueEvasionEvidence({
      level17FullSupport,
      unitClaims,
      unitEvidence,
    }),
    validateLevelEightSpellLevelFourCarryForward({
      level17FullSupport,
      level18FullSupport,
    }),
    validateLevelTenSpellLevelFiveCarryForward({
      level19FullSupport,
      level110FullSupport,
    }),
  );
  if (postBuildIssues.length > 0) {
    for (const issue of postBuildIssues)
      console.error(`unit-profile-coverage: ${issue}`);
    process.exitCode = 1;
    return;
  }
  writeOrCompare(output, paths.matrix, `${JSON.stringify(matrix, null, 2)}\n`);
  writeOrCompare(
    output,
    paths.report,
    renderReport(matrix, {
      executableProfileKinds,
      deterministicAdmissionProjectionEvidenceTag,
      selectedIdentityReplayEvidenceTag,
    }),
  );
  writeOrCompare(
    output,
    paths.srdUnitInventory,
    `${JSON.stringify(srdUnitInventory, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.srdUnitInventoryReport,
    renderSrdUnitInventory(srdUnitInventory),
  );
  writeOrCompare(
    output,
    paths.level1FullSupport,
    `${JSON.stringify(level1FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level1FullSupportReport,
    renderLevel1FullSupport(level1FullSupport),
  );
  writeOrCompare(
    output,
    paths.level12FullSupport,
    `${JSON.stringify(level12FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level12FullSupportReport,
    renderLevel12FullSupport(level12FullSupport),
  );
  writeOrCompare(
    output,
    paths.level12QntMbtJoin,
    `${JSON.stringify(level12QntMbtJoin, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level12QntMbtJoinReport,
    renderLevel12QntMbtJoin(level12QntMbtJoin),
  );
  writeOrCompare(
    output,
    paths.level12UltraGoldenSummaryReport,
    renderLevel12UltraGoldenSummary({
      level12FullSupport,
      level12QntMbtJoin,
      ultraGoldenGate,
    }),
  );
  writeOrCompare(
    output,
    paths.spellProcedureMbtEvidenceGate,
    `${JSON.stringify(spellProcedureMbtEvidenceGate, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.spellProcedureMbtEvidenceGateReport,
    renderSpellProcedureMbtEvidenceGate(spellProcedureMbtEvidenceGate),
  );
  writeOrCompare(
    output,
    paths.featureProcedureMbtEvidenceGate,
    `${JSON.stringify(featureProcedureMbtEvidenceGate, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.featureProcedureMbtEvidenceGateReport,
    renderFeatureProcedureMbtEvidenceGate(featureProcedureMbtEvidenceGate),
  );
  writeOrCompare(
    output,
    paths.level13FullSupport,
    `${JSON.stringify(level13FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level13FullSupportReport,
    renderLevel13FullSupport(level13FullSupport),
  );
  writeOrCompare(
    output,
    paths.level14FullSupport,
    `${JSON.stringify(level14FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level14FullSupportReport,
    renderLevel14FullSupport(level14FullSupport),
  );
  writeOrCompare(
    output,
    paths.level15FullSupport,
    `${JSON.stringify(level15FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level15FullSupportReport,
    renderLevel15FullSupport(level15FullSupport),
  );
  writeOrCompare(
    output,
    paths.level16FullSupport,
    `${JSON.stringify(level16FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level16FullSupportReport,
    renderLevel16FullSupport(level16FullSupport),
  );
  writeOrCompare(
    output,
    paths.level17FullSupport,
    `${JSON.stringify(level17FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level17FullSupportReport,
    renderLevel17FullSupport(level17FullSupport),
  );
  writeOrCompare(
    output,
    paths.level18FullSupport,
    `${JSON.stringify(level18FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level18FullSupportReport,
    renderLevel18FullSupport(level18FullSupport),
  );
  writeOrCompare(
    output,
    paths.level19FullSupport,
    `${JSON.stringify(level19FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level19FullSupportReport,
    renderLevel19FullSupport(level19FullSupport),
  );
  writeOrCompare(
    output,
    paths.level110FullSupport,
    `${JSON.stringify(level110FullSupport, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.level110FullSupportReport,
    renderLevel110FullSupport(level110FullSupport),
  );
  for (const { frontier, report } of miningAudits) {
    const artifactPaths = paths.miningAuditFrontiers.find(
      (candidate) => candidate.id === frontier.id,
    );
    if (artifactPaths === undefined) {
      throw new Error(
        `Missing mining audit artifact paths for ${frontier.id}.`,
      );
    }
    writeOrCompare(
      output,
      artifactPaths.jsonPath,
      `${JSON.stringify(report, null, 2)}\n`,
    );
    writeOrCompare(
      output,
      artifactPaths.reportPath,
      renderLevelOneSevenMiningAudit(report),
    );
  }
  writeOrCompare(
    output,
    paths.ultraGoldenGate,
    `${JSON.stringify(ultraGoldenGate, null, 2)}\n`,
  );
  writeOrCompare(
    output,
    paths.ultraGoldenGateReport,
    renderUltraGoldenGate(ultraGoldenGate),
  );
  const reportIssues = markdown.finish();
  if (reportIssues.length > 0) throw new Error(reportIssues.join("\n"));
  console.log(
    `Unit profile coverage OK: ${inventory.length} Units, ${profiles.length} profiles.`,
  );
}

if (selfTest) runSelfTest(root);
else main();
