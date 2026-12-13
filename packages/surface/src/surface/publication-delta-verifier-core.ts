import { jsonSchemaPattern } from "@dnd/shared/json-schema";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

import Ajv2020 from "ajv/dist/2020.js";
import { Match, Result, Schema } from "effect";

import { PublishedSrdSurfaceSchema } from "./schema.ts";

const CERTIFICATE_FORMAT_VERSION = 5;
const PUBLICATION_BASELINE_COMMIT = "76d9abaf0ec9c8369d5f95f603c5cce88704d26e";
const SURFACE_AGGREGATE_PATH = "packages/surface/publication/srd-surface.json";
const SURFACE_SCHEMA_PATH =
  "packages/surface/publication/srd-surface.schema.json";
const SCHEMA_COMPARISON_COMMIT = "63f6f3d93388d6c8bffd45f22f45ee3998a820b0";
const SCHEMA_COMPARISON_CERTIFICATE_PATH =
  "packages/surface/publication/srd-surface-comparison-certificate.json";
const SCHEMA_COMPARISON_CERTIFICATE_SHA256 =
  "b5462a6d718a36d95002a2900184b250cf661b3736d2dc2a5ac708347a55f162";

const AGGREGATE_RECORD_FAMILIES = ["units", "statBlocks"] as const;
type AggregateRecordFamily = (typeof AGGREGATE_RECORD_FAMILIES)[number];

const REVIEWED_CHANGED_RECORD_DELTA_CLASSES = [
  "derived-raw-excerpt-source-locator",
  "authored-companion-lifecycle",
  "authored-cross-record-reference",
  "authored-execution-vocabulary",
  "authored-modal-ongoing-effect",
  "authored-persistent-rule-facts",
  "authored-stat-block-fidelity",
  "truthful-illumination-emission",
] as const;
const REVIEWED_MEMBERSHIP_DELTA_CLASSES = [
  "authored-catalog-membership",
] as const;

const SCHEMA_LABELS = ["baseline-schema", "candidate-schema"] as const;
type SchemaLabel = (typeof SCHEMA_LABELS)[number];

const AGGREGATE_LABELS = ["baseline-aggregate", "candidate-aggregate"] as const;
type AggregateLabel = (typeof AGGREGATE_LABELS)[number];

const SCHEMA_VALIDATION_OUTCOMES = ["accepted", "rejected"] as const;

const HashSchema = Schema.String.pipe(
  Schema.check(jsonSchemaPattern(/^[0-9a-f]{64}$/u)),
);
const NonNegativeIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
);
const ArtifactDigestSchema = Schema.Struct({
  byteLength: NonNegativeIntegerSchema,
  sha256: HashSchema,
});
const ReviewedAggregateRecordDeltaFields = {
  family: Schema.Literals(AGGREGATE_RECORD_FAMILIES),
  id: Schema.String,
};
const ReviewedAggregateRecordDeltaSchema = Schema.Union([
  Schema.Struct({
    ...ReviewedAggregateRecordDeltaFields,
    kind: Schema.Literal("changed"),
    semanticClass: Schema.Literals(REVIEWED_CHANGED_RECORD_DELTA_CLASSES),
    baselineCanonicalJsonSha256: HashSchema,
    candidateCanonicalJsonSha256: HashSchema,
  }),
  Schema.Struct({
    ...ReviewedAggregateRecordDeltaFields,
    kind: Schema.Literal("added"),
    semanticClass: Schema.Literals(REVIEWED_MEMBERSHIP_DELTA_CLASSES),
    candidateCanonicalJsonSha256: HashSchema,
  }),
  Schema.Struct({
    ...ReviewedAggregateRecordDeltaFields,
    kind: Schema.Literal("removed"),
    semanticClass: Schema.Literals(REVIEWED_MEMBERSHIP_DELTA_CLASSES),
    baselineCanonicalJsonSha256: HashSchema,
  }),
]);
const ReviewedAggregateOrderDeltaSchema = Schema.Struct({
  kind: Schema.Literal("object-key-order-changed"),
  family: Schema.Literals(AGGREGATE_RECORD_FAMILIES),
  id: Schema.String,
  path: Schema.String,
  baselineKeyOrder: Schema.Array(Schema.String),
  candidateKeyOrder: Schema.Array(Schema.String),
  canonicalValueSha256: HashSchema,
});
const AggregateMembershipEvidenceSchema = Schema.Struct({
  recordCounts: Schema.Struct({
    units: NonNegativeIntegerSchema,
    statBlocks: NonNegativeIntegerSchema,
    total: NonNegativeIntegerSchema,
  }),
  orderedIdSha256: Schema.Struct({
    units: HashSchema,
    statBlocks: HashSchema,
    all: HashSchema,
  }),
});
const AggregateCertificateSchema = Schema.Struct({
  baseline: ArtifactDigestSchema,
  candidate: ArtifactDigestSchema,
  evidence: Schema.Struct({
    baselineCanonicalJsonSha256: HashSchema,
    candidateCanonicalJsonSha256: HashSchema,
    membership: Schema.Struct({
      baseline: AggregateMembershipEvidenceSchema,
      candidate: AggregateMembershipEvidenceSchema,
    }),
    reviewedRecordDeltas: Schema.Array(ReviewedAggregateRecordDeltaSchema),
    reviewedOrderDeltas: Schema.Array(ReviewedAggregateOrderDeltaSchema),
  }),
});
const SchemaCrossValidationExpectationSchema = Schema.Struct({
  schema: Schema.Literals(SCHEMA_LABELS),
  aggregate: Schema.Literals(AGGREGATE_LABELS),
  outcome: Schema.Literals(SCHEMA_VALIDATION_OUTCOMES),
});
const SchemaNodeClassificationSchema = Schema.Struct({
  pointer: Schema.String.pipe(Schema.check(jsonSchemaPattern(/^\//u))),
  beforeNodeSha256: HashSchema,
  afterNodeSha256: HashSchema,
});
const SchemaCertificateSchema = Schema.Struct({
  baseline: ArtifactDigestSchema,
  candidate: ArtifactDigestSchema,
  evidence: Schema.Struct({
    baselineCanonicalJsonSha256: HashSchema,
    candidateCanonicalJsonSha256: HashSchema,
    definitions: Schema.Struct({
      baseline: NonNegativeIntegerSchema,
      candidate: NonNegativeIntegerSchema,
    }),
    references: Schema.Struct({
      baseline: NonNegativeIntegerSchema,
      candidate: NonNegativeIntegerSchema,
    }),
    localReferencesComplete: Schema.Struct({
      baseline: Schema.Boolean,
      candidate: Schema.Boolean,
    }),
    crossValidation: Schema.Array(SchemaCrossValidationExpectationSchema),
    graphDelta: Schema.Struct({
      comparisonCommit: Schema.Literal(SCHEMA_COMPARISON_COMMIT),
      comparisonCertificateSha256: Schema.Literal(
        SCHEMA_COMPARISON_CERTIFICATE_SHA256,
      ),
      comparisonSchema: ArtifactDigestSchema,
      classifiedChanges: Schema.Struct({
        gmSpeedChoiceMinimum: Schema.Array(SchemaNodeClassificationSchema),
        flyOnlyHover: Schema.Array(SchemaNodeClassificationSchema),
        unitIdItemId: Schema.Array(SchemaNodeClassificationSchema),
        unitIdLinkedSpellEnd: Schema.Array(SchemaNodeClassificationSchema),
        casterHealLinkRangeFeet: Schema.Array(SchemaNodeClassificationSchema),
        suppressMovementTraceEffect: Schema.Array(
          SchemaNodeClassificationSchema,
        ),
        whisperedMessageEffect: Schema.Array(SchemaNodeClassificationSchema),
        targetEffectEscapeAction: Schema.Array(SchemaNodeClassificationSchema),
        targetSelectionVisibility: Schema.Array(SchemaNodeClassificationSchema),
        authoredConditionalMechanics: Schema.Array(
          SchemaNodeClassificationSchema,
        ),
        creatureTypeProtectionVocabulary: Schema.Array(
          SchemaNodeClassificationSchema,
        ),
        ongoingMechanicsEnvelope: Schema.Array(SchemaNodeClassificationSchema),
        canonicalMasteryVariants: Schema.Array(SchemaNodeClassificationSchema),
        bonusActionHealingMovementRider: Schema.Array(
          SchemaNodeClassificationSchema,
        ),
        classFeatureIncrementMechanics: Schema.Array(
          SchemaNodeClassificationSchema,
        ),
        featRepeatability: Schema.Array(SchemaNodeClassificationSchema),
        spellDeathAftermath: Schema.Array(SchemaNodeClassificationSchema),
        redundantSubsets: Schema.Array(SchemaNodeClassificationSchema),
      }),
      comparisonNormalizedRootSha256: HashSchema,
      candidateNormalizedRootSha256: HashSchema,
    }),
  }),
});
const SurfacePublicationDeltaCertificateSchema = Schema.Struct({
  formatVersion: Schema.Literal(CERTIFICATE_FORMAT_VERSION),
  baselineCommit: Schema.Literal(PUBLICATION_BASELINE_COMMIT),
  artifacts: Schema.Struct({
    aggregate: AggregateCertificateSchema,
    schema: SchemaCertificateSchema,
  }),
});

type SurfacePublicationDeltaCertificate = Schema.Schema.Type<
  typeof SurfacePublicationDeltaCertificateSchema
>;

type JsonValue =
  | null
  | string
  | number
  | boolean
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

type JsonObject = { readonly [key: string]: JsonValue };

type PublicationDeltaVerificationIssueKind =
  | "certificate-unreadable"
  | "certificate-digest-mismatch"
  | "certificate-invalid-json"
  | "certificate-invalid"
  | "baseline-history-unavailable"
  | "baseline-unreadable"
  | "baseline-hash-mismatch"
  | "candidate-unreadable"
  | "candidate-hash-mismatch"
  | "aggregate-invalid"
  | "aggregate-record-mismatch"
  | "aggregate-evidence-mismatch"
  | "aggregate-delta-certificate-mismatch"
  | "aggregate-delta-evidence-mismatch"
  | "aggregate-delta-classification-mismatch"
  | "aggregate-delta-stale"
  | "aggregate-delta-unclassified"
  | "aggregate-order-delta-certificate-mismatch"
  | "aggregate-order-delta-evidence-mismatch"
  | "aggregate-order-delta-stale"
  | "aggregate-order-delta-unclassified"
  | "schema-invalid"
  | "schema-evidence-mismatch"
  | "schema-reference-mismatch"
  | "schema-cross-validation-mismatch"
  | "schema-delta-authority-mismatch"
  | "schema-delta-evidence-mismatch"
  | "schema-delta-unclassified"
  | "schema-delta-graph-invalid"
  | "schema-compile-failed"
  | "schema-validation-failed";

type PublicationDeltaVerificationIssue = {
  readonly kind: PublicationDeltaVerificationIssueKind;
  readonly message: string;
};

export type SurfacePublicationDeltaVerificationResult =
  | {
      readonly tag: "verified";
      readonly baselineCommit: string;
    }
  | {
      readonly tag: "invalid";
      readonly issues: readonly PublicationDeltaVerificationIssue[];
    };

/**
 * The contract the candidate aggregate must satisfy. Every candidate must
 * validate under its own published JSON Schema. A candidate from the working
 * tree must also decode under the current Surface contract; a pinned
 * historical snapshot predates that contract, so only its own schema applies.
 */
const SURFACE_PUBLICATION_CANDIDATE_AGGREGATE_CONTRACTS = [
  "currentSurfaceContract",
  "ownPublishedSchema",
] as const;
const [CURRENT_SURFACE_CONTRACT, OWN_PUBLISHED_SCHEMA] =
  SURFACE_PUBLICATION_CANDIDATE_AGGREGATE_CONTRACTS;

export type SurfacePublicationCandidateAggregateContract =
  (typeof SURFACE_PUBLICATION_CANDIDATE_AGGREGATE_CONTRACTS)[number];

export type SurfacePublicationDeltaCoreOptions = {
  readonly repoRoot: string;
  readonly publicationDir?: string;
  readonly certificateAuthority: {
    readonly path: string;
    readonly sha256: string;
  };
  readonly candidateAggregateContract: SurfacePublicationCandidateAggregateContract;
};

type ArtifactBytes =
  | { readonly tag: "ok"; readonly bytes: Buffer }
  | {
      readonly tag: "invalid";
      readonly kind:
        | "baseline-history-unavailable"
        | "baseline-unreadable"
        | "candidate-unreadable";
      readonly message: string;
    };

type ParsedArtifact =
  | { readonly tag: "ok"; readonly value: JsonValue }
  | { readonly tag: "invalid"; readonly message: string };

type SchemaReferenceEvidence = {
  readonly definitions: number;
  readonly references: number;
  readonly localReferencesComplete: boolean;
};

type SchemaEvidence = SchemaReferenceEvidence & {
  readonly canonicalJsonSha256: string;
};

type AggregateEvidence = {
  readonly canonicalJsonSha256: string;
  readonly recordCounts: {
    readonly units: number;
    readonly statBlocks: number;
    readonly total: number;
  };
  readonly orderedIdSha256: {
    readonly units: string;
    readonly statBlocks: string;
    readonly all: string;
  };
};

type AggregateRecord = {
  readonly family: AggregateRecordFamily;
  readonly id: string;
  readonly value: JsonObject;
  readonly canonicalJsonSha256: string;
};

type ObservedRecordDelta =
  | {
      readonly kind: "changed";
      readonly family: AggregateRecordFamily;
      readonly id: string;
      readonly baselineCanonicalJsonSha256: string;
      readonly candidateCanonicalJsonSha256: string;
    }
  | {
      readonly kind: "added";
      readonly family: AggregateRecordFamily;
      readonly id: string;
      readonly candidateCanonicalJsonSha256: string;
    }
  | {
      readonly kind: "removed";
      readonly family: AggregateRecordFamily;
      readonly id: string;
      readonly baselineCanonicalJsonSha256: string;
    };

type ObservedOrderDelta = {
  readonly family: AggregateRecordFamily;
  readonly id: string;
  readonly path: string;
  readonly baselineKeyOrder: readonly string[];
  readonly candidateKeyOrder: readonly string[];
  readonly canonicalValueSha256: string;
};

type AggregateRecordProjection = {
  readonly records: ReadonlyMap<string, AggregateRecord>;
  readonly recordCounts: AggregateEvidence["recordCounts"];
  readonly orderedIdSha256: AggregateEvidence["orderedIdSha256"];
};

type AggregateRecordProjectionResult =
  | { readonly tag: "ok"; readonly value: AggregateRecordProjection }
  | { readonly tag: "invalid"; readonly message: string };

type AggregateFamilyProjectionResult =
  | { readonly tag: "ok"; readonly ids: readonly string[] }
  | { readonly tag: "invalid"; readonly message: string };

type SchemaDocument = JsonObject & {
  readonly $defs: JsonObject;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (typeof value !== "object") return false;
  if (Object.getPrototypeOf(value) !== Object.prototype) return false;
  return Object.values(value).every(isJsonValue);
}

function isJsonObject(value: JsonValue): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function readBytes(
  filePath: string,
  unreadableKind: "baseline-unreadable" | "candidate-unreadable",
): ArtifactBytes {
  try {
    return { tag: "ok", bytes: readFileSync(filePath) };
  } catch (error) {
    return {
      tag: "invalid",
      kind: unreadableKind,
      message: errorMessage(error),
    };
  }
}

function parseJsonBytes(bytes: Buffer): ParsedArtifact {
  try {
    const parsed: unknown = JSON.parse(bytes.toString("utf8"));
    return isJsonValue(parsed)
      ? { tag: "ok", value: parsed }
      : { tag: "invalid", message: "JSON value is not a finite JSON value" };
  } catch (error) {
    return { tag: "invalid", message: errorMessage(error) };
  }
}

function readCertificate(
  certificatePath: string,
  reviewedCertificateSha256: string,
):
  | { readonly tag: "ok"; readonly value: SurfacePublicationDeltaCertificate }
  | {
      readonly tag: "invalid";
      readonly kind:
        | "certificate-unreadable"
        | "certificate-digest-mismatch"
        | "certificate-invalid-json"
        | "certificate-invalid";
      readonly message: string;
    } {
  let bytes: Buffer;
  try {
    bytes = readFileSync(certificatePath);
  } catch (error) {
    return {
      tag: "invalid",
      kind: "certificate-unreadable",
      message: errorMessage(error),
    };
  }
  const parsed = parseJsonBytes(bytes);
  if (parsed.tag === "invalid") {
    return {
      tag: "invalid",
      kind: "certificate-invalid-json",
      message: parsed.message,
    };
  }
  const decoded = Schema.decodeUnknownResult(
    SurfacePublicationDeltaCertificateSchema,
    { onExcessProperty: "error" },
  )(parsed.value);
  if (Result.isFailure(decoded)) {
    return {
      tag: "invalid",
      kind: "certificate-invalid",
      message: String(decoded.failure),
    };
  }
  const observedSha256 = sha256(bytes);
  return observedSha256 === reviewedCertificateSha256
    ? { tag: "ok", value: decoded.success }
    : {
        tag: "invalid",
        kind: "certificate-digest-mismatch",
        message: `certificate bytes have SHA-256 ${observedSha256}; expected the reviewed certificate digest ${reviewedCertificateSha256}.`,
      };
}

function remainingCodePointCount(value: string, start: number): number {
  let count = 0;
  for (let index = start; index < value.length; count += 1) {
    const codePoint = value.codePointAt(index)!;
    index += codePoint > 0xffff ? 2 : 1;
  }
  return count;
}

export function compareCodePointStrings(left: string, right: string): number {
  if (left === right) return 0;

  let leftIndex = 0;
  let rightIndex = 0;
  while (leftIndex < left.length && rightIndex < right.length) {
    const leftCodePoint = left.codePointAt(leftIndex)!;
    const rightCodePoint = right.codePointAt(rightIndex)!;
    if (leftCodePoint !== rightCodePoint) {
      return leftCodePoint < rightCodePoint ? -1 : 1;
    }
    leftIndex += leftCodePoint > 0xffff ? 2 : 1;
    rightIndex += rightCodePoint > 0xffff ? 2 : 1;
  }

  return (
    remainingCodePointCount(left, leftIndex) -
    remainingCodePointCount(right, rightIndex)
  );
}

function canonicalizeJson(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(canonicalizeJson);
  if (!isJsonObject(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort(compareCodePointStrings)
      .map((key) => [key, canonicalizeJson(value[key]!)]),
  );
}

function canonicalJson(value: JsonValue): string {
  return JSON.stringify(canonicalizeJson(value));
}

function readBaselineArtifact(
  repoRoot: string,
  baselineCommit: string,
  path: string,
): ArtifactBytes {
  try {
    execFileSync("git", ["cat-file", "-e", `${baselineCommit}^{commit}`], {
      cwd: repoRoot,
      stdio: ["ignore", "ignore", "ignore"],
    });
  } catch (error) {
    return {
      tag: "invalid",
      kind: "baseline-history-unavailable",
      message: `baseline commit ${baselineCommit} is unavailable in the checkout history: ${errorMessage(error)}`,
    };
  }
  try {
    return {
      tag: "ok",
      bytes: execFileSync("git", ["show", `${baselineCommit}:${path}`], {
        cwd: repoRoot,
        encoding: "buffer",
        maxBuffer: 16 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      }),
    };
  } catch (error) {
    return {
      tag: "invalid",
      kind: "baseline-unreadable",
      message: `git show ${baselineCommit}:${path} failed: ${errorMessage(error)}`,
    };
  }
}

function parseArtifact(bytes: ArtifactBytes): ParsedArtifact {
  return bytes.tag === "ok"
    ? parseJsonBytes(bytes.bytes)
    : { tag: "invalid", message: bytes.message };
}

function schemaDocument(
  value: JsonValue,
):
  | { readonly tag: "ok"; readonly value: SchemaDocument }
  | { readonly tag: "invalid"; readonly message: string } {
  if (!isJsonObject(value)) {
    return { tag: "invalid", message: "schema root must be an object" };
  }
  const definitions = value.$defs;
  if (!isJsonObject(definitions)) {
    return {
      tag: "invalid",
      message: "schema root must contain an object $defs",
    };
  }
  return {
    tag: "ok",
    value: { ...value, $defs: definitions },
  };
}

function schemaReferences(schema: SchemaDocument): SchemaReferenceEvidence {
  const definitionNames = new Set(Object.keys(schema.$defs));
  let references = 0;
  let localReferencesComplete = true;
  const visit = (value: JsonValue): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!isJsonObject(value)) return;
    for (const [key, child] of Object.entries(value)) {
      if (key === "$ref") {
        references += 1;
        if (
          typeof child !== "string" ||
          !child.startsWith("#/$defs/") ||
          !definitionNames.has(child.slice("#/$defs/".length))
        ) {
          localReferencesComplete = false;
        }
      }
      visit(child);
    }
  };
  visit(schema);
  return {
    definitions: definitionNames.size,
    references,
    localReferencesComplete,
  };
}

function schemaEvidence(schema: SchemaDocument): SchemaEvidence {
  return {
    ...schemaReferences(schema),
    canonicalJsonSha256: sha256(Buffer.from(canonicalJson(schema), "utf8")),
  };
}

type SchemaGraphDeltaEvidence =
  SurfacePublicationDeltaCertificate["artifacts"]["schema"]["evidence"]["graphDelta"];

function objectAt(value: JsonObject, key: string): JsonObject | undefined {
  return isJsonObject(value[key]) ? value[key] : undefined;
}

function stringAt(value: JsonObject, key: string): string | undefined {
  return typeof value[key] === "string" ? value[key] : undefined;
}

function jsonObjectWithoutKeys(
  value: JsonObject,
  keys: readonly string[],
): JsonObject {
  const omitted = new Set(keys);
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !omitted.has(key)),
  );
}

