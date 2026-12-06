import assert from "node:assert/strict";
import { test } from "node:test";
import { traitsReviewSummary } from "../semantic-review/traits-review-summary.mjs";

test("an empty compact report does not establish assessment coverage", () => {
  assert.deepEqual(traitsReviewSummary({ traits: [], files: [] }), {
    tag: "reviewFindings",
    assessmentCoverage: "notReported",
    files: [],
  });
});

test("a reported inconclusive finding retains its snapshot and uncertainty", () => {
  const findings = [
    {
      traitName: "source-contract",
      assessment: {
        classification: "inconclusive",
        probabilities: {
          compliant: 0.1,
          violation: 0.1,
          "not-applicable": 0,
          inconclusive: 0.8,
        },
      },
    },
  ];
  const files = [
    {
      path: "/synthetic/source.ts",
      revision: `sha256:${"a".repeat(64)}`,
      chunks: [{ startLine: 201, text: "synthetic source", findings }],
    },
  ];
  assert.deepEqual(traitsReviewSummary({ traits: [], files }), {
    tag: "reviewFindings",
    assessmentCoverage: "notReported",
    files: [
      {
        path: files[0].path,
        revision: files[0].revision,
        chunks: [{ startLine: 201, findings }],
      },
    ],
  });
});

test("malformed tool output is a typed report failure", () => {
  for (const input of [
    undefined,
    { files: [] },
    { traits: [], files: [{ path: "/synthetic/source.ts", chunks: [] }] },
  ]) {
    const result = traitsReviewSummary(input);
    assert.equal(result.tag, "invalidReviewReport");
    assert.equal(typeof result.message, "string");
  }
});
