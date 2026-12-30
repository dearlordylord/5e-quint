import { Match, Option, Result } from "effect";
import { UnitId as UnitIdSchema } from "@dnd/shared/game-facts";
import type {
  ArmorRecord,
  ArmorTemplateRecord,
  AuthoredUnitFacts,
  AuthoredUnitFactsOf,
  MagicEquipmentVariant,
  MasteryRecord,
  ShieldRecord,
  ShieldTemplateRecord,
  Provenance,
  SrdProvenance,
  SrdUnitRecord,
  SpellcastingClassRecord,
  StartingEquipmentChoice,
  UnitRecord,
  WeaponRecord,
  WeaponTemplateRecord,
} from "./types.ts";
import {
  unitMechanicsPath,
  type UnitMechanicsPath,
} from "./mechanics-graph-path.ts";
import type { MushroomCollections } from "./mushroom-collections.ts";
import {
  buildStatBlockCatalog,
  type SrdStatBlockCollection,
  type StatBlockCatalogBuildIssue,
  type SrdStatBlockCatalog,
} from "./stat-block-catalog-core.ts";
import { SRD_PROVENANCE_KIND } from "./srd-provenance.ts";

export type Srd521CollectionProvenance = Pick<SrdProvenance, "kind">;

export type UnitId = UnitRecord["id"];

export type Srd521Provenance = SrdProvenance;

export type Srd521Unit = SrdUnitRecord;

export type SrdUnitCollection = {
  readonly kind: "srdUnitCollection";
  readonly provenance: Srd521CollectionProvenance;
  readonly units: readonly Srd521Unit[];
};

/** Readers of mechanics need only a Unit's facts. Name `UnitRecord` as the entry where a citation is read. */
export type UnitCatalog<Entry = AuthoredUnitFacts> = {
  readonly getUnit: (id: string) => Option.Option<Entry>;
  readonly listUnits: () => readonly Entry[];
  readonly requireUnit: (id: string) => Entry;
};

type MushroomUnit = MushroomCollections["unitCollection"]["units"][number];
type CatalogUnit = UnitRecord | MushroomUnit;

export type InstalledUnit =
  | {
      readonly owner: typeof SRD_PROVENANCE_KIND;
      readonly record: SrdUnitRecord;
    }
  | {
      readonly owner: MushroomCollections["unitCollection"]["provenance"];
      readonly record: MushroomUnit;
    };

export function installedUnitFactsView(
  catalog: UnitCatalog<InstalledUnit>,
): UnitCatalog<AuthoredUnitFacts> {
  return {
    getUnit: (id) => Option.map(catalog.getUnit(id), installedUnitFacts),
    listUnits: () => catalog.listUnits().map(installedUnitFacts),
    requireUnit: (id) => installedUnitFacts(catalog.requireUnit(id)),
  };
}

function installedUnitFacts(entry: InstalledUnit): AuthoredUnitFacts {
  if (entry.owner === "mushroom-playbook") return entry.record;
  const { provenance: _provenance, ...facts } = entry.record;
  return facts;
}

type InstalledRecordLocation = {
  readonly owner: InstalledUnit["owner"];
  readonly family: "unit" | "statBlock";
};

type NonMasteryUnitRecord = Exclude<UnitRecord, MasteryRecord>;