function validateSchemaComparisonAuthority(
  issues: PublicationDeltaVerificationIssue[],
  repoRoot: string,
  expected: SurfacePublicationDeltaCertificate,
  comparisonSchemaBytes: ArtifactBytes,
): void {
  const certificate = readSchemaComparisonCertificateAuthority(
    issues,
    repoRoot,
  );
  if (certificate === undefined) return;
  const artifacts = objectAt(certificate, "artifacts");
  const schema =
    artifacts === undefined ? undefined : objectAt(artifacts, "schema");
  const intermediateBaseline =
    schema === undefined ? undefined : objectAt(schema, "baseline");
  const intermediateCandidate =
    schema === undefined ? undefined : objectAt(schema, "candidate");
  const comparison = expected.artifacts.schema.evidence.graphDelta;
  const comparisonDigest = artifactDigest(comparisonSchemaBytes);
  if (
    !schemaComparisonAuthorityMatches({
      certificate,
      expected,
      intermediateBaseline,
      intermediateCandidate,
      comparison,
      comparisonDigest,
    })
  ) {
    issues.push({
      kind: "schema-delta-authority-mismatch",
      message:
        "The comparison certificate does not bind the publication baseline and comparison schema used by this certificate.",
    });
  }
}

function readSchemaComparisonCertificateAuthority(
  issues: PublicationDeltaVerificationIssue[],
  repoRoot: string,
): JsonObject | undefined {
  let certificateBytes: Buffer;
  try {
    certificateBytes = readFileSync(
      join(repoRoot, SCHEMA_COMPARISON_CERTIFICATE_PATH),
    );
  } catch (error) {
    issues.push({
      kind: "schema-delta-authority-mismatch",
      message: `The reviewed comparison Surface certificate is unavailable: ${errorMessage(error)}`,
    });
    return;
  }
  if (sha256(certificateBytes) !== SCHEMA_COMPARISON_CERTIFICATE_SHA256) {
    issues.push({
      kind: "schema-delta-authority-mismatch",
      message:
        "The comparison Surface certificate bytes do not match the reviewed immutable authority.",
    });
    return;
  }
  const parsed = parseJsonBytes(certificateBytes);
  if (parsed.tag === "invalid" || !isJsonObject(parsed.value)) {
    issues.push({
      kind: "schema-delta-authority-mismatch",
      message: "The reviewed comparison Surface certificate is not valid JSON.",
    });
  } else {
    return parsed.value;
  }
}

function artifactDigest(bytes: ArtifactBytes):
  | {
      readonly byteLength: number;
      readonly sha256: string;
    }
  | undefined {
  return bytes.tag === "ok"
    ? { byteLength: bytes.bytes.length, sha256: sha256(bytes.bytes) }
    : undefined;
}

function schemaComparisonAuthorityMatches(input: {
  readonly certificate: JsonObject;
  readonly expected: SurfacePublicationDeltaCertificate;
  readonly intermediateBaseline: JsonObject | undefined;
  readonly intermediateCandidate: JsonObject | undefined;
  readonly comparison: SchemaGraphDeltaEvidence;
  readonly comparisonDigest:
    | { readonly byteLength: number; readonly sha256: string }
    | undefined;
}): boolean {
  return (
    input.certificate.baselineCommit === input.expected.baselineCommit &&
    artifactAuthorityMatches(
      input.intermediateBaseline,
      input.expected.artifacts.schema.baseline,
    ) &&
    artifactAuthorityMatches(
      input.intermediateCandidate,
      input.comparison.comparisonSchema,
    ) &&
    artifactAuthorityMatches(
      input.comparisonDigest,
      input.comparison.comparisonSchema,
    )
  );
}

function artifactAuthorityMatches(
  observed:
    | JsonObject
    | { readonly byteLength: number; readonly sha256: string }
    | undefined,
  expected: { readonly byteLength: number; readonly sha256: string },
): boolean {
  return (
    stringAt(observed ?? {}, "sha256") === expected.sha256 &&
    observed?.byteLength === expected.byteLength
  );
}

type SchemaNodeClassification = {
  readonly pointer: string;
  readonly beforeNodeSha256: string;
  readonly afterNodeSha256: string;
};

type CandidateSchemaClassifications = {
  readonly gmSpeedChoiceMinimum: readonly SchemaNodeClassification[];
  readonly flyOnlyHover: readonly SchemaNodeClassification[];
  readonly unitIdItemId: readonly SchemaNodeClassification[];
  readonly unitIdLinkedSpellEnd: readonly SchemaNodeClassification[];
  readonly casterHealLinkRangeFeet: readonly SchemaNodeClassification[];
  readonly suppressMovementTraceEffect: readonly SchemaNodeClassification[];
  readonly whisperedMessageEffect: readonly SchemaNodeClassification[];
  readonly targetEffectEscapeAction: readonly SchemaNodeClassification[];
  readonly targetSelectionVisibility: readonly SchemaNodeClassification[];
  readonly authoredConditionalMechanics: readonly SchemaNodeClassification[];
  readonly creatureTypeProtectionVocabulary: readonly SchemaNodeClassification[];
  readonly ongoingMechanicsEnvelope: readonly SchemaNodeClassification[];
  readonly canonicalMasteryVariants: readonly SchemaNodeClassification[];
  readonly bonusActionHealingMovementRider: readonly SchemaNodeClassification[];
  readonly classFeatureIncrementMechanics: readonly SchemaNodeClassification[];
  readonly featRepeatability: readonly SchemaNodeClassification[];
  readonly spellDeathAftermath: readonly SchemaNodeClassification[];
};

type ClassifiedSchemaTransform = {
  readonly value: SchemaDocument;
  readonly observed: CandidateSchemaClassifications;
  readonly unauthorized: readonly SchemaNodeClassification[];
};

type CandidateSchemaClassificationResult =
  | ({ readonly tag: "classified" } & ClassifiedSchemaTransform)
  | { readonly tag: "invalid"; readonly message: string };

type CandidateSchemaAuthorize = (
  kind: keyof CandidateSchemaClassifications,
  pointer: string,
  before: JsonValue,
  after: JsonValue,
) => boolean;

type CandidateSchemaClassifierContext = {
  readonly schema: SchemaDocument;
  readonly reachable: ReadonlySet<JsonValue>;
  readonly authorize: CandidateSchemaAuthorize;
};

type SchemaObjectClassifier = (
  value: JsonObject,
  pointer: string,
  transformed: JsonObject,
) => JsonObject;

function transformSchemaDocument(
  schema: SchemaDocument,
  classify: SchemaObjectClassifier,
): SchemaDocument {
  const transformValue = (value: JsonValue, pointer: string): JsonValue => {
    if (Array.isArray(value)) {
      return value.map((child, index) =>
        transformValue(child, jsonPointerChild(pointer, index)),
      );
    }
    return isJsonObject(value) ? transformObject(value, pointer) : value;
  };
  const transformObject = (value: JsonObject, pointer: string): JsonObject => {
    const transformed = Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        transformValue(child, jsonPointerChild(pointer, key)),
      ]),
    );
    return classify(value, pointer, transformed);
  };
  const definitionsPointer = jsonPointerChild("", "$defs");
  const transformedDefinitions = transformObject(
    schema.$defs,
    definitionsPointer,
  );
  const transformedRoot = Object.fromEntries(
    Object.entries(schema).map(([key, child]) => [
      key,
      key === "$defs"
        ? transformedDefinitions
        : transformValue(child, jsonPointerChild("", key)),
    ]),
  );
  return {
    ...classify(schema, "", transformedRoot),
    $defs: transformedDefinitions,
  };
}

function canonicalNodeSha256(value: JsonValue): string {
  return sha256(Buffer.from(canonicalJson(value), "utf8"));
}

function reachableSchemaNodes(schema: SchemaDocument): ReadonlySet<JsonValue> {
  const reachable = new Set<JsonValue>();
  const visit = (value: JsonValue): void => {
    if (reachable.has(value)) return;
    reachable.add(value);
    directlyReachableSchemaChildren(schema, value).forEach(visit);
  };
  visit(schema);
  return reachable;
}

export function locateComparisonOngoingMechanicsOwner(
  schema: SchemaDocument,
):
  | { readonly tag: "found"; readonly owner: JsonObject }
  | { readonly tag: "invalid"; readonly message: string } {
  const reachable = reachableSchemaNodes(schema);
  const matches = Object.entries(schema.$defs).filter(
    (entry): entry is [string, JsonObject] =>
      isComparisonOngoingMechanicsOwner(reachable, entry[1]),
  );
  if (matches.length !== 1) {
    const pointers = matches.map(([definitionName]) =>
      jsonPointerChild("/$defs", definitionName),
    );
    return {
      tag: "invalid",
      message: `Expected exactly one reachable comparison-schema ongoing-effect owner with operations and authoredConditionalEffects arrays; found ${matches.length}${pointers.length === 0 ? "" : ` at ${pointers.join(", ")}`}.`,
    };
  }
  return { tag: "found", owner: matches[0][1] };
}

