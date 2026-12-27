import assert from "node:assert/strict";
import { buildUnitCatalog } from "../packages/surface/src/surface/unit-catalog.ts";
import { spellcastingPressureAdmissionEvidence } from "./stat-block-spell-admission-evidence.ts";
import {
  PRE_RESOLUTION_BASELINE_REVISION,
  classifyHistoricalSpellReferences,
  projectSpellReferences,
  readHistoricalSpellReferencePopulation,
  type HistoricalSpellReferencePopulation,
} from "./stat-block-procedure-pressure-history.ts";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { format } from "prettier";

import { decodeStatBlockRecordSync } from "../packages/surface/src/surface/schema.ts";
import { srdStatBlockCollection } from "../packages/surface/src/surface/stat-block-catalog.ts";
import {
  resolveAuthoredUnitReference,
  srdUnitCollection,
} from "../packages/surface/src/surface/unit-catalog.ts";
import type {
  SpellRecord,
  StatBlockRecord,
  StatBlockProcedureEntry,
} from "../packages/surface/src/surface/types.ts";
import {
  analyzeStatBlockProcedurePressure,
  MAX_CAPABILITY_PROPOSALS,
  classifyUnrestrictedStatBlockSpellReferences,
  countUnrestrictedStatBlockSpellReferenceDefinitions,
  STAT_BLOCK_PROCEDURE_PRESSURE_DISPOSITION_KINDS,
  STAT_BLOCK_PROCEDURE_PRESSURE_OCCURRENCE_KINDS,
  type StatBlockProcedurePressureReport,
  type StatBlockSpellReferenceClassification,
  type StatBlockSpellReferenceClassificationSource,
  type StatBlockSpellReferenceDefinitionCounts,
  type StatBlockSpellReferenceDefinitionStatus,
  type StatBlockSpellReferenceProfileStatus,
  type StatBlockProcedurePressureSourceAuthority,
  type StatBlockProcedurePressureWitness,
} from "../packages/battle-runtime/src/stat-block-procedure-pressure.ts";
import {
  discoverSrdStatBlocks,
  SRD_STAT_BLOCK_SOURCE_PATHS,
} from "./srd521-stat-block-parity.ts";

export const STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS = {
  json: "plans/stat-block-procedure-pressure/inventory.json",
  markdownDigest: "plans/stat-block-procedure-pressure/REPORT.sha256",
  optionalMarkdown: "plans/stat-block-procedure-pressure/REPORT.md",
} as const;

export type StatBlockProcedurePressureArtifactIssue =
  | {
      readonly kind: "missingArtifact";
      readonly path: string;
    }
  | {
      readonly kind: "staleArtifact";
      readonly path: string;
    };

export type StatBlockProcedurePressureArtifacts = {
  readonly json: string;
  readonly markdown: string;
};

export type StatBlockSpellReferenceClassificationSummary = {
  readonly total: number;
  readonly distinctDefinitionCount: number;
  readonly unresolvedDefinitionCount: number;
  readonly definitionStatus: Readonly<
    Record<StatBlockSpellReferenceDefinitionStatus, number>
  >;
  readonly profileStatus: Readonly<
    Record<StatBlockSpellReferenceProfileStatus, number>
  >;
  readonly primaryPartition: Readonly<{
    readonly shippedProfiled: number;
    readonly shippedUnprofiled: number;
    readonly unresolved: number;
  }>;
  readonly facets: Readonly<{
    readonly longCasting: number;
    readonly shippedConcentration: number;
  }>;
};

type GeneratedStatBlockProcedurePressureReport =
  StatBlockProcedurePressureReport & {
    readonly spellReferenceClassifications: readonly StatBlockSpellReferenceClassification[];
    readonly preResolutionSpellReferenceClassifications: readonly StatBlockSpellReferenceClassification[];
    readonly spellReferenceClassificationSummaries: Readonly<{
      readonly current: StatBlockSpellReferenceClassificationSummary;
      readonly preResolution: StatBlockSpellReferenceClassificationSummary;
    }>;
  };

type UnitProfileCoverageMatrix = {
  readonly profiles: readonly {
    readonly id: string;
    readonly profileKind: string;
    readonly runtimeOwners: readonly string[];
  }[];
  readonly units: readonly {
    readonly collectionId: string | undefined;
    readonly kind: string;
    readonly unitId: string;
    readonly catalogAdmissionStatus: string | undefined;
    readonly profileIds: readonly string[];
  }[];
};

const UNIT_PROFILE_COVERAGE_MATRIX_PATH =
  "plans/unit-profile-coverage/unit-matrix.json";
const PRE_RESOLUTION_BASELINE_PATH =
  "plans/stat-block-procedure-pressure/pre-resolution-baseline.json";
const PRE_RESOLUTION_BASELINE_CATALOG_SOURCE_PATH =
  "packages/surface/src/surface/unit-catalog.ts" as const;

type PreResolutionBaselineSourceSnapshot = {
  readonly sourcePath: string;
  readonly gitBlob: string;
  readonly sha256: string;
};

type PreResolutionSpellReferenceBaseline = {
  readonly schema: "dnd.stat-block-spell-reference-pre-resolution-baseline.v1";
  readonly provenance: {
    readonly kind: "srd-5.2.1";
    readonly recordedAtRevision: string;
    readonly sourcePaths: readonly string[];
    readonly sourceSnapshots: readonly PreResolutionBaselineSourceSnapshot[];
    readonly catalogSource: PreResolutionBaselineSourceSnapshot;
  };
  readonly rowIds: readonly string[];
  readonly unresolvedRowIds: readonly string[];
  readonly definitionIds: {
    readonly shipped: readonly string[];
    readonly unresolved: readonly string[];
    readonly profiled: readonly string[];
  };
};