type WeaponMasteryReferenceIssueFields = {
  readonly root: { readonly kind: "unit"; readonly id: UnitId };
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

const WEAPON_MASTERY_REFERENCE_MECHANICS_PATH = unitMechanicsPath([
  { kind: "singleton", role: "recordMechanics" },
  { kind: "singleton", role: "reference" },
]);

function weaponMasteryReferenceIssueFields(
  weapon: WeaponRecord,
): WeaponMasteryReferenceIssueFields {
  return {
    root: { kind: "unit", id: weapon.id },
    mechanicsPath: WEAPON_MASTERY_REFERENCE_MECHANICS_PATH,
    fieldPath: "masteryUnitId",
    masteryUnitId: weapon.masteryUnitId,
  };
}

export function resolveWeaponMasteryReference(
  weapon: WeaponRecord,
  unitCatalog: UnitCatalog,
): Result.Result<
  WeaponMasteryReferenceResolution,
  WeaponMasteryReferenceIssue
> {
  const matches = unitCatalog
    .listUnits()
    .filter((unit) => unit.id === weapon.masteryUnitId);
  const referenced = matches[0];
  if (referenced === undefined) {
    return Result.fail({
      tag: "missing",
      ...weaponMasteryReferenceIssueFields(weapon),
    });
  }
  if (matches.length > 1) {
    return Result.fail({
      tag: "ambiguous",
      ...weaponMasteryReferenceIssueFields(weapon),
      matchCount: matches.length,
    });
  }
  return referenced.kind === "mastery"
    ? Result.succeed({ weapon, mastery: referenced })
    : Result.fail({
        tag: "wrongKind",
        ...weaponMasteryReferenceIssueFields(weapon),
        actualKind: referenced.kind,
      });
}

/** A record that turns a base item into a magic one: "Weapon, +1", say. */
export type MagicTemplateRecord =
  | WeaponTemplateRecord
  | ArmorTemplateRecord
  | ShieldTemplateRecord;

/** A base item a magic template can apply to. */
export type MagicTemplateBaseItemRecord =
  | WeaponRecord
  | ArmorRecord
  | ShieldRecord;

/** A magic template's variant, such as "Weapon, +1", applied to a base item. */
export type MagicTemplateVariantResolution = {
  readonly template: MagicTemplateRecord;
  readonly variant: MagicEquipmentVariant;
};

/** Why a variant id names no single magic template that applies. */
export type MagicVariantIssue =
  | {
      readonly tag: "missing";
      readonly variantId: string;
    }
  | {
      readonly tag: "ambiguous";
      readonly variantId: string;
      readonly matchCount: number;
    }
  | {
      readonly tag: "notApplicable";
      readonly variantId: string;
      readonly templateUnitId: UnitId;
    };

export type MagicTemplateVariantIssue = MagicVariantIssue & {
  readonly itemUnitId: UnitId;
};

/**
 * Find the template variant a variant id names, and check that its template
 * applies to the item. SRD 5.2.1 magic-items.md gives each template's reach:
 * "Weapon, +1, +2, or +3" is "Weapon (Any Simple or Martial)", "Mithral
 * Armor" is "Armor (Any Medium or Heavy, Except Hide Armor)", "Shield, +1,
 * +2, or +3" is "Armor (Shield)". A template for ammunition applies to no
 * weapon; `resolveAmmunitionMagicTemplateVariant` finds its variants.
 */
export function resolveMagicTemplateVariant(input: {
  readonly item: MagicTemplateBaseItemRecord;
  readonly variantId: string;
  readonly unitCatalog: UnitCatalog;
}): Result.Result<MagicTemplateVariantResolution, MagicTemplateVariantIssue> {
  return Result.mapError(
    resolveMagicVariant(input, (template) =>
      magicTemplateApplies(template, input.item),
    ),
    (issue) => ({ ...issue, itemUnitId: input.item.id }),
  );
}

/**
 * Find the ammunition template variant a variant id names. SRD 5.2.1
 * magic-items.md: "Ammunition, +1, +2, or +3" is "Weapon (Any Ammunition)", so
 * its template applies to every kind of ammunition and to no weapon.
 */
export function resolveAmmunitionMagicTemplateVariant(input: {
  readonly variantId: string;
  readonly unitCatalog: UnitCatalog;
}): Result.Result<MagicTemplateVariantResolution, MagicVariantIssue> {
  return resolveMagicVariant(
    input,
    (template) =>
      template.kind === "weapon_template" &&
      template.weaponApplicability.kind === "ammunition",
  );
}

function resolveMagicVariant(
  input: { readonly variantId: string; readonly unitCatalog: UnitCatalog },
  applies: (template: MagicTemplateRecord) => boolean,
): Result.Result<MagicTemplateVariantResolution, MagicVariantIssue> {
  const { variantId } = input;
  const matches = input.unitCatalog
    .listUnits()
    .flatMap((unit): MagicTemplateVariantResolution[] =>
      unit.kind === "weapon_template" ||
      unit.kind === "armor_template" ||
      unit.kind === "shield_template"
        ? unit.variants
            .filter((variant) => variant.id === variantId)
            .map((variant) => ({ template: unit, variant }))
        : [],
    );
  const match = matches[0];
  if (match === undefined) return Result.fail({ tag: "missing", variantId });
  if (matches.length > 1)
    return Result.fail({
      tag: "ambiguous",
      variantId,
      matchCount: matches.length,
    });
  return applies(match.template)
    ? Result.succeed(match)
    : Result.fail({
        tag: "notApplicable",
        variantId,
        templateUnitId: match.template.id,
      });
}

export function magicTemplateVariantIssueMessage(
  issue: MagicTemplateVariantIssue,
): string {
  return issue.tag === "notApplicable"
    ? `Magic variant ${issue.variantId} of ${issue.templateUnitId} doesn't apply to ${issue.itemUnitId}.`
    : `Magic variant ${issue.variantId} on ${issue.itemUnitId} names no single magic template in the Unit catalog.`;
}

export function ammunitionMagicVariantIssueMessage(
  issue: MagicVariantIssue,
): string {
  return issue.tag === "notApplicable"
    ? `Magic variant ${issue.variantId} of ${issue.templateUnitId} doesn't apply to ammunition.`
    : `Magic variant ${issue.variantId} on ammunition names no single magic template in the Unit catalog.`;
}

function magicTemplateApplies(
  template: MagicTemplateRecord,
  item: MagicTemplateBaseItemRecord,
): boolean {
  return Match.value(template).pipe(
    Match.when(
      { kind: "weapon_template" },
      ({ weaponApplicability }) =>
        item.kind === "weapon" &&
        weaponTemplateApplies(weaponApplicability, item),
    ),
    Match.when(
      { kind: "armor_template" },
      ({ armorApplicability: { categories, excludedArmorIds } }) =>
        item.kind === "armor" &&
        categories.includes(item.category) &&
        excludedArmorIds?.includes(item.id) !== true,
    ),
    Match.when({ kind: "shield_template" }, () => item.kind === "shield"),
    Match.exhaustive,
  );
}

function weaponTemplateApplies(
  applicability: WeaponTemplateRecord["weaponApplicability"],
  weapon: WeaponRecord,
): boolean {
  return Match.value(applicability).pipe(
    Match.when({ kind: "any_weapon" }, ({ categories }) =>
      categories.includes(weapon.category),
    ),
    Match.when({ kind: "any_melee_weapon" }, () => weapon.usage === "melee"),
    Match.when({ kind: "ammunition" }, () => false),
    Match.exhaustive,
  );
}

export function inspectWeaponMasteryReferenceGraph(input: {
  readonly weaponRoots: readonly WeaponRecord[];
  readonly unitCatalog: UnitCatalog;
}): WeaponMasteryReferenceGraph {
  const resolutions = input.weaponRoots.map((weapon) => ({
    weapon,
    result: resolveWeaponMasteryReference(weapon, input.unitCatalog),
  }));
  return {
    resolved: resolutions.flatMap(({ result }) =>
      Result.match(result, {
        onFailure: () => [],
        onSuccess: (resolution) => [resolution],
      }),
    ),
    issues: resolutions.flatMap(({ result }) =>
      Result.match(result, {
        onFailure: (issue) => [issue],
        onSuccess: () => [],
      }),
    ),
  };
}

export type AuthoredUnitReferenceResolution = {
  readonly authoredReference: string;
  readonly canonicalUnitId: UnitId;
  readonly unit: UnitRecord;
};

/** Resolve an authored reference without retaining a parallel alias registry. */
export function resolveAuthoredUnitReference(
  authoredReference: string,
  units: readonly UnitRecord[],
): AuthoredUnitReferenceResolution | undefined {
  const exact = units.find((unit) => unit.id === authoredReference);
  if (exact !== undefined) {
    return {
      authoredReference,
      canonicalUnitId: exact.id,
      unit: exact,
    };
  }

  const key = authoredUnitReferenceKey(authoredReference);
  const matches = units.filter(
    (unit) => authoredUnitReferenceKey(unit.id) === key,
  );
  const [match] = matches;
  return matches.length === 1 && match !== undefined
    ? {
        authoredReference,
        canonicalUnitId: match.id,
        unit: match,
      }
    : undefined;
}

function authoredUnitReferenceKey(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\u0027\u2019]/g, "");
}