function isComparisonOngoingMechanicsOwner(
  reachable: ReadonlySet<JsonValue>,
  value: JsonValue,
): value is JsonObject {
  if (!reachable.has(value) || !isJsonObject(value)) return false;
  const properties = objectAt(value, "properties");
  if (properties === undefined) return false;
  const family = objectAt(properties, "family");
  const operations = objectAt(properties, "operations");
  const authoredConditionalEffects = objectAt(
    properties,
    "authoredConditionalEffects",
  );
  return [
    singleStringEnumValue(family) === "ongoing_effect",
    isNonEmptyTupleArraySchema(operations),
    isNonEmptyTupleArraySchema(authoredConditionalEffects),
  ].every(Boolean);
}

function isNonEmptyTupleArraySchema(value: JsonObject | undefined): boolean {
  return (
    value?.type === "array" &&
    Array.isArray(value.prefixItems) &&
    value.prefixItems.length > 0 &&
    isJsonObject(value.items)
  );
}

const TARGET_EFFECT_ESCAPE_ACTION_FIELDS = [
  "actor",
  "cost",
  "kind",
  "method",
  "outcome",
] as const;

function targetEffectEscapeActionBranchMatches(
  schema: SchemaDocument,
  member: JsonValue,
  expected: {
    readonly actor: string;
    readonly method: string;
    readonly outcome: string;
  },
): boolean {
  const resolved = resolvePureLocalReference(schema, member);
  if (!isJsonObject(resolved)) return false;
  if (
    ![
      resolved.type === "object",
      resolved.additionalProperties === false,
    ].every(Boolean)
  ) {
    return false;
  }
  const properties = objectAt(resolved, "properties");
  if (properties === undefined) return false;
  if (
    !sameSortedStrings(
      Object.keys(properties),
      TARGET_EFFECT_ESCAPE_ACTION_FIELDS,
    )
  ) {
    return false;
  }
  if (
    !sameSortedStrings(resolved.required, TARGET_EFFECT_ESCAPE_ACTION_FIELDS)
  ) {
    return false;
  }
  return [
    singleStringEnumValue(objectAt(properties, "kind")) ===
      "target_effect_escape_action",
    singleStringEnumValue(objectAt(properties, "actor")) === expected.actor,
    singleStringEnumValue(objectAt(properties, "cost")) === "action",
    singleStringEnumValue(objectAt(properties, "method")) === expected.method,
    singleStringEnumValue(objectAt(properties, "outcome")) === expected.outcome,
  ].every(Boolean);
}

function sameSortedStrings(
  actual: JsonValue | undefined,
  expected: readonly string[],
): boolean {
  return (
    Array.isArray(actual) &&
    JSON.stringify([...actual].sort(compareCodePointStrings)) ===
      JSON.stringify([...expected].sort(compareCodePointStrings))
  );
}

function objectFieldRemovalProposal(
  transformed: JsonObject,
  properties: JsonObject,
  fieldName: string,
  replacementFieldName: string | undefined,
): JsonObject {
  const replacementProperties = jsonObjectWithoutKeys(properties, [fieldName]);
  const proposedProperties =
    replacementFieldName === undefined
      ? replacementProperties
      : {
          ...replacementProperties,
          [replacementFieldName]: properties[fieldName],
        };
  const required = Array.isArray(transformed.required)
    ? transformed.required.map((requiredField) =>
        requiredField === fieldName && replacementFieldName !== undefined
          ? replacementFieldName
          : requiredField,
      )
    : undefined;
  return {
    ...transformed,
    properties: proposedProperties,
    ...(required === undefined ? {} : { required }),
  };
}

function directlyReachableSchemaChildren(
  schema: SchemaDocument,
  value: JsonValue,
): readonly JsonValue[] {
  if (Array.isArray(value)) return value;
  if (!isJsonObject(value)) return [];
  const localReference =
    typeof value.$ref === "string" && value.$ref.startsWith("#/$defs/")
      ? schema.$defs[value.$ref.slice("#/$defs/".length)]
      : undefined;
  const structuralChildren = Object.entries(value)
    .filter(([key]) => key !== "$defs")
    .map(([, child]) => child);
  return localReference === undefined
    ? structuralChildren
    : [localReference, ...structuralChildren];
}

function schemaClassificationMatches(
  expected: readonly SchemaNodeClassification[],
  observed: SchemaNodeClassification,
): boolean {
  return expected.some(
    (classification) =>
      classification.pointer === observed.pointer &&
      classification.beforeNodeSha256 === observed.beforeNodeSha256 &&
      classification.afterNodeSha256 === observed.afterNodeSha256,
  );
}

function resolvePureLocalReference(
  schema: SchemaDocument,
  value: JsonValue,
): JsonValue {
  let current = value;
  const visited = new Set<string>();
  while (true) {
    const step = pureLocalReferenceStep(schema, current);
    if (step.tag === "terminal") return current;
    if (step.definitionName !== undefined) {
      if (visited.has(step.definitionName)) return current;
      visited.add(step.definitionName);
    }
    current = step.value;
  }
}

type PureLocalReferenceStep =
  | { readonly tag: "terminal" }
  | {
      readonly tag: "target";
      readonly value: JsonValue;
      readonly definitionName: string | undefined;
    };

function pureLocalReferenceStep(
  schema: SchemaDocument,
  value: JsonValue,
): PureLocalReferenceStep {
  if (!isJsonObject(value) || Object.keys(value).length !== 1) {
    return { tag: "terminal" };
  }
  if (Array.isArray(value.anyOf) && value.anyOf.length === 1) {
    return {
      tag: "target",
      value: value.anyOf[0]!,
      definitionName: undefined,
    };
  }
  if (typeof value.$ref !== "string" || !value.$ref.startsWith("#/$defs/")) {
    return { tag: "terminal" };
  }
  const definitionName = value.$ref.slice("#/$defs/".length);
  const target = schema.$defs[definitionName];
  return target === undefined
    ? { tag: "terminal" }
    : { tag: "target", value: target, definitionName };
}

function isSyntacticSchemaSubset(
  schema: SchemaDocument,
  leftRaw: JsonValue,
  rightRaw: JsonValue,
  memo = new Map<string, boolean | "active">(),
): boolean {
  const left = resolvePureLocalReference(schema, leftRaw);
  const right = resolvePureLocalReference(schema, rightRaw);
  if (canonicalJson(left) === canonicalJson(right)) return true;
  const pair = `${sha256(Buffer.from(canonicalJson(left), "utf8"))}:${sha256(Buffer.from(canonicalJson(right), "utf8"))}`;
  const cached = memo.get(pair);
  if (cached !== undefined) return cached === "active" ? true : cached;
  memo.set(pair, "active");
  const result = syntacticSchemaSubsetResult(schema, left, right, memo);
  memo.set(pair, result);
  return result;
}

function syntacticSchemaSubsetResult(
  schema: SchemaDocument,
  left: JsonValue,
  right: JsonValue,
  memo: Map<string, boolean | "active">,
): boolean {
  const unionSubset = syntacticSchemaUnionSubsetResult(
    schema,
    left,
    right,
    memo,
  );
  if (unionSubset !== undefined) return unionSubset;
  return (
    ((Array.isArray(left) && Array.isArray(right)) ||
      (isJsonObject(left) && isJsonObject(right))) &&
    syntacticSchemaCollectionSubset(
      schema,
      left as JsonObject | readonly JsonValue[],
      right as JsonObject | readonly JsonValue[],
      memo,
    )
  );
}

function syntacticSchemaUnionSubsetResult(
  schema: SchemaDocument,
  left: JsonValue,
  right: JsonValue,
  memo: Map<string, boolean | "active">,
): boolean | undefined {
  if (isJsonObject(right) && Array.isArray(right.anyOf)) {
    return right.anyOf.some((member) =>
      isSyntacticSchemaSubset(schema, left, member, memo),
    );
  }
  if (isJsonObject(left) && Array.isArray(left.anyOf)) {
    return left.anyOf.every((member) =>
      isSyntacticSchemaSubset(schema, member, right, memo),
    );
  }
  return undefined;
}

function syntacticSchemaCollectionSubset(
  schema: SchemaDocument,
  left: JsonObject | readonly JsonValue[],
  right: JsonObject | readonly JsonValue[],
  memo: Map<string, boolean | "active">,
): boolean {
  const leftKeys = Object.keys(left)
    .filter((key) => key !== "$defs")
    .sort(compareCodePointStrings);
  const rightKeys = Object.keys(right)
    .filter((key) => key !== "$defs")
    .sort(compareCodePointStrings);
  return (
    JSON.stringify(leftKeys) === JSON.stringify(rightKeys) &&
    leftKeys.every((key) =>
      isSyntacticSchemaSubset(
        schema,
        Reflect.get(left, key) as JsonValue,
        Reflect.get(right, key) as JsonValue,
        memo,
      ),
    )
  );
}

function resolvedSchemaProperty(
  schema: SchemaDocument,
  properties: JsonObject | undefined,
  key: string,
): JsonObject | undefined {
  const raw = properties?.[key];
  if (raw === undefined) return undefined;
  const value = resolvePureLocalReference(schema, raw);
  return isJsonObject(value) ? value : undefined;
}

function singleStringEnumValue(
  value: JsonObject | undefined,
): string | undefined {
  return value?.type === "string" &&
    Array.isArray(value.enum) &&
    value.enum.length === 1 &&
    typeof value.enum[0] === "string"
    ? value.enum[0]
    : undefined;
}

function firstStringEnumValue(
  value: JsonObject | undefined,
): string | undefined {
  return value?.type === "string" &&
    Array.isArray(value.enum) &&
    typeof value.enum[0] === "string"
    ? value.enum[0]
    : undefined;
}

function isBarbarianClassFeatureSchema(
  schema: SchemaDocument,
  member: JsonValue,
): boolean {
  const resolved = resolvePureLocalReference(schema, member);
  if (!isJsonObject(resolved)) return false;
  const properties = objectAt(resolved, "properties");
  return (
    firstStringEnumValue(resolvedSchemaProperty(schema, properties, "kind")) ===
      "class_feature" &&
    firstStringEnumValue(
      resolvedSchemaProperty(schema, properties, "className"),
    ) === "barbarian"
  );
}

function classifyComparisonSchema(
  schema: SchemaDocument,
  expected: readonly SchemaNodeClassification[],
): {
  readonly value: SchemaDocument;
  readonly observed: readonly SchemaNodeClassification[];
  readonly unauthorized: readonly SchemaNodeClassification[];
} {
  const reachable = reachableSchemaNodes(schema);
  const observed: SchemaNodeClassification[] = [];
  const unauthorized: SchemaNodeClassification[] = [];
  const classify: SchemaObjectClassifier = (value, pointer, transformed) => {
    const anyOf = transformed.anyOf;
    if (Array.isArray(anyOf) && reachable.has(value)) {
      const retained = anyOf.filter((member, index) => {
        const redundant =
          isBarbarianClassFeatureSchema(schema, member) &&
          anyOf.some(
            (other, otherIndex) =>
              otherIndex !== index &&
              isBarbarianClassFeatureSchema(schema, other) &&
              isSyntacticSchemaSubset(schema, member, other),
          );
        return !redundant;
      });
      if (retained.length !== anyOf.length) {
        const proposed = { ...transformed, anyOf: retained };
        const classification = {
          pointer,
          beforeNodeSha256: canonicalNodeSha256(value),
          afterNodeSha256: canonicalNodeSha256(proposed),
        } satisfies SchemaNodeClassification;
        observed.push(classification);
        if (schemaClassificationMatches(expected, classification)) {
          return proposed;
        }
        unauthorized.push(classification);
      }
    }
    return transformed;
  };
  return {
    value: transformSchemaDocument(schema, classify),
    observed,
    unauthorized,
  };
}

function schemaObjectSignature(
  schema: SchemaDocument,
  value: JsonObject,
  visit: (raw: JsonValue) => string,
  redundantSubsetCount?: { value: number },
): string {
  const entries = Object.entries(value)
    .filter(([key]) => key !== "$defs")
    .sort(([left], [right]) => compareCodePointStrings(left, right))
    .map(([key, child]) => {
      if (key === "anyOf" && Array.isArray(child)) {
        const members: JsonValue[] = [];
        const append = (member: JsonValue): void => {
          const resolved = resolvePureLocalReference(schema, member);
          if (
            isJsonObject(resolved) &&
            Object.keys(resolved).length === 1 &&
            Array.isArray(resolved.anyOf)
          ) {
            resolved.anyOf.forEach(append);
          } else members.push(member);
        };
        child.forEach(append);
        const barbarianMembers = members
          .map((member, index) => ({ member, index }))
          .filter(({ member }) =>
            isBarbarianClassFeatureSchema(schema, member),
          );
        const nonRedundant = members.filter((member, index) => {
          const redundant =
            isBarbarianClassFeatureSchema(schema, member) &&
            barbarianMembers.some(
              ({ member: other, index: otherIndex }) =>
                otherIndex !== index &&
                isSyntacticSchemaSubset(schema, member, other),
            );
          if (redundant && redundantSubsetCount !== undefined)
            redundantSubsetCount.value += 1;
          return !redundant;
        });
        return `${key}:[${[...new Set(nonRedundant.map(visit))].sort(compareCodePointStrings).join(",")}]`;
      }
      if (
        (key === "required" || key === "enum" || key === "type") &&
        Array.isArray(child)
      ) {
        return `${key}:[${[...new Set(child.map(visit))].sort(compareCodePointStrings).join(",")}]`;
      }
      return `${key}:${visit(child)}`;
    });
  return `object:{${entries.join(",")}}`;
}

function schemaNodeHash(
  schema: SchemaDocument,
  value: JsonValue,
  redundantSubsetCount?: { value: number },
): string {
  const memo = new Map<JsonValue, string>();
  const active = new Set<JsonValue>();
  const visit = (raw: JsonValue): string => {
    const value = resolvePureLocalReference(schema, raw);
    const cached = memo.get(value);
    if (cached !== undefined) return cached;
    if (active.has(value))
      return sha256(Buffer.from("recursive-schema-node", "utf8"));
    active.add(value);
    const signature = Array.isArray(value)
      ? `array:${value.map(visit).join(",")}`
      : !isJsonObject(value)
        ? `scalar:${JSON.stringify(value)}`
        : schemaObjectSignature(schema, value, visit, redundantSubsetCount);
    active.delete(value);
    const hash = sha256(Buffer.from(signature, "utf8"));
    memo.set(value, hash);
    return hash;
  };
  return visit(value);
}

function isCasterHealLinkRangeFeetSchema(value: JsonObject): boolean {
  return (
    value.type === "integer" &&
    value.minimum === 1 &&
    Object.keys(value).length === 2
  );
}

function casterHealLinkRangeFeetNode(
  reachable: ReadonlySet<JsonValue>,
  value: JsonObject,
  transformed: JsonObject,
):
  | { readonly properties: JsonObject; readonly rangeFeet: JsonObject }
  | undefined {
  const properties = objectAt(transformed, "properties");
  const rangeFeet = properties?.rangeFeet;
  if (
    !reachable.has(value) ||
    properties === undefined ||
    singleStringEnumValue(objectAt(properties, "kind")) !==
      "caster_heal_link" ||
    rangeFeet === undefined ||
    !isJsonObject(rangeFeet) ||
    !isCasterHealLinkRangeFeetSchema(rangeFeet)
  ) {
    return undefined;
  }
  return { properties, rangeFeet };
}