export async function buildStatBlockProcedurePressureArtifacts(): Promise<StatBlockProcedurePressureArtifacts> {
  const sourceDiscovery = discoverSrdStatBlocks(
    SRD_STAT_BLOCK_SOURCE_PATHS.map((sourcePath) => ({
      sourcePath,
      contents: readFileSync(join(process.cwd(), sourcePath), "utf8"),
    })),
  );
  if (sourceDiscovery.issues.length > 0) {
    throw new Error(
      `RAW SRD denominator is not complete: ${JSON.stringify(sourceDiscovery.issues)}`,
    );
  }
  const sourceAuthority = procedurePressureSourceAuthority(
    sourceDiscovery.identities,
  );
  const unitCatalog = buildUnitCatalog({ collections: [srdUnitCollection] });
  const isolationChassis = srdStatBlockCollection.statBlocks.find(
    (record) => record.id === "stat_block_goblin_warrior",
  );
  if (unitCatalog.tag !== "ok" || isolationChassis === undefined)
    throw new Error("Pressure verification composition is incomplete.");
  const admissionEvidence = spellcastingPressureAdmissionEvidence({
    unitCatalog: unitCatalog.catalog,
    isolationBase: {
      ...isolationChassis,
      name: "Synthetic Pressure Spellcasting Isolation",
      provenance: {
        kind: "synthetic-test",
        section: "Procedure-isolated admission evidence",
      },
    },
  });
  const pressureReport = analyzeStatBlockProcedurePressure(
    srdStatBlockCollection.statBlocks,
    sourceAuthority,
    admissionEvidence,
  );
  const baseline = readPreResolutionSpellReferenceBaseline();
  const source = statBlockSpellReferenceClassificationSource();
  assertPreResolutionBaselineProvenance(baseline);
  const historical = readHistoricalSpellReferencePopulation((sourcePath) =>
    readGitRevisionFile(PRE_RESOLUTION_BASELINE_REVISION, sourcePath).toString(
      "utf8",
    ),
  );
  const historicalClassification = classifyHistoricalSpellReferences(
    historical,
    baseline.definitionIds.profiled,
  );
  assertHistoricalBaselineMembership(baseline, historicalClassification);
  const spellReferenceClassifications =
    classifyUnrestrictedStatBlockSpellReferences(
      srdStatBlockCollection.statBlocks,
      sourceAuthority,
      source,
    );
  const definitionCounts = countUnrestrictedStatBlockSpellReferenceDefinitions(
    srdStatBlockCollection.statBlocks,
    sourceAuthority,
    source,
  );
  const preResolutionSpellReferenceClassifications =
    historicalClassification.rows;
  const preResolutionDefinitionCounts =
    historicalClassification.definitionCounts;
  const report: GeneratedStatBlockProcedurePressureReport = {
    ...pressureReport,
    spellReferenceClassifications,
    preResolutionSpellReferenceClassifications,
    spellReferenceClassificationSummaries: {
      current: summarizeSpellReferenceClassifications(
        spellReferenceClassifications,
        definitionCounts,
      ),
      preResolution: summarizeSpellReferenceClassifications(
        preResolutionSpellReferenceClassifications,
        preResolutionDefinitionCounts,
      ),
    },
  };
  assertCurrentSpellReferencePopulation({
    records: srdStatBlockCollection.statBlocks,
    currentRows: spellReferenceClassifications,
    definitionCounts,
    source,
  });
  return {
    json: await format(JSON.stringify(report), { parser: "json" }),
    markdown: await format(renderStatBlockProcedurePressureMarkdown(report), {
      parser: "markdown",
    }),
  };
}

function statBlockSpellReferenceClassificationSource(): StatBlockSpellReferenceClassificationSource {
  const definitions = new Map<string, SpellRecord>();
  for (const unit of srdUnitCollection.units) {
    if (unit.kind === "spell") definitions.set(unit.id, unit);
  }
  const matrix = readUnitProfileCoverageMatrix();
  return {
    definitions,
    profiledDefinitionIds: profiledSpellDefinitionIds(matrix),
    resolveUnitReference: (authoredReference) =>
      resolveAuthoredUnitReference(authoredReference, srdUnitCollection.units)
        ?.canonicalUnitId,
  };
}

