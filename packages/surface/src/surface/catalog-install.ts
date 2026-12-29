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
  installedUnitFactsView,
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
> = InstallSrdSurfaceInput<U, S> & {
  readonly mushroom: MushroomCollections;
  readonly admitCollectionUnit: (
    input: InstalledUnitAdmissionInput,
  ) => UnitMechanicsAdmissionResult<U>;
};

/**
 * Decode, structurally validate, statically admit, and install one Surface.
 *
 * The catalog builders and admission checks operate on call-local values. A
 * rejected result contains every independently discovered issue and exposes
 * no catalog or other partial installation state.
 */
export function installSrdSurface<
  U extends SurfaceUnitMechanicsPath,
  S extends SurfaceStatBlockMechanicsPath,
>(
  input: MixedSurfaceInput<U, S>,
): SurfaceCatalogInstallResult<U, S, InstalledUnit, MixedUnitCatalogIssue>;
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
  MixedUnitCatalogIssue
> {
  const decode = () => decodePortableSrdSurface(input.raw);
  if ("mushroom" in input) {
    return installSrdSurfaceFromPortableDecode(
      decode,
      input.mechanicsAdmission,
      (units, statBlocks) => {
        const result = buildUnitCatalog({
          collections: [units],
          mushroom: input.mushroom,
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
      (units, statBlocks) => {
        const installed = {
          getUnit: installedUnitFactsView(units).getUnit,
          getStatBlock: statBlocks.getStatBlock,
        };
        return units
          .listUnits()
          .flatMap(({ owner, record }) =>
            owner === SRD_PROVENANCE_KIND
              ? []
              : unitAdmissionIssues(
                  input.admitCollectionUnit({ unitId: record.id, installed }),
                  { kind: "unit", id: record.id },
                ),
          );
      },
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
  admitCollectionUnits?: (
    units: UnitCatalog<Entry>,
    statBlocks: StatBlockCatalog,
  ) => readonly Extract<
    SurfaceCatalogInstallIssue<UnitMechanicsPath, never>,
    { phase: "admission" }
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
    ...(admitCollectionUnits !== undefined && built.tag === "ok"
      ? admitCollectionUnits(
          built.catalog.unitCatalog,
          built.catalog.statBlockCatalog,
        )
      : []),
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