function classifyCasterHealLinkRangeFeet(
  context: CandidateSchemaClassifierContext,
  value: JsonObject,
  pointer: string,
  transformed: JsonObject,
): JsonObject {
  const node = casterHealLinkRangeFeetNode(
    context.reachable,
    value,
    transformed,
  );
  if (node === undefined) return transformed;
  const reviewedAfter = {
    anyOf: [
      { type: "number" },
      { type: "string", enum: ["Infinity", "-Infinity", "NaN"] },
    ],
  } satisfies JsonObject;
  const rangeFeetPointer = jsonPointerChild(
    jsonPointerChild(pointer, "properties"),
    "rangeFeet",
  );
  return context.authorize(
    "casterHealLinkRangeFeet",
    rangeFeetPointer,
    node.rangeFeet,
    reviewedAfter,
  )
    ? {
        ...transformed,
        properties: { ...node.properties, rangeFeet: reviewedAfter },
      }
    : transformed;
}

function hasRepeatedSchemaPrefixItems(
  schema: SchemaDocument,
  value: JsonObject,
): boolean {
  const item = value.items;
  return (
    Array.isArray(value.prefixItems) &&
    value.prefixItems.length === 2 &&
    item !== undefined &&
    new Set(
      [item, ...value.prefixItems].map((node) => schemaNodeHash(schema, node)),
    ).size === 1
  );
}

function classifyGmSpeedChoiceMinimum(
  context: CandidateSchemaClassifierContext,
  value: JsonObject,
  pointer: string,
  transformed: JsonObject,
): JsonObject {
  if (
    !pointer.endsWith("/alternatives") ||
    !context.reachable.has(value) ||
    transformed.minItems !== 2 ||
    !hasRepeatedSchemaPrefixItems(context.schema, transformed)
  ) {
    return transformed;
  }
  const omittedKeys = ["minItems", "prefixItems"];
  const proposed = jsonObjectWithoutKeys(transformed, omittedKeys);
  const reviewedAfter = jsonObjectWithoutKeys(value, omittedKeys);
  return context.authorize(
    "gmSpeedChoiceMinimum",
    pointer,
    value,
    reviewedAfter,
  )
    ? proposed
    : transformed;
}

type NonFlyHoverProperties = JsonObject & {
  readonly kind: JsonObject & { readonly anyOf: readonly JsonValue[] };
};

type FlyHoverProperties = JsonObject & {
  readonly kind: JsonObject;
};

type FlyOnlyHoverCandidateInput = {
  readonly nonFlyBranch: JsonObject;
  readonly flyBranch: JsonObject;
  readonly nonFlyProperties: JsonObject;
  readonly flyProperties: JsonObject;
};

type FlyOnlyHoverCandidate = Omit<
  FlyOnlyHoverCandidateInput,
  "nonFlyProperties" | "flyProperties"
> & {
  readonly nonFlyProperties: NonFlyHoverProperties;
  readonly flyProperties: FlyHoverProperties;
};

function isNonFlyHoverProperties(
  properties: JsonObject,
): properties is NonFlyHoverProperties {
  const kind = objectAt(properties, "kind");
  const hover = properties.hover;
  return (
    Array.isArray(kind?.anyOf) &&
    isJsonObject(hover) &&
    typeof hover.$ref === "string" &&
    hover.$ref.endsWith("/ForbiddenValue")
  );
}

function isFlyHoverProperties(
  properties: JsonObject,
): properties is FlyHoverProperties {
  const kind = objectAt(properties, "kind");
  const hover = objectAt(properties, "hover");
  return (
    singleStringEnumValue(kind) === "fly" &&
    hover?.type === "boolean" &&
    Array.isArray(hover.enum) &&
    hover.enum[0] === true
  );
}

function schemaObjectsMatchExceptKeys(
  schema: SchemaDocument,
  left: JsonObject,
  right: JsonObject,
  excluded: ReadonlySet<string>,
): boolean {
  const leftKeys = Object.keys(left).filter((key) => !excluded.has(key));
  const rightKeys = Object.keys(right).filter((key) => !excluded.has(key));
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(
      (key) =>
        schemaNodeHash(schema, left[key]!) ===
        schemaNodeHash(schema, right[key]!),
    )
  );
}

function flyOnlyHoverCandidate(
  schema: SchemaDocument,
  transformed: JsonObject,
): FlyOnlyHoverCandidate | undefined {
  if (!Array.isArray(transformed.anyOf)) {
    return undefined;
  }
  const branches = transformed.anyOf.map((branch) =>
    resolvePureLocalReference(schema, branch),
  );
  if (branches.length !== 2 || !branches.every(isJsonObject)) return undefined;
  const [left, right] = branches;
  const leftProperties = objectAt(left!, "properties");
  const rightProperties = objectAt(right!, "properties");
  if (leftProperties === undefined || rightProperties === undefined) {
    return undefined;
  }
  const excluded = new Set(["kind", "hover"]);
  const candidates: readonly FlyOnlyHoverCandidateInput[] = [
    {
      nonFlyBranch: left!,
      flyBranch: right!,
      nonFlyProperties: leftProperties,
      flyProperties: rightProperties,
    },
    {
      nonFlyBranch: right!,
      flyBranch: left!,
      nonFlyProperties: rightProperties,
      flyProperties: leftProperties,
    },
  ];
  return candidates.find(
    (candidate): candidate is FlyOnlyHoverCandidate =>
      isNonFlyHoverProperties(candidate.nonFlyProperties) &&
      isFlyHoverProperties(candidate.flyProperties) &&
      schemaObjectsMatchExceptKeys(
        schema,
        candidate.nonFlyProperties,
        candidate.flyProperties,
        excluded,
      ),
  );
}

function classifyFlyOnlyHover(
  context: CandidateSchemaClassifierContext,
  value: JsonObject,
  pointer: string,
  transformed: JsonObject,
): JsonObject {
  if (!context.reachable.has(value)) return transformed;
  const candidate = flyOnlyHoverCandidate(context.schema, transformed);
  if (candidate === undefined) return transformed;
  const widenedKind = {
    anyOf: [
      ...candidate.nonFlyProperties.kind.anyOf,
      candidate.flyProperties.kind,
    ],
  };
  const proposed = {
    ...transformed,
    anyOf: [
      {
        ...candidate.nonFlyBranch,
        properties: {
          ...candidate.nonFlyProperties,
          kind: widenedKind,
        },
      },
      {
        ...candidate.flyBranch,
        properties: { ...candidate.flyProperties, kind: widenedKind },
      },
    ],
  };
  return context.authorize("flyOnlyHover", pointer, value, proposed)
    ? proposed
    : transformed;
}

function isBonusActionResourceUnitIdSchema(
  value: JsonObject | undefined,
): boolean {
  return (
    value?.type === "string" &&
    value.minLength === 1 &&
    value.pattern === "^\\S[\\s\\S]*\\S$|^\\S$|^$" &&
    sameSortedStrings(Object.keys(value), ["type", "pattern", "minLength"])
  );
}

function isBonusActionActivationSchema(value: JsonObject | undefined): boolean {
  const properties = objectAt(value ?? {}, "properties");
  const fields = properties ?? {};
  return (
    value?.type === "object" &&
    value.additionalProperties === false &&
    sameSortedStrings(Object.keys(fields), ["resourceUnitId"]) &&
    sameSortedStrings(value.required, ["resourceUnitId"]) &&
    isBonusActionResourceUnitIdSchema(objectAt(fields, "resourceUnitId"))
  );
}

function isTrueOnlySchema(value: JsonObject | undefined): boolean {
  return (
    value?.type === "boolean" &&
    Array.isArray(value.enum) &&
    value.enum.length === 1 &&
    value.enum[0] === true
  );
}

function isBonusActionMovementPolicySchema(
  properties: JsonObject | undefined,
): boolean {
  return (
    singleStringEnumValue(objectAt(properties ?? {}, "maximum")) ===
      "half_current_speed" &&
    singleStringEnumValue(objectAt(properties ?? {}, "opportunityAttacks")) ===
      "does_not_provoke" &&
    isTrueOnlySchema(objectAt(properties ?? {}, "optional"))
  );
}

function isBonusActionMovementSchema(value: JsonObject | undefined): boolean {
  const properties = objectAt(value ?? {}, "properties");
  const fields = ["optional", "maximum", "opportunityAttacks"];
  return (
    value?.type === "object" &&
    value.additionalProperties === false &&
    sameSortedStrings(Object.keys(properties ?? {}), fields) &&
    sameSortedStrings(value.required, fields) &&
    isBonusActionMovementPolicySchema(properties)
  );
}

function isBonusActionRiderOuterSchema(
  branch: JsonObject,
  properties: JsonObject | undefined,
): boolean {
  const fields = ["family", "activatesWith", "movement"];
  const members = properties ?? {};
  return (
    branch.additionalProperties === false &&
    sameSortedStrings(Object.keys(members), fields) &&
    sameSortedStrings(branch.required, fields) &&
    singleStringEnumValue(objectAt(members, "family")) ===
      "bonus_action_healing_movement_rider"
  );
}

function isBonusActionHealingMovementRiderSchemaBranch(
  schema: SchemaDocument,
  member: JsonValue,
): boolean {
  const branch = resolvePureLocalReference(schema, member);
  if (!isJsonObject(branch) || branch.type !== "object") return false;
  const properties = objectAt(branch, "properties");
  return (
    isBonusActionRiderOuterSchema(branch, properties) &&
    isBonusActionActivationSchema(
      objectAt(properties ?? {}, "activatesWith"),
    ) &&
    isBonusActionMovementSchema(objectAt(properties ?? {}, "movement"))
  );
}

