import type { Schema } from "effect";

import type { ExecutionStartRecordSchema } from "../evidence-manifests.ts";
import type { ReadySdkTranscriptHeader } from "./sdk-transcript.ts";

type ExecutionStartRecord = Schema.Schema.Type<
  typeof ExecutionStartRecordSchema
>;
type SupervisorEvidence = Pick<
  ReadySdkTranscriptHeader,
  | "consumerIsolation"
  | "replaySupervisorSha256"
  | "scenarioSha256"
  | "scenarioReviewSha256"
>;

export function executionStartAuthority(input: ExecutionStartRecord) {
  const record = Object.freeze({ ...input });
  return Object.freeze({
    record,
    recordJson: `${JSON.stringify(record, null, 2)}\n`,
    supervisorInitialization(evidence: SupervisorEvidence) {
      return Object.freeze([
        "supervisor.mjs",
        "init",
        record.scenarioId,
        record.gitSha,
        evidence.consumerIsolation,
        record.startedAt,
        evidence.replaySupervisorSha256,
        evidence.scenarioSha256,
        evidence.scenarioReviewSha256,
      ] as const);
    },
  });
}
