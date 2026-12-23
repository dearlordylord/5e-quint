import { tmpdir } from "node:os";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import {
  independentOutcomeForCase,
  readSrdSurfaceIndependentExpectations,
} from "./generate-surface-portable-cases.ts";
import {
  PortableSurfaceOracle,
  type PortableDependencyRole,
} from "./surface-portable-case-oracle.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDependencyRole(value: unknown): value is PortableDependencyRole {
  return (
    isRecord(value) &&
    (value.sourceKind === "unit" || value.sourceKind === "statBlock") &&
    typeof value.path === "string" &&
    typeof value.fieldName === "string" &&
    (value.targetKind === "unit" || value.targetKind === "statBlock") &&
    typeof value.relation === "string"
  );
}

const repositoryRoot = process.cwd();
const schemaPath = join(
  repositoryRoot,
  "packages/surface/publication/srd-surface.schema.json",
);
const contractPath = join(
  repositoryRoot,
  "packages/surface/portable-cases/srd-surface-dependency-contract.json",
);
const expectationsPath = join(
  repositoryRoot,
  "packages/surface/portable-cases/srd-surface-independent-expectations.json",
);
const schema: unknown = JSON.parse(readFileSync(schemaPath, "utf8"));
const contractDocument: unknown = JSON.parse(
  readFileSync(contractPath, "utf8"),
);
if (
  !isRecord(contractDocument) ||
  !Array.isArray(contractDocument.roles) ||
  !contractDocument.roles.every(isDependencyRole)
) {
  throw new Error("Dependency contract fixture is invalid");
}
const contract: readonly PortableDependencyRole[] = contractDocument.roles;

let temporaryDirectory: string | undefined;

afterEach(() => {
  if (temporaryDirectory === undefined) return;
  rmSync(temporaryDirectory, { recursive: true, force: true });
  temporaryDirectory = undefined;
});

function temporaryExpectationsPath(): string {
  temporaryDirectory = mkdtempSync(
    join(tmpdir(), "surface-independent-expectations-test-"),
  );
  return join(temporaryDirectory, "expectations.json");
}

