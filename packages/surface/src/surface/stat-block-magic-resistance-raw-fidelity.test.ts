import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { discoverSrdStatBlocks } from "../../../../scripts/srd521-stat-block-parity.ts";

import { srdStatBlockCollection } from "./stat-block-catalog.ts";

const MAGIC_RESISTANCE_EFFECT = {
  kind: "saving_throw_advantage_against_spell_or_other_magical_effect",
} as const;

const SOURCE_PATH = ".references/srd-5.2.1/monsters-A-Z.md";

const repositoryRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../",
);

/** Each creature whose RAW entry has Magic Resistance, with its text. */
function rawMagicResistance(): ReadonlyMap<string, string> {
  const contents = readFileSync(join(repositoryRoot, SOURCE_PATH), "utf8");
  const lines = contents.split(/\r?\n/);
  const discovery = discoverSrdStatBlocks([
    { sourcePath: SOURCE_PATH, contents },
  ]);
  expect(discovery.issues).toEqual([]);
  return new Map(
    discovery.occurrences.flatMap(({ name, anchor }) => {
      const description = lines
        .slice(anchor.lineStart - 1, anchor.lineEnd)
        .map((line) => line.match(/^\*\*_Magic Resistance\._\*\* (.+)$/)?.[1])
        .find((match) => match !== undefined);
      return description === undefined ? [] : [[name, description] as const];
    }),
  );
}

describe("Magic Resistance RAW fidelity", () => {
  test("every RAW creature that has it, and no other, carries its effect", () => {
    const raw = rawMagicResistance();
    const authored = new Map(
      srdStatBlockCollection.statBlocks.flatMap(({ name, statBlock }) =>
        (statBlock.traits ?? []).flatMap((trait) =>
          trait.name === "Magic Resistance" ||
          trait.effect?.kind === MAGIC_RESISTANCE_EFFECT.kind
            ? [[name, trait] as const]
            : [],
        ),
      ),
    );

    expect(raw.size).toBe(34);
    expect(authored).toEqual(
      new Map(
        [...raw].map(([name, description]) => [
          name,
          {
            name: "Magic Resistance",
            description,
            effect: MAGIC_RESISTANCE_EFFECT,
          },
        ]),
      ),
    );
  });
});
