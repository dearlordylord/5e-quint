import { Option, Result } from "effect";

import {
  decodePortableSrdSurface,
  decodePortableSrdSurfaceText,
  type PortableSrdSurfaceDecodeResult,
  type PortableSrdSurfaceIssue,
} from "./portable-surface.ts";
import type { MushroomCollections } from "./mushroom-collections.ts";
import type { PublishedSrdSurface, SrdSurface } from "./schema.ts";
import { SRD_PROVENANCE_KIND } from "./srd-provenance.ts";
import {
  buildStatBlockCatalog,
  type SrdStatBlockCollection,
  type StatBlockCatalog,
} from "./stat-block-catalog.ts";
import type { SrdStatBlockRecord } from "./stat-block-types.ts";
import {
  collectSurfaceUnitAuthoredRelations,
  type SurfaceAuthoredRelation,
} from "./surface-relations.ts";
import type { AuthoredUnitFacts, SrdUnitRecord, UnitRecord } from "./types.ts";
import type {
  StatBlockMechanicsPath as SurfaceStatBlockMechanicsPath,
  UnitMechanicsPath as SurfaceUnitMechanicsPath,
} from "./mechanics-graph-path.ts";
import type {
  StatBlockMechanicsAdmissionIssueDraft,
  StatBlockMechanicsAdmissionResult,
  SurfaceMechanicsAdmission,
  UnitMechanicsAdmissionIssueDraft,
  UnitMechanicsAdmissionResult,
} from "./mechanics-admission.ts";
import {
  buildUnitCatalog,
  type InstalledUnit,
  type MixedUnitCatalogIssue,
  type SrdUnitCollection,
  type UnitCatalog,
  type UnitCatalogBuildIssue,
} from "./unit-catalog.ts";

/** A typed identity root for a mechanics issue. */
export type SurfaceAuthoredRecordRoot =
  | { readonly kind: "unit"; readonly id: SrdUnitRecord["id"] }
  | { readonly kind: "statBlock"; readonly id: SrdStatBlockRecord["id"] };

export type SurfaceCatalogDecodeIssue<CatalogIssue = UnitCatalogBuildIssue> =
  | {
      readonly kind: "portable-surface";
      readonly issue: PortableSrdSurfaceIssue;
    }
  | {
      readonly kind: "unit-catalog";
      readonly issue: CatalogIssue;
    };

export type SurfaceCatalogInstallIssue<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath =
    SurfaceStatBlockMechanicsPath,
  CatalogIssue = UnitCatalogBuildIssue,
> =
  | {
      readonly phase: "decode";
      readonly issue: SurfaceCatalogDecodeIssue<CatalogIssue>;
    }
  | ({
      readonly phase: "admission";
      readonly root: Extract<SurfaceAuthoredRecordRoot, { kind: "unit" }>;
    } & UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>)
  | ({
      readonly phase: "admission";
      readonly root: Extract<SurfaceAuthoredRecordRoot, { kind: "statBlock" }>;
    } & StatBlockMechanicsAdmissionIssueDraft<StatBlockMechanicsPath>);

/** The only executable state exposed after a successful installation. */
export type InstalledSrdSurfaceCatalog<Entry = UnitRecord> = {
  readonly unitCatalog: UnitCatalog<Entry>;
  readonly statBlockCatalog: StatBlockCatalog;
};

export type SurfaceCatalogInstallResult<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath =
    SurfaceStatBlockMechanicsPath,
  Entry = UnitRecord,
  CatalogIssue = UnitCatalogBuildIssue,
> =
  | {
      readonly tag: "accepted";
      readonly catalog: InstalledSrdSurfaceCatalog<Entry>;
    }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [
        SurfaceCatalogInstallIssue<
          UnitMechanicsPath,
          StatBlockMechanicsPath,
          CatalogIssue
        >,
        ...SurfaceCatalogInstallIssue<
          UnitMechanicsPath,
          StatBlockMechanicsPath,
          CatalogIssue
        >[],
      ];
    };

export type InstallSrdSurfaceInput<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath =
    SurfaceStatBlockMechanicsPath,
> = {
  readonly raw: unknown;
  readonly mechanicsAdmission: SurfaceMechanicsAdmission<
    UnitMechanicsPath,
    StatBlockMechanicsPath
  >;
  /** A collection installs only together with its owner's admission. */
  readonly mushroom?: undefined;
};

export type InstallSrdSurfaceTextInput<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath = SurfaceUnitMechanicsPath,
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath =
    SurfaceStatBlockMechanicsPath,
> = {
  readonly text: string;
  readonly mechanicsAdmission: SurfaceMechanicsAdmission<
    UnitMechanicsPath,
    StatBlockMechanicsPath
  >;
};

