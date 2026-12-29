import { fileURLToPath } from "node:url";
import { Result } from "effect";
import { expect, test } from "vitest";
import publication from "../../fixtures/hit-dice-relation.surface.json";
import { renderMushroomPublication } from "../mushroom-publication.ts";
import {
  decodeMushroomCollections,
  encodeMushroomCollections,
} from "./mushroom-collections.ts";
import { srdStatBlockCollection } from "./stat-block-catalog-data.ts";
import { buildUnitCatalog, srdUnitCollection } from "./unit-catalog.ts";

const sourceId = "synthetic_reef_edge";
const followupId = "synthetic_reef_followup";

function install(raw: unknown) {
  return buildUnitCatalog({
    collections: [srdUnitCollection],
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
    expect(result.issues).toContainEqual({
      code: "duplicateInstalledRecordId",
      id,
      locations: [
        { owner: "srd-5.2.1", family },
        { owner: "mushroom-playbook", family: "unit" },
      ],
    });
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
