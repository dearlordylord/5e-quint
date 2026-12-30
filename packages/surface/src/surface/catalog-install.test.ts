import { readFileSync } from "node:fs";

import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";

import armorChainMailInput from "../../content/armor_chain_mail.json";
import goblinWarriorInput from "../../content/stat_block_goblin_warrior.json";
import mushroomPublication from "../../fixtures/hit-dice-relation.surface.json";
import { statBlockId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import {
  installSrdSurface,
  installSrdSurfaceText,
  type MixedSurfaceCatalogIssue,
  type SurfaceCatalogInstallResult,
} from "./catalog-install.ts";
import type {
  SurfaceMechanicsAdmission,
  UnitMechanicsAdmissionResult,
} from "./mechanics-admission.ts";
import { decodeMushroomCollections } from "./mushroom-collections.ts";
import {
  statBlockMechanicsPath,
  unitMechanicsPath,
  type StatBlockMechanicsPath,
  type UnitMechanicsPath,
} from "./mechanics-graph-path.ts";
import type { InstalledUnit } from "./unit-catalog.ts";

const publishedUnit = {
  ...armorChainMailInput,
  rulesExcerpt: "Synthetic test excerpt for one authored Unit.",
};
const publishedStatBlock = {
  ...goblinWarriorInput,
  rulesExcerpt: "Synthetic test excerpt for one authored Stat Block.",
};
const goblinWarriorId = statBlockId(goblinWarriorInput.id);
const unitAcFormulaPath = unitMechanicsPath([
  { kind: "singleton", role: "recordMechanics" },
]);
const unitDonDoffPath = unitMechanicsPath([
  { kind: "singleton", role: "recordMechanics" },
  { kind: "singleton", role: "effect" },
]);
const statBlockFirstProcedurePath = statBlockMechanicsPath([
  { kind: "occurrence", role: "action", ordinal: PositiveInteger(1) },
  { kind: "singleton", role: "procedure" },
]);
const statBlockSecondProcedurePath = statBlockMechanicsPath([
  { kind: "occurrence", role: "action", ordinal: PositiveInteger(2) },
  { kind: "singleton", role: "procedure" },
]);
const portableSurface = {
  kind: "srd-5.2.1-surface-catalog",
  units: [publishedUnit],
  statBlocks: [publishedStatBlock],
};

const noMechanicsIssues: SurfaceMechanicsAdmission<
  UnitMechanicsPath,
  StatBlockMechanicsPath
> = {
  admitUnit: () => ({ tag: "admitted" }),
  admitStatBlock: () => ({ tag: "admitted" }),
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

describe("atomic Surface catalog installation", () => {
  test("installs distinct Unit and Stat Block catalogs after both admissions", () => {
    const seen: string[] = [];
    const result = installSrdSurface({
      raw: portableSurface,
      mechanicsAdmission: {
        admitUnit: ({ unit }) => {
          seen.push(`unit:${unit.id}`);
          expect(Object.hasOwn(unit, "rulesExcerpt")).toBe(false);
          return { tag: "admitted" };
        },
        admitStatBlock: ({ statBlock }) => {
          seen.push(`statBlock:${statBlock.id}`);
          expect(Object.hasOwn(statBlock, "rulesExcerpt")).toBe(false);
          return { tag: "admitted" };
        },
      },
    });

    expect(result.tag).toBe("accepted");
    expect(seen).toEqual([
      `unit:${armorChainMailInput.id}`,
      `statBlock:${goblinWarriorInput.id}`,
    ]);
    if (result.tag !== "accepted") return;

    expect(
      Option.isSome(result.catalog.unitCatalog.getUnit(armorChainMailInput.id)),
    ).toBe(true);
    expect(
      Option.isSome(
        result.catalog.statBlockCatalog.getStatBlock(goblinWarriorId),
      ),
    ).toBe(true);
    expect(Object.keys(result)).toEqual(["tag", "catalog"]);
    expect(Object.keys(result.catalog)).toEqual([
      "unitCatalog",
      "statBlockCatalog",
    ]);
  });

  test("uses the same atomic boundary for JSON text", () => {
    const result = installSrdSurfaceText({
      text: JSON.stringify(portableSurface),
      mechanicsAdmission: noMechanicsIssues,
    });

    expect(result.tag).toBe("accepted");
  });

  test("accumulates independent mechanics issues with family roots and paths", () => {
    const result = installSrdSurface({
      raw: portableSurface,
      mechanicsAdmission: {
        admitUnit: () => ({
          tag: "rejected",
          issues: [
            {
              reason: "unsupported_mechanics",
              mechanicsPath: unitAcFormulaPath,
              message: "The equipment formula is not admitted by this profile.",
            },
            {
              reason: "ambiguous_mechanics",
              mechanicsPath: unitDonDoffPath,
              message: "The equipment effect is ambiguous for this profile.",
            },
          ],
        }),
        admitStatBlock: () => ({
          tag: "rejected",
          issues: [
            {
              reason: "incomplete_graph",
              mechanicsPath: statBlockFirstProcedurePath,
              message: "The action graph is incomplete for this profile.",
            },
            {
              reason: "no_admitted_procedure",
              mechanicsPath: statBlockSecondProcedurePath,
              message: "No executable procedure profile matched this action.",
            },
          ],
        }),
      },
    });

    expect(result).toEqual({
      tag: "rejected",
      issues: [
        {
          phase: "admission",
          root: { kind: "unit", id: armorChainMailInput.id },
          reason: "unsupported_mechanics",
          mechanicsPath: unitAcFormulaPath,
          message: "The equipment formula is not admitted by this profile.",
        },
        {
          phase: "admission",
          root: { kind: "unit", id: armorChainMailInput.id },
          reason: "ambiguous_mechanics",
          mechanicsPath: unitDonDoffPath,
          message: "The equipment effect is ambiguous for this profile.",
        },
        {
          phase: "admission",
          root: { kind: "statBlock", id: goblinWarriorInput.id },
          reason: "incomplete_graph",
          mechanicsPath: statBlockFirstProcedurePath,
          message: "The action graph is incomplete for this profile.",
        },
        {
          phase: "admission",
          root: { kind: "statBlock", id: goblinWarriorInput.id },
          reason: "no_admitted_procedure",
          mechanicsPath: statBlockSecondProcedurePath,
          message: "No executable procedure profile matched this action.",
        },
      ],
    });
    expect(result).not.toHaveProperty("catalog");
    expect(result).not.toHaveProperty("receipt");
    expect(result).not.toHaveProperty("diagnostics");
    expect(result).not.toHaveProperty("status");
  });

  test("accumulates portable content issues and does not admit partial members", () => {
    let admissionCalled = false;
    const malformedUnit = { ...publishedUnit, unexpected: true };
    const result = installSrdSurface({
      raw: {
        ...portableSurface,
        units: [publishedUnit, publishedUnit, malformedUnit],
      },
      mechanicsAdmission: {
        admitUnit: () => {
          admissionCalled = true;
          return { tag: "admitted" };
        },
        admitStatBlock: () => {
          admissionCalled = true;
          return { tag: "admitted" };
        },
      },
    });

    expect(result.tag).toBe("rejected");
    if (result.tag !== "rejected") return;
    expect(result.issues).toHaveLength(2);
    expect(
      result.issues.map((entry) =>
        entry.phase === "decode" ? entry.issue.kind : entry.phase,
      ),
    ).toEqual(["portable-surface", "portable-surface"]);
    expect(
      result.issues
        .filter(
          (entry): entry is Extract<typeof entry, { phase: "decode" }> =>
            entry.phase === "decode",
        )
        .map((entry) =>
          entry.issue.kind === "portable-surface" ? entry.issue.issue.code : "",
        ),
    ).toEqual(["schema", "duplicate-authored-identity"]);
    expect(admissionCalled).toBe(false);
    expect(result).not.toHaveProperty("catalog");
  });

  test("projects duplicate spellcasting-class ownership from a complete published catalog", () => {
    const published: unknown = JSON.parse(
      readFileSync(
        new URL("../../publication/srd-surface.json", import.meta.url),
        "utf8",
      ),
    );
    if (!isRecord(published) || !Array.isArray(published.units)) {
      throw new Error("Published Surface fixture lost its Unit collection");
    }
    const bard = published.units.find(
      (unit) => isRecord(unit) && unit.id === "class_bard",
    );
    if (!isRecord(bard)) {
      throw new Error("Published Surface fixture lost the Bard class record");
    }
    const duplicateBard = {
      ...bard,
      id: "synthetic_duplicate_bard_class",
    };

    const result = installSrdSurface({
      raw: {
        ...published,
        units: [...published.units, duplicateBard],
      },
      mechanicsAdmission: noMechanicsIssues,
    });

    expect(result).toEqual({
      tag: "rejected",
      issues: [
        {
          phase: "decode",
          issue: {
            kind: "unit-catalog",
            issue: {
              code: "duplicateSpellcastingClassName",
              className: "bard",
              unitIds: ["class_bard", "synthetic_duplicate_bard_class"],
            },
          },
        },
      ],
    });
  });
});

const reefEdgeId = "synthetic_reef_edge";
const reefFollowupId = "synthetic_reef_followup";
const plainEdgeId = "synthetic_plain_edge";
type PublishedMember =
  (typeof mushroomPublication.unitCollection.units)[number];

function decodedMushroom(
  author: (member: PublishedMember) => unknown = (member) => member,
) {
  return Result.getOrThrow(
    decodeMushroomCollections({
      ...mushroomPublication,
      unitCollection: {
        ...mushroomPublication.unitCollection,
        units: mushroomPublication.unitCollection.units.map(author),
      },
    }),
  );
}

function followupWithSource(sourceUnitId: string) {
  return (member: PublishedMember) =>
    member.mechanics.family === "cunning_strike"
      ? {
          ...member,
          mechanics: {
            ...member.mechanics,
            trigger: { ...member.mechanics.trigger, sourceUnitId },
          },
        }
      : member;
}

describe("Surface installation with a collection", () => {
  test("installs collection records beside SRD records without inventing provenance", () => {
    const checked: string[] = [];
    const result = installSrdSurface({
      raw: portableSurface,
      mechanicsAdmission: noMechanicsIssues,
      mushroom: decodedMushroom(),
      admitCollectionUnit: ({ unitId, installed }) => {
        checked.push(unitId);
        for (const id of [unitId, armorChainMailInput.id]) {
          expect(Option.getOrThrow(installed.getUnit(id))).not.toHaveProperty(
            "provenance",
          );
        }
        expect(Option.isSome(installed.getStatBlock(goblinWarriorId))).toBe(
          true,
        );
        return { tag: "admitted" };
      },
    });
    if (result.tag !== "accepted")
      throw new Error(JSON.stringify(result.issues));

    const collectionIds = [plainEdgeId, reefEdgeId, reefFollowupId];
    expect(checked).toEqual(collectionIds);
    const entries = result.catalog.unitCatalog.listUnits();
    expect(entries.map(({ owner, record }) => [owner, record.id])).toEqual([
      ["srd-5.2.1", armorChainMailInput.id],
      ...collectionIds.map((id) => ["mushroom-playbook", id]),
    ]);
    for (const { owner, record } of entries) {
      expect("provenance" in record).toBe(owner === "srd-5.2.1");
    }
  });

  test("treats an undefined collection as the default installation", () => {
    const input = {
      raw: portableSurface,
      mechanicsAdmission: noMechanicsIssues,
      mushroom: undefined,
    };
    const result = installSrdSurface(input);

    if (result.tag !== "accepted")
      throw new Error(JSON.stringify(result.issues));
    expect(result.catalog.unitCatalog.listUnits()).toEqual([
      armorChainMailInput,
    ]);
  });

  test("requires the collection owner's admission with a collection", () => {
    const withoutOwner = {
      raw: portableSurface,
      mechanicsAdmission: noMechanicsIssues,
      mushroom: decodedMushroom(),
    };
    // @ts-expect-error A collection without its owner's admission is no input.
    const installWithoutOwner = () => installSrdSurface(withoutOwner);

    expect(installWithoutOwner).toThrow(TypeError);
  });

  test("reports the collection owner's refusals together with a failed catalog build", () => {
    const checkedKinds: string[] = [];
    const result = installSrdSurface({
      raw: portableSurface,
      mechanicsAdmission: noMechanicsIssues,
      mushroom: decodedMushroom((member) =>
        member.id === plainEdgeId
          ? { ...member, id: armorChainMailInput.id }
          : member,
      ),
      admitCollectionUnit: ({ unitId, installed }) => {
        const root = Option.getOrThrow(installed.getUnit(unitId));
        checkedKinds.push(`${unitId}:${root.kind}`);
        return unitId === reefFollowupId
          ? { tag: "admitted" }
          : {
              tag: "rejected",
              issues: [
                {
                  reason: "unsupported_mechanics",
                  mechanicsPath: unitAcFormulaPath,
                  message: "The collection root is not admitted.",
                },
              ],
            };
      },
    });

    // The colliding root is checked as the collection wrote it, not as the
    // SRD armor that holds the same id.
    expect(checkedKinds).toEqual([
      `${armorChainMailInput.id}:class_feature`,
      `${reefEdgeId}:class_feature`,
      `${reefFollowupId}:class_feature`,
    ]);
    const refusal = (id: string) => ({
      phase: "admission",
      root: { kind: "unit", id },
      reason: "unsupported_mechanics",
      mechanicsPath: unitAcFormulaPath,
      message: "The collection root is not admitted.",
    });
    expect(result).toEqual({
      tag: "rejected",
      issues: [
        {
          phase: "decode",
          issue: {
            kind: "unit-catalog",
            issue: {
              code: "duplicateInstalledRecordId",
              id: armorChainMailInput.id,
              locations: [
                { owner: "srd-5.2.1", family: "unit" },
                { owner: "mushroom-playbook", family: "unit" },
              ],
            },
          },
        },
        {
          phase: "decode",
          issue: {
            kind: "unit-catalog",
            issue: { code: "duplicateUnitId", unitId: armorChainMailInput.id },
          },
        },
        refusal(armorChainMailInput.id),
        refusal(reefEdgeId),
      ],
    });
  });

  test("refuses a dangling collection dependency even when its owner admits the root", () => {
    const install = (sourceUnitId: string) =>
      installSrdSurface({
        raw: portableSurface,
        mechanicsAdmission: noMechanicsIssues,
        mushroom: decodedMushroom(followupWithSource(sourceUnitId)),
        admitCollectionUnit: () => ({ tag: "admitted" }),
      });

    expect(install(plainEdgeId).tag).toBe("accepted");
    expect(install("synthetic_missing_edge")).toEqual({
      tag: "rejected",
      issues: [
        {
          phase: "decode",
          issue: {
            kind: "unit-catalog",
            issue: {
              code: "danglingCollectionDependency",
              unitId: reefFollowupId,
              fieldPath: "mechanics.trigger.sourceUnitId",
              targetKind: "unit",
              targetId: "synthetic_missing_edge",
            },
          },
        },
      ],
    });
  });

  const refusedMechanics: UnitMechanicsAdmissionResult<UnitMechanicsPath> = {
    tag: "rejected",
    issues: [
      {
        reason: "unsupported_mechanics",
        mechanicsPath: unitAcFormulaPath,
        message: "The root is not admitted.",
      },
    ],
  };

  test("checks the collection even when an SRD owner refuses a root", () => {
    const result = installSrdSurface({
      raw: portableSurface,
      mechanicsAdmission: {
        ...noMechanicsIssues,
        admitUnit: () => refusedMechanics,
      },
      mushroom: decodedMushroom(),
      admitCollectionUnit: ({ unitId }) =>
        unitId === reefEdgeId ? refusedMechanics : { tag: "admitted" },
    });

    expect(rejectedRootIds(result)).toEqual([
      armorChainMailInput.id,
      reefEdgeId,
    ]);
  });

  test("reports a dangling dependency even when its owner refuses the root", () => {
    const result = installSrdSurface({
      raw: portableSurface,
      mechanicsAdmission: noMechanicsIssues,
      mushroom: decodedMushroom(followupWithSource("synthetic_missing_edge")),
      admitCollectionUnit: ({ unitId }) =>
        unitId === reefFollowupId ? refusedMechanics : { tag: "admitted" },
    });

    expect(rejectedRootIds(result)).toEqual([reefFollowupId]);
    expect(result).toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({
          phase: "decode",
          issue: expect.objectContaining({
            issue: expect.objectContaining({
              code: "danglingCollectionDependency",
              unitId: reefFollowupId,
            }),
          }),
        }),
      ]),
    });
  });

  test("a link between collection records reads the collection's record under a colliding id", () => {
    const linkedKinds: string[] = [];
    installSrdSurface({
      raw: portableSurface,
      mechanicsAdmission: noMechanicsIssues,
      mushroom: decodedMushroom((member) =>
        member.id === plainEdgeId
          ? { ...member, id: armorChainMailInput.id }
          : followupWithSource(armorChainMailInput.id)(member),
      ),
      admitCollectionUnit: ({ unitId, installed }) => {
        if (unitId === reefFollowupId) {
          linkedKinds.push(
            Option.getOrThrow(installed.getUnit(armorChainMailInput.id)).kind,
          );
        }
        return { tag: "admitted" };
      },
    });

    // The SRD armor holds the same id and must not answer for the rider.
    expect(linkedKinds).toEqual(["class_feature"]);
  });
});

function rejectedRootIds(
  result: SurfaceCatalogInstallResult<
    UnitMechanicsPath,
    StatBlockMechanicsPath,
    InstalledUnit,
    MixedSurfaceCatalogIssue
  >,
): readonly string[] {
  if (result.tag === "accepted") throw new Error("Expected a refusal");
  return result.issues.flatMap((issue) =>
    issue.phase === "admission" ? [issue.root.id] : [],
  );
}