function classifyCandidateSchema(
  schema: SchemaDocument,
  comparisonSchema: SchemaDocument,
  expected: CandidateSchemaClassifications,
): CandidateSchemaClassificationResult {
  const reachable = reachableSchemaNodes(schema);
  const observed: {
    gmSpeedChoiceMinimum: SchemaNodeClassification[];
    flyOnlyHover: SchemaNodeClassification[];
    unitIdItemId: SchemaNodeClassification[];
    unitIdLinkedSpellEnd: SchemaNodeClassification[];
    casterHealLinkRangeFeet: SchemaNodeClassification[];
    suppressMovementTraceEffect: SchemaNodeClassification[];
    whisperedMessageEffect: SchemaNodeClassification[];
    targetEffectEscapeAction: SchemaNodeClassification[];
    targetSelectionVisibility: SchemaNodeClassification[];
    authoredConditionalMechanics: SchemaNodeClassification[];
    creatureTypeProtectionVocabulary: SchemaNodeClassification[];
    ongoingMechanicsEnvelope: SchemaNodeClassification[];
    canonicalMasteryVariants: SchemaNodeClassification[];
    bonusActionHealingMovementRider: SchemaNodeClassification[];
    classFeatureIncrementMechanics: SchemaNodeClassification[];
    featRepeatability: SchemaNodeClassification[];
    spellDeathAftermath: SchemaNodeClassification[];
  } = {
    gmSpeedChoiceMinimum: [],
    flyOnlyHover: [],
    unitIdItemId: [],
    unitIdLinkedSpellEnd: [],
    casterHealLinkRangeFeet: [],
    suppressMovementTraceEffect: [],
    whisperedMessageEffect: [],
    targetEffectEscapeAction: [],
    targetSelectionVisibility: [],
    authoredConditionalMechanics: [],
    creatureTypeProtectionVocabulary: [],
    ongoingMechanicsEnvelope: [],
    canonicalMasteryVariants: [],
    bonusActionHealingMovementRider: [],
    classFeatureIncrementMechanics: [],
    featRepeatability: [],
    spellDeathAftermath: [],
  };
  const unauthorized: SchemaNodeClassification[] = [];
  const authorize = (
    kind: keyof CandidateSchemaClassifications,
    pointer: string,
    before: JsonValue,
    after: JsonValue,
  ): boolean => {
    const classification = {
      pointer,
      beforeNodeSha256: canonicalNodeSha256(before),
      afterNodeSha256: canonicalNodeSha256(after),
    } satisfies SchemaNodeClassification;
    observed[kind].push(classification);
    if (schemaClassificationMatches(expected[kind], classification)) {
      return true;
    }
    unauthorized.push(classification);
    return false;
  };
  const classifierContext = { schema, reachable, authorize } as const;
  const classifyCasterHealLinkRangeFeetForCandidate: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) =>
    classifyCasterHealLinkRangeFeet(
      classifierContext,
      value,
      pointer,
      transformed,
    );
  const classifyGmSpeedChoiceMinimumForCandidate: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) =>
    classifyGmSpeedChoiceMinimum(
      classifierContext,
      value,
      pointer,
      transformed,
    );
  type UnitIdSchemaReversalSpec =
    | {
        readonly pointerSuffix: "/itemId";
        readonly classificationKind: "unitIdItemId";
      }
    | {
        readonly pointerSuffix: "/endsWhenGrantedSpellEnds";
        readonly classificationKind: "unitIdLinkedSpellEnd";
      };
  const makeUnitIdSchemaReversalClassifier =
    ({
      pointerSuffix,
      classificationKind,
    }: UnitIdSchemaReversalSpec): SchemaObjectClassifier =>
    (value, pointer, transformed) => {
      if (
        !pointer.endsWith(pointerSuffix) ||
        !reachable.has(value) ||
        transformed.type !== "string" ||
        transformed.minLength !== 1 ||
        typeof transformed.pattern !== "string"
      ) {
        return transformed;
      }
      const proposed = jsonObjectWithoutKeys(transformed, [
        "minLength",
        "pattern",
      ]);
      return authorize(classificationKind, pointer, value, proposed)
        ? proposed
        : transformed;
    };
  const classifyUnitIdItemId = makeUnitIdSchemaReversalClassifier({
    pointerSuffix: "/itemId",
    classificationKind: "unitIdItemId",
  });
  const classifyUnitIdLinkedSpellEnd = makeUnitIdSchemaReversalClassifier({
    pointerSuffix: "/endsWhenGrantedSpellEnds",
    classificationKind: "unitIdLinkedSpellEnd",
  });
  const classifyFlyOnlyHoverForCandidate: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => classifyFlyOnlyHover(classifierContext, value, pointer, transformed);
  const canonicalMasteryMechanicsNodeSha256 = new Set([
    "2f3283296edf0ccf3e6842ecd0b97d01b7e869bae39b5e6522b749a9aa25c9cd",
    "b655d4c8d02f6c63429de3c25dfceea3bdc670ffdf6b73ceadbfd20ac6c2f722",
  ]);
  const classifyCanonicalMasteryVariants: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    if (
      !pointer.endsWith("/properties/mechanics") ||
      !reachable.has(value) ||
      !Array.isArray(transformed.anyOf) ||
      transformed.anyOf.length !== 3
    ) {
      return transformed;
    }
    const masteryVariants = transformed.anyOf.filter((member) =>
      canonicalMasteryMechanicsNodeSha256.has(
        canonicalNodeSha256(resolvePureLocalReference(schema, member)),
      ),
    );
    if (masteryVariants.length !== canonicalMasteryMechanicsNodeSha256.size) {
      return transformed;
    }
    const retained = transformed.anyOf.filter(
      (member) => !masteryVariants.includes(member),
    );
    if (retained.length !== 1) return transformed;
    const proposed = { ...transformed, anyOf: retained };
    return authorize("canonicalMasteryVariants", pointer, value, proposed)
      ? proposed
      : transformed;
  };
  // Finite reviewed authored mechanics shapes. Changing any nested field changes
  // this digest and requires a separately reviewed classification and certificate.
  const activationMovementRiderBranchHash =
    "888d52745a182128f7c030ef66dd0bea132eb9200ef5eaf90da0bf8d4c77bf03";
  const classFeatureIncrementBranchHashes: ReadonlySet<string> = new Set([
    activationMovementRiderBranchHash,
    "3b1215d02eedd9272f1317f9b7ff20f4b06bf507660be5874a55883d56e76b3b",
    "607744bd49566c6c57ff42203b377c0c98a745943f1106d336a44cf79086a8cc",
    "fbacc05fa4d00a7e48a96763a5b1028194059f869199a648c12988cadbfc2d63",
    "16cc37268ed0d78af5458f7c4cbcacc7845bdbdd28db9afbce385dbe656610cc",
    "a88f2f62f00251fdf98c703ba7552561ce2be3758fb3625ff54085b283da00df",
  ] as const);
  const isClassFeatureIncrementUnionOwner = (
    pointer: string,
    matching: readonly JsonValue[],
    memberCount: number,
  ): boolean => {
    if (
      matching.length === 0 ||
      matching.length > 2 ||
      matching.length === memberCount
    )
      return false;
    if (pointer.endsWith("/properties/mechanics")) return true;
    return (
      matching.length === 1 &&
      canonicalNodeSha256(resolvePureLocalReference(schema, matching[0]!)) ===
        activationMovementRiderBranchHash
    );
  };
  const classifyClassFeatureIncrementMechanics: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    if (!reachable.has(value) || !Array.isArray(transformed.anyOf))
      return transformed;
    const matching = transformed.anyOf.filter((member) =>
      classFeatureIncrementBranchHashes.has(
        canonicalNodeSha256(resolvePureLocalReference(schema, member)),
      ),
    );
    if (
      !isClassFeatureIncrementUnionOwner(
        pointer,
        matching,
        transformed.anyOf.length,
      )
    )
      return transformed;
    const proposed = {
      ...transformed,
      anyOf: transformed.anyOf.filter((member) => !matching.includes(member)),
    };
    return authorize("classFeatureIncrementMechanics", pointer, value, proposed)
      ? proposed
      : transformed;
  };
  const hasOptionalRepeatabilityProperties = (value: JsonObject): boolean => {
    const properties = objectAt(value, "properties");
    return (
      properties !== undefined &&
      Array.isArray(value.required) &&
      !value.required.includes("repeatable")
    );
  };
  const isTrueOnlyRepeatableFeat = (properties: JsonObject): boolean => {
    const kind = objectAt(properties, "kind");
    const repeatable = objectAt(properties, "repeatable");
    return (
      kind?.type === "string" &&
      Array.isArray(kind.enum) &&
      kind.enum.length === 1 &&
      kind.enum[0] === "feat" &&
      repeatable !== undefined &&
      canonicalJson(repeatable) ===
        canonicalJson({ type: "boolean", enum: [true] })
    );
  };
  const classifyFeatRepeatability: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    if (
      !reachable.has(value) ||
      transformed.type !== "object" ||
      transformed.additionalProperties !== false
    )
      return transformed;
    const properties = objectAt(transformed, "properties");
    if (
      !hasOptionalRepeatabilityProperties(transformed) ||
      properties === undefined ||
      !isTrueOnlyRepeatableFeat(properties)
    )
      return transformed;
    const { repeatable: omitted, ...retained } = properties;
    void omitted;
    const proposed = { ...transformed, properties: retained };
    return authorize("featRepeatability", pointer, value, proposed)
      ? proposed
      : transformed;
  };
  const classifyBonusActionHealingMovementRider: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    if (
      !reachable.has(value) ||
      !pointer.endsWith("/properties/mechanics") ||
      !Array.isArray(transformed.anyOf)
    ) {
      return transformed;
    }
    const matching = transformed.anyOf.filter((member) =>
      isBonusActionHealingMovementRiderSchemaBranch(schema, member),
    );
    if (matching.length !== 1) return transformed;
    const proposed = {
      ...transformed,
      anyOf: transformed.anyOf.filter((member) => member !== matching[0]),
    };
    return authorize(
      "bonusActionHealingMovementRider",
      pointer,
      value,
      proposed,
    )
      ? proposed
      : transformed;
  };
  const classifySuppressMovementTraceEffect: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    if (!reachable.has(value) || !Array.isArray(transformed.anyOf)) {
      return transformed;
    }
    const matchingBranches = transformed.anyOf.filter((branch) => {
      const resolvedBranch = resolvePureLocalReference(schema, branch);
      if (!isJsonObject(resolvedBranch)) return false;
      const properties = objectAt(resolvedBranch, "properties");
      const kind =
        properties === undefined ? undefined : objectAt(properties, "kind");
      return (
        kind?.type === "string" &&
        Array.isArray(kind.enum) &&
        kind.enum.length === 1 &&
        kind.enum[0] === "suppress_movement_trace"
      );
    });
    if (matchingBranches.length !== 1) return transformed;
    const proposed = {
      ...transformed,
      anyOf: transformed.anyOf.filter(
        (branch) => branch !== matchingBranches[0],
      ),
    };
    return authorize("suppressMovementTraceEffect", pointer, value, proposed)
      ? proposed
      : transformed;
  };
  const targetEffectEscapeActionBranch = (
    member: JsonValue,
    actor: string,
    method: string,
    outcome: string,
  ): boolean =>
    targetEffectEscapeActionBranchMatches(schema, member, {
      actor,
      method,
      outcome,
    });
  const classifyTargetEffectEscapeAction: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    if (
      !reachable.has(value) ||
      !Array.isArray(transformed.anyOf) ||
      transformed.anyOf.length !== 2
    ) {
      return transformed;
    }
    const legacy = transformed.anyOf.filter((member) =>
      targetEffectEscapeActionBranch(
        member,
        "another_creature",
        "shake_awake",
        "end_current_effect",
      ),
    );
    const added = transformed.anyOf.filter((member) =>
      targetEffectEscapeActionBranch(
        member,
        "target_or_creature_within_reach",
        "strength_athletics_against_spell_save_dc",
        "end_current_spell",
      ),
    );
    if (legacy.length !== 1 || added.length !== 1) return transformed;
    const proposed = legacy[0];
    if (!isJsonObject(proposed)) return transformed;
    return authorize("targetEffectEscapeAction", pointer, value, proposed)
      ? proposed
      : transformed;
  };
  const classifyRemovedObjectField =
    (
      classificationKind: keyof CandidateSchemaClassifications,
      fieldName: string,
      replacementFieldName?: string,
      matchesOwner: (properties: JsonObject) => boolean = () => true,
    ): SchemaObjectClassifier =>
    (value, pointer, transformed) => {
      if (!reachable.has(value)) return transformed;
      const properties = objectAt(transformed, "properties");
      if (
        properties === undefined ||
        !(fieldName in properties) ||
        !matchesOwner(properties)
      ) {
        return transformed;
      }
      const proposed = objectFieldRemovalProposal(
        transformed,
        properties,
        fieldName,
        replacementFieldName,
      );
      return authorize(classificationKind, pointer, value, proposed)
        ? proposed
        : transformed;
    };
  const classifyTargetSelectionVisibility = classifyRemovedObjectField(
    "targetSelectionVisibility",
    "visibility",
    undefined,
    (properties) => {
      const mode = objectAt(properties, "mode");
      return (
        mode?.type === "string" &&
        Array.isArray(mode.enum) &&
        mode.enum.length === 1 &&
        mode.enum[0] === "choose_up_to" &&
        !("disposition" in properties)
      );
    },
  );
  const classifyAuthoredConditionalMechanicsField = classifyRemovedObjectField(
    "authoredConditionalMechanics",
    "authoredConditionalMechanics",
    "authoredConditionalEffects",
  );
  const classifyUnionKinds =
    (
      classificationKind: keyof CandidateSchemaClassifications,
      removedKinds: ReadonlySet<string>,
    ): SchemaObjectClassifier =>
    (value, pointer, transformed) => {
      if (!reachable.has(value) || !Array.isArray(transformed.anyOf)) {
        return transformed;
      }
      const removed = transformed.anyOf.filter((member) => {
        const resolved = resolvePureLocalReference(schema, member);
        if (!isJsonObject(resolved)) return false;
        const properties = objectAt(resolved, "properties");
        const kind =
          properties === undefined ? undefined : objectAt(properties, "kind");
        return (
          kind?.type === "string" &&
          Array.isArray(kind.enum) &&
          kind.enum.length === 1 &&
          typeof kind.enum[0] === "string" &&
          removedKinds.has(kind.enum[0])
        );
      });
      if (removed.length === 0) return transformed;
      const retained = transformed.anyOf.filter(
        (member) => !removed.includes(member),
      );
      const proposed =
        retained.length === 1 && isJsonObject(retained[0])
          ? retained[0]
          : { ...transformed, anyOf: retained };
      return authorize(classificationKind, pointer, value, proposed)
        ? proposed
        : transformed;
    };
  const classifyCamouflagedAreaRecognition = classifyUnionKinds(
    "authoredConditionalMechanics",
    new Set(["camouflaged_area_recognition"]),
  );
  const classifyWhisperedMessageEffect = classifyUnionKinds(
    "whisperedMessageEffect",
    new Set(["deliver_whispered_message"]),
  );
  const classifyCreatureTypeProtectionVocabulary = classifyUnionKinds(
    "creatureTypeProtectionVocabulary",
    new Set(["creature_type_protection", "creature_type_ward"]),
  );
  const comparisonOngoingMechanicsOwner =
    locateComparisonOngoingMechanicsOwner(comparisonSchema);
  if (comparisonOngoingMechanicsOwner.tag === "invalid") {
    return comparisonOngoingMechanicsOwner;
  }
  const classifyOngoingMechanicsEnvelope: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    if (!reachable.has(value)) return transformed;
    const properties = objectAt(value, "properties");
    if (
      properties === undefined ||
      !("operations" in properties) ||
      !("authoredConditionalMechanics" in properties)
    ) {
      return transformed;
    }
    return authorize(
      "ongoingMechanicsEnvelope",
      pointer,
      value,
      comparisonOngoingMechanicsOwner.owner,
    )
      ? comparisonOngoingMechanicsOwner.owner
      : transformed;
  };
  const classifySpellDeathAftermath: SchemaObjectClassifier = (
    value,
    pointer,
    transformed,
  ) => {
    const properties = objectAt(transformed, "properties");
    if (properties === undefined) return transformed;
    const aftermath = properties.deathAftermath;
    if (
      !reachable.has(value) ||
      aftermath === undefined ||
      !Array.isArray(transformed.required) ||
      transformed.required.includes("deathAftermath") ||
      canonicalNodeSha256(aftermath) !==
        "151227adb4973567b72ecca005d7183195fb750bdf3e78ba856af3f381a12f04"
    )
      return transformed;
    const proposed = {
      ...transformed,
      properties: jsonObjectWithoutKeys(properties, ["deathAftermath"]),
    };
    return authorize("spellDeathAftermath", pointer, value, proposed)
      ? proposed
      : transformed;
  };
  const classifiers = [
    classifyCasterHealLinkRangeFeetForCandidate,
    classifyGmSpeedChoiceMinimumForCandidate,
    classifyUnitIdItemId,
    classifyUnitIdLinkedSpellEnd,
    classifyFlyOnlyHoverForCandidate,
    classifyTargetEffectEscapeAction,
    classifySuppressMovementTraceEffect,
    classifyWhisperedMessageEffect,
    classifyTargetSelectionVisibility,
    classifyCamouflagedAreaRecognition,
    classifyAuthoredConditionalMechanicsField,
    classifyCreatureTypeProtectionVocabulary,
    classifyOngoingMechanicsEnvelope,
    classifyCanonicalMasteryVariants,
    classifyBonusActionHealingMovementRider,
    classifyClassFeatureIncrementMechanics,
    classifyFeatRepeatability,
    classifySpellDeathAftermath,
  ] as const;
  const classify: SchemaObjectClassifier = (value, pointer, transformed) =>
    classifiers.reduce(
      (transformed, classify) => classify(value, pointer, transformed),
      transformed,
    );
  return {
    tag: "classified",
    value: transformSchemaDocument(schema, classify),
    observed,
    unauthorized,
  };
}

function schemaGraphNodeIndexes(
  indexes: Map<SchemaDocument, Map<JsonValue, number>>,
  schema: SchemaDocument,
): Map<JsonValue, number> {
  const existing = indexes.get(schema);
  if (existing !== undefined) return existing;
  const created = new Map<JsonValue, number>();
  indexes.set(schema, created);
  return created;
}

type SchemaGraphChildColor = (
  schema: SchemaDocument,
  value: JsonValue,
  colors: readonly number[],
) => number;

type SchemaGraphDifferenceContext = {
  readonly leftSchema: SchemaDocument;
  readonly rightSchema: SchemaDocument;
  readonly colors: readonly number[];
  readonly childColor: SchemaGraphChildColor;
};

function traceSchemaGraphArrayDifference(
  context: SchemaGraphDifferenceContext,
  left: readonly JsonValue[],
  right: readonly JsonValue[],
  path: string,
  seen: Set<string>,
): string {
  const index = left.findIndex(
    (child, childIndex) =>
      right[childIndex] === undefined ||
      context.childColor(context.leftSchema, child, context.colors) !==
        context.childColor(
          context.rightSchema,
          right[childIndex]!,
          context.colors,
        ),
  );
  return index < 0
    ? `${path} (array shape)`
    : traceSchemaGraphDifference(
        context,
        left[index]!,
        right[index]!,
        `${path}/${index}`,
        seen,
      );
}

function traceSchemaGraphObjectDifference(
  context: SchemaGraphDifferenceContext,
  left: JsonObject,
  right: JsonObject,
  path: string,
  seen: Set<string>,
): string {
  const keys = [
    ...new Set([...Object.keys(left), ...Object.keys(right)]),
  ].filter((key) => key !== "$defs");
  const key = keys.find((candidate) => {
    const leftChild = left[candidate];
    const rightChild = right[candidate];
    return (
      leftChild === undefined ||
      rightChild === undefined ||
      context.childColor(context.leftSchema, leftChild, context.colors) !==
        context.childColor(context.rightSchema, rightChild, context.colors)
    );
  });
  const leftChild = key === undefined ? undefined : left[key];
  const rightChild = key === undefined ? undefined : right[key];
  return key === undefined
    ? `${path} (object keys unknown)`
    : leftChild === undefined || rightChild === undefined
      ? `${path} (object keys ${key})`
      : traceSchemaGraphDifference(
          context,
          leftChild,
          rightChild,
          `${path}/${key}`,
          seen,
        );
}

function traceSchemaGraphDifference(
  context: SchemaGraphDifferenceContext,
  leftRaw: JsonValue,
  rightRaw: JsonValue,
  path: string,
  seen: Set<string>,
): string {
  const leftValue = resolvePureLocalReference(context.leftSchema, leftRaw);
  const rightValue = resolvePureLocalReference(context.rightSchema, rightRaw);
  const leftColor = context.childColor(
    context.leftSchema,
    leftValue,
    context.colors,
  );
  const rightColor = context.childColor(
    context.rightSchema,
    rightValue,
    context.colors,
  );
  const pair = `${leftColor}:${rightColor}`;
  if (leftColor === rightColor || seen.has(pair)) {
    return leftColor === rightColor
      ? path
      : `${path} (recursive class mismatch)`;
  }
  seen.add(pair);
  if (Array.isArray(leftValue) && Array.isArray(rightValue)) {
    return traceSchemaGraphArrayDifference(
      context,
      leftValue,
      rightValue,
      path,
      seen,
    );
  }
  if (isJsonObject(leftValue) && isJsonObject(rightValue)) {
    return traceSchemaGraphObjectDifference(
      context,
      leftValue,
      rightValue,
      path,
      seen,
    );
  }
  return `${path} (${JSON.stringify(leftValue)} -> ${JSON.stringify(rightValue)})`;
}

