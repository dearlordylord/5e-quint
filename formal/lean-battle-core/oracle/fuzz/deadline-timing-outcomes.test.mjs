import assert from "node:assert/strict";
import { timingQualification, timingOutcomeAccounting } from "./deadline-timing-outcomes.mjs";

const clean = (fixture = false) => ({ job: { seed: 1, ...(fixture && { fixture: { inputs: ["end"] } }) }, metadata: { checkpointDir: "one" },
  value: { openingAttempts: [{ index: 1, outcome: "admitted" }], admission: 1, end: "last step", steps: 1, found: [], failures: [] } });
const retry = (outcome, admitted = true) => {
  const entry = clean();
  entry.value.openingAttempts = [{ index: 1, outcome, replayPath: "opening.json", diagnosticsPath: "opening.diagnostics.json" },
    ...(admitted ? [{ index: 2, outcome: "admitted" }] : [])];
  entry.value.admission = admitted ? 2 : null;
  return entry;
};
assert.deepEqual(timingQualification(clean()).issues, []);
assert.deepEqual(timingQualification(clean(true)).issues, []);
const won = clean(); won.value.end = "won";
assert.deepEqual(timingQualification(won).issues, []);

// These attempts intentionally do not appear in admitted found/failures arrays.
for (const outcome of ["infrastructure-failure", "opening-difference", "roster-rejected"]) {
  const entry = retry(outcome);
  const result = timingOutcomeAccounting([entry]);
  assert.equal(result.cleanTimingJobs, 0, `${outcome} retry cannot become a clean timing job`);
  assert.equal(result.admittedJobs, 1, "a dirty opening retry may still admit a real history");
  assert.equal(result.openingProbes, 2);
  assert.equal(result.openingOutcomes[outcome], 1);
  assert.deepEqual(result.failures[0].timingIssues, [`opening:${outcome}`]);
  assert.equal(result.failures[0].value, entry.value, "retain exact original evidence, not an invented history finding");
  assert.deepEqual(entry.value.found, []);
  assert.deepEqual(entry.value.failures, []);
}
const law = retry("opening-law", false);
law.value.end = "opening-law";
law.value.openingAttempts[0].finding = { sig: "hp-bounds: opening", independentLaw: true };
assert.deepEqual(timingQualification(law).issues, ["incomplete-history", "not-admitted", "opening:opening-law"]);
const refused = timingOutcomeAccounting([retry("roster-rejected", false)]);
assert.equal(refused.admittedJobs, 0);
assert.equal(refused.nonAdmittedJobs, 1);
assert.deepEqual(refused.failures[0].timingIssues, ["not-admitted", "opening:roster-rejected"]);
assert.equal(refused.openingOutcomes["opening-law"], undefined, "typed refusal is not a rule defect");
for (const mutate of [
  (v) => { delete v.openingAttempts; delete v.admission; },
  (v) => { v.openingAttempts[0].index = 2; },
  (v) => { v.admission = 2; },
  (v) => { v.admission = null; },
  (v) => { v.openingAttempts[0].outcome = "unknown"; },
  (v) => { v.openingAttempts.push({ index: 2, outcome: "admitted" }); v.admission = 2; },
]) {
  const entry = clean(); mutate(entry.value);
  assert.ok(timingQualification(entry).issues.includes("invalid-opening-accounting"));
}
const empty = clean(); empty.value.openingAttempts = []; empty.value.admission = null;
assert.deepEqual(timingQualification(empty).issues, ["not-admitted"]);
assert.deepEqual(timingQualification({ job: {}, value: null }).issues, ["missing-result"]);

// Preserve the old distinction: random command refusals are measured; supported fixture refusals are not clean.
const randomRefusal = clean(); randomRefusal.value.refused = 1;
assert.deepEqual(timingQualification(randomRefusal).issues, []);
const fixtureRefusal = clean(true); fixtureRefusal.value.refused = 1;
assert.deepEqual(timingQualification(fixtureRefusal).issues, ["unclean-supported-fixture"]);
const fixtureFailure = clean(true); fixtureFailure.value.failures.push({ kind: "unsupported" });
assert.deepEqual(timingQualification(fixtureFailure).issues, ["unclean-supported-fixture"]);
const finding = clean(); finding.value.found.push({ independentLaw: true, sig: "hp-bounds: command" });
assert.deepEqual(timingQualification(finding).issues, ["history-findings"]);

const results = [clean(), clean(true), retry("roster-rejected"), retry("infrastructure-failure", false)];
const before = JSON.stringify(results), accounting = timingOutcomeAccounting(results);
assert.equal(accounting.cleanTimingJobs, 2);
assert.equal(accounting.admittedJobs, 3);
assert.equal(accounting.nonAdmittedJobs, 1);
assert.equal(accounting.failures.length, 2);
assert.equal(accounting.openingProbes, 5);
assert.equal(JSON.stringify(results), before, "consumer must not rewrite results or measurement evidence");
console.log("PASS: clean timings preserved; dirty/unadmitted openings retained; typed setup refusals stay separate from law findings.");