function readPreResolutionSpellReferenceBaseline(): PreResolutionSpellReferenceBaseline {
  const parsed: unknown = JSON.parse(
    readFileSync(join(process.cwd(), PRE_RESOLUTION_BASELINE_PATH), "utf8"),
  );
  if (!isUnknownRecord(parsed)) {
    throw new Error(
      "Pre-resolution spell-reference baseline must be an object.",
    );
  }
  if (
    parsed.schema !==
    "dnd.stat-block-spell-reference-pre-resolution-baseline.v1"
  ) {
    throw new Error(
      "Pre-resolution spell-reference baseline schema is invalid.",
    );
  }
  if (!isUnknownRecord(parsed.provenance)) {
    throw new Error(
      "Pre-resolution spell-reference baseline provenance is invalid.",
    );
  }
  const provenanceKind = unknownString(parsed.provenance.kind);
  const recordedAtRevision = unknownString(
    parsed.provenance.recordedAtRevision,
  );
  const sourcePaths = readStringArray(
    parsed.provenance.sourcePaths,
    "pre-resolution baseline provenance sourcePaths",
  );
  if (provenanceKind !== "srd-5.2.1" || recordedAtRevision === undefined) {
    throw new Error(
      "Pre-resolution spell-reference baseline provenance is incomplete.",
    );
  }
  if (recordedAtRevision !== PRE_RESOLUTION_BASELINE_REVISION) {
    throw new Error(
      `Pre-resolution spell-reference baseline must be recorded at ${PRE_RESOLUTION_BASELINE_REVISION}.`,
    );
  }
  const sourceSnapshots = readBaselineSourceSnapshots(
    parsed.provenance.sourceSnapshots,
  );
  assertUniqueStrings(
    sourcePaths,
    "pre-resolution baseline provenance sourcePaths",
  );
  if (
    sourcePaths.length !== sourceSnapshots.length ||
    sourcePaths.some(
      (sourcePath, index) => sourcePath !== sourceSnapshots[index]?.sourcePath,
    )
  ) {
    throw new Error(
      "Pre-resolution baseline source paths do not match their pinned source snapshots.",
    );
  }
  const catalogSource = readBaselineSourceSnapshot(
    parsed.provenance.catalogSource,
    "pre-resolution baseline catalogSource",
  );
  if (
    catalogSource.sourcePath !== PRE_RESOLUTION_BASELINE_CATALOG_SOURCE_PATH
  ) {
    throw new Error(
      "Pre-resolution baseline catalogSource does not identify the canonical Unit catalog source.",
    );
  }
  const rowIds = readStringArray(
    parsed.rowIds,
    "pre-resolution baseline rowIds",
  );
  const unresolvedRowIds = readStringArray(
    parsed.unresolvedRowIds,
    "pre-resolution baseline unresolvedRowIds",
  );
  if (!isUnknownRecord(parsed.definitionIds)) {
    throw new Error(
      "Pre-resolution spell-reference baseline definitionIds are invalid.",
    );
  }
  const shipped = readStringArray(
    parsed.definitionIds.shipped,
    "pre-resolution baseline shipped definitionIds",
  );
  const unresolved = readStringArray(
    parsed.definitionIds.unresolved,
    "pre-resolution baseline unresolved definitionIds",
  );
  const profiled = readStringArray(
    parsed.definitionIds.profiled,
    "pre-resolution baseline profiled definitionIds",
  );
  assertUniqueStrings(rowIds, "pre-resolution baseline rowIds");
  assertUniqueStrings(
    unresolvedRowIds,
    "pre-resolution baseline unresolvedRowIds",
  );
  const shippedSet = assertUniqueStrings(
    shipped,
    "pre-resolution baseline shipped definitionIds",
  );
  const unresolvedSet = assertUniqueStrings(
    unresolved,
    "pre-resolution baseline unresolved definitionIds",
  );
  const profiledSet = assertUniqueStrings(
    profiled,
    "pre-resolution baseline profiled definitionIds",
  );
  if ([...shippedSet].some((unitId) => unresolvedSet.has(unitId))) {
    throw new Error(
      "Pre-resolution baseline shipped and unresolved definition memberships overlap.",
    );
  }
  const rowSet = new Set(rowIds);
  if (unresolvedRowIds.some((rowId) => !rowSet.has(rowId))) {
    throw new Error(
      "Pre-resolution baseline unresolved row membership is outside its denominator.",
    );
  }
  if ([...profiledSet].some((unitId) => !shippedSet.has(unitId))) {
    throw new Error(
      "Pre-resolution baseline profiled definitions must be shipped definitions.",
    );
  }
  return {
    schema:
      "dnd.stat-block-spell-reference-pre-resolution-baseline.v1" as const,
    provenance: {
      kind: "srd-5.2.1" as const,
      recordedAtRevision,
      sourcePaths,
      sourceSnapshots,
      catalogSource,
    },
    rowIds,
    unresolvedRowIds,
    definitionIds: { shipped, unresolved, profiled },
  };
}

function readStringArray(value: unknown, label: string): readonly string[] {
  if (
    !Array.isArray(value) ||
    !value.every((item): item is string => typeof item === "string")
  ) {
    throw new Error(`${label} must be an array of strings.`);
  }
  return value;
}

function readBaselineSourceSnapshots(
  value: unknown,
): readonly PreResolutionBaselineSourceSnapshot[] {
  if (!Array.isArray(value)) {
    throw new Error(
      "Pre-resolution baseline provenance sourceSnapshots must be an array.",
    );
  }
  const snapshots = value.map((snapshot, index) =>
    readBaselineSourceSnapshot(
      snapshot,
      `pre-resolution baseline sourceSnapshots row ${String(index + 1)}`,
    ),
  );
  assertUniqueStrings(
    snapshots.map(({ sourcePath }) => sourcePath),
    "pre-resolution baseline sourceSnapshots source paths",
  );
  return snapshots;
}

function readBaselineSourceSnapshot(
  value: unknown,
  label: string,
): PreResolutionBaselineSourceSnapshot {
  if (!isUnknownRecord(value)) {
    throw new Error(`${label} must be an object.`);
  }
  const sourcePath = unknownString(value.sourcePath);
  const gitBlob = unknownString(value.gitBlob);
  const sha256 = unknownString(value.sha256);
  if (
    sourcePath === undefined ||
    gitBlob === undefined ||
    sha256 === undefined
  ) {
    throw new Error(`${label} is incomplete.`);
  }
  if (!/^[0-9a-f]{40}$/.test(gitBlob)) {
    throw new Error(`${label} gitBlob is not a Git object id.`);
  }
  if (!/^[0-9a-f]{64}$/.test(sha256)) {
    throw new Error(`${label} sha256 is not a SHA-256 digest.`);
  }
  return { sourcePath, gitBlob, sha256 };
}

function assertUniqueStrings(
  values: readonly string[],
  label: string,
): Set<string> {
  const unique = new Set(values);
  if (unique.size !== values.length) {
    throw new Error(`${label} must not contain duplicate members.`);
  }
  return unique;
}

function unrestrictedSpellReferenceDefinitionIds(
  records: readonly StatBlockRecord[],
  resolveUnitReference: (authoredReference: string) => string | undefined,
): ReadonlySet<string> {
  const definitionIds = new Set<string>();
  for (const record of records) {
    const sections = [
      record.statBlock.actions,
      record.statBlock.bonusActions,
      record.statBlock.reactions,
      record.statBlock.legendaryActions?.entries,
    ];
    for (const entries of sections) {
      for (const entry of entries ?? []) {
        if (
          entry.kind !== "executable" ||
          entry.procedure.kind !== "spellcasting"
        ) {
          continue;
        }
        for (const group of entry.procedure.groups) {
          for (const reference of group.spells) {
            if (reference.restriction === undefined) {
              definitionIds.add(
                resolveUnitReference(reference.spellId) ?? reference.spellId,
              );
            }
          }
        }
      }
    }
  }
  return definitionIds;
}