function changedSchemaPublicationFamilies(
  leftSchema: SchemaDocument,
  rightSchema: SchemaDocument,
  colors: readonly number[],
  childColor: SchemaGraphChildColor,
): readonly string[] {
  const leftProperties = objectAt(leftSchema, "properties");
  const rightProperties = objectAt(rightSchema, "properties");
  if (leftProperties === undefined || rightProperties === undefined) {
    return ["properties"];
  }
  return [
    ...new Set([
      ...Object.keys(leftProperties),
      ...Object.keys(rightProperties),
    ]),
  ].filter((key) => {
    const left = leftProperties[key];
    const right = rightProperties[key];
    return (
      left === undefined ||
      right === undefined ||
      childColor(leftSchema, left, colors) !==
        childColor(rightSchema, right, colors)
    );
  });
}

function firstSchemaGraphDifference(
  context: SchemaGraphDifferenceContext,
  changedPublicationFamilies: readonly string[],
): string {
  const firstFamily = changedPublicationFamilies[0];
  if (firstFamily === undefined) return "/";
  const left = objectAt(context.leftSchema, "properties")?.[firstFamily];
  const right = objectAt(context.rightSchema, "properties")?.[firstFamily];
  return left === undefined || right === undefined
    ? "/"
    : traceSchemaGraphDifference(
        context,
        left,
        right,
        `/properties/${firstFamily}`,
        new Set(),
      );
}

function schemaGraphPairObservation(
  leftSchema: SchemaDocument,
  rightSchema: SchemaDocument,
):
  | {
      readonly tag: "ok";
      readonly leftRoot: string;
      readonly rightRoot: string;
      readonly changedPublicationFamilies: readonly string[];
      readonly firstDifference: string;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  type GraphNode = {
    readonly schema: SchemaDocument;
    readonly value: JsonValue;
  };
  const nodes: GraphNode[] = [];
  const indexes = new Map<SchemaDocument, Map<JsonValue, number>>();
  const add = (schema: SchemaDocument, raw: JsonValue): number => {
    const value = resolvePureLocalReference(schema, raw);
    const schemaIndexes = schemaGraphNodeIndexes(indexes, schema);
    const existing = schemaIndexes.get(value);
    if (existing !== undefined) return existing;
    const index = nodes.length;
    schemaIndexes.set(value, index);
    nodes.push({ schema, value });
    if (Array.isArray(value)) value.forEach((child) => add(schema, child));
    else if (isJsonObject(value)) {
      Object.entries(value).forEach(([key, child]) => {
        if (key !== "$defs") add(schema, child);
      });
    }
    return index;
  };
  const leftIndex = add(leftSchema, leftSchema);
  const rightIndex = add(rightSchema, rightSchema);
  const childColor: SchemaGraphChildColor = (
    schema: SchemaDocument,
    value: JsonValue,
    colors: readonly number[],
  ): number =>
    colors[
      indexes.get(schema)!.get(resolvePureLocalReference(schema, value))!
    ]!;
  let colors: number[] = nodes.map(({ value }) =>
    value === null
      ? 0
      : Array.isArray(value)
        ? 1
        : typeof value === "object"
          ? 2
          : typeof value === "string"
            ? 3
            : typeof value === "number"
              ? 4
              : 5,
  );
  const nodeIndex = (schema: SchemaDocument, value: JsonValue): number =>
    indexes.get(schema)!.get(resolvePureLocalReference(schema, value))!;
  const signatureForColors = nodes.map(({ schema, value }) => {
    if (Array.isArray(value)) {
      const children = value.map((child) => nodeIndex(schema, child));
      return (current: readonly number[]): string =>
        `array:${children.map((index) => current[index]).join(",")}`;
    }
    if (!isJsonObject(value)) {
      const signature = `scalar:${JSON.stringify(value)}`;
      return (): string => signature;
    }
    const fields = Object.entries(value)
      .filter(([key]) => key !== "$defs")
      .sort(([left], [right]) => compareCodePointStrings(left, right))
      .map(([key, child]) => {
        if (key === "anyOf" && Array.isArray(child)) {
          const members: JsonValue[] = [];
          const append = (member: JsonValue): void => {
            const resolved = resolvePureLocalReference(schema, member);
            if (
              isJsonObject(resolved) &&
              Object.keys(resolved).length === 1 &&
              Array.isArray(resolved.anyOf)
            )
              resolved.anyOf.forEach(append);
            else members.push(member);
          };
          child.forEach(append);
          const children = members.map((member) => nodeIndex(schema, member));
          return (current: readonly number[]): string =>
            `${key}:[${[...new Set(children.map((index) => current[index]!))].sort((a, b) => a - b).join(",")}]`;
        }
        if (
          (key === "required" || key === "enum" || key === "type") &&
          Array.isArray(child)
        ) {
          const children = child.map((member) => nodeIndex(schema, member));
          return (current: readonly number[]): string =>
            `${key}:[${[...new Set(children.map((index) => current[index]!))].sort((a, b) => a - b).join(",")}]`;
        }
        const index = nodeIndex(schema, child);
        return (current: readonly number[]): string =>
          `${key}:${current[index]}`;
      });
    return (current: readonly number[]): string =>
      `object:{${fields.map((field) => field(current)).join(",")}}`;
  });
  for (let iteration = 0; iteration <= nodes.length; iteration += 1) {
    const signatures = signatureForColors.map((signature) => signature(colors));
    const ordered = [...new Set(signatures)].sort(compareCodePointStrings);
    const colorBySignature = new Map(
      ordered.map((signature, index) => [signature, index]),
    );
    const next = signatures.map(
      (signature) => colorBySignature.get(signature)!,
    );
    if (next.every((color, index) => color === colors[index])) {
      const digestFor = (index: number): string =>
        sha256(
          Buffer.from(
            `root-color:${next[index]};classes:${ordered.join("\n")}`,
            "utf8",
          ),
        );
      const context = {
        leftSchema,
        rightSchema,
        colors: next,
        childColor,
      } as const;
      const changedPublicationFamilies = changedSchemaPublicationFamilies(
        leftSchema,
        rightSchema,
        next,
        childColor,
      );
      const firstDifference = firstSchemaGraphDifference(
        context,
        changedPublicationFamilies,
      );
      return {
        tag: "ok",
        leftRoot: digestFor(leftIndex),
        rightRoot: digestFor(rightIndex),
        changedPublicationFamilies,
        firstDifference,
      };
    }
    colors = next;
  }
  return {
    tag: "invalid",
    message: `Schema graph partition did not stabilize for ${nodes.length} reachable nodes.`,
  };
}

function aggregateEvidence(
  rawValue: JsonValue,
  projection: AggregateRecordProjection,
): AggregateEvidence {
  return {
    canonicalJsonSha256: sha256(Buffer.from(canonicalJson(rawValue), "utf8")),
    recordCounts: projection.recordCounts,
    orderedIdSha256: projection.orderedIdSha256,
  };
}

function aggregateRecordKey(family: AggregateRecordFamily, id: string): string {
  return `${family}/${id}`;
}

function projectAggregateRecords(
  value: JsonValue,
): AggregateRecordProjectionResult {
  if (!isJsonObject(value)) {
    return { tag: "invalid", message: "aggregate root must be an object" };
  }
  const records = new Map<string, AggregateRecord>();
  const orderedIds = new Map<AggregateRecordFamily, readonly string[]>();
  for (const family of AGGREGATE_RECORD_FAMILIES) {
    const projection = projectAggregateFamilyRecords(
      family,
      value[family],
      records,
    );
    if (projection.tag === "invalid") return projection;
    orderedIds.set(family, projection.ids);
  }
  const units = orderedIds.get("units") ?? [];
  const statBlocks = orderedIds.get("statBlocks") ?? [];
  const all = [...units, ...statBlocks];
  const orderedIdSha256 = (ids: readonly string[]): string =>
    sha256(Buffer.from(JSON.stringify(ids), "utf8"));
  return {
    tag: "ok",
    value: {
      records,
      recordCounts: {
        units: units.length,
        statBlocks: statBlocks.length,
        total: all.length,
      },
      orderedIdSha256: {
        units: orderedIdSha256(units),
        statBlocks: orderedIdSha256(statBlocks),
        all: orderedIdSha256(all),
      },
    },
  };
}

function projectAggregateFamilyRecords(
  family: AggregateRecordFamily,
  value: JsonValue | undefined,
  records: Map<string, AggregateRecord>,
): AggregateFamilyProjectionResult {
  if (!Array.isArray(value)) {
    return { tag: "invalid", message: `aggregate ${family} must be an array` };
  }
  const ids: string[] = [];
  for (const recordValue of value) {
    if (!isJsonObject(recordValue) || typeof recordValue.id !== "string") {
      return {
        tag: "invalid",
        message: `aggregate ${family} must contain objects with string ids`,
      };
    }
    const key = aggregateRecordKey(family, recordValue.id);
    if (records.has(key)) {
      return {
        tag: "invalid",
        message: `aggregate ${family} contains duplicate id ${recordValue.id}`,
      };
    }
    ids.push(recordValue.id);
    records.set(key, aggregateRecord(family, recordValue.id, recordValue));
  }
  return { tag: "ok", ids };
}

function aggregateRecord(
  family: AggregateRecordFamily,
  id: string,
  value: JsonObject,
): AggregateRecord {
  return {
    family,
    id,
    value,
    canonicalJsonSha256: sha256(Buffer.from(canonicalJson(value), "utf8")),
  };
}

function candidateAggregateDecode(
  value: JsonValue,
):
  | { readonly tag: "ok" }
  | { readonly tag: "invalid"; readonly message: string } {
  const decoded = Schema.decodeUnknownResult(PublishedSrdSurfaceSchema, {
    onExcessProperty: "error",
  })(value);
  return Result.isSuccess(decoded)
    ? { tag: "ok" }
    : { tag: "invalid", message: String(decoded.failure) };
}

function appendCandidateAggregateDecodeIssue(
  issues: PublicationDeltaVerificationIssue[],
  decoded: ReturnType<typeof candidateAggregateDecode>,
): void {
  if (decoded.tag !== "invalid") return;
  issues.push({
    kind: "aggregate-invalid",
    message: `Candidate aggregate does not decode under the current Surface contract: ${decoded.message}`,
  });
}

function compareAggregateRecordEvidence(
  issues: PublicationDeltaVerificationIssue[],
  label: "baseline" | "candidate",
  evidence: AggregateEvidence,
  expected: SurfacePublicationDeltaCertificate["artifacts"]["aggregate"]["evidence"],
): void {
  const expectedMembership = expected.membership[label];
  if (
    JSON.stringify(evidence.recordCounts) !==
    JSON.stringify(expectedMembership.recordCounts)
  ) {
    issues.push({
      kind: "aggregate-record-mismatch",
      message: `${label} aggregate record counts do not match the reviewed certificate evidence.`,
    });
  }
  if (
    JSON.stringify(evidence.orderedIdSha256) !==
    JSON.stringify(expectedMembership.orderedIdSha256)
  ) {
    issues.push({
      kind: "aggregate-record-mismatch",
      message: `${label} aggregate ordered ID hashes do not match the reviewed certificate evidence.`,
    });
  }
}

function compareAggregateCanonicalEvidence(
  issues: PublicationDeltaVerificationIssue[],
  baseline: AggregateEvidence,
  candidate: AggregateEvidence,
  expected: SurfacePublicationDeltaCertificate["artifacts"]["aggregate"]["evidence"],
): void {
  if (
    baseline.canonicalJsonSha256 !== expected.baselineCanonicalJsonSha256 ||
    candidate.canonicalJsonSha256 !== expected.candidateCanonicalJsonSha256
  ) {
    issues.push({
      kind: "aggregate-evidence-mismatch",
      message:
        "Aggregate canonical JSON hashes do not match the reviewed certificate evidence.",
    });
  }
}

function compareReviewedRecordDeltas(
  issues: PublicationDeltaVerificationIssue[],
  baseline: AggregateRecordProjection,
  candidate: AggregateRecordProjection,
  expected: SurfacePublicationDeltaCertificate["artifacts"]["aggregate"]["evidence"]["reviewedRecordDeltas"],
): void {
  const expectedByKey = reviewedRecordDeltasByKey(issues, expected);
  const observedByKey = observedRecordDeltasByKey(baseline, candidate);

  for (const [key, observed] of observedByKey) {
    const reviewed = expectedByKey.get(key);
    if (reviewed === undefined) {
      issues.push({
        kind: "aggregate-delta-unclassified",
        message: `Aggregate record ${key} has an unclassified ${observed.kind} delta.`,
      });
      continue;
    }
    if (!reviewedRecordDeltaMatches(reviewed, observed)) {
      issues.push({
        kind: "aggregate-delta-evidence-mismatch",
        message: `Aggregate record ${key} does not match its reviewed ${reviewed.kind} shape and exact hash evidence.`,
      });
    }
    if (
      misclassifiedRawExcerptDelta(
        reviewed,
        baseline.records.get(key),
        candidate.records.get(key),
      )
    ) {
      issues.push({
        kind: "aggregate-delta-classification-mismatch",
        message: `Aggregate record ${key} changes outside rulesExcerpt and provenance.section, so it cannot use the derived RAW excerpt/source-locator class.`,
      });
    }
  }
  for (const [key] of expectedByKey) {
    if (observedByKey.has(key)) continue;
    issues.push({
      kind: "aggregate-delta-stale",
      message: `Reviewed aggregate delta ${key} is absent from the candidate artifact.`,
    });
  }
}

function misclassifiedRawExcerptDelta(
  reviewed: ReviewedRecordDelta,
  baseline: AggregateRecord | undefined,
  candidate: AggregateRecord | undefined,
): boolean {
  return (
    reviewed.kind === "changed" &&
    reviewed.semanticClass === "derived-raw-excerpt-source-locator" &&
    !onlyRawExcerptOrSourceLocatorChanged(baseline, candidate)
  );
}

function onlyRawExcerptOrSourceLocatorChanged(
  baseline: AggregateRecord | undefined,
  candidate: AggregateRecord | undefined,
): boolean {
  if (baseline === undefined || candidate === undefined) return false;
  const baselineProvenance = baseline.value.provenance;
  const candidateProvenance = candidate.value.provenance;
  if (!isJsonObject(baselineProvenance) || !isJsonObject(candidateProvenance))
    return false;
  if (
    ![
      baseline.value.rulesExcerpt,
      candidate.value.rulesExcerpt,
      baselineProvenance.section,
      candidateProvenance.section,
    ].every((value) => typeof value === "string")
  )
    return false;
  const {
    rulesExcerpt: _baselineExcerpt,
    provenance: _baselineSource,
    ...baselineFacts
  } = baseline.value;
  const {
    rulesExcerpt: _candidateExcerpt,
    provenance: _candidateSource,
    ...candidateFacts
  } = candidate.value;
  const { section: _baselineSection, ...baselineProvenanceFacts } =
    baselineProvenance;
  const { section: _candidateSection, ...candidateProvenanceFacts } =
    candidateProvenance;
  return (
    canonicalJson({ ...baselineFacts, provenance: baselineProvenanceFacts }) ===
    canonicalJson({ ...candidateFacts, provenance: candidateProvenanceFacts })
  );
}

