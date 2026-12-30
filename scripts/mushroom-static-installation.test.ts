import { unitId } from "../packages/shared/src/game-facts.ts";
import {
  installSrdSurface,
  type InstalledUnitAdmissionInput,
} from "../packages/surface/src/surface/catalog-install.ts";
import { unitMechanicsPath } from "../packages/surface/src/surface/mechanics-graph-path.ts";
import type { SurfaceMechanicsAdmission } from "../packages/surface/src/surface/mechanics-admission.ts";
import { decodeMushroomCollections } from "../packages/surface/src/surface/mushroom-collections.ts";
import { collectSurfaceUnitAuthoredRelations } from "../packages/surface/src/surface/surface-relations.ts";
import { Option, Result } from "effect";
import { expect, test } from "vitest";
import { admitCompleteStatBlockMechanicsGraph } from "../packages/battle-runtime/src/stat-block-mechanics-admission.ts";
import {
  battleAttackDamageRiderSupportForUnit,
  battleCunningStrikeSupportForUnit,
} from "../packages/battle-runtime/src/unit-feature-support.ts";
import { admitCharacterDefinitionMechanicsGraph } from "../packages/character-creation-runtime/src/character-definition-projection.ts";
import rogueInput from "../packages/surface/content/class_rogue.json";
import reefPublication from "../packages/surface/fixtures/hit-dice-relation.surface.json";
import srdPublication from "../packages/surface/publication/srd-surface.json";

const reef = unitId("synthetic_reef_rogue");
const edge = unitId("synthetic_reef_edge");
const followup = unitId("synthetic_reef_followup");
const clone = unitId("synthetic_unearned_reef_edge");
const rogue = unitId("class_rogue");

function collection(
  variant: "original" | "unsupported" | "unearned" | "wrong-grant",
) {
  const { provenance: _provenance, ...classFacts } = rogueInput;
  const shape = reefPublication.unitCollection;
  const units = shape.units.flatMap<unknown>((record) => {
    if (variant === "unearned" && record.id === edge) {
      return [
        record,
        { ...record, id: clone, name: "Synthetic Unearned Reef Edge" },
      ];
    }
    if (
      variant === "unearned" &&
      record.id === followup &&
      record.mechanics.family === "cunning_strike"
    ) {
      return [
        {
          ...record,
          mechanics: {
            ...record.mechanics,
            trigger: { ...record.mechanics.trigger, sourceUnitId: clone },
          },
        },
      ];
    }
    if (
      variant === "unsupported" &&
      record.id === edge &&
      record.mechanics.family === "on_hit_trigger"
    ) {
      return [
        {
          ...record,
          mechanics: {
            ...record.mechanics,
            trigger: {
              kind: "attack_outcome",
              on: "attack_hit",
              filter: {
                anyOf: [{ target: "creature", attackSource: "weapon" }],
              },
            },
          },
        },
      ];
    }
    return [record];
  });
  return Result.getOrThrow(
    decodeMushroomCollections({
      ...reefPublication,
      unitCollection: {
        ...shape,
        units: [
          ...units,
          {
            ...classFacts,
            id: reef,
            name: "Reef Rogue",
            featureGrants: classFacts.featureGrants.map((grant) => {
              if (grant.unitId === "rogue_sneak_attack")
                return {
                  ...grant,
                  unitId: variant === "wrong-grant" ? "magic_missile" : edge,
                };
              if (grant.unitId === "rogue_cunning_strike")
                return { ...grant, unitId: followup };
              return grant;
            }),
          },
        ],
      },
    }),
  );
}

function unsupported(message: string) {
  return {
    tag: "rejected",
    issues: [
      {
        reason: "unsupported_mechanics",
        mechanicsPath: unitMechanicsPath([
          { kind: "singleton", role: "recordMechanics" },
        ]),
        message,
      },
    ],
  } as const;
}

function admitCollectionUnit(input: InstalledUnitAdmissionInput) {
  const unit = Option.getOrUndefined(input.installed.getUnit(input.unitId));
  if (unit === undefined) return unsupported("No installed root");
  if (unit.kind === "class")
    return admitCharacterDefinitionMechanicsGraph(input);
  if (battleAttackDamageRiderSupportForUnit(unit) === "attackDamageRider") {
    return { tag: "admitted" } as const;
  }
  const followupSupport = battleCunningStrikeSupportForUnit(unit);
  if (followupSupport === null) return unsupported("No admitted Battle leaf");
  const { sourceUnitId } = followupSupport.cunningStrike.trigger;
  const relation = collectSurfaceUnitAuthoredRelations(unit);
  if (
    Result.isFailure(relation) ||
    !relation.success.some(
      (link) =>
        link.targetKind === "unit" &&
        link.relationKind === "dependency" &&
        link.fieldPath === "mechanics.trigger.sourceUnitId" &&
        link.targetRecordId === sourceUnitId,
    )
  ) {
    return unsupported("No authored Follow-up source link");
  }
  const source = Option.getOrUndefined(input.installed.getUnit(sourceUnitId));
  return source !== undefined &&
    battleAttackDamageRiderSupportForUnit(source) === "attackDamageRider"
    ? ({ tag: "admitted" } as const)
    : unsupported("No admitted attack rider for Follow-up source");
}

const srdWitnesses = new Set<string>();
// Rogue and Goblin Warrior exercise the canonical owners. Other SRD roots
// pass through this fixture so it measures mixed installation plumbing.
const canonicalAdmission: SurfaceMechanicsAdmission = {
  admitUnit: (input) => {
    if (input.unit.id !== rogue) return { tag: "admitted" };
    srdWitnesses.add(input.unit.id);
    return admitCharacterDefinitionMechanicsGraph(input);
  },
  admitStatBlock: (input) => {
    if (input.statBlock.id !== "stat_block_goblin_warrior")
      return { tag: "admitted" };
    srdWitnesses.add(input.statBlock.id);
    return admitCompleteStatBlockMechanicsGraph(input);
  },
};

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