export type InstalledFactsReaders = {
  readonly getUnit: UnitCatalog<AuthoredUnitFacts>["getUnit"];
  readonly getStatBlock: StatBlockCatalog["getStatBlock"];
};

export type InstalledUnitAdmissionInput = {
  readonly unitId: AuthoredUnitFacts["id"];
  readonly installed: InstalledFactsReaders;
};

type MixedSurfaceInput<
  U extends SurfaceUnitMechanicsPath,
  S extends SurfaceStatBlockMechanicsPath,
> = Omit<InstallSrdSurfaceInput<U, S>, "mushroom"> & {
  readonly mushroom: MushroomCollections;
  readonly admitCollectionUnit: (
    input: InstalledUnitAdmissionInput,
  ) => UnitMechanicsAdmissionResult<U>;
};

/** A collection Unit depends on a record that neither source installs. */
type DanglingCollectionDependency = {
  readonly code: "danglingCollectionDependency";
  readonly unitId: AuthoredUnitFacts["id"];
  readonly fieldPath: string;
  readonly targetKind: SurfaceAuthoredRelation["targetKind"];
  readonly targetId: SurfaceAuthoredRelation["targetRecordId"];
};

export type MixedSurfaceCatalogIssue =
  | MixedUnitCatalogIssue
  | DanglingCollectionDependency;

/**
 * Decode, structurally validate, statically admit, and install one Surface.
 *
 * The catalog builders and admission checks operate on call-local values. A
 * rejected portable decode reports its own issues, since no record is safe to
 * check further. After it, a rejected result contains every independently
 * discovered issue. No rejection exposes a catalog or other partial state.
 */
export function installSrdSurface<
  U extends SurfaceUnitMechanicsPath,
  S extends SurfaceStatBlockMechanicsPath,
>(
  input: MixedSurfaceInput<U, S>,
): SurfaceCatalogInstallResult<U, S, InstalledUnit, MixedSurfaceCatalogIssue>;
export function installSrdSurface<
  U extends SurfaceUnitMechanicsPath,
  S extends SurfaceStatBlockMechanicsPath,
>(input: InstallSrdSurfaceInput<U, S>): SurfaceCatalogInstallResult<U, S>;
export function installSrdSurface<
  U extends SurfaceUnitMechanicsPath,
  S extends SurfaceStatBlockMechanicsPath,
>(
  input: InstallSrdSurfaceInput<U, S> | MixedSurfaceInput<U, S>,
): SurfaceCatalogInstallResult<
  U,
  S,
  UnitRecord | InstalledUnit,
  MixedSurfaceCatalogIssue
> {
  const decode = () => decodePortableSrdSurface(input.raw);
  if (input.mushroom !== undefined) {
    const { mushroom, admitCollectionUnit } = input;
    return installSrdSurfaceFromPortableDecode(
      decode,
      input.mechanicsAdmission,
      (units, statBlocks) => {
        const result = buildUnitCatalog({
          collections: [units],
          mushroom,
          statBlockCollections: [statBlocks],
        });
        if (result.tag === "invalid") return result;
        return {
          tag: "ok",
          catalog: {
            unitCatalog: result.catalog,
            statBlockCatalog: result.statBlockCatalog,
          },
        };
      },
      (units, statBlocks) =>
        collectionUnitIssues(
          mushroom.unitCollection.units,
          units,
          statBlocks,
          admitCollectionUnit,
        ),
    );
  }
  return installSrdSurfaceFromPortableDecode(
    decode,
    input.mechanicsAdmission,
    buildCanonicalCatalog,
  );
}

/** Text entrypoint for the same atomic install operation. */
export function installSrdSurfaceText<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath,
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath,
>(
  input: InstallSrdSurfaceTextInput<UnitMechanicsPath, StatBlockMechanicsPath>,
): SurfaceCatalogInstallResult<UnitMechanicsPath, StatBlockMechanicsPath> {
  return installSrdSurfaceFromPortableDecode(
    () => decodePortableSrdSurfaceText(input.text),
    input.mechanicsAdmission,
    buildCanonicalCatalog,
  );
}

/**
 * Check every collection root, even when the catalog build failed. A root, and
 * a link from one root to another, reads what the collection wrote, so an id
 * shared with an SRD record cannot put that record's mechanics in its place.
 */