export type ClassSpellListName = SpellcastingClassRecord["className"];

export type ClassSpellList = {
  readonly cantrips: readonly UnitId[];
  readonly leveled: readonly {
    readonly spellId: UnitId;
    readonly spellLevel: number;
  }[];
};

type SpellcastingClassFacts = Extract<
  AuthoredUnitFactsOf<"class">,
  { readonly spellcasting: unknown }
>;

function isSpellcastingClassRecord<Entry extends AuthoredUnitFacts>(
  unit: Entry,
): unit is Entry & SpellcastingClassFacts {
  return unit.kind === "class" && unit.spellcasting !== undefined;
}

function classSpellListFromRecord(
  classRecord: SpellcastingClassFacts,
): ClassSpellList {
  const spellcasting = classRecord.spellcasting;
  const leveled =
    spellcasting.kind === "wizard_spellcasting_creation"
      ? spellcasting.spellbookAccess.spells
      : spellcasting.preparedAccess.spells;

  return {
    cantrips:
      spellcasting.cantripAccess?.spellIds.map((id) => UnitIdSchema.make(id)) ??
      [],
    leveled: leveled.map((spell) => ({
      ...spell,
      spellId: UnitIdSchema.make(spell.spellId),
    })),
  };
}

export function classSpellListForSpellcastingClassRecord(
  classRecord: SpellcastingClassFacts,
): ClassSpellList {
  return classSpellListFromRecord(classRecord);
}

