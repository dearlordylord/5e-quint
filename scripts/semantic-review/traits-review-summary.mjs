import { Result, Schema } from "effect";
import { CheckReport } from "traits/CheckReport";

export function traitsReviewSummary(input) {
  const report = Schema.decodeUnknownResult(CheckReport)(input);
  if (Result.isFailure(report)) {
    return {
      tag: "invalidReviewReport",
      message: report.failure.message,
    };
  }
  return {
    tag: "reviewFindings",
    assessmentCoverage: "notReported",
    files: report.success.files.map((file) => ({
      path: file.path,
      revision: file.revision,
      chunks: file.chunks.map((chunk) => ({
        startLine: chunk.startLine,
        findings: chunk.findings,
      })),
    })),
  };
}