type ReviewedRecordDelta =
  SurfacePublicationDeltaCertificate["artifacts"]["aggregate"]["evidence"]["reviewedRecordDeltas"][number];

function reviewedRecordDeltasByKey(
  issues: PublicationDeltaVerificationIssue[],
  expected: readonly ReviewedRecordDelta[],
): Map<string, ReviewedRecordDelta> {
  const expectedByKey = new Map<string, ReviewedRecordDelta>();
  for (const delta of expected) {
    const key = aggregateRecordKey(delta.family, delta.id);
    if (expectedByKey.has(key)) {
      issues.push({
        kind: "aggregate-delta-certificate-mismatch",
        message: `Reviewed aggregate delta ${key} is listed more than once.`,
      });
      continue;
    }
    expectedByKey.set(key, delta);
  }
  return expectedByKey;
}

function observedRecordDeltasByKey(
  baseline: AggregateRecordProjection,
  candidate: AggregateRecordProjection,
): Map<string, ObservedRecordDelta> {
  const observedByKey = new Map<string, ObservedRecordDelta>();
  const recordKeys = new Set([
    ...baseline.records.keys(),
    ...candidate.records.keys(),
  ]);
  for (const key of recordKeys) {
    const observed = observedRecordDelta(
      baseline.records.get(key),
      candidate.records.get(key),
    );
    if (observed !== undefined) observedByKey.set(key, observed);
  }
  return observedByKey;
}

function observedRecordDelta(
  baseline: AggregateRecord | undefined,
  candidate: AggregateRecord | undefined,
): ObservedRecordDelta | undefined {
  if (baseline === undefined) {
    return candidate === undefined
      ? undefined
      : {
          kind: "added",
          family: candidate.family,
          id: candidate.id,
          candidateCanonicalJsonSha256: candidate.canonicalJsonSha256,
        };
  }
  if (candidate === undefined) {
    return {
      kind: "removed",
      family: baseline.family,
      id: baseline.id,
      baselineCanonicalJsonSha256: baseline.canonicalJsonSha256,
    };
  }
  return baseline.canonicalJsonSha256 === candidate.canonicalJsonSha256
    ? undefined
    : {
        kind: "changed",
        family: baseline.family,
        id: baseline.id,
        baselineCanonicalJsonSha256: baseline.canonicalJsonSha256,
        candidateCanonicalJsonSha256: candidate.canonicalJsonSha256,
      };
}

function reviewedRecordDeltaMatches(
  reviewed: ReviewedRecordDelta,
  observed: ObservedRecordDelta,
): boolean {
  return Match.value(reviewed).pipe(
    Match.when(
      { kind: "changed" },
      (delta) =>
        observed.kind === "changed" &&
        delta.baselineCanonicalJsonSha256 ===
          observed.baselineCanonicalJsonSha256 &&
        delta.candidateCanonicalJsonSha256 ===
          observed.candidateCanonicalJsonSha256,
    ),
    Match.when(
      { kind: "added" },
      (delta) =>
        observed.kind === "added" &&
        delta.candidateCanonicalJsonSha256 ===
          observed.candidateCanonicalJsonSha256,
    ),
    Match.when(
      { kind: "removed" },
      (delta) =>
        observed.kind === "removed" &&
        delta.baselineCanonicalJsonSha256 ===
          observed.baselineCanonicalJsonSha256,
    ),
    Match.exhaustive,
  );
}

function jsonPointerChild(path: string, segment: string | number): string {
  const encoded = String(segment).replaceAll("~", "~0").replaceAll("/", "~1");
  return `${path}/${encoded}`;
}

function aggregateOrderDeltaKey(
  family: AggregateRecordFamily,
  id: string,
  path: string,
): string {
  return JSON.stringify([family, id, path]);
}

function collectObjectOrderDeltas(
  baseline: JsonValue,
  candidate: JsonValue,
  path: string,
): readonly Omit<ObservedOrderDelta, "family" | "id">[] {
  if (Array.isArray(baseline) && Array.isArray(candidate)) {
    return baseline.flatMap((value, index) =>
      index < candidate.length
        ? collectObjectOrderDeltas(
            value,
            candidate[index]!,
            jsonPointerChild(path, index),
          )
        : [],
    );
  }
  if (!isJsonObject(baseline) || !isJsonObject(candidate)) return [];
  const baselineKeys = Object.keys(baseline);
  const candidateKeys = Object.keys(candidate);
  if (
    baselineKeys.length !== candidateKeys.length ||
    baselineKeys.some((key) => !Object.hasOwn(candidate, key))
  ) {
    return [];
  }
  const nested = baselineKeys.flatMap((key) =>
    collectObjectOrderDeltas(
      baseline[key]!,
      candidate[key]!,
      jsonPointerChild(path, key),
    ),
  );
  return baselineKeys.some((key, index) => candidateKeys[index] !== key)
    ? [
        {
          path,
          baselineKeyOrder: baselineKeys,
          candidateKeyOrder: candidateKeys,
          canonicalValueSha256: sha256(
            Buffer.from(canonicalJson(baseline), "utf8"),
          ),
        },
        ...nested,
      ]
    : nested;
}

function compareReviewedOrderDeltas(
  issues: PublicationDeltaVerificationIssue[],
  baseline: AggregateRecordProjection,
  candidate: AggregateRecordProjection,
  expected: SurfacePublicationDeltaCertificate["artifacts"]["aggregate"]["evidence"]["reviewedOrderDeltas"],
): void {
  const expectedByKey = reviewedOrderDeltasByKey(issues, expected);
  const observedByKey = observedOrderDeltasByKey(baseline, candidate);

  for (const [key, observed] of observedByKey) {
    const reviewed = expectedByKey.get(key);
    if (reviewed === undefined) {
      issues.push({
        kind: "aggregate-order-delta-unclassified",
        message: `Aggregate object ${key} has an unclassified key-order delta.`,
      });
      continue;
    }
    if (!reviewedOrderDeltaMatches(reviewed, observed)) {
      issues.push({
        kind: "aggregate-order-delta-evidence-mismatch",
        message: `Aggregate object ${key} does not match its exact reviewed key orders and canonical value hash.`,
      });
    }
  }
  for (const [key] of expectedByKey) {
    if (observedByKey.has(key)) continue;
    issues.push({
      kind: "aggregate-order-delta-stale",
      message: `Reviewed aggregate order delta ${key} is absent from the candidate artifact.`,
    });
  }
}

type ReviewedOrderDelta =
  SurfacePublicationDeltaCertificate["artifacts"]["aggregate"]["evidence"]["reviewedOrderDeltas"][number];

function reviewedOrderDeltasByKey(
  issues: PublicationDeltaVerificationIssue[],
  expected: readonly ReviewedOrderDelta[],
): Map<string, ReviewedOrderDelta> {
  const expectedByKey = new Map<string, ReviewedOrderDelta>();
  for (const delta of expected) {
    const key = aggregateOrderDeltaKey(delta.family, delta.id, delta.path);
    if (expectedByKey.has(key)) {
      issues.push({
        kind: "aggregate-order-delta-certificate-mismatch",
        message: `Reviewed aggregate order delta ${key} is listed more than once.`,
      });
      continue;
    }
    expectedByKey.set(key, delta);
  }
  return expectedByKey;
}

function observedOrderDeltasByKey(
  baseline: AggregateRecordProjection,
  candidate: AggregateRecordProjection,
): Map<string, ObservedOrderDelta> {
  const observedByKey = new Map<string, ObservedOrderDelta>();
  for (const [recordKey, baselineRecord] of baseline.records) {
    const candidateRecord = candidate.records.get(recordKey);
    if (!recordsHaveOnlyOrderDelta(baselineRecord, candidateRecord)) continue;
    for (const delta of collectObjectOrderDeltas(
      baselineRecord.value,
      candidateRecord.value,
      "",
    )) {
      const observed = {
        ...delta,
        family: baselineRecord.family,
        id: baselineRecord.id,
      };
      observedByKey.set(
        aggregateOrderDeltaKey(
          baselineRecord.family,
          baselineRecord.id,
          delta.path,
        ),
        observed,
      );
    }
  }
  return observedByKey;
}

function recordsHaveOnlyOrderDelta(
  baseline: AggregateRecord,
  candidate: AggregateRecord | undefined,
): candidate is AggregateRecord {
  return (
    candidate !== undefined &&
    baseline.canonicalJsonSha256 === candidate.canonicalJsonSha256
  );
}

function reviewedOrderDeltaMatches(
  reviewed: ReviewedOrderDelta,
  observed: ObservedOrderDelta,
): boolean {
  return (
    JSON.stringify(reviewed.baselineKeyOrder) ===
      JSON.stringify(observed.baselineKeyOrder) &&
    JSON.stringify(reviewed.candidateKeyOrder) ===
      JSON.stringify(observed.candidateKeyOrder) &&
    reviewed.canonicalValueSha256 === observed.canonicalValueSha256
  );
}

function compareAggregateSnapshots(
  issues: PublicationDeltaVerificationIssue[],
  baseline: ParsedArtifact,
  candidate: ParsedArtifact,
  expected: SurfacePublicationDeltaCertificate["artifacts"]["aggregate"]["evidence"],
  candidateAggregateContract: SurfacePublicationCandidateAggregateContract,
): void {
  const artifacts = validAggregateArtifacts(issues, baseline, candidate);
  if (artifacts === undefined) return;
  Match.value(candidateAggregateContract).pipe(
    Match.when(CURRENT_SURFACE_CONTRACT, () =>
      appendCandidateAggregateDecodeIssue(
        issues,
        candidateAggregateDecode(artifacts.candidate.value),
      ),
    ),
    Match.when(OWN_PUBLISHED_SCHEMA, () => undefined),
    Match.exhaustive,
  );
  const projections = aggregateSnapshotProjections(
    issues,
    artifacts.baseline.value,
    artifacts.candidate.value,
  );
  if (projections === undefined) return;
  const baselineEvidence = aggregateEvidence(
    artifacts.baseline.value,
    projections.baseline,
  );
  const candidateEvidence = aggregateEvidence(
    artifacts.candidate.value,
    projections.candidate,
  );
  compareAggregateRecordEvidence(
    issues,
    "baseline",
    baselineEvidence,
    expected,
  );
  compareAggregateRecordEvidence(
    issues,
    "candidate",
    candidateEvidence,
    expected,
  );
  compareAggregateCanonicalEvidence(
    issues,
    baselineEvidence,
    candidateEvidence,
    expected,
  );
  compareReviewedRecordDeltas(
    issues,
    projections.baseline,
    projections.candidate,
    expected.reviewedRecordDeltas,
  );
  compareReviewedOrderDeltas(
    issues,
    projections.baseline,
    projections.candidate,
    expected.reviewedOrderDeltas,
  );
}

type ValidParsedArtifact = Extract<ParsedArtifact, { readonly tag: "ok" }>;

function validAggregateArtifacts(
  issues: PublicationDeltaVerificationIssue[],
  baseline: ParsedArtifact,
  candidate: ParsedArtifact,
):
  | {
      readonly baseline: ValidParsedArtifact;
      readonly candidate: ValidParsedArtifact;
    }
  | undefined {
  if (baseline.tag === "invalid") {
    issues.push({
      kind: "aggregate-invalid",
      message: `Baseline aggregate is unavailable or invalid: ${baseline.message}`,
    });
  }
  if (candidate.tag === "invalid") {
    issues.push({
      kind: "aggregate-invalid",
      message: `Candidate aggregate is unavailable or invalid: ${candidate.message}`,
    });
  }
  return baseline.tag === "ok" && candidate.tag === "ok"
    ? { baseline, candidate }
    : undefined;
}

function aggregateSnapshotProjections(
  issues: PublicationDeltaVerificationIssue[],
  baseline: JsonValue,
  candidate: JsonValue,
):
  | {
      readonly baseline: AggregateRecordProjection;
      readonly candidate: AggregateRecordProjection;
    }
  | undefined {
  const baselineProjection = projectAggregateRecords(baseline);
  const candidateProjection = projectAggregateRecords(candidate);
  appendInvalidAggregateProjectionIssue(issues, baselineProjection);
  appendInvalidAggregateProjectionIssue(issues, candidateProjection);
  return baselineProjection.tag === "ok" && candidateProjection.tag === "ok"
    ? {
        baseline: baselineProjection.value,
        candidate: candidateProjection.value,
      }
    : undefined;
}

function appendInvalidAggregateProjectionIssue(
  issues: PublicationDeltaVerificationIssue[],
  projection: AggregateRecordProjectionResult,
): void {
  if (projection.tag === "ok") return;
  issues.push({ kind: "aggregate-invalid", message: projection.message });
}

type ParsedSchemaPair = {
  readonly baseline: SchemaDocument;
  readonly candidate: SchemaDocument;
};

function parseSchemaArtifact(
  issues: PublicationDeltaVerificationIssue[],
  label: "baseline" | "candidate",
  artifact: ParsedArtifact,
): SchemaDocument | undefined {
  if (artifact.tag === "invalid") {
    issues.push({
      kind: "schema-invalid",
      message: `${label[0].toUpperCase()}${label.slice(1)} schema is unavailable or invalid: ${artifact.message}`,
    });
    return undefined;
  }
  const document = schemaDocument(artifact.value);
  if (document.tag === "invalid") {
    issues.push({
      kind: "schema-invalid",
      message: `${label[0].toUpperCase()}${label.slice(1)} schema: ${document.message}`,
    });
    return undefined;
  }
  return document.value;
}

function parseSchemaPair(
  issues: PublicationDeltaVerificationIssue[],
  baseline: ParsedArtifact,
  candidate: ParsedArtifact,
): ParsedSchemaPair | undefined {
  const baselineDocument = parseSchemaArtifact(issues, "baseline", baseline);
  const candidateDocument = parseSchemaArtifact(issues, "candidate", candidate);
  if (baselineDocument === undefined || candidateDocument === undefined) {
    return undefined;
  }
  return {
    baseline: baselineDocument,
    candidate: candidateDocument,
  };
}

function expectedSchemaEvidence(
  expected: SurfacePublicationDeltaCertificate["artifacts"]["schema"]["evidence"],
  label: "baseline" | "candidate",
): SchemaEvidence {
  return label === "baseline"
    ? {
        canonicalJsonSha256: expected.baselineCanonicalJsonSha256,
        definitions: expected.definitions.baseline,
        references: expected.references.baseline,
        localReferencesComplete: expected.localReferencesComplete.baseline,
      }
    : {
        canonicalJsonSha256: expected.candidateCanonicalJsonSha256,
        definitions: expected.definitions.candidate,
        references: expected.references.candidate,
        localReferencesComplete: expected.localReferencesComplete.candidate,
      };
}

function compareSchemaSnapshotEvidence(
  issues: PublicationDeltaVerificationIssue[],
  label: "baseline" | "candidate",
  actual: SchemaEvidence,
  expected: SchemaEvidence,
): void {
  if (actual.canonicalJsonSha256 !== expected.canonicalJsonSha256) {
    issues.push({
      kind: "schema-evidence-mismatch",
      message: `${label} schema canonical JSON hash does not match the reviewed regenerated schema graph evidence.`,
    });
  }
  if (
    actual.definitions !== expected.definitions ||
    actual.references !== expected.references
  ) {
    issues.push({
      kind: "schema-evidence-mismatch",
      message: `${label} schema definition/reference evidence does not match the reviewed regenerated schema graph.`,
    });
  }
  if (
    !actual.localReferencesComplete ||
    actual.localReferencesComplete !== expected.localReferencesComplete
  ) {
    issues.push({
      kind: "schema-reference-mismatch",
      message: `${label} schema contains a non-local or missing $ref definition; local reference closure is required.`,
    });
  }
}

