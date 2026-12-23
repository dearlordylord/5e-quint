import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { discoverSrdStatBlocks } from "../../../../scripts/srd521-stat-block-parity.ts";

import { srdStatBlockCollection } from "./stat-block-catalog.ts";

const SOURCE_PATH = ".references/srd-5.2.1/monsters-A-Z.md";

const repositoryRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../",
);

/** Each creature whose RAW entry has Legendary Resistance, with its trait as authored content should carry it. */
function rawLegendaryResistance(): ReadonlyMap<string, unknown> {
  const contents = readFileSync(join(repositoryRoot, SOURCE_PATH), "utf8");
  const lines = contents.split(/\r?\n/);
  const discovery = discoverSrdStatBlocks([
    { sourcePath: SOURCE_PATH, contents },
  ]);
  expect(discovery.issues).toEqual([]);
  return new Map(
    discovery.occurrences.flatMap(({ name, anchor }) =>
      lines.slice(anchor.lineStart - 1, anchor.lineEnd).flatMap((line) => {
        const match = line.match(
          /^\*\*_(Legendary Resistance \((\d+)\/Day(?:, or (\d+)\/Day in Lair)?\))\._\*\* (.+)$/,
        );
        if (match === null) return [];
        const [, traitName, outsideLair, inLair, description] = match;
        const uses = Number(outsideLair);
        return [
          [
            name,
            {
              name: traitName,
              description,
              effect: {
                kind: "choose_success_on_failed_saving_throw",
                uses:
                  inLair === undefined
                    ? { kind: "fixed", uses }
                    : {
                        kind: "lair_bonus",
                        usesOutsideLair: uses,
                        additionalUsesInLair: Number(inLair) - uses,
                      },
              },
            },
          ] as const,
        ];
      }),
    ),
  );
}

describe("Legendary Resistance RAW fidelity", () => {
  test("every RAW creature that has it, and no other, carries its effect and uses", () => {
    const raw = rawLegendaryResistance();
    const authored = new Map(
      srdStatBlockCollection.statBlocks.flatMap(({ name, statBlock }) =>
        (statBlock.traits ?? []).flatMap((trait) =>
          trait.name.startsWith("Legendary Resistance") ||
          trait.effect?.kind === "choose_success_on_failed_saving_throw"
            ? [[name, trait] as const]
            : [],
        ),
      ),
    );

    expect(raw.size).toBe(32);
    expect(authored).toEqual(raw);
  });
});