export function spellcastingClassRecordForClassName<
  Entry extends AuthoredUnitFacts,
>(input: {
  readonly unitLibrary: UnitCatalog<Entry>;
  readonly className: string;
}): (Entry & SpellcastingClassFacts) | undefined {
  return input.unitLibrary
    .listUnits()
    .find(
      (unit): unit is Entry & SpellcastingClassFacts =>
        isSpellcastingClassRecord(unit) && unit.className === input.className,
    );
}

export function classSpellListForClassName(input: {
  readonly unitLibrary: UnitCatalog<AuthoredUnitFacts>;
  readonly className: string;
}): ClassSpellList | undefined {
  const classRecord = spellcastingClassRecordForClassName(input);
  return classRecord === undefined || !isSpellcastingClassRecord(classRecord)
    ? undefined
    : classSpellListFromRecord(classRecord);
}

export function classSpellListPreparedSpellLevel(input: {
  readonly unitLibrary: UnitCatalog<AuthoredUnitFacts>;
  readonly className: string;
  readonly spellId: UnitId;
}): number | undefined {
  return classSpellListForClassName(input)?.leveled.find(
    (spell) => spell.spellId === input.spellId,
  )?.spellLevel;
}

export function allCantripsFromClassSpellList(input: {
  readonly unitLibrary: UnitCatalog<AuthoredUnitFacts>;
  readonly className: string;
  readonly spellIds: readonly UnitId[];
}): boolean {
  const cantrips = new Set(classSpellListForClassName(input)?.cantrips ?? []);
  return input.spellIds.every((spellId) => cantrips.has(spellId));
}

export function allCantripsFromAnyClassSpellList(input: {
  readonly unitLibrary: UnitCatalog<AuthoredUnitFacts>;
  readonly spellIds: readonly UnitId[];
}): boolean {
  return input.spellIds.every((spellId) =>
    input.unitLibrary
      .listUnits()
      .filter(isSpellcastingClassRecord)
      .some((classRecord) =>
        allCantripsFromClassSpellList({
          className: classRecord.className,
          spellIds: [spellId],
          unitLibrary: input.unitLibrary,
        }),
      ),
  );
}