function collectionUnitIssues<U extends SurfaceUnitMechanicsPath>(
  roots: MushroomCollections["unitCollection"]["units"],
  { units }: SrdUnitCollection,
  { statBlocks }: SrdStatBlockCollection,
  admitCollectionUnit: MixedSurfaceInput<
    U,
    SurfaceStatBlockMechanicsPath
  >["admitCollectionUnit"],
): readonly SurfaceCatalogInstallIssue<U, never, MixedSurfaceCatalogIssue>[] {
  const unitFacts = new Map<string, AuthoredUnitFacts>();
  for (const { provenance: _provenance, ...facts } of units) {
    unitFacts.set(facts.id, facts);
  }
  for (const root of roots) unitFacts.set(root.id, root);
  const statBlocksById = new Map<string, SrdStatBlockRecord>(
    statBlocks.map((statBlock) => [statBlock.id, statBlock]),
  );
  return roots.flatMap((root) => {
    const installed: InstalledFactsReaders = {
      getUnit: (id) =>
        Option.fromNullishOr(id === root.id ? root : unitFacts.get(id)),
      getStatBlock: (id) => Option.fromNullishOr(statBlocksById.get(id)),
    };
    return [
      ...danglingCollectionDependencies(root, installed).map((issue) => ({
        phase: "decode" as const,
        issue: { kind: "unit-catalog" as const, issue },
      })),
      ...unitAdmissionIssues(
        admitCollectionUnit({ unitId: root.id, installed }),
        { kind: "unit", id: root.id },
      ),
    ];
  });
}

function danglingCollectionDependencies(
  root: AuthoredUnitFacts,
  installed: InstalledFactsReaders,
): readonly DanglingCollectionDependency[] {
  // Collection decoding already walked this record's schema roles, and every
  // link role accepts only the trimmed, non-empty text a record id needs.
  const relations = Result.getOrThrow(
    collectSurfaceUnitAuthoredRelations(root),
  );
  return relations.flatMap((relation) =>
    relation.relationKind === "reference" ||
    (relation.targetKind === "unit"
      ? Option.isSome(installed.getUnit(relation.targetRecordId))
      : Option.isSome(installed.getStatBlock(relation.targetRecordId)))
      ? []
      : [
          {
            code: "danglingCollectionDependency" as const,
            unitId: root.id,
            fieldPath: relation.fieldPath,
            targetKind: relation.targetKind,
            targetId: relation.targetRecordId,
          },
        ],
  );
}

type InstalledCatalogBuild<Entry, Issue> =
  | { readonly tag: "ok"; readonly catalog: InstalledSrdSurfaceCatalog<Entry> }
  | { readonly tag: "invalid"; readonly issues: readonly Issue[] };

function buildCanonicalCatalog(
  units: SrdUnitCollection,
  statBlocks: SrdStatBlockCollection,
): InstalledCatalogBuild<UnitRecord, UnitCatalogBuildIssue> {
  const unitBuild = buildUnitCatalog({ collections: [units] });
  const statBlockBuild = buildStatBlockCatalog({ collections: [statBlocks] });
  if (unitBuild.tag === "invalid") return unitBuild;
  /* v8 ignore start -- @preserve -- accepted portable decode proves every Stat Block builder invariant because canonicalSurface only removes rulesExcerpt */
  if (statBlockBuild.tag === "invalid") {
    throw new Error("Stat Block catalog builder changed after portable decode");
  }
  /* v8 ignore stop */
  return {
    tag: "ok",
    catalog: {
      unitCatalog: unitBuild.catalog,
      statBlockCatalog: statBlockBuild.catalog,
    },
  };
}

function installSrdSurfaceFromPortableDecode<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath,
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath,
  Entry,
  CatalogIssue,
>(
  decode: () => PortableSrdSurfaceDecodeResult,
  mechanicsAdmission: SurfaceMechanicsAdmission<
    UnitMechanicsPath,
    StatBlockMechanicsPath
  >,
  buildCatalog: (
    units: SrdUnitCollection,
    statBlocks: SrdStatBlockCollection,
  ) => InstalledCatalogBuild<Entry, CatalogIssue>,
  checkCollectionUnits?: (
    units: SrdUnitCollection,
    statBlocks: SrdStatBlockCollection,
  ) => readonly SurfaceCatalogInstallIssue<
    UnitMechanicsPath,
    never,
    CatalogIssue
  >[],
): SurfaceCatalogInstallResult<
  UnitMechanicsPath,
  StatBlockMechanicsPath,
  Entry,
  CatalogIssue
