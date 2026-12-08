import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { Result, Schema } from "effect";

const evaluationInventoryJson: unknown = JSON.parse(
  readFileSync(
    new URL(
      "../../../plugins/dnd-srd-oracle/evals/evaluation-inventory.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const submissionSourceJson: unknown = JSON.parse(
  readFileSync(
    new URL(
      "../../../plugins/dnd-srd-oracle/publication/submission-source.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

const SubmissionReviewCaseSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(["positive", "negative"]),
  prompt: Schema.String,
  fixture: Schema.String,
  rejectionRationale: Schema.optionalKey(Schema.String),
  expectedBehavior: Schema.String,
  expectedResultShape: Schema.String,
});
const EvaluationInventorySchema = Schema.Struct({
  submissionReview: Schema.Array(SubmissionReviewCaseSchema),
});
const SubmissionSourceSchema = Schema.Struct({
  submissionReviewCaseIds: Schema.Array(Schema.String),
});
export const evaluationInventory = decodeStaticJson(
  EvaluationInventorySchema,
  evaluationInventoryJson,
  "evaluation inventory",
);
const submissionSource = decodeStaticJson(
  SubmissionSourceSchema,
  submissionSourceJson,
  "submission source",
);
const matchesJsonObjectSchema = Schema.is(Schema.JsonObject);

export type SubmissionReviewCaseIdentity = {
  readonly id: string;
  readonly kind: "positive" | "negative";
};

export function sha256(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortJson(value));
}

export function selectedSubmissionReviewCaseIdentities(): readonly SubmissionReviewCaseIdentity[] {
  return selectedSubmissionReviewCases().map(({ id, kind }) => ({ id, kind }));
}

export function validateSubmissionReviewCaseSelection(input: {
  readonly inventory: unknown;
  readonly source: unknown;
}): readonly SubmissionReviewCaseIdentity[] {
  const inventory = decodeStaticJson(
    EvaluationInventorySchema,
    input.inventory,
    "evaluation inventory",
  );
  const source = decodeStaticJson(
    SubmissionSourceSchema,
    input.source,
    "submission source",
  );
  return selectSubmissionReviewCases(inventory, source).map(({ id, kind }) => ({
    id,
    kind,
  }));
}

export function selectedSubmissionReviewCases(): readonly (typeof SubmissionReviewCaseSchema.Type)[] {
  return selectSubmissionReviewCases(evaluationInventory, submissionSource);
}

function selectSubmissionReviewCases(
  inventory: typeof EvaluationInventorySchema.Type,
  source: typeof SubmissionSourceSchema.Type,
): readonly (typeof SubmissionReviewCaseSchema.Type)[] {
  const inventoryIds = inventory.submissionReview.map(({ id }) => id);
  if (new Set(inventoryIds).size !== inventoryIds.length) {
    throw new Error("Submission review inventory contains duplicate ids.");
  }
  const cases = new Map(
    inventory.submissionReview.map((entry) => [entry.id, entry]),
  );
  const selected = source.submissionReviewCaseIds.map((id) => cases.get(id));
  if (
    selected.some((entry) => entry === undefined) ||
    new Set(source.submissionReviewCaseIds).size !== selected.length
  ) {
    throw new Error("Submission review case selection is invalid.");
  }
  const present = selected.filter(
    (entry): entry is typeof SubmissionReviewCaseSchema.Type =>
      entry !== undefined,
  );
  const positiveCount = present.filter(
    ({ kind }) => kind === "positive",
  ).length;
  if (
    present.length !== 8 ||
    positiveCount !== 5 ||
    present.length - positiveCount !== 3
  ) {
    throw new Error(
      "Submission review selection must contain five positive and three negative cases.",
    );
  }
  return present;
}

export function normalizeResult(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeResult);
  if (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/u.test(value)
  ) {
    return "<timestamp>";
  }
  if (!matchesJsonObjectSchema(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => {
      if (key === "playSessionId") return [key, "<playSessionId>"];
      if (key === "draftId") return [key, "<draftId>"];
      if (key === "draftIds" && Array.isArray(entry)) {
        return [key, entry.map(() => "<draftId>")];
      }
      if (key === "text" && typeof entry === "string") {
        try {
          return [
            key,
            canonicalJson(normalizeResult(JSON.parse(entry) as unknown)),
          ];
        } catch {
          return [key, entry];
        }
      }
      return [key, normalizeResult(entry)];
    }),
  );
}

function sortJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJson);
  if (!matchesJsonObjectSchema(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => [key, sortJson(entry)]),
  );
}

function decodeStaticJson<A, I>(
  schema: Schema.Codec<A, I, never>,
  value: unknown,
  name: string,
): A {
  const decoded = Schema.decodeUnknownResult(schema, {
    onExcessProperty: "ignore",
  })(value);
  if (Result.isFailure(decoded)) {
    throw new Error(`Invalid ${name}: ${decoded.failure.message}`);
  }
  return decoded.success;
}