export function allLeveledSpellsFromAnyClassSpellList(input: {
  readonly unitLibrary: UnitCatalog<AuthoredUnitFacts>;
  readonly spells: readonly {
    readonly spellId: UnitId;
    readonly spellLevel: number;
  }[];
}): boolean {
  return input.spells.every((spell) =>
    input.unitLibrary
      .listUnits()
      .filter(isSpellcastingClassRecord)
      .some(
        (classRecord) =>
          classSpellListPreparedSpellLevel({
            className: classRecord.className,
            spellId: spell.spellId,
            unitLibrary: input.unitLibrary,
          }) === spell.spellLevel,
      ),
  );
}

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

export type UnitCatalogBuildResult<
  Entry = UnitRecord,
  Issue = UnitCatalogBuildIssue,
> =
  | { readonly tag: "ok"; readonly catalog: UnitCatalog<Entry> }
  | {
      readonly tag: "invalid";
      readonly issues: readonly Issue[];
    };

export function isSrd521Provenance(
  value: Provenance,
): value is Srd521Provenance {
  return value.kind === SRD_PROVENANCE_KIND;
}

export function isSrd521Unit(unit: UnitRecord): unit is Srd521Unit {
  return isSrd521Provenance(unit.provenance);
}

export function assertSrd521Unit(unit: UnitRecord): Srd521Unit {
  /* v8 ignore start -- @preserve -- callers must establish SRD provenance before invoking this assertion; a non-SRD Unit violates that internal precondition */
  if (!isSrd521Unit(unit)) {
    throw new Error(`Unit is not SRD 5.2.1: ${unit.id}`);
  }
  /* v8 ignore stop -- @preserve */

  return unit;
}

export function defineSrdUnitCollection(input: {
  readonly units: readonly Srd521Unit[];
}): SrdUnitCollection {
  const collection = {
    kind: "srdUnitCollection",
    provenance: { kind: SRD_PROVENANCE_KIND },
    units: input.units,
  } as const satisfies SrdUnitCollection;
  const provenanceIssues = validateSrdUnitCollection(collection);

  if (provenanceIssues.length > 0) {
    throw new Error("SRD Unit collection contains non-SRD provenance");
  }

  return collection;
}

type SrdUnitCatalogInput = {
  readonly collections: readonly SrdUnitCollection[];
  readonly mushroom?: undefined;
};

type MixedUnitCatalogInput = Omit<SrdUnitCatalogInput, "mushroom"> & {
  readonly mushroom: MushroomCollections;
  readonly statBlockCollections: readonly SrdStatBlockCollection[];
};

export type MixedUnitCatalogIssue =
  | UnitCatalogBuildIssue
  | StatBlockCatalogBuildIssue
  | {
      readonly code: "duplicateInstalledRecordId";
      readonly id: string;
      readonly locations: readonly InstalledRecordLocation[];
    }
  | { readonly code: "unsupportedMushroomStatBlockInstallation" };

function mixedCatalogIdentityIssues(
  input: MixedUnitCatalogInput,
  units: readonly InstalledUnit[],
): readonly MixedUnitCatalogIssue[] {
  const locationsById = new Map<string, InstalledRecordLocation[]>();
  function recordLocation(id: string, location: InstalledRecordLocation) {
    const locations = locationsById.get(id);
    if (locations === undefined) locationsById.set(id, [location]);
    else locations.push(location);
  }

  for (const { record, owner } of units) {
    recordLocation(record.id, { owner, family: "unit" });
  }
  for (const collection of input.statBlockCollections) {
    for (const { id } of collection.statBlocks) {
      recordLocation(id, {
        owner: collection.provenance.kind,
        family: "statBlock",
      });
    }
  }
  const mushroomStats = input.mushroom.statBlockCollection;
  for (const { id } of mushroomStats.statBlocks) {
    recordLocation(id, {
      owner: mushroomStats.provenance,
      family: "statBlock",
    });
  }

  const issues: MixedUnitCatalogIssue[] = [];
  for (const [id, locations] of locationsById) {
    if (locations.length > 1) {
      issues.push({ code: "duplicateInstalledRecordId", id, locations });
    }
  }
  if (mushroomStats.statBlocks.length > 0) {
    issues.push({ code: "unsupportedMushroomStatBlockInstallation" });
  }
  return issues;
}

type CatalogUnitLookup = {
  readonly get: (id: UnitId) => CatalogUnit | undefined;
};