> {
  const decoded = decode();
  if (decoded.tag === "rejected") {
    return {
      tag: "rejected",
      issues: mapNonEmpty(decoded.issues, (issue) => ({
        phase: "decode" as const,
        issue: { kind: "portable-surface" as const, issue },
      })),
    };
  }

  const surface = canonicalSurface(decoded.surface);
  const unitCollection = srdUnitCollection(surface);
  const statBlockCollection = srdStatBlockCollection(surface);
  const built = buildCatalog(unitCollection, statBlockCollection);

  const decodeIssues: SurfaceCatalogInstallIssue<
    UnitMechanicsPath,
    StatBlockMechanicsPath,
    CatalogIssue
  >[] = [
    ...(built.tag === "invalid"
      ? built.issues.map((issue) => ({
          phase: "decode" as const,
          issue: { kind: "unit-catalog" as const, issue },
        }))
      : []),
  ];

  const admissionIssues: SurfaceCatalogInstallIssue<
    UnitMechanicsPath,
    StatBlockMechanicsPath,
    CatalogIssue
  >[] = [
    ...surface.units.flatMap((unit) =>
      unitAdmissionIssues(mechanicsAdmission.admitUnit({ unit, surface }), {
        kind: "unit",
        id: unit.id,
      }),
    ),
    ...surface.statBlocks.flatMap((statBlock) =>
      statBlockAdmissionIssues(
        mechanicsAdmission.admitStatBlock({ statBlock, surface }),
        { kind: "statBlock", id: statBlock.id },
      ),
    ),
    ...(checkCollectionUnits?.(unitCollection, statBlockCollection) ?? []),
  ];

  const [firstIssue, ...remainingIssues] = [
    ...decodeIssues,
    ...admissionIssues,
  ];
  if (firstIssue !== undefined) {
    return { tag: "rejected", issues: [firstIssue, ...remainingIssues] };
  }

  /* v8 ignore start -- @preserve -- empty projected decode issues prove the catalog build succeeded */
  if (built.tag !== "ok") {
    throw new Error("Catalog install builders changed after issue projection");
  }
  /* v8 ignore stop */

  return { tag: "accepted", catalog: built.catalog };
}

function unitAdmissionIssues<
  UnitMechanicsPath extends SurfaceUnitMechanicsPath,
>(
  result: UnitMechanicsAdmissionResult<UnitMechanicsPath>,
  root: Extract<SurfaceAuthoredRecordRoot, { kind: "unit" }>,
): readonly Extract<
  SurfaceCatalogInstallIssue<UnitMechanicsPath, never>,
  { phase: "admission" }
>[] {
  return result.tag === "rejected"
    ? result.issues.map((issue) => ({
        phase: "admission" as const,
        root,
        ...issue,
      }))
    : [];
}

function statBlockAdmissionIssues<
  StatBlockMechanicsPath extends SurfaceStatBlockMechanicsPath,
>(
  result: StatBlockMechanicsAdmissionResult<StatBlockMechanicsPath>,
  root: Extract<SurfaceAuthoredRecordRoot, { kind: "statBlock" }>,
): readonly Extract<
  SurfaceCatalogInstallIssue<never, StatBlockMechanicsPath>,
  { phase: "admission" }
>[] {
  return result.tag === "rejected"
    ? result.issues.map((issue) => ({
        phase: "admission" as const,
        root,
        ...issue,
      }))
    : [];
}

function srdUnitCollection(surface: SrdSurface): SrdUnitCollection {
  return {
    kind: "srdUnitCollection",
    provenance: { kind: SRD_PROVENANCE_KIND },
    units: surface.units,
  };
}

function srdStatBlockCollection(surface: SrdSurface): SrdStatBlockCollection {
  return {
    kind: "srdStatBlockCollection",
    provenance: { kind: SRD_PROVENANCE_KIND },
    statBlocks: surface.statBlocks,
  };
}

function canonicalSurface(published: PublishedSrdSurface): SrdSurface {
  return {
    kind: "srd-5.2.1-surface-catalog",
    units: mapNonEmpty(published.units, withoutRulesExcerpt),
    statBlocks: mapNonEmpty(published.statBlocks, withoutRulesExcerpt),
  };
}

type WithoutRulesExcerpt<T> = T extends {
  readonly rulesExcerpt: string;
}
  ? Omit<T, "rulesExcerpt">
  : never;

function withoutRulesExcerpt<T extends { readonly rulesExcerpt: string }>(
  record: T,
): WithoutRulesExcerpt<T> {
  const { rulesExcerpt: _rulesExcerpt, ...canonical } = record;
  // Portable decoding proved the record shape; removing its derived
  // publication field leaves the corresponding canonical record variant.
  return canonical as WithoutRulesExcerpt<T>;
}

function mapNonEmpty<T, U>(
  values: readonly [T, ...T[]],
  map: (value: T) => U,
): readonly [U, ...U[]] {
  const [first, ...rest] = values;
  return [map(first), ...rest.map(map)];
}