function assertPreResolutionBaselineProvenance(
  baseline: PreResolutionSpellReferenceBaseline,
): void {
  const revision = execFileSync(
    "git",
    ["rev-parse", "--verify", `${PRE_RESOLUTION_BASELINE_REVISION}^{commit}`],
    { cwd: process.cwd(), encoding: "utf8" },
  ).trim();
  if (revision !== PRE_RESOLUTION_BASELINE_REVISION) {
    throw new Error(
      `Pinned pre-resolution baseline revision resolved to ${revision}, expected ${PRE_RESOLUTION_BASELINE_REVISION}.`,
    );
  }

  for (const snapshot of baseline.provenance.sourceSnapshots) {
    assertBaselineSourceSnapshot(
      snapshot,
      PRE_RESOLUTION_BASELINE_REVISION,
      "SRD source",
    );
  }
  assertBaselineSourceSnapshot(
    baseline.provenance.catalogSource,
    PRE_RESOLUTION_BASELINE_REVISION,
    "Unit catalog source",
  );
}

function assertBaselineSourceSnapshot(
  snapshot: PreResolutionBaselineSourceSnapshot,
  revision: string,
  label: string,
): void {
  const historicalBytes = readGitRevisionFile(revision, snapshot.sourcePath);
  const historicalSha256 = sha256Bytes(historicalBytes);
  if (historicalSha256 !== snapshot.sha256) {
    throw new Error(
      `${label} ${snapshot.sourcePath} does not match its pinned SHA-256 digest.`,
    );
  }
  const historicalGitBlob = execFileSync(
    "git",
    ["rev-parse", `${revision}:${snapshot.sourcePath}`],
    { cwd: process.cwd(), encoding: "utf8" },
  ).trim();
  if (historicalGitBlob !== snapshot.gitBlob) {
    throw new Error(
      `${label} ${snapshot.sourcePath} does not match its pinned Git blob.`,
    );
  }
}