describe("independent portable Surface expectations", () => {
  test("checks local charge Pool relations in each authored item position", () => {
    const oracle = new PortableSurfaceOracle({ type: "object" });
    const first = { activationId: "spark", poolId: "glimmer", chargeCost: 1 };
    const second = { activationId: "flare", poolId: "glimmer", chargeCost: 2 };
    const mechanics = {
      family: "shared_charge_pool",
      pool: { poolId: "glimmer", cap: { uses: 4 } },
      activations: [first, second],
    };
    const otherItem = {
      kind: "magic_item",
      id: "synthetic_other_item",
      mechanics: {
        ...mechanics,
        pool: { ...mechanics.pool, poolId: "other" },
        activations: mechanics.activations.map((activation) => ({
          ...activation,
          poolId: "other",
        })),
      },
    };
    const positions = [
      (mechanics: unknown) => ({ kind: "magic_item", mechanics }),
      (mechanics: unknown) => ({
        kind: "magic_item",
        variants: [{ mechanics }],
      }),
      ...["armor_template", "shield_template", "weapon_template"].map(
        (kind) => (mechanics: unknown) => ({
          kind,
          variants: [{ magic: { mechanics } }],
        }),
      ),
    ];
    for (const item of positions) {
      const check = (mechanics: unknown) =>
        oracle.evaluateValue(
          {
            kind: "srd-5.2.1-surface-catalog",
            units: [{ id: "synthetic_item", ...item(mechanics) }, otherItem],
            statBlocks: [{ id: "synthetic_stat_block" }],
          },
          [],
        );
      expect(check(mechanics).tag).toBe("accepted");
      for (const invalid of [
        { ...second, activationId: first.activationId },
        { ...second, poolId: "other" },
        { ...second, chargeCost: 5 },
      ]) {
        expect(check({ ...mechanics, activations: [first, invalid] })).toEqual({
          tag: "rejected",
          issues: [{ code: "schema", path: "$.units[0]" }],
        });
      }
    }
  });

  test("checks the spells an item casts with charges from its Pool", () => {
    const oracle = new PortableSurfaceOracle({ type: "object" });
    const ranged = {
      spellId: "synthetic_bolt",
      castLevels: { minimum: 2, maximum: 4 },
      chargeCost: { atMinimumLevel: 1, perHigherLevel: 1 },
    };
    const single = {
      spellId: "synthetic_glow",
      castLevels: { minimum: 1, maximum: 1 },
      chargeCost: { atMinimumLevel: 4 },
    };
    const check = (...castings: readonly unknown[]) =>
      oracle.evaluateValue(
        {
          kind: "srd-5.2.1-surface-catalog",
          units: [
            {
              kind: "magic_item",
              id: "synthetic_item",
              mechanics: {
                family: "spellcasting_charge_pool",
                pool: { poolId: "glimmer", cap: { uses: 4 } },
                castings,
              },
            },
          ],
          statBlocks: [{ id: "synthetic_stat_block" }],
        },
        [],
      ).tag;
    expect(check(ranged, single)).toBe("accepted");
    for (const invalid of [
      { ...single, spellId: ranged.spellId },
      { ...single, castLevels: { minimum: 3, maximum: 2 } },
      { ...single, castLevels: { minimum: 1, maximum: 2 } },
      { ...single, chargeCost: { atMinimumLevel: 1, perHigherLevel: 1 } },
      { ...single, chargeCost: { atMinimumLevel: 5 } },
    ])
      expect(check(ranged, invalid)).toBe("rejected");
  });

  test("loads the checked-in frozen snapshot", () => {
    const expectations = readSrdSurfaceIndependentExpectations(
      expectationsPath,
      schema,
      contract,
    );

    expect(expectations.size).toBe(46);
    expect(expectations.get("valid published aggregate")).toMatchObject({
      name: "valid published aggregate",
      expected: { tag: "accepted" },
    });
    expect(
      expectations.get(
        "canonical dependency role: unit.mechanics.preparedSpellFreeCast.sourceUnitId",
      )?.expected,
    ).toEqual({
      tag: "rejected",
      issues: [
        {
          code: "dangling-authored-dependency",
          path: "$.units[0].mechanics.preparedSpellFreeCast.sourceUnitId",
          targetKind: "unit",
          targetId: "druid_circle_of_the_land_spells",
          relation: "unit-reference",
        },
      ],
    });
    expect(expectations.get("condition immunity overlap")).toMatchObject({
      name: "condition immunity overlap",
      expected: {
        tag: "rejected",
        issues: [{ code: "schema", path: "$.statBlocks[0]" }],
      },
    });
  });

  test("fails when the independent snapshot is missing", () => {
    expect(() =>
      readSrdSurfaceIndependentExpectations(
        join(temporaryExpectationsPath(), "missing.json"),
        schema,
        contract,
      ),
    ).toThrow("Could not read JSON");
  });

  test("fails when a generated case input changes its frozen digest", () => {
    const expectations = readSrdSurfaceIndependentExpectations(
      expectationsPath,
      schema,
      contract,
    );

    expect(() =>
      independentOutcomeForCase(expectations, "valid published aggregate", {
        input: {},
      }),
    ).toThrow("input mismatch");
  });

  test("fails when a frozen outcome is structurally incompatible", () => {
    const path = temporaryExpectationsPath();
    writeFileSync(
      path,
      JSON.stringify({
        version: 1,
        schemaSha256: "0".repeat(64),
        dependencyContractSha256: "0".repeat(64),
        cases: [
          {
            name: "synthetic",
            inputSha256: "0".repeat(64),
            expected: { tag: "rejected", issues: [] },
          },
        ],
      }),
    );

    expect(() =>
      readSrdSurfaceIndependentExpectations(path, schema, contract),
    ).toThrow("issues must be non-empty");
  });

  test("fails when the snapshot targets another schema", () => {
    const path = temporaryExpectationsPath();
    writeFileSync(
      path,
      JSON.stringify({
        version: 1,
        schemaSha256: "0".repeat(64),
        dependencyContractSha256: "0".repeat(64),
        cases: [
          {
            name: "synthetic",
            inputSha256: "0".repeat(64),
            expected: { tag: "accepted" },
          },
        ],
      }),
    );

    expect(() =>
      readSrdSurfaceIndependentExpectations(path, schema, contract),
    ).toThrow("different Surface schema");
  });
});
