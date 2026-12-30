import { fileURLToPath } from "node:url";
import { Result } from "effect";
import { expect, test } from "vitest";
import publication from "../../fixtures/hit-dice-relation.surface.json";
import { renderMushroomPublication } from "../mushroom-publication.ts";
import {
  decodeMushroomCollections,
  encodeMushroomCollections,
} from "./mushroom-collections.ts";
import { decodeUnitRecordSync } from "./schema.ts";
import { srdStatBlockCollection } from "./stat-block-catalog-data.ts";
import {
  assertSrd521Unit,
  buildUnitCatalog,
  defineSrdUnitCollection,
  srdUnitCollection,
  type Srd521Unit,
  type SrdUnitCollection,
} from "./unit-catalog.ts";

const sourceId = "synthetic_reef_edge";
const followupId = "synthetic_reef_followup";

function install(raw: unknown, collection = srdUnitCollection) {
  return buildUnitCatalog({
    collections: [collection],
    statBlockCollections: [srdStatBlockCollection],
    mushroom: Result.getOrThrow(decodeMushroomCollections(raw)),
  });
}

test("installs the published Mushroom members alongside SRD Units", () => {
  const result = install(publication);
  if (result.tag !== "ok") throw new Error(JSON.stringify(result.issues));
  const { catalog } = result;
  const mushroomEntries = catalog
    .listUnits()
    .filter(({ owner }) => owner === "mushroom-playbook");
  expect(mushroomEntries.map(({ record }) => record.id)).toEqual(
    publication.unitCollection.units.map(({ id }) => id),
  );
  expect(catalog.getUnit("rogue_sneak_attack")).toMatchObject({
    _tag: "Some",
    value: { owner: "srd-5.2.1", record: { id: "rogue_sneak_attack" } },
  });

  const followup = catalog.requireUnit(followupId);
  if (
    followup.record.kind !== "class_feature" ||
    followup.record.className !== "rogue" ||
    followup.record.mechanics.family !== "cunning_strike"
  ) {
    throw new Error("Expected the installed Trip follow-up.");
  }
  expect(followup.record.mechanics.trigger.sourceUnitId).toBe(sourceId);
  expect(
    catalog.requireUnit(followup.record.mechanics.trigger.sourceUnitId),
  ).toMatchObject({
    owner: "mushroom-playbook",
    record: { id: sourceId, mechanics: { family: "on_hit_trigger" } },
  });
  for (const { record } of mushroomEntries) {
    expect(record).not.toHaveProperty("provenance");
  }
});

const statBlockId = srdStatBlockCollection.statBlocks[0]!.id;

test.each([
  { id: "rogue_sneak_attack", family: "unit" },
  { id: statBlockId, family: "statBlock" },
])(
  "rejects a Mushroom Unit sharing the ID of an SRD $family",
  ({ id, family }) => {
    const result = install({
      ...publication,
      unitCollection: {
        ...publication.unitCollection,
        units: publication.unitCollection.units.map((member) =>
          member.id === "synthetic_plain_edge" ? { ...member, id } : member,
        ),
      },
    });
    expect(result.tag).toBe("invalid");
    expect(result).not.toHaveProperty("catalog");
    if (result.tag !== "invalid") throw new Error("Accepted duplicate ID.");
    const issue = result.issues.find(
      (issue) => issue.code === "duplicateInstalledRecordId" && issue.id === id,
    );
    if (issue?.code !== "duplicateInstalledRecordId") {
      throw new Error("Missing duplicate ID diagnostic.");
    }
    expect(issue.locations).toHaveLength(2);
    expect(issue.locations).toEqual(
      expect.arrayContaining([
        { owner: "srd-5.2.1", family },
        { owner: "mushroom-playbook", family: "unit" },
      ]),
    );
  },
);

test("checks Mushroom Stat Block collisions before refusing unsupported installation", () => {
  const published: unknown = JSON.parse(
    renderMushroomPublication(
      fileURLToPath(
        new URL("../../fixtures/mushroom-publication/", import.meta.url),
      ),
    ),
  );
  const { statBlockCollection } = Result.getOrThrow(
    encodeMushroomCollections(
      Result.getOrThrow(decodeMushroomCollections(published)),
    ),
  );
  const block = statBlockCollection.statBlocks[0];
  if (block === undefined)
    throw new Error("Missing the published synthetic Stat Block.");
  const unsupported = install({
    ...publication,
    statBlockCollection: { ...statBlockCollection, statBlocks: [block] },
  });
  expect(unsupported).toEqual({
    tag: "invalid",
    issues: [{ code: "unsupportedMushroomStatBlockInstallation" }],
  });

  const collision = install({
    ...publication,
    statBlockCollection: {
      ...statBlockCollection,
      statBlocks: [{ ...block, id: statBlockId }],
    },
  });
  expect(collision.tag).toBe("invalid");
  expect(collision).not.toHaveProperty("catalog");
  if (collision.tag !== "invalid") throw new Error("Accepted duplicate ID.");
  expect(collision.issues).toContainEqual({
    code: "duplicateInstalledRecordId",
    id: statBlockId,
    locations: [
      { owner: "srd-5.2.1", family: "statBlock" },
      { owner: "mushroom-playbook", family: "statBlock" },
    ],
  });
});

test("rejects an unresolved SRD starting-equipment reference on the mixed path", () => {
  const soldier = srdUnitCollection.units.find(
    ({ id }) => id === "background_soldier",
  );
  if (soldier === undefined) throw new Error("Missing the SRD Soldier.");
  const brokenSoldier = assertSrd521Unit(
    decodeUnitRecordSync({
      ...soldier,
      startingEquipment: [
        {
          id: "option_a",
          items: [{ kind: "unit_ref", unitId: "missing_equipment" }],
          kind: "item_bundle",
        },
      ],
    }),
  );
  const collection = defineSrdUnitCollection({ units: [brokenSoldier] });

  expect(install(publication, collection)).toEqual({
    tag: "invalid",
    issues: [
      {
        code: "unknownUnitReference",
        referringUnitId: "background_soldier",
        referencedUnitId: "missing_equipment",
      },
    ],
  });
});

test("rejects malformed SRD member provenance on the mixed path", () => {
  const privateRecord = decodeUnitRecordSync({
    ...srdUnitCollection.units[0],
    provenance: { kind: "xphb", section: "structured-input-only" },
  });
  const collection: SrdUnitCollection = {
    ...srdUnitCollection,
    units: srdUnitCollection.units.map((unit) =>
      // Simulate corruption after generic decoding accepted non-SRD provenance.
      unit.id === privateRecord.id ? (privateRecord as Srd521Unit) : unit,
    ),
  };

  expect(install(publication, collection)).toEqual({
    tag: "invalid",
    issues: [
      {
        actual: privateRecord.provenance,
        code: "mixedProvenance",
        collectionKind: "srdUnitCollection",
        expected: { kind: "srd-5.2.1" },
        unitId: privateRecord.id,
      },
    ],
  });
});

test("builds the plain SRD catalog when the collection is undefined", () => {
  const input = { collections: [srdUnitCollection], mushroom: undefined };
  const result = buildUnitCatalog(input);
  if (result.tag !== "ok") throw new Error(JSON.stringify(result.issues));
  expect(result.catalog.listUnits()).toEqual(srdUnitCollection.units);
});