function readGitRevisionFile(revision: string, sourcePath: string): Buffer {
  try {
    return execFileSync("git", ["show", `${revision}:${sourcePath}`], {
      cwd: process.cwd(),
      maxBuffer: 5_000_000,
    });
  } catch (error) {
    throw new Error(
      `Unable to read pinned Git source ${revision}:${sourcePath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function sha256Bytes(value: Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

function assertStringSetEqual(
  actual: ReadonlySet<string>,
  expected: ReadonlySet<string>,
  label: string,
): void {
  const missing = [...expected].filter((member) => !actual.has(member));
  const extra = [...actual].filter((member) => !expected.has(member));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `${label} differs (missing: ${missing.join(", ")}; extra: ${extra.join(", ")}).`,
    );
  }
}

function assertHistoricalBaselineMembership(
  baseline: PreResolutionSpellReferenceBaseline,
  historical: ReturnType<typeof classifyHistoricalSpellReferences>,
): void {
  assertStringSetEqual(
    historical.shippedDefinitionIds,
    new Set(baseline.definitionIds.shipped),
    "historical pre-resolution shipped definition membership",
  );
  assertStringSetEqual(
    historical.unresolvedDefinitionIds,
    new Set(baseline.definitionIds.unresolved),
    "historical pre-resolution unresolved definition membership",
  );
  assertStringSetEqual(
    assertUniqueStrings(
      historical.rows.map(({ rowId }) => rowId),
      "pre-resolution classification rowIds",
    ),
    new Set(baseline.rowIds),
    "pre-resolution classification row denominator",
  );
  assertStringSetEqual(
    new Set(
      historical.rows
        .filter(({ definitionStatus }) => definitionStatus === "unresolved")
        .map(({ rowId }) => rowId),
    ),
    new Set(baseline.unresolvedRowIds),
    "pinned pre-resolution unresolved row membership",
  );
}

function assertCurrentSpellReferencePopulation(args: {
  readonly records: readonly StatBlockRecord[];
  readonly currentRows: readonly StatBlockSpellReferenceClassification[];
  readonly definitionCounts: StatBlockSpellReferenceDefinitionCounts;
  readonly source: StatBlockSpellReferenceClassificationSource;
}): void {
  const currentRowSet = assertUniqueStrings(
    args.currentRows.map(({ rowId }) => rowId),
    "current spell-reference classification rowIds",
  );
  const projectedReferences = projectSpellReferences(args.records);
  assertStringSetEqual(
    currentRowSet,
    assertUniqueStrings(
      projectedReferences.map(({ rowId }) => rowId),
      "current unrestricted spell-reference slots",
    ),
    "current classification row denominator",
  );
  assertStringSetEqual(
    new Set(
      args.currentRows
        .filter(({ definitionStatus }) => definitionStatus === "unresolved")
        .map(({ rowId }) => rowId),
    ),
    new Set(),
    "current unresolved spell-reference rows",
  );
  const observedDefinitionIds = unrestrictedSpellReferenceDefinitionIds(
    args.records,
    args.source.resolveUnitReference,
  );
  const missingAuthoredDefinitions = [...observedDefinitionIds].filter(
    (definitionId) => !args.source.definitions.has(definitionId),
  );
  if (missingAuthoredDefinitions.length > 0) {
    throw new Error(
      `Current unrestricted spell-reference definitions are absent from the authored catalog: ${missingAuthoredDefinitions.join(", ")}`,
    );
  }
  assert.equal(
    args.definitionCounts.total,
    observedDefinitionIds.size,
    "current distinct definition denominator",
  );
  assert.equal(
    args.definitionCounts.shipped,
    observedDefinitionIds.size,
    "current shipped definition denominator",
  );
  assert.equal(
    args.definitionCounts.unresolved,
    0,
    "current unresolved definition denominator",
  );
}

function profiledSpellDefinitionIds(
  matrix: UnitProfileCoverageMatrix,
): ReadonlySet<string> {
  const profiles = new Map(
    matrix.profiles.map((profile) => [profile.id, profile]),
  );
  return new Set(
    matrix.units
      .filter(
        ({ collectionId, kind }) =>
          collectionId === "srd-5.2.1" && kind === "spell",
      )
      .filter(({ profileIds }) =>
        profileIds.some((profileId) => {
          const profile = profiles.get(profileId);
          if (profile === undefined) return false;
          return (
            profile.profileKind === "spell-invocation" ||
            (profile.profileKind === "table-caller" &&
              profile.runtimeOwners.some((owner) =>
                owner.includes("packages/battle-runtime"),
              ))
          );
        }),
      )
      .map(({ unitId }) => unitId),
  );
}

function readUnitProfileCoverageMatrix(): UnitProfileCoverageMatrix {
  const parsed: unknown = JSON.parse(
    readFileSync(
      join(process.cwd(), UNIT_PROFILE_COVERAGE_MATRIX_PATH),
      "utf8",
    ),
  );
  if (!isUnknownRecord(parsed)) {
    throw new Error("Unit profile coverage matrix must be an object.");
  }
  const profiles = readMatrixProfiles(parsed.profiles);
  const units = readMatrixUnits(parsed.units);
  return { profiles, units };
}

function readMatrixProfiles(
  value: unknown,
): UnitProfileCoverageMatrix["profiles"] {
  if (!Array.isArray(value)) {
    throw new Error("Unit profile coverage matrix profiles must be an array.");
  }
  return value.map((profile, index) => {
    if (!isUnknownRecord(profile)) {
      throw new Error(`Profile row ${String(index + 1)} is not an object.`);
    }
    const id = unknownString(profile.id);
    const profileKind = unknownString(profile.profileKind);
    const runtimeOwners =
      Array.isArray(profile.runtimeOwners) &&
      profile.runtimeOwners.every(
        (owner): owner is string => typeof owner === "string",
      )
        ? profile.runtimeOwners
        : [];
    if (id === undefined || profileKind === undefined) {
      throw new Error(`Profile row ${String(index + 1)} is incomplete.`);
    }
    return { id, profileKind, runtimeOwners };
  });
}

function readMatrixUnits(value: unknown): UnitProfileCoverageMatrix["units"] {
  if (!Array.isArray(value)) {
    throw new Error("Unit profile coverage matrix units must be an array.");
  }
  return value.map((unit, index) => {
    if (!isUnknownRecord(unit)) {
      throw new Error(`Unit row ${String(index + 1)} is not an object.`);
    }
    const collectionId = unknownString(unit.collectionId);
    const kind = unknownString(unit.kind);
    const unitId = unknownString(unit.unitId);
    if (kind === undefined || unitId === undefined) {
      throw new Error(`Unit row ${String(index + 1)} is incomplete.`);
    }
    const catalogAdmission = isUnknownRecord(unit.catalogAdmission)
      ? unknownString(unit.catalogAdmission.status)
      : undefined;
    const claim = isUnknownRecord(unit.claim) ? unit.claim : undefined;
    const profileIds =
      claim !== undefined && Array.isArray(claim.profileIds)
        ? claim.profileIds.filter(
            (profileId): profileId is string => typeof profileId === "string",
          )
        : [];
    return {
      collectionId,
      kind,
      unitId,
      catalogAdmissionStatus: catalogAdmission,
      profileIds,
    };
  });
}

function isUnknownRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unknownString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function summarizeSpellReferenceClassifications(
  rows: readonly StatBlockSpellReferenceClassification[],
  definitionCounts: StatBlockSpellReferenceDefinitionCounts,
): StatBlockSpellReferenceClassificationSummary {
  const count = (
    predicate: (row: StatBlockSpellReferenceClassification) => boolean,
  ): number => rows.filter(predicate).length;
  return {
    total: rows.length,
    distinctDefinitionCount: definitionCounts.total,
    unresolvedDefinitionCount: definitionCounts.unresolved,
    definitionStatus: {
      shipped: count(({ definitionStatus }) => definitionStatus === "shipped"),
      unresolved: count(
        ({ definitionStatus }) => definitionStatus === "unresolved",
      ),
    },
    profileStatus: {
      profiled: count(({ profileStatus }) => profileStatus === "profiled"),
      unprofiled: count(({ profileStatus }) => profileStatus === "unprofiled"),
    },
    primaryPartition: {
      shippedProfiled: count(
        ({ definitionStatus, profileStatus }) =>
          definitionStatus === "shipped" && profileStatus === "profiled",
      ),
      shippedUnprofiled: count(
        ({ definitionStatus, profileStatus }) =>
          definitionStatus === "shipped" && profileStatus === "unprofiled",
      ),
      unresolved: count(
        ({ definitionStatus }) => definitionStatus === "unresolved",
      ),
    },
    facets: {
      longCasting: count(
        ({ castingTimeKind }) =>
          castingTimeKind === "minutes" || castingTimeKind === "hours",
      ),
      shippedConcentration: count(
        ({ definitionStatus, durationKind }) =>
          definitionStatus === "shipped" && durationKind === "concentration",
      ),
    },
  };
}

function procedurePressureSourceAuthority(
  identities: ReturnType<typeof discoverSrdStatBlocks>["identities"],
): StatBlockProcedurePressureSourceAuthority {
  return {
    identities: identities.map(({ name, occurrences }) => {
      const [first, ...remaining] = occurrences;
      if (first === undefined) {
        throw new Error(
          "A discovered SRD identity must own a source occurrence.",
        );
      }
      return {
        name,
        anchors: [first.anchor, ...remaining.map(({ anchor }) => anchor)],
      };
    }),
  };
}

export function checkStatBlockProcedurePressureArtifacts(
  repoRoot: string,
  expected: StatBlockProcedurePressureArtifacts,
): readonly StatBlockProcedurePressureArtifactIssue[] {
  const issues: StatBlockProcedurePressureArtifactIssue[] = [];
  for (const { path, contents } of artifactEntries(repoRoot, expected)) {
    if (!existsSync(path)) {
      issues.push({ kind: "missingArtifact", path });
    } else if (readFileSync(path, "utf8") !== contents) {
      issues.push({ kind: "staleArtifact", path });
    }
  }
  const renderedPath = join(
    repoRoot,
    STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS.optionalMarkdown,
  );
  if (
    existsSync(renderedPath) &&
    readFileSync(renderedPath, "utf8") !== expected.markdown
  ) {
    issues.push({ kind: "staleArtifact", path: renderedPath });
  }
  return issues;
}

export function writeStatBlockProcedurePressureArtifacts(
  repoRoot: string,
  artifacts: StatBlockProcedurePressureArtifacts,
): void {
  for (const { path, contents } of artifactEntries(repoRoot, artifacts)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  const renderedPath = join(
    repoRoot,
    STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS.optionalMarkdown,
  );
  if (existsSync(renderedPath)) writeFileSync(renderedPath, artifacts.markdown);
}

function artifactEntries(
  repoRoot: string,
  artifacts: StatBlockProcedurePressureArtifacts,
): readonly { readonly path: string; readonly contents: string }[] {
  return [
    {
      path: join(repoRoot, STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS.json),
      contents: artifacts.json,
    },
    {
      path: join(
        repoRoot,
        STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS.markdownDigest,
      ),
      contents: `${createHash("sha256").update(artifacts.markdown).digest("hex")}\n`,
    },
  ];
}

function renderStatBlockProcedurePressureMarkdown(
  report: GeneratedStatBlockProcedurePressureReport,
): string {
  const lines = [
    "# Stat Block Procedure Pressure",
    "",
    "> Generated planning evidence. Runtime code must not import this directory. Regenerate with `pnpm generate:stat-block-procedure-pressure`.",
    "",
    `The SRD catalog contributes **${String(report.recordCount)} records** and **${String(report.occurrenceCount)} procedure-bearing occurrences**. The proposed capability leaves are frequency-ranked planning pressure, not a support registry or completion ledger.`,
    "",
    "## Occurrence coverage",
    "",
    "| Occurrence kind | Count |",
    "| --- | ---: |",
    ...STAT_BLOCK_PROCEDURE_PRESSURE_OCCURRENCE_KINDS.map(
      (kind) => `| ${kind} | ${String(report.occurrenceCounts[kind])} |`,
    ),
    "",
    "## Dispositions",
    "",
    "| Disposition | Count |",
    "| --- | ---: |",
    ...STAT_BLOCK_PROCEDURE_PRESSURE_DISPOSITION_KINDS.map(
      (kind) => `| ${kind} | ${String(report.dispositionCounts[kind])} |`,
    ),
    "",
    "## Unrestricted spell-reference classification",
    "",
    "The current catalog join is identity-free: each row carries only its structural row ID, definition/profile status, group kind, source section, cast-level presence, casting-time kind, and duration kind. Authored spell IDs, names, and provenance are consulted at the catalog boundary and are not emitted in this join.",
    "",
    "| Join view | Rows | Definitions | Unresolved definitions | Shipped | Unresolved | Profiled | Unprofiled | Long casting | Shipped Concentration |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...(["current", "preResolution"] as const).map((view) => {
      const summary = report.spellReferenceClassificationSummaries[view];
      return `| ${view} | ${String(summary.total)} | ${String(summary.distinctDefinitionCount)} | ${String(summary.unresolvedDefinitionCount)} | ${String(summary.definitionStatus.shipped)} | ${String(summary.definitionStatus.unresolved)} | ${String(summary.profileStatus.profiled)} | ${String(summary.profileStatus.unprofiled)} | ${String(summary.facets.longCasting)} | ${String(summary.facets.shippedConcentration)} |`;
    }),
    "",
    `The pre-resolution view reconstructs the historical authored reference population and spell metadata at ${PRE_RESOLUTION_BASELINE_REVISION}, checked against the frozen baseline in \`${PRE_RESOLUTION_BASELINE_PATH}\`, used to prove the #418 partition: 286 = 104 shipped/profiled + 111 shipped/unprofiled + 71 unresolved, with 21 long-casting rows and 104 shipped Concentration rows. The current view independently classifies today's authored unrestricted references against today's catalog and profiles. Its row and definition denominators can change when a text-only procedure becomes structured; classification alone does not establish executable admission.`,
    "",
    "## Bounded generic capability proposals",
    "",
    `Pressure score is occurrence count plus distinct Stat Block count. At most ${MAX_CAPABILITY_PROPOSALS} proposals are emitted.`,
    "",
    "| Rank | Occurrence | Surface shape | Failed facts | Occurrences | Records | Pressure | Source examples |",
    "| ---: | --- | --- | --- | ---: | ---: | ---: | --- |",
    ...report.capabilityProposals.map(
      (proposal) =>
        `| ${String(proposal.rank)} | ${proposal.occurrenceKind} | ${escapeTableCell(JSON.stringify(proposal.surfaceShape))} | ${escapeTableCell(proposal.failedFacts.join(", "))} | ${String(proposal.occurrenceCount)} | ${String(proposal.statBlockCount)} | ${String(proposal.pressureScore)} | ${proposal.exampleWitnesses.map(sourceWitnessMarkdown).join(", ")} |`,
    ),
    "",
    "The JSON companion contains every occurrence with a stable structural row ID, its identity-free structural shape, closed disposition, source witness, structural frequency group, and the same bounded proposal ranking. Every group and proposal carries the complete member-row relationship; example witnesses remain a short presentation aid rather than the membership authority.",
    "",
  ];
  return lines.join("\n");
}

function sourceWitnessMarkdown(
  witness: StatBlockProcedurePressureWitness,
): string {
  if (witness.source.kind === "unresolved") {
    return escapeTableCell(witness.statBlockName);
  }
  const lineFragment =
    witness.source.firstLine === witness.source.lastLine
      ? `L${String(witness.source.firstLine)}`
      : `L${String(witness.source.firstLine)}-L${String(witness.source.lastLine)}`;
  return `[${escapeTableCell(witness.statBlockName)}](../../${witness.source.path}#${lineFragment})`;
}

function escapeTableCell(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ");
}

function runSpellReferenceClassificationSelfTest(): void {
  const sourceDiscovery = discoverSrdStatBlocks(
    SRD_STAT_BLOCK_SOURCE_PATHS.map((sourcePath) => ({
      sourcePath,
      contents: readFileSync(join(process.cwd(), sourcePath), "utf8"),
    })),
  );
  if (sourceDiscovery.issues.length > 0) {
    throw new Error(
      `RAW SRD denominator is not complete: ${JSON.stringify(sourceDiscovery.issues)}`,
    );
  }
  const sourceAuthority = procedurePressureSourceAuthority(
    sourceDiscovery.identities,
  );
  const currentSource = statBlockSpellReferenceClassificationSource();
  const baseline = readPreResolutionSpellReferenceBaseline();
  assertPreResolutionBaselineProvenance(baseline);
  const historical = readHistoricalSpellReferencePopulation((sourcePath) =>
    readGitRevisionFile(PRE_RESOLUTION_BASELINE_REVISION, sourcePath).toString(
      "utf8",
    ),
  );
  const classified = classifyHistoricalSpellReferences(
    historical,
    baseline.definitionIds.profiled,
  );
  assertHistoricalBaselineMembership(baseline, classified);
  const baselineSummary = summarizeSpellReferenceClassifications(
    classified.rows,
    classified.definitionCounts,
  );
  assert.deepEqual(baselineSummary, {
    total: 286,
    distinctDefinitionCount: 101,
    unresolvedDefinitionCount: 35,
    definitionStatus: { shipped: 215, unresolved: 71 },
    profileStatus: { profiled: 104, unprofiled: 182 },
    primaryPartition: {
      shippedProfiled: 104,
      shippedUnprofiled: 111,
      unresolved: 71,
    },
    facets: { longCasting: 21, shippedConcentration: 104 },
  });
  const classifyCurrent = (records: readonly StatBlockRecord[]) => {
    const rows = classifyUnrestrictedStatBlockSpellReferences(
      records,
      sourceAuthority,
      currentSource,
    );
    const definitionCounts =
      countUnrestrictedStatBlockSpellReferenceDefinitions(
        records,
        sourceAuthority,
        currentSource,
      );
    assertCurrentSpellReferencePopulation({
      records,
      currentRows: rows,
      definitionCounts,
      source: currentSource,
    });
    return summarizeSpellReferenceClassifications(rows, definitionCounts);
  };
  classifyCurrent(srdStatBlockCollection.statBlocks);
  const unicorn = srdStatBlockCollection.statBlocks.find(
    (record) => record.id === "stat_block_unicorn",
  );
  const firstEntry = unicorn?.statBlock.actions?.[0];
  const secondEntry = unicorn?.statBlock.actions?.[1];
  assert(
    unicorn !== undefined &&
      firstEntry !== undefined &&
      secondEntry !== undefined,
  );
  const spellcastingEntry = (
    spellIds: readonly [string, ...string[]],
    procedureOrdinal: StatBlockProcedureEntry["procedureOrdinal"],
  ) => ({
    kind: "executable",
    procedureOrdinal,
    resourceRefs: { kind: "none" },
    procedure: {
      kind: "spellcasting",
      name: "Synthetic Spellcasting",
      ability: "cha",
      spellSaveDc: { kind: "fixed", dc: 14 },
      groups: [
        {
          kind: "at_will",
          resourceRefs: { kind: "none" },
          spells: [
            { spellId: spellIds[0] },
            ...spellIds.slice(1).map((spellId) => ({ spellId })),
          ],
        },
      ],
    },
  });
  const textOnly: StatBlockProcedureEntry = {
    kind: "textOnly",
    procedureOrdinal: secondEntry.procedureOrdinal,
    resourceRefs: { kind: "none" },
    name: "Synthetic text-only Spellcasting",
    description: "Synthetic unstructured spell reference.",
    reason: "unsupported_action_shape",
  };
  const fixture = decodeStatBlockRecordSync({
    ...unicorn,
    statBlock: {
      ...unicorn.statBlock,
      actions: [
        spellcastingEntry(["detect_magic"], firstEntry.procedureOrdinal),
        textOnly,
      ],
      bonusActions: [textOnly],
      reactions: [textOnly],
      ...(unicorn.statBlock.legendaryActions === undefined
        ? {}
        : {
            legendaryActions: {
              ...unicorn.statBlock.legendaryActions,
              entries: [textOnly],
            },
          }),
    },
  });
  const currentSummary = classifyCurrent([fixture]);
  const promoted = (
    spellIds: readonly [string, ...string[]],
  ): readonly StatBlockRecord[] => [
    decodeStatBlockRecordSync({
      ...fixture,
      statBlock: {
        ...fixture.statBlock,
        actions: [
          spellcastingEntry(["detect_magic"], firstEntry.procedureOrdinal),
          spellcastingEntry(spellIds, secondEntry.procedureOrdinal),
        ],
      },
    }),
  ];
  const promotionSummary = classifyCurrent(promoted(["calm_emotions"]));
  assert.equal(
    promotionSummary.total,
    currentSummary.total + 1,
    "promotion adds a current reference row",
  );
  assert.equal(
    promotionSummary.distinctDefinitionCount,
    currentSummary.distinctDefinitionCount + 1,
    "promotion adds a current definition, not a historical unresolved definition",
  );
  assert.equal(
    promotionSummary.definitionStatus.shipped,
    currentSummary.definitionStatus.shipped + 1,
  );
  const duplicateSummary = classifyCurrent(
    promoted(["calm_emotions", "detect_magic"]),
  );
  assert.equal(
    duplicateSummary.total,
    promotionSummary.total + 1,
    "an existing definition adds only a row",
  );
  assert.equal(
    duplicateSummary.distinctDefinitionCount,
    promotionSummary.distinctDefinitionCount,
  );
  assert.throws(
    () => classifyCurrent(promoted(["synthetic_missing_spell"])),
    /current unresolved spell-reference rows/,
  );
  assert.deepEqual(
    classifyHistoricalSpellReferences(
      historical,
      baseline.definitionIds.profiled,
    ),
    classified,
    "current promotion leaves the historical population unchanged",
  );
  runHistoricalPopulationNegativeControls(historical, baseline);
}

function runHistoricalPopulationNegativeControls(
  historical: HistoricalSpellReferencePopulation,
  baseline: PreResolutionSpellReferenceBaseline,
): void {
  const reference = historical.references[0];
  assert(reference !== undefined);
  const withHistoricalReference = (spellId: string) =>
    classifyHistoricalSpellReferences(
      {
        ...historical,
        references: [...historical.references, { ...reference, spellId }],
      },
      baseline.definitionIds.profiled,
    );
  assert.throws(
    () =>
      assertHistoricalBaselineMembership(
        baseline,
        withHistoricalReference("calm_emotions"),
      ),
    /historical pre-resolution shipped definition membership differs .*extra: calm_emotions/,
  );
  assert.throws(
    () =>
      assertHistoricalBaselineMembership(
        baseline,
        withHistoricalReference("synthetic_missing_spell"),
      ),
    /historical pre-resolution unresolved definition membership differs .*extra: synthetic_missing_spell/,
  );
  assert.throws(
    () =>
      assertHistoricalBaselineMembership(
        { ...baseline, rowIds: baseline.rowIds.slice(1) },
        classifyHistoricalSpellReferences(
          historical,
          baseline.definitionIds.profiled,
        ),
      ),
    /pre-resolution classification row denominator/,
  );
  const snapshot = baseline.provenance.sourceSnapshots[0];
  assert(snapshot !== undefined);
  assert.throws(
    () =>
      assertBaselineSourceSnapshot(
        { ...snapshot, sha256: "0".repeat(64) },
        PRE_RESOLUTION_BASELINE_REVISION,
        "Synthetic historical source corruption",
      ),
    /does not match its pinned SHA-256 digest/,
  );
}

function runSelfTest(): void {
  const fixtureRoot = mkdtempSync(
    join(tmpdir(), "stat-block-procedure-pressure-self-test-"),
  );
  const artifacts = {
    json: "synthetic json\n",
    markdown: "synthetic markdown\n",
  };
  try {
    const missing = checkStatBlockProcedurePressureArtifacts(
      fixtureRoot,
      artifacts,
    );
    if (
      missing.length !== 2 ||
      !missing.every(({ kind }) => kind === "missingArtifact")
    ) {
      throw new Error(
        `Expected two accumulated missing-artifact issues, received ${JSON.stringify(missing)}.`,
      );
    }
    writeStatBlockProcedurePressureArtifacts(fixtureRoot, artifacts);
    const reportDirectory = dirname(
      join(fixtureRoot, STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS.json),
    );
    const digestPath = join(reportDirectory, "REPORT.sha256");
    if (
      !existsSync(digestPath) ||
      existsSync(join(reportDirectory, "REPORT.md")) ||
      readFileSync(digestPath, "utf8") !==
        `${createHash("sha256").update(artifacts.markdown).digest("hex")}\n`
    ) {
      throw new Error(
        "Expected JSON and exact report digest without a generated Markdown file.",
      );
    }
    const renderedPath = join(reportDirectory, "REPORT.md");
    writeFileSync(renderedPath, "stale report\n");
    const staleRendered = checkStatBlockProcedurePressureArtifacts(
      fixtureRoot,
      artifacts,
    );
    if (staleRendered.length !== 1 || staleRendered[0]?.path !== renderedPath) {
      throw new Error(
        "A present rendered report must not silently become stale.",
      );
    }
    writeStatBlockProcedurePressureArtifacts(fixtureRoot, artifacts);
    if (
      checkStatBlockProcedurePressureArtifacts(fixtureRoot, artifacts)
        .length !== 0
    ) {
      throw new Error(
        "Regeneration must repair a stale optional rendered report.",
      );
    }
    rmSync(renderedPath);
    const changedPresentation = checkStatBlockProcedurePressureArtifacts(
      fixtureRoot,
      { ...artifacts, markdown: artifacts.markdown + "changed\n" },
    );
    if (
      changedPresentation.length !== 1 ||
      changedPresentation[0]?.kind !== "staleArtifact" ||
      changedPresentation[0]?.path !== digestPath
    ) {
      throw new Error("A changed report must invalidate its stored digest.");
    }
    const clean = checkStatBlockProcedurePressureArtifacts(
      fixtureRoot,
      artifacts,
    );
    if (clean.length !== 0) {
      throw new Error(
        `Expected clean generated artifacts: ${JSON.stringify(clean)}.`,
      );
    }
    for (const { path } of artifactEntries(fixtureRoot, artifacts)) {
      writeFileSync(path, "stale\n");
    }
    const stale = checkStatBlockProcedurePressureArtifacts(
      fixtureRoot,
      artifacts,
    );
    if (
      stale.length !== 2 ||
      !stale.every(({ kind }) => kind === "staleArtifact")
    ) {
      throw new Error(
        `Expected two accumulated stale-artifact issues, received ${JSON.stringify(stale)}.`,
      );
    }
  } finally {
    rmSync(fixtureRoot, { force: true, recursive: true });
  }
  runSpellReferenceClassificationSelfTest();
  console.log("Stat Block procedure pressure self-test passed.");
}

async function main(): Promise<void> {
  const supportedArguments = new Set([
    "--self-test",
    "--write",
    "--render-report",
  ]);
  const unsupported = process.argv
    .slice(2)
    .filter((argument) => !supportedArguments.has(argument));
  if (unsupported.length > 0) {
    console.error(`Unsupported arguments: ${unsupported.join(", ")}.`);
    process.exitCode = 1;
    return;
  }
  if (process.argv.includes("--self-test")) {
    runSelfTest();
    return;
  }

  const repoRoot = process.cwd();
  const artifacts = await buildStatBlockProcedurePressureArtifacts();
  if (process.argv.includes("--render-report")) {
    process.stdout.write(artifacts.markdown);
    return;
  }
  if (process.argv.includes("--write")) {
    writeStatBlockProcedurePressureArtifacts(repoRoot, artifacts);
    console.log(
      `Wrote ${STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS.json} and ${STAT_BLOCK_PROCEDURE_PRESSURE_ARTIFACT_PATHS.markdownDigest}.`,
    );
    return;
  }

  const issues = checkStatBlockProcedurePressureArtifacts(repoRoot, artifacts);
  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(`${issue.kind}: ${issue.path}`);
    }
    console.error(
      "Run pnpm generate:stat-block-procedure-pressure to refresh the generated planning evidence.",
    );
    process.exitCode = 1;
    return;
  }
  console.log("Stat Block procedure pressure artifacts are current.");
}

if (process.argv[1]?.endsWith("stat-block-procedure-pressure.ts") === true) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