function catalogFromEntries<Entry>(
  entries: readonly Entry[],
  unitOf: (entry: Entry) => CatalogUnit,
  issues: UnitCatalogBuildIssue[],
): UnitCatalogBuildResult<Entry> {
  const records = new Map<UnitId, Entry>();
  const spellcastingClassOwners = new Map<
    SpellcastingClassRecord["className"],
    UnitId
  >();
  for (const entry of entries) {
    const unit = unitOf(entry);
    if (records.has(unit.id)) {
      issues.push({ code: "duplicateUnitId", unitId: unit.id });
      continue;
    }
    records.set(unit.id, entry);
    if (unit.kind !== "class" || unit.spellcasting === undefined) continue;
    const existingUnitId = spellcastingClassOwners.get(unit.className);
    if (existingUnitId === undefined) {
      spellcastingClassOwners.set(unit.className, unit.id);
    } else {
      issues.push({
        code: "duplicateSpellcastingClassName",
        className: unit.className,
        unitIds: [existingUnitId, unit.id],
      });
    }
  }
  const lookup: CatalogUnitLookup = {
    get(id) {
      const entry = records.get(id);
      return entry === undefined ? undefined : unitOf(entry);
    },
  };
  for (const entry of entries) {
    const unit = unitOf(entry);
    issues.push(
      ...findUnknownStartingEquipmentRefs(unit, lookup),
      ...findInvalidSubclassChoiceRefs(unit, lookup),
      ...findInvalidSpeciesTraitRefs(unit, lookup),
    );
  }
  // Missing class feature grants are checked by consumers. The catalog can
  // contain a partial class progression with absent higher-level Units.
  if (issues.length > 0) return { tag: "invalid", issues };

  return {
    tag: "ok",
    catalog: {
      getUnit: (id) => Option.fromNullishOr(records.get(UnitIdSchema.make(id))),
      listUnits: () => Array.from(records.values()),
      requireUnit: (id) => records.get(UnitIdSchema.make(id))!,
    },
  };
}

type MixedUnitCatalogBuildResult =
  | (Extract<UnitCatalogBuildResult<InstalledUnit>, { tag: "ok" }> & {
      readonly statBlockCatalog: SrdStatBlockCatalog;
    })
  | Extract<
      UnitCatalogBuildResult<InstalledUnit, MixedUnitCatalogIssue>,
      { tag: "invalid" }
    >;

export function buildUnitCatalog(
  input: MixedUnitCatalogInput,
): MixedUnitCatalogBuildResult;
export function buildUnitCatalog(
  input: SrdUnitCatalogInput,
): UnitCatalogBuildResult;
export function buildUnitCatalog(
  input: SrdUnitCatalogInput | MixedUnitCatalogInput,
): UnitCatalogBuildResult | MixedUnitCatalogBuildResult {
  const srdUnits = input.collections.flatMap(({ units }) => units);
  const issues = input.collections.flatMap(validateSrdUnitCollection);
  if (input.mushroom === undefined) {
    return catalogFromEntries(srdUnits, (unit) => unit, issues);
  }

  const { unitCollection } = input.mushroom;
  const installed: readonly InstalledUnit[] = [
    ...srdUnits.map((record) => ({ owner: SRD_PROVENANCE_KIND, record })),
    ...unitCollection.units.map((record) => ({
      owner: unitCollection.provenance,
      record,
    })),
  ];
  const unitBuild = catalogFromEntries(
    installed,
    ({ record }) => record,
    issues,
  );
  const statBlockBuild = buildStatBlockCatalog({
    collections: input.statBlockCollections,
  });
  const mixedIssues = [
    ...mixedCatalogIdentityIssues(input, installed),
    ...(unitBuild.tag === "invalid" ? unitBuild.issues : []),
    ...(statBlockBuild.tag === "invalid" ? statBlockBuild.issues : []),
  ];
  if (
    mixedIssues.length > 0 ||
    unitBuild.tag === "invalid" ||
    statBlockBuild.tag === "invalid"
  ) {
    return { tag: "invalid", issues: mixedIssues };
  }
  return { ...unitBuild, statBlockCatalog: statBlockBuild.catalog };
}

