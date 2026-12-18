import { Option, Result } from "effect";
import type {
  MasteryRecord,
  SpellcastingClassRecord,
  Provenance,
  SrdProvenance,
  SrdUnitRecord,
  UnitRecord,
  WeaponRecord,
} from "./types.ts";
import { type UnitMechanicsPath } from "./mechanics-graph-path.ts";
export type Srd521CollectionProvenance = Pick<SrdProvenance, "kind">;
export type UnitId = UnitRecord["id"];
export type Srd521Provenance = SrdProvenance;
export type Srd521Unit = SrdUnitRecord;
export type SrdUnitCollection = {
  readonly kind: "srdUnitCollection";
  readonly provenance: Srd521CollectionProvenance;
  readonly units: readonly Srd521Unit[];
};
export type UnitCatalog = {
  readonly getUnit: (id: string) => Option.Option<UnitRecord>;
  readonly listUnits: () => readonly UnitRecord[];
  readonly requireUnit: (id: string) => UnitRecord;
};
type NonMasteryUnitRecord = Exclude<UnitRecord, MasteryRecord>;
type WeaponMasteryReferenceIssueFields = {
  readonly root: {
    readonly kind: "unit";
    readonly id: UnitId;
  };
  readonly mechanicsPath: UnitMechanicsPath;
  readonly fieldPath: "masteryUnitId";
  readonly masteryUnitId: UnitId;
};
export type WeaponMasteryReferenceIssue =
  | (WeaponMasteryReferenceIssueFields & {
      readonly tag: "missing";
    })
  | (WeaponMasteryReferenceIssueFields & {
      readonly tag: "ambiguous";
      readonly matchCount: number;
    })
  | (WeaponMasteryReferenceIssueFields & {
      readonly tag: "wrongKind";
      readonly actualKind: NonMasteryUnitRecord["kind"];
    });
export type WeaponMasteryReferenceGraph = {
  readonly resolved: readonly WeaponMasteryReferenceResolution[];
  readonly issues: readonly WeaponMasteryReferenceIssue[];
};
export type WeaponMasteryReferenceResolution = {
  readonly weapon: WeaponRecord;
  readonly mastery: MasteryRecord;
};
export declare function resolveWeaponMasteryReference(
  weapon: WeaponRecord,
  unitCatalog: UnitCatalog,
): Result.Result<WeaponMasteryReferenceResolution, WeaponMasteryReferenceIssue>;
export declare function inspectWeaponMasteryReferenceGraph(input: {
  readonly weaponRoots: readonly WeaponRecord[];
  readonly unitCatalog: UnitCatalog;
}): WeaponMasteryReferenceGraph;
export type AuthoredUnitReferenceResolution = {
  readonly authoredReference: string;
  readonly canonicalUnitId: UnitId;
  readonly unit: UnitRecord;
};
/** Resolve an authored reference without retaining a parallel alias registry. */
export declare function resolveAuthoredUnitReference(
  authoredReference: string,
  units: readonly UnitRecord[],
): AuthoredUnitReferenceResolution | undefined;
export type ClassSpellListName = SpellcastingClassRecord["className"];
export type ClassSpellList = {
  readonly cantrips: readonly UnitId[];
  readonly leveled: readonly {
    readonly spellId: UnitId;
    readonly spellLevel: number;
  }[];
};
export declare function classSpellListForSpellcastingClassRecord(
  classRecord: SpellcastingClassRecord,
): ClassSpellList;
export declare function spellcastingClassRecordForClassName(input: {
  readonly unitLibrary: UnitCatalog;
  readonly className: string;
}): SpellcastingClassRecord | undefined;
export declare function classSpellListForClassName(input: {
  readonly unitLibrary: UnitCatalog;
  readonly className: string;
}): ClassSpellList | undefined;
export declare function classSpellListPreparedSpellLevel(input: {
  readonly unitLibrary: UnitCatalog;
  readonly className: string;
  readonly spellId: UnitId;
}): number | undefined;
export declare function allCantripsFromClassSpellList(input: {
  readonly unitLibrary: UnitCatalog;
  readonly className: string;
  readonly spellIds: readonly UnitId[];
}): boolean;
export declare function allCantripsFromAnyClassSpellList(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellIds: readonly UnitId[];
}): boolean;
export declare function allLeveledSpellsFromAnyClassSpellList(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spells: readonly {
    readonly spellId: UnitId;
    readonly spellLevel: number;
  }[];
}): boolean;
export type UnitCatalogBuildIssue =
  | {
      readonly code: "duplicateUnitId";
      readonly unitId: UnitId;
    }
  | {
      readonly code: "duplicateSpellcastingClassName";
      readonly className: SpellcastingClassRecord["className"];
      readonly unitIds: readonly [UnitId, UnitId];
    }
  | {
      readonly code: "mixedProvenance";
      readonly collectionKind: SrdUnitCollection["kind"];
      readonly expected: Srd521CollectionProvenance;
      readonly actual: Provenance;
      readonly unitId: UnitId;
    }
  | {
      readonly code: "unknownUnitReference";
      readonly referringUnitId: UnitId;
      readonly referencedUnitId: UnitId;
    }
  | {
      readonly code: "invalidSubclassChoiceReference";
      readonly classUnitId: UnitId;
      readonly subclassUnitId: UnitId;
      readonly expectedClassName: string;
      readonly actualKind: UnitRecord["kind"];
      readonly actualClassName?: string;
    }
  | {
      readonly code: "invalidSpeciesTraitReference";
      readonly speciesUnitId: UnitId;
      readonly traitUnitId: UnitId;
      readonly expectedSpecies: string;
      readonly actualKind: UnitRecord["kind"];
      readonly actualSpecies?: string;
    };
export type UnitCatalogBuildResult =
  | {
      readonly tag: "ok";
      readonly catalog: UnitCatalog;
    }
  | {
      readonly tag: "invalid";
      readonly issues: readonly UnitCatalogBuildIssue[];
    };
export declare function isSrd521Provenance(
  value: Provenance,
): value is Srd521Provenance;
export declare function isSrd521Unit(unit: UnitRecord): unit is Srd521Unit;
export declare function assertSrd521Unit(unit: UnitRecord): Srd521Unit;
export declare function defineSrdUnitCollection(input: {
  readonly units: readonly Srd521Unit[];
}): SrdUnitCollection;
export declare function buildUnitCatalog(input: {
  readonly collections: readonly SrdUnitCollection[];
}): UnitCatalogBuildResult;
export {};
