// A clean engineering timing job starts with its first roster. Setup refusals are not rule defects.
const outcomes = new Set(["admitted", "roster-rejected", "opening-difference", "opening-law", "infrastructure-failure"]);

export function timingQualification({ job, value }) {
  const issues = [];
  if (!value) return { issues: ["missing-result"], admitted: false, probes: [] };
  if (value.broken) issues.push("broken-result");
  if (!["won", "last step"].includes(value.end)) issues.push("incomplete-history");
  if (!Array.isArray(value.found) || !Array.isArray(value.failures)) issues.push("invalid-history-accounting");
  else {
    if (value.found.length) issues.push("history-findings");
    if (job.fixture && (!value.steps || value.failures.length || value.refused)) issues.push("unclean-supported-fixture");
  }
  const probes = Array.isArray(value.openingAttempts) ? value.openingAttempts : [];
  const admissions = probes.filter((probe) => probe?.outcome === "admitted");
  const schema = Array.isArray(value.openingAttempts) && Object.hasOwn(value, "admission")
    && probes.every((probe, index) => probe?.index === index + 1 && outcomes.has(probe.outcome))
    && (value.admission === null ? admissions.length === 0
      : Number.isSafeInteger(value.admission) && value.admission > 0 && admissions.length === 1
        && admissions[0].index === value.admission && value.admission === probes.length);
  if (!schema) issues.push("invalid-opening-accounting");
  const admitted = schema && value.admission !== null;
  if (!admitted) issues.push("not-admitted");
  for (const outcome of new Set(probes.map((probe) => probe?.outcome).filter((outcome) => outcomes.has(outcome) && outcome !== "admitted")))
    issues.push(`opening:${outcome}`);
  return { issues, admitted, probes };
}

/** Keep every measured duration; qualification decides which jobs may be called clean. */
export function timingOutcomeAccounting(results) {
  const report = { failures: [], admittedJobs: 0, nonAdmittedJobs: 0, cleanTimingJobs: 0, openingProbes: 0, openingOutcomes: {} };
  for (const entry of results) {
    const { issues, admitted, probes } = timingQualification(entry);
    report[admitted ? "admittedJobs" : "nonAdmittedJobs"]++;
    report.openingProbes += probes.length;
    for (const probe of probes) {
      const outcome = outcomes.has(probe?.outcome) ? probe.outcome : "invalid";
      report.openingOutcomes[outcome] = (report.openingOutcomes[outcome] ?? 0) + 1;
    }
    if (issues.length) report.failures.push({ ...entry, timingIssues: issues });
    else report.cleanTimingJobs++;
  }
  return report;
}