function findInvalidSpeciesTraitRefs(
  unit: CatalogUnit,
  records: CatalogUnitLookup,
): readonly UnitCatalogBuildIssue[] {
  if (unit.kind !== "species") {
    return [];
  }

  const issues: UnitCatalogBuildIssue[] = [];
  for (const rawTraitUnitId of Object.values(unit.traits)) {
    const traitUnitId = UnitIdSchema.make(rawTraitUnitId);
    const referenced = records.get(traitUnitId);
    if (referenced == null) {
      issues.push({
        code: "unknownUnitReference",
        referringUnitId: unit.id,
        referencedUnitId: traitUnitId,
      });
      continue;
    }
    if (
      referenced.kind === "species_trait" &&
      referenced.species === unit.species
    ) {
      continue;
    }

    issues.push({
      code: "invalidSpeciesTraitReference",
      speciesUnitId: unit.id,
      traitUnitId,
      expectedSpecies: unit.species,
      actualKind: referenced.kind,
      /* v8 ignore next -- @preserve -- only malformed species-trait catalog composition reaches this diagnostic projection */
      ...("species" in referenced ? { actualSpecies: referenced.species } : {}),
    });
  }

  return issues;
}

function findUnknownStartingEquipmentRefs(
  unit: CatalogUnit,
  records: CatalogUnitLookup,
): readonly UnitCatalogBuildIssue[] {
  if (!hasStartingEquipment(unit)) {
    return [];
  }

  return unit.startingEquipment.flatMap((choice) =>
    choice.kind === "item_bundle"
      ? choice.items.flatMap((item) =>
          item.kind === "unit_ref" && records.get(item.unitId) === undefined
            ? [
                {
                  code: "unknownUnitReference",
                  referringUnitId: unit.id,
                  referencedUnitId: item.unitId,
                } satisfies UnitCatalogBuildIssue,
              ]
            : [],
        )
      : [],
  );
}

function hasStartingEquipment(unit: CatalogUnit): unit is CatalogUnit & {
  readonly startingEquipment: readonly StartingEquipmentChoice[];
} {
  return unit.kind === "class" || unit.kind === "background";
}

function findInvalidSubclassChoiceRefs(
  unit: CatalogUnit,
  records: CatalogUnitLookup,
): readonly UnitCatalogBuildIssue[] {
  if (unit.kind !== "class") {
    return [];
  }

  return unit.subclassChoices.flatMap((choice) =>
    choice.options.flatMap(
      (rawSubclassUnitId): readonly UnitCatalogBuildIssue[] => {
        const subclassUnitId = UnitIdSchema.make(rawSubclassUnitId);
        const referenced = records.get(subclassUnitId);
        /* v8 ignore start -- @preserve -- an unresolved subclass id is malformed class-catalog composition */
        if (referenced == null) {
          return [
            {
              code: "unknownUnitReference",
              referringUnitId: unit.id,
              referencedUnitId: subclassUnitId,
            } satisfies UnitCatalogBuildIssue,
          ];
        }
        /* v8 ignore stop -- @preserve */
        if (
          referenced.kind === "subclass" &&
          referenced.className === unit.className
        ) {
          return [];
        }

        return [
          {
            code: "invalidSubclassChoiceReference",
            classUnitId: unit.id,
            subclassUnitId,
            expectedClassName: unit.className,
            actualKind: referenced.kind,
            /* v8 ignore start -- @preserve -- only malformed subclass catalog composition reaches this diagnostic projection */
            ...("className" in referenced
              ? { actualClassName: referenced.className }
              : {}),
            /* v8 ignore stop -- @preserve */
          } satisfies UnitCatalogBuildIssue,
        ];
      },
    ),
  );
}

function validateSrdUnitCollection(
  collection: SrdUnitCollection,
): readonly UnitCatalogBuildIssue[] {
  return collection.units.flatMap((unit) =>
    isSrd521Provenance(unit.provenance)
      ? []
      : [
          {
            code: "mixedProvenance",
            collectionKind: collection.kind,
            expected: collection.provenance,
            actual: unit.provenance,
            unitId: unit.id,
          } satisfies UnitCatalogBuildIssue,
        ],
  );
}
