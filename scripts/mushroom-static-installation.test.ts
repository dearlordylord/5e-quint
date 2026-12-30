import { unitId } from "../packages/shared/src/game-facts.ts";
import { installSrdSurface } from "../packages/surface/src/surface/catalog-install.ts";
import { collectSurfaceUnitAuthoredRelations } from "../packages/surface/src/surface/surface-relations.ts";
import { Option, Result } from "effect";
import { expect, test } from "vitest";
import {
  battleAttackDamageRiderSupportForUnit,
  battleCunningStrikeSupportForUnit,
} from "../packages/battle-runtime/src/unit-feature-support.ts";
import { admitCharacterDefinitionMechanicsGraph } from "../packages/character-creation-runtime/src/character-definition-projection.ts";
import uncannyDodgeInput from "../packages/surface/content/rogue_uncanny_dodge.json";
import reefPublication from "../packages/surface/fixtures/hit-dice-relation.surface.json";
import srdPublication from "../packages/surface/publication/srd-surface.json";
import {
  admitCollectionUnit,
  canonicalAdmission,
  clone,
  collection,
  edge,
  followup,
  reef,
  rogue,
  srdWitnesses,
} from "./mushroom-static-installation.test-support.ts";

test.each(["original", "unearned"] as const)(
  "statically admits the installed Reef graph with %s source",
  (variant) => {
    srdWitnesses.clear();
    const result = installSrdSurface({
      raw: srdPublication,
      mechanicsAdmission: canonicalAdmission,
      mushroom: collection(variant),
      admitCollectionUnit,
    });
    if (result.tag === "rejected")
      throw new Error(JSON.stringify(result.issues));
    const units = result.catalog.unitCatalog;
    expect([...srdWitnesses]).toEqual([rogue, "stat_block_goblin_warrior"]);
    expect(units.requireUnit(rogue).owner).toBe("srd-5.2.1");
    const reefEntry = units.requireUnit(reef);
    expect(reefEntry.owner).toBe("mushroom-playbook");
    const { record: classRecord } = reefEntry;
    const grants = Result.getOrThrow(
      collectSurfaceUnitAuthoredRelations(classRecord),
    )
      .filter(
        (link) =>
          "sourceRole" in link && link.sourceRole === "class-feature-grant",
      )
      .map((link) => link.targetRecordId);
    expect(grants).toEqual(expect.arrayContaining([edge, followup]));
    expect(grants).not.toContain(clone);
    const { record } = units.requireUnit(followup);
    const source = variant === "unearned" ? clone : edge;
    expect(
      battleCunningStrikeSupportForUnit(record)?.cunningStrike.trigger
        .sourceUnitId,
    ).toBe(source);
    expect(units.requireUnit(source).owner).toBe("mushroom-playbook");
    for (const { owner, record: installed } of units.listUnits()) {
      expect("provenance" in installed).toBe(owner === "srd-5.2.1");
    }
    expect(
      battleAttackDamageRiderSupportForUnit(units.requireUnit(source).record),
    ).toBe("attackDamageRider");
  },
);

test("refuses the whole mixed installation when the real rider owner rejects a collection root", () => {
  const result = installSrdSurface({
    raw: srdPublication,
    mechanicsAdmission: canonicalAdmission,
    mushroom: collection("unsupported"),
    admitCollectionUnit,
  });
  expect(result).toMatchObject({
    tag: "rejected",
    issues: expect.arrayContaining([
      expect.objectContaining({
        phase: "admission",
        root: { kind: "unit", id: edge },
        reason: "unsupported_mechanics",
      }),
    ]),
  });
  expect(result).not.toHaveProperty("catalog");
});

test("mixed mode preserves a canonical owner's structural refusal", () => {
  const result = installSrdSurface({
    raw: srdPublication,
    mechanicsAdmission: {
      ...canonicalAdmission,
      admitUnit: (input) =>
        input.unit.id === rogue
          ? admitCharacterDefinitionMechanicsGraph({
              ...input,
              unit: { ...input.unit, name: "A different Rogue root" },
            })
          : canonicalAdmission.admitUnit(input),
    },
    mushroom: collection("original"),
    admitCollectionUnit,
  });
  expect(result).toMatchObject({
    tag: "rejected",
    issues: expect.arrayContaining([
      expect.objectContaining({
        phase: "admission",
        root: { kind: "unit", id: rogue },
        reason: "ambiguous_mechanics",
      }),
    ]),
  });
  expect(result).not.toHaveProperty("catalog");
});

test("installed ids cannot satisfy a collection class grant of the wrong Unit kind", () => {
  const result = installSrdSurface({
    raw: srdPublication,
    mechanicsAdmission: canonicalAdmission,
    mushroom: collection("wrong-grant"),
    admitCollectionUnit,
  });
  expect(result).toMatchObject({
    tag: "rejected",
    issues: expect.arrayContaining([
      expect.objectContaining({
        phase: "admission",
        root: { kind: "unit", id: reef },
        reason: "ambiguous_mechanics",
      }),
    ]),
  });
  expect(result).not.toHaveProperty("catalog");
});

const secondFollowup = unitId("synthetic_second_followup");
const unrecognised = unitId("synthetic_reef_dodge");

function secondFollowupWithSource(sourceUnitId: string) {
  return reefPublication.unitCollection.units.flatMap((record) =>
    record.mechanics.family === "cunning_strike"
      ? [
          {
            ...record,
            id: secondFollowup,
            name: "Synthetic Second Follow-up",
            mechanics: {
              ...record.mechanics,
              trigger: { ...record.mechanics.trigger, sourceUnitId },
            },
          },
        ]
      : [],
  );
}

function refusedUnitIds(extraUnits: readonly unknown[]) {
  const result = installSrdSurface({
    raw: srdPublication,
    mechanicsAdmission: canonicalAdmission,
    mushroom: collection("original", extraUnits),
    admitCollectionUnit,
  });
  expect(result).not.toHaveProperty("catalog");
  return result.tag === "rejected"
    ? result.issues.flatMap((issue) =>
        issue.phase === "admission" ? [issue.root.id] : [],
      )
    : [];
}

test("refuses a collection root whose family no owner recognises", () => {
  const { provenance: _provenance, ...dodgeFacts } = uncannyDodgeInput;
  expect(
    refusedUnitIds([
      { ...dodgeFacts, id: unrecognised, name: "Synthetic Reef Dodge" },
    ]),
  ).toEqual([unrecognised]);
});

test("refuses a second Follow-up whose source is dangling", () => {
  expect(refusedUnitIds(secondFollowupWithSource("synthetic_missing"))).toEqual(
    [secondFollowup],
  );
});

test("an installation without a collection keeps the plain SRD catalog", () => {
  const result = installSrdSurface({
    raw: srdPublication,
    mechanicsAdmission: canonicalAdmission,
  });
  if (result.tag === "rejected") throw new Error(JSON.stringify(result.issues));
  const { unitCatalog, statBlockCatalog } = result.catalog;
  const withoutExcerpt = ({
    rulesExcerpt: _rulesExcerpt,
    ...record
  }: {
    readonly rulesExcerpt: string;
  }) => record;

  expect(unitCatalog.listUnits()).toEqual(
    srdPublication.units.map(withoutExcerpt),
  );
  expect(statBlockCatalog.listStatBlocks()).toEqual(
    srdPublication.statBlocks.map(withoutExcerpt),
  );
  expect(unitCatalog.requireUnit(rogue).provenance.kind).toBe("srd-5.2.1");
  expect(Option.isNone(unitCatalog.getUnit(edge))).toBe(true);
});
