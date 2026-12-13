const {
  buildProcedureMbtEvidenceGate,
  renderProcedureMbtEvidenceGate,
} = require("./procedure-mbt-evidence-gate.cjs");

const spellProcedureProfileKind = "spell-invocation";
const metricNames = {
  supportedUnits: "supportedSpellUnits",
  procedureProfiles: "spellProcedureProfiles",
};

function buildSpellProcedureMbtEvidenceGate({
  level1FullSupport,
  level12FullSupport,
  rulesKernelMatrix,
}) {
  return buildProcedureMbtEvidenceGate({
    criteria: {
      profileKind: spellProcedureProfileKind,
    },
    level1FullSupport,
    level12FullSupport,
    metricNames,
    missingProfileObligationDetail:
      "Supported spell procedure profile has no profile-obligations row.",
    rulesKernelMatrix,
    selectProfile: (profile) =>
      profile.profileKind === spellProcedureProfileKind,
  });
}

function renderSpellProcedureMbtEvidenceGate(gate) {
  return renderProcedureMbtEvidenceGate({
    gate,
    heading: "Spell Procedure QNT/MBT Evidence Gate",
    metricNames,
    statusLineLabel: "Spell procedure QNT/MBT evidence gate",
    summaryProfileColumn: "Spell procedure profiles",
    summaryUnitColumn: "Supported spell Units",
  });
}

module.exports = {
  buildSpellProcedureMbtEvidenceGate,
  renderSpellProcedureMbtEvidenceGate,
};