function compareSchemaEvidence(
  issues: PublicationDeltaVerificationIssue[],
  schemas: ParsedSchemaPair,
  expected: SurfacePublicationDeltaCertificate["artifacts"]["schema"]["evidence"],
): void {
  for (const [label, schema] of [
    ["baseline", schemas.baseline],
    ["candidate", schemas.candidate],
  ] as const) {
    compareSchemaSnapshotEvidence(
      issues,
      label,
      schemaEvidence(schema),
      expectedSchemaEvidence(expected, label),
    );
  }
}

function compareSchemaGraphDelta(
  issues: PublicationDeltaVerificationIssue[],
  comparisonSchema: ParsedArtifact,
  candidateSchema: SchemaDocument,
  expected: SchemaGraphDeltaEvidence,
): void {
  const comparison = parseSchemaArtifact(issues, "baseline", comparisonSchema);
  if (comparison === undefined) return;
  try {
    compareSchemaGraphDeltaAnalysis(
      issues,
      comparison,
      candidateSchema,
      expected,
    );
  } catch (error) {
    issues.push({
      kind: "schema-delta-graph-invalid",
      message: `Schema graph analysis could not classify the candidate: ${errorMessage(error)}`,
    });
  }
}

function compareSchemaGraphDeltaAnalysis(
  issues: PublicationDeltaVerificationIssue[],
  comparisonSchema: SchemaDocument,
  candidateSchema: SchemaDocument,
  expected: SchemaGraphDeltaEvidence,
): void {
  const classified = classifySchemaGraphDelta(
    issues,
    comparisonSchema,
    candidateSchema,
    expected,
  );
  if (classified.tag === "invalid") {
    issues.push({
      kind: "schema-delta-graph-invalid",
      message: classified.message,
    });
    return;
  }
  const roots = schemaGraphPairObservation(
    classified.comparison.value,
    classified.candidate.value,
  );
  if (roots.tag === "invalid") {
    issues.push({ kind: "schema-delta-graph-invalid", message: roots.message });
  } else {
    appendSchemaGraphRootEvidenceIssues(issues, roots, expected);
  }
}

function classifySchemaGraphDelta(
  issues: PublicationDeltaVerificationIssue[],
  comparisonSchema: SchemaDocument,
  candidateSchema: SchemaDocument,
  expected: SchemaGraphDeltaEvidence,
):
  | {
      readonly tag: "classified";
      readonly candidate: ClassifiedSchemaTransform;
      readonly comparison: ReturnType<typeof classifyComparisonSchema>;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const candidate = classifyCandidateSchema(candidateSchema, comparisonSchema, {
    gmSpeedChoiceMinimum: expected.classifiedChanges.gmSpeedChoiceMinimum,
    flyOnlyHover: expected.classifiedChanges.flyOnlyHover,
    unitIdItemId: expected.classifiedChanges.unitIdItemId,
    unitIdLinkedSpellEnd: expected.classifiedChanges.unitIdLinkedSpellEnd,
    casterHealLinkRangeFeet: expected.classifiedChanges.casterHealLinkRangeFeet,
    suppressMovementTraceEffect:
      expected.classifiedChanges.suppressMovementTraceEffect,
    whisperedMessageEffect: expected.classifiedChanges.whisperedMessageEffect,
    targetEffectEscapeAction:
      expected.classifiedChanges.targetEffectEscapeAction,
    canonicalMasteryVariants:
      expected.classifiedChanges.canonicalMasteryVariants,
    bonusActionHealingMovementRider:
      expected.classifiedChanges.bonusActionHealingMovementRider,
    classFeatureIncrementMechanics:
      expected.classifiedChanges.classFeatureIncrementMechanics,
    featRepeatability: expected.classifiedChanges.featRepeatability,
    spellDeathAftermath: expected.classifiedChanges.spellDeathAftermath,
    targetSelectionVisibility:
      expected.classifiedChanges.targetSelectionVisibility,
    authoredConditionalMechanics:
      expected.classifiedChanges.authoredConditionalMechanics,
    creatureTypeProtectionVocabulary:
      expected.classifiedChanges.creatureTypeProtectionVocabulary,
    ongoingMechanicsEnvelope:
      expected.classifiedChanges.ongoingMechanicsEnvelope,
  });
  if (candidate.tag === "invalid") return candidate;
  const comparison = classifyComparisonSchema(
    comparisonSchema,
    expected.classifiedChanges.redundantSubsets,
  );
  const observed = {
    ...candidate.observed,
    redundantSubsets: comparison.observed,
  };
  if (JSON.stringify(observed) !== JSON.stringify(expected.classifiedChanges)) {
    issues.push({
      kind: "schema-delta-evidence-mismatch",
      message: `Observed reachable schema classifications ${JSON.stringify(observed)} do not match the reviewed pointer and node-hash evidence ${JSON.stringify(expected.classifiedChanges)}.`,
    });
  }
  const unauthorized = [...candidate.unauthorized, ...comparison.unauthorized];
  if (unauthorized.length > 0) {
    issues.push({
      kind: "schema-delta-unclassified",
      message: `Reachable schema changes matched a classification shape but not an exact certified pointer and before/after node hash: ${JSON.stringify(unauthorized)}.`,
    });
  }
  return { tag: "classified", candidate, comparison };
}

function appendSchemaGraphRootEvidenceIssues(
  issues: PublicationDeltaVerificationIssue[],
  roots: Extract<ReturnType<typeof schemaGraphPairObservation>, { tag: "ok" }>,
  expected: SchemaGraphDeltaEvidence,
): void {
  if (
    roots.leftRoot !== expected.comparisonNormalizedRootSha256 ||
    roots.rightRoot !== expected.candidateNormalizedRootSha256
  ) {
    issues.push({
      kind: "schema-delta-evidence-mismatch",
      message: `Normalized schema roots (${roots.leftRoot}, ${roots.rightRoot}) do not match the reviewed finite graph evidence.`,
    });
  }
  if (roots.leftRoot !== roots.rightRoot) {
    issues.push({
      kind: "schema-delta-unclassified",
      message: `The schema graph still differs after the finite reviewed transformations; changed publication families: ${roots.changedPublicationFamilies.join(", ")}; first differing region: ${roots.firstDifference}.`,
    });
  }
}

type CompiledSchemaValidator = ReturnType<Ajv2020["compile"]>;
type CompiledSchemaValidators = ReadonlyMap<
  SchemaLabel,
  CompiledSchemaValidator
>;

function compileSchemaPair(
  issues: PublicationDeltaVerificationIssue[],
  schemas: ParsedSchemaPair,
): CompiledSchemaValidators {
  const validators = new Map<SchemaLabel, CompiledSchemaValidator>();
  const documents: ReadonlyArray<readonly [SchemaLabel, SchemaDocument]> = [
    [SCHEMA_LABELS[0], schemas.baseline],
    [SCHEMA_LABELS[1], schemas.candidate],
  ];
  for (const [label, document] of documents) {
    try {
      const validator = new Ajv2020({
        strict: false,
        inlineRefs: false,
        code: { optimize: 0 },
      }).compile(document);
      validators.set(label, validator);
    } catch (error) {
      issues.push({
        kind: "schema-compile-failed",
        message: `${label} failed to compile: ${errorMessage(error)}`,
      });
    }
  }
  return validators;
}

function requiredCrossValidationOutcomes(): SurfacePublicationDeltaCertificate["artifacts"]["schema"]["evidence"]["crossValidation"] {
  return [
    {
      schema: "baseline-schema",
      aggregate: "baseline-aggregate",
      outcome: "accepted",
    },
    {
      schema: "baseline-schema",
      aggregate: "candidate-aggregate",
      outcome: "rejected",
    },
    {
      schema: "candidate-schema",
      aggregate: "baseline-aggregate",
      outcome: "rejected",
    },
    {
      schema: "candidate-schema",
      aggregate: "candidate-aggregate",
      outcome: "accepted",
    },
  ];
}

function compareCrossValidationEvidence(
  issues: PublicationDeltaVerificationIssue[],
  expected: SurfacePublicationDeltaCertificate["artifacts"]["schema"]["evidence"],
): void {
  if (
    JSON.stringify(expected.crossValidation) !==
    JSON.stringify(requiredCrossValidationOutcomes())
  ) {
    issues.push({
      kind: "schema-cross-validation-mismatch",
      message:
        "The certificate cross-validation matrix does not require same-version acceptance and cross-version rejection for both reviewed snapshots.",
    });
  }
}

function validateAggregatePair(
  issues: PublicationDeltaVerificationIssue[],
  validators: CompiledSchemaValidators,
  baselineAggregate: JsonValue,
  candidateAggregate: JsonValue,
  expected: SurfacePublicationDeltaCertificate["artifacts"]["schema"]["evidence"]["crossValidation"],
): void {
  const aggregates = new Map<AggregateLabel, JsonValue>([
    [AGGREGATE_LABELS[0], baselineAggregate],
    [AGGREGATE_LABELS[1], candidateAggregate],
  ]);
  for (const expectation of expected) {
    const validator = validators.get(expectation.schema);
    if (validator === undefined) continue;
    const aggregate = aggregates.get(expectation.aggregate);
    if (aggregate === undefined) continue;
    const observedOutcome = validator(aggregate) ? "accepted" : "rejected";
    if (observedOutcome === expectation.outcome) continue;
    issues.push({
      kind: "schema-validation-failed",
      message: `${expectation.schema}/${expectation.aggregate} was ${observedOutcome}; expected ${expectation.outcome}. AJV evidence: ${JSON.stringify(validator.errors?.slice(0, 3) ?? [])}`,
    });
  }
}

function validateSchemaPair(
  issues: PublicationDeltaVerificationIssue[],
  certificate: SurfacePublicationDeltaCertificate,
  baselineSchema: ParsedArtifact,
  candidateSchema: ParsedArtifact,
  baselineAggregate: ParsedArtifact,
  candidateAggregate: ParsedArtifact,
  comparisonSchema: ParsedArtifact,
): void {
  const schemas = parseSchemaPair(issues, baselineSchema, candidateSchema);
  if (
    schemas === undefined ||
    baselineAggregate.tag === "invalid" ||
    candidateAggregate.tag === "invalid"
  ) {
    return;
  }
  const expected = certificate.artifacts.schema.evidence;
  compareSchemaEvidence(issues, schemas, expected);
  compareSchemaGraphDelta(
    issues,
    comparisonSchema,
    schemas.candidate,
    expected.graphDelta,
  );
  compareCrossValidationEvidence(issues, expected);
  const validators = compileSchemaPair(issues, schemas);
  validateAggregatePair(
    issues,
    validators,
    canonicalizeJson(baselineAggregate.value),
    canonicalizeJson(candidateAggregate.value),
    expected.crossValidation,
  );
}

function verifyArtifactBytes(
  issues: PublicationDeltaVerificationIssue[],
  bytes: ArtifactBytes,
  expected: { readonly byteLength: number; readonly sha256: string },
  hashMismatchKind: "baseline-hash-mismatch" | "candidate-hash-mismatch",
): void {
  if (bytes.tag === "invalid") {
    issues.push({ kind: bytes.kind, message: bytes.message });
    return;
  }
  if (
    bytes.bytes.byteLength !== expected.byteLength ||
    sha256(bytes.bytes) !== expected.sha256
  ) {
    issues.push({
      kind: hashMismatchKind,
      message:
        "Artifact bytes do not match the reviewed certificate length and SHA-256 evidence.",
    });
  }
}

function invalidCertificateResult(
  certificate: Exclude<
    ReturnType<typeof readCertificate>,
    { readonly tag: "ok" }
  >,
): SurfacePublicationDeltaVerificationResult {
  return {
    tag: "invalid",
    issues: [
      {
        kind: certificate.kind,
        message: `Surface publication delta certificate: ${certificate.message}`,
      },
    ],
  };
}

export function verifySurfacePublicationDeltaWithAuthority(
  options: SurfacePublicationDeltaCoreOptions,
): SurfacePublicationDeltaVerificationResult {
  const publicationDir =
    options.publicationDir ??
    join(options.repoRoot, "packages/surface/publication");
  const certificateAuthority = options.certificateAuthority;
  const certificate = readCertificate(
    certificateAuthority.path,
    certificateAuthority.sha256,
  );
  if (certificate.tag === "invalid")
    return invalidCertificateResult(certificate);

  const expected = certificate.value;
  const baselineAggregateBytes = readBaselineArtifact(
    options.repoRoot,
    expected.baselineCommit,
    SURFACE_AGGREGATE_PATH,
  );
  const candidateAggregateBytes = readBytes(
    join(publicationDir, basename(SURFACE_AGGREGATE_PATH)),
    "candidate-unreadable",
  );
  const baselineSchemaBytes = readBaselineArtifact(
    options.repoRoot,
    expected.baselineCommit,
    SURFACE_SCHEMA_PATH,
  );
  const candidateSchemaBytes = readBytes(
    join(publicationDir, basename(SURFACE_SCHEMA_PATH)),
    "candidate-unreadable",
  );
  const comparisonSchemaBytes = readBaselineArtifact(
    options.repoRoot,
    SCHEMA_COMPARISON_COMMIT,
    SURFACE_SCHEMA_PATH,
  );
  const issues: PublicationDeltaVerificationIssue[] = [];
  validateSchemaComparisonAuthority(
    issues,
    options.repoRoot,
    expected,
    comparisonSchemaBytes,
  );
  verifyArtifactBytes(
    issues,
    baselineAggregateBytes,
    expected.artifacts.aggregate.baseline,
    "baseline-hash-mismatch",
  );
  verifyArtifactBytes(
    issues,
    candidateAggregateBytes,
    expected.artifacts.aggregate.candidate,
    "candidate-hash-mismatch",
  );
  verifyArtifactBytes(
    issues,
    baselineSchemaBytes,
    expected.artifacts.schema.baseline,
    "baseline-hash-mismatch",
  );
  verifyArtifactBytes(
    issues,
    candidateSchemaBytes,
    expected.artifacts.schema.candidate,
    "candidate-hash-mismatch",
  );

  const baselineAggregate = parseArtifact(baselineAggregateBytes);
  const candidateAggregate = parseArtifact(candidateAggregateBytes);
  const baselineSchema = parseArtifact(baselineSchemaBytes);
  const candidateSchema = parseArtifact(candidateSchemaBytes);
  const comparisonSchema = parseArtifact(comparisonSchemaBytes);
  compareAggregateSnapshots(
    issues,
    baselineAggregate,
    candidateAggregate,
    expected.artifacts.aggregate.evidence,
    options.candidateAggregateContract,
  );
  validateSchemaPair(
    issues,
    expected,
    baselineSchema,
    candidateSchema,
    baselineAggregate,
    candidateAggregate,
    comparisonSchema,
  );
  return issues.length === 0
    ? { tag: "verified", baselineCommit: expected.baselineCommit }
    : { tag: "invalid", issues };
}

export function describeSurfacePublicationDeltaIssue(
  issue: PublicationDeltaVerificationIssue,
): string {
  return `${issue.kind}: ${issue.message}`;
}
