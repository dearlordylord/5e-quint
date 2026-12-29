import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Result } from "effect";
import { describe, expect, it, vi } from "vitest";

import {
  checkMushroomPublication,
  renderMushroomPublication,
  runMushroomPublicationCli,
} from "./mushroom-publication.ts";
import {
  decodeMushroomCollections,
  encodeMushroomCollections,
  mushroomCollectionFacts,
  projectMushroomCollections,
} from "./surface/mushroom-collections.ts";

const fixtures = fileURLToPath(
  new URL("../fixtures/mushroom-publication/", import.meta.url),
);
const production = fileURLToPath(new URL("../mushroom/", import.meta.url));
const publication = fileURLToPath(
  new URL("../publication/mushroom-surface.json", import.meta.url),
);
const fixtureUnit = readFileSync(join(fixtures, "units.dhall"), "utf8");
const fixtureStatBlock = readFileSync(
  join(fixtures, "stat-blocks.dhall"),
  "utf8",
);

function fixtureCollections(directory = fixtures) {
  const decoded = decodeMushroomCollections(
    JSON.parse(renderMushroomPublication(directory)),
  );
  if (Result.isFailure(decoded)) throw new Error(String(decoded.failure));
  return decoded.success;
}

describe("Mushroom Surface publication", () => {
  it("publishes a second author's follow-up and its exact damage dice source", () => {
    const source = fileURLToPath(
      new URL("../fixtures/hit-dice-relation/", import.meta.url),
    );
    const output = fileURLToPath(
      new URL("../fixtures/hit-dice-relation.surface.json", import.meta.url),
    );
    expect(checkMushroomPublication(source, output)).toBe(true);
    expect(fixtureCollections(source).unitCollection.units).toContainEqual(
      expect.objectContaining({
        id: "synthetic_reef_followup",
        mechanics: expect.objectContaining({
          trigger: {
            kind: "deal_sneak_attack_damage",
            sourceUnitId: "synthetic_reef_edge",
          },
        }),
      }),
    );
  });

  it("compiles both Dhall families and derives the manifests, catalogs and counts", () => {
    const collections = fixtureCollections();
    const facts = mushroomCollectionFacts(collections);
    expect(facts.units.manifest).toEqual(["synthetic_quartz_leaf"]);
    expect(facts.units.catalog.get(facts.units.manifest[0])).toMatchObject({
      kind: "shield",
      name: "Synthetic Quartz Leaf",
    });
    expect(facts.statBlocks.manifest).toEqual(["synthetic_paper_comet"]);
    expect(
      facts.statBlocks.catalog.get(facts.statBlocks.manifest[0]),
    ).toMatchObject({
      kind: "statBlock",
      name: "Synthetic Paper Comet",
    });
    expect(facts.units.count).toBe(1);
    expect(facts.statBlocks.count).toBe(1);
    expect(checkMushroomPublication(production, publication)).toBe(true);
  });

  it("preserves hyphenated IDs and decodes fixed-width Dhall text escapes", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
    try {
      writeFileSync(
        join(directory, "units.dhall"),
        fixtureUnit
          .replace("synthetic_quartz_leaf", "synthetic-quartz-leaf")
          .replace("Quartz", "\\u0051uartz"),
      );
      writeFileSync(
        join(directory, "stat-blocks.dhall"),
        fixtureStatBlock.replace(
          "synthetic_paper_comet",
          "missing-synthetic-paper-comet",
        ),
      );
      const { unitCollection, statBlockCollection } =
        fixtureCollections(directory);
      expect(unitCollection.units[0]).toMatchObject({
        id: "synthetic-quartz-leaf",
        name: "Synthetic Quartz Leaf",
      });
      expect(statBlockCollection.statBlocks[0].id).toBe(
        "missing-synthetic-paper-comet",
      );
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("detects changes to a source or generated output and accepts regeneration", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
    try {
      const source = join(directory, "mushroom");
      cpSync(fixtures, source, { recursive: true });
      const output = join(directory, "surface.json");
      const generated = renderMushroomPublication(source);
      writeFileSync(output, generated + "\n");
      expect(checkMushroomPublication(source, output)).toBe(false);
      writeFileSync(output, generated);
      expect(checkMushroomPublication(source, output)).toBe(true);

      const units = join(source, "units.dhall");
      writeFileSync(
        units,
        readFileSync(units, "utf8").replace(
          "Synthetic Quartz Leaf",
          "Synthetic Linen Disk",
        ),
      );
      expect(checkMushroomPublication(source, output)).toBe(false);
      writeFileSync(output, renderMushroomPublication(source));
      expect(checkMushroomPublication(source, output)).toBe(true);

      const unit = readFileSync(units, "utf8").trim().slice(1, -1);
      const added = unit
        .replace("synthetic_quartz_leaf", "synthetic_silver_disk")
        .replace("weightPounds = 7", "weightPounds = Some (7.5)")
        .replace("Synthetic Linen Disk", 'Synthetic \\"Silver\\" Disk ./ $5');
      writeFileSync(units, "{ " + unit + ", " + added + " }");
      expect(checkMushroomPublication(source, output)).toBe(false);
      const regenerated = renderMushroomPublication(source);
      expect(JSON.parse(regenerated).unitCollection.units).toMatchObject([
        { id: "synthetic_quartz_leaf", name: "Synthetic Linen Disk" },
        {
          id: "synthetic_silver_disk",
          name: 'Synthetic "Silver" Disk ./ $5',
          weightPounds: 7.5,
        },
      ]);
      writeFileSync(output, regenerated);
      expect(checkMushroomPublication(source, output)).toBe(true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("round-trips walking speed and a GM speed choice in one Dhall list", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
    try {
      const speed = `< Ordinary : { kind : Text, feet : { kind : Text, value : Natural } }
                     | Choice : { kind : Text, alternatives : List { kind : Text, feet : { kind : Text, value : Natural } } }
                     >`;
      writeFileSync(join(directory, "units.dhall"), fixtureUnit);
      writeFileSync(
        join(directory, "stat-blocks.dhall"),
        fixtureStatBlock.replace(
          /speeds = .*\n/,
          `speeds =
            [ ${speed}.Ordinary { kind = "walk", feet = { kind = "literal", value = 15 } }
            , ${speed}.Choice
              { kind = "gm_choice"
              , alternatives =
                [ { kind = "climb", feet = { kind = "literal", value = 20 } }
                , { kind = "fly", feet = { kind = "literal", value = 20 } }
                ]
              }
            ]\n`,
        ),
      );
      const [record] =
        fixtureCollections(directory).statBlockCollection.statBlocks;
      expect(record.statBlock.speeds).toEqual([
        { kind: "walk", feet: { kind: "literal", value: 15 } },
        {
          kind: "gm_choice",
          alternatives: [
            { kind: "climb", feet: { kind: "literal", value: 20 } },
            { kind: "fly", feet: { kind: "literal", value: 20 } },
          ],
        },
      ]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it.each([
    'env:"SYNTHETIC_MUSHROOM_SOURCE" ? {=}',
    "../external.dhall",
    "./stat-blocks.dhall",
    "https://example.invalid/synthetic.dhall",
    "missing ? {=}",
    '{ record = { name = "Synthetic ${env:SYNTHETIC_MUSHROOM_NAME}" } }',
    '{- " -} ../external.dhall -- "',
  ])(
    "rejects import-capable source %s before Dhall evaluation",
    (expression) => {
      const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
      try {
        const source = join(directory, "mushroom");
        cpSync(production, source, { recursive: true });
        writeFileSync(join(directory, "external.dhall"), "{=}");
        expect(checkMushroomPublication(source, publication)).toBe(true);
        writeFileSync(join(source, "units.dhall"), expression);
        vi.stubEnv("PATH", directory);
        expect(() => checkMushroomPublication(source, publication)).toThrow(
          /units\.dhall: expected an import-free Dhall collection literal/,
        );
      } finally {
        vi.unstubAllEnvs();
        rmSync(directory, { recursive: true, force: true });
      }
    },
  );

  it.each(["units.dhall", "stat-blocks.dhall"])(
    "reports the source path and Dhall diagnostic for an ill-typed literal in %s",
    (file) => {
      const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
      try {
        cpSync(production, directory, { recursive: true });
        const path = join(directory, file);
        writeFileSync(path, '{ synthetic_example = { value = [1, "text"] } }');
        expect(() => renderMushroomPublication(directory)).toThrow(
          expect.objectContaining({
            message: expect.stringContaining(path),
            cause: expect.objectContaining({
              stderr: expect.stringContaining(
                "List elements should all have the same type",
              ),
            }),
          }),
        );
      } finally {
        rmSync(directory, { recursive: true, force: true });
      }
    },
  );

  it("rejects orphan entries and symlinked source files with identical publication bytes", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
    try {
      const source = join(directory, "mushroom");
      cpSync(production, source, { recursive: true });
      expect(checkMushroomPublication(source, publication)).toBe(true);
      const orphan = join(source, "orphan.dhall");
      writeFileSync(orphan, "{=}");
      expect(() => checkMushroomPublication(source, publication)).toThrow(
        /Unexpected entries: orphan\.dhall/,
      );
      rmSync(orphan);

      const units = join(source, "units.dhall");
      rmSync(units);
      symlinkSync(join(production, "units.dhall"), units);
      expect(() => checkMushroomPublication(source, publication)).toThrow(
        /Unexpected entries: units\.dhall/,
      );
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("distinguishes a missing source file from a symlinked source root", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
    try {
      const symlink = join(directory, "linked");
      symlinkSync(fixtures, symlink, "dir");
      expect(() => renderMushroomPublication(symlink)).toThrow(
        "Expected a Mushroom source directory at " + symlink,
      );
      rmSync(symlink);

      writeFileSync(join(directory, "units.dhall"), fixtureUnit);
      expect(() => renderMushroomPublication(directory)).toThrow(
        "Expected only regular Mushroom source files stat-blocks.dhall, units.dhall in " +
          directory,
      );
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("rejects an incompatible Dhall compiler before compilation", () => {
    const executableDirectory = mkdtempSync(join(tmpdir(), "mushroom-dhall-"));
    try {
      writeFileSync(
        join(executableDirectory, "dhall-to-json"),
        '#!/bin/sh\n[ "$1" = "--version" ] || exit 2\nprintf "0.0.0\\n"\n',
        { mode: 0o755 },
      );
      vi.stubEnv("PATH", executableDirectory);
      expect(() => renderMushroomPublication(fixtures)).toThrow(
        /Expected dhall-to-json [\d.]+, received 0\.0\.0/,
      );
    } finally {
      vi.unstubAllEnvs();
      rmSync(executableDirectory, { recursive: true, force: true });
    }
  });

  it("rejects a Dhall source field even if its value is absent", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
    try {
      const units = readFileSync(join(fixtures, "units.dhall"), "utf8");
      writeFileSync(
        join(directory, "units.dhall"),
        units.replace(", name =", ", description = None Text\n  , name ="),
      );
      writeFileSync(join(directory, "stat-blocks.dhall"), "{=}");
      expect(() => renderMushroomPublication(directory)).toThrow(/description/);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("passes an annotated empty Dhall list to Surface validation", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
    try {
      writeFileSync(join(directory, "units.dhall"), "{=}");
      writeFileSync(
        join(directory, "stat-blocks.dhall"),
        fixtureStatBlock.replace(
          /speeds = .*\n/,
          "speeds = [] : List ({ kind : Text, feet : { kind : Text, value : Natural } })\n",
        ),
      );
      expect(() => renderMushroomPublication(directory)).toThrow(
        /Stat Block source: synthetic_paper_comet:[\s\S]*speeds/,
      );
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it.each([
    ...[
      "{ ? = {=} }",
      '{ synthetic_quartz_leaf = { donDoff. = "utilize" } }',
      "{ synthetic_quartz_leaf = { speeds = [] } }",
      "{ synthetic_quartz_leaf = { speeds = [ ./external.dhall ] } }",
      "{ synthetic-quartz-leaf = { name = missing } }",
      "{ synthetic-quartz-leaf -- comment\n = {=} }",
      '{ synthetic-quartz-leaf = { name = "\\u005" } }',
    ].map((expression) => ({
      file: "units.dhall",
      expression,
      issue: /expected an import-free Dhall collection literal/,
    })),
    {
      file: "units.dhall",
      expression: 'let privateReview = "Synthetic private review" in {=}',
      issue: /expected an import-free Dhall collection literal/,
    },
    {
      file: "stat-blocks.dhall",
      expression: '{ units = {=}, privateReview = "Synthetic" }.units',
      issue: /expected an import-free Dhall collection literal/,
    },
    {
      file: "units.dhall",
      expression: fixtureUnit.replace(
        ', name = "Synthetic Quartz Leaf"',
        '}, synthetic_quartz_leaf = { name = "Synthetic Quartz Leaf"',
      ),
      issue: /duplicate Dhall field synthetic_quartz_leaf/,
    },
    {
      file: "units.dhall",
      expression:
        "{ synthetic-quartz-leaf = {=}, synthetic-quartz-leaf = {=} }",
      issue: /duplicate Dhall field synthetic-quartz-leaf/,
    },
    {
      file: "units.dhall",
      expression:
        '{ synthetic_quartz_leaf = { name = "Synthetic Quartz Leaf", name = "Synthetic Quartz Leaf" } }',
      issue: /duplicate Dhall field name/,
    },
    {
      file: "units.dhall",
      expression:
        '{ synthetic_quartz_leaf = { armorClassProjection.kind = "trained_shield_bonus", armorClassProjection.bonus = 2 } }',
      issue: /duplicate Dhall field armorClassProjection/,
    },
    ...[
      '< Wrap : Text >.Wrap ({ allowed = "ok", discarded = "hidden" }.allowed)',
      '(< Wrap : { allowed : Text, discarded : Text } >.Wrap { allowed = "ok", discarded = "hidden" }).allowed',
      '< Wrap : Text | Unused : ./external.dhall >.Wrap "ok"',
      "< Wrap : Text >.Wrap (./external.dhall)",
      '< Wrap : Text >.Wrap "ok" "extra"',
      '< Wrap : Text >.Wrap "ok" ? "fallback"',
    ].map((value) => ({
      file: "units.dhall",
      expression: `{ synthetic_quartz_leaf = { name = ${value} } }`,
      issue: /expected an import-free Dhall collection literal/,
    })),
    {
      file: "units.dhall",
      expression:
        '{ synthetic_quartz_leaf = { name = < Wrap : Text | Wrap : Text >.Wrap "ok" } }',
      issue: /duplicate Dhall field Wrap/,
    },
    {
      file: "units.dhall",
      expression:
        '{ synthetic_quartz_leaf = { value = < Wrap : { name : Text } >.Wrap { name = "ok", name = "duplicate" } } }',
      issue: /duplicate Dhall field name/,
    },
    {
      file: "units.dhall",
      expression: fixtureUnit + " -- trailing comment",
      issue: /expected an import-free Dhall collection literal/,
    },
  ])(
    "rejects $expression before invoking Dhall",
    ({ file, expression, issue }) => {
      const directory = mkdtempSync(join(tmpdir(), "mushroom-surface-"));
      try {
        cpSync(production, directory, { recursive: true });
        writeFileSync(join(directory, file), expression);
        vi.stubEnv("PATH", directory);
        expect(() => renderMushroomPublication(directory)).toThrow(issue);
      } finally {
        vi.unstubAllEnvs();
        rmSync(directory, { recursive: true, force: true });
      }
    },
  );

  it("derives sorted membership without relying on fixture identity or source key order", () => {
    const { id: _, ...shield } = fixtureCollections().unitCollection.units[0];
    const renamed = { ...shield, name: "Synthetic Linen Disk" };
    const first = projectMushroomCollections({
      units: { synthetic_zinc_leaf: shield, synthetic_linen_disk: renamed },
      statBlocks: {},
    });
    const second = projectMushroomCollections({
      units: { synthetic_linen_disk: renamed, synthetic_zinc_leaf: shield },
      statBlocks: {},
    });
    if (Result.isFailure(first)) throw new Error(first.failure.join("\n"));
    expect(first).toEqual(second);
    expect(mushroomCollectionFacts(first.success).units.manifest).toEqual([
      "synthetic_linen_disk",
      "synthetic_zinc_leaf",
    ]);
  });

  it("rejects a second source id, member provenance and a record in the wrong family", () => {
    const { unitCollection, statBlockCollection } = fixtureCollections();
    const [unit] = unitCollection.units;
    const { id: _, ...block } = statBlockCollection.statBlocks[0];
    const result = projectMushroomCollections({
      units: { synthetic_quartz_leaf: unit, synthetic_paper_comet: block },
      statBlocks: {
        synthetic_other_comet: {
          ...block,
          provenance: { kind: "srd-5.2.1", section: "synthetic" },
        },
      },
    });
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isFailure(result)) {
      expect(result.failure).toHaveLength(3);
      expect(result.failure.join("\n")).toMatch(/provenance/);
    }
  });

  it.each([
    {
      input: { units: [], statBlocks: {} },
      family: "Unit source",
    },
    {
      input: {
        units: {},
        statBlocks: { synthetic_paper_comet: "synthetic malformed member" },
      },
      family: "Stat Block source",
    },
  ])("reports malformed input in the $family alone", ({ input, family }) => {
    const projected = projectMushroomCollections(input);
    expect(projected).toEqual(
      Result.fail([expect.stringMatching(new RegExp(`^${family}: `))]),
    );
  });

  it("rejects an authored identity shared by Mushroom record families", () => {
    const collections = fixtureCollections();
    const unit = collections.unitCollection.units[0];
    const block = collections.statBlockCollection.statBlocks[0];
    const collision = {
      ...collections,
      statBlockCollection: {
        ...collections.statBlockCollection,
        statBlocks: [{ ...block, id: unit.id }],
      },
    };
    const decoded = decodeMushroomCollections(collision);
    expect(Result.isFailure(decoded)).toBe(true);
    if (Result.isFailure(decoded)) {
      expect(String(decoded.failure)).toContain(unit.id);
      expect(String(decoded.failure)).toMatch(/Unit.*Stat Block/);
    }

    const separate = decodeMushroomCollections({
      ...collision,
      unitCollection: { ...collections.unitCollection, units: [] },
    });
    expect(Result.isSuccess(separate)).toBe(true);
    if (Result.isSuccess(separate)) {
      const encoded = encodeMushroomCollections({
        ...collections,
        statBlockCollection: separate.success.statBlockCollection,
      });
      expect(Result.isFailure(encoded)).toBe(true);
      if (Result.isFailure(encoded)) {
        expect(String(encoded.failure)).toContain(unit.id);
        expect(String(encoded.failure)).toMatch(/Unit.*Stat Block/);
      }
    }

    const { id: _unitId, ...unitSource } = unit;
    const { id: _blockId, ...blockSource } = block;
    const projected = projectMushroomCollections({
      units: { [unit.id]: unitSource },
      statBlocks: { [unit.id]: blockSource },
    });
    expect(Result.isFailure(projected)).toBe(true);
    if (Result.isFailure(projected)) {
      expect(projected.failure.join("\n")).toContain(unit.id);
      expect(projected.failure.join("\n")).toMatch(/Unit.*Stat Block/);
    }
  });

  it("rejects mixed or contradictory provenance and repeat membership in decoded output", () => {
    const collections = fixtureCollections();
    const { unitCollection } = collections;
    const [unit] = unitCollection.units;

    for (const invalidCollection of [
      { ...unitCollection, provenance: "srd-5.2.1" },
      {
        ...unitCollection,
        units: [{ ...unit, provenance: "mushroom-playbook" }],
      },
      { ...unitCollection, units: [unit, unit] },
    ]) {
      expect(
        Result.isFailure(
          decodeMushroomCollections({
            ...collections,
            unitCollection: invalidCollection,
          }),
        ),
      ).toBe(true);
    }
  });

  it.each([
    "description",
    "rulesExcerpt",
    "privateReview",
    "mechanicalCorrespondence",
  ])("rejects excess field %s", (field) => {
    const collections = fixtureCollections();
    const unitCollection = {
      ...collections.unitCollection,
      units: [{ ...collections.unitCollection.units[0], [field]: "synthetic" }],
    };
    const rejected = decodeMushroomCollections({
      ...collections,
      unitCollection,
    });
    expect(Result.isFailure(rejected)).toBe(true);
    if (Result.isFailure(rejected))
      expect(String(rejected.failure)).toContain(field);
  });

  it("rejects nested prose permitted by the SRD record schema", () => {
    const collections = fixtureCollections();
    const [record] = collections.statBlockCollection.statBlocks;
    const statBlock = {
      ...record.statBlock,
      ac: { ...record.statBlock.ac, annotations: ["Synthetic annotation"] },
    };
    const rejected = decodeMushroomCollections({
      ...collections,
      statBlockCollection: {
        ...collections.statBlockCollection,
        statBlocks: [{ ...record, statBlock }],
      },
    });
    expect(Result.isFailure(rejected)).toBe(true);
    if (Result.isFailure(rejected))
      expect(String(rejected.failure)).toContain("Prose is forbidden");
  });

  it("surfaces encoding failure before publishing an invalid collection", async () => {
    vi.doMock(import("./surface/mushroom-collections.ts"), async (load) => {
      const collections = await load();
      const encode: typeof encodeMushroomCollections = (input) => {
        const invalid = collections.decodeMushroomCollections({
          ...input,
          unitCollection: {
            ...input.unitCollection,
            units: [
              ...input.unitCollection.units,
              ...input.unitCollection.units,
            ],
          },
        });
        if (Result.isFailure(invalid)) return Result.fail(invalid.failure);
        return collections.encodeMushroomCollections(invalid.success);
      };
      return { ...collections, encodeMushroomCollections: encode };
    });
    vi.resetModules();
    try {
      const { renderMushroomPublication } =
        await import("./mushroom-publication.ts");
      expect(() => renderMushroomPublication(fixtures)).toThrow(
        /Duplicate collection members: synthetic_quartz_leaf/,
      );
    } finally {
      vi.doUnmock("./surface/mushroom-collections.ts");
      vi.resetModules();
    }
  });
});

describe("Mushroom publication CLI", () => {
  it("writes generated bytes, accepts a match, and reports drift and invalid arguments", () => {
    const directory = mkdtempSync(join(tmpdir(), "mushroom-cli-"));
    const output = join(directory, "mushroom-surface.json");
    const stderr = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      expect(runMushroomPublicationCli(["--write"], fixtures, output)).toBe(0);
      const generated = readFileSync(output, "utf8");
      expect(generated).toBe(renderMushroomPublication(fixtures));
      expect(stderr).not.toHaveBeenCalled();

      expect(runMushroomPublicationCli(["--check"], fixtures, output)).toBe(0);
      expect(stderr).not.toHaveBeenCalled();

      writeFileSync(output, generated + "\n");
      expect(runMushroomPublicationCli(["--check"], fixtures, output)).toBe(1);
      expect(stderr).toHaveBeenCalledExactlyOnceWith(
        "Mushroom Surface publication drift. Run generate:mushroom-publication.",
      );

      stderr.mockClear();
      expect(
        runMushroomPublicationCli(["--write", "extra"], fixtures, output),
      ).toBe(1);
      expect(stderr).toHaveBeenCalledExactlyOnceWith(
        "Expected --write or --check",
      );
      expect(readFileSync(output, "utf8")).toBe(generated + "\n");
    } finally {
      stderr.mockRestore();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
