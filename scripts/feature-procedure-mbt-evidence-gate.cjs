const {
  buildProcedureMbtEvidenceGate,
  renderProcedureMbtEvidenceGate,
} = require("./procedure-mbt-evidence-gate.cjs");
const {
  isUnitFeatureProfileId,
  unitFeatureProfileIdPrefix,
} = require("./unit-profile-coverage-config.cjs");

const metricNames = {
  supportedUnits: "supportedFeatureUnits",
  procedureProfiles: "featureProcedureProfiles",
};

function buildFeatureProcedureMbtEvidenceGate({
  level1FullSupport,
  level12FullSupport,
  rulesKernelMatrix,
}) {
  return buildProcedureMbtEvidenceGate({
    criteria: {
      profileIdPrefix: unitFeatureProfileIdPrefix,
    },
    level1FullSupport,
    level12FullSupport,
    metricNames,
    missingProfileObligationDetail:
      "Supported feature procedure profile has no profile-obligations row.",
    ownerEvidence: "profile",
    rulesKernelMatrix,
    selectProfile: (profile) => isUnitFeatureProfileId(profile.profileId),
  });
}

function renderFeatureProcedureMbtEvidenceGate(gate) {
  return renderProcedureMbtEvidenceGate({
    gate,
    heading: "Feature Procedure QNT/MBT Evidence Gate",
    includeQntSpecPath: true,
    metricNames,
    statusLineLabel: "Feature procedure QNT/MBT evidence gate",
    summaryProfileColumn: "Feature procedure profiles",
    summaryUnitColumn: "Supported feature Units",
    witnessColumnLabel: "Obligation QNT/MBT witnesses",
  });
}

module.exports = {
  buildFeatureProcedureMbtEvidenceGate,
  renderFeatureProcedureMbtEvidenceGate,
};
